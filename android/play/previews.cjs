'use strict';

// Run from the repository root after staging Android assets. No live API calls,
// service workers, user credentials, database or production server are involved.
const { chromium } = require('playwright');
const { access, writeFile, mkdir } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = 'https://cereora.com';
const root = path.resolve('android/app/build/generated/arcade');
const out = path.resolve('android/play-output');
const errors = [];

async function savePng(name, image, width, height) {
  assert.equal(image.readUInt32BE(16), width);
  assert.equal(image.readUInt32BE(20), height);
  assert.equal(image[24], 8);
  assert.equal(image[25], name === 'icon-cereora-512.png' ? 6 : 2, 'Expected RGBA icon or RGB screenshot');
  assert(image.length <= (width === 512 ? 1 : 8) * 1024 * 1024);
  await writeFile(path.join(out, name), image);
  console.log(name, width, '×', height, image.length, 'bytes');
}

async function localOnly(context, offline) {
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const p = url.pathname;
    if (url.origin !== base || /\b(checkout|portal|stripe)\b/i.test(p)) {
      errors.push('Unexpected request ' + url.origin + p);
      return route.abort();
    }
    if (p.startsWith('/api/')) {
      if (offline) return route.abort('internetdisconnected');
      if (p === '/api/me' && request.method() === 'GET') {
        return route.fulfill({json:{user:null, membership:{mode:'preview',full:true,manage:false}}});
      }
      if (p === '/api/pulse') return route.fulfill({json:{ok:true}});
      errors.push('Unexpected guest API request ' + p);
      return route.abort();
    }
    if (p === '/_graphic') return route.fulfill({contentType:'text/html',body:graphic});
    const file = path.resolve(root, '.' + (p === '/' ? '/index.html' : decodeURIComponent(p)));
    if (!file.startsWith(root + path.sep) || request.method() !== 'GET') {
      errors.push('Unexpected local path ' + p);
      return route.abort();
    }
    try {
      await access(file);
      return await route.fulfill({path:file});
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      if (p !== '/favicon.ico') errors.push('Missing local asset ' + p);
      return route.fulfill({status:404,body:'Unavailable'});
    }
  });
  if (context.routeWebSocket) await context.routeWebSocket('**/*', ws => {
    errors.push('Unexpected websocket request');
    return ws.close();
  });
  context.on('page', page => page.on('pageerror', err => errors.push(err.message)));
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => {
      const r = img.getBoundingClientRect();
      return r.width && r.height && r.bottom > 0 && r.top < innerHeight &&
        r.right > 0 && r.left < innerWidth;
    }).map(img => img.decode()));
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function guest(browser, offline) {
  const context = await browser.newContext({
    viewport:{width:360,height:640}, deviceScaleFactor:3, isMobile:true, hasTouch:true,
    serviceWorkers:'block', reducedMotion:'reduce', locale:'en-AU'
  });
  await localOnly(context, offline);
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const tap = selector => page.locator(selector).tap();
  const visible = selector => page.locator(selector).first().waitFor({state:'visible'});
  const open = async (hash, selector) => {
    await page.goto(base + '/index.html#/' + hash);
    await visible(selector);
  };
  const capture = async name => {
    await page.waitForLoadState('networkidle');
    await settle(page);
    await savePng(name + '.png', await page.screenshot({animations:'disabled'}), 1080, 1920);
  };
  try {
    await open('home', '.studio-feature .arc-play');
    assert.equal(await page.locator('[data-install]:visible').count(), 0);
    if (!offline) await capture('04-arcade');
    for (const [id, title, target] of [[18,'01-symbol-cipher','.cipher-machine'],
                                      [1,'02-chromatic-conflict','#stim .bigstim'],
                                      [42,'03-orbital-balance','.mass-board']]) {
      await open('exercise/' + id, '[data-quick][data-start="'+id+'"]');
      await tap('[data-quick][data-start="'+id+'"]');
      await visible(target);
      await visible('#responses [data-choice]');
      assert.equal(await page.locator('#responses [data-choice]').count(), 4);
      if (!offline) await capture(title);
      await tap('[data-pause]');
      await tap('[data-resume]');
      await visible(target);
      await tap('[data-session-home]');
      await tap('[data-discard-home]');
      await visible('.studio-feature .arc-play');
      if (offline) break;
    }
    if (!offline) {
      await open('multiplayer', '#mp-heading');
      assert.equal(await page.locator('.mp-poster').count(), 6);
      await capture('05-multiplayer');
      await open('account', '[data-account-form]');
      await visible('[data-export-account]');
      await tap('#android-privacy summary');
      await visible('#android-privacy[open] p');
      assert.equal(await page.locator('[data-no-pulse]').count(), 0);
      await open('membership', '[data-play-access]');
      assert.equal(await page.locator('[data-payment],[data-interest],a[href*="stripe.com"]').count(),0);
      assert.doesNotMatch(await page.locator('main').innerText(), /checkout|Stripe|\$\d/i);
    }
    console.log(offline ? 'Guest fallback passed with API offline' : 'Guest play, pause, resume, home and access checks passed');
  } catch (err) {
    console.error('Guest page at failure:',page.url(),(await page.locator('body').innerText()).slice(0,420),errors);
    throw err;
  } finally {
    await context.close();
  }
}

// Brand lettering and three existing game covers. No promotional claims.
const graphic = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Cereora</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0a101c;color:#faf6ec;overflow:hidden}
main{position:relative;isolation:isolate;width:1024px;height:500px;background:linear-gradient(96deg,#090e1bf5 0%,#0c132be8 38%,#11213c91 100%),url(/assets/raceway/orbit.webp) center/cover}
.logo{position:absolute;left:94px;top:207px;width:350px}
section{position:absolute;left:619px;top:108px;width:193px;height:284px}
section img{position:absolute;width:100%;height:100%;object-fit:cover;inset:0;border-radius:20px;border:2px solid #ffe0a4b8;box-shadow:0 20px 38px #030514cf;background:#111827}
section img:first-child{transform:translate(-101px,15px) rotate(-15deg)}
section img:nth-child(2){transform:translate(101px,15px) rotate(15deg)}
section img:last-child{transform:translateY(-10px) scale(1.07)}
</style>
<main><img class="logo" src="/assets/arcade/wordmark.svg" alt="Cereora">
<section><img src="/assets/sleeves/1.webp" alt=""><img src="/assets/sleeves/42.webp" alt=""><img src="/assets/sleeves/18.webp" alt=""></section></main></html>`;

async function artwork(browser) {
  const context = await browser.newContext({viewport:{width:1024,height:500},serviceWorkers:'block'});
  await localOnly(context, true);
  try {
    const page = await context.newPage();
    await page.goto(base + '/_graphic', {waitUntil:'networkidle'});
    await settle(page);
    await savePng('feature-graphic.png', await page.screenshot(),1024,500);
    // Preserve the square source artwork. Play applies its own corner mask.
    const png = await page.evaluate(async () => {
      const icon = new Image();
      icon.src = '/assets/arcade/icon-cereora-maskable.png';
      await icon.decode();
      const canvas = document.createElement('canvas');
      canvas.width = icon.naturalWidth;
      canvas.height = icon.naturalHeight;
      canvas.getContext('2d').drawImage(icon,0,0);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await savePng('icon-cereora-512.png',Buffer.from(png,'base64'),512,512);
  } finally { await context.close(); }
}

(async () => {
  await mkdir(out, {recursive:true});
  console.log('Browser reference screens of the staged Android assets. Verify on Android before submission.');
  const browser = await chromium.launch({headless:true});
  try {
    await artwork(browser);
    await guest(browser,false);
    await guest(browser,true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});
