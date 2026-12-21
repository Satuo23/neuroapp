import assert from "node:assert/strict";
import test from "node:test";
import "../assets/progress.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const { activeGames,games,labs }=await import("../assets/modules/data.js");
const { gameBar,gameLaunch,updateProgress }=await import("../assets/modules/game-frame.js");
const { duelNames,duelToolbar }=await import("../assets/modules/multiplayer.js");
const { courses,stageRecap }=await import("../assets/modules/campaign.js");
const { briefing }=await import("../assets/expeditions/view.js");
const { totalFor }=await import("../assets/modules/races.js");

test("every active game has one launch pair and a common set of session actions",()=>{
  for(const game of activeGames){
    const launch=gameLaunch(game,labs[game.lab],'<select id="mode"></select>',courses[game.id]?briefing(game.id):{});
    assert.equal(launch.match(/data-start=/g).length,2,game.name);
    assert.equal(launch.match(/data-quick/g).length,1);
    assert.match(launch,/<h1>.+<\/h1>/);
    for(const mode of game.modes){
      const bar=gameBar({game,opt:{mode},total:totalFor(game.id,mode)});
      assert.deepEqual(bar.match(/data-(?:session-home|pause|session-exit)/g),["data-session-home","data-pause","data-session-exit"]);
      assert.equal(bar.match(/game-track/g).length,1);
      assert.ok(bar.length<2500,"Long sessions use a continuous track");
    }
  }
});

test("feedback marks only settled rounds and timed progress ignores the round count",()=>{
  const game=games[0];
  const session={game,opt:{mode:"Classic"},index:2,total:10,trials:[{correct:true},{correct:false}]};
  const html=gameBar(session);
  assert.match(html,/class="hit"><\/i><i class="miss"><\/i><i class="current"/);
  assert.match(html,/03 \/ 10/);
  const paused=gameBar({game},{screen:"Paused"});
  assert.doesNotMatch(paused,/data-pause|game-track/);
  const fill={style:{width:"42%"}};
  const host={querySelector:s=>s===".game-fill"?fill:null};
  updateProgress(host,{correct:true},{game:games[8],index:3,total:99999});
  assert.equal(fill.style.width,"42%");
  updateProgress(host,{correct:false},{game:games[29],index:49,total:100});
  assert.equal(fill.style.width,"50%");
});

test("the two simplified attention games have set scores without destination previews",()=>{
  for(const game of [2,8]){
    assert.deepEqual(briefing(game).previews,[]);
    const trials=Array.from({length:10},(_,i)=>({correct:i%3!==0}));
    const detail=stageRecap({game,completed:true,trials});
    assert.doesNotMatch(detail,/\.webp|url\(/);
    assert.equal(detail.match(/Set [123]/g).length,3);
    assert.equal(detail.match(/class="hit"/g).length,6);
    assert.equal(detail.match(/class="miss"/g).length,4);
  }
});

test("each multiplayer title keeps its original sound and back actions",()=>{
  for(const [id,back,audio] of [["body","back","sound"],["draw","back","sound"],["mine","back","sound"],["heist","home","audio"],["sunfall","back","sound"],["skyspell","exit","audio"],["rift","exit","audio"]]){
    const actions=[];
    const header=duelToolbar(id,(name,body)=>{actions.push(name);return body;});
    assert.ok(header.includes("<strong>"+duelNames[id]+"</strong>"));
    assert.equal(actions[0],back);
    assert.equal(actions.at(-1),audio);
    assert.equal(actions.includes("help"),["body","draw","mine","heist","sunfall"].includes(id));
    assert.doesNotMatch(header,/data-pause/);
  }
});
