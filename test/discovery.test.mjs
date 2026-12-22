import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createServer} from "node:http";
import {once} from "node:events";
import {mkdtemp,rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import path from "node:path";
import {duelNames} from "../assets/modules/multiplayer-rooms.js";
import {inPlan} from "../assets/modules/entitlements.js";

const origin="https://cereora.com";
const readData=html=>JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
const links=html=>[...html.matchAll(/href="(\/games\/[a-z0-9-]+\/)"/g)].map(m=>m[1]);

test("guide files and sitemap are current",()=>{
  execFileSync(process.execPath,[fileURLToPath(new URL("../scripts/build-guides.mjs",import.meta.url)),"--check"]);
});

test("public discovery routes, metadata and game launches agree with the catalogue",async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),"cereora-guides-"));
  process.env.CEREORA_CPANEL="1";
  process.env.DATA_DIR=dir;
  process.env.NF_BILLING_MODE="preview";
  const server=createServer();
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(async()=>{server.close();await rm(dir,{recursive:true,force:true});});
  const local="http://127.0.0.1:"+server.address().port;
  process.env.PUBLIC_ORIGIN=local;
  const {handleRequest}=await import("../server.mjs");
  server.on("request",handleRequest);
  const get=(url,init)=>fetch(local+url,{redirect:"manual",...init});
  async function document(url,type) {
    const res=await get(url);
    assert.equal(res.status,200,url);
    assert.ok(res.headers.get("content-type").startsWith(type));
    assert.ok(!res.headers.has("set-cookie"));
    const body=await res.text();
    assert.equal(+res.headers.get("content-length"),Buffer.byteLength(body));
    const head=await get(url,{method:"HEAD"});
    assert.equal(head.status,200);
    assert.equal(head.headers.get("etag"),res.headers.get("etag"));
    assert.equal(await head.text(),"");
    assert.equal((await get(url,{headers:{"If-None-Match":res.headers.get("etag")}})).status,304);
    return body;
  }
  const robots=await document("/robots.txt","text/plain");
  assert.match(robots,/^Sitemap: https:\/\/cereora\.com\/sitemap\.xml$/m);
  const sitemap=await document("/sitemap.xml","application/xml");
  const locations=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  const home=await document("/","text/html");
  assert.ok(home.includes('href="/games/"') && links(home).length>=4);
  assert.equal(readData(home).url,origin+"/");
  const head = home.split("</head>")[0];
  assert.match(head, /<meta name="google-site-verification" content="[A-Za-z0-9_-]+" \/>/);
  assert.doesNotMatch(head, /googletagmanager\.com|google-analytics\.com/);
  const directory=await document("/games/","text/html");
  const routes=links(directory);
  const listing=readData(directory)["@graph"][0].mainEntity.itemListElement;
  assert.deepEqual(listing.map(i=>i.url),routes.map(route=>origin+route));
  assert.deepEqual(new Set(locations),new Set([origin+"/",origin+"/games/",...routes.map(route=>origin+route)]));
  assert.equal(locations.length,routes.length+2);
  assert.ok(links(home).every(route=>routes.includes(route)));
  await document("/games/guide.css","text/css");
  await document("/assets/account/analytics-choice.css","text/css");
  await document("/assets/modules/guide-analytics.js","text/javascript");
  function checkGuideScripts(html) {
    assert.deepEqual(html.match(/<script\b[^>]*>/gi), [
      '<script type="module" src="/assets/modules/guide-analytics.js">',
      '<script type="application/ld+json">'
    ]);
    assert.doesNotMatch(html,/noindex|stripe\.com|googletagmanager|google-analytics\.com/);
    assert.ok(html.includes('href="/assets/account/analytics-choice.css"'));
  }
  checkGuideScripts(directory);
  globalThis.NeuroforgeAccounts={user:null};
  globalThis.matchMedia=()=>({matches:false});
  const {activeGames}=await import("../assets/modules/data.js");
  const games=new Map(activeGames.map(g=>[g.name,g.id]));
  for(const [id,name] of Object.entries(duelNames)) games.set(name,id);
  assert.equal(routes.length,games.size);
  const titles=new Set(),descriptions=new Set();
  for(const route of routes){
    const html=await document(route,"text/html");
    const [game,trail]=readData(html)["@graph"];
    assert.equal(game["@type"],"VideoGame");
    assert.equal(game.url,origin+route);
    assert.equal(trail["@type"],"BreadcrumbList");
    assert.equal(trail.itemListElement.at(-1).item,game.url);
    assert.ok(html.includes('<link rel="canonical" href="'+game.url+'">'));
    assert.ok(html.includes('property="og:url" content="'+game.url+'"'));
    assert.ok(html.includes('<h1>'+game.name+'</h1>'));
    assert.ok(html.includes("<details>")&&html.includes("How to play"));
    checkGuideScripts(html);
    assert.ok(links(html).length===3&&links(html).every(url=>routes.includes(url)&&url!==route));
    titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    descriptions.add(html.match(/name="description" content="(.+?)"/)[1]);
    const id=games.get(game.name);
    assert.ok(games.delete(game.name),game.name);
    const solo=typeof id==="number";
    assert.ok(html.includes('class="play" href="/#/'+(solo?"exercise/"+id:id)+'"'));
    if(solo)assert.ok(html.includes(id===20?"Try level 1":inPlan(id,false)?"Play now":"Open in Pro"));
    assert.equal((await get(new URL(game.image).pathname,{method:"HEAD"})).status,200);
  }
  assert.equal(games.size,0);
  assert.equal(titles.size,routes.length);
  assert.equal(descriptions.size,routes.length);
  for(const route of ["/games/",...routes]){
    const res=await get(route.slice(0,-1)+"?ref=test");
    assert.equal(res.status,308);
    assert.equal(res.headers.get("location"),route+"?ref=test");
  }
  for(const route of ["/games/unknown","/games/unknown/","/games/lightspeed/index.html",
    "/games/a/b/","/games/guide.js","/games/%2fserver.mjs","/other.xml","/other.txt",
    "/private/training.sqlite","/scripts/game-guides.mjs","/server.mjs"]){
    assert.equal((await get(route)).status,404,route);
  }
  for(const route of ["/robots.txt","/sitemap.xml","/games/",routes[0]])
    assert.equal((await get(route,{method:"POST"})).status,405);
});
