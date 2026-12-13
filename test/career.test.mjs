import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/progress.js';

globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const {games} = await import('../assets/modules/data.js');
const {career,levelFor,styleFor} = await import('../assets/modules/career.js');
const {compareRace,highlightRound,raceOptions,raceSummary,signalSchedule,supportsRace,topics,totalFor,variantFor} =
  await import('../assets/modules/races.js');
const {ghostHud,raceChoices} = await import('../assets/modules/race-view.js');
const progress = globalThis.NeuroforgeProgress;
const sunday = new Date(2026,11,13,12);
const monday = new Date(2026,11,14,12);
function session(id, day=7, extra={}) {
  const game=extra.game??16;
  const mode=extra.mode??games[game-1].modes[0];
  const variant=variantFor(game,{numberLevel:3,deadline:4,topic:topics[1]});
  const date=new Date(2026,11,day,12);
  const trials=Array.from({length:totalFor(game,mode)},(_,i)=>({
    level:1+i%7,correct:true,rt:430,condition:game===22 && mode==="Mixed"?"Addition":mode
  }));
  return {id,game,mode,variant,date:date.toISOString(),localDay:progress.dayKey(date),trials,completed:true,...extra};
}
function timed(n,rt=400){
  return session("example").trials.map((t,i)=>({...t,correct:i<n,rt}));
}

test('history is credited once, including older sessions, and assessments and abandoned runs do not score',()=>{
  const first=session('a',7,{completed:undefined}), second=session('b');
  const data=[second,first,first,session('c',8,{practice:true}),session('d',8,{assessment:'test'}),
    session('e',8,{completed:false}),session('f',8,{trials:[]})];
  const pilot=career(data,sunday);
  assert.equal(pilot.xp,170);
  assert.equal(pilot.awards.get('a').gain,90);
  assert.equal(pilot.awards.get('b').gain,80);
  assert.equal(pilot.totals.runs,2);
  assert.deepEqual([...pilot.earned.keys()],['runs','chain']);
  assert.deepEqual(career([...data].reverse(),sunday),pilot);
  assert.equal(career([],sunday).xp,0);
});

test('Monday resets only weekly progress, all three bonuses trigger once, local days drive streaks',()=>{
  const runs=[16,17,18,16,16,16,16].map((game,i)=>session('s'+i,7+i,{game}));
  const a=career(runs,sunday), b=career(runs,monday);
  assert.deepEqual(a.week,{runs:7,games:3,days:7});
  assert.deepEqual(b.week,{runs:0,games:0,days:0});
  assert.equal(a.xp,7*90+3*30);
  assert.equal(a.xp,b.xp);
  assert.equal(a.awards.get('s2').completed.length,2);
  assert.equal(b.totals.streak,7);
  assert.equal(b.earned.get("streak"),'2026-12-13');
  assert.equal(b.earned.get("gold"),'2026-12-09');
  const shifted=career(runs.map(s=>({...s,localDay:'2026-12-14'})),monday);
  assert.equal(shifted.week.days,1);
  assert.equal(shifted.totals.streak,1);
});

test('all mastery thresholds, separate Gold days, cosmetic unlocks and guided practice',()=>{
  const runs=[7,8,9,10,10,10,10,10].map((n,i)=>session("r"+i,[7,7,7,7,7,7,8,9][i],{trials:timed(n)}));
  const c=career(runs);
  assert.deepEqual([...c.awards.values()].map(a=>a.tier),[1,1,2,3,3,4,4,5]);
  assert.equal(c.totals.diamond,1);
  assert.equal(c.awards.get('r2').style.id,'tide');
  assert.equal(styleFor("quasar",levelFor(1199)).id,"classic");
  assert.equal(styleFor("quasar",levelFor(1200)).id,"quasar");
  const guided=career([session("write",8,{game:31,trials:[{correct:null,rt:null}]})]);
  assert.equal(guided.xp,50);
  assert.equal(guided.gamesPlayed.get(31).best,null);
  assert.equal(guided.totals.gold,0);
});

test('signal XP and mastery use balanced accuracy, holding every signal earns no medal',()=>{
  const watch=session("watch",7,{game:3});
  watch.trials.forEach((t,i)=>{t.target=i%5===1;t.correct=!t.target;t.rt=null;});
  const c=career([watch]);
  assert.equal(c.xp,70);
  assert.equal(c.gamesPlayed.get(3).tier,0);
  const reverse=flags=>flags.reverse();
  watch.trials[0].target=true;
  const flags=signalSchedule(watch,reverse);
  assert.equal(flags.filter(Boolean).length,7);
  assert.ok(flags.every((f,i)=>i%5!==1 || f));
  const hunter={game:6,trials:[{target:true},{target:false}]};
  assert.deepEqual(signalSchedule(hunter,reverse),[false,true]);
  assert.equal(hunter.trials[0].target,true);
});

test('replay contracts for every eligible mode preserve options and require a complete tracked course',()=>{
  assert.equal(games.filter(g=>supportsRace(g.id)).length,33);
  for(const game of games) {
    for(const mode of game.modes) {
      if(game.id===9)continue;
      const s=session('abc',7,{game:game.id,mode});
      const opt=raceOptions(s);
      if(!supportsRace(game.id)){ assert.equal(opt,null);continue; }
      assert.equal(opt?.mode,mode,game.name);
      assert.equal(opt.ghost,s);
      assert.equal(opt.quick,true);
      if(game.id===22)assert.deepEqual([opt.numberLevel,opt.deadline],[3,4]);
      if(game.id===33)assert.equal(opt.topic,topics[1]);
      assert.equal(raceOptions({...s,trials:s.trials.slice(1)}),null);
      assert.equal(raceOptions({...s,mode:"Other"}),null);
    }
  }
  const source=session('run');
  for(const bad of [{game:'16'},{assessment:'x'},{practice:true},{date:"abc"},{id:' '},{variant:"abc"},{completed:false}]){
    assert.equal(raceOptions({...source,...bad}),null);
  }
  assert.equal(raceOptions(session('a',7,{game:6,colourCues:true}),false),null);
  const mixed=session('b',7,{game:22});
  mixed.trials[0].condition='Other';
  assert.equal(raceOptions(mixed),null);
  source.trials[0].level=8;
  assert.equal(raceOptions(source),null);
});

test('correct answers outrank time, timed hits break ties and missing times are never treated as zero',()=>{
  const source=session('a',7,{trials:timed(8)});
  const race=(n,rt)=>session('b',8,{ghostId:'a',trials:timed(n,rt)});
  for(const [n,rt,result] of [[7,70,-1],[9,980,1],[8,300,1],[8,600,-1],[8,400,0],[8,null,0]]){
    assert.equal(compareRace(race(n,rt),source).outcome,result);
  }
  assert.deepEqual(raceSummary(timed(2,501)),{hits:2,median:501,spread:null});
  const win=race(10,500),c=career([source,win]);
  assert.equal(c.awards.get('b').gain,110);
  assert.equal(c.totals.wins,1);
  assert.equal(c.earned.get('wins'),'2026-12-08');
  assert.deepEqual(raceChoices(c.runs),[win]);
  assert.equal(progress.best(win,c.runs),"");
  assert.match(progress.personalRecord(source,c.runs),/80%/);
  assert.match(progress.card(games[15],c.runs,c.gamesPlayed.get(16).tier),/Gold/);
  assert.equal(career([win]).totals.wins,0);
  assert.equal(compareRace(race(9,300),{...source,id:'wrong'}),null);
  assert.equal(compareRace(race(9,300),{...source,date:monday.toISOString()}),null);
  win.trials[3].level=7;
  assert.equal(compareRace(win,source),null);
});

test('HUD conceals future splits and replay identifies the round that decided the lead',()=>{
  const ghost=session('a',7,{trials:timed(8,786)}), you=timed(10,498);
  const hud=trials=>ghostHud({trials,opt:{ghost},level:1,total:10});
  assert.doesNotMatch(hud([]),/786|8\/10/);
  assert.match(hud(you.slice(0,1)),/786 ms/);
  assert.equal(highlightRound(you,ghost.trials).round,9);
  assert.equal(highlightRound(ghost.trials,you).round,9);
  assert.equal(highlightRound(you,timed(10,600)).round,1);
  assert.equal(highlightRound(you,you),undefined);
});

test('the trend viewer isolates modes, keeps only 12 comparable runs and handles missing reaction times',async()=>{
  const {trendGroups,trendPoint}=await import('../assets/modules/trends.js');
  const sessions=Array.from({length:14},(_,i)=>session("s"+String(i).padStart(2,"0"),i+1));
  sessions.push(session("sound",15,{mode:"Auditory"}),session("abandoned",16,{completed:false}),
    session("race",17,{ghostId:"s10"}),session("other",18,{variant:"legacy"}),
    session("test",19,{assessment:"test"}),session("practice",20,{game:31,trials:[{correct:null,rt:null}]}));
  const groups=trendGroups(career(sessions).runs);
  assert.deepEqual(groups.map(g=>g.length),[12,1,1]);
  assert.equal(groups[0][0].id,"s02");
  assert.equal(groups[0].at(-1).id,"s13");
  const point=trendPoint(session("untimed",1,{trials:timed(7,null)}));
  assert.equal(point.median,null);
  assert.equal(point.spread,null);
  assert.equal(point.accuracy,70);
});
