// Called before opening any database for writing on the original Render service.
// A durable marker prevents redeploys or removal of the temporary key from
// starting a second writer after a successful handoff.
import {existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import http from 'node:http';
export async function retiredSource(dataDir, port) {
  const receipt = join(dataDir,'.cereora-retired');
  const key = process.env.CEREORA_HANDOFF;
  if (!existsSync(receipt) && !key) return false;
  let finished=existsSync(receipt);
  if(!finished){
    try{
      const {sendSnapshot}=await import('./handoff.mjs');
      const result=await sendSnapshot(dataDir,key);
      writeFileSync(receipt,JSON.stringify(result),{mode:0o600,flag:'wx',flush:true});
      console.log('Cereora data verified by destination. Source retired.');
      finished=true;
    } catch {
      console.error('Cereora migration pending. Account writes paused until confirmed.');
    }
  }
  const old=http.createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(finished && (req.method==='GET'||req.method==='HEAD') && !req.url.startsWith('/api/')){
      res.writeHead(302,{Location:'https://cereora.com/'});
      res.end();
    }else if(req.url==='/' && req.method==='GET'){
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
      res.end('Cereora is moving. Please retry in a moment.');
    }else{
      res.writeHead(503,{'Content-Type':'application/json','Retry-After':'30'});
      res.end(JSON.stringify({error:finished?'Visit https://cereora.com/ to continue.':'Please retry shortly.'}));
    }
  });
  old.listen(port,'0.0.0.0');
  return true;
}
