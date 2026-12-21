// Verify access and the document bridge using only a local fixture and a mock session.
const fs = require('node:fs'), vm = require('node:vm'), path=require('node:path'), assert = require('node:assert/strict');
process.chdir(process.argv[2]);
(async () => {
for(const [mode,full] of [['preview',true],['test',false],['live',true],['live',false]]) {
  const calls=[], exported=[];
  const ctx=vm.createContext({
    window:{addEventListener(){}},location:{protocol:'https:'},navigator:{onLine:true},
    localStorage:{setItem(){},getItem(){return null;}},document:{querySelectorAll(){return[]}},
    CereoraSave:{postMessage(m){exported.push(m)}},AbortSignal,structuredClone,crypto,
    fetch:async(url,req)=>{
      calls.push([url,req.method]);
      return new Response(JSON.stringify({
        user:{id:'mock',name:'Demo'},membership:{mode,full,manage:true,annualAvailable:true},
        prefs:{},sessions:[],lastWrite:0}),{headers:{'content-type':'application/json'}})
    }
  });
  vm.runInContext(fs.readFileSync('assets/install.js','utf8'),ctx);
  vm.runInContext(fs.readFileSync('assets/accounts.js','utf8'),ctx);
  const a=ctx.NeuroforgeAccounts;
  await a.ready;
  assert.equal(a.user.name,'Demo');
  assert.equal(a.membership.mode,mode);
  const plans=new vm.SourceTextModule(fs.readFileSync('assets/modules/plans.js','utf8'),{context:ctx});
  const access=new vm.SyntheticModule(['access'],function(){this.setExport('access',()=>a.membership)},{context:ctx});
  await plans.link(spec=>{assert.equal(spec,'./membership.js');return access;});await plans.evaluate();
  const html=plans.namespace.plansView();
  assert.doesNotMatch(html,/checkout|data-payment|stripe|portal|data-interest|\$\d/i);
  assert.match(html,new RegExp(mode==='preview'?'Open preview':full?'Pro access':'Core access'));
  const privacy=a.privacy();
  assert.match(privacy,/id="android-privacy"/);assert.match(privacy,/data-private="delete-account"/);
  assert(privacy.includes("devs@cereora.com"));
  const map={}; const root={querySelector(sel){if(sel==='[data-no-pulse]'||sel==='[data-account-form]'||sel==='[data-clear-local]')return null;return map[sel]??={};},querySelectorAll(){return[];}};
  a.connect(root); await map['[data-export-account]'].onclick();
  assert.equal(exported.length,1);assert.equal(exported[0].slice(0,5),'json\n');
  assert.equal(JSON.parse(exported[0].slice(5)).user.name,'Demo');
  assert.deepEqual(calls,[['./api/me','GET'],['./api/me','GET']]);
  console.log('PASS mocked account',mode,full,'access, privacy, deletion control, JSON handoff, no checkout calls');
}
})().catch(e=>{console.error(e);process.exitCode=1;});
