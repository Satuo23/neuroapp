// Stable CloudLinux/Passenger entry point. Install as ../cereora-runtime/app.js.
// The application, persistent database and working releases are separate.
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
process.umask(0o077);
const home = path.dirname(__dirname);
const service = path.join(home,'cereora-service');
const live = path.join(service,'data');
const trial = path.join(service,'trial');
const keyFile = path.join(service,'handoff.key');
const rehearsalKey = path.join(service,'rehearsal.key');
const dbFile = path.join(live,'training.sqlite');
const flag = path.join(home,'cereora.com','.cereora-live');
const prefix = '/cereora-runtime';
const active = fs.realpathSync(path.join(service,'current'));
const commit = path.basename(active);
const release = name => pathToFileURL(path.join(active,name)).href;
process.env.PUBLIC_ORIGIN = 'https://cereora.com';
process.env.CEREORA_CPANEL = '1';
process.env.NF_SQLITE_ROOMS = '1';
delete process.env.RENDER_EXTERNAL_HOSTNAME;
let handlerPromise, mode;
function loadHandler(target){
  if(mode === target) return handlerPromise;
  if(mode === 'live') throw Error('Unexpected missing production database');
  mode = target;
  process.env.DATA_DIR=target==='live'?live:trial;
  if(target==='live' && !fs.statSync(dbFile).size) throw Error('Refusing empty database');
  handlerPromise = import(release('server.mjs')+'?mode='+target).then(m=>m.handleRequest);
  return handlerPromise;
}
function unavailable(res,status=503){
  if (res.headersSent) return res.destroy();
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Retry-After':'15'});
  res.end(JSON.stringify({error:status===503?'Please retry shortly.':'Not found.'}));
}
const app=http.createServer(async(req,res)=>{
  try{
    if(!['cereora.com','cereora.com:443'].includes(req.headers.host))return unavailable(res,404);
    req.headers.host='cereora.com';
    if(req.url===prefix)req.url='/';
    if(req.url.startsWith(prefix+'/'))req.url=req.url.slice(prefix.length);
    const route=req.url.split('?')[0];
    const receiving=fs.existsSync(keyFile)?keyFile:rehearsalKey;
    if (route==='/transfer-in' && req.method==='POST' && fs.existsSync(receiving)) {
      const key = fs.readFileSync(receiving,'utf8').trim();
      const {receiveSnapshot}=await import(release('scripts/handoff.mjs'));
      res.once('finish',()=>{
        if(receiving===keyFile && res.statusCode>=200 && res.statusCode<300 && fs.existsSync(dbFile)){
          try{fs.writeFileSync(flag,'ready\n',{mode:0o600,flag:'wx'});}catch(e){if(e.code!=='EEXIST')console.error('Check the route activation flag.');}
        }
      });
      return await receiveSnapshot(req,res,key,receiving===keyFile?live:path.join(service,'rehearsal'));
    }
    const ready=fs.existsSync(dbFile);
    if(!ready && (!fs.existsSync(path.join(service,'prepare')) || fs.existsSync(live) || fs.existsSync(flag)))return unavailable(res);
    if(!ready && req.method!=='GET' && req.method!=='HEAD')return unavailable(res);
    if(!ready)delete req.headers.cookie;
    const handle=await loadHandler(ready?'live':'trial');
    if(route==='/status' && req.method==='GET'){
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex'});
      return res.end(JSON.stringify({app:'Cereora',release:commit.slice(0,12),mode}));
    }
    res.setHeader('X-Cereora-Release',commit.slice(0,12));
    return await handle(req,res);
  }catch(e){console.error('Cereora request unavailable', e.code || e.name);unavailable(res);}
});
app.listen();
