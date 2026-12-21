import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";
import "../assets/workspace.js";
import {icon} from "../assets/modules/icons.js";
import {multiplayer, invitation, duelNames} from "../assets/modules/multiplayer.js";

globalThis.NeuroforgeAccounts = { user: null };
globalThis.matchMedia = () => ({ matches: false });
const {games, activeGames, labs, esc} = await import("../assets/modules/data.js");
const {gameMark,headerTools} = await import("../assets/modules/membership.js");
const {coreGames,inPlan} = await import("../assets/modules/entitlements.js");
const progress = globalThis.NeuroforgeProgress;
const programme = (runs, plan = [16, 1, 6]) => progress.programme(runs, plan, games, icon, true);
const run = game => ({
  id: String(game), game, date: new Date().toISOString(), completed: true,
  mode: "Standard", trials: [{correct: true, rt: 290}],
});

test("home programme counts unique games, ignores unfinished or assessment runs and resumes in order", () => {
  const view = programme([
    run(6), run(6), {...run(16), assessment:true}, {...run(1), completed:false},
    {...run(16), localDay:"2001-05-01"}
  ]);
  assert.match(view, /1 of 3 complete/);
  assert.match(view, /class="arc-play" href="#\/exercise\/16">Continue/);
  assert.equal((view.match(/<small>Done<\/small>/g) || []).length, 1);
  assert.match(programme([run(16)]), /class="arc-play" href="#\/exercise\/1"/);
});

test("home programme links to setup for an empty plan and performance after completion", () => {
  assert.match(programme([], []), /href="#\/programme">Choose games/);
  assert.match(programme([]), /href="#\/exercise\/16">Start training/);
  const complete = programme([run(1), run(6), run(16)]);
  assert.match(complete, /3 of 3 complete/);
  assert.match(complete, /Programme complete/);
  assert.match(complete, /href="#\/analytics">Performance/);
});

test("first flight keeps the double and multiplayer visible and defers programme setup",()=>{
  const home=first=>globalThis.NeuroforgeWorkspace.render({
    gameMark,games,esc,progress,icon,plan:[16],all:[],first,finish:"classic",resume:"",extra:"",
    events:{count:0,html:""},duels:multiplayer()
  });
  const html=home(true);
  assert.doesNotMatch(html,/studio-programme/);
  assert.ok(html.indexOf("studio-feature")<html.indexOf("arc-other"));
  assert.ok(html.includes('href="#/other"')&&html.includes('href="#/draw"'));
  assert.match(home(false),/studio-programme/);
});
test("the library opens first and preserves access to featured games, saved games and events", () => {
  const html = globalThis.NeuroforgeWorkspace.render({
    gameMark,games, esc, progress, icon, plan:[16], all:[], pilotLink:"", finish:"classic", resume:"", extra:"",
    events:{count:1,html:'<a href="#/circuit">Planetary Cups</a>'}
  });
  assert.equal(html.match(/data-feature=/g).length, 3);
  assert.match(html, /data-shelf="games" aria-pressed="true" aria-controls="shelf-games"/);
  assert.match(html, /data-filter-lab="5"[^>]*>.*Saved/);
  assert.match(html, /id="shelf-events" hidden><a href="#\/circuit"/);
});

test("the catalogue exposes each destination and keeps both layouts and search in reach", () => {
  const html = globalThis.NeuroforgeWorkspace.render({
    gameMark,games,esc,progress,icon,plan:[16,1,6],all:[],finish:"classic",resume:"",extra:"",
    events:{count:1,html:'<a href="#/prix">Grand Prix</a>'},
    duels:multiplayer()
  });
  for(const shelf of ["games","events"]) {
    assert.ok(html.includes('aria-controls="shelf-'+shelf+'"'));
    assert.equal(html.split('id="shelf-'+shelf+'"').length,2);
  }
  assert.ok(!html.includes("shelf-duels"));
  assert.ok(html.indexOf('class="mp-stage"') < html.indexOf('class="arc-library"'));
  assert.match(html, /<section class="mp-stage" aria-labelledby="mp-heading">/);
  assert.match(html, /aria-haspopup="dialog">.*Join with code/);
  assert.equal(html.match(/class="mp-poster /g).length,7);
  for (const game of ["body","draw","mine","heist","sunfall","skyspell","rift"]) {
    assert.equal(html.split('href="#/'+game+'"').length,2);
    assert.ok(html.includes('src="./assets/'+game+'/card.webp"'));
    assert.ok(html.includes('aria-label="'+duelNames[game]+', '));
  }
  assert.match(html,/ONE BODY, Mech co-op, 2–4 players/);
  assert.match(html,/DRAW OR DIE!, Draw & race, 2–6 players/);
  assert.match(html,/MINE!, Bluff & steal, 2–6 players/);
  for(const mode of ["grid","list"])assert.ok(html.includes('data-view="'+mode+'"'));
  assert.match(html,/aria-keyshortcuts="\/"/);
  assert.equal(html.match(/data-direction=/g).length,2);
  assert.equal(html.match(/class="arc-plan-row"/g).length,3);
});

test("a customised daily sequence keeps its order and links after a completed run", () => {
  const ids=[32,29,1,6,16,4];
  const view=programme([run(32)],ids);
  assert.match(view,/1 of 6 complete/);
  assert.match(view,/class="arc-play" href="#\/exercise\/29">Continue/);
  assert.deepEqual([...view.matchAll(/class="arc-plan-row" href="#\/exercise\/(\d+)"/g)].map(x=>Number(x[1])),ids);
});

test("room codes stay in the chosen game and an invite link selects its own game", () => {
  for (const key of Object.keys(duelNames)) {
    const route = "#/"+key+"/ABC234";
    assert.equal(invitation(key,"  abc-234  "),route);
    assert.equal(invitation(key," a b c 234"),route);
    assert.equal(invitation("mine","https://example.com/"+route),route);
    assert.equal(invitation(null,route.toLowerCase()),route);
  }
  assert.equal(invitation(null,"ABC234"),null);
  assert.equal(invitation("unknown","ABC234"),null);
  for(const value of ["", "ABC123", "ABCIO0", "AB234", "ABC2345", "#/other/ABC234",
    "#/constructor/ABC234", "#/mine/ABC234/more", "https://example.com/ABC234"]) {
    assert.equal(invitation("mine",value),null,value);
  }
});

test("search opens the original Omega hub, the double and each named multiplayer room",()=>{
  const targets=q=>NeuroforgeWorkspace.findExtras(q,duelNames).map(([path])=>path);
  assert.deepEqual(targets("The Omega Paradox"),["omega"]);
  assert.deepEqual(targets("Doppelgänger"),["other"]);
  assert.deepEqual(targets("The Other You"),["other"]);
  assert.deepEqual(targets("The"),[]);
  assert.deepEqual(targets(""),[]);
  assert.deepEqual(targets("draw or die"),["draw"]);
  for(const [id,title] of Object.entries(duelNames))assert.deepEqual(targets(title),[id]);
});

test("the same launch destination and action describe each tier of game access",()=>{
  const {gameLink}=NeuroforgeWorkspace;
  assert.deepEqual(gameLink(20,()=>false),{action:"Try level 1",url:"#/exercise/20",badge:"Level 1 free"});
  assert.deepEqual(gameLink(25,()=>false),{action:"Explore Pro",url:"#/membership",badge:"Pro"});
  assert.deepEqual(gameLink(25,()=>true),{action:"Play",url:"#/exercise/25",badge:""});
});

test("library explains Sora, keeps Classic instructions and reuses each progress chart per visit", t => {
  const oldDocument=globalThis.document;
  globalThis.document={baseURI:"https://example.com/"};
  t.after(()=>{ if(oldDocument)globalThis.document=oldDocument; else delete globalThis.document; });
  const nodes=new Map(), calls=[];
  function node(selector) {
    if(!nodes.has(selector))nodes.set(selector,{
      value:"",children:[],dataset:{},classList:{toggle(){}},style:{setProperty(){}},
      addEventListener(){},setAttribute(){},querySelectorAll(){return []}
    });
    return nodes.get(selector);
  }
  const visit=(all,canPlay=()=>true)=>NeuroforgeWorkspace.connect({querySelector:node,querySelectorAll:()=>[]},{
    gameMark,games,activeGames,labs,icon,esc,all,read:(_,fallback)=>fallback,mastery:new Map(),
    canPlay,progress:{celebrate(){},card(game,runs){calls.push(game.id);return runs.length?"new score":""}}
  });
  const grid=node(".arc-grid");
  let appended=0;
  grid.insertAdjacentHTML=(where,html)=>{
    assert.equal(where,"beforeend");
    assert.equal(html.match(/<article /g).length,8);
    grid.innerHTML+=html;
    appended++;
  };
  visit([]);
  for(let i=0;i<4;i++){
    grid.children.length=grid.innerHTML.match(/<article /g).length;
    node("[data-more]").onclick();
  }
  assert.equal(appended,4);
  assert.equal(grid.innerHTML.match(/<article /g).length,activeGames.length);
  assert.equal(node("[data-more]").hidden,true);
  assert.equal(calls.length,activeGames.length);
  assert.equal(new Set(calls).size,activeGames.length);
  const input=node(".arc-search input");
  input.value="Alien Intelligence";
  input.oninput();
  assert.match(grid.innerHTML,/Offer objects to Sora.*one trait/);
  assert.doesNotMatch(grid.innerHTML,/Sort each object/);
  assert.match(games[24].how,/Sort each object/);
  assert.equal(calls.length,activeGames.length);
  visit([run(25)]);
  assert.match(grid.innerHTML,/new score/);
  for(const full of [true,false]){
    input.value="";
    visit([],id=>inPlan(id,full));
    for(let batch=1;batch<Math.ceil(activeGames.length/8);batch++){
      grid.children.length=grid.innerHTML.match(/<article /g).length;
      node("[data-more]").onclick();
    }
    const cards=grid.innerHTML.split("<article ").slice(1);
    assert.equal(cards.length,activeGames.length);
    for(const card of cards){
      const id=Number(card.match(/data-save="(\d+)"/)[1]);
      const paid=!coreGames.includes(id);
      assert.equal((card.match(/class="pro-mark"/g)||[]).length,Number(paid),"Pro mark for game "+id);
      assert.ok(card.includes('href="#/'+(paid&&!full&&id!==20?"membership":"exercise/"+id)+'"'));
      if(id===20)assert.equal(card.includes("Level 1 free"),!full);
    }
  }
});

test("daily programme shows a useful initial status and identifies the last completed game",()=>{
  const view=runs=>progress.programme(runs,[1,6],games,icon);
  assert.doesNotMatch(view([]),/0-day/);
  assert.match(view([run(16)]),/Last run · Lightspeed/);
  assert.match(view([run(1),run(6)]),/href="#\/analytics"/);
});

test("only a signed-in live Pro member gets a mark next to the account name", t=>{
  const account=globalThis.NeuroforgeAccounts;
  t.after(()=>{account.user=null;delete account.membership;});
  for(const [mode,full,user,show] of [
    ["live",true,null,false],["live",false,"Free",false],["preview",true,"Guest",false],
    ["test",true,"Test",false],["live",true,"A & B",true]
  ]){
    account.user=user?{name:user}:null;
    account.membership={mode,full,manage:true};
    for(const home of [true,false]){
      const html=headerTools(home);
      assert.equal(html.includes('class="pro-mark"'),show);
      assert.equal((html.match(/href="#\/membership"/g)||[]).length,Number(show||home));
      assert.ok(html.includes('href="#/account"'));
      if(show)assert.match(html,/A &amp; B, Pro member.*Manage Cereora Pro/);
    }
  }
});

test("the Pro label reflects the catalogue, including the first-level sample",()=>{
  assert.equal(activeGames.filter(g=>gameMark(g.id)).length,activeGames.length-coreGames.length);
  for(const id of [undefined,35,37,...coreGames])assert.equal(gameMark(id),"");
  for(const full of [false,true]){
    const html=NeuroforgeWorkspace.render({games,esc,progress,icon,gameMark,plan:[16,25],all:[],
      first:false,finish:"classic",resume:"",extra:"",events:{count:0,html:""},canPlay:id=>inPlan(id,full)});
    assert.equal((html.match(/class="pro-mark"/g)||[]).length,3);
    assert.equal(html.includes("Try level 1"),!full);
    assert.ok(html.includes('class="arc-story arc-alien" href="#/'+(full?"alien":"membership")+'"'));
  }
});
