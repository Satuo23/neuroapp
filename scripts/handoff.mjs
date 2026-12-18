// One-way handoff. Run before the sole source worker starts, with writes stopped.
// The destination must not create a blank DB. Remove the shared key after acknowledgement.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';
import { createHash, createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv } from 'node:crypto';

const target = 'https://cereora.com/cereora-runtime/transfer-in';
const limit = 32 * 1024 * 1024;
const receiptName = '.handoff-receipt.json';
const schema = {
  users: 'id name salt hash', sessions: 'owner id at body', prefs: 'owner key body revision',
  logins: 'token owner expires', attempts: 'key n expires', recovery: 'owner code',
  customers: 'owner mode customer', subscriptions: 'id customer status until price updated',
  stripe_events: 'id created'
};
function requireOk(value) { if (!value) throw Error('Handoff check failed.'); }
const hex = (v, n) => typeof v === 'string' && v.length === n && /^[0-9a-f]+$/i.test(v);
const hash = data => createHash('sha256').update(data).digest('hex');
const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });
const random = n => randomBytes(n).toString('hex');
function keys(keyHex) {
  requireOk(hex(keyHex, 64));
  const secret = Buffer.from(keyHex, 'hex');
  const mac = (label, body) => createHmac('sha256', secret)
    .update(target + '\nv1\n' + label + '\n').update(body).digest('hex');
  const check = (label, body, tag) => requireOk(hex(tag, 64) &&
    timingSafeEqual(Buffer.from(mac(label, body), 'hex'), Buffer.from(tag, 'hex')));
  return { mac, check, encryption: Buffer.from(mac('aes-256-gcm', ''), 'hex') };
}
function inspect(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
    requireOk(db.prepare('PRAGMA integrity_check(1)').get()?.integrity_check === 'ok');
    requireOk(!db.prepare('PRAGMA foreign_key_check').get());
    const table = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?");
    const counts = {};
    for (const [name, required] of Object.entries(schema)) {
      requireOk(table.get(name));
      const columns = db.prepare('PRAGMA table_info(' + name + ')').all().map(c => c.name);
      requireOk(required.split(' ').every(column => columns.includes(column)));
      counts[name] = db.prepare('SELECT count(*) AS n FROM ' + name).get().n;
    }
    return counts;
  } finally { db.close(); }
}
const signed = (k, data) => ({ data, proof: k.mac('response', JSON.stringify(data)) });
function verified(k, body) {
  const {data, proof} = JSON.parse(body);
  k.check('response', JSON.stringify(data), proof);
  return data;
}
async function bounded(stream, max) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.byteLength;
    requireOk(total <= max);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

export async function sendSnapshot(dataDir, keyHex) {
  let tmp;
  try {
    const k = keys(keyHex);
    const signal = AbortSignal.timeout(30000);
    const hello = {id: random(16), at: Date.now()};
    async function post(meta, body) {
      const reply = await fetch(target, {
        method: 'POST', redirect: 'error', signal, credentials: 'omit',
        headers: { 'Content-Type': 'application/octet-stream',
          'X-Cereora-Meta': meta, 'X-Cereora-Proof': k.mac('request', meta) },
        body
      });
      requireOk(reply.status === 200 && !reply.redirected);
      const result = verified(k, (await bounded(reply.body, 4096)).toString('utf8'));
      requireOk(result.id === hello.id && result.at === hello.at);
      return result;
    }
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const ready = await post(encode(hello), Buffer.alloc(0));
    k.check('challenge', JSON.stringify(hello), ready.challenge);
    const source = path.join(dataDir, 'training.sqlite');
    requireOk(stat(source)?.isFile() && stat(source).size <= limit);
    tmp = fs.mkdtempSync(path.join(dataDir, '.snapshot-'));
    const file = path.join(tmp, 'training.sqlite');
    const db = new DatabaseSync(source, { readOnly: true });
    try { await backup(db, file); } finally { db.close(); }
    requireOk(stat(file).size <= limit);
    const counts = inspect(file);
    const bytes = fs.readFileSync(file);
    const summary = { ...hello, sha256: hash(bytes), bytes: bytes.length };
    const iv = randomBytes(12);
    const meta = encode({ ...summary, iv: iv.toString('hex'), challenge: ready.challenge });
    const cipher = createCipheriv('aes-256-gcm', k.encryption, iv);
    cipher.setAAD(Buffer.from(meta));
    const body = Buffer.concat([cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
    const receipt = await post(meta, body);
    const expected = { ...summary, ...counts };
    for (const [name, value] of Object.entries(expected)) requireOk(receipt[name] === value);
    return expected;
  } catch {
    throw Error('Snapshot transfer unconfirmed. Keep source writes stopped and check the private receipt.');
  } finally {
    if (tmp) fs.rmSync(tmp, { force: true, recursive: true });
  }
}

function privateParent(dest) {
  requireOk(path.isAbsolute(dest) && dest === path.resolve(dest));
  const parent = path.dirname(dest);
  const s = stat(parent);
  requireOk(s?.isDirectory() && s.uid === process.getuid() && !(s.mode & 0o077) &&
    fs.realpathSync(parent) === parent && !/\/(?:www|htdocs|public_html|public|httpdocs)(?:\/|$)/i.test(dest));
}
function install(k, dest, summary, bytes) {
  // Serialize competing Passenger workers with an exclusive sibling directory.
  const lock = dest + '.handoff-lock';
  fs.mkdirSync(lock, {mode: 0o700});
  try {
    const file = path.join(dest, 'training.sqlite');
    if (stat(dest)) {
      const stored = path.join(dest, receiptName);
      requireOk(stat(dest).isDirectory() && stat(file)?.isFile() &&
        stat(stored)?.isFile() && stat(stored).size < 4096);
      const old = verified(k, fs.readFileSync(stored, 'utf8'));
      // Never replace the live database, even if it has received new records.
      requireOk(old.sha256 === summary.sha256 && old.bytes === summary.bytes);
      return signed(k, { ...old, ...summary });
    }
    const stage = fs.mkdtempSync(path.join(lock, 'incoming-'));
    const incoming = path.join(stage, 'training.sqlite');
    fs.writeFileSync(incoming, bytes, { mode: 0o600, flag: 'wx', flush: true });
    requireOk(hash(fs.readFileSync(incoming)) === summary.sha256);
    const result = signed(k, { ...summary, ...inspect(incoming) });
    fs.writeFileSync(path.join(stage, receiptName), JSON.stringify(result),
      { mode: 0o600, flag: 'wx', flush: true });
    requireOk(!stat(dest));
    fs.renameSync(stage, dest);
    return result;
  } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}

// Mount only on the exact transfer-in route, before any generic request parser.
export async function receiveSnapshot(req, res, keyHex, destinationDirectory) {
  const respond = (status, body) => {
    res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(body));
  };
  try {
    const k = keys(keyHex);
    const meta = req.headers['x-cereora-meta'];
    requireOk(req.method === 'POST' && req.headers['content-type'] === 'application/octet-stream' &&
      typeof meta === 'string' && meta.length <= 1024);
    k.check('request', meta, req.headers['x-cereora-proof']);
    const { id, at, sha256, bytes, iv, challenge } = JSON.parse(Buffer.from(meta, 'base64url'));
    requireOk(hex(id, 32) && Number.isSafeInteger(at) && Math.abs(Date.now()-at) <= 120000);
    privateParent(destinationDirectory);
    const hello = { id, at };
    if (challenge === undefined) {
      requireOk(req.headers['content-length'] === '0');
      return respond(200, signed(k, { ...hello, challenge: k.mac('challenge', JSON.stringify(hello)) }));
    }
    k.check('challenge', JSON.stringify(hello), challenge);
    requireOk(hex(sha256, 64) && hex(iv, 24) && Number.isSafeInteger(bytes) && bytes >= 512 &&
      bytes <= limit && req.headers['content-length'] === String(bytes + 16));
    const body = await bounded(req, bytes + 16);
    requireOk(body.length === bytes + 16);
    const cipher = createDecipheriv('aes-256-gcm', k.encryption, Buffer.from(iv, 'hex'));
    cipher.setAAD(Buffer.from(meta));
    cipher.setAuthTag(body.subarray(bytes));
    const plain = Buffer.concat([cipher.update(body.subarray(0,bytes)), cipher.final()]);
    requireOk(plain.length === bytes && hash(plain) === sha256);
    const result = install(k, destinationDirectory, { id, at, sha256, bytes }, plain);
    return respond(200, result);
  } catch {
    return respond(403, { error: 'Transfer refused.' });
  }
}
