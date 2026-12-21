// Each recovered memory changes the conditions the next archivist inherits.
export {create} from "./lost-city.js";

export const mission={
  title:"The Lost Civilisation",
  accent:"#ffcc83",
  intro:"A city sleeps beneath two moons. Save its most important memories before the archive dies.",
  help:"Read the fragment. Tap the few lines that keep its meaning, then seal them. Tap again to remove a line. For a chain, save the cause first. The next generation follows what you saved. A damaged district changes the next puzzle, but you can always recover.",
  levels:[
    {name:"First water",story:"The cisterns are dry. Read each account and save the one line that will bring water back.",rounds:4},
    {name:"Hanging gardens",story:"Recover the gardens. Use two slots to record the cause first, then the consequence.",rounds:4},
    {name:"The sky roads",story:"The old laws contradict each other. Save one safe travel rule that preserves the exception.",rounds:4},
    {name:"A choir of glass",story:"Rebuild the city's voice. Save the two vital facts from each recording, in either order.",rounds:4},
    {name:"The last dawn",story:"Why did the builders vanish? Keep the one conclusion that accounts for all the evidence.",rounds:4}
  ],
  ending:"You find your own name on the passenger list. The builders became the memories you saved. Now the city remembers you.",
  audio:false,withStyles:true
};

// The first entry or pair is the minimal complete message. Rival accounts
// preserve a real observation but lose a cause, condition or exception.
const chapters=[
  [
    ["The morning wells",
      "Rain never reached the valley. Yet each dawn, fog beaded on the copper nets. Wells below torn nets stayed dry.",
      ["Catch morning fog in copper nets","Dig deeper where the nets tore","Store the first rain of dawn"],
      "The wells fill beneath the repaired nets.","The valley wells stay dry."],
    ["The salt line",
      ["With the wells full, elders marked the cups that tasted of salt. All came through a cracked pipe. Buckets from the same wells were sweet.",
       "With the wells dry, traders brought water by boat. Cups filled on board tasted sweet. Only water carried in old salt jars turned bitter."],
      ["Mend the pipe, keep the wells","Change the jars, keep the boats","Discard all the incoming water"],
      "Sweet water reaches the grain market.","Salt spoils the market supply."],
    ["The flood clock",
      ["The market is busy again. Its floor floods only when both moons rise together. A blue moon alone draws crowds but no water.",
       "The empty market is a lake. Guards blame the blue moon, yet the flood began with the red moon alone. It rose every red moon after."],
      ["Close the sluice at a double rise","Close it whenever red rises","Close it whenever blue rises"],
      "The flood gate holds.","The lower district floods."],
    ["The final cup",
      ["With the lower streets dry, three families share a tap. Equal turns left the largest family thirsty. Equal cups per person lasted the week.",
       "The flood cut the lower streets off. A week's water sat uphill, untouched. The survivors had cups and ration cards but no way across."],
      ["Give every person an equal share","Carry water across the flood","Give each household one turn"],
      "Water reaches every doorway.","Families abandon the river quarter."]
  ],
  [
    ["The silent orchard",
      "Pink trees flowered in every court. Only open roofs let in night moths. Only flowers brushed by moths bore fruit.",
      ["Roof opens to moths","Pollinated flowers fruit","Trees turn pink","Closed courts produce fruit"],
      "The orchards bear fruit.","The orchard harvest fails."],
    ["Seeds in the dark",
      ["A bumper harvest fills the vault. Seeds in damp baskets sprouted before planting. Nearby dry baskets held seeds asleep, even in warmth.",
       "After the failed harvest, only a buried cache remains. Its frozen seeds stayed asleep. They sprouted when a hot spring thawed the soil."],
      ["Damp seeps into storage","Seeds sprout too soon","The hot spring thaws soil","The buried crop awakens"],
      "A new crop takes root.","The shoots wither."],
    ["Scarlet roots",
      ["New vines choke the irrigation channels. Water pools beside the trunks and turns the roots red. Clearing the vines drains the pools.",
       "With no shoots for shade, midday heat bakes the clay. It splits into deep cracks. The red roots below remain dry even after rain."],
      ["Vines block the channels","Pooled water reddens roots","Heat bakes exposed clay","Deep cracks open"],
      "The root beds recover.","Red dust covers the terraces."],
    ["Gold in the wind",
      ["Root beds flourish near the towers. Their bells shake pollen into the wind. With the bells still, the pollen stays on the flowers.",
       "Dust smothers the towers. Bells still ring, but no pollen travels. Each gust strips more dust from the slopes and buries the flowers."],
      ["Bells shake the flowers","Wind carries pollen","Gusts lift loose soil","Dust buries the flowers"],
      "The high gardens bloom.","The gardens fall silent."]
  ],
  [
    ["A bridge of threads",
      "The silk span holds six walkers in calm air. In a crosswind it holds two. A third snapped an anchor during yesterday's gale.",
      ["Allow six in calm air, two in wind","Allow six unless an anchor breaks","Allow only two in any weather"],
      "Both anchors hold.","A bridge anchor tears free."],
    ["The night ferries",
      ["The bridge is sound. Ferries sail only after dark to avoid glare, except medical boats, which cross at any hour.",
       "With the bridge broken, ferries run by day and night. Only heavy freight must wait for dark, when cooler air lifts the hulls."],
      ["Night only, except medical boats","Any hour, but freight waits for night","Every boat must wait for darkness"],
      "The ferries reach the east pier.","The east pier closes."],
    ["The lift keeper",
      ["The open pier sends crowds to the lift. It admits eight adults, or four with cargo. The keeper counts a pack as cargo, however small.",
       "With the pier shut, the lift hauls stone. It takes four loaded carts or eight empty ones. A passenger on an empty cart counts as a load."],
      ["Eight people, four with any packs","Eight carts, four if carrying anything","Count passengers but ignore packs"],
      "The lift carries a repair crew.","The lift jams below the clouds."],
    ["The last crossing",
      ["The crew fits silver rails. A tram may cross on a green light, provided both rails are cool. A warm rail warped the last tram despite a green light.",
       "Without a repair crew the tram lights failed. A marshal may lead one tram on foot if both rails are cool. Neither a green lamp nor a flag replaces the marshal."],
      ["Green light and two cool rails","Foot escort and two cool rails","Green light or two cool rails"],
      "The sky roads reopen.","Only the footpaths remain."]
  ],
  [
    ["Tuning the spires",
      "Our tower has three silver bells. The blue crystal answers only the middle bell, and only when its base touches water. The gold trim is ceremonial.",
      ["Ring the middle bell","Wet the crystal base","Polish the gold trim","Ring all three bells"],
      "A note reaches the coast.","The coast hears silence."],
    ["A message at sea",
      ["The coast replies. A single low tone opens the receiver. Send our coordinates before the next wave breaks or the salt spray drowns them out.",
       "With the coast silent we must use a mirror. Aim it at the white lighthouse. Flash three times so the keepers know this is a rescue."],
      ["Open with one low tone","Send location before the wave","Face the white lighthouse","Flash three times"],
      "A rescue crew arrives.","The stranded crew waits alone."],
    ["Voices under stone",
      ["The rescuers find a buried choir. Its voices travel up hollow columns, but a wax cap muffles each opening. The choir asks us to free the sound.",
       "The stranded crew hears a buried choir through cracks in the cliff. Wind buries every word until they hold a shell to the rock at dusk."],
      ["Listen through hollow columns","Remove the wax caps","Hold a shell to the cliff","Wait until dusk"],
      "The choir sings its map aloud.","Only an echo remains."],
    ["The false star",
      ["The choir gives us a course. Follow the star that stays still. Turn east when it touches the black tower. The red glint beside it is a drifting ship.",
       "An echo gives us another course. Keep the red ship in sight. Turn west when its lamp goes dark. Ignore the fixed star above the black tower."],
      ["Follow the fixed star","Turn east at the black tower","Follow the red ship","Turn west at lights out"],
      "The archive opens at dawn.","A damaged archive washes ashore."]
  ],
  [
    ["The unmanned fleet",
      "Every vessel left carrying empty seats. Each held a crystal with the voice of one citizen. Every citizen stopped speaking the day their vessel sailed.",
      ["The fleet carried people's voices","Citizens fled aboard the ships","The fleet was built for trade"],
      "You recover the voice crystals.","Searchers leave the crystals behind."],
    ["The sleepers",
      ["When a name is spoken, one crystal answers with a different childhood memory each time. It even recalls our questions from yesterday.",
       "No crystals returned. At the docks, one brass horn repeats yesterday's farewell word for word. The same scratch interrupts it each time."],
      ["The crystals form new memories","The horn replays a fixed recording","Every voice answers new questions"],
      "The memory chamber responds.","The chamber seals itself."],
    ["A city in miniature",
      ["Inside, a glass city grows a new room whenever someone tells a true story. Repeating a story adds nothing. A new story lights another window.",
       "Outside the sealed door a small glass city dims. Each erased story extinguishes one window. Restoring a lost tale brings that exact light back."],
      ["New stories expand the city","Lost stories darken matching homes","Any repeated word builds a room"],
      "Light returns to the central spire.","The central spire goes dark."],
    ["Passenger zero",
      ["The spire projects a passenger list. It adds a name each time an archivist saves a memory. There are no arrivals by boat. The newest entry is yours.",
       "The spire is dark. In its place a portrait appears on every saved page. With each decision it resembles you more. The oldest pages show other archivists."],
      ["Saving a memory adds you to the crew","Each archive keeps its keeper's likeness","The builders left without a trace"],
      "An answering light shines from orbit.","One memory still waits for its keeper."]
  ]
];
// Keep every alternative in the current story. A repaired timeline needs
// different decoys from a flourishing one.
const rivals={
  2:[
    null,
    [["Warm air fills the vault","Baskets dry too quickly"],["The soil freezes","Roots warm the spring"]],
    [["Red roots dam the water","Vines drain the pools"],["Rain floods the cracks","Roots break the clay"]],
    [["Bells fall silent","Pollen lifts the flowers"],["Bells shake out pollen","Dust protects flowers"]]
  ],
  3:[
    null,
    [["Medical boats only at night"],["Freight boats only by day"]],
    [["Eight people with small packs"],["Eight carts with passengers"]],
    [["Green light and one cool rail"],["A green flag and two cool rails"]]
  ],
  4:[
    null,
    [["Open with the coordinates","Wait for the next wave"],["Aim at the red harbour","Flash once for rescue"]],
    [["Seal each hollow column","Sing into the caps"],["Wait until high noon","Cover the cliff cracks"]],
    [["Steer by the red glint","Turn before the tower"],["Keep the fixed star ahead","Turn east at lights out"]]
  ],
  5:[
    null,
    [["The voices only repeat old lines"],["The horn learns every listener's name"]],
    [["Every new story replaces an old room"],["Lost stories permanently erase homes"]],
    [["A new passenger arrives by boat"],["The same face signed every archive"]]
  ]
};
export function fragment(level,index,prior,random){
  const [name,log,source,success,damage]=chapters[level-1][index];
  const previous=prior.at(-1),repair=!!previous&&!previous.correct;
  const pair=level===2||level===4;
  const answer=pair?(repair?[2,3]:[0,1]):[+repair];
  const choices=source.slice();
  const other=rivals[level]?.[index]?.[+repair];
  if(other)choices.splice(pair?(repair?0:2):repair?0:1,other.length,...other);
  const order=choices.map((_,i)=>i);
  for(let j=order.length-1;j>0;j--){
    const k=Math.floor(random()*(j+1));
    [order[j],order[k]]=[order[k],order[j]];
  }
  return {name,log:typeof log==="string"?log:log[+repair],choices,success,damage,answer,order,ordered:level===2,repair};
}
export function decode(q,items){
  return items.length===q.answer.length&&new Set(items).size===items.length&&
    q.answer.every((a,i)=>q.ordered?items[i]===a:items.includes(a));
}
export function round({level,index,random,prior,host,scene,finish,signal}){
  const q=fragment(level,index,prior,random),slots=q.answer.length,items=[];
  const built=prior.filter(t=>t.correct).length;
  const prompt=q.ordered?"Keep the cause first, then the effect.":slots===2?"Keep both essential instructions.":"Keep the most accurate summary.";
  const token=performance.now();
  const update=(outcome=0)=>scene({built:built+(outcome>0?1:0),lost:index-built+(outcome<0?1:0),repair:q.repair,slots:items.length,outcome});
  host.innerHTML=`<section class="lost-page">
    <div class="lost-top"><b>${q.name}</b><small>${q.repair?"RECOVERY":"MEMORY"} 0${index+1}</small></div>
    <p class="lost-log">${q.log}</p>
    <div class="lost-guide">${prompt}</div>
    <div class="lost-picks ${slots===2?"lost-dual":""}">
      ${q.order.map(i=>`<button type="button" data-shard="${i}" aria-pressed="false"><i></i><span>${q.choices[i]}</span></button>`).join("")}
    </div>
    <button type="button" class="om-primary lost-seal" disabled></button>
  </section>`;
  const picks=[...host.querySelectorAll("[data-shard]")],seal=host.querySelector(".lost-seal");
  const refresh=()=>{
    for(const b of picks){
      const pos=items.indexOf(+b.dataset.shard);
      b.setAttribute("aria-pressed",String(pos>=0));
      b.querySelector("i").textContent=pos<0?"":q.ordered?pos+1:"✓";
    }
    seal.disabled=items.length!==slots;
    seal.textContent=(seal.disabled?"Select a memory":"Seal the archive")+"   ·   "+items.length+" / "+slots;
    update();
  };
  let sealed=false;
  for(const b of picks)b.addEventListener("click",()=>{
    if(sealed)return;
    const i=+b.dataset.shard,pos=items.indexOf(i);
    if(pos>=0)items.splice(pos,1);
    else {if(items.length===slots)items.pop();items.push(i)}
    refresh();
  },{signal});
  seal.addEventListener("click",()=>{
    if(sealed||items.length!==slots)return;
    sealed=true;
    const correct=decode(q,items);
    update(correct?1:-1);
    const line=q.answer.map(id=>q.choices[id]).join(q.ordered?" → ":" + ");
    const picked=items.map(id=>{
      const text=q.choices[id];
      return slots===2&&text.length>22?text.slice(0,21).trim()+"…":text;
    }).join(q.ordered?" → ":" + ");
    const why=correct?q.success+" You saved “"+line+"”.":q.damage+" Keep “"+line+"”.";
    finish({correct,detail:why,tag:q.name,choice:picked,rt:Math.round(performance.now()-token)});
  },{signal});
  refresh();
}
