// Each investigation has two decision points. Each lead has two unique clues.
// The meaning and evidence questions share the Night Edition scoring system.
const cases={
 "The missing sky":{
  intro:"A star map vanished from the night train. Trace the cargo before the last ferry sails.",
  forks:[["Visit the platform","Examine the ledger"],["Board the ferry","Search the studio"]],
  resolutions:["The ferry crew found the map inside a rolled canvas. Its owner had sent it to the harbour for safekeeping.","A painter returned the map from a canvas tube. She had followed the owner’s instructions to move it before the flood."],
  clues:[
    ["The night train arrived [light].","Every cargo compartment was empty.","The station clock chimed once.","Without its load","Pale in colour","Well illuminated"],
    ["A curator found the display [case] open.","The glass lid was still warm.","The star map was gone.","Display container","Legal dispute","Example"],
    ["The porter remembered a [party] in blue.","Six travellers wore matching coats.","They waited by the tracks.","Group of people","Celebration","Political organisation"],
    ["One traveller carried a [roll].","A spiral of canvas showed at one end.","A dock ticket fell from a pocket.","Coiled material","Bread bun","List of names"],
    ["The porter had made a [charge].","Three coins were entered beside the map.","A page was missing.","Fee","Accusation","Sudden attack"],
    ["The next entry gave a [destination].","The parcel was bound for Pier Nine.","A signature was still wet.","Place of arrival","Sender","Price"],
    ["At the dock, a guard checked a [seal].","Wax still joined the edges of a letter.","The rain grew heavier.","Mark closing a letter","Marine animal","Official approval"],
    ["The letter warned the river would [rise].","Water would reach the gallery by dawn.","A painter had signed it.","Climb higher","Stand up","Become famous"],
    ["The ferry was [held].","The captain delayed departure by ten minutes.","I ran to the pier.","Kept waiting","Gripped","Considered true"],
    ["A deckhand pointed to the [hold].","We climbed down to the cargo space.","A canvas tube lay inside.","Storage compartment","Strong grip","Delay"],
    ["A painter had left a [study].","A rough sketch showed the map inside a tube.","The window was open.","Preliminary drawing","Research project","Quiet room"],
    ["A tube rested on a [stand].","Three wooden legs supported it.","The curator hurried in.","Support frame","Opinion","Market stall"],
    ["The curator recognised the map’s [key].","Tiny symbols were explained in the margin.","The paper smelled of salt.","Legend of symbols","Metal opener","Musical scale"],
    ["A note proved the move was [sanctioned].","The owner had signed written permission.","The gallery was already under water.","Authorised","Penalised","Hidden"]
  ]
 },
 "Midnight frequency":{
  intro:"A silent radio tower has begun broadcasting a lost singer’s final concert. Follow the signal to its source.",
  forks:[["Question the engineer","Inspect the studio"],["Trace the wires","Open the archive"]],
  resolutions:["A timer in the old theatre had switched on a relay. The town heard the singer’s birthday gift exactly as she had planned.","The archive contained the original broadcast order. The singer had scheduled one last performance for her hundredth birthday."],
  clues:[
    ["At midnight the tower went [live].","Music suddenly filled every radio in town.","The caretaker was alone.","Began broadcasting","Moved house","Stayed alive"],
    ["The singer’s voice was [clear].","Even the softest words were easy to hear.","No one had heard her in decades.","Distinct","Transparent","Free of blame"],
    ["The engineer checked the [current].","The meter read two amperes.","An old circuit was active.","Flow of electricity","Recent times","River flow"],
    ["He traced the [feed].","An incoming audio cable led to the theatre.","The road outside was empty.","Signal supply","Animal food","Shared meal"],
    ["The studio door was [sound].","The hinges and lock were intact.","No footprints marked the dust.","In good condition","Audible","A stretch of sea"],
    ["An envelope bore a theatre [stamp].","A purple ink impression named the venue.","The paper had yellowed.","Printed mark","Postage payment","Heavy step"],
    ["The theatre was [dark].","Its programme listed no performances this month.","The foyer lights were blazing.","Closed to shows","Poorly lit","Mysterious"],
    ["The stage manager produced a [score].","Notes for the final song covered the pages.","One bar was circled.","Written music","Point total","Surface scratch"],
    ["I followed a [lead] under the stage.","Its copper core joined a timer to the wall.","The clock struck one.","Electrical wire","Main role","First position"],
    ["The relay was [set] for midnight.","A dial showed the programmed hour.","The theatre was silent again.","Scheduled","Hardened","Placed on display"],
    ["The archivist opened a [volume].","Its leather spine read Concert Orders.","A ribbon marked a page.","Bound book","Loudness","Amount of space"],
    ["The singer had left a [record].","A vinyl disc sat inside the sleeve.","A date was scratched into it.","Sound recording","Best performance","Written account"],
    ["The label carried a [dedication].","It read ‘For everyone in my hometown’.","The manager smiled.","Tribute","Persistence","Opening ceremony"],
    ["The final order was [dated] today.","The exact day, month and year appeared in ink.","It was the singer’s hundredth birthday.","Marked with a date","Old-fashioned","Arranged as a meeting"]
  ]
 }
};
export const caseNames=Object.keys(cases);
export function caseInfo(mode){return Object.hasOwn(cases,mode)?cases[mode]:null;}
export function caseStep(c) {
  const file=caseInfo(c.mode);
  if(!file||c.practice)return null;
  const n=c.index;
  const branch=n<2?-1:n<6?0:1;
  const route=c.memory.route??=[0,0];
  if(branch>=0 && c.opt?.ghost)route[branch]=Number(c.opt.ghost.trials[n].lead===1);
  const i=[0,1,2+2*route[0],3+2*route[0],6,7,8+2*route[1],9+2*route[1],12,13][n];
  const [phrase,proof,extra,...readings]=file.clues[i];
  const word=phrase.match(/\[(.+?)\]/)[1];
  const lines=[phrase,proof,extra];
  const offset=(i+n)%3;
  const fork=n===1?0:n===5?1:-1;
  return {row:[word,c.mode,[...lines.slice(offset),...lines.slice(0,offset)],(4-offset)%3,readings],
    lead:branch>=0?route[branch]:undefined,
    fork:fork<0||c.opt?.ghost?null:{labels:file.forks[fork],choose:k=>{route[fork]=k;}},
    ending:n===9?file.resolutions[route[1]]:null,
    place:branch<0?"Opening evidence":file.forks[branch][route[branch]]};
}
export function caseEnding(s) {
  return caseInfo(s.mode)?.resolutions[s.trials.at(-1)?.lead===1?1:0];
}
