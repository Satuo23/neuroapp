import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/progress.js';

const progress = globalThis.NeuroforgeProgress;
function run(id, trials, fields = {}) {
  return {id:String(id), game:16, mode:'Visual', date:new Date(2025, 0, id).toISOString(), completed:true,
    seconds:45, trials:trials.map(([correct,rt]) => ({correct,rt})), ...fields};
}
test('personal records compare completed sessions in the same mode and variant', () => {
  const first = run(1, [[true,500],[false,300]]);
  const faster = run(2, [[true,410],[false,300]]);
  const tied = run(3, [[true,410],[false,280]]);
  const precise = run(4, [[true,515],[true,501]]);
  assert.match(progress.best(first, []), /First personal record/);
  assert.match(progress.best(faster, [first]), /New best!/);
  assert.doesNotMatch(progress.best(tied, [first,faster]), /New best!/);
  assert.match(progress.best(precise, [first,faster,tied]), /New best!/);
  assert.match(progress.best({...precise,variant:'other'}, [first]), /First personal record/);
  assert.match(progress.best({...precise,mode:'Auditory'}, [first]), /First personal record/);
  assert.equal(progress.best({...precise,assessment:'baseline'}, [first]), '');
  assert.equal(progress.best({...precise,completed:false}, [first]), '');
  assert.match(progress.best(run(5, [[null,null]]), []), /Practice complete/);
});
test('daily programme counts distinct completed games on the training day', () => {
  const date = new Date(), today = progress.dayKey(date);
  date.setDate(date.getDate()-1);
  const yesterday = progress.dayKey(date);
  const games = [{name:'First'}, {name:'Second'}], plan = [1,2];
  const records = [
    run(1, [[true,400]], {localDay:yesterday, game:1}),
    run(2, [[true,400]], {localDay:today, game:1}),
    run(3, [[true,350]], {localDay:today, game:1}),
    run(4, [[true,350]], {localDay:today, game:2, completed:false}),
    run(5, [[true,350]], {localDay:today, game:2, assessment:'baseline'})
  ];
  const render = () => progress.programme(records, plan, games, ()=>'');
  assert.match(render(), /Continue today’s programme/);
  assert.match(render(), /1\/2/);
  assert.match(render(), /2-day training streak/);
  records.push(run(6, [[true,360]], {localDay:today, game:2}));
  assert.match(render(), /Programme complete!/);
  assert.match(render(), /2\/2/);
});
test('speed trends use correct response times and guided exercises show minutes', () => {
  const games = [{lab:0}, {lab:1}, {lab:2}];
  const labs = [{name:'Attention',color:'teal'}, {name:'Speed',color:'orange'}, {name:'Guided practice',color:'blue'}];
  const chart = progress.abilities([
    run(1, [[true,250],[false,1000]], {game:1}),
    run(1, [[true,250],[true,350],[false,1000]], {game:2}),
    run(1, [[null,null]], {game:3,seconds:120})
  ], games, labs);
  assert.match(chart, /50% accuracy/);
  assert.match(chart, /300 ms median response time/);
  assert.match(chart, /2 min practice time/);
});

test('Firewall medals reward both routing and withholding and compare matching variants', () => {
  const runWith = (id, go, hold, variant = 'Packet waves') => run(id, [], {
    game: 4, variant, trials: [
      ...Array.from({length: 6}, () => ({correct: go, target: true, rt: 400})),
      ...Array.from({length: 2}, () => ({correct: hold, target: false, rt: null}))
    ]
  });
  const missedTraps = runWith(1, true, false);
  assert.match(progress.runReview(missedTraps, []), /Run complete/);
  const cleanRun = runWith(3, true, true);
  const markup = progress.runReview(cleanRun, [missedTraps, runWith(2, true, true, '')]);
  assert.match(markup, /Gold/);
  assert.match(markup, /1050 points/);
  assert.match(markup, /100 pp better/);
});

test("medals appear on completed scored runs and stay on cards across modes", () => {
  const clean = run(1, [[true, 400],[true, 480]], {game:22,mode:"Addition"});
  const missed = run(2, [[false, 250]], {game:22,mode:"Comparison"});
  assert.match(progress.runReview(clean, []), /Gold/);
  assert.match(progress.runReview(missed,[clean]), /Play this mode again/);
  assert.match(progress.card({id:22,lab:1},[clean,missed]), /Gold/);
  for (const fields of [{completed:false},{assessment:"baseline"},{trials:[{correct:null,rt:null}]}]) {
    const excluded = {...clean, ...fields};
    assert.equal(progress.runReview(excluded,[]), "");
    assert.doesNotMatch(progress.card({id:22,lab:1},[excluded]), /run-medal/);
  }
});

test("the launch target is specific to the selected mode and difficulty", () => {
  const selection = {game:22, mode:"Addition", variant:"3/4"};
  const good = run(1, [[true,500],[false,700]], selection);
  const sessions = [good, run(2,[[true,210]],{...selection,variant:"1/0"}),
    run(3,[[true,320]],{...selection,mode:"Mixed"}),
    run(4,[[true,70]],{...selection,completed:false})];
  assert.equal(progress.personalRecord(selection,sessions), "50% accuracy · 500 ms");
  assert.equal(progress.personalRecord({...selection,variant:"6/4"},sessions), "");
});
