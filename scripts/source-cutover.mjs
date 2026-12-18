// The original single-disk service has completed its handoff.
// Never reopen a writer there, even if the old volume is later replaced.
import http from 'node:http';
export async function retiredSource(_dataDir, port) {
  const old=http.createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if((req.method==='GET'||req.method==='HEAD') && !req.url.startsWith('/api/')){
      res.writeHead(302,{Location:'https://cereora.com/'});
      res.end();
    }else{
      res.writeHead(503,{'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Visit https://cereora.com/ to continue.'}));
    }
  });
  old.listen(port,'0.0.0.0');
  return true;
}
