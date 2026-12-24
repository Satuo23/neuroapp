import {tapes} from "../omega/catalog.js";
import {gameLaunch,connectPreviews} from "./game-frame.js";
import {multiplayer, connectMultiplayer, duelNames} from "./multiplayer-rooms.js";
import { homeExtras,eventRow,eventFor,mobileNav,trophyCount,trophyShelf } from "./frontier.js";
import { fleet,loadout } from "./fleet.js";
import { hangarView,connectHangar,shortLink,missionCard,photoFinish } from "./hangar.js";
import {victory,connectVictory} from "./victory.js";
import {campaignResult,courses} from "./campaign.js";
import {caseInfo,caseEnding} from "./cases.js";
import { universeLink,universeView,connectUniverse,expeditionReport } from "./universe.js";
import { access,canPlay,canRace,coachPanel,connectCoach,gameMark,headerTools } from "./membership.js";
import { availablePlan, isActiveGame } from "./entitlements.js";
import { comparisonPanel, connectTrends, trendGroups } from "./trends.js";
import { badges, career, styleFor } from "./career.js";
import { topics, variantFor, raceOptions } from "./races.js";
import { challenge, connectDock, connectReplay, raceReport, raceHistory } from "./race-view.js";
import { pilotLink, profileView, rewards } from "./pilot.js";
import { stageStyle, resultBanner, voyageReward, voyageShelf, voyages } from "./stages.js";
import { artFamily, firewallGuide } from "./game-art.js";
import {
  labs,
  games,
  activeGames, labGames, historyLabel, baselineIds, baselineStatus,
  refs,
  domainScience,
  networkNotes,
  settings,
  read,
  write,
  esc,
  history,
  activePlan as savedPlan,
  todaySessions,
  dayKey,
  gameType,
} from "./data.js";
import { icon } from "./icons.js";
import { metrics, renderChart } from "./metrics.js";
import { tone, unlock, stopAudio, score, accent } from "./sound.js";
const accounts = globalThis.NeuroforgeAccounts, progress = globalThis.NeuroforgeProgress;
const activePlan=()=>availablePlan(savedPlan(),access().full);
const root = document.querySelector("#app");
const navGroups = [
  [
    "Workspace",
    [
      ["home", "Cognitive Lab", "gamepad"],
      ["multiplayer","Multiplayer","players"],
      ["draw",duelNames.draw,"players"],
      ["heist","Mind Heist","cube"],
      ["sunfall","Sunfall","sun"],
      ["mine","MINE!","star"],
      ["skyspell","Skyspell","star"],
      ["rift","Rift Duel","bolt"],
      ["universe","Universe","atom"],
      ["other","The Other You","network"],
      ["hangar","Hangar","layers"],
      ["omega","The Omega Paradox","atom"],
      ["profile", "Player profile", "star"],
      ["programme", "Daily programme", "calendar"],
      ["analytics", "Performance", "analytics"],
    ],
  ],
  ["Training labs", labs.map((x) => ["lab/" + x.id, x.name, x.icon, x.color])],
  [
    "Resources",
    [
      ["assessment", "Assessment Centre", "assessment"],
      ["library", "Knowledge Library", "book"],
      ["history", "Training History", "history"],
      ["membership","Cereora Pro","star"],
    ],
  ],
];
let route = "",
  result = null,
  justFinished = null,
  assessment = read("assessment", null),
  query = "",
  filter = "all";
const href = (r) => "#/" + r;
const link = (r, label, cls = "secondary") =>
  '<a class="btn ' + cls + '" href="' + href(r) + '">' + label + "</a>";
const smallLabel = (name, ic = "") =>
  '<div class="eyebrow">' + (ic ? icon(ic, 13) : "") + name + "</div>";
const count = (n) => activeGames.filter((g) => g.lab === n).length;
const duration = (id) => games[id - 1].minutes;
const settingsSave = () => {
  write("settings", settings);
  document.body.classList.toggle("reduced-motion", settings.motion);
  document.body.classList.toggle("high-contrast", settings.contrast);
  document.body.classList.toggle("alt-colours", settings.colours);
};
settingsSave();
export function toast(msg) {
  const el = document.querySelector("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
}
const destinations = [
  ["home","Cognitive Lab"], ["multiplayer","Multiplayer"], ["universe","Universe"], ["programme","Programme"], ["analytics","Performance"]
];
const signature = '<img class="nf-mark" width="38" height="38" alt="" src="./assets/arcade/mark.svg"><img class="cereora-type" width="106" height="22" alt="Cereora" src="./assets/arcade/wordmark.svg">';
function shell(content, title, active = route) {
  const current = active==="home" && route==="multiplayer" ? "multiplayer" : active.startsWith("lab/") ? "home" : active;
  const primary = destinations.map(([path,name]) =>
    `<a href="#/${path}" ${current===path?'aria-current="page"':""}>${path==="multiplayer"?icon("players",17):""}${name}</a>`
  ).join("");
  const menu = (cls,label) => `<button class="${cls}" data-action="menu" aria-label="Explore Cereora" aria-haspopup="dialog">${label}</button>`;
  root.innerHTML = `<a class="skiplink" href="#main">Skip to content</a>
    <div class="mainwrap">
      <header class="nf-header" data-current="${esc(active)}">
        <a class="nf-wordmark" href="#/home" aria-label="Cereora home">${signature}</a>
        <nav aria-label="Main navigation" class="nf-primary">
          ${primary}${menu("nf-more","More "+icon("chev",14))}
        </nav>
        <div class="nf-tools">
          ${headerTools(active==="home")}
          ${menu("nf-menu",icon("menu",22))}
        </div>
      </header>
      <main id="main" tabindex="-1">${content}</main>
    </div>`+(["home","hangar","profile","universe","programme","analytics"].includes(active)?mobileNav(current):"");
  globalThis.NeuroforgeInstall?.sync();
  document.body.classList.toggle("workspace-home", active === "home");
  document.title = title + " · Cereora";
  document.body.classList.remove("menu-open");
}
function explore() {
  const current=root.querySelector(".nf-header").dataset.current;
  const sections = navGroups.map(([group,items]) => `<section><h3>${group}</h3>
    ${items.map(([path,label,glyph])=>`<a href="#/${path}" ${current===path?'aria-current="page"':""}>${icon(glyph,17)}${label}</a>`).join("")}
    ${group==="Resources"?`<a href="#/settings">${icon("settings",17)}Settings</a>`:""}
  </section>`).join("");
  const player=career(history());
  const el=modal("Explore Cereora",`<p>Train attention, speed and language with short games in the Cognitive Lab.</p>
    <nav class="nf-directory" aria-label="Explore">${sections}</nav>
    <div class="sky-shortcuts">${universeLink(player)}${pilotLink(player)}</div>`);
  el.classList.add("nf-explore");
  el.setAttribute("aria-label","Explore Cereora");
  el.addEventListener("click",event=>{
    if(event.target.closest("a"))el.close();
    if(event.target!==el)return;
    const box=el.getBoundingClientRect();
    if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom)el.close();
  });
}
function labCard(l, i) {
  return (
    '<a class="labcard" href="#/lab/' +
    l.id +
    '" style="--accent:' +
    l.color +
    '"><div class="lab-art"><span class="labcode">LAB / 0' +
    (i + 1) +
    '</span><img src="' + NFassets['lab'+i+'.webp'] + '" alt=""></div><div class="labinfo"><h3>' +
    l.name.replace(" ", "<br>") +
    "</h3><div><span>" +
    (i === 4 ? "Scored game and guided walks" : count(i) + " exercises") +
    "</span>" +
    icon("arrow", 16) +
    "</div></div></a>"
  );
}
function programmeRows(ids, done, baseline = false) {
  return ids
    .map((id, i) => {
      const g = games[id - 1],
        l = labs[g.lab];
      return (
        (baseline ? '<div class="planrow">' : '<a class="planrow" href="#/exercise/' + id + '">') +
        '<span class="tileicon" style="--accent:' +
        l.color +
        '">' +
        icon(l.icon, 19) +
        "</span><div><strong>" +
        g.name +
        "</strong><small>" +
        l.name +
        "<em>·</em>" +
        duration(id) +
        ' min ' + gameMark(id) + '</small></div><span class="rowend ' +
        (done.includes(id) ? "completed" : "") +
        '">' +
        (done.includes(id) ? icon("check",15) : baseline ? String(i+1) : icon("arrow",15)) +
        (baseline ? "</span></div>" : "</span></a>")
      );
    })
    .join("");
}
document.addEventListener("keydown",e=>{
  if(e.key!=="/" || e.altKey || e.metaKey || e.ctrlKey || e.isComposing ||
    e.target.closest("input,textarea,select,[contenteditable]") || document.querySelector("dialog[open]"))return;
  const input=root.querySelector(".arc-search input");
  if(!input)return;
  e.preventDefault();
  root.querySelector('[data-shelf="games"]').click();
  input.focus({preventScroll:true});
  input.closest(".arc-library").scrollIntoView({block:"start"});
});
function showMultiplayer() {
  const stage = root.querySelector(".mp-stage");
  if (!stage) return;
  stage.scrollIntoView({block:"start"});
  stage.querySelector("h2").focus({preventScroll:true});
}
const countEvent=event=>import("./pulse.js").then(m=>m.pulse(event)).catch(()=>{});
function dashboard() {
  const workspace = globalThis.NeuroforgeWorkspace;
  const context = { read, write, games, activeGames, labs, plan: activePlan(), all:history(), progress, icon, esc, art: NFassets };
  const player = career(context.all);
  context.canPlay=canPlay;
  context.gameMark=gameMark;
  context.finish = styleFor(settings.finish,player.level).id;
  context.mastery = player.gamesPlayed;
  homeExtras(context,player,fleet(player));
  context.first=route==="home"&&!context.all.length&&!context.resume;
  countEvent("visit");
  if(context.first)countEvent("first");
  context.rooms=duelNames;
  context.duels=multiplayer();
  shell(workspace.render(context), route==="multiplayer" ? "Multiplayer" : "Focus, word and multiplayer games", "home");
  workspace.connect(root, context);
  connectMultiplayer(root);
  if(route==="multiplayer") showMultiplayer();
  if(route==="home/games"){
    root.querySelector('[data-shelf="games"]').focus({preventScroll:true});
    root.querySelector(".arc-library").scrollIntoView();
  }
}
function profile(part) {
  const player=career(history());
  shell(profileView(player,part,accounts.user,trophyCount()),"Player profile","profile");
  if(!part||part==="overview")root.querySelector(".pilot-nav").insertAdjacentHTML("afterend",trophyShelf()+voyageShelf(player.runs));
  connectDock(root,player.runs);
  const filters=root.querySelectorAll("[data-mastery-filter]");
  for(const button of filters) button.onclick=()=>{
    for (const item of filters) item.setAttribute("aria-pressed",String(item===button));
    for (const game of root.querySelectorAll("[data-mastery-lab]")) {
      game.hidden=button.dataset.masteryFilter!=="-1" && game.dataset.masteryLab!==button.dataset.masteryFilter;
    }
  };
  function equip(key,id,name) {
    const ok=write("settings",{...settings,[key]:id});
    if(!ok && !accounts.user){toast("Could not save. Check browser storage.");return;}
    settings[key]=id;
    profile(part);
    root.querySelector(`button[data-${key}="${id}"]`).focus({preventScroll:true});
    toast(name+" equipped"+(ok?".":" for this visit."));
  }
  for(const button of root.querySelectorAll("[data-insignia]")) button.onclick=()=>{
    const chosen=badges.find(b=>b.key===button.dataset.insignia);
    if(chosen && player.earned.has(chosen.key) && button.getAttribute("aria-pressed")!=="true")
      equip("insignia",chosen.key,chosen.name);
  };
  for(const button of root.querySelectorAll("button[data-finish]")) button.onclick=()=>{
    const chosen=styleFor(button.dataset.finish,player.level);
    if(chosen.id!==button.dataset.finish || settings.finish===chosen.id)return;
    equip("finish",chosen.id,chosen.name);
  };
}
function lead(k, title, desc) {
  return (
    '<div class="pagelead">' +
    smallLabel(k) +
    "<h1>" +
    title +
    "</h1><p>" +
    desc +
    "</p></div>"
  );
}
function exerciseLink(g, all) {
  const l = labs[g.lab];
  return (
    '<a class="exerciseitem panel" href="#/exercise/' +
    g.id + (filter==="audio" && g.lab===0 && !g.audio ? "/audio" : "") +
    '" style="--accent:' +
    l.color + ";" + stageStyle(g.id) +
    '" data-art="' + artFamily(g) + '" data-cover="' + g.id + '">' + gameMark(g.id) + '<div class="exercise-cover"><img loading="lazy" decoding="async" alt="" src="./assets/sleeves/' + g.id + '.webp">' +
    '<span class="cover-duration">' + icon("clock", 12) +
    g.minutes + ' min</span></div><div class="exercise-copy"><h3>' +
    g.name +
    "</h3><p>" +
    (g.edition || g.ability) +
    '</p><div class="ex-foot">' +
    gameType(g.id) +
    icon("arrow", 15) +
    "</div></div>" + progress.card(g,all) + "</a>"
  );
}
function labPage(id) {
  const i = labs.findIndex((l) => l.id === id);
  if (i < 0) return missing();
  const l = labs[i],
    gs = labGames(i,filter),
    all = history();
  shell(
    '<div class="lab-banner illustrated-lab" data-art="' + (filter === "audio" && i === 0 ? "sonic" : artFamily(gs[0])) + '" data-lab="' + i + '" style="--lab-art:url(./ultra/lab-' + i + '.svg);--accent:' +
      l.color +
      '"><div>' +
      smallLabel("TRAINING LABORATORY / 0" + (i + 1), l.icon) +
      "<h1>" +
      l.name +
      "</h1><p>" +
      l.desc +
      '</p></div></div><div class="section-title"><h2>' +
      (i === 4 ? "Scored game and guided walks" : "Exercise library") +
      '</h2><span class="section-meta">' +
      gs.length +
      " " +
      (gs.length === 1 ? "EXERCISE" : "EXERCISES") +
      "</span></div>" +
      (i === 0
        ? '<div class="tabs"><button class="tab ' +
          (filter === "all" ? "selected" : "") +
          '" data-filter="all">All exercises</button><button class="tab ' +
          (filter === "visual" ? "selected" : "") +
          '" data-filter="visual">Visual attention</button><button class="tab ' +
          (filter === "audio" ? "selected" : "") +
          '" data-filter="audio">Auditory attention</button></div>'
        : "") +
      '<div class="exercisegrid">' +
      gs.map(g => exerciseLink(g, all))
        .join("") +
      "</div>",
    l.name,
    "lab/" + l.id,
  );
}
function metricDescription(id) {
  if (id === 31) return "Your record is the number of different accepted words in 60 seconds. Accuracy is the share of submissions accepted. Skipping keeps points and starts a fresh set.";
  if (id === 28) return "Accuracy for sightlines, orientation and remembered landings, plus time to choose a gate. Timing starts when the gates open for answers. Replaying a sequence adds to your decision time.";
  if (id === 40) return "The Return records which koi you choose and the time from when the fish stop to your choice. Guided walks have no accuracy score.";
  if (id === 11) return "Aurora Sound scores your counts for each listening cue. Guided sessions score only the tone probes.";
  if (id === 26) return "Correct routes after a rule change and while a rule stays in place.";
  if (id === 39) return "Accuracy for matching, using and spelling each word. More difficult words return sooner.";
  if ([35, 37].includes(id))
    return "Completion time, recorded probes and your own reflection or recall rating, where applicable.";
  if ([3, 4, 6, 9].includes(id))
    return "Hits, false alarms, misses, correct-response time and change across trials.";
  if ([1, 2, 10, 24].includes(id))
    return "Accuracy, correct-response time and condition-specific interference or switching costs.";
  if ([23, 33, 36].includes(id))
    return "Comprehension accuracy by question and independent reading or listening time.";
  return "Task accuracy, response time and trial-by-trial changes in performance.";
}
let engine;
function loadEngine() {
  return import("./engine.js").then(module => (engine = module));
}
function loadField(id){
  if(id===3)return loadGameStyle("night-watch.css");
  if(id===29)return loadGameStyle("lexical-reactor.css");
  if(voyages[id])return loadGameStyle("odyssey.css");
}
const gameStyles = new Map();
function loadGameStyle(file) {
  if (!gameStyles.has(file)) gameStyles.set(file, new Promise((resolve, reject) => {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = "./assets/" + file;
    sheet.onload = resolve;
    sheet.onerror = () => {
      sheet.remove();
      gameStyles.delete(file);
      reject(new Error("Game stylesheet unavailable"));
    };
    document.head.append(sheet);
  }));
  return gameStyles.get(file);
}
let studio, parallax, observer;
const missionFiles={11:"listen",26:"reversal",30:"semantic",34:"architect",39:"vocab"};
async function loadMission(id){
  const file=missionFiles[id];
  const [scene,mod]=await Promise.all([
    import("../missions/scene.js"), import("../missions/"+file+".js"),
    loadGameStyle("missions/scene.css"),loadGameStyle("missions/"+file+".css")
  ]);
  return scene.makeScene(id,mod);
}
async function loadExpedition(id){
  const [view]=await Promise.all([import("../expeditions/view.js"), loadGameStyle("expeditions/view.css"),
    courses[id].attention ? loadGameStyle("expeditions/attention.css") : null]);
  return view;
}
async function loadFlightView() {
  const [flight] = await Promise.all([import("../raceway/flight.js"), loadGameStyle("raceway/flight.css")]);
  return flight;
}
async function loadFlankerView() {
  const [view] = await Promise.all([import("./flanker-view.js"), loadGameStyle("flanker/echo.css"),loadGameStyle("expeditions/attention.css")]);
  return view;
}
function trainingOptions(id) {
  const opt = {
    mode: root.querySelector("#mode").value,
    colourCues: settings.colours,
    topic: root.querySelector("#topic")?.value,
    numberLevel: Number(root.querySelector("#number-level")?.value || 1),
    deadline: Number(root.querySelector("#deadline")?.value || 0),
  };
  return { ...opt, variant: variantFor(id,opt) };
}
const inBaseline=id=>!!assessment && route==="exercise/"+id+"/assessment" && baselineStatus(assessment,history()).next===id;
async function intro(id) {
  const g = games[id - 1];
  if (!g) return missing();
  if (!isActiveGame(id)) {
    return shell(lead("COGNITIVE LAB", "Game retired", "Your past sessions are still in Training History.") +
      link("home", "Browse games") + link("history", "Training history", "secondary"), "Game retired", "exercise");
  }
  if (!canPlay(id)) return membership();
  if (!engine) void loadEngine().catch(() => {});
  if(id===3||id===29)void loadField(id).catch(()=>{});
  const baseline=inBaseline(id);
  const l = labs[g.lab],
    d = domainScience[g.lab],
    ref = refs[g.ref];
  const limits =
    {
      5: "Browsers cannot verify eye fixation. This exercise cannot measure a clinical visual field.",
      9: "Fatigue can change response times. Pause for a break or end a session whenever continuing would be uncomfortable.",
      8: "Only introduced interruptions are observed. Naturally occurring distraction is private.",
      11: "These scores reflect sound identification in this exercise. Device audio and background noise can affect the result.",
      13: "Headphones, playback hardware and individual hearing affect perceived position.",
      16: "Display refresh, input devices and audio latency affect timing.",
      22: "Prior mathematical knowledge contributes to performance.",
      28: "These puzzles use simplified rules for vision and memory. Your score describes your play here and cannot measure empathy or social ability.",
      31: "Checks use English word lists. Some valid names, local terms and unusual spellings may be missing. Typing speed also affects your score.",
      35: "Reference translations are examples. Several formulations can preserve the same meaning.",
      41: "These generated puzzles have no age norms or validated IQ conversion. Results describe accuracy and time on these puzzles.",
      42: "This exercise has original rules and scoring. Its results cannot be interpreted as a WAIS score or IQ estimate.",
      40: "The score describes your selections in this game. It cannot tell whether your mind wandered or how mindful you are.",
    }[id] ||
    "Practice effects are specific to the task. Everyday transfer is uncertain, and results are descriptive.";
  if (id === 31) {
    const requestedRoute = route;
    try {
      [studio] = await Promise.all([import("../fluency/studio.js"), loadGameStyle("fluency/studio.css")]);
    } catch {
      if (route !== requestedRoute) return;
      return shell(lead("VERBAL FLUENCY", "Word lists unavailable", "Reconnect and reload to play.") + link("home","Browse games"), g.name, "exercise");
    }
    if (route !== requestedRoute) return;
  }
  if (id === 28) {
    const requestedRoute = route;
    try {
      [parallax] = await Promise.all([import("../parallax/view.js"), loadGameStyle("parallax/arena.css")]);
    } catch {
      if (route !== requestedRoute) return;
      return shell(lead("PERSPECTIVE ENGINE","Parallax unavailable","Reconnect and reopen the game to load the observatory.") + link("home","Browse games"),g.name,"exercise");
    }
    if (route !== requestedRoute) return;
  }
  if (id === 40) {
    const requestedRoute=route;
    try {
      [observer]=await Promise.all([import("../observer/view.js"),loadGameStyle("observer/pond.css")]);
    } catch {
      if(route!==requestedRoute)return;
      return shell(lead("STEADY OBSERVER","The pond could not load","Reconnect and try opening the game again.")+link("home","Browse games"),g.name,"exercise");
    }
    if(route!==requestedRoute)return;
  }
  let mission;
  if (missionFiles[id]) {
    const requestedRoute=route;
    try {mission=await loadMission(id)}
    catch {
      if (route!==requestedRoute) return;
      return shell(lead("CEREORA",g.name,"Reconnect and open the game again.")+link("home","Browse games"),g.name,"exercise");
    }
    if (route!==requestedRoute) return;
  }
  let expedition;
  if (courses[id]) {
    const requestedRoute = route;
    try { expedition = await loadExpedition(id); } catch { /* Retain the standard briefing offline. */ }
    if (route !== requestedRoute) return;
  }
  let flight;
  if (id === 16) {
    const requestedRoute = route;
    try { flight = await loadFlightView(); } catch { /* Default briefing also works offline. */ }
    if (route !== requestedRoute) return;
  }
  const auditory=route==="exercise/"+id+"/audio" && g.modes.find(mode=>mode.startsWith("Auditory"));
  const opts =
    '<label class="field"' + (g.modes.length === 1 ? " hidden" : "") + '>Training mode<select id="mode">' +
    g.modes.map((x) => (x===auditory?"<option selected>":"<option>") + x + "</option>").join("") +
    "</select></label>";
  const options=opts +
      (id === 33
        ? '<label class="field">Reading topic<select id="topic">' +
          topics.map((x) => "<option>" + x + "</option>").join("") +
          "</select></label>"
        : "") +
      (id === 22
        ? '<label class="field">Number difficulty<select id="number-level"><option value="1">Foundation</option><option value="3">Intermediate</option><option value="6">Advanced</option></select></label><label class="field">Response deadline<select id="deadline"><option value="0">Self-paced</option><option value="8">8 seconds</option><option value="4">4 seconds</option></select></label>'
        : "");
  const config=id===40 ? observer.briefing() : id===28 ? parallax.briefing() : expedition ? expedition.briefing(id) : flight ? flight.briefing() : id===31 ? studio.briefing() :
    id===4 ? {extra:'<div id="firewall-guide">'+firewallGuide(auditory||g.modes[0])+'</div>'} : {};
  shell(
    gameLaunch(g,l,options,config) +
    '<div class="game-details"><details class="panel article game-science"><summary>About this game</summary><h2>The science</h2><p>' +
      g.science +
      "</p><h3>Brain networks</h3><p>" +
      (networkNotes[id] || d[0]) +
      "</p><h3>Everyday relevance</h3><p>" +
      d[1] +
      "</p><h3>What we measure</h3><p>" +
      metricDescription(id) +
      "</p><h3>Evidence limits</h3><p>" +
      limits +
      '</p><a class="reference" href="' +
      ref[1] +
      '" target="_blank" rel="noreferrer">' +
      ref[0] +
      icon("up", 13) +
      '</a></details></div>',
    g.name,
    "lab/" + l.id,
  );
  if (baseline) {
    root.querySelector("#mode").disabled=true;
    root.querySelector(".entry-play").insertAdjacentHTML("beforebegin",'<p class="note">Baseline assessment · Fixed mode and starting level</p>');
  }
  const edition=encounters[id];
  if(edition&&!baseline)root.querySelector(".entry-play").insertAdjacentHTML("afterend",link(edition.path,"Play "+edition.name+" "+icon("arrow",16)));
  if(!baseline && !g.audio && !auditory)score(g.lab);
  const hangar = [4,16].includes(id) && !baseline ? fleet(career(history())) : null;
  connectPreviews(root);
  if (id === 28) parallax.preview(root);
  if (id === 40) observer.preview(root);
  mission?.preview(root);
  if (expedition) expedition.connectBriefing(root,id);
  if (flight) flight.connectBriefing(root, hangar ? loadout(hangar,settings).ship : 0);
  if (hangar) root.querySelector(".game-details").insertAdjacentHTML("beforebegin",shortLink(id,hangar));
  if(!baseline && eventFor(id))
    root.querySelector(".game-details").insertAdjacentHTML("beforebegin",eventRow(eventFor(id),false));
  if(id===32){
    const mode=root.querySelector("#mode");
    const brief=document.createElement("div");
    brief.className="nf-case-brief";mode.closest("label").after(brief);
    const showCase=()=>{brief.textContent=caseInfo(mode.value)?.intro||"The Night Edition · Read ten newsroom dispatches and find the evidence.";};
    mode.addEventListener("change",showCase);showCase();
  }
  const previous = history().filter(s => s.game === id).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  if (id === 31) studio.bindMode(root, previous.find(s => s.variant === "On Air")?.mode);
  if (previous.length && !baseline) {
    const record = document.createElement("div");
    record.className = "entry-record";
    record.setAttribute("role","status");
    root.querySelector(".entry-play").after(record);
    const rematch = document.createElement("div");
    root.querySelector(".game-details").prepend(rematch);
    const showRecord = () => {
      const selection={game:id, ...trainingOptions(id)};
      const score = progress.personalRecord(selection,previous);
      const last = previous.find(s=>s.mode===selection.mode && (s.variant||"")===selection.variant && raceOptions(s,settings.colours));
      rematch.hidden=!last;
      rematch.innerHTML=last ? challenge(last) : "";
      record.textContent = score ? "Best with these settings · " + score : "";
      record.hidden = !score;
    };
    root.querySelectorAll("#mode,#number-level,#deadline,#topic").forEach(el => el.addEventListener("change",showRecord));
    showRecord();
  }
  if(id === 4 && !expedition){
    const mode = root.querySelector("#mode");
    mode.addEventListener("change", () => {
      root.querySelector("#firewall-guide").innerHTML = firewallGuide(mode.value);
    });
  }
}

function programme() {
  const plan = activePlan();
  const all = history(), today = todaySessions(all);
  const done = plan.filter((id) => today.some((s) => s.game === id));
  shell(
    lead(
      "TRAINING PLAN",
      "Daily programme",
      "Build a sequence of short sessions across the abilities you want to practise.",
    ) +
      progress.programme(all,plan,games,icon) +
      '<div class="split"><section class="panel article"><div class="panel-heading"><h2>Today’s sequence</h2><span class="mono">' +
      done.length +
      " / " +
      plan.length +
      ' COMPLETE</span></div><div class="progressline"><i style="width:' +
      (100 * done.length) / Math.max(1,plan.length) +
      '%"></i></div>' +
      programmeRows(plan, done) +
      '<div class="row-actions">' +
      link(
        done.length===plan.length?"analytics":"exercise/"+plan.find(id=>!done.includes(id)),
        done.length===plan.length?icon("analytics",15)+"View performance":icon("play",15)+(done.length?"Continue training":"Start training"),
        "primary",
      ) +
      '<button class="btn secondary" data-action="edit-plan">' +
      icon("sliders", 15) +
      'Edit sequence</button></div></section><section class="panel article"><div class="eyebrow mint">' +
      icon("clock", 14) +
      "SESSION PLAN</div><h2>" +
      plan.reduce((n, id) => n + duration(id), 0) +
      " minutes</h2><p>Estimated training time for " +
      plan.length +
      ' exercises. Choose Play for scored training or open a tutorial for guided practice.</p><h3>Domains in this sequence</h3><div class="tagstack">' +
      [...new Set(plan.map((id) => games[id - 1].lab))]
        .map(
          (i) =>
            '<span class="tag" style="--accent:' +
            labs[i].color +
            '">' +
            icon(labs[i].icon, 13) +
            labs[i].name +
            "</span>",
        )
        .join("") +
      "</div></section></div>" + coachPanel(),
    "Daily Programme",
  );
  progress.celebrate(root);
  if(access().full)connectCoach(root,career(all),programme,toast);
}
function modal(title, body) {
  document.querySelector("dialog")?.remove();
  const el = document.createElement("dialog");
  el.innerHTML =
    '<div class="panel-heading"><h2>' +
    title +
    '</h2><button class="iconbutton" data-action="close-modal" aria-label="Close dialog">' +
    icon("close") +
    "</button></div>" +
    body;
  document.body.append(el);
  el.showModal();
  el.addEventListener("close", () => el.remove(), { once: true });
  return el;
}
function editPlan() {
  modal(
    "Edit daily sequence",
    '<p>Select up to six exercises. Choose the games you want to train today.</p><div class="checklist">' +
      games.filter(g=>canPlay(g.id))
        .map(
          (g) =>
            '<label><input type="checkbox" value="' +
            g.id +
            '" ' +
            (activePlan().includes(g.id) ? "checked" : "") +
            ">" +
            g.name +
            "</label>",
        )
        .join("") +
      '</div><button class="btn primary wide" data-action="save-plan">Save sequence</button>',
  );
}
function stats(sessions) {
  const seconds=Math.round(sessions.reduce((sum,s)=>sum+(Number(s.seconds)||0),0));
  const all = sessions.flatMap((s) => s.trials),
    m = metrics(all);
  return (
    '<div class="statsgrid">' +
    [
      ["flask", sessions.length, "Sessions recorded"],
      [
        "target",
        m.accuracy === null ? "—" : m.accuracy + "%",
        "Response accuracy",
      ],
      [
        "activity",
        m.median === null ? "—" : m.median + " ms",
        "Median correct response",
      ],
      [
        "clock",
        seconds>0 && seconds<60 ? seconds+" s" : Math.round(seconds/60)+" min",
        "Training time",
      ],
    ]
      .map(
        ([ic, n, t]) =>
          '<div class="stat panel">' +
          (ic === "target" && m.accuracy !== null
            ? '<svg class="accuracy-ring" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="none" stroke="#2b3c3b" stroke-width="2.5"/><circle cx="16" cy="16" r="12" fill="none" stroke="#79dec0" stroke-width="2.5" pathLength="100" stroke-dasharray="' +
              m.accuracy +
              ' 100" transform="rotate(-90 16 16)"/></svg>'
            : icon(ic, 17)) +
          "<strong>" +
          n +
          "</strong><span>" +
          t +
          "</span></div>",
      )
      .join("") +
    "</div>"
  );
}
function empty(title, desc) {
  return (
    '<div class="empty"><span class="emptyicon">' +
    icon("activity", 26) +
    "</span><h3>" +
    title +
    "</h3><p>" +
    desc +
    "</p>" +
    link("programme", "Open daily programme " + icon("arrow", 14), "outline") +
    "</div>"
  );
}
function analytics() {
  const all = history();
  const ss = all.filter(
    (s) => filter === "all" || s.game === Number(filter),
  );
  const player=career(ss);
  const groups=trendGroups(player.runs);
  shell(
    lead(
      "PERFORMANCE DATA",
      "Performance Analytics",
      "Explore your recorded training performance and compare like-for-like sessions.",
    ) +
      '<label class="inlinefield">Exercise<select id="analytics-filter"><option value="all">All exercises</option>' +
      [...new Set(all.map((s) => s.game))]
        .map(
          (id) =>
            '<option value="' +
            id +
            '" ' +
            (filter == id ? "selected" : "") +
            ">" +
            games[id - 1].name +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      stats(ss) + (access().full ? comparisonPanel(groups) : '<a class="pilot-more" href="#/membership">Unlock advanced training comparisons with Pro →</a>') + raceHistory(player.races) +
      '<a href="#/profile/races" class="pilot-more">Beat your ghost ' + icon("arrow",16) + '</a>' +
      progress.abilities(ss,games,labs) +
      '<section class="panel article"><div class="panel-heading"><h2>Response time over trials</h2><span class="section-meta">MILLISECONDS</span></div>' +
      (ss.length
        ? renderChart(
            ss
              .slice()
              .reverse()
              .flatMap((s) => s.trials),
          ) +
          '<p class="note">Correct, timed responses in chronological order. Device latency and task difficulty affect comparisons.</p>'
        : empty(
            "Your first session starts the chart",
            "Complete a scored exercise to see your response times here.",
          )) +
      '</section><section class="panel article"><h2>Domain activity</h2>' +
      labs
        .map((l, i) => {
          const n = ss.filter((s) => games[s.game - 1].lab === i).length;
          return (
            '<div class="domainrow"><span style="color:' +
            l.color +
            '">' +
            icon(l.icon, 16) +
            "</span><b>" +
            l.name +
            '</b><div class="progressline"><i style="background:' +
            l.color +
            ";width:" +
            (n / Math.max(1, ss.length)) * 100 +
            '%"></i></div><span>' +
            n +
            " sessions</span></div>"
          );
        })
        .join("") +
      "</section>",
    "Performance Analytics",
  );
  connectTrends(root,groups);
}
function historyPage() {
  const ss = history();
  shell(
    lead(
      "SESSION RECORD",
      "Training History",
      "Review completed and partially saved sessions, including the mode you played.",
    ) +
      '<section class="panel article"><div class="panel-heading"><h2>Saved sessions</h2><button class="btn secondary compact" data-action="export" ' +
      (!ss.length ? "disabled" : "") +
      ">" +
      icon("download", 13) +
      "Export CSV</button></div>" +
      (ss.length
        ? ss
            .map(
              (s) =>
                '<button class="historyrow" data-result="' +
                esc(s.id) +
                '"><span class="tileicon" style="--accent:' +
                labs[games[s.game - 1].lab].color +
                '">' +
                icon(labs[games[s.game - 1].lab].icon) +
                "</span><span><strong>" +
                esc(historyLabel(s)) +
                "</strong><small>" +
                new Date(s.date).toLocaleString() +
                "</small></span><b>" +
                s.trials.length +
                (s.trials.length===1?" trial":" trials") + "</b>" +
                icon("chev", 15) +
                "</button>",
            )
            .join("")
        : empty(
            "No sessions recorded yet",
            "Your scored sessions appear here after training.",
          )) +
      "</section>",
    "Training History",
  );
}
function assessmentPage() {
  const baseline=baselineStatus(assessment,history());
  shell(
    lead(
      "PERSONAL BASELINE",
      "Cognitive Assessment Centre",
      "Establish a descriptive baseline across reaction time, selective attention and rule switching.",
    ) +
      '<div class="split"><section class="panel article"><h2>Baseline sequence</h2><p>Three standardised runs use fixed starting difficulty. Compare your own results under similar conditions.</p>' +
      programmeRows(baselineIds, baseline.done.map(s => s.game), true) +
      '<button class="btn primary" data-action="assessment">' +
      icon("play", 14) +
      (assessment && baseline.next ? "Resume assessment" : "Begin assessment") +
      '</button></section><section class="panel article"><h2>Interpreting your baseline</h2><p>Your report lists accuracy and median correct-response time for each task. Keep your device, input method and listening conditions consistent between runs.</p><p>These browser measurements have no clinical norms. They do not provide a diagnosis or an intelligence score.</p></section></div>',
    "Assessment Centre",
  );
}
function library() {
  shell(
    lead(
      "RESEARCH & FOUNDATIONS",
      "Knowledge Library",
      "Explore the experimental paradigms, mechanisms and evidence behind your training.",
    ) +
      '<label class="searchbox">' +
      icon("search") +
      '<input id="library-search" type="search" placeholder="Search abilities, exercises or research…" value="' +
      esc(query) +
      '"></label><div id="library-items" class="librarylist"></div>',
    "Knowledge Library",
  );
  libraryList();
}
function libraryList() {
  const list = activeGames.filter((g) =>
    [g.name, g.edition, g.science, g.ability, refs[g.ref][0], labs[g.lab].name, ...g.modes]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  document.querySelector("#library-items").innerHTML =
    list
      .map(
        (g) =>
          '<details class="panel"><summary><span class="tileicon" style="--accent:' +
          labs[g.lab].color +
          '">' +
          icon(labs[g.lab].icon) +
          "</span><span><b>" +
          g.ability +
          "</b><small>" +
          g.name + (g.edition ? " · "+g.edition : "") +
          "</small></span>" +
          icon("chev", 15) +
          '</summary><div class="detailsbody"><p>' +
          g.science +
          "</p><p>" +
          (networkNotes[g.id] || domainScience[g.lab][0]) +
          '</p><a class="reference" href="' +
          refs[g.ref][1] +
          '" target="_blank" rel="noreferrer">' +
          refs[g.ref][0] +
          " ↗</a>" +
          link(
            "exercise/" + g.id,
            "Explore exercise " + icon("arrow", 13),
            "outline compact",
          ) +
          "</div></details>",
      )
      .join("") || '<p class="muted">No articles match your search.</p>';
}
function settingsPage() {
  const toggle = (key, t, d) =>
    '<label class="setrow"><span><b>' +
    t +
    "</b><small>" +
    d +
    '</small></span><input role="switch" type="checkbox" data-setting="' +
    key +
    '" ' +
    (settings[key] ? "checked" : "") +
    "></label>";
  shell(
    lead(
      "PERSONAL PREFERENCES",
      "Settings",
      "Control your workspace, display and listening preferences.",
    ) +
      '<div class="split"><div class="panel article"><h2>Workspace & accessibility</h2><label class="field">Display name<input id="display-name" maxlength="32" value="' +
      esc(settings.name) +
      '"></label>' +
      toggle(
        "motion",
        "Reduced motion",
        "Limit ambient and decorative animation.",
      ) +
      toggle(
        "contrast",
        "High contrast",
        "Increase text contrast and panel outlines.",
      ) +
      toggle(
        "colours",
        "Colour-friendly cues",
        "Add letter cues to colour-based exercises.",
      ) +
      '<p class="note">'+(accounts.user ? "Your account saves your training sessions and preferences." : "Guest sessions and preferences are saved in this browser.")+'</p></div><div class="panel article"><h2>Audio & speech</h2><label class="field">Master volume <output id="vol-out">' +
      settings.volume +
      '%</output><input type="range" min="0" max="100" value="' +
      settings.volume +
      '" data-setting="volume"></label>' +
      ["music","effects","voice"].map(k=>`<label class="field">${k[0].toUpperCase()+k.slice(1)} <output id="${k}-out">${settings[k]}%</output><input type="range" min="0" max="100" value="${settings[k]}" data-setting="${k}"></label>`).join("") +
      toggle("haptics","Haptic feedback","Short pulses after responses on supported devices.") +
      '<p class="note">Music plays in worlds and briefings. Listening trials keep only their required cues. Master volume controls all sound.</p>'+
      '<div class="row-actions"><button data-action="music" class="btn secondary">Preview music</button><button data-action="effects" class="btn secondary">Test reward</button></div>'+
      toggle(
        "stereo",
        "Stereo spatialisation",
        "Pan sounds between the left and right channels.",
      ) +
      '<div class="row-actions"><button class="btn secondary compact" data-test="-1">' +
      icon("volume", 14) +
      'Test left</button><button class="btn secondary compact" data-test="1">' +
      icon("volume", 14) +
      "Test right</button></div>" +
      toggle(
        "spoken",
        "Spoken guidance",
        "Read listening cues when a session is active.",
      ) +
      toggle(
        "transcript",
        "Show listening transcript",
        "Display the current spoken passage.",
      ) +
      '<label class="field">Speaking speed<select data-setting="voiceRate">' +
      [0.75, 1, 1.25, 1.5]
        .map(
          (v) =>
            '<option value="' +
            v +
            '" ' +
            (settings.voiceRate == v ? "selected" : "") +
            ">" +
            v +
            "×</option>",
        )
        .join("") +
      '</select></label><label class="field">Preferred accent<select data-setting="accent">' +
      [
        ["en-US", "English (US)"],
        ["en-GB", "English (UK)"],
        ["en-AU", "English (Australia)"],
      ]
        .map(
          ([v, t]) =>
            '<option value="' +
            v +
            '" ' +
            (settings.accent === v ? "selected" : "") +
            ">" +
            t +
            "</option>",
        )
        .join("") +
      '</select></label><a href="' + NFassets['audio-credits.txt'] + '" target="_blank" rel="noreferrer" class="reference">Environmental audio credits ' +
      icon("up", 13) +
      "</a></div></div>" +
      (globalThis.NeuroforgeInstall.offlineSupported
        ? '<section class="panel article"><h2>Offline games</h2><p>Save all ' + activeGames.length + ' games, artwork, and listening clips on this device.</p><button type="button" class="btn secondary compact" data-save-library>Save games offline</button><p role="status" class="note" data-offline-status></p></section>'
        : ""),
    "Settings",
  );
  globalThis.NeuroforgeInstall.connectOffline();
}
function missing() {
  shell(
    lead(
      "WORKSPACE",
      "Page unavailable",
      "This workspace route could not be found.",
    ) + link("home", "Return to Cognitive Lab"),
    "Page unavailable",
  );
}
async function membership(part) {
  const ctrl=new AbortController();
  stopEvent=()=>ctrl.abort();
  shell('<p role="status">Loading Cereora Pro…</p>',"Membership","membership");
  try{
    const [plans]=await Promise.all([import("./plans.js"),loadGameStyle("other/plans.css")]);
    if(ctrl.signal.aborted)return;
    shell(plans.plansView(part),"Membership","membership");
    plans.connectPayment(root,ctrl.signal);
    if(route.split("/")[0]==="membership"&&!part)countEvent("pro");
  }catch{
    if(!ctrl.signal.aborted)shell('<p>Reconnect to see membership options.</p>'+link("home","Return home"),"Membership","membership");
  }
}
let stopEvent, eventCSS;
const duelStyles=new Map();
const omega=()=>import("../omega/game.js");
const encounters={
  0:{name:"The Omega Paradox",classic:"Hangar",load:omega},
  20:{path:"mimic",name:"The Mimic",classic:"Classic Scanner",load:()=>import("../mimic/game.js")},
  25:{path:"alien",name:"Alien Intelligence",classic:"Classic Rule Architect",load:()=>import("../alien/game.js")}
};
for(const [id,key,name] of tapes)if(key!=="alien")
  encounters[id]={path:"omega/"+id,name,classic:"Classic "+games[id-1].name,load:omega};
encounters.other={name:"The Other You",classic:"Omega",load:()=>import("../other/game.js")};
async function openEncounter(id){
  if(id>0&&id!==20&&!canPlay(id))return membership();
  const edition=encounters[id];
  const ctrl=new AbortController(),{signal}=ctrl;
  stopEvent=()=>ctrl.abort();
  document.body.classList.remove("workspace-home");
  root.innerHTML='<p role="status">Opening '+edition.name+'…</p>';
  try{
    const m=await edition.load();
    if(!signal.aborted)await m.enter(root,signal,route,loadGameStyle,id);
  }catch(err){
    if(signal.aborted)return;
    console.error(err);
    shell('<p role="status">'+edition.name+' could not load. Reconnect and try again.</p>'+link(id>0?"exercise/"+id+"/classic":id==="other"?"omega":"hangar",edition.classic),edition.name);
  }
}
async function duel(page,part){
  const title=duelNames[page];
  const controller=new AbortController();
  stopEvent=()=>controller.abort();
  document.body.classList.remove("workspace-home");
  document.title=title+" · Cereora";
  root.innerHTML='<p role="status">Opening '+title+'…</p>';
  try{
    if(!duelStyles.has(page))duelStyles.set(page,new Promise((resolve,reject)=>{
      const link=document.createElement("link");
      link.rel="stylesheet";
      link.href="./assets/"+page+"/arena.css";
      link.onload=resolve;
      link.onerror=()=>{link.remove();duelStyles.delete(page);reject(Error("Styles unavailable"));};
      document.head.append(link);
    }));
    const [game]=await Promise.all([import("../"+page+"/duel.js"),duelStyles.get(page)]);
    if(!controller.signal.aborted)game.enter(root,part,controller.signal);
  }catch(err){
    console.error(err);
    if(!controller.signal.aborted)shell('<p>Could not load '+title+'. Check your connection.</p>'+link("home","Back to arcade"),title);
  }
}
function loadEventStyles(){
  return eventCSS??=new Promise((resolve,reject)=>{
    const link=document.createElement("link");
    link.rel="stylesheet";
    link.href="./assets/specials.css";
    link.onload=resolve;
    link.onerror=()=>{link.remove();eventCSS=null;reject(Error("Event styles unavailable"));};
    document.head.append(link);
  });
}
function starMap(part,offline=false){
  const player=career(history()),search=part==="signal";
  const ctrl=new AbortController();
  stopEvent=()=>ctrl.abort();
  const style=loadGameStyle("planet/map.css");
  shell(universeView(player,part),"Universe","universe");
  const map=root.querySelector(".sky-wrap");
  connectUniverse(root,player,toast);
  if(!search)score(Number(map.querySelector('[data-orbit][aria-pressed="true"]')?.dataset.orbit)||0);
  if(!search){
    map.querySelector("header").insertAdjacentHTML("afterend",shortLink(0,fleet(player)));
    map.insertAdjacentHTML("beforeend",eventRow());
  }else map.querySelector(".sky-frame").inert=true;
  map.querySelector(".sky-library").outerHTML='<a class="sky-library" href="#/universe">'+icon("orbit",17)+' My planet</a>';
  if(offline)toast("Reconnect to load the planet. The star map is available.");
  // Keep the six standard missions usable with just the offline shell.
  Promise.all([import("../planet/chart.js"),style]).then(([mod])=>{
    if(!ctrl.signal.aborted)mod.connectChart(map,search,toast);
  }).catch(()=>{
    if(ctrl.signal.aborted)return;
    map.querySelector(".sky-frame").inert=false;
    if(search)toast("Reconnect to resume the search. Your checkpoint is saved.");
  });
}
async function openUniverse(part){
  if(part&&!["arrival","search","visit"].includes(part))return starMap(part);
  const controller=new AbortController(), signal=controller.signal;
  stopEvent=()=>controller.abort();
  const arrival=part==="arrival"?route.split("/")[2]:null;
  shell('<p role="status">Approaching your planet…</p>',"Universe","universe");
  try{
    const [mod]=await Promise.all([import("../planet/view.js"),loadGameStyle("planet/view.css")]);
    if(signal.aborted)return;
    const player=career(history()), f=fleet(player);
    mod.openPlanet({root,signal,player,f,arrival,part,toast,render:html=>shell(html,"Universe","universe")});
  }catch{
    if(signal.aborted)return;
    controller.abort();starMap(undefined,true);
  }
}
// Keep WebGL, the cockpit and the reactor off the startup path. The original
// fleet controls still work offline if the pilot has never downloaded the bay.
async function openHangar(part){
  const player=career(history()), f=fleet(player);
  const controller=new AbortController();
  stopEvent=()=>controller.abort();
  shell('<p role="status">Opening the Hangar…</p>',"Hangar","hangar");
  try {
    const [{showBay}]=await Promise.all([import("../hangar/deck.js"),loadGameStyle("hangar/deck.css")]);
    if(controller.signal.aborted)return;
    await showBay({root,part,f,player,signal:controller.signal,loadGameStyle,toast,
      renderBay:html=>shell(html+eventRow(),"Hangar","hangar")});
  } catch(error){
    if(controller.signal.aborted)return;
    controller.abort();
    shell('<p role="status">3D Hangar unavailable. Reconnect to load all bays.</p>'+hangarView(f,part)+eventRow(),"Hangar","hangar");
    connectHangar(root,f,toast);
  }
}
async function playEvent(page){
  const signal=new AbortController();
  stopEvent=()=>signal.abort();
  shell('<p role="status">Loading adventure…</p>',"Special events","hangar");
  try{
    const [{startEvent}]=await Promise.all([import("./specials.js"),loadEventStyles()]);
    if(signal.signal.aborted)return;
    shell('<div class="ft-game"></div>',"Special events","hangar");
    startEvent(page,root.querySelector(".ft-game"),signal.signal,toast);
  }catch(error){
    if(!signal.signal.aborted){
      console.error(error);
      shell('<p>Adventure unavailable. Check your connection and try again.</p>'+link("home","Back to the arcade"),"Special events");
    }
  }
}
function render() {
  document.querySelector(".nf-explore[open]")?.close();
  stopAudio();
  stopEvent?.();stopEvent=null;
  const next = location.hash.replace(/^#\/?/, "") || "home";
  if (engine?.sessionActive()) engine.stopSession();
  document.body.classList.remove("in-session", "menu-open");
  if (next !== route) {
    filter = "all";
    query = "";
    window.scrollTo(0, 0);
  }
  route = next;
  const [page, part] = route.split("/");
  if (page === "home" || page === "multiplayer") dashboard();
  else if(page==="masquerade")location.replace("#/mine");
  else if(Object.hasOwn(duelNames,page))duel(page,part);
  else if (["prix","gauntlet","circuit","revenge","transmission"].includes(page))playEvent(page);
  else if (page === "lab") labPage(part);
  else if(page==="other")openEncounter("other");
  else if(page==="omega")openEncounter(tapes.some(([id])=>id===+part)?+part:0);
  else if(page==="mimic"||page==="alien")openEncounter(page==="mimic"?20:25);
  else if(page==="exercise"&&route==="exercise/"+(+part)&&+part>0&&encounters[+part])openEncounter(+part);
  else if (page === "exercise") intro(Number(part));
  else if (page === "universe") openUniverse(part);
  else if (page === "hangar") openHangar(part);
  else if (page === "membership") membership(part);
  else if(page==="admin"&&accounts.user?.admin){
    shell('<div data-admin>Loading…</div>',"Admin");
    const box=root.querySelector("[data-admin]");
    import("../account/admin.js").then(m=>{
      if(box.isConnected)stopEvent=m.openAdmin(box,accounts,games);
    }).catch(()=>box.textContent="Reconnect and reload to open the admin panel.");
  }
  else if (page === "profile") profile(part);
  else if (page === "programme") programme();
  else if (page === "analytics") analytics();
  else if (page === "history") historyPage();
  else if (page === "assessment") assessmentPage();
  else if (page === "library") library();
  else if (page === "account" || (page==="admin"&&!accounts.user)) {
    shell(accounts.view(esc)+accounts.privacy(),"Training account");accounts.connect(root);
  }
  else if (page === "settings") settingsPage();
  else if (page === "result") {
    const s = history().find((x) => x.id === part) || (result?.id === part ? result : null);
    if (s) resultsPage(s);
    else historyPage();
  } else missing();
}
function streakSummary(trials) {
  let run = 0, best = 0;
  for (const trial of trials) {
    if (typeof trial.correct !== "boolean") continue;
    run = trial.correct ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return '<div class="arc-run">' + icon("bolt",23) + '<div><small>Best streak this session</small><strong>' + best + ' correct in a row</strong></div></div>';
}
function flightReport(session,compact=false) {
  const trials = session.trials;
  const clean = trials.filter(t => t.correct && Number.isFinite(t.rt));
  const early = trials.filter(t => !t.correct && t.note === "Anticipation").length;
  const missed = trials.filter(t => !t.correct && (t.note === "Missed signal" || t.choice === "Time expired")).length;
  const best = clean.length ? Math.min(...clean.map(t=>t.rt))+" ms" : "—";
  const status = session.assessment ? "Assessment result" : session.completed === false ? "Partial run" : "Run complete";
  const header=compact ? '<section class="pilot-panel"><h2>Flight data · '+esc(session.mode)+'</h2>' :
    `<header class="flight-report"><small>${status} · ${esc(session.mode)}</small><h1>Lightspeed</h1>`;
  return `${header}
    <div class="flight-stats"><div><b>${best}</b><span>Fastest clean launch</span></div><div><b>${clean.length} / ${trials.length}</b><span>Clean launches</span></div><div><b>${early}</b><span>Early starts</span></div><div><b>${missed}</b><span>Missed gates</span></div></div>${compact?"</section>":"</header>"}`;
}
async function resultsPage(s) {
  const requestedRoute = route;
  let report = "", flanker, echoResult;
  try {
    if (s.game === 2) {
      flanker = await loadFlankerView();
      echoResult = flanker.flankerResult(s);
    }
    const [{extraReport},{metricDetails}]=await Promise.all([import("./reports.js"),import("./measurements.js")]);
    report = metricDetails(games[s.game - 1],s) + extraReport(games[s.game - 1], s);
  } catch {
    report = '<p class="note">The detailed breakdown is unavailable. Reopen this result when connected.</p>';
  }
  if (route !== requestedRoute) return;
  const g = games[s.game - 1],
    m = metrics(s.trials);
  const getRow = (t) =>
    '<div class="trialrow"><span>' +
    esc(t.condition || t.label || "Standard") +
    "</span><b>" +
    esc(
      t.note ||
        (t.correct === null
          ? "Reflection"
          : t.correct
            ? "Correct"
            : "Incorrect"),
    ) +
    "</b><span>" +
    ((t.rt ?? null) === null ? "—" : Math.round(t.rt) + " ms") +
    "</span>" +
    (t.response
      ? '<p class="savedreflection">' + esc(t.response) + "</p>"
      : "") +
    "</div>";
  const all=history(), today=todaySessions(all), plan=activePlan();
  const baseline=s.assessment && baselineStatus(s.assessment,all);
  const nextAssess = s.assessment===assessment && baseline?.next;
  const nextPlan = plan.find(id => !today.some(run => run.game === id));
  const edition = s.game === 32 && s.variant === "Night Edition";
  const detective=edition&&caseInfo(s.mode);
  const editionHeading = detective ? `<header class="edition-result nf-investigation"><small>Context Decoder · ${s.completed?"Case closed":"Investigation paused"}</small><h1>${esc(s.mode)}</h1><p>${s.trials.filter(t=>t.correct).length} / ${s.trials.length} clues solved first try</p>${s.completed?`<p>${esc(caseEnding(s))}</p>`:""}</header>` : edition ? '<header class="edition-result"><small>Context Decoder · ' +
    (s.completed === false ? 'Partial edition' : 'Edition complete') +
    '</small><h1>The Night Edition</h1><p>' + s.trials.filter(t => t.correct).length + ' of ' + s.trials.length +
    ' dispatches published on the first try.</p></header>' : "";
  const fieldHeading = g.id===16 ? flightReport(s) : [6,17,18].includes(g.id)
    ? '<header class="field-result" data-cover="' + g.id + '"><small>' +
      (s.assessment ? "Assessment result" : s.completed === false ? "Partial session" : "Session complete") +
      "</small><h1>" + esc(g.name) + "</h1><p>" + s.trials.filter(t => t.correct).length +
      " of " + s.trials.length + " correct" + (m.median == null ? "" : " · " + m.median + " ms median correct response") +
      "</p></header>" : "";
  const corrections = s.trials.flatMap((t,i) => t.correct === false && t.expected
    ? [`<li><b>Trial ${i+1} · ${esc(t.recap || t.condition || t.label)}</b>
      <span>Your response · ${esc(t.choice)}</span><strong>${s.game===30 && t.ruleType==="Repair"?"Broken link":"Answer"} · ${esc(t.expected)}</strong></li>`]
    : []);
  const missed = corrections.length ? `<details class="panel article answer-recap">
    <summary>Review missed answers · ${corrections.length}</summary>
    <ul>${corrections.join("")}</ul></details>` : "";
  const player=career(all);
  const award=player.awards.get(s.id);
  const review = progress.runReview(s,all);
  const collection=award&&[4,6,16,19].includes(s.game)?fleet(player):null;
  const finale=award?victory(s,player,plan,m,!!raceOptions(s,settings.colours),justFinished===s.id,collection):"";
  const journeyReport=collection?missionCard(s,collection):"";
  if(justFinished===s.id&&award)accent(award.unlocks.length||award.level>award.prevLevel?"unlock":"finish",0,g.lab);
  justFinished=null;
  const racePanel = s.ghostId && s.completed!==false ? raceReport(s,award?.race) : "";
  shell(
    (finale || echoResult?.heading || fieldHeading || editionHeading || resultBanner(g,s)) +
      voyageReward(s) + photoFinish(s,award?.race) +
      (finale ? '<details class="ft-review"><summary>Full run details and rewards</summary>':"") +
      (finale && edition ? editionHeading : "") + journeyReport +
      rewards(award) + racePanel + expeditionReport(s,player) + campaignResult(s,all) +
      (finale && g.id===16 ? flightReport(s,true) : "") +
      '<div class="row-actions result-actions">' +
      (finale ? "" : nextAssess
        ? link(
            "exercise/" + nextAssess + "/assessment",
            (s.completed===false ? "Retry assessment " : "Next assessment ") + icon("arrow", 14),
            "primary",
          )
        : nextPlan
          ? link(
              "exercise/" + nextPlan,
              "Next daily exercise " + icon("arrow", 14),
              "primary",
            )
          : "") +
      (finale || !isActiveGame(g.id) ? "" : link("exercise/" + g.id, "Train again", nextAssess || nextPlan ? "outline" : "primary")) +
      link("history", "Training history", "secondary") +
      link("home", "Return home", "secondary") +
      "</div>" +
      ((!review && !s.ghostId && !s.assessment && s.trials.some(t => typeof t.correct === "boolean")) ? streakSummary(s.trials) : "") +
      progress.best(s,all) + (echoResult?.detail || "") + review + missed +
      (!nextPlan && today.some(x=>x.id===s.id) ? progress.programme(all,plan,games,icon) : "") +
      (accounts.user ? '<p class="note" role="status" data-sync-status>'+esc(accounts.status)+'</p>' : "") +
      stats([s]) +
      '<section class="panel article"><h2>Session measurements</h2>' +
      report +
      (m.n ? renderChart(s.trials) + '<p class="note">Correct response times across this session. Practice responses are excluded.</p>' : "") +
      '</section>' +
      (baseline && !baseline.next
        ? '<section class="panel article"><h2>Baseline report</h2>' +
          baseline.done
            .map(
              (s) =>
                "<p>" +
                games[s.game - 1].name +
                " · " +
                (metrics(s.trials).median ?? "—") +
                " ms · " +
                (metrics(s.trials).accuracy ?? "—") +
                "% accuracy</p>",
            )
            .join("") +
          "</section>"
        : "") +
      '<section class="panel article"><details><summary>Trial record · ' +
      s.trials.length +
      (s.trials.length===1?" response":" responses") + "</summary>" +
      s.trials.map(getRow).join("") +
      '</details></section>' + (finale ? '</details>' : ''),
    g.name,
    "history",
  );
  if(award && !s.tutorial){
    const hero=root.querySelector(".vx-hero");
    if(hero) Promise.all([import("../planet/award.js"),loadGameStyle("planet/award.css")])
      .then(([mod])=>{if(hero.isConnected)mod.showAward(hero,s,player);}).catch(()=>{});
  }
  connectVictory(root);
  connectReplay(root,s,award?.race);
  if (echoResult) flanker.connectReplay(root, s);
  progress.celebrate(root);
}
function exportCsv() {
  const rows = [
    [
      "date",
      "exercise",
      "mode",
      "trial",
      "condition",
      "correct",
      "response_ms", "variant", "completed",
    ],
    ...history().flatMap((s) =>
      s.trials.map((t, i) => [
        s.date,
        games[s.game - 1].name,
        s.mode,
        i + 1,
        t.condition || "",
        t.correct ?? "",
        t.rt ?? "", s.variant || "", s.completed ?? "",
      ]),
    ),
  ];
  const content = rows
    .map((row) =>
      row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
    )
    .join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.download = "cereora-training.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.addEventListener("click", async (e) => {
  if (route==="multiplayer" && e.target.closest('a[href="#/multiplayer"]') &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    showMultiplayer();
    return;
  }
  if (e.target.closest(".skiplink")) {
    e.preventDefault();
    document.querySelector("main")?.focus();
    return;
  }
  const a = e.target.closest(
    "[data-action],[data-filter],[data-start],[data-test],.historyrow[data-result],[data-race]",
  );
  if (!a) return;
  const ac = a.dataset.action;
  if(ac==="music"){stopAudio();score(1,true);}
  if(ac==="effects"){stopAudio();if(await unlock()&&a.isConnected)accent("unlock");}
  if (ac === "menu") {
    explore();
    return;
  }
  if (ac === "close-modal") {
    a.closest("dialog").close();
    return;
  }
  if (ac === "edit-plan") editPlan();
  if (ac === "save-plan") {
    const ids = [...document.querySelectorAll("dialog input:checked")].map(
      (el) => Number(el.value),
    );
    if (!ids.length || ids.length > 6) {
      toast("Choose between one and six exercises.");
      return;
    }
    write("plan", ids);
    a.closest("dialog").close();
    programme();
    toast("Daily sequence saved.");
  }
  if (ac === "export") exportCsv();
  if (ac === "assessment") {
    if (!assessment || !baselineStatus(assessment,history()).next) {
      assessment = globalThis.crypto.randomUUID?.() || String(Date.now());
      write("assessment", assessment);
    }
    location.hash = "/exercise/"+baselineStatus(assessment,history()).next+"/assessment";
  }
  if (a.dataset.filter) {
    filter = a.dataset.filter;
    labPage("attention");
  }
  if (a.dataset.result) location.hash = "/result/" + a.dataset.result;
  if (a.dataset.test) {
    if (!settings.volume) {toast("Game volume is muted.");return;}
    if (!(await unlock())) {toast("Audio could not start. Tap again to retry.");return;}
    tone(380, 0.6, Number(a.dataset.test));
    toast(
      "Playing " +
        (Number(a.dataset.test) < 0 ? "left" : "right") +
        " calibration tone.",
    );
  }
  if (a.dataset.start || a.dataset.race) {
    stopAudio();
    if(settings.volume)void unlock();
    const race = a.hasAttribute("data-race");
    const source = race && history().find(s=>s.id===a.dataset.race);
    const id = race ? source?.game : Number(a.dataset.start);
    if (!games[id-1] || !isActiveGame(id)) return;
    if(!canPlay(id) || (race && !canRace(id,history()))){
      location.hash="/membership";
      if(race)toast("Free includes one completed ghost race per day.");
      return;
    }
    const reward=a.hasAttribute("data-fly");
    const first=id===16 && a.hasAttribute("data-first");
    const opt = race ? raceOptions(source,settings.colours) : reward||first ? {mode:"Visual",variant:""} : trainingOptions(id);
    if (!opt) {toast("This run is unavailable for the current settings.");return;}
    opt.quick = race || a.hasAttribute("data-quick");
    if(id===28) opt.parallax=parallax;
    if(id===40 && opt.mode==="The Return"){
      opt.observer=observer;
      if(settings.volume && settings.effects)void unlock();
    }
    if (id === 31) {
      opt.studio = studio;
      if (settings.volume && settings.effects) void unlock();
    }
    const inAssessment = !reward && !race && inBaseline(id);
    if (inAssessment) {
      opt.mode = games[id - 1].modes[0];
      opt.assessment = assessment;
    }
    const checkAccess=accounts.user&&access().mode!=="preview";
    if (!engine || race || checkAccess || voyages[id] || id === 3 || id === 29 || id === 16 || courses[id] || missionFiles[id]) {
      const buttons = [...root.querySelectorAll("[data-start],[data-race]")];
      buttons.forEach(button => { button.disabled = true; });
      if ((games[id - 1].audio || opt.mode.includes("Auditory")) && settings.volume) void unlock();
      const requestedRoute = location.hash;
      try {
        if(checkAccess){
          try{await accounts.request("launch",{owner:accounts.user.id,game:id,race,day:dayKey()});}
          catch(error){toast(error.message);return;}
        }
        await Promise.all([loadEngine(),loadField(id),
          missionFiles[id] && (id!==11 || opt.mode==="Aurora Sound") ? loadMission(id).then(m=>{opt.mission=m}) : null,
          id === 16 ? loadFlightView() : null,courses[id] ? loadExpedition(id) : null]);
      } catch {
        toast("Game files could not load. Check your connection and try again.");
        return;
      } finally {
        buttons.forEach(button => { button.disabled = false; });
      }
      if (!a.isConnected || location.hash !== requestedRoute) return;
    }
    if(id===16&&!opt.assessment){
      const f=fleet(career(history()));
      if(reward){
        const ship=Number(a.dataset.fly);
        if(!f.ships[ship])return;
        settings.ship=ship;
        if(!write("settings",settings))toast("Ship equipped for this visit.");
      }
      Object.assign(opt,loadout(f,settings));
    }
    if (route.split("/")[0] === "hangar") { stopEvent?.(); stopEvent=null; }
    engine.launch(
      games[id - 1],
      opt,
      document.querySelector("main"),
      (s) => {
        if (s.assessment && s.game === 24 && s.completed !== false) {
          assessment = null;
          write("assessment", null);
        }
        result = s;
        if(first&&s.completed===true)countEvent("finish");
        justFinished = s.id;
        const ok = write("sessions", [s, ...history()]);
        location.hash = "/result/" + s.id;
        if (!ok)
          toast(
            "Browser storage is full. This result is available for this visit.",
          );
      },
      () => race || reward || first ? render() : intro(id),
    );
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "library-search") {
    query = e.target.value;
    libraryList();
  }
  if (["volume","music","effects","voice"].includes(e.target.dataset.setting)) {
    stopAudio();
    const k=e.target.dataset.setting;
    settings[k]=Number(e.target.value);
    document.getElementById((k==="volume"?"vol":k)+"-out").textContent=settings[k]+"%";
  }
});
document.addEventListener("change", (e) => {
  const k = e.target.dataset.setting;
  if (k) {
    settings[k] =
      e.target.type === "checkbox"
        ? e.target.checked
        : ["volume","music","effects","voice", "voiceRate"].includes(k)
          ? Number(e.target.value)
          : e.target.value;
    settingsSave();
  }
  if (e.target.id === "display-name") {
    settings.name = e.target.value.trim() || "Researcher";
    settingsSave();
    settingsPage();
    toast("Display name saved.");
  }
  if (e.target.id === "analytics-filter") {
    filter = e.target.value;
    analytics();
  }
});
window.addEventListener("hashchange", render);
// Preserve the one-time recovery screen when returning from a password manager.
window.addEventListener("pageshow", (event) => { if (event.persisted && !accounts.signingIn) render(); });
window.addEventListener("pagehide", () => {
  engine?.stopSession();
  stopAudio();
});
render();

// Optional and independent of game startup, including on offline installations.
if (location.origin === "https://cereora.com") {
  import("./site-analytics.js").then(({startAnalytics}) => {
    startAnalytics({activeGames, labs, duelNames});
  }).catch(() => {});
}
