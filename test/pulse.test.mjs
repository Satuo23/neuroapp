import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {mkdtemp,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {Readable} from "node:stream";
import {pulse} from "../assets/modules/pulse.js";

test("pulse sends only event names once per browser and honours privacy signals",t=>{
  const values=new Map(),sent=[];
  const mock=(name,value)=>{
    const prior=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>prior?Object.defineProperty(globalThis,name,prior):delete globalThis[name]);
  };
  const prefs={};
  mock("navigator",prefs);
  mock("localStorage",{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
  mock("fetch",async(url,options)=>{sent.push([url,options]);});
  prefs.globalPrivacyControl=true;pulse("visit");
  prefs.globalPrivacyControl=false;prefs.doNotTrack="1";pulse("visit");
  prefs.doNotTrack="0";values.set("nf.noPulse","1");pulse("visit");
  assert.equal(sent.length,0);
  assert.equal(values.has("nf.firstFlight"),false);
  values.clear();
  const events=["visit","first","finish","pro","annual","monthly"];
  for(const event of events){pulse(event);pulse(event);}
  pulse("return");pulse("unexpected");
  assert.equal(sent.length,events.length);
  const seen=JSON.parse(values.get("nf.firstFlight"));
  values.set("nf.firstFlight",JSON.stringify({...seen,visit:"2000-12-20"}));
  pulse("visit");pulse("visit");
  for(const [url,opts] of sent){
    assert.equal(url,"./api/pulse");
    assert.equal(opts.credentials,"omit");assert.equal(opts.referrer,"");
    assert.equal(opts.mode,"same-origin");
  }
  assert.deepEqual(sent.map(([,o])=>JSON.parse(o.body)),[...events,"return"].map(event=>({event})));
});

test("pulse endpoint accepts small same-origin aggregate counters only",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"cereora-pulse-"));
  const origin="http://127.0.0.1:45678";
  const env={CEREORA_CPANEL:"1",DATA_DIR:dir,NF_BILLING_MODE:"preview",PUBLIC_ORIGIN:origin};
  for(const [k,v] of Object.entries(env)){
    const old=process.env[k];process.env[k]=v;
    t.after(()=>old===undefined?delete process.env[k]:process.env[k]=old);
  }
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const {handleRequest}=await import("../server.mjs");
  async function send(data,headers={}){
    const req=Readable.from([Buffer.from(JSON.stringify(data??{}))]);
    req.method=data?"POST":"GET";req.url="/api/pulse";
    req.headers={"content-type":"application/json",host:new URL(origin).host,origin,...headers};
    let status;
    await handleRequest(req,{setHeader(){},writeHead(code){status=code;},end(){}});
    return status;
  }
  assert.equal(await send(null),405);
  assert.equal(await send({event:"visit"},{origin:"https://example.com"}),403);
  assert.equal(await send({event:"visit",owner:"extra"}),400);
  assert.equal(await send({event:"bad"}),400);
  assert.equal(await send({event:"v".repeat(70)}),413);
  assert.equal(await send({event:"visit"},{dnt:"1"}),200);
  assert.equal(await send({event:"first"},{"sec-gpc":"1"}),200);
  assert.equal(await send({event:"annual"}),200);
  assert.equal(await send({event:"annual"}),200);
  const db=new DatabaseSync(join(dir,"training.sqlite"),{readOnly:true});
  try{
    const rows=db.prepare("SELECT event,sum(n) n FROM first_flight_counts GROUP BY event").all();
    assert.deepEqual(rows.map(({event,n})=>[event,n]),[["annual",2]]);
  }finally{db.close();}
});
