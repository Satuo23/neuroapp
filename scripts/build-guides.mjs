// Build with Node 24 in a separate process. Only the catalogue needs browser
// defaults during import. No account, storage or server data enters this build.
import {readFile, writeFile, mkdir, readdir, access} from "node:fs/promises";
import {guides} from "./game-guides.mjs";
import {inPlan} from "../assets/modules/entitlements.js";
import {duelNames} from "../assets/modules/multiplayer-rooms.js";
globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const {activeGames, labs, esc} = await import("../assets/modules/data.js");

const origin = "https://cereora.com";
const base = new URL("../",import.meta.url);
const check = process.argv.includes("--check");
const groups = [...labs, {id:"multiplayer", name:"Multiplayer"}];
const roster = [...activeGames, ...Object.entries(duelNames).map(([id,name])=>({id,name,lab:labs.length}))];
const pages = roster.map(game => {
  const {id,name,edition,lab} = game;
  const [slug,label,description,question,answer,how=game.how] = guides[id] ?? [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug||"") || ![label,description,question,answer,how].every(Boolean))
    throw Error("Guide missing or incomplete for "+name);
  const multi = Object.hasOwn(duelNames,id);
  const pro = !multi && !inPlan(id,false);
  const tier = multi ? (["mine","draw"].includes(id)?"2–6 players":"2 players")
    : pro ? (id===20 ? "Level 1 free · Pro" : "Cereora Pro") : "Free";
  const image = multi ? "/assets/"+id+"/card.webp" : "/assets/sleeves/"+id+".webp";
  const path = "/games/"+slug+"/";
  return {id,name,edition,group:groups[lab],label,description,question,answer,how,multi,pro,tier,image,path,
    launch:"/#/"+(multi?id:"exercise/"+id), url:origin+path, title:name+" · "+label+" | Cereora"};
});
const paths = new Set(pages.map(page=>page.path));
if (paths.size!==pages.length || Object.keys(guides).length!==pages.length)
  throw Error("Guide IDs and slugs must match the active catalogue one-to-one.");
for (const entry of await readdir(new URL("games/",base), {withFileTypes:true})) {
  if (entry.isDirectory() && !paths.has("/games/"+entry.name+"/"))
    throw Error("Review and remove stale guide "+entry.name+" before rebuilding.");
}

const directory = {
  title:"Browser game guides · Attention, words and multiplayer | Cereora",
  description:"Browse Cereora’s games by skill or player count. Try a sample challenge, learn the rules and open each game in your browser.",
  url:origin+"/games/", image:"/assets/arcade/cereora-share.png"
};
const brand = '<a class="brand" href="/" aria-label="Cereora home"><img src="/assets/arcade/mark.svg" width="36" height="36" alt=""><img src="/assets/arcade/wordmark.svg" width="109" height="22" alt="Cereora"></a>';
function documentFor(page, entity, body) {
  const {url,title,description,image} = page;
  const crumbs = [["Cereora",origin+"/"],["Game guides",directory.url]];
  if(page.name) crumbs.push([page.name,url]);
  const data = {"@context":"https://schema.org","@graph":[entity, {
    "@type":"BreadcrumbList",itemListElement:crumbs.map(([name,item],i)=>({"@type":"ListItem",position:i+1,name,item}))
  }]};
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Cereora">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${origin+image}">
  <meta property="og:image:alt" content="${esc(page.name||"Cereora")} cover art">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${origin+image}">
  <meta name="theme-color" content="#0c1016">
  <link rel="icon" href="/assets/arcade/icon-cereora-32.png">
  <link rel="stylesheet" href="/games/guide.css">
  <link rel="stylesheet" href="/assets/account/analytics-choice.css">
  <script type="module" src="/assets/modules/guide-analytics.js"></script>
  <script type="application/ld+json">${JSON.stringify(data).replaceAll("<","\\u003c")}</script>
</head>
<body>
  <header>${brand}<a class="arcade" href="/">Open arcade <span aria-hidden="true">↗</span></a></header>
  <main>
    <nav aria-label="Breadcrumb">${crumbs.map(([name,item],i)=>i===crumbs.length-1?`<span aria-current="page">${esc(name)}</span>`:`<a href="${new URL(item).pathname}">${esc(name)}</a>`).join(" <i aria-hidden=\"true\">/</i> ")}</nav>
${body}
  </main>
  <footer>${brand}<a href="/games/">All game guides</a><a href="#top">Back to top ↑</a></footer>
</body>
</html>
`.replace(/^ +$/gm, "");
}

function card(p) {
  return `<a class="card" href="${p.path}">
      <img loading="lazy" src="${p.image}" alt="">
      <small>${esc(p.tier)}</small><h3>${esc(p.name)}</h3><p>${esc(p.label)}</p>
    </a>`;
}
function guide(p) {
  const {name,description,label,group,image,edition,launch,tier,question,answer,how} = p;
  const entity = {"@type":"VideoGame",name,url:p.url,description,image:origin+image,
    genre:label,gamePlatform:"Web browser",inLanguage:"en",
    playMode:p.multi?"https://schema.org/MultiPlayer":"https://schema.org/SinglePlayer",
    publisher:{"@type":"Organization",name:"Cereora",url:origin+"/"}};
  const others = pages.filter(other=>other!==p);
  const offset = pages.indexOf(p);
  const rotated = [...others.slice(offset),...others.slice(0,offset)];
  const related = [...rotated.filter(o=>o.group===group),...rotated.filter(o=>o.group!==group&&!o.pro)].slice(0,3);
  const action = p.id===20 ? "Try level 1" : p.pro ? "Open in Pro" : "Play now";
  return documentFor(p,entity,`    <article>
      <div class="hero">
        <div class="copy">
          <div class="tag"><a href="/games/#${group.id}">${esc(group.name)}</a> · ${esc(tier)}</div>
          <h1>${esc(name)}</h1>
          <p class="deck">${esc(description)}</p>
          <a class="play" href="${launch}"><span aria-hidden="true">▶</span> ${action}</a>
          ${p.pro?'<a class="plans" href="/#/membership">View plans</a>':""}
        </div>
        <figure><img src="${image}" alt="" fetchpriority="high"><figcaption>${esc(edition||label)}</figcaption></figure>
      </div>
      <div class="lesson">
        <section><h2>How to play</h2><p>${esc(how)}</p></section>
        <section class="quiz"><h2>Try a round</h2><p>${esc(question)}</p>
          <details><summary>Check your answer</summary><p>${esc(answer)}</p></details>
        </section>
      </div>
    </article>
    <section><div class="row"><h2>More to play</h2><a href="/games/">All games →</a></div>
      <div class="cards">${related.map(card).join("\n")}</div>
    </section>`);
}
function catalogue() {
  const entity = {"@type":"CollectionPage",name:"Cereora game guides",url:directory.url,
    description:directory.description,mainEntity:{"@type":"ItemList",numberOfItems:pages.length,
    itemListElement:groups.flatMap(group=>pages.filter(p=>p.group===group)).map((p,i)=>({
      "@type":"ListItem",position:i+1,name:p.name,url:p.url}))}};
  return documentFor(directory,entity,`    <h1>Game guides</h1>
    <p class="deck">${pages.length} browser games. Pick a challenge, try a sample round and learn the rules before you play.</p>
    <nav class="topics" aria-label="Game categories">${groups.map(g=>`<a href="#${g.id}">${esc(g.name)}</a>`).join("")}</nav>
    ${groups.map(g=>`<section class="group" id="${g.id}">
      <h2>${esc(g.name)}</h2>
      <div class="cards">${pages.filter(p=>p.group===g).map(card).join("\n")}</div>
    </section>`).join("\n")}`);
}

async function emit(name,contents) {
  const file = new URL(name,base);
  if(check) {
    if(await readFile(file,"utf8")!==contents) throw Error("Outdated "+name+". Run node scripts/build-guides.mjs");
  } else {
    await mkdir(new URL(".",file),{recursive:true});
    await writeFile(file,contents);
  }
}
for (const p of pages) {
  await access(new URL("."+p.image,base));
  await emit("."+p.path+"index.html",guide(p));
}
await emit("games/index.html",catalogue());
await emit("sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[origin+"/",directory.url,...pages.map(p=>p.url)].map(url=>"  <url><loc>"+esc(url)+"</loc></url>").join("\n")}
</urlset>
`);
