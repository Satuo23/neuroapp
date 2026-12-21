import { access } from "./membership.js";

export function plansView() {
  const a = access();
  const title = a.mode === "preview" ? "Open preview" : a.full ? "Pro access" : "Core access";
  return `<div class="nf-plans" data-play-access><section class="nf-mast">
    <div class="pilot-kicker">Cereora · Android</div>
    <h1>${title}</h1>
    <p>${a.full ? "All games, personalised plans and advanced comparisons are available." :
    "Your daily programme, core games and multiplayer are available."}</p>
    <p>Sign in to use your existing access and saved progress. Purchases are unavailable in this app.</p>
    <div class="row-actions">
    <a class="btn primary" href="#/home">Back to games</a>
    <a class="btn secondary" href="#/account">Account &amp; privacy</a>
    </div></section></div>`;
}
export function connectPayment() {}
