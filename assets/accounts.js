globalThis.NeuroforgeAccounts = (() => {
  let user=null, prefs={}, records=[], available=false, syncing, status="", lastWrite=0;
  const memoryQueue=new Map();
  const queuePrefix=()=> "nf.pending."+user.id+".";
  async function request(route,data){
    const response=await fetch("./api/"+route,{method:data?"POST":"GET",credentials:"same-origin",cache:"no-store",
      headers:data?{"Content-Type":"application/json"}:{},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)});
    if(!response.headers.get("content-type")?.includes("application/json"))throw Error("Accounts require the NeuroForge server.");
    const result=await response.json();
    if(!response.ok)throw Error(result.error || "The server could not save this change.");
    return result;
  }
  function pending(){
    const all=new Map(memoryQueue);
    try{
      for(const k of Object.keys(localStorage)){
        if(k.startsWith(queuePrefix())){
          const item=localStorage.getItem(k);
          if(item)all.set(k,JSON.parse(item));
        }
      }
    }catch{
      // Changes can still be saved from memory when browser storage is unavailable.
    }
    return [...all].sort((a,b)=>a[1].at-b[1].at || a[0].localeCompare(b[0]));
  }
  function apply(item){
    if(item.route==="session"){
      if(!records.some(s=>s.id===item.value.id)){
        records.unshift(item.value);
        records.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
      }
    }else prefs[item.key]=item.value;
  }
  function report(text){
    status=text;
    document.querySelectorAll("[data-sync-status]").forEach(el=>el.textContent=text);
  }
  async function flush(){
    if(!user)return true;
    if(syncing)return syncing;
    syncing=(async()=>{
      try{
        for(let items=pending();items.length;items=pending()){
          report("Saving progress…");
          for(const [key,op] of items){
            const revision=String(op.at).padStart(16,"0")+"-"+key.slice(queuePrefix().length);
            await request(op.route,{owner:user.id,key:op.key,value:op.value,revision});
            memoryQueue.delete(key);
            try{localStorage.removeItem(key);}catch{}
          }
        }
        report("Progress saved to your account.");return true;
      }catch(error){report("Save pending. "+error.message);return false;}
    })();
    try{return await syncing;}finally{syncing=null;}
  }
  function enqueue(route,key,value){
    const id=queuePrefix()+crypto.randomUUID();
    lastWrite=Math.max(Date.now(),lastWrite+1);
    const op={route,key,value:JSON.parse(JSON.stringify(value)),at:lastWrite};
    let durable=true;
    try{localStorage.setItem(id,JSON.stringify(op));}catch{memoryQueue.set(id,op);durable=false;}
    apply(op);void flush();return durable;
  }
  const ready=(async()=>{
    if(!/^https?:$/.test(location.protocol))return;
    try{
      const state=await request("me");
      available=true;user=state.user;
      if(!user)return;
      prefs=state.prefs;records=state.sessions;
      lastWrite=Number(state.lastWrite)||0;
      for(const [,op] of pending()){
        lastWrite=Math.max(lastWrite,op.at);
        apply(op);
      }
      void flush();
    }catch{ /* Guest data is available when the account service is offline. */ }
  })();
  const read=(key,fallback)=>key==="sessions"?records:structuredClone(prefs[key]??fallback);
  function write(key,value){
    if(key==="sessions"){
      let ok=true;const known=new Set(records.map(x=>x.id));
      for(const s of value)if(!known.has(s.id))ok=enqueue("session",null,s)&&ok;
      return ok;
    }
    if(JSON.stringify(prefs[key])===JSON.stringify(value))return true;
    return enqueue("preference",key,value);
  }
  function view(esc){
    if(user)return `<section class="panel article account-panel"><h1>${esc(user.name)}</h1><p data-sync-status role="status">${esc(status)}</p>
      <div class="row-actions"><button class="btn secondary" data-sync>Sync now</button><button class="btn secondary" data-import>Import guest sessions from this device</button><button class="btn outline" data-logout>Sign out</button></div><p data-account-message role="status"></p></section>`;
    return `<section class="panel article account-panel"><h1>Your training account</h1><p>Save your records and pick up training on another device.</p>
      <div class="row-actions"><button class="btn primary" data-auth-mode="login" aria-pressed="true">Sign in</button><button class="btn secondary" data-auth-mode="register" aria-pressed="false">Create account</button></div>
      <form data-account-form><label class="field">Username<input name="username" autocapitalize="none" spellcheck="false" autocomplete="username" minlength="3" maxlength="32" pattern="[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,31}" required></label>
      <label class="field">Password<input type="password" name="password" autocomplete="current-password" required></label><small data-account-tip></small>
      <button class="btn primary" type="submit">Sign in</button></form><p data-account-message role="status">${available?"":"The account service is unavailable. Guest training is available on this device."}</p>
      <a href="#/home">Continue as guest</a></section>`;
  }
  function connect(root){
    const message=root.querySelector("[data-account-message]");
    const reloadIdentity=()=>{try{localStorage.setItem("nf.identity-change",crypto.randomUUID());}catch{}location.replace(location.pathname+location.search+"#/home");location.reload();};
    const form=root.querySelector("[data-account-form]");
    if(form){
      let mode="login";
      root.querySelectorAll("[data-auth-mode]").forEach(button=>button.onclick=()=>{
        mode=button.dataset.authMode;
        for(const b of root.querySelectorAll("[data-auth-mode]")){b.className="btn "+(b===button?"primary":"secondary");b.setAttribute("aria-pressed",String(b===button));}
        form.password.autocomplete=mode==="register"?"new-password":"current-password";
        form.password.minLength=mode==="register"?12:1;
        form.querySelector("[data-account-tip]").textContent=mode==="register"?"Use 3–32 letters, numbers, dots, dashes or underscores for your username and at least 12 characters for your password.":"";
        form.querySelector("button").textContent=button.textContent;message.textContent="";
      });
      form.onsubmit=async event=>{
        event.preventDefault();const button=form.querySelector("button");button.disabled=true;
        try{await request(mode,{name:form.username.value,password:form.password.value});reloadIdentity();}
        catch(error){message.textContent=error.message;button.disabled=false;}
      };
    }else{
      root.querySelector("[data-sync]").onclick=async()=>{if(await flush())location.reload();};
      root.querySelector("[data-import]").onclick=async()=>{
        try{
          const guest=JSON.parse(localStorage.getItem("nf.sessions")||"[]");
          const known=new Set(records.map(s=>s.id));const fresh=guest.filter(s=>s?.id&&!known.has(s.id));
          write("sessions",fresh);message.textContent=await flush()?`${fresh.length} guest sessions imported.`:"Import pending.";
        }catch{message.textContent="Could not import guest sessions.";}
      };
      root.querySelector("[data-logout]").onclick=async()=>{
        if(!await flush())return;
        try{await request("logout",{owner:user.id});reloadIdentity();}catch(error){message.textContent=error.message;}
      };
    }
  }
  window.addEventListener("online",()=>void flush());
  window.addEventListener("focus",()=>{if(user)void flush();});
  window.addEventListener("storage",e=>{if(e.key==="nf.identity-change")location.reload();});
  return {ready,get user(){return user;},read,write,view,connect,get status(){return status;}};
})();
