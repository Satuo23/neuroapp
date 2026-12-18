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
const dbFile = path.join(live,'training.sqlite');
const prefix = '/cereora-runtime';
const active = fs.realpathSync(path.join(service,'current'));
const commit = path.basename(active);
const release = name => pathToFileURL(path.join(active,name)).href;
process.env.PUBLIC_ORIGIN = 'https://cereora.com';
process.env.CEREORA_CPANEL = '1';
process.env.NF_SQLITE_ROOMS = '1';
delete process.env.RENDER_EXTERNAL_HOSTNAME;
process.env.DATA_DIR=live;
let handlerPromise;
function loadHandler(){
  const file=fs.lstatSync(dbFile);
  if(!file.isFile() || file.size<512) throw Error('Expected a populated training database');
  return handlerPromise ??= import(release('server.mjs')).then(m=>m.handleRequest);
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
    const handle=await loadHandler();
    if(route==='/status' && req.method==='GET'){
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex'});
      return res.end(JSON.stringify({app:'Cereora',release:commit.slice(0,12),mode:'live'}));
    }
    res.setHeader('X-Cereora-Release',commit.slice(0,12));
    return await handle(req,res);
  }catch(e){console.error('Cereora request unavailable', e.code || e.name);unavailable(res);}
});
app.listen();
