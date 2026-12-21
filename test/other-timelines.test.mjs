import test from "node:test";
import assert from "node:assert/strict";

globalThis.matchMedia=()=>({matches:false});
globalThis.document={addEventListener(){}};
globalThis.window={WebGL2RenderingContext:true,addEventListener(){}};
globalThis.requestAnimationFrame=()=>1;
globalThis.cancelAnimationFrame=()=>{};
const account=globalThis.NeuroforgeAccounts={user:null};
const {enter}=await import("../assets/other/game.js");

// Exercise the real entry and menu handler without drawing the avatar.
async function open(route,mode,full){
  account.membership={mode,full};
  const controller=new AbortController(),panel={};
  const el={
    classList:{toggle(){}},style:{setProperty(){}},dataset:{},
    addEventListener(name,fn){if(name==="click")this.click=fn},
    querySelector(sel){return sel===".oy-panel"?panel:this},
    setAttribute(){},close(){},focus(){}
  };
  try{
    await enter(el,controller.signal,route,()=>{});
    if(route==="other"){
      assert.match(panel.innerHTML,full?/3 futures/:/Try Instinct/);
      el.click({target:{closest:()=>({dataset:{oy:"paths"}})}});
    }
    return panel.innerHTML;
  }finally{controller.abort()}
}

test("Timelines offers three trainable rivals on first visit and via the Pro link in preview",async()=>{
  const html=await open("other","preview",true);
  assert.equal(html,await open("other/timelines","preview",true));
  assert.equal(html.match(/data-oy="train"/g)?.length,3);
  assert.match(html,/href="#\/membership"/);
  for(const rival of ["Instinct","Precision","Harmony"])assert.ok(html.includes("<strong>"+rival+"</strong>"));
  assert.match(await open("other","live",true),/Three futures/);
});
test("Free keeps the Instinct sample and membership link at both entry points",async()=>{
  const html=await open("other","live",false);
  assert.equal(html,await open("other/timelines","live",false));
  assert.match(html,/Meet Instinct/);
  assert.match(html,/href="#\/membership"/);
  assert.doesNotMatch(html,/data-oy="train"/);
});
