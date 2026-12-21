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

test("Cereora routes both choices through account and payment, and returning cannot unlock Pro",async t=>{
  globalThis.location={hostname:"cereora.com"};
  t.after(()=>{delete globalThis.location;delete account.view;account.user=null;});
  account.membership={mode:"live",full:false,manage:false,annualAvailable:true};
  account.user=null;
  account.view=(_,checkout)=>checkout?"Link your account":"unrelated";
  for(const [plan,amount] of [["monthly","A$9.99"],["annual","A$46.99"]]){
    assert.ok(plansView().includes('href="#/membership/'+plan+'"'));
    assert.match(plansView(plan),/Link your account/);
    assert.doesNotMatch(plansView(plan),/data-pay-form/);
    account.user={id:"owner",name:"player"};
    const page=plansView(plan);
    assert.ok(page.includes(amount));
    assert.match(page,/data-contact/);
    assert.match(page,/data-method/);
    assert.match(page,/Australian prices include GST/);
    assert.doesNotMatch(page,/checkout\.stripe\.com|type="password"/);
    account.user=null;
  }
  assert.doesNotMatch(plansView("success"),/data-pay-form|data-plan=|Your Pro plan/);
  account.membership.manage=account.membership.full=true;
  assert.match(plansView("annual"),/Manage subscription/);
  assert.doesNotMatch(plansView("monthly"),/data-pay-form/);
});
test("The embedded form requires exactly the approved live plan and total",async()=>{
  const {matchesPlan}=await import('../assets/modules/checkout.js');
  const line={quantity:1,recurring:{interval:"year",intervalCount:1}};
  const session={livemode:true,currency:"aud",lineItems:[line],total:{total:{minorUnitsAmount:4699}}};
  assert.equal(matchesPlan(session,"annual"),true);
  for(const change of [{livemode:false},{currency:"usd"},{total:{total:{minorUnitsAmount:5169}}},{lineItems:[line,line]},{lineItems:[{...line,quantity:2}]}])
    assert.equal(matchesPlan({...session,...change},"annual"),false);
  assert.equal(matchesPlan(session,"monthly"),false);
});
