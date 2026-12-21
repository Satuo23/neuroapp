// Approximate browser counts. The deduplication flags never leave this device.
const key="nf.firstFlight";
const events=new Set(["visit","first","finish","pro","annual","monthly"]);
export function pulse(event){
  try{
    if(!events.has(event) || navigator.globalPrivacyControl || navigator.doNotTrack==="1" ||
      globalThis.doNotTrack==="1" || localStorage.getItem("nf.noPulse")==="1")return;
    const seen=JSON.parse(localStorage.getItem(key)||"{}");
    if(!seen || typeof seen!=="object" || Array.isArray(seen))return;
    if(event==="visit"){
      const now=new Date();
      const day=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
      if(!seen.visit)seen.visit=day;
      else if(seen.visit<day && !seen.return){event="return";seen.return=true;}
      else return;
    }else{
      if(seen[event])return;
      seen[event]=true;
    }
    // Mark first so repeated renders do not continually retry a missed signal.
    localStorage.setItem(key,JSON.stringify(seen));
    void fetch("./api/pulse",{
      method:"POST",mode:"same-origin",credentials:"omit",referrer:"",redirect:"error",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event}),keepalive:true
    }).catch(()=>{});
  }catch{
    // Private storage and network access are optional. Never delay a game.
  }
}
