// The fragment is an invitation, never a seat credential. Keep the secret in
// this tab for recovery. There's no need to sign in or reveal a profile.
export const validCode=s=>/^[A-HJ-NP-Z2-9]{6}$/.test(s);
function remember(code,secret,game){
  try{
    const key="nf."+game+"."+code;
    if(secret)sessionStorage.setItem(key,secret);else sessionStorage.removeItem(key);
  }catch{}
}
export function savedSeat(code,game="rift"){
  try{return sessionStorage.getItem("nf."+game+"."+code);}catch{return null;}
}
async function request(game,body,signal){
  const res=await fetch("/api/"+game,{method:"POST",credentials:"omit",cache:"no-store",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal});
  const data=await res.json();
  if(!res.ok)throw Object.assign(Error(data.error||"Room unavailable."),{status:res.status});
  return data;
}
export function channel({receive,status,end,game="rift"}){
  const post=(body,signal)=>request(game,body,signal);
  const controller=new AbortController();
  const {signal}=controller;
  let auth,version=-1,offline=false,retry=0;
  function stop(leave=true){
    if(signal.aborted)return;
    controller.abort();
    if(auth&&leave){
      remember(auth.code,null,game);
      void post({...auth,action:"leave"},AbortSignal.timeout(3200)).catch(()=>{});
    }
  }
  function closed(message){
    if(signal.aborted)return;
    if(auth)remember(auth.code,null,game);
    stop(false);end(message);
  }
  function apply(data){
    if(signal.aborted)return;
    if(data.superseded)return closed("This duel is open in another tab.");
    if(data.closed)return closed("The other player left or the room expired.");
    if(data.version<version)return;
    if(offline){offline=false;status("");}
    version=data.version;
    receive(data);
  }
  async function send(action,values={}){
    if(!auth||signal.aborted)return;
    try{
      const data=await post({...auth,action,...values},AbortSignal.any([signal,AbortSignal.timeout(8000)]));
      retry=0;apply(data);return data;
    }catch(e){
      if(signal.aborted)return;
      if([403,404,410].includes(e.status))return closed(e.message);
      offline=true;status(e.status===429?"Slow down a moment":"Reconnecting…");
      if(action==="watch"){
        retry+=1;
        await new Promise(resolve=>setTimeout(resolve,Math.min(retry*500,3000)));
      }
    }
  }
  async function open(action,code,secret,options={}){
    try{
      const data=await post({...options,action,code,secret},AbortSignal.any([signal,AbortSignal.timeout(10000)]));
      if(signal.aborted)return;
      auth={code:data.code,secret:data.secret||secret};
      remember(data.code,auth.secret,game);
      window.history.replaceState(null,"","#/"+game+"/"+data.code);
      apply(data);
      while(!signal.aborted)await send("watch",{version});
    }catch(e){
      if(signal.aborted)return;
      if(secret&&e.status)remember(code,null,game);
      closed(e.status?e.message:"Can't reach the arena. Check your connection or play on one screen.");
    }
  }
  return {open,send,stop};
}
