// SQLite is shared by Node workers on one host. Every game command runs as
// one short transaction. No lock, network socket or timer lives in the DB.
import { randomUUID } from 'node:crypto';
import { serialize, deserialize } from 'node:v8';
import { performance } from 'node:perf_hooks';
import { createArena } from './rift.mjs';
import { createMine } from './mine.mjs';
import { createBody } from './body.mjs';
import { createDraw, nextDrawFrame } from './draw.mjs';
import * as skyspell from './assets/skyspell/rules.js';
import * as heist from './assets/heist/rules.js';
import * as sunfall from './assets/sunfall/rules.js';

const games = [
  ['rift', createArena, 300],
  ['skyspell', createArena, 300, skyspell],
  ['mine', createMine, 80],
  ['draw', createDraw, 80],
  ['body', createBody, 80],
  ['heist', createArena, 80, heist],
  ['sunfall', createArena, 80, sunfall],
];
const pending = Symbol('long poll');
const heartbeat = 4000;

// The shared record includes private state and may contain infinities, sparse
// arrays and repeated references. V8's structured clone preserves all three.
// Only projections produced by the existing rules reach HTTP responses.
function timing(room, group, now, draw) {
  const present = room.seats.filter(s => s.secret);
  const last = present.map(s => s.last);
  const lifetime = group && !room.game ? 25000 : 35000;
  const expires = 1 + Math.min(room.active + 480000,
    (group ? Math.max(...last) : Math.min(...last)) + lifetime);
  const quick = (group ? room.quick && !room.game : room.public) && room.seats.length === 1;
  const available = quick ? last[0] + 8000 : 0;
  let next = expires;
  for (const at of last) {
    next = Math.min(next, at + lifetime + 1);
    if (now <= at + 12000 && (!group || room.game)) next = Math.min(next, at + 12001);
  }
  if (draw) {
    next = Math.min(next, nextDrawFrame(room, now));
  } else if (group) {
    const game = room.game;
    if (game && game.phase !== 'end') {
      next = Math.min(next, game.deadline);
      if (game.phase === 'pick' || game.phase === 'deal') next = Math.min(next, now + 50);
    }
  } else if (room.away < 0) {
    // Rift/Skyspell use absolute deadlines. Sunfall/Heist advance on elapsed
    // time and publish visible frames at their own fixed intervals.
    if (room.state.phase === 'play') next = Math.min(next, now + 50);
    else if (room.state.until) next = Math.min(next, room.state.until);
  }
  return {expires, available, next};
}

export function createSqliteRooms(db, { clock = Date.now, pollMs = 50 } = {}) {
  if (!Number.isInteger(pollMs) || pollMs < 1 || pollMs > 1000) throw Error('Invalid room poll interval.');
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS game_rooms (
      game TEXT NOT NULL, code TEXT NOT NULL, body BLOB NOT NULL,
      expires INTEGER NOT NULL, available INTEGER NOT NULL, wake INTEGER NOT NULL,
      PRIMARY KEY(game,code)
    );
    CREATE INDEX IF NOT EXISTS game_expiry ON game_rooms(expires);
    CREATE INDEX IF NOT EXISTS game_queue ON game_rooms(game,available);
    CREATE TABLE IF NOT EXISTS game_visits (
      game TEXT NOT NULL, address TEXT NOT NULL, n INTEGER NOT NULL,
      expires INTEGER NOT NULL, PRIMARY KEY(game,address)
    );
    CREATE INDEX IF NOT EXISTS game_visits_expiry ON game_visits(expires);
  `);
  const query = sql => db.prepare(sql);
  const read = query('SELECT body,wake FROM game_rooms WHERE game=? AND code=?');
  const first = query('SELECT body,wake FROM game_rooms WHERE game=? AND available>? ORDER BY rowid LIMIT 1');
  // The two racing queues share the existing room table. Look only at
  // available lobbies and retain FIFO order within each mode.
  const drawQueue = query('SELECT body,wake FROM game_rooms WHERE game=? AND available>? ORDER BY rowid');
  function nextOpponent(game,now,sprint){
    if(game!=='draw')return first.get(game,now);
    for(const row of drawQueue.iterate(game,now)){
      if(!!deserialize(row.body).sprint===(sprint===true))return row;
    }
    return null;
  }
  const count = query('SELECT count(*) AS n FROM game_rooms WHERE game=?');
  const taken = query('SELECT 1 FROM game_rooms WHERE game=? AND code=?');
  const save = query(`INSERT INTO game_rooms(game,code,body,expires,available,wake) VALUES(?,?,?,?,?,?)
    ON CONFLICT(game,code) DO UPDATE SET body=excluded.body,expires=excluded.expires,
    available=excluded.available,wake=excluded.wake`);
  const remove = query('DELETE FROM game_rooms WHERE game=? AND code=?');
  const visits = query('SELECT n,expires FROM game_visits WHERE game=? AND address=?');
  const admit = query('INSERT OR REPLACE INTO game_visits(game,address,n,expires) VALUES(?,?,?,?)');
  const clearRooms = query('DELETE FROM game_rooms WHERE expires<=?');
  const clearVisits = query('DELETE FROM game_visits WHERE expires<=?');

  function transaction(run) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = run(clock());
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return new Map(games.map(([name, factory, capacity, rules]) => {
    const group = name === 'body' || name === 'mine' || name === 'draw';
    function persist(room, now) {
      const {expires, available, next} = timing(room, group, now, name === 'draw');
      save.run(name, room.code, serialize(room), expires, available, next);
    }
    function roomAt(code) {
      if (typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code)) return read.get(name, code);
    }

    // Work on a single room per request. BEGIN IMMEDIATE serialises selection
    // and seat assignment, including simultaneous quick-match requests.
    function execute(now, data, address, waiter) {
      const entering = !waiter && ['create','join','quick'].includes(data.action);
      const opening = entering && data.action !== 'join';
      const storage = {
        rooms: new Map(), visits: new Map(),
        taken: code => !!taken.get(name, code),
        watch(seat) {
          seat.watcher = randomUUID();
          return { [pending]: seat.watcher };
        }
      };
      if (entering) {
        clearRooms.run(now);
        clearVisits.run(now);
        const prior = visits.get(name, address);
        if (prior) storage.visits.set(address, group
          ? {n: prior.n, until: prior.expires}
          : {count: prior.n, reset: prior.expires});
      }
      const record = opening
        ? (data.action === 'quick' ? nextOpponent(name, now, data.sprint) : null)
        : roomAt(data.code);
      const room = record ? deserialize(record.body) : null;
      if (room) storage.rooms.set(room.code, room);
      const slots = opening && !room ? capacity - count.get(name).n : capacity;
      const arena = factory({clock: () => now, capacity: slots, rules, storage});
      if (room) arena.tick();
      let result;
      if (waiter) {
        result = project(storage.rooms.get(data.code), arena, data, waiter, now);
      } else {
        // Expected rejections still consume admission credits and may expire
        // a seat. Internal errors roll the whole command back.
        try {
          result = arena.handle(data, address);
        } catch (error) {
          if (!Number.isInteger(error.status)) throw error;
          result = { error };
        }
        if (entering) {
          const hit = storage.visits.get(address);
          if (hit) admit.run(name, address, group ? hit.n : hit.count, group ? hit.until : hit.reset);
        }
      }
      if (room && !storage.rooms.has(room.code)) remove.run(name, room.code);
      for (const current of storage.rooms.values()) persist(current, now);
      return result;
    }

    function project(room, arena, data, waiter, now) {
      if (!room) return {closed:true};
      const index = room.seats.findIndex(s => s.secret && s.secret === data.secret);
      if (index === -1) return {closed:true};
      if (room.seats[index].watcher !== waiter.token) {
        return group ? {superseded:true} : {closed:true, superseded:true};
      }
      if (room.version !== data.version || now >= waiter.until || performance.now() >= waiter.deadline) {
        return arena.snapshot(room, index);
      }
      return pending;
    }

    function watch(data, token, res, now) {
      const waiter = {token, until:now + heartbeat, deadline:performance.now() + heartbeat};
      return new Promise((resolve, reject) => {
        let timer;
        function close() { finish(null); }
        function finish(value, error) {
          clearTimeout(timer);
          res?.removeListener('close', close);
          if (error) reject(error);
          else resolve(value);
        }
        function poll() {
          if (res?.destroyed) return close();
          try {
            const record = roomAt(data.code);
            if (!record) return finish({closed:true});
            const at = clock();
            let value;
            if (record.wake <= at) {
              // Re-read after acquiring the lock. Another worker may already
              // have advanced this room or accepted an input since the read.
              value = transaction(t => execute(t, data, null, waiter));
            } else {
              const arena = factory({clock: () => at, rules, storage:{}});
              value = project(deserialize(record.body), arena, data, waiter, at);
            }
            if (value !== pending) return finish(value);
            timer = setTimeout(poll, pollMs);
          } catch (error) {
            finish(null, error);
          }
        }
        if (res?.destroyed) return close();
        res?.once('close', close);
        timer = setTimeout(poll, pollMs);
      });
    }

    async function handle(data, address, res) {
      const result = transaction(now => execute(now, data, address ?? '', null));
      if (result?.error) throw result.error;
      if (result?.[pending]) return watch(data, result[pending], res, clock());
      return result;
    }
    return [name, {handle}];
  }));
}
