import {icon} from "./icons.js";
import {validCode} from "../rift/channel.js";

const games = [
  ["body","ONE BODY","Mech co-op","2–4"],
  ["draw","DRAW OR DIE!","Draw & race","2–6"],
  ["mine","MINE!","Bluff & steal","2–6"],
  ["heist","Mind Heist","Memory heist","2"],
  ["sunfall","Sunfall","Gem battle","2"],
  ["skyspell","Skyspell","Word battle","2"],
  ["rift","Rift Duel","Rune race","2"]
];
export const duelNames = Object.fromEntries(games);

// Keep each game's event names and live room state under its own controller.
export function duelToolbar(key,button){
  const [bar,back,backClass,sound,soundClass,helpClass]={
    body:["ob-bar","back","ob-back","sound","ob-icon","ob-icon"],
    draw:["dd-bar","back","dd-back","sound","dd-circle","dd-circle"],
    mine:["mn-bar","back","mn-back","sound","mn-circle","mn-circle"],
    heist:["mh-nav","home","mh-home","audio","mh-round","mh-round"],
    sunfall:["sf-nav","back","sf-back","sound","sf-round","sf-round"],
    skyspell:["ss-top","exit","ss-exit","audio","ss-audio"],
    rift:["rd-top","exit","rd-exit","audio","rd-audio"]
  }[key];
  return `<header class="duel-toolbar ${bar}">
    ${button(back,icon("back",17)+"<span>Arcade</span>",backClass)}
    <strong>${duelNames[key]}</strong>
    <div class="duel-actions">
      ${helpClass?button("help",icon("info",19),helpClass,"How to play"):""}
      ${button(sound,icon("volume",19),soundClass,"Toggle sound")}
    </div>
  </header>`;
}

function poster([key,title,genre,count]) {
  const label = title.split(" ").map(word=>`<b>${word}</b>`).join(" ");
  return `<a class="mp-poster mp-${key}" href="#/${key}" aria-label="${title}, ${genre}, ${count} players">
    <img src="./assets/${key}/card.webp" alt="" decoding="async" loading="lazy">
    <span class="mp-seats">${icon("players",15)}${count}</span>
    <span class="mp-enter">${icon("up",16)}</span>
    <span class="mp-type"><strong>${label}</strong><small>${genre}</small></span>
  </a>`;
}

export function multiplayer() {
  return `<section class="mp-stage" aria-labelledby="mp-heading">
    <div class="mp-heading">
      <h2 id="mp-heading" tabindex="-1">${icon("players",31)}Multiplayer</h2>
      <span class="mp-rule" aria-hidden="true">${icon("star",12)}</span>
      <button type="button" class="mp-join" aria-haspopup="dialog">${icon("ticket",18)}Join with code</button>
    </div>
    <div class="mp-rail" id="mp-games">${games.map(poster).join("")}</div>
    <div class="mp-scroll">
      <button type="button" aria-label="Previous multiplayer games" aria-controls="mp-games">${icon("chev",17)}</button>
      <span aria-hidden="true"><i></i></span>
      <button type="button" aria-label="Next multiplayer games" aria-controls="mp-games">${icon("chev",17)}</button>
    </div>
  </section>`;
}

// Each game manages its own rooms. A complete invitation supplies the game,
// while a bare code needs the player's selection. Never navigate to pasted URLs.
export function invitation(game,value) {
  const input = value.trim();
  const link = input.match(/#\/([a-z]+)\/([a-z0-9]{6})$/i);
  const key = link ? link[1].toLowerCase() : game;
  const code = (link ? link[2] : input.replace(/[\s-]/g,"")).toUpperCase();
  return Object.hasOwn(duelNames,key) && validCode(code) ? "#/"+key+"/"+code : null;
}

function join(stage) {
  const dialog = document.createElement("dialog");
  dialog.className = "mp-dialog";
  dialog.setAttribute("aria-labelledby","mp-title");
  dialog.innerHTML = `<form>
    <button type="button" class="mp-close" aria-label="Close">${icon("close",18)}</button>
    <h2 id="mp-title">Join a room</h2>
    <fieldset><legend>Choose your game</legend>
      ${games.map(([key,title,,count],i)=>`<label>
        <input type="radio" name="game" value="${key}" ${i===0?"checked":""}>
        <img src="./assets/${key}/card.webp" alt="">${title}
        <small>${count} players</small>${icon("check",17)}
      </label>`).join("")}
    </fieldset>
    <label class="mp-field">Room code or invite link
      <input name="code" type="text" placeholder="Enter six characters or paste a link" required
        autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="mp-error">
    </label>
    <p role="alert" id="mp-error"></p>
    <button type="submit" class="mp-go">Join room ${icon("arrow",18)}</button>
  </form>`;
  stage.append(dialog);
  const form = dialog.querySelector("form"), {game,code} = form.elements;
  const error = dialog.querySelector("#mp-error");
  dialog.querySelector(".mp-close").onclick = ()=>dialog.close();
  dialog.onclose = ()=>dialog.remove();
  code.oninput = ()=>{
    error.textContent = "";
    code.removeAttribute("aria-invalid");
    const match = invitation(null,code.value);
    if (match) {
      const [,key,room] = match.split("/");
      game.value = key;
      code.value = room;
    }
  };
  form.onsubmit = e=>{
    e.preventDefault();
    const route = invitation(game.value,code.value);
    if (!route) {
      error.textContent = "Check the six-character code or paste the full game invite.";
      code.setAttribute("aria-invalid","true");
      code.select();
      return;
    }
    dialog.close();
    location.hash = route;
  };
  dialog.showModal();
}

export function connectMultiplayer(root) {
  const stage = root.querySelector(".mp-stage");
  stage.querySelector(".mp-join").onclick = ()=>join(stage);
  const rail = stage.querySelector(".mp-rail");
  const [prev,next] = stage.querySelectorAll(".mp-scroll button");
  const thumb = stage.querySelector(".mp-scroll i");
  function sync() {
    const {scrollLeft,scrollWidth,clientWidth} = rail;
    if (!clientWidth) return;
    prev.setAttribute("aria-disabled",String(scrollLeft<1));
    next.setAttribute("aria-disabled",String(scrollLeft+clientWidth>=scrollWidth-1));
    thumb.style.width = clientWidth/scrollWidth*100+"%";
    thumb.style.transform = `translateX(${scrollLeft/clientWidth*100}%)`;
  }
  // Native snap scrolling works for touch, trackpads and tab navigation.
  rail.onscroll = sync;
  const observer = new ResizeObserver(()=>{
    if (!rail.isConnected) return observer.disconnect();
    sync();
  });
  observer.observe(rail);
  for (const button of [prev,next]) button.onclick = ()=>{
    if (button.getAttribute("aria-disabled")==="true") return;
    const step = rail.children[1].offsetLeft-rail.children[0].offsetLeft;
    rail.scrollBy({left:(button===next?step:-step)*Math.floor(rail.clientWidth/step)});
  };
  rail.onkeydown = e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
    const card = e.target.closest(".mp-poster");
    if (!card) return;
    e.preventDefault();
    const target = {Home:rail.firstElementChild,End:rail.lastElementChild,
      ArrowLeft:card.previousElementSibling,ArrowRight:card.nextElementSibling}[e.key];
    target?.focus();
  };
}
