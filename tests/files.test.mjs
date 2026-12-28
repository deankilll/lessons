// PDF and pictures inside the page, and the small fixes of student page 1.19.
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openSite, studentLogin, lesson, plain, ROOT, WEBKIT, chromium } from './harness.mjs';
import { students, files, A, LOCKED } from './fixtures.mjs';
const eq = assert.deepEqual, F = 'TestFFFF0006', ids = { one: 'a1', long: 'a2', heb: 'a3', bad: 'a4', lock: 'a5', img: 'a6', helv: 'a7', gp: 'a8', pic: 'a9' }, fid = k => ids[k].repeat(10);
let S, DOCS, helper; const open = [];
const phone = async o => { const c = await S.phone({ deviceScaleFactor: 3, ...o }); c.setDefaultTimeout(8000); open.push(c); return c; }, desk = async () => { const c = await S.desk({ viewport: { width: 1280, height: 800 } }); open.push(c); return c; };
const until = async (fn, ms = 10000) => { const t = Date.now(); for (;;) { if (await fn()) return; if (Date.now() - t > ms) throw new Error('timeout: ' + fn); await new Promise(r => setTimeout(r, 60)); } };
const views = p => p.locator('.view').count(), home = p => until(async () => await p.isVisible('#page') && await views(p) === 0);
const order = ['one', 'long', 'heb', 'bad', 'lock', 'img', 'helv', 'gp', 'pic'];
const click = (p, k) => p.click(`.latest [data-file="${order.indexOf(k)}"]`);
/* dark pixels of a page that was drawn */
const ink = (p, i = 0) => p.evaluate(i => { const c = document.querySelectorAll('.fp')[i]?.querySelector('canvas'); if (!c?.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j] < 100) n++; return n; }, i);
const drawn = p => p.evaluate(() => [...document.querySelectorAll('.fp')].flatMap((b, i) => b.querySelector('canvas') ? [i] : []));
const simple = () => { // one page, a font that is not embedded, and a script that must not run
  const o = ['<</Type/Catalog/Pages 2 0 R/OpenAction<</S/JavaScript/JS(app.alert\\(1\\))>>>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', '<</Length 44>>stream\nBT /F1 40 Tf 30 200 Td (Invented) Tj ET     \nendstream', '<</Type/Font/Subtype/Type1/BaseFont/ZapfDingbats>>'];
  let s = '%PDF-1.4\n'; const at = o.map((x, i) => { const n = s.length; s += `${i + 1} 0 obj${x}endobj\n`; return n; }), x = s.length;
  return Buffer.from(s + `xref\n0 6\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
};
before(async () => {
  S = await openSite(); const p = await (await (WEBKIT ? helper = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }) : S.browser).newContext()).newPage(), pdf = async h => { await p.setContent('<meta charset="utf-8"><body style="font:40px sans-serif">' + h); return p.pdf({ format: 'A4', printBackground: true }); };
  const pg = (n, t) => Array.from({ length: n }, (_, i) => `<div style="${i ? 'break-before:page' : ''}">${t} ${i + 1}<hr><hr><hr><hr><hr></div>`).join('');
  DOCS = { one: await pdf(pg(1, 'Invented')), long: await pdf(pg(20, 'Page')), heb: await pdf('<div dir="rtl">שלום עולם, אקורד סול מז׳ור</div>'), bad: Buffer.from('%PDF-1.4 broken file'), lock: Buffer.from(LOCKED, 'base64'), helv: simple(), gp: Buffer.from('gp') };
  await p.setViewportSize({ width: 600, height: 800 }); await p.setContent('<body style="background:#fff"><h1>Invented picture</h1>'); DOCS.img = await p.screenshot(); DOCS.pic = Buffer.from('not a picture'); await p.context().close(); if (helper) await helper.close();
});
after(async () => { await S.close(); });
beforeEach(async () => {
  for (const c of open.splice(0)) await c.close(); S.down = false; S.fail = [];
  const kind = k => k === 'img' || k === 'pic' ? ['png', 'IMG'] : k === 'gp' ? ['gp', 'GP'] : ['pdf', 'PDF'], fs = order.map(k => ({ fid: fid(k), name: 'קובץ ' + k, ext: kind(k)[0], kind: kind(k)[1], size: 9 }));
  await S.setStudents([{ plain: plain(F, 'טל בדיקה', [lesson(1, -9, { files: [fs[0]] }), lesson(2, -2, { files: fs })]), code: '222233334444' }, ...students()], { ...files(), ...Object.fromEntries(order.map(k => [fid(k), { sid: F, bytes: DOCS[k] }])) });
});

test('a one-page PDF opens in the page, sharp, fits the width; PDF.js is loaded only now; one press goes back', async () => {
  const c = await phone(), p = await studentLogin(c, S, F); assert.ok(!S.log.some(x => /pdfjs/.test(x)), 'not loaded with the page');
  await click(p, 'one'); await until(() => ink(p)); assert.ok(S.log.some(x => /pdf\.worker/.test(x)));
  const m = await p.evaluate(() => { const b = document.querySelector('.fp'), v = document.querySelector('.fv'), a = document.querySelector('.view'); return { w: b.clientWidth, v: v.clientWidth, sw: v.scrollWidth, c: b.querySelector('canvas').width, h: a.getBoundingClientRect().height, bg: getComputedStyle(b).backgroundColor, f: a.querySelectorAll('iframe,embed,object').length }; });
  eq([m.w, m.sw, m.c, m.h, m.bg, m.f], [390, 390, 1170, 844, 'rgb(255, 255, 255)', 0]); assert.equal(await p.locator('.fpn').count(), 0);
  await p.goBack(); await home(p); await p.click('.latest [data-file="0"]'); await until(() => ink(p)); await p.click('.view .back'); await home(p); eq(c.errors, []);
});
test('back returns to the same place, from an older lesson too; from a tab one press more', async () => {
  const p = await studentLogin(await phone(), S, F); await p.click('.old'); await p.locator('.oldx [data-file]').scrollIntoViewIfNeeded(); const y = await p.evaluate(() => scrollY); assert.ok(y > 50);
  await p.click('.oldx [data-file]'); await until(() => ink(p)); await p.goBack(); await home(p); assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) < 80); assert.ok(await p.isVisible('.oldx [data-file]'));
  await p.click('[data-bn=chord]'); await p.click('[data-bn=home]'); await click(p, 'one'); await until(() => ink(p)); await p.goBack(); await home(p);
});
test('20 pages: number, only the near pages are kept, zoom by buttons and by pinch', async () => {
  const c = await phone(), p = await studentLogin(c, S, F); await click(p, 'long'); await until(() => ink(p)); assert.equal(await p.textContent('.fpn'), '1 / 20');
  await until(async () => (await drawn(p)).length > 1); assert.ok((await drawn(p)).length <= 5);
  await p.evaluate(() => { document.querySelector('.fv').scrollTop = document.querySelectorAll('.fp')[11].offsetTop; }); await until(() => ink(p, 11)); assert.equal(await p.textContent('.fpn'), '12 / 20');
  await until(async () => { const d = await drawn(p); return !d.includes(0) && d.length <= 6; });
  await p.click('[data-z="1"]'); await until(() => p.evaluate(() => document.querySelectorAll('.fp')[11].querySelector('canvas')?.width === 1521)); assert.equal(await p.textContent('.fpn'), '12 / 20');
  await p.click('[data-z="-1"]'); assert.equal(await p.evaluate(() => document.querySelector('.fp').clientWidth), 390);
  if (WEBKIT) return eq(c.errors, []); // two fingers can be simulated only in Chromium
  const cdp = await c.newCDPSession(p), t = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: 195 - d, y: 400, id: 0 }, { x: 195 + d, y: 400, id: 1 }] : [] });
  await t('touchStart', 50); for (const d of [60, 80, 100, 100]) { await t('touchMove', d); await p.waitForTimeout(50); } await t('touchEnd');
  const pw = await p.evaluate(() => document.querySelector('.fp').clientWidth); assert.ok(Math.abs(pw - 780) < 60, 'width ' + pw); assert.equal(await p.evaluate(() => visualViewport.scale), 1); assert.match(await p.textContent('.fpn'), /^12 /);
  await until(() => p.evaluate(() => { const w = document.querySelectorAll('.fp')[11]; return w.querySelector('canvas')?.width > 2000; })); eq(c.errors, []);
});
test('Hebrew, a font that is not embedded, no script from the file; desktop', async () => {
  const c = await desk(), p = await studentLogin(c, S, F); let dlg = 0; p.on('dialog', d => { dlg++; d.dismiss(); });
  await click(p, 'heb'); await until(async () => await ink(p) > 500); await p.goBack(); await home(p);
  await click(p, 'helv'); await until(async () => await ink(p) > 500); assert.ok(S.log.some(x => /standard_fonts/.test(x))); assert.equal(dlg, 0); eq(c.errors, []);
});
test('damaged, locked, a picture that does not open: a short message and a working download', async () => {
  const p = await studentLogin(await phone(), S, F);
  for (const [k, t] of [['bad', 'לא הצלחתי לפתוח את הקובץ'], ['lock', 'הקובץ נעול בסיסמה'], ['pic', 'לא הצלחתי לפתוח את הקובץ']]) {
    await click(p, k); assert.equal(await p.textContent('.ferr p'), t); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.ferr .go')]); eq(readFileSync(await d.path()), DOCS[k]); await p.goBack(); await home(p); }
});
test('picture: opens, zooms, downloads; Guitar Pro is downloaded as before', async () => {
  const c = await phone(), p = await studentLogin(c, S, F); await click(p, 'img'); await p.waitForSelector('.fp img'); await p.click('[data-z="1"]'); assert.equal(await p.evaluate(() => document.querySelector('.fp').clientWidth), 507);
  let [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-dl]')]); eq(readFileSync(await d.path()), DOCS.img); await p.goBack(); await home(p);
  [d] = await Promise.all([p.waitForEvent('download'), click(p, 'gp')]); eq(readFileSync(await d.path()), DOCS.gp); assert.equal(await views(p), 0); eq(c.errors, []);
});
test('my files: PDF and picture open, another type is downloaded', { skip: WEBKIT && 'a private WebKit window does not store files' }, async () => {
  const p = await studentLogin(await phone(), S, F); await p.setInputFiles('#upf', [{ name: 'שלי.PDF', mimeType: 'application/pdf', buffer: DOCS.one }, { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }, { name: 'b.png', mimeType: 'image/png', buffer: DOCS.img }]);
  await until(async () => await p.locator('[data-mf]').count() === 3); const f = n => p.click(`[data-mf]:has-text("${n}")`);
  await f('שלי.PDF'); await until(() => ink(p)); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-dl]')]); eq(readFileSync(await d.path()), DOCS.one); await p.goBack(); await home(p);
  await f('b.png'); await p.waitForSelector('.fp img'); await p.goBack(); await home(p); await Promise.all([p.waitForEvent('download'), f('a.txt')]);
});
test('offline: a PDF that was opened once opens again; another one says there is no connection; nothing decrypted is stored', async () => {
  const c = await phone(), p = await studentLogin(c, S, F); await until(() => p.evaluate(() => !!navigator.serviceWorker.controller)); await click(p, 'one'); await until(() => ink(p));
  await until(() => p.evaluate(async f => { for (const u of ['index.html', 'pdfjs/6.5.438/pdf.worker.min.mjs', 'files/' + f + '.bin']) if (!await caches.match(new URL(u, location.href))) return false; return true; }, fid('one')));
  assert.equal(await p.evaluate(async () => { for (const n of await caches.keys()) { const k = await caches.open(n); for (const r of await k.keys()) { const t = await (await k.match(r)).text(); if (t.startsWith('%PDF')) return r.url; } } return ''; }), '');
  // setOffline in WebKit skips the service worker too
  S.down = true; if (!WEBKIT) await c.setOffline(true); await p.reload(); await p.waitForSelector('.latest'); await click(p, 'one'); await until(() => ink(p)); await p.goBack(); await home(p);
  await click(p, 'long'); assert.equal(await p.textContent('.ferr p'), 'אין קליטה, נסו שוב'); assert.ok(await p.isVisible('.ferr .go')); await p.goBack(); await home(p);
  S.down = false; await c.setOffline(false); await click(p, 'long'); await until(() => ink(p));
});
test('PDF.js is not downloaded again once it is saved', async () => {
  const p = await studentLogin(await phone(), S, F); await until(() => p.evaluate(() => !!navigator.serviceWorker.controller)); await click(p, 'one'); await until(() => ink(p)); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.latest'); S.log.length = 0; await click(p, 'one'); await until(() => ink(p)); assert.ok(!S.log.some(x => /pdfjs/.test(x)), S.log.join());
});
test('the screen stays on while a file is open, and is released on the way out', async () => {
  const c = await phone(); await c.addInitScript(() => { window.L = []; Object.defineProperty(navigator, 'wakeLock', { value: { request: async t => { L.push(t); return { release: async () => { L.push('off'); } }; } } }); });
  const p = await studentLogin(c, S, F); await click(p, 'img'); await p.waitForSelector('.fp img'); eq(await p.evaluate(() => L), ['screen']); await p.goBack(); await home(p); eq(await p.evaluate(() => L), ['screen', 'off']);
});

test('badge: goes away after the tab was opened, stays away, comes back with a new lesson; each student apart', async () => {
  const c = await phone(), p = await studentLogin(c, S, A), n = k => p.locator(`[data-bn=${k}] .badge`).count(); eq([await n('tab'), await n('strum'), await n('chord')], [1, 1, 1]);
  await p.click('[data-bn=chord]'); eq([await n('tab'), await n('strum'), await n('chord')], [1, 1, 0]); await p.reload(); await p.waitForSelector('.latest'); eq([await n('strum'), await n('chord')], [1, 0]);
  await p.click('.latest .row.k-strum'); assert.equal(await n('strum'), 1, 'one pattern is not the tab'); await p.click('[data-bn=strum]'); assert.equal(await n('strum'), 0);
  const D = await S.read(A); D.lessons.unshift(lesson(4, -1, { did: [{ type: 'chords', chords: ['Am'], capo: 0, title: 'x', new: ['Am'] }] })); await S.write(A, D); S.sync(); await p.reload(); await p.waitForSelector('.latest'); eq([await n('strum'), await n('chord')], [0, 1]);
  assert.equal(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('sp:b:')).every(k => k.includes('TestAAAA0001'))), true);
});
test('metronome and drums: the switch presses the tool\'s own buttons; metronome first', async () => {
  S.over.clear(); const p = await studentLogin(await phone(), S, A); await p.click('[data-bn=met]'); eq(await p.locator('.view .seg button').allTextContents(), ['מטרונום', 'תופים']); const on = () => p.getAttribute('.view [data-t="6"]', 'aria-pressed'); assert.equal(await on(), 'false');
  const f = () => p.frames().find(x => /whatsthekey/.test(x.url())); await until(() => f()?.evaluate(() => document.readyState === 'complete')); await f().evaluate(() => { window.P = []; for (const i of ['t5', 't6']) { const b = document.createElement('button'); b.id = i; b.onclick = () => P.push(i); document.body.append(b); } });
  await p.click('.view [data-t="6"]'); assert.equal(await on(), 'true'); await p.click('.view [data-t="5"]'); eq((await f().evaluate(() => P)).slice(-1), ['t5']); assert.ok((await f().evaluate(() => P)).includes('t6'));
  await p.goBack(); await home(p); await p.click('.latest .row.k-met'); assert.equal(await p.textContent('.view .vt p'), '100 BPM'); assert.equal(await p.locator('.view .seg button').count(), 2);
});
test('chart is offered only when the lesson has a sheet file', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('[data-bn=chord]'); eq([await p.locator('[data-cf="0"]').count(), await p.locator('[data-cf="1"]').count()], [2, 1]);
  await p.click('[data-cf="1"]'); await p.waitForSelector('.view iframe'); assert.equal(await p.locator('.view:last-child .seg').count(), 0); await p.goBack(); await p.click('[data-cf="0"][data-v=chart]'); assert.equal(await p.locator('.view:last-child .seg button').count(), 2);
});
test('English', async () => {
  const p = await studentLogin(await phone(), S, F); await p.click('#tbset'); await p.click('[data-l=en]'); await click(p, 'lock'); assert.equal(await p.textContent('.ferr p'), 'This file is locked with a password'); assert.equal(await p.textContent('.ferr .go'), 'Download'); await p.goBack(); await home(p); await p.click('[data-bn=met]'); eq(await p.locator('.view .seg button').allTextContents(), ['Metronome', 'Drums']);
});
test('the PDF library is complete: licence, version, no script engine', () => {
  const d = ROOT + '/pdfjs/6.5.438/'; assert.match(readFileSync(d + 'LICENSE', 'utf8'), /Apache License/); assert.match(readFileSync(d + 'pdf.min.mjs', 'utf8'), /pdfjsVersion = 6\.5\.438/); assert.throws(() => readFileSync(d + 'wasm/quickjs-eval.wasm'));
});
