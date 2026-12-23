import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {drawInvite} from '../assets/draw/invite.js';
import {invitation} from '../assets/modules/multiplayer-rooms.js';
import {retiredSource} from '../scripts/source-cutover.mjs';

function capture(t){
  let handler;
  t.mock.method(http,'createServer',fn=>{handler=fn;return {listen(){}};});
  return async(url,method='GET',host='cereora.com')=>{
    const response={headers:{},setHeader(k,v){this.headers[k]=v;},
      writeHead(status,h){this.status=status;Object.assign(this.headers,h);},
      end(body){this.body=body?.toString();}};
    await handler({url,method,headers:{host}},response);
    return response;
  };
}

test('retired source redirects visitors and rejects writes even on a replacement disk',async t=>{
  const call=capture(t);
  await retiredSource('/unused',0);
  const visit=await call('/');
  assert.equal(visit.status,302);
  assert.equal(visit.headers.Location,'https://cereora.com/');
  assert.equal((await call('/api/me')).status,503);
  assert.equal((await call('/api/session','POST')).status,503);
  assert.equal((await call('/','POST')).status,503);
});

test('managed launcher requires an existing database and serves only the destination origin',async t=>{
  const home=fs.mkdtempSync(path.join(tmpdir(),'cereora-runtime-'));
  const oldMask=process.umask();
  const keys=['PUBLIC_ORIGIN','CEREORA_CPANEL','NF_SQLITE_ROOMS','RENDER_EXTERNAL_HOSTNAME','DATA_DIR'];
  const original=new Map(keys.map(k=>[k,process.env[k]]));
  t.after(()=>{
    process.umask(oldMask);
    for(const [key,value] of original)if(value===undefined)delete process.env[key];else process.env[key]=value;
    fs.rmSync(home,{recursive:true,force:true});
  });
  const app=path.join(home,'cereora-runtime','app.cjs');
  const service=path.join(home,'cereora-service');
  const file=path.join(service,'data','training.sqlite');
  fs.mkdirSync(path.dirname(app));
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.copyFileSync(new URL('../scripts/cpanel-app.cjs',import.meta.url),app);
  fs.symlinkSync(fileURLToPath(new URL('../',import.meta.url)),path.join(service,'current'),'dir');
  const call=capture(t);
  t.mock.method(console,'error',()=>{});
  await import(pathToFileURL(app));
  assert.equal((await call('/')).status,503);
  assert.equal(fs.existsSync(file),false);
  const seed=new DatabaseSync(file);
  seed.exec('CREATE TABLE example(id INTEGER);');
  seed.close();
  const status=await call('/cereora-runtime/status');
  assert.equal(status.status,200);
  assert.equal(JSON.parse(status.body).mode,'live');
  const account=await call('/api/me');
  assert.equal(account.status,200);
  assert.equal(account.headers['Cache-Control'],'no-store');
  const identity=await call('/api/me?identity=1');
  assert.equal(identity.headers['Cache-Control'],'no-store');
  assert.equal(identity.headers['Content-Length'],Buffer.byteLength(identity.body));
  assert.deepEqual(JSON.parse(identity.body),{user:null});
  assert.equal((await call('/cereora-runtime/api/me')).status,200);

  const policy='Content-Security-Policy';
  const homePage=await call('/');
  const csp=homePage.headers[policy];
  assert.equal(homePage.status,200);
  assert.equal((await call('/cereora-runtime/index.html','HEAD')).headers[policy],csp);
  assert.equal(homePage.headers['X-Frame-Options'],'DENY');
  const sources=(name,policyValue=csp)=>policyValue.split('; ').find(rule=>rule.startsWith(name+' '))?.split(' ').slice(1);
  assert.deepEqual(sources('script-src'),["'self'",'https://js.stripe.com','https://*.js.stripe.com','https://checkout.stripe.com']);
  assert.deepEqual(sources('worker-src'),["'self'"]);
  assert.deepEqual(sources('frame-ancestors'),["'none'"]);
  assert.deepEqual(sources('form-action'),["'self'"]);
  for(const site of ['js.stripe.com','*.js.stripe.com','hooks.stripe.com','checkout.stripe.com','link.com','*.link.com'])
    assert.ok(sources('frame-src').includes('https://'+site));
  assert.ok(sources('connect-src').includes('https://api.stripe.com'));
  for(const path of ['/games/','/games/lightspeed/','/games/guide.css','/robots.txt','/sitemap.xml']){
    const guide=await call('/cereora-runtime'+path,'HEAD');
    assert.equal(guide.status,200,path);
    assert.deepEqual(sources('script-src',guide.headers[policy]),["'self'"]);
    assert.equal(guide.headers['X-Frame-Options'],'DENY');
  }
  const asset=await call('/assets/modules/entitlements.js','HEAD');
  assert.equal(asset.status,200);
  for(const res of [asset,account])assert.doesNotMatch(res.headers[policy],/stripe\.com|link\.com/);

  // Only the dedicated measurement document loads Google scripts.
  const measurement=await call('/assets/measurement.html','HEAD');
  assert.equal(measurement.status,200);
  assert.equal(measurement.headers['X-Frame-Options'],'SAMEORIGIN');
  assert.equal(measurement.headers['Referrer-Policy'],'no-referrer');
  const metrics=measurement.headers[policy];
  assert.deepEqual(sources('frame-ancestors',metrics),["'self'"]);
  assert.deepEqual(sources('default-src',metrics),["'none'"]);
  assert.deepEqual(sources('form-action',metrics),["'none'"]);
  assert.deepEqual(sources('script-src',metrics),['https://www.googletagmanager.com']);
  assert.ok(sources('connect-src',metrics).includes('https://*.google-analytics.com'));
  assert.ok(sources('img-src',metrics).includes('https://*.google-analytics.com'));
  assert.ok(sources('frame-src').includes("'self'"));
  for(const res of [homePage,asset,account,await call('/sw.js','HEAD')]){
    assert.equal(res.headers['X-Frame-Options'],'DENY');
    assert.deepEqual(sources('frame-ancestors',res.headers[policy]),["'none'"]);
    assert.doesNotMatch(res.headers[policy],/googletagmanager|google-analytics|analytics\.google/);
  }

  // The public rewrite list forwards /assets and /api, but not /draw.
  // Request the exact path produced by Copy link through the managed app.
  const shared=new URL(drawInvite('https://cereora.com','ABC234'));
  assert.equal(shared.origin,'https://cereora.com');
  assert.equal(shared.pathname,'/cereora-runtime/draw');
  assert.equal(shared.search,'');
  assert.equal(shared.hash,'#/draw/ABC234');
  assert.equal(invitation(null,shared.href),shared.hash);
  assert.equal(drawInvite('http://localhost:3000','ABC234'),'http://localhost:3000/draw#/draw/ABC234');
  const game=await call(shared.pathname);
  assert.equal(game.status,200);
  assert.equal(game.headers[policy],csp);
  assert.equal(game.headers['Cache-Control'],'no-store');
  assert.ok(game.body.includes('src="./assets/draw/launch.js"'));
  assert.equal(new URL('./api/me',shared).pathname,'/cereora-runtime/api/me');
  assert.equal((await call('/api/me','GET','other.example')).status,404);
  assert.equal((await call('/cereora-runtime/transfer-in','POST')).status,405);
  assert.equal(fs.existsSync(path.join(service,'data','rooms.sqlite')),true);
});
