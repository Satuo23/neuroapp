import shortWords from "../skyspell/bank.js";
import longWords from "./long-words.js";
import { categories } from "./categories.js";

export const duration = 60_000;
export const setSize = 3;
const letters = "ABCDEFGHILMNOPRSTW";
const dictionary = new Set([...shortWords, ...longWords].map(w => w.toLowerCase()));
const aliases = new Map();
const variants = `colour/color humour/humor honour/honor flavour/flavor favour/favor favourite/favorite
  centre/center theatre/theater organise/organize organised/organized organising/organizing
  organisation/organization behaviour/behavior realise/realize realised/realized apologise/apologize
  recognise/recognize recognised/recognized neighbour/neighbor defence/defense metre/meter
  fibre/fiber tyre/tire grey/gray travelling/traveling travelled/traveled catalogue/catalog
  dialogue/dialog jewellery/jewelry programme/program aeroplane/airplane yoghurt/yogurt
  practise/practice practising/practicing maths/math revolutionise/revolutionize`;
for (const pair of variants.split(/\s+/)) {
  const [uk,us] = pair.split("/");
  dictionary.add(uk);
  aliases.set(uk,us);
  if (dictionary.has(us+"s")) dictionary.add(uk+"s");
}
const compact = word => word.replace(/[ '-]/g, "");
const irregular = new Map(Object.entries({
  mice:"mouse", geese:"goose", teeth:"tooth", feet:"foot", oxen:"ox", people:"person",
  men:"man", women:"woman", children:"child", wolves:"wolf", calves:"calf", halves:"half",
  leaves:"leaf", knives:"knife", scarves:"scarf", loaves:"loaf", shelves:"shelf", lives:"life",
  potatoes:"potato", tomatoes:"tomato", heroes:"hero", cacti:"cactus", octopi:"octopus",
}));
function singular(word, exists) {
  const options = [irregular.get(word)];
  if (/ies$/.test(word)) options.push(word.slice(0,-3)+"y");
  if (/(s|x|z|ch|sh)es$/.test(word)) options.push(word.slice(0,-2));
  if (/(?:[^sxzy]|[aeiou]y)s$/.test(word)) options.push(word.slice(0,-1));
  return options.find(w => w && exists(w)) || word;
}

// Index only listed answers and aliases. Never consult a player's saved preferences.
const pools = new Map();
const forms = word => [word, compact(word), word.replaceAll(" ","-")];
for (const [name, text] of Object.entries(categories)) {
  const words = new Map(), examples = [];
  for (const entry of text.trim().split(/\s+/)) {
    const names = entry.replaceAll("_"," ").split("/");
    const key = compact(names[0]);
    aliases.delete(key);
    examples.push(names[0]);
    for (const form of names) {
      for (const spelling of forms(form)) words.set(spelling,key);
      if (compact(form) !== key) aliases.set(compact(form),key);
    }
  }
  pools.set(name,{words,examples});
}
const invariant = new Set("sheep deer moose fish geese mice wolves oxen calves teeth feet jeans trousers shorts pants glasses sunglasses scissors tights leggings".split(" "));
const letterIdeas = {
  A:"apple anchor artist amber", B:"bridge bear blue button", C:"canal comet cloud chair",
  D:"door dance dream dragon", E:"eagle echo ember engine", F:"forest fan fox ferry",
  G:"gold garden grape gate", H:"hill home honey hand", I:"island ice ink idea",
  L:"lamp lake lion leaf", M:"moon map music mouse", N:"night nest nail nose",
  O:"ocean owl olive oak", P:"piano pear paper park", R:"rain river rose rabbit",
  S:"sun sand sail sea", T:"tower tree tea tiger", W:"water wind winter wolf",
};

export function judge(prompt, input, used) {
  const word = input.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
    .replaceAll("’","'").replace(/ +/g," ");
  if (word.length > 42 || !/^[a-z]+(?:[ '-][a-z]+)*$/.test(word))
    return {error:"Send one answer using letters only."};
  let key;
  if (prompt.kind === "letter") {
    if (!/^[a-z]{3,}$/.test(word)) return {error:"Use one word of at least 3 letters."};
    if (word[0] !== prompt.name.toLowerCase()) return {error:`Start with ${prompt.name}.`};
    if (!dictionary.has(word)) return {error:"Outside the English word list."};
    key = singular(word, w => dictionary.has(w));
  } else {
    const {words} = pools.get(prompt.name);
    const base = prompt.name === "Countries" || words.has(word) ? word :
      singular(word, w => words.has(w) && !invariant.has(w));
    key = words.get(base);
    if (!key) return {error:`Outside the ${prompt.name} list.`};
  }
  key = aliases.get(key) || key;
  if (used.has(key)) return {error:"Already used this word or a variant."};
  return {key};
}

function bag(values, random) {
  let rest = [], last;
  return () => {
    if (!rest.length) rest = [...values].filter(v => v !== last);
    const index = Math.floor(random() * rest.length);
    last = rest.splice(index,1)[0];
    return last;
  };
}

export function createRound(mode, practice = false, random = Math.random) {
  const letter = bag(letters,random), category = bag([...pools.keys()],random);
  const used = new Set(), trials = [];
  let filled = [], chain = 0, last = 0, index = 0;
  function next() {
    const isLetter = mode === "Initial letter" || (mode === "Radio mix" && index % 2 === 1);
    index++;
    filled = [];
    return isLetter ? {kind:"letter",name:practice ? "S" : letter()} :
      {kind:"category",name:practice ? "Animals" : category()};
  }
  let prompt = next();
  return {
    get state() { return {prompt, filled, chain, total:used.size, index}; },
    trials,
    skip() {
      const options = prompt.kind === "letter" ? letterIdeas[prompt.name].split(" ") :
        pools.get(prompt.name).examples;
      const offset = Math.floor(random()*options.length);
      const example = options.slice(offset).concat(options.slice(0,offset)).find(w => judge(prompt,w,used).key);
      const previous = prompt.name;
      prompt = next();
      return example ? previous+" → "+example : "New prompt · Points kept";
    },
    submit(input, elapsed) {
      if (!input.trim() || (!practice && elapsed >= duration)) return null;
      const response = input.trim().slice(0,42);
      const {key,error} = judge(prompt,input,used);
      trials.push({
        condition:prompt.kind === "letter" ? "Starts with "+prompt.name : prompt.name,
        response, correct:!!key, rt:Math.round(elapsed-last), level:1, note:error || "Accepted",
        set:index,
      });
      last = elapsed;
      if (error) {
        chain = 0;
        return {error};
      }
      used.add(key);
      chain++;
      filled.push(response);
      const clear = filled.length === setSize;
      if (clear && !practice) prompt = next();
      return {response,clear};
    },
  };
}
