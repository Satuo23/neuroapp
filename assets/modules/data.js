import {tapes} from "../omega/catalog.js";
import { isActiveGame } from "./entitlements.js";

export const labs = [
  {
    id: "attention",
    name: "Attention Mastery",
    color: "#58d8ed",
    icon: "focus",
    desc: "Select the signal, sustain focus and recover from interference.",
  },
  {
    id: "speed",
    name: "Processing Speed",
    color: "#f5bc60",
    icon: "bolt",
    desc: "Explore perceptual speed, rapid decisions and efficient decoding.",
  },
  {
    id: "language",
    name: "Language Intelligence",
    color: "#b397ff",
    icon: "network",
    desc: "Develop lexical precision, comprehension and verbal reasoning.",
  },
  {
    id: "flexibility",
    name: "Cognitive Flexibility",
    color: "#68dfaa",
    icon: "cube",
    desc: "Discover rules, switch perspectives and adapt to change.",
  },
  {
    id: "observer",
    name: "Steady Observer",
    color: "#a4b9df",
    icon: "waves",
    desc: "Practise meta-awareness and intentional shifts of attention.",
  },
];
export const refs = {
  matrix: ["Pearson · Raven’s Advanced Progressive Matrices", "https://www.pearsonassessments.com/store/usassessments/en/p/100000414.html"],
  weights: ["Pearson · WAIS-5 fluid reasoning subtests", "https://www.pearsonassessments.com/content/dam/school/global/clinical/us/assets/wais-5/wais-5-sample-score-report.pdf"],
  stroop: [
    "Stroop (1935) · Studies of interference in serial verbal reactions",
    "https://doi.org/10.1037/h0054651",
  ],
  flanker: [
    "Eriksen & Eriksen (1974) · Effects of noise letters upon the identification of a target letter",
    "https://doi.org/10.3758/BF03203267",
  ],
  attention: [
    "Petersen & Posner (2012) · The attention system of the human brain",
    "https://doi.org/10.1146/annurev-neuro-062111-150525",
  ],
  search: [
    "Treisman & Gelade (1980) · A feature-integration theory of attention",
    "https://doi.org/10.1016/0010-0285(80)90005-5",
  ],
  mot: [
    "Pylyshyn & Storm (1988) · Tracking multiple independent targets",
    "https://doi.org/10.1163/156856888X00122",
  ],
  navon: [
    "Navon (1977) · Forest before trees",
    "https://doi.org/10.1016/0010-0285(77)90012-3",
  ],
  att: [
    "Wells (1990) · Panic disorder in association with relaxation induced anxiety",
    "https://doi.org/10.1016/S0005-7894(05)80330-2",
  ],
  hick: [
    "Hick (1952) · On the rate of gain of information",
    "https://doi.org/10.1080/17470215208416600",
  ],
  blink: [
    "Raymond, Shapiro & Arnell (1992) · Temporary suppression of visual processing in an RSVP task",
    "https://doi.org/10.1037/0096-1523.18.3.849",
  ],
  switch: [
    "Monsell (2003) · Task switching",
    "https://doi.org/10.1016/S1364-6613(03)00028-7",
  ],
  semantic: [
    "Binder et al. (2009) · Where is the semantic system?",
    "https://doi.org/10.1093/cercor/bhp055",
  ],
  recall: [
    "Roediger & Karpicke (2006) · Test-enhanced learning",
    "https://doi.org/10.1111/j.1467-9280.2006.01693.x",
  ],
  transfer: [
    "Simons et al. (2016) · Do “brain-training” programs work?",
    "https://doi.org/10.1177/1529100616661983",
  ],
};
const rows = [
  [
    "Chromatic Conflict",
    0,
    "Interference control",
    "Reading a familiar word competes with naming its ink. Selecting the instructed dimension exercises conflict resolution.",
    "Select the ink colour or the written word as instructed.",
    "stroop",
    "Classic Stroop|Mixed congruency|Rule switching|Neutral trials|Auditory Stroop",
  ],
  [
    "Neural Flanker",
    0,
    "Selective attention",
    "Neighbouring arrows can prime a competing response to the central target.",
    "Read the centre arrow before the signal fades. Tap, swipe or press the matching arrow key. Compass adds up and down.",
    "flanker",
    "Standard|Interference|Compass",
  ],
  [
    "Vigilance Protocol",
    0,
    "Sustained attention",
    "Rare signals require continued monitoring across a stream of more frequent distractors.",
    "Watch the letter in the brass scope. Tap Respond or press Space only for X. Let every other letter pass.",
    "attention",
  ],
  [
    "Impulse Firewall",
    0,
    "Response inhibition",
    "Frequent Go signals establish a response tendency that must be withheld on No-Go trials.",
    "Route open packets and let locked packets pass. Stop each of three bosses by getting six of eight decisions right, including both locks. In Auditory mode, route on the high tone and wait on the low tone.",
    "attention",
    "Visual|Auditory",
  ],
  [
    "Peripheral Intelligence",
    0,
    "Spatial attention",
    "A spatial cue orients attention before a peripheral target appears in visual clutter.",
    "Look at the cross, then tap the quadrant containing the outlined diamond. Three correct scans identify a species.",
    "search",
    "Identification|Spatial cueing",
  ],
  [
    "Signal Hunter",
    0,
    "Visual search",
    "Searching for a combination of features requires comparing candidates across the display.",
    "Explore three alien biomes. Read the target above the field each time. Match shape and colour, then report Present or Absent. Three correct scans in a biome earn its specimen.",
    "search",
    "Feature search|Conjunction search",
  ],
  [
    "Multi-Object Tracking",
    0,
    "Distributed attention",
    "Attention can maintain the identities of several moving objects after they become visually identical.",
    "Remember the highlighted asteroids. Select them after the movement ends.",
    "mot",
  ],
  [
    "Attention Recovery",
    0,
    "Task reorientation",
    "Returning to a goal after a controlled interruption can carry a measurable response-time cost.",
    "Choose Odd or Even. When letters interrupt, tap them in order or use the letter keys, then return to the number.",
    "attention",
  ],
  [
    "Focus Endurance",
    0,
    "Sustained attention",
    "Longer monitoring periods let you examine changes in detection and response variability over time.",
    "Respond to X while letting all other letters pass. Take a break whenever you need one.",
    "attention",
    "2 minutes|5 minutes|10 minutes|15 minutes",
  ],
  [
    "Attentional Zoom",
    0,
    "Attentional scope",
    "Large shapes made from small letters can activate competing global and local identities.",
    "Read the large letter or the component letters according to the cue.",
    "navon",
  ],
  [
    "Attention Training Technique",
    0,
    "Intentional listening",
    "Selecting, switching and dividing attention among sounds exercises deliberate control of auditory focus.",
    "Count beats where the named lighthouse calls twice. Follow the switch cue. On Both beats, count only when both lights call twice.",
    "att",
    "Aurora Sound|Beginner · 90 seconds|Standard · 12 minutes",
  ],
  [
    "Frequency Sentinel",
    0,
    "Pitch discrimination",
    "Comparing a target tone against an auditory reference recruits short-term pitch representations.",
    "Listen to the reference and probe. Decide if their pitches match. A correct call takes you 350 m deeper.",
    "attention",
  ],
  [
    "Audio Radar",
    0,
    "Spatial listening",
    "Differences between the left and right channels provide cues to apparent location.",
    "Identify the apparent sound location. Headphones improve stereo separation.",
    "attention",
    "Identify location|Monitor left",
  ],
  [
    "Rhythm Decoder",
    0,
    "Temporal sequencing",
    "Remembering intervals between sounds supports comparison of successive rhythmic patterns.",
    "Compare two rhythms. In practice, replay each track after answering to hear the difference.",
    "attention",
  ],
  [
    "Auditory Stream Navigator",
    0,
    "Selective listening",
    "Differences in pitch and timbre help segregate concurrent sound sources.",
    "Monitor the designated stream and decide whether it contains a repeated event.",
    "attention",
    "Instrumental|Environmental|Speech",
  ],
  [
    "Lightspeed",
    1,
    "Simple reaction time",
    "Detecting a single unpredictable onset separates stimulus detection from choosing among alternatives.",
    "Wait while the gate reads Hold. When Launch appears, tap the course or press Space. In Auditory mode, launch on the tone. Collect two clean launches per planet to earn all three flight seals.",
    "hick",
    "Visual|Auditory",
  ],
  [
    "Quantum Decisions",
    1,
    "Choice reaction time",
    "Selecting among more alternatives increases response uncertainty and decision demands.",
    "Match the central symbol to a tile. Tap the tile or press its number. Three correct matches in each sky light its star.",
    "hick",
  ],
  [
    "Symbol Cipher",
    1,
    "Symbol decoding",
    "Repeatedly consulting an original symbol key combines visual search, mapping and response selection.",
    "Use the key to translate each symbol into a number.",
    "hick",
  ],
  [
    "Rapid Comparison",
    1,
    "Perceptual discrimination",
    "Matching two patterns requires encoding their details and detecting small differences.",
    "Compare the two freighter codes. Pass matching cargo. Hold the shipment if any symbol differs.",
    "search",
    "Symbols|Letters|Numbers",
  ],
  [
    "Neural Scanner",
    1,
    "Pattern recognition",
    "Maintaining a visual template supports quick recognition of a target in a changing stream.",
    "Watch the sequence. Report whether the target pattern appeared.",
    "search",
  ],
  [
    "Temporal Gateway",
    1,
    "Temporal attention",
    "Processing a first target in a rapid stream can reduce awareness of a second target shortly afterwards.",
    "Read the two digits embedded in the letter stream. Report both in order.",
    "blink",
  ],
  [
    "Mental Arithmetic Reactor",
    1,
    "Calculation fluency",
    "Solving arithmetic problems combines learned numerical facts and working memory.",
    "Correct answers charge a cell and cool the reactor. Mistakes raise heat by two. Adjust number difficulty and the response deadline separately.",
    "hick",
    "Mixed|Addition|Subtraction|Multiplication|Division|Comparison",
  ],
  [
    "Information Compression",
    1,
    "Information extraction",
    "Building a concise situation model requires separating essential claims from incidental detail.",
    "Read the passage, then answer the question about its central information.",
    "semantic",
  ],
  [
    "Dimension Shift",
    3,
    "Task switching",
    "Changing the relevant classification rule requires updating a task set while suppressing the previous rule.",
    "Read the current rule, then classify the number, letter or shape.",
    "switch",
    "Mixed rules|Number rules|Letter and colour|Shape and colour",
  ],
  [
    "Rule Architect",
    3,
    "Feedback learning",
    "An undisclosed category rule can be inferred from corrective feedback and revised when it changes.",
    "Sort each object into one of two groups. Use feedback to infer the current rule.",
    "switch",
  ],
  [
    "Reversal Protocol",
    3,
    "Reversal learning",
    "Previously useful associations must be revised when outcome contingencies change.",
    "Read the test flight before choosing a harbour. Sun and Moon always land on opposite sides. A failed test means that cargo belongs on the other side. Watch for rule changes.",
    "switch",
    "Sky Ferry",
  ],
  [
    "Dual-Task Control",
    3,
    "Divided attention",
    "Sharing attention between visual decisions and auditory monitoring can reduce performance relative to single-task baselines.",
    "First classify shapes, then detect tones. In the combined block report both.",
    "attention",
  ],
  [
    "Perspective Engine",
    3,
    "Perspective-taking",
    "Perspective-taking means separating what you know from what another observer can see or remember. In Parallax, two scouts can look at the same scene and hold different information.",
    "Guide Lux and Pip across 12 puzzles. Trace their sightlines, turn the view and track the last spark each scout saw. Tap a gate to answer.",
    "switch",
    "Parallax",
  ],
  [
    "Lexical Reactor",
    2,
    "Lexical access",
    "Retrieving word meanings and relations activates semantic knowledge under time constraints.",
    "Charge the core by matching a synonym in Fuse, finding an opposite in Invert, or reading a sentence in Decode. Each correct answer charges a cell. Collect all three channels to evolve the core and discover new words.",
    "semantic",
    "Beginner|Intermediate|Advanced|Academic",
  ],
  [
    "Semantic Constellation",
    2,
    "Semantic association",
    "Concepts are linked by meaning, category membership and shared features.",
    "Read the clue in the centre of the map. Connect the matching star, or in Repair find the one broken link. Explore up to 120 concepts across 12 domains.",
    "semantic",
    "20 concepts|50 concepts|100 concepts|120 concepts",
  ],
  [
    "Verbal Fluency Engine",
    2,
    "Verbal fluency",
    "Generating words in a category combines lexical retrieval, clustering and switching.",
    "Type one English answer at a time. Three different matches unlock the next prompt. Score as many words as you can in 60 seconds.",
    "semantic",
    "Radio mix|Semantic categories|Initial letter",
  ],
  [
    "Context Decoder",
    2,
    "Contextual inference",
    "Integrating surrounding information helps resolve ambiguous or unfamiliar word meanings.",
    "Choose a detective story or the original newsroom in Standard. Identify the marked word’s meaning, then the sentence that proves it. Get both on the first try to score. Follow your choice of leads after clues 2 and 6.",
    "semantic",
    "The missing sky|Midnight frequency|Standard",
  ],
  [
    "Deep Reading Laboratory",
    2,
    "Reading comprehension",
    "A coherent understanding of text connects explicit facts, causal relationships and prior knowledge.",
    "Read at your own pace. Then answer five questions about the passage.",
    "semantic",
  ],
  [
    "Sentence Architect",
    2,
    "Syntactic organisation",
    "Word order, agreement and referential clarity influence the interpretation of a sentence.",
    "Build a sentence from phrases, match verbs with their subjects or edit a sentence while keeping the facts intact.",
    "semantic",
    "Reconstruction|Grammar|Clarity",
  ],
  [
    "Translation Intelligence",
    2,
    "Cross-linguistic processing",
    "Expressing a thought in another language requires selecting meaning, register and syntax.",
    "Translate the sentence. Compare your work with a reference and rate its meaning and naturalness.",
    "semantic",
    "Turkish → English|English → Turkish",
  ],
  [
    "Listening Intelligence",
    2,
    "Listening comprehension",
    "Spoken language requires building and retaining a representation while the input unfolds.",
    "Play the passage, then answer the detail or inference question.",
    "semantic",
  ],
  [
    "Concept Compression",
    2,
    "Verbal abstraction",
    "Reformulating an idea under word limits encourages selection of its essential claims.",
    "Express the concept in up to 100 words, then 50 words, then one sentence.",
    "semantic",
  ],
  [
    "Argument Architect",
    2,
    "Verbal reasoning",
    "Separating premises and conclusions helps expose assumptions and evaluate competing explanations.",
    "Inspect the argument map. Identify the role of each claim or the best challenge.",
    "semantic",
  ],
  [
    "Vocabulary Memory System",
    2,
    "Spaced retrieval",
    "Retrieving a word before reviewing its meaning strengthens later access. Review intervals expand after successful recall.",
    "Match five words to their meanings, find the right word for each sentence, then spell them with letter tiles. Your answers set the next review.",
    "recall",
    "Lantern Archive",
  ],
  [
    "Steady Observer",
    4,
    "Attention control",
    "Tracking one moving object, monitoring a wider scene and switching targets place different demands on attention. The Return practises each of these actions. Guided walks invite you to notice and redirect your attention at your own pace.",
    "Follow the marked koi, spot a double ripple and change targets only when asked. When the fish stop, tap your choice.",
    "attention",
    "The Return|Meta-awareness|Attentional disengagement|Detached mindfulness|Cognitive defusion|Emotional non-reactivity|Intentional switching",
  ],
  ["Matrix Atlas", 3, "Inductive pattern reasoning", "Inferring a rule from several examples is central to matrix reasoning, as in Raven’s Progressive Matrices. Here, original grids vary the identity and number of symbols.", "Compare the first two rows. Choose the tile that completes the last row under the same rule.", "matrix"],
  ["Orbital Balance", 3, "Quantitative relational reasoning", "The WAIS-5 includes Figure Weights within fluid reasoning. This original exercise uses equivalence and substitution to work out an unknown mass from balanced loads.", "Every line describes equal masses. Use the known equivalences to express the requested load in units.", "weights"],
];
const editions={...Object.fromEntries(tapes.map(([id,,title])=>[id,title])),20:"The Mimic",11:"Aurora Sound",26:"Sky Ferry",28:"Parallax",30:"Star Atlas",34:"Skyline Studio",39:"Lantern Archive",40:"The Return"};
export const games = rows.map(
  ([name, lab, ability, science, how, ref, modes], i) => ({
    id: i + 1,
    edition: editions[i+1] || "",
    name,
    lab,
    ability,
    science,
    how,
    ref,
    modes: modes?.split("|") || ["Standard"],
    audio: [11, 12, 13, 14, 15, 26, 27, 36].includes(i + 1),
    minutes: { 9: 2, 11: 2, 31: 1, 33: 5, 40: 2 }[i + 1] || 3,
  }),
);
export const activeGames = games.filter(g => isActiveGame(g.id));
export function labGames(index,filter) {
  return activeGames.filter(g=>g.lab===index && (index!==0 || filter==="all" ||
    (filter==="audio" ? g.audio || g.modes.some(m=>m.startsWith("Auditory")) : !g.audio)));
}
export function historyLabel(s) {
  const game=games[s.game-1];
  const version=s.variant===game.edition && s.variant ? s.variant : "";
  const mode=s.game===28 && s.mode!=="Parallax" ? "Reflection" : s.mode==="Standard" ? "" : s.mode;
  return [game.name,version,mode,s.completed===false?"Partial":null,s.assessment?"Assessment":null].filter(Boolean).join(" · ");
}
export const baselineIds=[16,2,24];
export function baselineStatus(id,sessions) {
  const done=id ? sessions.filter(s=>s.assessment===id && s.completed!==false && s.trials.length && baselineIds.includes(s.game)) : [];
  const next=baselineIds.find(game=>!done.some(s=>s.game===game));
  return {done,next};
}
export const domainScience = [
  [
    "Dorsal attention and frontoparietal control networks help orient attention and maintain task goals.",
    "Selecting a relevant conversation or finding an item in a crowded space.",
  ],
  [
    "Visual, parietal and premotor networks contribute to encoding a stimulus, selecting a response and acting.",
    "Comparing symbols, interpreting a signal and choosing an accurate response.",
  ],
  [
    "Temporal and inferior frontal language regions contribute to meaning, retrieval and linguistic integration.",
    "Understanding an unfamiliar passage or explaining an idea precisely.",
  ],
  [
    "Frontoparietal control circuits and corticostriatal learning systems support rule updating.",
    "Adjusting a plan as new evidence or instructions arrive.",
  ],
  [
    "Attention and monitoring involve distributed frontoparietal and salience networks.",
    "Noticing a distracting thought and choosing the next point of focus.",
  ],
];
export const dayKey = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
export function read(key, fallback) {
  if (globalThis.NeuroforgeAccounts.user) return globalThis.NeuroforgeAccounts.read(key,fallback);
  try {
    return JSON.parse(localStorage.getItem("nf." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function write(key, value) {
  if (globalThis.NeuroforgeAccounts.user) return globalThis.NeuroforgeAccounts.write(key,value);
  try {
    localStorage.setItem("nf." + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export const defaultSettings = {
  name: "Researcher",
  volume: 35,
  music: 36,
  effects: 64,
  voice: 100,
  haptics: true,
  stereo: true,
  motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  contrast: false,
  colours: false,
  spoken: false,
  voiceRate: 1,
  accent: "en-US",
  transcript: false,
  level: 1,
  deadline: 0,
};
export const settings = Object.assign(
  {},
  defaultSettings,
  read("settings", {}),
);
export const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const history = () => {
  const entries = read("sessions", []);
  return Array.isArray(entries) ? entries.filter(s => s && typeof s.id === "string" && games[s.game - 1] && Array.isArray(s.trials) && s.trials.every(t => t && typeof t === "object") && Number.isFinite(Date.parse(s.date))) : [];
};
export const activePlan = () => {
  const plan = read("plan", [1, 18, 24]);
  return Array.isArray(plan) ? [...new Set(plan.filter(id => Number.isInteger(id) && games[id - 1]))].slice(0, 6) : [1, 18, 24];
};
export const todaySessions = (sessions = history()) => {
  const today = dayKey();
  return sessions.filter(
    (x) => x.completed !== false && !x.assessment && !x.practice && x.trials.length && globalThis.NeuroforgeProgress.sessionDay(x) === today,
  );
};
export function gameType(id) {
  if ([1, 2, 3, 4, 7, 9, 10, 16, 17, 21, 24, 26].includes(id))
    return "Experimental paradigm";
  if ([11, 18, 25, 31].includes(id)) return "Research-inspired adaptation";
  return "Original cognitive exercise";
}
export const networkNotes = {
  1: "Conflict monitoring and goal maintenance recruit anterior cingulate and lateral prefrontal regions. Colour and word information also depend on visual and language systems.",
  2: "Visual cortex encodes the arrows. Frontal and parietal attention systems help prioritise the central location as competing motor responses develop.",
  3: "Frontal and parietal attention systems contribute to sustained monitoring. Alertness and time on task influence detection.",
  4: "Response inhibition engages a distributed network that includes right inferior frontal cortex, pre-supplementary motor cortex and basal ganglia.",
  5: "Dorsal frontal and parietal attention systems help orient selection. Visual cortex represents the target’s position in the field.",
  6: "Visual feature representations interact with frontoparietal selection systems as a search narrows to candidate items.",
  7: "Tracking multiple targets engages motion-sensitive visual areas and intraparietal regions involved in spatial selection.",
  8: "Frontoparietal control systems support reactivation of an interrupted goal. This exercise times the return to the instructed task.",
  9: "Sustained attention depends on interacting alerting and control networks. Fatigue, sleep and motivation can influence performance.",
  10: "Visual association cortex represents spatial scale. Attentional control systems select either the overall form or its local elements.",
  11: "Auditory cortex represents overlapping sounds. Frontoparietal control regions contribute to directing attention between sound sources.",
  12: "The cochlea and auditory pathways encode frequency information. Auditory cortex and working-memory systems contribute to comparing two successive tones.",
  13: "Brainstem circuits integrate information from both ears. Auditory cortical regions contribute to representing apparent source location.",
  14: "Auditory cortex, premotor regions, basal ganglia and cerebellar circuits contribute to timing and sequencing.",
  15: "Auditory cortex helps group sound components into streams. Attention can prioritise features of the selected stream.",
  16: "Sensory pathways detect the cue and motor pathways execute a response. The recorded interval also includes the display, device and browser.",
  18: "Visual cortex supports symbol recognition. Parietal and frontal systems contribute to searching the key and maintaining a symbol–number mapping.",
  21: "Visual and frontoparietal networks contribute to selecting targets and consolidating their identities into working memory.",
  22: "Parietal regions including the intraparietal sulcus contribute to numerical magnitude processing. Language and memory systems support learned arithmetic facts.",
  25: "Lateral prefrontal, parietal and corticostriatal circuits contribute to testing and updating rules from feedback.",
  26: "Orbitofrontal and striatal circuits contribute to updating associations when a previously reliable outcome changes.",
  27: "Auditory and visual pathways encode separate streams, while shared response-selection and control systems contribute to dual-task interference.",
  31: "Temporal semantic systems support word knowledge. Frontal language and control regions support switching retrieval strategies.",
  33: "Temporal and inferior frontal language regions work with memory and control networks as a reader integrates a passage.",
  35: "Bilingual language processing recruits distributed language representations and control systems involved in selecting between languages.",
  36: "Auditory cortex and temporal language regions process a speech stream. Working memory helps retain the relationships between its ideas.",
  39: "Retrieval engages distributed representations of word meaning. Hippocampal and cortical memory systems contribute to learning new associations.",
};
