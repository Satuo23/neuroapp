import {icon} from "../modules/icons.js";
import {worlds} from "../modules/universe.js";
import {cityName,clues,stops,collected,routeFor,missionLabel} from "../other/signal.js";

// The same location is visible from both the orbital map and the planet.
export function contact(s){
  const settled=s.step===7,place=s.home===1?cityName(s):worlds[stops(s)[2]][0];
  const text=settled?"Your double · "+place:missionLabel(s);
  const subtitle=settled?collected(s)+" of 6 city beacons lit":s.step?"Lost Signal · Resume search":"Lost Signal · Stage 03";
  return `<a href="#/${routeFor(s)}" class="echo-contact">
    <img width="43" height="43" src="./assets/other/portrait.webp" alt="">
    <span><small>${subtitle}</small><b>${text}</b></span>${icon("arrow",19)}</a>`;
}
export function searchPanel(s,zone,feedback){
  const found=s.step===2;
  return `<div class="np-ruling">${icon(found?"check":"signal",17)} ${found?"Beacon found":"Lost Signal · 01 / 03"}</div>
    <h2>${found?cityName(s):zone.name}</h2>
    <p>${found?"“That was my last transmission from Aurelia. Follow my constellation across three worlds.”":
      "“"+clues[s.city]+"”"}</p>
    <div class="np-actions">${found?`<a href="#/universe/signal">Follow the signal ${icon("arrow")}</a>`:
      `<button type="button" data-action-np="scan">${icon("focus")} Scan ${zone.name}</button>
       <button type="button" data-action-np="hint">Hint</button>`}</div>
    <small role="status">${feedback||"Choose a region below or use a beacon on the globe."}</small>`;
}
export function direction(z,target){
  const diff=((target.lon-z.lon+540)%360)-180;
  const ns=target.lat>z.lat?"north":target.lat<z.lat?"south":"";
  return "No signal in "+z.name+". Look "+ns+(diff>0?"east":"west")+" of here.";
}
