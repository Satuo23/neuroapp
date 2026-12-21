globalThis.NeuroforgeAccounts = (() => {
  let membership;
  let user=null, prefs={}, records=[], available=false, syncing, status="", lastWrite=0;
  const memoryQueue=new Map();
  const queuePrefix=()=> "nf.pending."+user.id+".";
  async function request(route,data){
    const response=await fetch("./api/"+route,{method:data?"POST":"GET",credentials:"same-origin",cache:"no-store",
      headers:data?{"Content-Type":"application/json"}:{},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(route==="checkout"?30000:10000)});
    if(!response.headers.get("content-type")?.includes("application/json"))throw Error("Accounts require the Cereora server.");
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
      try{localStorage.setItem("nf.billing-mode",state.membership?.mode||"preview");}catch{}
      membership=state.membership;available=true;user=state.user;
      if(!user)return;
      prefs=state.prefs;records=state.sessions;
      lastWrite=Number(state.lastWrite)||0;
      for(const [,op] of pending()){
        lastWrite=Math.max(lastWrite,op.at);
        apply(op);
      }
      void flush();
    }catch{
      try{
        const mode=localStorage.getItem("nf.billing-mode");
        if(mode && mode!=="preview")membership={mode,full:false,manage:false};
      }catch{}
    }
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
  function privacy(){
    return `<section class="pilot-panel nf-privacy">
      <div class="pilot-kicker">Account centre</div><h2>${user?"Recovery & privacy":"Account recovery"}</h2>
      ${user?`<p>Generate a single-use code while you know your password. Store it in a password manager. A new code replaces the previous one.</p>
       <form data-private="recovery">
        <label>Current password<input type="password" required name="password" autocomplete="current-password"></label>
        <button class="btn secondary">Generate recovery code</button>
        <output role="status"></output></form>`:
       `<details><summary>Forgot your password?</summary>
        <p>Use the recovery code you saved from your account. Resetting signs out every device. A code must have been generated before you lost access.</p>
        <form data-private="reset-password">
          <label>Username<input maxlength="32" autocomplete="username" name="name" required></label>
          <label>Single-use recovery code<input autocomplete="off" name="code" required></label>
          <label>New password<input type="password" minlength="12" autocomplete="new-password" name="password" required></label>
          <button class="btn primary">Reset password</button><output role="status"></output>
        </form></details>`}
      <h3>Usage counts</h3>
      <p>We count visits, first flights, returns and Pro interest. This browser remembers what it counted. Only event names go to daily totals, without your account, answers or scores.</p>
      <label><input type="checkbox" data-no-pulse> Turn off usage counts on this browser</label>
      <small data-pulse-info role="status"></small>
      <h3>Your training data</h3>
      <p>Guests save sessions on this device. Signed-in players sync records, answers, written reflections and preferences to the Cereora server. A login cookie lasts up to 30 days. Unsynced changes can remain on this device until saved. Keep your exports private.</p>
      <p>Stripe handles payment details when billing is enabled. The app stores billing references and plan status. Deleting training data does not remove payment records held by Stripe or earlier backups.</p>
      <div class="row-actions"><button class="btn secondary" data-export-account>Download ${user?"account":"guest"} data</button>
      <a href="#/membership" class="btn secondary">Membership</a></div>
      <p data-download-note role="status"></p>
      ${user?`<details><summary>Delete account</summary>
        <p>This permanently deletes your login, saved training and preferences from the active database. Guest sessions remain in this browser. Cancel any subscription and wait for it to end first.</p>
        <form data-private="delete-account">
          <label>Type your username to confirm<input name="confirm" required autocomplete="off"></label>
          <label>Current password<input name="password" type="password" autocomplete="current-password" required></label>
          <button class="btn outline">Permanently delete account</button><output role="status"></output>
        </form></details>`:'<details><summary>Clear guest data</summary><p>Remove guest history and preferences from this browser.</p><button class="btn outline" data-clear-local>Clear guest training</button></details>'}
      </section>`;
  }
  const guestKeys=["firstFlight","other","omega9","omega15","omega27","omega10","omega13","omega23","mimic","alien","mine","heist","prix","gauntlet","circuit","revenge","transmission","sessions","settings","plan","savedGames","assessment","vocabulary","acceptedWords"];
  function connectPrivacy(root,reloadIdentity){
    const box=root.querySelector("[data-no-pulse]");
    if(box){
      const note=root.querySelector("[data-pulse-info]");
      const privacy=!!navigator.globalPrivacyControl||navigator.doNotTrack==="1"||globalThis.doNotTrack==="1";
      try{
        box.checked=privacy||localStorage.getItem("nf.noPulse")==="1";
        if(privacy){box.disabled=true;note.textContent="Disabled by browser privacy settings."}
      }catch{box.disabled=box.checked=true}
      box.onchange=()=>{
        try{
          localStorage.setItem("nf.noPulse",box.checked?"1":"0");
          note.textContent=box.checked?"Usage counts are off.":"Usage counts are on.";
        }catch{box.checked=!box.checked;note.textContent="Cannot save this setting."}
      };
    }
    for(const form of root.querySelectorAll("[data-private]"))form.onsubmit=async event=>{
      event.preventDefault();
      const kind=form.dataset.private,button=form.querySelector("button"),output=form.querySelector("output");
      if(kind==="delete-account"&&!confirm("Permanently delete your account and all synced training?"))return;
      button.disabled=true;output.textContent="";
      try{
        const value=Object.fromEntries(new FormData(form));
        if(user)value.owner=user.id;
        const result=await request(kind,value);
        form.reset();
        if(kind==="delete-account"){
          for(const [key] of pending()){memoryQueue.delete(key);try{localStorage.removeItem(key);}catch{}}
          return reloadIdentity();
        }
        output.textContent=result.code?"Save this code now. It appears only once.\n"+result.code:"Password reset. Sign in above, then generate a new recovery code.";
      }catch(err){output.textContent=err.message;}finally{button.disabled=false;}
    };
    const clear=root.querySelector("[data-clear-local]");
    if(clear)clear.onclick=()=>{
      if(!confirm("Permanently remove all guest sessions and preferences from this browser?"))return;
      for(const key of guestKeys)localStorage.removeItem("nf."+key);
      location.reload();
    };
    root.querySelector("[data-export-account]").onclick=async()=>{
      const note=root.querySelector("[data-download-note]");
      try{
        let data;
        if(user){
          if(!await flush())throw Error("Sync your account before exporting.");
          data=await request("me");if(data.user?.id!==user.id)throw Error("Sign in again to export.");
        }else data=Object.fromEntries(guestKeys.map(k=>[k,JSON.parse(localStorage.getItem("nf."+k)||"null")]));
        const link=document.createElement("a");
        link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
        link.download="Cereora-data.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
        note.textContent="Download prepared. Store your copy privately.";
      }catch(err){note.textContent=err.message;}
    };
  }
  function view(esc,checkout=false){
    if(user)return `<section class="panel article account-panel"><h1>${esc(user.name)}</h1><p data-sync-status role="status">${esc(status)}</p>
      <div class="row-actions"><button class="btn secondary" data-sync>Sync now</button><button class="btn secondary" data-import>Import guest progress from this device</button><button class="btn outline" data-logout>Sign out</button></div><p data-account-message role="status"></p></section>`;
    return `<section class="panel article account-panel">${checkout?'<h2>Training account</h2><p>Sign in or create an account to link Pro to your progress.</p>':'<h1>Your training account</h1><p>Save your records and pick up training on another device.</p>'}
      <div class="row-actions"><button class="btn primary" data-auth-mode="login" aria-pressed="true">Sign in</button><button class="btn secondary" data-auth-mode="register" aria-pressed="false">Create account</button></div>
      <form data-account-form><label class="field">Username<input name="username" autocapitalize="none" spellcheck="false" autocomplete="username" minlength="3" maxlength="32" pattern="[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,31}" required></label>
      <label class="field">Password<input type="password" name="password" autocomplete="current-password" required></label><small data-account-tip></small>
      <button class="btn primary" type="submit">Sign in</button></form><p data-account-message role="status">${available?"":"The account service is unavailable. Guest training is available on this device."}</p>
      ${checkout?'<a href="#/account">Need help signing in?</a>':'<a href="#/home">Continue as guest</a>'}</section>`;
  }
  function connect(root,checkout=false){
    const message=root.querySelector("[data-account-message]");
    const reloadIdentity=()=>{try{localStorage.setItem("nf.identity-change",crypto.randomUUID());}catch{}if(!checkout)location.replace(location.pathname+location.search+"#/home");location.reload();};
    if(!checkout)connectPrivacy(root,reloadIdentity);
    const form=root.querySelector("[data-account-form]");
    if(form){
      let mode="login";
      root.querySelectorAll("[data-auth-mode]").forEach(button=>button.onclick=()=>{
        mode=button.dataset.authMode;
        for(const b of root.querySelectorAll("[data-auth-mode]")){b.className="btn "+(b===button?"primary":"secondary");b.setAttribute("aria-pressed",String(b===button));}
        form.password.autocomplete=mode==="register"?"new-password":"current-password";
        form.password.minLength=mode==="register"?12:1;
        form.querySelector("[data-account-tip]").textContent=mode==="register"?"Use 3–32 letters, numbers, dots, dashes or underscores for your username and at least 12 characters for your password. After signing up, open Training account to generate a recovery code.":"";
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
          const {validAdventure,newSave}=await import("./modules/frontier-state.js");
          write("sessions",fresh);
          let count=0;
          for(const key of Object.keys(newSave)){
            const guestSave=JSON.parse(localStorage.getItem("nf."+key)||"null");
            // Never replace a signed-in save with a checkpoint from a shared device.
            if(!prefs[key]&&validAdventure(key,guestSave)){write(key,guestSave);count++;}
          }
          message.textContent=await flush()?`${fresh.length} sessions and ${count} adventures imported. Existing adventure saves were kept.`:"Import pending.";
        }catch{message.textContent="Could not import guest progress.";}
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
  return {ready,request,privacy,get membership(){return membership;},get user(){return user;},read,write,view,connect,get status(){return status;}};
})();
