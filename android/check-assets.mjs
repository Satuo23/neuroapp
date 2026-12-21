import { readFileSync, statSync } from 'node:fs';
import assert from 'node:assert/strict';
const data = readFileSync('offline-files.js', 'utf8');
const {core, extras} = JSON.parse(data.replace(/^self.offlineFiles = /,'').replace(/;\s*$/,''));
const files = [...core,...extras];
assert.equal(new Set(files).size, files.length);
for (const name of files) {
  assert(/^(assets\/|credits\/|index\.html$|manifest\.webmanifest$)/.test(name));
  assert(!name.includes('..') && !name.includes('\\'));
  assert(statSync(name).isFile());
}
const manifest = JSON.parse(readFileSync('manifest.webmanifest'));
assert.equal(manifest.short_name, 'Cereora');
for (const icon of manifest.icons) assert(files.includes(icon.src.replace(/^\.\//,'')));
console.log(files.length, 'public assets,', files.reduce((n,name)=>n+statSync(name).size,0), 'bytes');
export default files;
