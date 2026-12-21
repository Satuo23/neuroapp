import {randomBytes, randomInt} from 'node:crypto';
import {lobby, start, advance, move} from './assets/body/rules.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roomCode = () => Array.from({length:6}, () => alphabet[randomInt(alphabet.length)]).join('');
const present = seat => !!seat.secret && !seat.away;
function fail(status, message) {
  throw Object.assign(Error(message), {status});
}

// Compatible with the arcade's in-memory long polls and shared SQLite workers.
// The public game state contains only robot controls, public scores and votes.
// Credentials and live watch handles are stored separately in room.seats.
export function createBody({clock = Date.now, capacity = 80, storage} = {}) {
  const rooms = storage?.rooms ?? new Map();
  const visits = storage?.visits ?? new Map();

  function snapshot(room, side) {
    return {
      now:clock(), code:room.code, version:room.version, side, public:room.quick,
      host:room.seats.findIndex(present),
      state:room.game ? structuredClone(room.game) : lobby(room.seats.length),
    };
  }
  function publish(room) {
    room.version++;
    room.seats.forEach((seat, i) => seat.send?.(snapshot(room, i)));
  }
  function close(room) {
    rooms.delete(room.code);
    for (const seat of room.seats) seat.send?.({closed:true});
  }
  function begin(room, now) {
    const match = (room.game?.match ?? 0) + 1;
    room.game = start(now, match, room.seats.length, (match - 1) % 4);
    room.seats.forEach((seat, i) => {room.game.players[i].bot = !present(seat)});
    room.active = now;
  }
  function rematch(room, now) {
    if (room.game?.phase !== 'end' || !room.seats.some(present) ||
        room.seats.some((seat, i) => present(seat) && !room.game.votes.includes(i))) return false;
    begin(room, now);
    return true;
  }
  function remove(room, side) {
    const seat = room.seats[side];
    seat.send?.({closed:true});
    seat.secret = null;
    // Before launch the next pilot can inherit the host seat. Afterwards the
    // seat order is permanent, even across rematches with fewer pilots.
    if (room.game) room.game.players[side].bot = true;
    else room.seats.splice(side, 1);
  }
  function update(room, now) {
    if (now - room.active > 480000) return close(room);
    let changed = false;
    const g = room.game;
    if (g) {
      // Catch up to each disconnect in order. A sleeping worker must not
      // retroactively let a bot answer beats from before the pilot left.
      const away = room.seats.filter(s => present(s) && now - s.last > 12000);
      for (const seat of away.sort((a, b) => a.last - b.last)) {
        advance(g, seat.last + 12000);
        seat.away = true;
        g.players[room.seats.indexOf(seat)].bot = true;
        changed = true;
      }
      if (advance(g, now)) changed = true;
    }
    for (let i = room.seats.length - 1; i >= 0; i--) {
      const seat = room.seats[i];
      if (seat.secret && now - seat.last > (g ? 35000 : 25000)) {
        remove(room, i);
        changed = true;
      }
    }
    if (!room.seats.some(s => s.secret)) return close(room);
    if (rematch(room, now) || changed) publish(room);
    room.seats.forEach((s, i) => {
      if (s.send && now >= s.due) s.send(snapshot(room, i));
    });
  }
  function tick() {
    const now = clock();
    for (const room of rooms.values()) update(room, now);
    for (const [address, hit] of visits) if (now >= hit.until) visits.delete(address);
  }
  function enter(data, address, now) {
    let hit = visits.get(address);
    if (!hit || now >= hit.until) visits.set(address, hit = {n:0, until:now + 60000});
    if (++hit.n > 90) fail(429, 'Please wait a minute before opening another room.');
    let room;
    if (data.action === 'join') {
      room = rooms.get(data.code);
      if (room && !storage) update(room, now);
      if (!room || !rooms.has(data.code) || room.quick) fail(404, 'Check the code or ask for a new invitation.');
      if (room.game) fail(409, 'This crew has already launched.');
      if (room.seats.length >= 4) fail(409, 'All four seats are taken.');
    } else if (data.action === 'quick') {
      room = [...rooms.values()].find(r => r.quick && !r.game && r.seats.length === 1 &&
        now - r.seats[0].last < 8000);
    }
    if (!room) {
      if (rooms.size >= capacity) fail(503, 'All bridges are busy. Try again shortly.');
      let code;
      do {code = roomCode()} while (rooms.has(code) || storage?.taken(code));
      room = {code, quick:data.action === 'quick', active:now, version:0, seats:[], game:null};
      rooms.set(code, room);
    }
    const secret = randomBytes(24).toString('hex');
    const side = room.seats.push({secret, last:now, bucket:32}) - 1;
    room.active = now;
    if (room.quick && side === 1) begin(room, now);
    publish(room);
    return {...snapshot(room, side), secret};
  }
  function watch(seat, now, res) {
    if (storage) return storage.watch(seat);
    seat.send?.({superseded:true});
    return new Promise(resolve => {
      function send(result) {
        if (seat.send === send) seat.send = null;
        res?.removeListener('close', cancel);
        resolve(result);
      }
      const cancel = () => send(null);
      if (res?.destroyed) return cancel();
      seat.send = send;
      seat.due = now + 4000;
      res?.once('close', cancel);
    });
  }
  function handle(data, address, res) {
    const now = clock();
    if (['create','join','quick'].includes(data.action)) return enter(data, address, now);
    const room = rooms.get(data.code);
    if (room && !storage) update(room, now);
    if (!rooms.has(data.code)) {
      if (data.action === 'watch') return {closed:true};
      fail(410, 'That crew has disbanded.');
    }
    const side = room.seats.findIndex(s => s.secret && s.secret === data.secret);
    if (side < 0) fail(403, 'Your seat has expired.');
    const seat = room.seats[side];
    seat.bucket = Math.min(32, seat.bucket + Math.max(0, now - seat.last) * .035);
    if (seat.bucket < 1) fail(429, 'Slow down for a second.');
    seat.bucket--;
    seat.last = now;
    if (data.action === 'leave') {
      remove(room, side);
      if (!room.seats.some(s => s.secret)) close(room);
      else {
        rematch(room, now);
        publish(room);
      }
      return {closed:true};
    }
    if (seat.away) {
      seat.away = false;
      room.game.players[side].bot = false;
      publish(room);
    }
    if (data.action === 'watch' && data.version === room.version) return watch(seat, now, res);
    const g = room.game;
    if (!g) {
      if (data.action === 'start' && !room.quick && side === 0 && room.seats.length >= 2) {
        begin(room, now);
        publish(room);
      }
    } else if (data.action === 'move' && move(g, side, data, now)) {
      publish(room);
    } else if (data.action === 'again' && data.match === g.match &&
               g.phase === 'end' && !g.votes.includes(side)) {
      g.votes.push(side);
      rematch(room, now);
      publish(room);
    }
    return snapshot(room, side);
  }
  return storage ? {handle, tick, snapshot} : {handle, tick};
}
