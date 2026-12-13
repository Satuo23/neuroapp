// Shared product policy. Membership is set exclusively by the account service.
export const coreGames = [1,2,4,6,16,17,18,19,24,26,29,30,32,40,42];
export const inPlan=(id,full)=>full || coreGames.includes(Number(id));
export const dailyRaces=1;
export function availablePlan(plan,full){
  const selected=plan.filter(id=>inPlan(id,full));
  return selected.length?selected:[1,18,24];
}
