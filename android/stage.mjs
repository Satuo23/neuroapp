// Build the phone edition from the audited public files only. Never edit the web app in place.
import files from './check-assets.mjs';
import {copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import assert from 'node:assert/strict';
const out='android/app/build/generated/arcade';
const read=p=>readFileSync(p,'utf8');
const write=(p,v)=>writeFileSync(join(out,p),v);
rmSync(out,{recursive:true,force:true});
for(const file of files) {
  mkdirSync(join(out,dirname(file)),{recursive:true});
  copyFileSync(file,join(out,file));
}
function adapt(file,changes) {
  let code=read(file);
  for(const [target,replacement] of changes) {
    assert(code.search(target)!==-1,'Review Android integration in '+file+' for '+target);
    code=code.replace(target,()=>replacement);
  }
  write(file,code);
}
write('assets/modules/plans.js',read('android/play/access.js'));
write('assets/modules/pulse.js','export function pulse() {}\n');
write('assets/install.js',`globalThis.NeuroforgeInstall={offlineSupported:false,connectOffline(){},sync(){}};
globalThis.cereoraExport=(format,content)=>{
  if(!globalThis.CereoraSave)throw Error("Update Android System WebView to export files.");
  globalThis.CereoraSave.postMessage(format+"\\n"+content);
};`);
const privacy=read('android/play/privacy.html').trim();
assert(!/[\x60$]/.test(privacy));
adapt('assets/accounts.js',[
  [/<h3>Usage counts<\/h3>[\s\S]*?<h3>Your training data<\/h3>/,privacy+'<h3>Your training data</h3>'],
  [/<p>Stripe handles[\s\S]*?<\/p>/,'<p>Any existing billing records are held separately from training data.</p>'],
  [/const link=document.createElement\("a"\);[\s\S]*?note.textContent="Download prepared[^"]*";/,
    'globalThis.cereoraExport("json",JSON.stringify(data,null,2));\n        note.textContent="Choose a private location for your copy.";'],
  [/const state=await request\("me"\);/,'if(navigator.onLine===false)throw Error("Offline");\n      const state=await request("me");']
]);
adapt('assets/modules/app.js',[
  [/\$\{active==="home"\?\x60<a class="arc-offer".*?\x60:""\}/,''],
  [/<button class="arc-install"[^\n]+<\/button>/,''],
  [/Manage Cereora Pro|Unlock advanced training comparisons with Pro →/,'View comparison access →'],
  [/const a = document.createElement\("a"\);\s*a.href = URL.createObjectURL\(new Blob\(\[content\][\s\S]*?1000\);/,
    'try { globalThis.cereoraExport("csv",content); } catch(error) { toast(error.message); }'],
  [/Reconnect to see membership options\./,'Reconnect to check your access.']
]);
for (const file of files.filter(name=>name.endsWith('.js'))) {
  const original=read(join(out,file));
  const code=original.replaceAll("this browser","this app")
    .replaceAll("Explore Pro","View access")
    .replaceAll("Continue with Pro","View account access")
    .replaceAll("or open Cereora in your browser","or check your device volume")
    .replaceAll("Check browser storage.","Check device storage.");
  if (original!==code) write(file,code);
  assert(!/checkout\.stripe\.com|billing\.stripe\.com|data-payment=|data-plan="(annual|monthly)"|data-interest=|serviceWorker\.register\(/.test(code),
    'Storefront or service worker found in '+file);
}
write('assets/modules/pricing.js','// No storefront in this edition.\n');
console.log('Staged Android edition, with checkout and web installation disabled.');
