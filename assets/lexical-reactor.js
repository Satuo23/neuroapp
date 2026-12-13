import {cores,nextCore} from "./modules/campaign.js";
globalThis.LexicalReactor = (() => {
  // Each line supplies a headword, its synonym, its opposite, a foil and a cloze.
  const banks = {
    Beginner: `brave|courageous|fearful|curious|The rescue took a ___ volunteer willing to face danger.
tiny|minute|enormous|smooth|A ___ opening admitted an ant but barely a grain of rice.
swift|quick|slow|steady|The ___ reply arrived within seconds.
quiet|silent|noisy|empty|The usually busy hall was so ___ we could hear the clock.
sturdy|strong|flimsy|shiny|The ___ stool held the heavy crate without bending.
gentle|mild|harsh|brief|The kitten responded to a ___ touch that barely ruffled its fur.
tidy|neat|messy|plain|She left a ___ desk with every tool in its place.
glad|pleased|unhappy|alert|He was ___ to hear the good news and smiled all afternoon.
fresh|new|stale|sweet|The ___ loaf had just come out of the oven.
broad|wide|narrow|shallow|The ___ entrance let two trucks pass side by side.
dim|faint|bright|warm|The ___ light was barely strong enough to read by.
firm|solid|soft|rough|The clay became ___ and stopped yielding under his thumb.
polite|courteous|rude|timid|Her ___ reply thanked the host and excused the delay.
calm|peaceful|agitated|sleepy|She stayed ___ during the alarm and spoke without panic.
eager|keen|reluctant|ready|The ___ volunteers could hardly wait to begin.
fragile|delicate|robust|costly|The ___ ornament could shatter from a slight knock.
brief|short|lengthy|simple|The ___ meeting lasted only two minutes.
scarce|rare|plentiful|costly|Fresh water was ___ and each family received one bottle.
damp|moist|dry|cold|The towel felt ___ after catching a little drizzle.
vacant|unoccupied|occupied|locked|The ___ seat had nobody sitting in it.
cheerful|merry|gloomy|busy|Her ___ greeting put a smile on every face.
wealthy|rich|poor|generous|The ___ buyer could easily afford the whole estate.
sour|tart|sweet|ripe|The ___ lemon made everyone pucker.
simple|uncomplicated|complex|familiar|The ___ puzzle needed just one easy step.
loyal|faithful|disloyal|friendly|The ___ companion stayed by her side through every setback.
nearby|close|distant|visible|They walked to a ___ shop just two doors away.
safe|secure|dangerous|quiet|The engineer closed the crossing until it was ___ for pedestrians.
sleepy|drowsy|alert|bored|After the long night he felt ___ and could barely keep his eyes open.
patient|uncomplaining|impatient|uncertain|The ___ visitor waited an hour without a word of protest.
slippery|slick|grippy|steep|The ___ ice gave the tyres almost no traction.`,
    Intermediate: `cautious|careful|reckless|hesitant|The ___ guide checked each foothold before the group moved.
precise|exact|approximate|detailed|The ___ measurement gave the length to the nearest micron.
durable|long-lasting|perishable|heavy|The ___ fabric survived years of hard use.
modest|humble|boastful|reserved|The ___ winner credited her teammates for the victory.
vivid|striking|dull|accurate|The writer used ___ colours that seemed to leap from the page.
remote|distant|nearby|unusual|Their ___ village was three days from the nearest town.
rigid|inflexible|pliable|hollow|The ___ pipe would snap before it bent.
abundant|plentiful|scarce|valuable|The harvest was so ___ that the barns overflowed.
sincere|genuine|insincere|convincing|The ___ apology reflected real regret.
frequent|common|rare|regularly timed|The interruptions were ___ and sometimes came several times an hour.
temporary|short-lived|permanent|unexpected|The ___ shelter would come down after the festival.
obvious|evident|obscure|important|The leak was ___ even to a visitor seeing the room for the first time.
anxious|worried|relaxed|watchful|She grew ___ when the boat failed to return on time.
absurd|ridiculous|sensible|surprising|A ladder to the moon was an ___ proposal.
reliable|dependable|erratic|experienced|The ___ clock kept perfect time year after year.
essential|necessary|optional|popular|A permit is ___ because nobody can enter without one.
ordinary|typical|exceptional|familiar|It was an ___ weekday with nothing unusual on the schedule.
gradual|incremental|abrupt|predictable|The ___ change was barely visible from one day to the next.
flexible|adaptable|inflexible|convenient|The ___ schedule could shift whenever a delivery was delayed.
generous|giving|stingy|prosperous|Even with little money the ___ neighbour shared what she had.
shallow|superficial|profound|concise|The ___ analysis listed symptoms without examining any causes.
hostile|unfriendly|welcoming|impatient|The ___ reception made the visitors feel like intruders.
visible|observable|hidden|distinctive|The comet was ___ to anyone looking up that evening.
accurate|correct|erroneous|detailed|Every date in the ___ account matched the official record.
sluggish|lethargic|energetic|awkward|The normally lively dog seemed ___ and hardly moved.
uneven|irregular|uniform|slanted|The ___ spacing left some tiles touching and others far apart.
wary|guarded|trusting|confused|After the scam he was ___ of callers asking for money.
gloomy|bleak|hopeful|uncertain|The ___ forecast offered little reason for optimism.
brittle|breakable|tough|stiff|The ___ twig snapped under the slightest pressure.
voluntary|optional|compulsory|unpaid|Attendance was ___ and anyone could decline.`,
    Advanced: `coherent|consistent|disjointed|persuasive|Each point followed logically in her ___ account.
tentative|provisional|definitive|unlikely|The ___ date could change after the inspection.
subtle|understated|blatant|unusual|The ___ shift in tone escaped all but the closest listeners.
resilient|quick to recover|easily overwhelmed|highly skilled|The ___ network returned to full service within seconds of the outage.
prudent|judicious|rash|thrifty|Seeking a second estimate was a ___ safeguard.
terse|concise|verbose|impolite|His ___ reply contained only three words.
candid|frank|evasive|unprepared|Her ___ account openly acknowledged the team's mistakes.
ample|sufficient|inadequate|additional|There was ___ time to finish with hours to spare.
opaque|impenetrable|transparent|dense|The ___ screen admitted no light at all.
plausible|credible|implausible|proven|The explanation sounded ___ although it still needed testing.
versatile|adaptable|limited in scope|well trained|The ___ tool could sand, cut and drill.
lucid|clear|confusing|accurate|A ___ diagram made a difficult process easy to follow.
vigilant|watchful|inattentive|suspicious|The ___ guard noticed even a slight movement by the gate.
obsolete|outmoded|current|damaged|The ___ connector disappeared when the new standard arrived.
hasty|hurried|deliberate|early|The ___ announcement went out before anyone checked the figures.
cordial|warm|frosty|formal|Their ___ exchange ended in laughter and an invitation to lunch.
fickle|changeable|steadfast|unusual|The ___ audience cheered one evening and jeered the next.
eloquent|expressive|inarticulate|outspoken|The ___ speaker found just the right words for everyone's grief.
feasible|practicable|unworkable|profitable|With the new equipment the once impossible plan became ___.
frugal|economical|extravagant|impoverished|The ___ organiser repaired supplies instead of buying replacements.
meticulous|painstaking|careless|ambitious|Her ___ inspection included every seam and screw.
reluctant|unwilling|enthusiastic|unavailable|The ___ witness agreed to speak only after repeated requests.
distinct|separate|indistinguishable|unrelated|The recording revealed two ___ voices that listeners could tell apart.
stagnant|motionless|flowing|polluted|Leaves lay undisturbed on the ___ water for days.
lenient|forgiving|strict|impartial|The ___ referee gave a warning where others would impose a penalty.
redundant|superfluous|necessary|repeated|A third identical backup seemed ___ given the two already running.
partial|biased|impartial|uninformed|The judge was ___ toward the team run by her sister.
sparse|scant|dense|patchy|Only a few isolated shrubs grew in the ___ vegetation.
perceptive|insightful|unobservant|knowledgeable|The ___ editor spotted a motive the other readers had missed.
abrupt|sudden|gradual|brief|The music ended with an ___ stop in mid-phrase.`,
    Academic: `empirical|observation-based|purely speculative|quantitative|The ___ claim rests on repeated measurements in the field.
explicit|directly stated|implicit|detailed|The contract gave ___ instructions in plain words.
intrinsic|inherent|extrinsic|constant|The material's ___ properties arise from its own structure.
unilateral|one-sided|multilateral|unauthorised|The ___ decision came from one government acting alone.
convergent|coming together|divergent|simultaneous|The two estimates drew closer with each pass along ___ paths.
qualitative|descriptive|quantitative|subjective|The ___ study recorded themes in interviews rather than numeric scores.
transient|short-lived|enduring|intermittent|The ___ voltage spike disappeared within a millisecond.
homogeneous|uniform|heterogeneous|pure|Samples from every location had the same composition in the ___ mixture.
ambiguous|open to multiple readings|unambiguous|incomplete|Two defensible interpretations made the clause ___.
latent|dormant|manifest|inherited|The ___ fault stayed hidden until the first heavy load.
robust|resistant to disruption|fragile|repeatable|The ___ conclusion survived every reasonable change of assumptions.
finite|bounded|unlimited|measurable|The reservoir holds a ___ supply that will eventually run out.
salient|prominent|inconspicuous|representative|The ___ spike dominated the chart and drew immediate attention.
discrete|distinct|continuous|independent|The switch has three ___ settings with no intermediate positions.
orthodox|conventional|unorthodox|widely studied|The textbook presented the ___ view endorsed by most specialists.
compulsory|mandatory|elective|standardised|The ___ course was required for every degree in the programme.
systematic|methodical|haphazard|comprehensive|A ___ search followed the same ordered procedure in each archive.
parsimonious|economical in assumptions|needlessly elaborate|computationally efficient|The ___ model explained the observations using just one assumption.
peripheral|marginal|central|unrelated|The comment touched on a ___ issue outside the main dispute.
successive|consecutive|simultaneous|cyclical|Three ___ trials ran one after another.
endogenous|internally generated|externally generated|uncontrolled|The model treats prices as ___ because they arise within the system.
reciprocal|mutual|one-way|equal|The two species exchange nutrients in a ___ relationship.
uniform|consistent throughout|variable|symmetrical|The coating had a ___ thickness at every measured point.
arbitrary|without a principled basis|well-founded|optional|The cutoff was ___ because nobody could justify choosing that value.
inclusive|encompassing|exclusive|representative|The ___ definition covers every subgroup listed in the survey.
conclusive|decisive|inconclusive|reproducible|The ___ result settled which of the two samples contained the isotope.
reversible|undoable|irreversible|repeatable|The change is ___ because the original state can be restored.
analogous|comparable|dissimilar|identical|The researchers studied an ___ process with similar stages in another species.
cumulative|building over time|nonaccumulating|rapidly increasing|The ___ total includes each previous month's contribution.
exhaustive|comprehensive|incomplete|systematic|The ___ catalogue contains every surviving letter.`
  };
  function trial(c,{history,shuffle,esc}) {
    const rows=(banks[c.mode] || banks.Beginner).split("\n").map(line=>line.split("|"));
    if (!c.memory.reactorOrder) {
      const seen=new Map();
      for(const s of history().filter(s=>s.game===29 && s.mode===c.mode)){
        for(const t of s.trials) seen.set(t.target,Math.max(seen.get(t.target)||0,Date.parse(s.date)));
      }
      c.memory.reactorOrder=shuffle(rows.map(row=>row[0])).sort((a,b)=>(seen.get(a)||0)-(seen.get(b)||0));
    }
    const practice=[
      ["bright","luminous","dim","warm","The ___ lamp lit every corner."],
      ["narrow","slim","wide","straight","The ___ gap barely admitted a pencil."]
    ];
    const [word,syn,ant,foil,sentence]=c.practice?practice[c.index]:rows.find(row=>row[0]===c.memory.reactorOrder[c.index]);
    const phase=c.index%3, rule=["Fuse","Invert","Decode"][phase];
    const expected=phase===1?ant:syn;
    const choices=shuffle([syn,ant,foil]);
    const prompt=["Fuse · Choose the closest synonym","Invert · Choose the opposite","Decode · Infer the marked word’s meaning"][phase];
    const charge=c.memory.charge||0;
    const coreState=c.memory.coreState||{rank:0,mask:0};
    const hud=state=>'<div class="nf-elements"><b>'+cores[state.rank]+' core</b>'+["Fuse","Invert","Decode"].map((s,i)=>'<span class="'+(state.mask&(1<<i)?"lit":"")+'">'+s+'</span>').join("")+'</div>';
    const meter=Array.from({length:c.total},(_,i)=>'<i class="'+(i<charge?'on':'')+'"></i>').join('');
    return {target:word,condition:rule,prompt,choices,answer:choices.indexOf(expected),manualContinue:true,
      stim:'<article class="reactor phase-'+phase+'" data-rank="'+coreState.rank+'">'+hud(coreState)+'<div class="reactor-ring" aria-hidden="true"></div><div class="reactor-core"><small>'+rule+' channel</small><strong>'+esc(word)+'</strong></div><p class="reactor-context">'+(phase===2?esc(sentence).replace("___","<mark>"+esc(word)+"</mark>"):"")+'</p><div class="reactor-charge"><span>Charge <b>'+charge+' / '+c.total+'</b></span><div>'+meter+'</div></div></article>',
      onAnswer(ok){if(ok)c.memory.charge=charge+1;c.memory.coreState=nextCore(coreState,phase,ok);},
      reveal(stim,rec){
        const core=stim.querySelector(".reactor");
        const state=c.memory.coreState;
        core.querySelector(".nf-elements").outerHTML=hud(state);
        core.dataset.rank=state.rank;
        const evolved=state.rank>coreState.rank;
        if(evolved)core.classList.add("evolving");
        core.classList.add(rec.correct?"energized":"vented");
        if(rec.correct){core.querySelectorAll(".reactor-charge i")[charge].classList.add("on");core.querySelector(".reactor-charge b").textContent=(charge+1)+" / "+c.total;}
        core.querySelector(".reactor-context").textContent=sentence.replace("___",word);
        return (evolved?cores[state.rank]+" unlocked! ":rec.correct?"Core charged. ":"Channel missed. ")+word+" · "+syn+" / opposite · "+ant;
      }
    };
  }
  return {trial};
})();
