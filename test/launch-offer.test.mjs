import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia=()=>({matches:false});
const account=globalThis.NeuroforgeAccounts={user:null};
const {plansView}=await import('../assets/modules/plans.js');

test("Launch poll shows both AUD prices, savings and access without checkout",()=>{
  account.membership={mode:"preview",full:true};
  const html=plansView();
  for(const text of ["A$46.99","A$9.99","A$3.92","A$72.89","Original + Instinct","Level 1","All 40",'href="#/other/timelines"']){
    assert.ok(html.includes(text),text);
  }
  assert.equal(html.match(/data-interest=/g).length,2);
  assert.doesNotMatch(html,/data-payment|checkout\.stripe/);
});
test("Only configured intervals are offered and current subscribers see management",()=>{
  account.membership={mode:"test",full:false,annualAvailable:false};
  assert.match(plansView(),/Sign in to upgrade/);
  assert.doesNotMatch(plansView(),/data-payment/);
  account.user={id:"test"};
  assert.doesNotMatch(plansView(),/46\.99|data-interest=/);
  assert.match(plansView(),/data-plan="monthly"/);
  account.membership.annualAvailable=true;
  assert.match(plansView(),/data-plan="annual"/);
  assert.match(plansView(),/renews automatically/);
  account.membership.manage=account.membership.full=true;
  assert.match(plansView(),/data-payment="portal"/);
  assert.doesNotMatch(plansView(),/data-payment="checkout"/);
});
