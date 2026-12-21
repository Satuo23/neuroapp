// Private operator tool. Run in a trusted, unrecorded hosting terminal after
// independently verifying ownership. Never expose this through an HTTP route.
import {createHash, randomBytes} from 'node:crypto';
import {fstatSync, lstatSync, realpathSync} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';
import {createInterface} from 'node:readline/promises';
import {DatabaseSync} from 'node:sqlite';
import {isatty} from 'node:tty';

function openTraining(directory) {
  const dir = path.resolve(directory);
  const file = path.join(dir, 'training.sqlite');
  const folder = lstatSync(dir, {throwIfNoEntry:false});
  const data = lstatSync(file, {throwIfNoEntry:false});
  if (!folder?.isDirectory() || !data?.isFile() || data.nlink !== 1 ||
      realpathSync(dir) !== dir || /\/(public_html|www|htdocs|httpdocs|public|assets|credits)(\/|$)/i.test(dir) ||
      folder.uid !== process.getuid() || data.uid !== process.getuid() ||
      (folder.mode & 0o022) || (data.mode & 0o077)) {
    throw Error('Expected an existing private training database.');
  }
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
    // Fail closed on a different service, backup format, or unupgraded schema.
    for (const sql of [
      'SELECT id,name,salt,hash FROM users LIMIT 0',
      'SELECT owner,id,at,body FROM sessions LIMIT 0',
      'SELECT owner,key,body,revision FROM prefs LIMIT 0',
      'SELECT owner,code FROM recovery LIMIT 0',
      'SELECT owner,code,expires FROM support_recovery LIMIT 0'
    ]) db.prepare(sql).all();
    const fk = db.prepare('PRAGMA foreign_key_list(support_recovery)').get();
    if (fk?.table !== 'users' || fk.from !== 'owner' || fk.to !== 'id' || fk.on_delete !== 'CASCADE')
      throw Error('Unexpected schema.');
    return db;
  } catch {
    db.close();
    throw Error('Expected the current Cereora training schema.');
  }
}

export async function issueRecovery(directory, input, output) {
  if (!input.isTTY || !output.isTTY) throw Error('Use a private interactive terminal.');
  const db = openTraining(directory);
  const prompt = createInterface({input, output, terminal:true, historySize:0});
  try {
    const name = (await prompt.question('Player username: ')).trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name)) throw Error('Invalid username.');
    const player = db.prepare('SELECT id,salt FROM users WHERE name=?').get(name);
    if (!player) throw Error('No such player in this database.');
    output.write('Confirm ownership through independent evidence already linked to this player.\n' +
      'A username or receipt alone is insufficient. Cancel if unsure.\n' +
      'This replaces any previous support code. The saved backup code remains valid until reset.\n');
    const confirmation = await prompt.question('If verified, type VERIFIED ' + name + ' to continue: ');
    if (confirmation !== 'VERIFIED ' + name) throw Error('Confirmation declined.');
    const code = randomBytes(24).toString('base64url');
    const digest = createHash('sha256').update(code).digest('hex');
    // Bind approval to the original account and password generation, even if
    // the same username was re-registered while the prompt was open.
    const result = db.prepare(`
      INSERT INTO support_recovery(owner,code,expires)
      SELECT id,?,? FROM users WHERE id=? AND name=? AND salt=?
      ON CONFLICT(owner) DO UPDATE SET code=excluded.code, expires=excluded.expires
    `).run(digest, Date.now()+15*60*1000, player.id, name, player.salt);
    if (result.changes !== 1) throw Error('Account changed during verification.');
    output.write('One-time code for ' + name + ' (expires in 15 minutes)\n' + code +
      '\nUse Forgot password. Keep this terminal private and clear its scrollback.\n');
  } finally {
    prompt.close();
    db.close();
  }
}

if (import.meta.main) {
  process.umask(0o077);
  if (process.argv.length !== 2 || ![0,1,2].every(fd=>isatty(fd) && fstatSync(fd).rdev===fstatSync(0).rdev)) {
    console.error('Run without arguments in a private terminal. Redirection is disabled.');
    process.exitCode = 1;
  } else {
    const dir = process.env.DATA_DIR || path.join(homedir(),'cereora-service','data');
    try {
      await issueRecovery(dir,process.stdin,process.stdout);
    } catch (error) {
      console.error(error.code ? 'Cannot issue a code. Check the database and terminal.' : error.message);
      process.exitCode = 1;
    }
  }
}
