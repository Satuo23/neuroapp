// Only call these reports after the server has verified the administrator.
// Dates are those of saved game sessions, not visits or account creation.
const dayMs = 86_400_000;
const pageSize = 20;
const filters = new Set(['all', 'active', 'inactive', 'free', 'paid', 'granted']);
const orders = {
  name: 'u.name',
  recent: 'lastAt DESC, u.name',
  sessions: 'sessions DESC, lastAt DESC, u.name'
};
const free = {paid:false, grant:null, manage:false};
const fail = (status, message) => { throw Object.assign(Error(message), {status}); };
const iso = ms => new Date(ms).toISOString();

function rights(access, id) {
  // Explicitly project only the entitlement fields, even if billing later adds more.
  const {paid, grant, manage} = access(id);
  return {paid, grant:grant ? {until:grant.until, version:grant.version} : null, manage};
}

export function createAdminReports(db, access) {
  // Avoid parsing the trial records for the player directory. Only live customers
  // and grant holders require an entitlement lookup, using the same policy as play.
  const roster = new Map(Object.entries(orders).map(([key, order]) => [key, db.prepare(`
    SELECT u.id, u.name, count(s.at) AS sessions, max(s.at) AS lastAt,
      coalesce(max(s.at BETWEEN ? AND ?),0) AS active,
      u.id IN (SELECT owner FROM customers WHERE mode='live'
               UNION ALL SELECT owner FROM admin_grants) AS checkAccess
    FROM users u LEFT JOIN sessions s ON s.owner=u.id
    GROUP BY u.id ORDER BY ${order}, u.id`)]));
  const secondsByOwner = db.prepare(`
    SELECT owner, total(json_extract(body,'$.seconds')) AS seconds
    FROM sessions WHERE owner IN (SELECT value FROM json_each(?)) GROUP BY owner`);
  const days = db.prepare(`
    SELECT substr(at,1,10) AS day, count(*) AS sessions, count(DISTINCT owner) AS players
    FROM sessions WHERE at BETWEEN ? AND ? GROUP BY day`);
  const player = db.prepare('SELECT id,name FROM users WHERE id=?');
  // Aggregate within each session first so long games never multiply time or
  // completion counts. The LEFT JOIN includes games with no scored answers.
  const breakdown = db.prepare(`
    WITH per_session AS (
      SELECT json_extract(s.body,'$.game') AS game, s.at,
        json_extract(s.body,'$.seconds') AS seconds,
        json_type(s.body,'$.completed') IS NOT 'false' AS completed,
        count(*) FILTER (WHERE json_type(t.value,'$.correct')='true') AS correct,
        count(*) FILTER (WHERE json_type(t.value,'$.correct') IN ('true','false')) AS scored
      FROM sessions s LEFT JOIN json_each(s.body,'$.trials') t
        ON NOT coalesce(json_extract(s.body,'$.practice'),0)
        AND NOT coalesce(json_extract(t.value,'$.practice'),0)
      WHERE s.owner=? GROUP BY s.owner,s.id
    )
    SELECT game, count(*) AS sessions, total(seconds) AS seconds, max(at) AS lastAt,
      sum(completed) AS completed, sum(correct) AS correct, sum(scored) AS scored
    FROM per_session GROUP BY game ORDER BY sessions DESC, lastAt DESC, game`);

  function list(options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options))
      fail(400, 'Invalid directory options.');
    const {q='', filter='all', sort='recent', page=1} = options;
    if (typeof q !== 'string' || q.length > 32 || !filters.has(filter) ||
        !roster.has(sort) || !Number.isSafeInteger(page) || page < 1)
      fail(400, 'Invalid player search, filter, sort or page.');
    const search = q.trim().toLowerCase();
    const now = Date.now(), start = Math.floor(now/dayMs)*dayMs - 13*dayMs;
    const rows = [];
    let total=0, active=0, paid=0, granted=0, sessions=0, matches=0;
    for (const row of roster.get(sort).iterate(iso(now - 7*dayMs), iso(now))) {
      const plan = row.checkAccess ? rights(access,row.id) : free;
      total++;
      active += row.active;
      sessions += row.sessions;
      if (plan.paid) paid++;
      if (plan.grant) granted++;
      if (!row.name.toLowerCase().includes(search)) continue;
      if ((filter==='active' && !row.active) || (filter==='inactive' && row.active) ||
          (filter==='paid' && !plan.paid) || (filter==='granted' && !plan.grant) ||
          (filter==='free' && (plan.paid || plan.grant))) continue;
      // Retain at most one page, even if a deletion shortened the result set.
      if (Math.floor(matches/pageSize) < page) {
        if (matches % pageSize === 0) rows.length=0;
        rows.push({id:row.id, name:row.name, sessions:row.sessions, lastAt:row.lastAt, seconds:0, ...plan});
      }
      matches++;
    }
    const shown = new Map(rows.map(row => [row.id,row]));
    for (const {owner,seconds} of secondsByOwner.iterate(JSON.stringify([...shown.keys()]))) {
      shown.get(owner).seconds=seconds;
    }
    const dates = new Map(days.all(iso(start),iso(now)).map(row => [row.day,row]));
    const trend = Array.from({length:14}, (_,i) => {
      const day=iso(start+i*dayMs).slice(0,10);
      return {day, sessions:0, players:0, ...dates.get(day)};
    });
    return {total,active,paid,granted,sessions,trend,matches,
      page:Math.min(page,Math.ceil(matches/pageSize)||1),rows};
  }

  function detail(id) {
    if (typeof id !== 'string' || !id.length || id.length > 128 || id.includes('\0'))
      fail(400,'Choose a player.');
    const account = player.get(id);
    if (!account) fail(404,'Player not found.');
    const result = {...account,...rights(access,id),lastAt:null,sessions:0,seconds:0,
      completed:0,correct:0,scored:0,games:[]};
    for (const {completed,...game} of breakdown.iterate(id)) {
      if (!result.lastAt || game.lastAt > result.lastAt) result.lastAt=game.lastAt;
      result.completed+=completed;
      for (const key of ['sessions','seconds','correct','scored']) result[key]+=game[key];
      result.games.push(game);
    }
    return result;
  }

  return {list,detail};
}
