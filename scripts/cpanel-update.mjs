// Install a private, standalone copy outside current/ and outside the document root.
// Cron: absolute/path/to/node /home/USER/cereora-service/cpanel-update.mjs /home/USER/cereora-service
// Keep DATA_DIR outside releases/ and use a stable Passenger launcher at the service root.
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const remote = 'https://github.com/Satuo23/neuroapp.git';
const branch = 'refs/heads/main';
const shaPattern = /^[0-9a-f]{40}$/;
const fail = message => { throw new Error(message); };
const info = name => fs.lstatSync(name, { throwIfNoEntry: false });
process.umask(0o077);

function directory(dir, create = true) {
  if (create && !info(dir)) fs.mkdirSync(dir, { mode: 0o700 });
  const s = info(dir);
  if (!s?.isDirectory() || s.uid !== process.getuid() || (s.mode & 0o022))
    fail('Expected an owner-controlled directory at ' + dir);
  return dir;
}

// Only prune a release created here and still byte-for-byte unchanged. Never scan
// unrelated release folders, follow links or assume the oldest folder can go.
const marker = '.cereora-auto-release-v1';
function fingerprint(base) {
  const hash = createHash('sha256');
  const device = info(base).dev;
  function visit(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (dir === base && name === marker) continue;
      const target = path.join(dir, name);
      const s = info(target);
      if (s.uid !== process.getuid() || s.dev !== device ||
          /^(?:private|data|backups)$|\.(?:sqlite3?|db)(?:[-.].*)?$/i.test(name))
        fail('Unexpected private data or ownership in release.');
      hash.update(path.relative(base, target) + '\0');
      if (s.isDirectory()) {
        hash.update('dir\0');
        visit(target);
      } else if (s.isFile() && s.nlink === 1) {
        hash.update('file:' + s.size + '\0').update(fs.readFileSync(target));
      } else fail('Unexpected link or special file in release.');
    }
  }
  visit(base);
  return hash.digest('hex');
}

function prune(releases, active, sha) {
  const seen = new Set();
  for (let id = sha; id && shaPattern.test(id) && !seen.has(id);) {
    seen.add(id);
    const dir = path.join(releases, id);
    const folder = info(dir);
    if (!folder?.isDirectory() || folder.uid !== process.getuid() || folder.mode & 0o077) return;
    const file = path.join(dir, marker);
    const s = info(file);
    if (!s?.isFile() || s.nlink !== 1 || s.uid !== folder.uid || s.size > 512 || s.mode & 0o077) return;
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (record.sha !== id || record.inode !== folder.ino || record.device !== folder.dev ||
        (record.previous !== null && !shaPattern.test(record.previous))) return;
    if (seen.size > 4) {
      if (record.digest !== fingerprint(dir)) fail('An old release was modified. Preserving it.');
      if (active() !== sha || info(dir)?.ino !== folder.ino) fail('Release changed during cleanup.');
      fs.rmSync(dir, { recursive: true });
    }
    id = record.previous;
  }
}

function deploy() {
  if (Number(process.versions.node.split('.')[0]) < 24) fail('Use Node.js 24 or newer.');
  const arg = process.argv[2];
  if (!arg || !path.isAbsolute(arg) || process.argv.length !== 3)
    fail('Usage: node cpanel-update.mjs /home/USER/cereora-service');
  const root = fs.realpathSync(arg);
  const home = fs.realpathSync(homedir());
  if (!root.startsWith(home + '/') || /\/(public_html|www|htdocs|httpdocs|public)(\/|$)/i.test(root)
      || info(root).mode & 0o077)
    fail('Choose a private directory (chmod 700) inside your home, outside all web roots.');
  directory(root, false);
  const gitBin = ['/usr/local/cpanel/3rdparty/lib/path-bin/git', '/usr/local/cpanel/3rdparty/bin/git',
    '/usr/bin/git', '/usr/local/bin/git']
    .find(p => { try { fs.accessSync(p, fs.constants.X_OK); return true; } catch { return false; } });
  if (!gitBin) fail('Git executable not found.');
  const lock = path.join(root, '.update.lock');
  // Never guess that another update has expired. After a hard kill, inspect the lock manually.
  fs.mkdirSync(lock, { mode: 0o700 });
  try {
    const repo = path.join(root, '.source.git');
    const releases = directory(path.join(root, 'releases'));
    const tmp = directory(path.join(home, 'cereora-runtime','tmp'));
    const current = path.join(root, 'current');
    const restart = path.join(tmp, 'restart.txt');
    const env = {
      HOME: lock, TMPDIR: lock, LANG: 'C',
      PATH: [path.dirname(process.execPath), path.dirname(gitBin), '/usr/bin', '/bin'].join(':'),
      GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: 'https',
      GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_ATTR_NOSYSTEM: '1'
    };
    const run = (bin, args, cwd, vars, timeout = 240000) => execFileSync(bin, args, {
      cwd, env: vars, timeout,
      killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8'
    });
    const git = (...args) => run(gitBin, [
      '-c', 'core.hooksPath=/dev/null', '-c', 'http.followRedirects=false',
      '-c', 'http.sslVerify=true', '-c', 'credential.helper=', '-c', 'gc.auto=0',
      '-c', 'fetch.fsckObjects=true', ...args
    ], root, env);
    const source = (...args) => git('--git-dir=' + repo, ...args);
    function active() {
      if (!info(current)) return null;
      if (!info(current).isSymbolicLink()) fail('current must be a release symlink.');
      const dest = path.resolve(root, fs.readlinkSync(current));
      if (path.dirname(dest) !== releases || !shaPattern.test(path.basename(dest)))
        fail('Invalid current release link.');
      directory(dest, false);
      return path.basename(dest);
    }
    const previous = active();
    if (info(restart) && !info(restart).isFile()) fail('Unexpected Passenger restart file.');
    if (!info(repo)) git('init', '--quiet', '--bare', '--template=', repo);
    directory(repo, false);
    // No force flag. A local branch also prevents rewinds after an interrupted release.
    const first = !previous && !info(path.join(repo, 'refs', 'heads', 'main')) && !info(path.join(repo, 'packed-refs'));
    source('fetch', '--quiet', '--no-tags', '--no-recurse-submodules',
      ...(first ? ['--depth=1'] : []), remote, branch + ':' + branch);
    const sha = source('rev-parse', '--verify', branch + '^{commit}').trim();
    if (!shaPattern.test(sha)) fail('Invalid main revision.');
    if (sha === previous) return;
    if (previous) source('merge-base', '--is-ancestor', previous, sha);
    const destination = path.join(releases, sha);
    if (info(destination)) fail('Release directory already exists. Inspect it before retrying.');
    const files = source('ls-tree', '-r', '-z', sha).split('\0').filter(Boolean);
    if (!files.length || files.some(item => !/^100(644|755) blob [0-9a-f]{40}\t/.test(item)))
      fail('Release contains a symlink, submodule or unexpected file type.');

    const stage = directory(path.join(lock, 'candidate'));
    source('--work-tree=' + stage, 'read-tree', sha);
    source('--work-tree=' + stage, 'checkout-index', '--all', '--prefix=' + stage + '/');
    // No inherited production environment or live data path. Tests use disposable fixtures.
    const testEnv = { PATH: env.PATH, HOME: lock, TMPDIR: lock, LANG: 'C',
      NF_BILLING_MODE: 'preview', DATA_DIR: path.join(lock, 'test-data') };
    const deadline = Date.now() + 120000;
    const node = (...args) => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) fail('Release checks exceeded two minutes.');
      run(process.execPath, args, stage, testEnv, remaining);
    };
    for (const file of ['server.mjs', 'commerce.mjs', 'mine.mjs', 'rift.mjs', 'sqlite-rooms.mjs', 'scripts/cpanel-app.cjs'])
      node('--check', file);
    node('scripts/update-offline.mjs', '--check');
    node('--test', '--test-concurrency=1', '--test-timeout=90000');

    const folder = info(stage);
    fs.writeFileSync(path.join(stage, marker), JSON.stringify({
      sha, previous, inode: folder.ino, device: folder.dev, digest: fingerprint(stage)
    }), { flag: 'wx', mode: 0o600 });
    const head = source('ls-remote', '--refs', '--exit-code', remote, branch).trim();
    if (head !== sha + '\t' + branch || active() !== previous)
      fail('main or current changed during verification. The next run will retry.');
    const next = path.join(lock, 'next');
    const signal = path.join(lock, 'restart.txt');
    fs.symlinkSync('releases/' + sha, next);
    fs.writeFileSync(signal, sha + '\n', { flag: 'wx', mode: 0o600 });
    fs.renameSync(stage, destination);
    let switched = false;
    try {
      fs.renameSync(next, current);
      switched = true;
      fs.renameSync(signal, restart);
    } catch (error) {
      if (switched) {
        if (previous) {
          fs.symlinkSync('releases/' + previous, next);
          fs.renameSync(next, current);
        } else fs.unlinkSync(current);
      }
      fs.renameSync(destination, stage);
      throw error;
    }
    console.log('Activated ' + sha + ' and requested a Passenger restart.');
    try { prune(releases, active, sha); } catch (error) {
      console.warn('Release active, automatic cleanup stopped. ' + error.message.split('\n')[0]);
    }
  } finally {
    fs.rmSync(lock, { recursive: true, force: true });
  }
}

try { deploy(); } catch (error) {
  // Never print arbitrary build output or application data to cron mail.
  console.error('Cereora update failed. ' + error.message.split('\n')[0]);
  process.exitCode = 1;
}
