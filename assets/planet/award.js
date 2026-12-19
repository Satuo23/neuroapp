import {arrivalDetails} from "./model.js";

// The ribbon illustrates a saved event. Reopening a result never grants energy.
export function showAward(hero,run,player){
  if(!hero||hero.querySelector(".np-award"))return;
  const arrival=arrivalDetails(run,player);
  if(!arrival)return;
  const {i,name,color,building}=arrival;
  const message=building?building[0].toUpperCase()+building.slice(1)+" built":"Energy delivered";
  const link=document.createElement("a");
  link.className="np-award";
  link.href="#/universe/arrival/"+i;
  link.style.setProperty("--arrival",color);
  link.setAttribute("aria-label",name+" · "+message+". View planet");
  link.innerHTML=`
    <span class="npa-route" aria-hidden="true">
      <svg viewBox="0 0 34 26" width="34" height="26">
        <path fill="currentColor" d="M3 7h8l1 3H0zm-3 9h12l-1 3H3z" opacity=".65"/>
        <path fill="#cbdfff" d="m6 1 6 2 10 7 11 3-11 3-10 7-6 2 3-10V11Z"/>
        <path fill="#45638a" d="m6 1 10 10H9zm0 24 10-10H9zm3-10 24-2-11 3-11 3Z"/>
        <path fill="currentColor" d="M7 7h7l3 3H7zm0 9h10l-3 3H7z"/>
        <path fill="#fff" d="M8 11h14l11 2-16 2H8z"/>
        <path fill="#135277" d="M16 12q3-2 8 1-5 3-8 1z"/>
      </svg>
      <span class="npa-beam"><i></i></span>
      <span class="npa-orb">
        <svg viewBox="0 0 30 30" width="30" height="30">
          <path fill="currentColor" opacity=".7" d="m2 7 7-5 4 2 1 4-6 1 2 3 6 1-2 5-2 1-1 6-3-7-1-4-4-2zm15-5 7 1 6 9-4 5-3-2-2 6-3-1-2-8 4-4-4-3z"/>
          <path fill="none" stroke="white" opacity=".65" d="M1 15Q7 7 15 9t13-3M8 24q5-8 12-7t10-3"/>
        </svg>
      </span>
    </span>
    <span class="npa-caption"><b>${name}</b><span>${message}</span></span>
    <span class="npa-view"><span>View planet</span>
      <svg aria-hidden="true" viewBox="0 0 16 16" height="16" width="16"><path d="M2 8h12m-6-6 6 6-6 6" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round"/></svg>
    </span>`;
  hero.appendChild(link);
}
