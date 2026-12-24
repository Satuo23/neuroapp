globalThis.NeuroforgeAccounts = (() => {
  let membership,recovery={};
  const recoveryUI=()=>import("./account/recovery.js");
  const canRefresh=()=>/^(#\/(home|account|membership(\/(annual|monthly))?)?)?$/.test(location.hash);
  let user=null, prefs={}, records=[], available=false, syncing, status="", lastWrite=0;
  let signingIn=false, checking=false, cookieMissing=false;
  const memoryQueue=new Map();
  const queuePrefix=()=> "nf.pending."+user.id+".";
  const interrupted="Couldn’t reach Cereora. Check your connection and try again.";
  async function request(route,data){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),route==="checkout"?30000:10000);
    let response,result;
    try{
      response=await fetch("./api/"+route,{method:data?"POST":"GET",credentials:"same-origin",cache:"no-store",
        headers:data?{"Content-Type":"application/json"}:{},body:data?JSON.stringify(data):undefined,signal:controller.signal});
      if(!response.headers.get("content-type")?.includes("application/json"))throw Error();
      result=await response.json();
      if(!result || typeof result!=="object")throw Error();
    }catch{
      throw Object.assign(Error(interrupted),{status:response?.status,temporary:!response||response.ok||response.status>=500});
    }finally{clearTimeout(timer);}
    if(!response.ok)throw Object.assign(Error(result.error || "The server could not save this change."),{status:response.status,temporary:response.status>=500});
    return result;
  }
  // Repeat a failed read once. Never replay credentials, purchases or other writes.
  async function session(identityOnly=false){
    for(let attempt=0;;attempt++){
      try{
        const state=await request(identityOnly?"me?identity=1"+(user?"&access=1":""):"me");
        if(state.user!==null&&(!state.user?.id||!state.user.name||
          (!identityOnly&&(!Array.isArray(state.sessions)||!state.prefs))))
          throw Object.assign(Error(interrupted),{temporary:true});
        return state;
      }catch(error){
        if(attempt||!error.temporary||navigator.onLine===false)throw error;
        await new Promise(resolve=>setTimeout(resolve,350));
      }
    }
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
      const state=await session();
      try{localStorage.setItem("nf.billing-mode",state.membership?.mode||"preview");}catch{}
      membership=state.membership;recovery=state.recovery||{};available=true;user=state.user;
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
    }finally{
      // The marker contains no identity or credentials. Only the server can confirm a login.
      if(history.state?.nfSigningIn){
        cookieMissing=available&&!user;
        history.replaceState(null,"",user||location.hash.startsWith("#/membership/")?location.href:"#/account");
      }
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
      <div class="pilot-kicker">Account centre</div><h2>Privacy &amp; data</h2>
      <h3>Usage counts</h3>
      <p>We count visits, first flights, returns and Pro interest. This browser remembers what it counted. Only event names go to daily totals, without your account, answers or scores.</p>
      <label><input type="checkbox" data-no-pulse> Turn off usage counts on this browser</label>
      <small data-pulse-info role="status"></small>
      <div data-analytics-settings></div>
      <h3>Your training data</h3>
      <p>Guests save sessions on this device. Signed-in players sync records, answers, written reflections and preferences to the Cereora server. A login cookie lasts up to 30 days. Unsynced changes can remain on this device until saved. Keep your exports private.</p>
      <p>Adding a recovery email is optional. We store it for account verification and password recovery. You can remove it from your account.</p>
      <p>Stripe handles payment details when billing is enabled. The app stores billing references and plan status. If you choose Pro receipt recovery, we check your latest paid invoice with Stripe and send a code only to the email on that invoice. This does not add a recovery email. Deleting training data does not remove payment records held by Stripe or earlier backups.</p>
      <div class="row-actions"><button class="btn secondary" data-export-account>Download ${user?"account":"guest"} data</button>
      <a href="#/membership" class="btn secondary">Membership</a></div>
      <p data-download-note role="status"></p>
      ${user?`<details><summary>Delete account</summary>
        <p>This permanently deletes your login, saved training and preferences from the active database. Guest sessions remain in this browser. Cancel any subscription and wait for it to end first.</p>
        <form method="post" data-private="delete-account">
          <label>Type your username to confirm<input name="confirm" required autocomplete="off"></label>
          <label>Current password<input name="password" type="password" autocomplete="current-password" required></label>
          <button class="btn outline">Permanently delete account</button><output role="status"></output>
        </form></details>`:'<details><summary>Clear guest data</summary><p>Remove guest history and preferences from this browser.</p><button class="btn outline" data-clear-local>Clear guest training</button></details>'}
      </section>`;
  }
  const guestKeys=["firstFlight","signal","other","omega9","omega15","omega27","omega10","omega13","omega23","mimic","alien","mine","heist","prix","gauntlet","circuit","revenge","transmission","sessions","settings","plan","savedGames","assessment","vocabulary","acceptedWords"];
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
    const form=root.querySelector('[data-private="delete-account"]');
    if(form)form.onsubmit=async event=>{
      event.preventDefault();
      const button=form.querySelector("button"),output=form.querySelector("output");
      if(!confirm("Permanently delete your account and all synced training?"))return;
      button.disabled=true;output.textContent="";
      try{
        const value=Object.fromEntries(new FormData(form));
        if(user)value.owner=user.id;
        await request("delete-account",value);
        form.reset();
        for(const [key] of pending()){memoryQueue.delete(key);try{localStorage.removeItem(key);}catch{}}
        reloadIdentity();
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
      <div class="row-actions">${user.admin?'<a class="btn primary" href="#/admin">Admin panel</a>':""}<button class="btn secondary" data-sync>Sync now</button><button class="btn secondary" data-import>Import guest progress from this device</button><button class="btn outline" data-logout>Sign out</button></div><p data-account-message role="status"></p><div data-protect></div></section>`;
    return `<section class="panel article account-panel"><div data-sign-in>${checkout?'<h2>Training account</h2><p>Sign in or create an account to link Pro to your progress.</p>':'<h1>Your training account</h1><p>Save your records and pick up training on another device.</p>'}
      <div class="row-actions"><button class="btn primary" data-auth-mode="login" aria-pressed="true">Sign in</button><button class="btn secondary" data-auth-mode="register" aria-pressed="false">Create account</button></div>
      <form method="post" data-account-form><label class="field">Username<input name="username" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" minlength="3" maxlength="32" pattern="[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,31}" required></label>
      <label class="field">Password<input type="password" name="password" autocomplete="current-password" required></label><small data-account-tip></small>
      <button class="btn primary" type="submit">Sign in</button></form><p data-account-message role="status">${cookieMissing?"Your browser didn’t keep the session. Allow cookies for Cereora and sign in again.":available?"":"We couldn’t check your account. Reconnect and check again, or play as a guest."}</p>
      <button type="button" class="btn secondary" data-recheck ${available?"hidden":""}>Check account again</button>
      <div class="recovery-links"><button type="button" data-forgot>Forgot password?</button>
        ${checkout?"":'<a href="#/home">Continue as guest</a>'}</div></div>
      <div data-recover hidden></div></section>`;
  }
  function connect(root,checkout=false){
    const message=root.querySelector("[data-account-message]");
    const notifyTabs=()=>{try{localStorage.setItem("nf.identity-change",crypto.randomUUID());}catch{}};
    const reloadIdentity=()=>{
      if(!signingIn)notifyTabs();
      // Reinitialise settings and pending writes together. Avoid a guest hashchange render.
      history.replaceState(signingIn?{nfSigningIn:true}:null,"",checkout?location.href:"#/home");
      location.reload();
    };
    if(!checkout)connectPrivacy(root,reloadIdentity);
    const form=root.querySelector("[data-account-form]");
    if(form){
      let mode="login";
      const panel=form.closest(".account-panel"),forgot=panel.querySelector("[data-forgot]");
      const recheck=panel.querySelector("[data-recheck]");
      recheck.onclick=()=>location.reload();
      forgot.onclick=async()=>{
        try{
          const {recover}=await recoveryUI();
          if(panel.isConnected)recover(panel,request,recovery);
        }catch{message.textContent="Reconnect and reload to open password recovery.";}
      };
      if(!checkout&&["#/account/recover","#/account/receipt","#/account/code"].includes(location.hash))forgot.click();
      root.querySelectorAll("[data-auth-mode]").forEach(button=>button.onclick=()=>{
        mode=button.dataset.authMode;
        for(const b of root.querySelectorAll("[data-auth-mode]")){b.className="btn "+(b===button?"primary":"secondary");b.setAttribute("aria-pressed",String(b===button));}
        form.password.autocomplete=mode==="register"?"new-password":"current-password";
        form.password.minLength=mode==="register"?12:1;
        form.querySelector("[data-account-tip]").textContent=mode==="register"?"Use 3–32 letters, numbers, dots, dashes or underscores for your username and at least 12 characters for your password. You’ll get a private recovery code to save after signing up.":"";
        form.querySelector("button").textContent=button.textContent;message.textContent="";
      });
      form.onsubmit=async event=>{
        event.preventDefault();
        if(signingIn)return;
        const name=form.username.value.trim().toLowerCase();
        const busy=value=>{
          signingIn=value;
          for(const el of panel.querySelectorAll("button,input"))el.disabled=value;
        };
        busy(true);
        message.textContent=mode==="login"?"Signing in…":"Creating account…";
        let result;
        try{
          result=await request(mode,{name,password:form.password.value,setupRecovery:true});
          if(!result.user?.id||result.user.name!==name)throw Object.assign(Error(interrupted),{temporary:true});
        }catch(error){
          // The browser may have accepted Set-Cookie before the response was interrupted.
          if(error.temporary||error.status===409){
            message.textContent="Checking your session…";
            try{result=await session(true);}catch{result=null;}
            if(!result?.user||result.user.name!==name){
              recheck.hidden=false;
              if(result?.user)error.message="Another account is signed in. Check your account before switching.";
            }
          }
          if(result?.user?.name!==name){
            busy(false);
            message.textContent=error.message;
            return;
          }
        }
        form.password.value="";
        notifyTabs();
        const {code}=result;
        if(!panel.isConnected){
          // A slow reply may arrive after the player has started a guest game.
          if(canRefresh())location.reload();
          else window.addEventListener("hashchange",()=>location.reload(),{once:true});
          return;
        }
        if(code){
          // Show the authenticated name while the one-time code is visible. Keep guest
          // settings isolated until Continue or navigation loads the complete account.
          const link=document.querySelector(".nf-sign");
          if(link){
            link.querySelector("span").textContent=name;
            link.setAttribute("aria-label",name);
            link.dataset.signedIn="";
          }
          window.addEventListener("hashchange",event=>{
            event.stopImmediatePropagation();
            location.reload();
          },{once:true,capture:true});
          try{
            const {showCode}=await recoveryUI();
            if(panel.isConnected)showCode(panel,code,reloadIdentity);
            return;
          }catch{
            panel.replaceChildren();
            const text=document.createElement("p"),done=document.createElement("button");
            text.textContent="Save this one-time recovery code privately. "+code;
            done.textContent="Continue";done.onclick=reloadIdentity;panel.append(text,done);return;
          }
        }
        reloadIdentity();
      };
    }else{
      const protect=root.querySelector("[data-protect]");
      recoveryUI().then(({manage})=>{
        if(protect.isConnected)manage(protect,request,user,recovery,state=>recovery=state);
      }).catch(()=>protect.textContent="Reconnect and reload to manage recovery.");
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
  async function resume(){
    await ready;
    if(signingIn||checking)return;
    if(user)void flush();
    if(!canRefresh())return;
    checking=true;
    try{
      const state=await session(true);
      if(signingIn||!canRefresh())return;
      const typing=document.querySelector("[data-account-form] input:valid, [data-recover]:not([hidden])");
      if(state.user?.id!==user?.id||(!available&&!typing)||(state.full!=null&&state.full!==membership?.full))location.reload();
    }catch{/* A failed recheck leaves the current session and local progress intact. */}
    finally{checking=false;}
  }
  window.addEventListener("online",resume);
  window.addEventListener("focus",resume);
  window.addEventListener("pageshow",e=>{if(e.persisted)void resume();});
  window.addEventListener("storage",e=>{if(e.key==="nf.identity-change")location.reload();});
  return {ready,request,privacy,get available(){return available;},get signingIn(){return signingIn;},get membership(){return membership;},get user(){return user;},read,write,view,connect,get status(){return status;}};
})();
