// Keep recovery secrets out of URLs, saved preferences and browser storage.
const style=document.createElement("link");
style.rel="stylesheet";
style.href=new URL("./recovery.css",import.meta.url).href;
document.head.append(style);

const field=(label,attrs)=>`<label class="field">${label}<input required ${attrs}></label>`;
const password=field("Current password",'name="password" type="password" autocomplete="current-password"');
const username=field("Username",'name="name" autocomplete="username" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="32" minlength="3"');
const submit=label=>`<button class="btn primary" type="submit">${label}</button><output role="status"></output>`;
const action=(id,label)=>`<button class="rc-link" type="button" data-rc="${id}">${label}</button>`;
const help=`<details><summary>Still locked out?</summary>
  <p>Check your password manager for cereora.com and any older NeuroForge login. If you’re still signed in on another device, keep it signed in and sync your progress.</p>
  <p>Check spam and allow a few minutes for delivery. If you never verified an email or can’t access your inbox, contact <a href="mailto:devs@cereora.com?subject=Cereora%20account%20recovery">devs@cereora.com</a> with your username for an ownership check. Never send passwords, codes or card details.</p></details>`;

function bindForm(box,run){
  const form=box.querySelector("form"),button=form.querySelector('[type="submit"]'),note=form.querySelector("output");
  form.onsubmit=async e=>{
    e.preventDefault();
    if(button.disabled)return;
    const values=Object.fromEntries(new FormData(form));
    button.disabled=true;note.textContent="Please wait…";
    try{await run(values,form,note);}
    catch(err){note.textContent=err.name==="TimeoutError"||err.name==="TypeError"?"Connection interrupted. Check your connection and try again.":err.message;}
    finally{button.disabled=false;}
  };
  return form;
}

export function showCode(box,code,done){
  box.innerHTML=`<div class="rc">
    <div class="rc-kicker">Account recovery</div><h2 tabindex="-1">Save your recovery code</h2>
    <p>Keep this in your password manager. You can use it once to reset your password. It won’t be shown again.</p>
    <code dir="ltr"></code>
    ${action("copy","Copy code")}<output role="status"></output>
    <p>Never share this code, even with support.</p>
    <button class="btn primary" type="button">Continue</button></div>`;
  const secret=box.querySelector("code"),note=box.querySelector("output");
  secret.textContent=code;
  box.querySelector("h2").focus();
  box.querySelector("[data-rc=copy]").onclick=async()=>{
    try{await navigator.clipboard.writeText(code);note.textContent="Copied. Save it somewhere private.";}
    catch{note.textContent="Select and copy the code above.";}
  };
  box.querySelector(".btn").onclick=()=>{box.replaceChildren();done();};
}

export function recover(panel,request,state){
  const login=panel.querySelector("[data-sign-in]"),box=panel.querySelector("[data-recover]");
  const account=login.querySelector("[data-account-form]");
  let name=account.elements.username.value.trim();
  account.elements.password.value="";
  login.hidden=true;
  box.hidden=false;
  box.className="rc";
  function back(success=false){
    box.replaceChildren();box.hidden=true;login.hidden=false;
    login.querySelector('[data-auth-mode=login]').click();
    account.elements.username.value=name;
    account.elements.password.value="";
    if(success)login.querySelector("[data-account-message]").textContent="Password updated. Sign in with your new password.";
    (name?account.elements.password:account.elements.username).focus();
  }
  function step(title,intro,body){
    box.innerHTML=`${action("back","← Back to sign in")}
      <div class="rc-kicker">Account recovery</div><h2 tabindex="-1">${title}</h2><p>${intro}</p>
      ${body}${help}`;
    const field=box.querySelector('input[name="name"]');
    if(field)field.value=name;
    box.querySelector('[data-rc=back]').onclick=()=>{if(field)name=field.value.trim();back();};
    box.querySelector("h2").focus();
  }
  function start(receipt=false){
    step(receipt?"Use your Pro receipt":"Forgot your password?",receipt?
      "For older Pro accounts without a verified recovery email. Enter the number from your latest paid invoice or receipt. We’ll send a code only to the inbox on that invoice.":
      "If you verified a recovery email in your account, we can send a code there.",
      `<form method="post">${username}
        ${receipt?field("Receipt or invoice number",'name="receipt" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="70"'):""}
        ${submit("Email me a code")}</form>
        <div class="rc-options">
        ${state.receiptAvailable?action("switch",receipt?"Use recovery email":"Use a Pro receipt"):""}
        ${action("code","I already have a code")}</div>`);
    const capture=()=>name=box.querySelector('input[name="name"]').value.trim();
    const toggle=box.querySelector('[data-rc=switch]');
    if(toggle)toggle.onclick=()=>{capture();start(!receipt);};
    bindForm(box,async(data,form)=>{
      await request("forgot-password",{name:data.name.trim(),...(receipt?{receipt:data.receipt.trim()}:{})});
      form.reset();
      if(!form.isConnected)return;
      name=data.name.trim();reset(receipt?"receipt":"email");
    });
    box.querySelector('[data-rc=code]').onclick=()=>{capture();reset(false);};
  }
  function reset(sent){
    step("Choose a new password",sent==="receipt"?
      "If the payment matches an eligible account, check the inbox that received your Pro invoice. The code expires in 15 minutes. Check spam too.":sent?
      "If this username has a verified recovery email, a code is on its way. Check spam too. The code expires in 15 minutes.":
      "Use your saved code exactly as shown, or enter the temporary code you received.",
      `<form method="post">${username}
        ${field("Recovery code",'name="code" type="password" autocomplete="one-time-code" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="128"')}
        ${field("New password · 12 characters or more",'type="password" autocomplete="new-password" minlength="12" name="password"')}
        ${field("Confirm new password",'type="password" autocomplete="new-password" minlength="12" name="repeat"')}
        <label class="rc-show"><input type="checkbox"> Show passwords</label>
        <p>Resetting signs out all devices. Your progress and membership stay with your account.</p>
        ${submit("Reset password")}</form>${state.emailAvailable?action("again","Request another code"):""}`);
    const form=bindForm(box,async(data,form,note)=>{
      name=data.name.trim();
      if(data.password!==data.repeat){
        note.textContent="Passwords don’t match. Re-enter the second password.";
        form.elements.repeat.select();return;
      }
      await request("reset-password",{name,code:data.code.trim(),password:data.password});
      form.reset();
      if(form.isConnected)back(true);
    });
    form.querySelector('[type="checkbox"]').onchange=e=>{
      for(const key of ["password","repeat"])form.elements[key].type=e.target.checked?"text":"password";
    };
    if(state.emailAvailable)box.querySelector("[data-rc=again]").onclick=()=>{name=form.elements.name.value.trim();start(sent==="receipt");};
    if(name&&!sent)form.elements.code.focus();
  }
  if(state.emailAvailable&&location.hash!=="#/account/code")start(!!state.receiptAvailable&&location.hash==="#/account/receipt");
  else reset(false);
}

export function manage(box,request,user,initial,onChange){
  let state=initial;
  box.className="rc rc-manage";
  const send=(route,values)=>request(route,{...values,owner:user.id});
  function update(next){
    state=next;onChange(state);
  }
  function render(message=""){
    box.innerHTML=`<div class="rc-kicker">Account recovery</div>
      <h2>Keep access to your account</h2><output role="status"></output>
      ${state.emailAvailable||state.verified?`<section><h3>Recovery email</h3>
        <p data-email></p>
        ${state.emailAvailable?action("email",state.verified?"Change email":"Add recovery email"):""}
        ${state.verified?action("remove","Remove email"):""}</section>`:""}
      <section><h3>Backup code</h3><p>${state.hasCode?"A code is set. Generating another replaces it.":"Generate a one-time code and save it in your password manager."}</p>
      ${action("generate",state.hasCode?"Replace backup code":"Generate backup code")}</section>`;
    box.querySelector("output").textContent=message;
    const addr=box.querySelector("[data-email]");
    if(addr)addr.textContent=state.verified?"Verified · "+state.maskedEmail:"Verify an email now so you can request a reset if you forget your password.";
    for(const b of box.querySelectorAll("button"))b.onclick=()=>edit(b.dataset.rc);
  }
  function edit(kind){
    const verify=kind==="verify";
    const [title,intro,route,label]={
      email:["Verify your email","Enter your current password. We’ll send an 8-digit code to this address.","recovery-email-start","Send verification code"],
      verify:["Check your inbox","Enter the 8-digit code here within 15 minutes. Keep this browser open.","recovery-email-confirm","Verify email"],
      remove:["Remove recovery email?","You’ll need your backup code if you forget your password.","recovery-email-remove","Remove recovery email"],
      generate:["Create a backup code","This will replace any previous backup code. Save the new one privately.","recovery","Generate code"]
    }[kind];
    box.innerHTML=`${action("cancel","← Recovery settings")}<h2 tabindex="-1">${title}</h2><p>${intro}</p>
      <form method="post">${kind==="email"?field("Recovery email",'type="email" name="email" maxlength="254" autocomplete="email"'):""}
      ${verify?field("Verification code",'name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" maxlength="8"'):password}
      ${submit(label)}</form>`;
    box.querySelector("h2").focus();
    box.querySelector("button").onclick=()=>render();
    bindForm(box,async(values,form)=>{
      const result=await send(route,values);
      form.reset();
      if(kind==="generate")update({...state,hasCode:true});
      else if(result.recovery)update(result.recovery);
      if(!form.isConnected)return;
      if(kind==="generate")return showCode(box,result.code,render);
      if(kind==="email")return edit("verify");
      render(verify?"Recovery email verified.":"Recovery email removed.");
    });
  }
  render();
}
