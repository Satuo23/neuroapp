import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=readFileSync(new URL("../assets/accounts.js",import.meta.url),"utf8");
const guest={user:null,membership:{mode:"live",full:false}};
const user={id:"test-id",name:"pilot"};
const player={user,prefs:{plan:[6]},sessions:[],membership:{mode:"live",full:true}};
const lost=()=>{throw TypeError("Failed to fetch");};
const failure=(status,error)=>()=>Response.json({error},{status});

async function open(replies,hash="#/account",state=null){
  const events={},calls=[],changes=[],stored=new Map();
  const label={},link={dataset:{},querySelector:()=>label,setAttribute(k,v){this[k]=v;}};
  const location={protocol:"https:",hash,href:"https://cereora.com/"+hash,reload(){changes.push("reload");}};
  const history={state,replaceState(next,_,url){this.state=next;changes.push(url);}};
  const ctx={
    location,history,crypto,AbortController,structuredClone,navigator:{onLine:true},
    setTimeout(fn,ms){if(ms===350)queueMicrotask(fn);},clearTimeout(){},
    localStorage:{setItem:(k,v)=>stored.set(k,v),getItem:k=>stored.get(k)},
    document:{querySelectorAll:()=>[],querySelector:s=>s===".nf-sign"?link:null,createElement:()=>({})},
    window:{addEventListener:(type,fn)=>events[type]=fn},
    async fetch(url,options){
      calls.push([url,options.method,options.credentials,options.cache]);
      const next=replies.shift();
      return typeof next==="function"?next():Response.json(next);
    }
  };
  runInNewContext(source,ctx);
  const account=ctx.NeuroforgeAccounts;
  await account.ready;
  const button={},message={},retry={},password={value:"test-only"},username={value:"Pilot"};
  const panel={isConnected:true,
    replaceChildren(){},append(text,done){this.done=done;},
    querySelector:s=>s==="[data-recheck]"?retry:{},
    querySelectorAll:()=>[button,username,password]
  };
  const form={username,password,closest:()=>panel};
  const root={
    querySelector:s=>s==="[data-account-form]"?form:s==="[data-account-message]"?message:null,
    querySelectorAll:()=>[]
  };
  function submit(){
    account.connect(root,true);
    return form.onsubmit({preventDefault(){}});
  }
  return {account,submit,changes,events,location,history,calls,message,button,retry,password,stored,label,link,panel};
}

test("an interrupted or truncated startup read is retried, including after login",async()=>{
  for(const fault of [lost,()=>new Response("{",{headers:{"Content-Type":"application/json"}}),failure(503,"Busy")]){
    const p=await open([fault,player],"#/home",{nfSigningIn:true});
    assert.equal(p.account.user.name,user.name);
    assert.deepEqual([...p.account.read("plan")],[6]);
    assert.equal(p.account.membership.full,true);
    assert.equal(p.history.state,null);
    assert.deepEqual(p.calls,Array(2).fill(["./api/me","GET","same-origin","no-store"]));
    assert.deepEqual(p.changes,[p.location.href]);
  }
});

test("a lost login reply or existing session is confirmed without replaying the password",async()=>{
  for(const fault of [lost,failure(409,"Sign out before switching accounts.")]){
    const p=await open([guest,fault,{user}],"#/membership/annual");
    await Promise.all([p.submit(),p.submit()]);
    assert.deepEqual(p.calls.map(c=>c.slice(0,2)),[
      ["./api/me","GET"],["./api/login","POST"],["./api/me?identity=1","GET"]
    ]);
    assert.deepEqual(p.changes,[p.location.href,"reload"]);
    assert.equal(p.password.value,"");
    assert.ok(p.stored.has("nf.identity-change"));
    assert.equal(p.history.state.nfSigningIn,true);
    assert.equal(p.account.user,null,"guest preferences stay isolated until the reload");
  }
});

test("a different session, an unreachable server or a rejected password cannot confirm login",async()=>{
  for(const [replies,pattern,count] of [
    [[lost,{user:{id:"other-id",name:"other"}}],/Another account/,3],
    [[lost,guest],/connection/,3],
    [[lost,lost,lost],/connection/,4],
    [[failure(401,"Incorrect username or password.")],/Incorrect username or password/,2],
    [[failure(429,"Too many attempts.")],/Too many attempts/,2]
  ]){
    const p=await open([guest,...replies]);
    await p.submit();
    assert.match(p.message.textContent,pattern);
    assert.equal(p.calls.length,count);
    assert.equal(p.button.disabled,false);
    assert.deepEqual(p.changes,[]);
    assert.ok(!p.stored.has("nf.identity-change"));
  }
});

test("an unconfirmed session offers a retry, and a missing cookie gets distinct guidance",async()=>{
  const p=await open([lost,lost,{user}],"#/home",{nfSigningIn:true});
  assert.equal(p.account.available,false);
  assert.match(p.account.view(String),/Check account again/);
  assert.deepEqual(p.changes,["#/account"]);
  await p.events.online();
  assert.deepEqual(p.changes,["#/account","reload"]);
  const missing=await open([guest],"#/home",{nfSigningIn:true});
  assert.deepEqual(missing.changes,["#/account"]);
  assert.match(missing.account.view(String),/Allow cookies/);
});

test("the recovery screen shows the account even if the optional recovery module is offline",async()=>{
  const p=await open([guest,{user,code:"one-use-test"}]);
  await p.submit();
  assert.equal(p.label.textContent,user.name);
  assert.equal(p.link["aria-label"],user.name);
  assert.equal(p.account.signingIn,true);
  p.events.pageshow({persisted:true});
  await p.events.focus();
  assert.deepEqual(p.changes,[]);
  assert.equal(p.calls.length,2);
  assert.ok(!JSON.stringify([...p.stored]).includes("one-use-test"));
  p.panel.done.onclick();
  assert.equal(p.changes.at(-1),"reload");
});

test("a late login reply waits for navigation if a guest game has started",async()=>{
  const p=await open([guest,{user}]);
  const response=p.submit();
  p.panel.isConnected=false;
  p.location.hash="#/exercise/16";
  await response;
  assert.deepEqual(p.changes,[]);
  p.events.hashchange();
  assert.deepEqual(p.changes,["reload"]);
});

test("returning from another tab checks the session without interrupting play or dropping a player on connection loss",async()=>{
  const p=await open([player,lost,lost,guest],"#/exercise/16");
  await p.events.focus();
  assert.equal(p.calls.length,1);
  p.location.hash="#/home";
  await p.events.focus();
  assert.deepEqual(p.changes,[]);
  assert.equal(p.account.user.id,user.id);
  await p.events.focus();
  assert.deepEqual(p.changes,["reload"]);
});
