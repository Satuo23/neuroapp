// Host-only summary. No player, session, or account data is queried.
import {DatabaseSync} from "node:sqlite";
import {resolve} from "node:path";
if(!process.env.DATA_DIR)throw Error("Set DATA_DIR to the service data directory.");
const db=new DatabaseSync(resolve(process.env.DATA_DIR,"training.sqlite"),{readOnly:true});
try{
  const events=["visit","first","finish","return","pro","annual","monthly"];
  const fields=events.map(name=>`SUM(CASE WHEN event='${name}' THEN n ELSE 0 END) AS "${name}"`).join(",");
  const rows=db.prepare("SELECT day AS utc,"+fields+" FROM first_flight_counts GROUP BY day ORDER BY day DESC").all();
  const totals=Object.fromEntries(events.map(k=>[k,rows.reduce((sum,row)=>sum+row[k],0)]));
  console.log("Approximate browser counts. Plan choices indicate interest only.");
  console.table([{utc:"Total",...totals},...rows.slice(0,30)]);
}finally{db.close()}
