// Keys are a match resource. Choices and bids travel in one private move.
// Nothing is spent until the server settles a round.
export const stock=3;
export const bidLimit=2;
export function keyWinners(picks,bids){
  return [0,1,2].map(n=>{
    let winner=-1,top=-1;
    picks.forEach((pick,i)=>{
      if(pick!==n)return;
      if(bids[i]>top){winner=i;top=bids[i];}
      else if(bids[i]===top)winner=-1;
    });
    return winner;
  });
}
export function keyReturns(h,balances,final){
  const refunds=balances.map(()=>0);
  if(!final)for(const {from,to,mine,theirs} of h.deals){
    if(h.picks[from]!==mine||h.picks[to]!==theirs)continue;
    for(const i of [from,to])if(balances[i]-h.bids[i]<stock)refunds[i]=1;
  }
  return refunds;
}
export function rivalHigh(h,i){
  return Math.max(-1,...h.picks.map((n,j)=>j!==i&&n===h.picks[i]?h.bids[j]:-1));
}

// Estimate risk from public behaviour only. A habitual liar's announcement
// can make a treasure look safer. A rival with no keys cannot outbid one.
function forecast(j,n,p,history,valueShare,final){
  let observed=0,visits=0,claims=0,honest=0,spend=0;
  for(const h of history){
    if(h.picks[j]<0)continue;
    observed++;
    if(h.picks[j]===n)visits++;
    if(h.signals[j]>=0){
      claims++;
      if(h.signals[j]===h.picks[j])honest++;
    }
    spend+=h.bids[j];
  }
  const habit=(visits+1)/(observed+3);
  const credibility=(honest+1.5)/(claims+3);
  const baseline=.52*habit+.48*valueShare;
  const claim=p.signal<0?baseline:p.signal===n?credibility:(1-credibility)/2;
  const demand=.56*baseline+.44*claim;
  const aggression=final?1:Math.min(.82,(spend+1)/(observed+3));
  return {demand,aggression,keys:p.keys};
}
export function planJump({players,history,values,round,rounds},i,instinct,pledge,random=Math.random){
  const me=players[i],final=round===rounds;
  const most=Math.max(...values),total=values.reduce((a,b)=>a+b);
  const behind=Math.max(...players.map(p=>p.score))-me.score;
  const reserve=[.24,.17,.13,.32,.15,.23][me.hero];
  // Give each personality a different willingness to commit early. Spending
  // keys in a crowd is tempting, but saving the last one can win the finale.
  const pressure=me.keys/(rounds-round+1);
  const willingness=pressure+.16-reserve+(pledge!=null ? .23 : 0);
  const limit=Math.min(bidLimit,me.keys);
  const budget=final?limit:random()>willingness?0:
    Math.min(limit,random()<pressure*.48?2:1);
  let best=-Infinity,choice=0,bid=0;
  for(const [n,value] of values.entries()){
    if(pledge!=null&&pledge!==n)continue;
    const threats=players.flatMap((p,j)=>i===j?[]:[forecast(j,n,p,history,value/total,final)]);
    const personality=(n===instinct ? .29 : 0)+random()*.33;
    for(let k=0;k<=budget;k++){
      const win=threats.reduce((odds,t)=>{
        const block=k===0?1:t.keys<k?0:k===1?t.aggression:t.aggression*(final?1:.37);
        return odds*(1-t.demand*block);
      },1);
      // Keep a reserve for double loot. Spend more freely on a promised
      // target with a possible refund or if behind late in the match.
      const cost=final?0:reserve*(pledge!=null&&k===1 ? .32 : 1)*(me.keys===1?1.6:1);
      const catchup=behind>0&&round>=rounds-1&&value>=behind ? .2 : 0;
      const utility=win*(Math.sqrt(value/most)+catchup)+personality-k*cost+random()*.075;
      if(utility>best){best=utility;choice=n;bid=k;}
    }
  }
  return {choice,bid};
}
