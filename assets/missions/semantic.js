import {semanticBank} from '../modules/content.js';

// Each entry gives a scene, a precise link and the closest neighbours in this
// domain. The original bank is the source of the 120 concepts and their groups.
// Neighbours are offsets in the local ten-star chart, not answer positions.
const entries = {
 Orbit:["The path of a satellite loops around Earth again and again.","Path around a body","493"],
 Nebula:["A vast cloud of gas and dust glows between stars.","Interstellar cloud","524"],
 Pulsar:["A dense stellar remnant sweeps a beam past Earth like a lighthouse.","Pulsing neutron star","514"],
 Eclipse:["The Moon moves between Earth and the Sun, blocking sunlight.","Alignment blocks light","970"],
 Comet:["Sunlight warms a frozen nucleus and two tails stream out.","Icy body with a glowing tail","810"],
 Galaxy:["Gravity binds billions of stars into a single spiral.","Vast system of stars","128"],
 Telescope:["A curved mirror gathers faint starlight and brings it to a focus.","Light-gathering instrument","932"],
 Solstice:["One hemisphere reaches its longest stretch of daylight this year.","Extreme day length","309"],
 Asteroid:["An irregular rocky body circles the Sun between Mars and Jupiter.","Small rocky solar body","405"],
 Parallax:["A near star appears to shift against distant ones as Earth moves.","Viewpoint shifts position","360"],

 Capillary:["Red blood cells pass single file from an arteriole towards a venule.","Tiny blood vessel","871"],
 Neuron:["A cell sends an electrical impulse along its axon to a synapse.","Nerve cell","908"],
 Mitochondrion:["Inside a cell, folded inner membranes support aerobic ATP production.","Aerobic energy production","346"],
 Ribosome:["A cell reads the code in messenger RNA and assembles an amino acid chain.","Protein assembly","245"],
 Photosynthesis:["A leaf uses light to build sugars from carbon dioxide and water.","Light drives sugar synthesis","276"],
 Antibody:["An immune protein binds a particular antigen on a foreign particle.","Specific antigen binding","693"],
 Enzyme:["A protein speeds up a chemical reaction without being consumed.","Biological catalyst","542"],
 Osmosis:["Water crosses a selective membrane towards a more concentrated solution.","Water diffuses across a selective membrane","804"],
 Alveolus:["An air sac at the tip of a tiny airway exchanges gases with blood.","Gas exchange in a lung sac","071"],
 Myelin:["A fatty sheath lets signals travel rapidly along a nerve fibre.","Axon insulation","150"],

 Violin:["A player rests a four-stringed instrument under the chin and draws a bow.","Bowed string instrument","512"],
 Metronome:["A pianist sets a device to click exactly 96 times per minute.","Device that marks a steady pulse","738"],
 Chord:["A pianist strikes C, E and G together as one harmony.","Notes sounding together","849"],
 Crescendo:["The orchestra grows steadily louder while keeping the same beat.","Increasing loudness","751"],
 Octave:["A melody repeats with each frequency doubled, keeping the same note names.","Two-to-one pitch interval","825"],
 Timbre:["A clarinet and a flute play the same note equally loudly, yet sound distinct.","Tone colour","430"],
 Fugue:["Several voices enter one at a time, imitating a subject in counterpoint.","Imitative counterpoint","892"],
 Tempo:["One conductor takes the same march at 90 beats per minute, another at 108.","Speed of the beat","134"],
 Arpeggio:["A harpist sounds the notes of a chord one after another.","Successive chord tones","246"],
 Cadence:["A phrase comes to rest as the dominant harmony resolves to the tonic.","Harmonic punctuation","268"],

 Inflation:["A broad basket of goods becomes more expensive year after year.","General price increases","268"],
 Liquidity:["A trader can sell a large holding quickly without moving its price much.","Ease of trading","879"],
 Deflation:["Average prices across the economy fall for several years.","General price declines","068"],
 Monopoly:["Only one company supplies a market with no close substitutes.","One seller in a market","654"],
 Subsidy:["A government pays growers a fixed amount for each crop produced.","Public financial support","593"],
 Tariff:["A charge is collected on imported shoes at the border.","Tax on imports","463"],
 Elasticity:["A small percentage rise in price triggers a much larger percentage drop in quantity demanded.","Relative demand response","023"],
 Diversification:["An investor spreads holdings across industries so one failure hurts less.","Spreading investment risk","198"],
 Arbitrage:["The same asset is bought and sold simultaneously at different prices for a profit.","Exploiting a price gap","167"],
 Collateral:["Equipment is pledged to a lender as security for a loan.","Asset securing a loan","174"],

 Verb:["In “the lamps flicker”, which kind of word is “flicker”?","Action or state word","164"],
 Adjective:["In “a narrow lane”, which kind of word is “narrow”?","Word describing a noun","064"],
 Synonym:["Tiny and small have nearly the same meaning.","Similar meaning","354"],
 Antonym:["Expand and contract point in opposite directions of meaning.","Opposite meaning","254"],
 Metaphor:["A poet writes “my thoughts are fireflies” to compare unlike things directly.","Figurative comparison","925"],
 Homophone:["The words sea and see sound identical but mean different things.","Same pronunciation","723"],
 Syntax:["Swapping who follows whom changes “dogs chase cats” into “cats chase dogs”.","Rules for arranging words","017"],
 Phoneme:["Changing just the initial sound in bat produces pat and changes the meaning.","Contrastive sound unit","568"],
 Etymology:["A historian traces the English word school back through Latin to Greek.","Word history","769"],
 Idiom:["The established phrase “spill the beans” means to reveal a secret.","Fixed nonliteral expression","462"],

 Habituation:["A constant ticking sound draws less and less response with repeated exposure.","Weaker response to a repeated neutral cue","178"],
 Rumination:["Someone keeps replaying one upsetting exchange without reaching a solution.","Repetitive negative thought","298"],
 Metacognition:["A learner checks which parts of their own reasoning they understand.","Monitoring one’s thinking","189"],
 Extinction:["A learned response fades after a cue repeatedly stops predicting its reward.","Learned response fades after reward stops","567"],
 Empathy:["A friend recognises and shares another person’s sadness.","Understanding others’ feelings","291"],
 Priming:["After seeing bread, a reader recognises butter more quickly.","A prior cue shapes later recognition","806"],
 Reinforcement:["A reward after a particular action makes that action more frequent.","Consequence increases behaviour","357"],
 Inhibition:["A player stops a nearly automatic button press when the signal changes.","Suppressing an impulse","035"],
 Recall:["A student retrieves a name from memory without a list of options.","Retrieving stored information","512"],
 "Cognitive dissonance":["A person feels discomfort because an action clashes with a deeply held belief.","Tension from inconsistency","124"],

 Magma:["Molten rock gathers in a chamber beneath a volcano.","Molten rock below ground","167"],
 Basalt:["A dark fine-grained volcanic rock forms as lava cools rapidly.","Dark volcanic rock","076"],
 Fossil:["A leaf impression is preserved in rock for millions of years.","Trace of ancient life","487"],
 Erosion:["A river wears away its banks and transports the material downstream.","Removal by wind or water","458"],
 Sediment:["Sand and silt settle into layers at the bottom of a lake.","Settled particles","328"],
 Fault:["Two blocks of crust slide past each other along a fracture.","Fracture with displacement","936"],
 Mantle:["Hot solid rock slowly flows in the layer between crust and core.","Layer beneath the crust","051"],
 Quartz:["A six-sided crystal consists of silicon dioxide.","Crystalline silica","184"],
 Stalactite:["Dripping mineral-rich water slowly builds a spike hanging from a cave roof.","Hanging cave deposit","742"],
 Seismograph:["An instrument records the shaking of the ground during an earthquake.","Ground motion recorder","563"],

 Compiler:["A build tool translates a program’s source code into machine code.","Source code translation","275"],
 Encryption:["A message is transformed into ciphertext to keep its content private.","Confidential data encoding","475"],
 Algorithm:["A recipe for sorting a list sets out each comparison and swap in order.","Stepwise problem solving","075"],
 Cache:["Recently used images are kept nearby to avoid fetching them again.","Fast reuse of stored data","509"],
 Firewall:["A network boundary applies a policy to allow or block traffic.","Network traffic filtering by policy","971"],
 Database:["A library stores structured records and queries them by author or year.","Organised records","327"],
 Pixel:["A single tiny square changes colour in a digital picture.","Individual picture element","835"],
 Protocol:["Two devices follow an agreed format and sequence for exchanging messages.","Communication conventions","924"],
 Sensor:["A component converts a change in light level to an electrical signal.","Converts physical input to a signal","690"],
 Router:["A device directs packets from one network to another.","Packet forwarding","473"],

 Triangle:["A closed polygon consists of exactly three straight sides.","Three-sided polygon","168"],
 Diameter:["A straight line crosses a circle through its centre from edge to edge.","Width through a circle’s centre","063"],
 Prime:["A whole number greater than one has only two positive divisors.","Exactly two positive divisors","398"],
 Denominator:["In the fraction three fifths, what role does the five play?","Bottom number of a fraction","279"],
 Derivative:["The slope of a curve at one point gives the instantaneous rate of change.","Instantaneous rate of change","596"],
 Integral:["Adding tiny strips under a curve yields its net signed area.","Accumulation over an interval","497"],
 Vector:["A velocity of ten metres per second east combines a size with a direction.","Magnitude and direction","410"],
 Median:["Sort the seven values and take the one in fourth place.","Middle of an ordered sample","832"],
 Permutation:["Arranging the same three runners in a different finishing order produces a new outcome.","Ordered arrangement","720"],
 Logarithm:["Which operation finds the exponent that turns a given base into a target value?","Inverse of exponentiation","245"],

 Epistemology:["A philosopher asks what counts as evidence for knowing a claim.","Study of knowledge","173"],
 Ontology:["A philosopher asks whether numbers exist independently of human minds.","Study of what exists","092"],
 Ethics:["A class debates what a person ought to do when two duties conflict.","Study of right conduct","890"],
 Deduction:["If every member of a class has a property, any member must have it too.","Conclusion follows necessarily","465"],
 Induction:["After many observations, a researcher infers a probable general rule.","Generalising from examples","370"],
 Paradox:["A seemingly sound argument leads to an apparent contradiction.","Apparent contradiction","376"],
 Axiom:["A system begins with a statement accepted without proof as a starting point.","Foundational assumption","374"],
 Scepticism:["A thinker suspends judgement and questions whether certainty is possible.","Doubt about certainty","054"],
 Virtue:["A philosopher describes courage as an excellence of character.","Admirable character trait","291"],
 Teleology:["An explanation appeals to the end or purpose something serves.","Explanation by purpose","128"],

 Pollination:["A bee carries pollen from an anther to a flower’s stigma.","Transfer of pollen","289"],
 Predator:["An animal hunts and consumes another animal.","Organism hunting prey","928"],
 Symbiosis:["Two different species live in an intimate, long-lasting association.","Close interspecies association","170"],
 Succession:["A bare lava field slowly develops from pioneer lichens to a woodland community.","Community change over time","468"],
 Biodiversity:["Researchers compare the variety of organisms living on two islands.","Variety of life","357"],
 Habitat:["A coastal marsh provides the place where a particular bird lives.","Living environment","794"],
 Composting:["Fallen leaves and food scraps decay into a soil amendment in a managed pile.","Managed organic decomposition","302"],
 Niche:["A species feeds at night on one type of insect and competes with two other species. What is its role?","A species’ role in an ecosystem","512"],
 Migration:["A bird population regularly travels between breeding and wintering grounds.","Seasonal journey","570"],
 Watershed:["All the streams in one area drain to the same outlet.","Shared drainage area","538"],

 Analgesic:["A medicine is classified by its ability to relieve pain.","Pain relief","149"],
 Antiseptic:["A substance limits microbes on living tissue.","Microbial reduction on tissue","043"],
 Fracture:["An X-ray shows a break in the continuity of a bone.","Break in a bone","367"],
 Suture:["A stitch holds the edges of a wound together.","Wound-closing stitch","120"],
 Vaccine:["An immune response is prepared in advance through exposure to an antigen.","Immune preparation","109"],
 Prognosis:["A clinician estimates how a condition is likely to progress over time.","Expected course of illness","687"],
 Diagnosis:["A clinician identifies which condition best explains a set of findings.","Identifying a condition","578"],
 Anaemia:["A blood test shows less haemoglobin than expected.","Low haemoglobin","896"],
 Hypertension:["A record describes persistently elevated arterial pressure.","High blood pressure","796"],
 Insulin:["A hormone from the pancreas helps regulate the amount of glucose in blood.","Glucose-regulating hormone","748"]
};

const chart = semanticBank.map(([term,,,,domain],i)=>{
  const [scene,meaning,neighbours] = entries[term];
  return {term,domain,scene,meaning,near:[...neighbours].map(n=>i-i%10+Number(n))};
});
const domains = [...new Set(chart.map(x=>x.domain))];
const shuffle = (items,rng) => {
  const a = [...items];
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
};
function plan(rng,practice){
  const queues = domains.map(d => shuffle(chart.flatMap((x,i)=>x.domain===d?[i]:[]),rng));
  const rounds = [];
  // Each domain appears exactly once per block. Rotate task order independently.
  for(let block=0;block<10;block++){
    const order=shuffle(queues,rng);
    const kinds=practice?[0,1,2]:shuffle([0,1,2],rng);
    for(let j=0;j<order.length;j++){
      const id=order[j][block], kind=kinds[j%3];
      const near=shuffle(chart[id].near,rng);
      rounds.push({id,kind,nodes:shuffle([id,...near.slice(0,2)],rng),wrong:near[2]});
    }
  }
  return rounds;
}
const modes=[
  ['Name the discovery','Which term fits the scene? Choose its star.','Identify'],
  ['Complete the link','Which meaning belongs with the central term?','Connect'],
  ['Find the broken link','Two definitions are correct. Tap the term with the wrong definition.','Repair']
];
export function trial(c,rng=Math.random){
  const planForRun = c.memory.atlas ??= plan(rng,c.practice);
  const {id,kind,nodes,wrong} = planForRun[c.index];
  const [prompt,hint,ruleType]=modes[kind];
  const {term,scene,meaning,domain}=chart[id];
  const missing=chart[wrong];
  const options=nodes.map(n=>{
    const x=chart[n];
    return kind===0?[x.term]:kind===1?[x.meaning]:[x.term,n===id?missing.meaning:x.meaning];
  });
  const choices=options.map(opt=>opt.join(' → '));
  const text=kind===0?scene:kind===1?term:'One false pairing';
  const explanation=kind===2?
    term+' → '+meaning+'. '+missing.meaning+' belongs with '+missing.term+'.':
    term+' → '+meaning+'. '+scene;
  const question=kind===2?prompt+' · '+choices.join(' / '):prompt+' · '+text;
  return {prompt,hint,condition:domain,target:term,manualContinue:true,question,
    recap:kind===2?prompt+' · '+explanation:question,ruleType,choices,answer:nodes.indexOf(id),
    explanation,text,options,sector:domains.indexOf(domain),kind};
}

// Twelve original constellations, one for each subject in the atlas.
const signs=[
  '11,34 32,20 45,46 74,13 93,33 69,61 45,46 13,59',
  '19,10 30,34 76,58 88,37 62,13 30,34 20,59',
  '17,46 30,57 39,48 39,15 80,8 80,38 67,34 61,47 80,38',
  '10,58 32,36 45,46 83,10 83,31 83,10 62,9',
  '9,12 89,12 88,45 51,44 29,61 31,45 9,45 9,12',
  '12,33 28,16 51,10 81,17 92,34 73,53 41,58 27,43 45,28 65,35',
  '7,53 34,18 50,41 68,8 94,53 7,53',
  '6,24 36,22 37,49 66,49 66,9 91,9 93,55',
  '21,57 51,9 82,57 21,57 70,37 31,36 82,57',
  '10,39 28,17 54,11 84,26 89,49 56,59 33,44 49,29 65,39',
  '18,61 39,41 66,42 84,13 59,8 33,23 39,41 66,23',
  '40,10 61,10 61,27 85,27 85,44 61,44 61,60 40,60 40,44 16,44 16,27 40,27 40,10'
];
const starPath='M0-12Q1-2 10 0Q1 1 0 12Q-1 1-10 0Q-1-2 0-12Z';
function symbol(sector){
  const pts=signs[sector];
  const dots=[...new Set(pts.split(' '))].map((point,i)=>{
    const [x,y]=point.split(',');
    return i===2||i===4?
      '<path class="atlas-flare" transform="translate('+x+' '+y+') scale(.75)" d="'+starPath+'"/>':
      '<circle cx="'+x+'" cy="'+y+'" r="'+(i%2?1.9:2.6)+'"/>';
  }).join('');
  return '<svg class="atlas-sign" viewBox="0 0 100 70" aria-hidden="true"><polyline points="'+pts+'" fill="none" stroke="currentColor" stroke-width="1.4"/>'+dots+'</svg>';
}
function compass(){
  return '<svg viewBox="-200 -200 400 400" class="atlas-compass" aria-hidden="true" fill="none" stroke="currentColor">'+
    '<circle r="176" stroke-dasharray="1 7"/><circle r="162"/><circle r="117" stroke-dasharray="26 9 3 3"/><circle r="97"/>'+
    [0,45,90,135].map(angle=>'<g transform="rotate('+angle+')"><path d="M0-176V-108M0 108V176M-6-163L0-188 6-163M-6 163L0 188 6 163Z"/><circle cy="-142" r="4"/><circle cy="142" r="4"/></g>').join('')+
    '</svg>';
}
export function hero(){
  return '<div class="atlas-hero" aria-hidden="true"><div>'+compass()+symbol(0)+'</div></div>';
}
const lanes='<svg class="atlas-lanes" viewBox="0 0 300 72" preserveAspectRatio="none" aria-hidden="true">'+
  ['M150 0 C150 35 50 13 50 72','M150 0V72','M150 0 C150 35 250 13 250 72'].map((d,i)=>'<path data-lane="'+i+'" d="'+d+'" vector-effect="non-scaling-stroke"/>').join('')+'</svg>';
function node(option,i){
  return '<button type="button" class="atlas-node" data-choice="'+i+'" aria-keyshortcuts="'+(i+1)+'">'+
    '<span class="atlas-tip" aria-hidden="true"><svg viewBox="-13 -13 26 26"><path d="'+starPath+'"/></svg></span>'+
    '<span class="atlas-num" aria-hidden="true">'+(i+1)+'</span>'+
    '<span class="atlas-term"><b>'+option[0]+'</b>'+(option.length===2?'<span class="atlas-meaning">'+option[1]+'</span>':'')+'</span></button>';
}
export function board(s,t){
  const lit=new Set((s.trials||[]).filter(r=>r.correct).map(r=>r.condition));
  const track=domains.map((domain,i)=>'<i class="'+(lit.has(domain)?'lit ':'')+(t.sector===i?'now':'')+'"></i>').join('');
  return '<div class="atlas-sky atlas-task-'+t.kind+'" style="--at-tint:'+(t.sector*27%120-50)+'deg">'+
    '<div class="atlas-field"></div><div class="atlas-coordinates"><span>'+t.condition+'</span>'+
    (s.practice?'<span>'+t.ruleType+'</span>':'<div class="atlas-track" role="img" aria-label="'+lit.size+' of 12 constellations lit">'+track+'</div><span class="atlas-count">'+lit.size+' / 12 lit</span>')+'</div>'+
    '<div class="atlas-map"><div class="atlas-source"><div class="atlas-icon">'+symbol(t.sector)+'</div><div class="atlas-text">'+t.text+'</div></div>'+
    lanes+'<div class="atlas-targets">'+t.options.map(node).join('')+'</div></div></div>';
}
export function setup(v,t,s){
  const map=v.area.querySelector('.atlas-map');
  for(const el of map.querySelectorAll('[data-choice]')){
    const track=()=>map.dataset.trace=el.dataset.choice;
    const clear=()=>delete map.dataset.trace;
    for(const event of ['pointerenter','focus'])el.addEventListener(event,track,{signal:v.signal});
    for(const event of ['pointerleave','blur'])el.addEventListener(event,clear,{signal:v.signal});
  }
  v.ready();
}
export function feedback(area,t,rec,s){
  const map=area.querySelector('.atlas-map');
  map.dataset.lock=t.answer;
  if(rec.correct&&!s.practice){
    const current=area.querySelector('.atlas-track .now');
    if(current){
      current.classList.add('lit');
      const n=area.querySelectorAll('.atlas-track .lit').length;
      area.querySelector('.atlas-count').textContent=n+' / 12 lit';
      area.querySelector('.atlas-track').setAttribute('aria-label',n+' of 12 constellations lit');
    }
  }
  const correct=map.querySelector('[data-choice="'+t.answer+'"]');
  correct.classList.add('atlas-good');
  if(t.kind===2)correct.querySelector('.atlas-meaning').textContent=entries[t.target][1];
}
