// The top bar and the tuner's window (student page 1.22). The tests marked "real tool" need TOOLS_DIR (see harness.mjs). SHOTS=/folder saves pictures.
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { openSite, studentLogin, lesson, plain, SITE } from './harness.mjs';
import { students, files, A, B, GP, GP2 } from './fixtures.mjs';
const eq = assert.deepEqual, real = { skip: !process.env.TOOLS_DIR && 'needs TOOLS_DIR' };
let S, gps; const open = [];
const until = async (fn, ms = 12000) => { const t = Date.now(); for (;;) { if (await fn()) return; if (Date.now() - t > ms) throw new Error('timeout: ' + fn); await new Promise(r => setTimeout(r, 50)); } };
const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, n + '.png') }); };
/* every microphone track that any frame opened is kept in the page; GUM: the browser "still asks" for that many ms, although the microphone is already on */
const spy = () => { if (top === window) { window.TR = []; window.ASK = 0; } const m = navigator.mediaDevices; if (!m) return; const g = m.getUserMedia.bind(m), T = top; m.getUserMedia = async c => { T.ASK++; const s = await g(c); T.TR.push(...s.getTracks()); if (T.GUM) await new Promise(r => T.setTimeout(r, T.GUM)); return s; }; };
const make = async (kind, o) => { const c = await S[kind](o); open.push(c); await c.addInitScript(spy); return c; };
const phone = o => make('phone', o), desk = o => make('desk', { viewport: { width: 1366, height: 768 }, ...o });
const teach = c => c.addInitScript(id => { try { sessionStorage.setItem('sp:t:' + id, '1'); } catch (e) { } }, A);
const win = p => p.locator('.tnov').count(), views = p => p.locator('.view').count(), frame = (p, re) => p.frames().find(f => re.test(f.url()) && !f.isDetached());
const errs = c => c.errors.filter(e => !/fonts\.googleapis|fetching the script/.test(e)); // the test browser has no internet; the tools' own sw.js is not in TOOLS_DIR
const ended = async p => { await until(() => p.evaluate(() => TR.every(t => t.readyState === 'ended'))); return p.evaluate(() => TR.length); };
const WAYS = { x: p => p.click('.tnclose'), outside: p => p.mouse.click(5, 300), back: p => p.goBack(), Escape: p => p.keyboard.press('Escape') };
const setGps = () => S.setStudents(students(), gps ? files(gps[0], gps[1]) : files());
before(async () => { S = await openSite(); if (real.skip) return; S.realTools = true;
  const c = await S.desk(), p = await c.newPage(); await p.goto('https://deankilll.github.io/tabstorage/'); await p.waitForFunction(() => window.__tab && __tab.api());
  gps = (await p.evaluate(() => [['std', 0], ['dropd', 2]].map(([tuning, capo]) => { const bars = Array.from({ length: 40 }, (_, i) => ({ ts: [4, 4], ro: false, rc: 0, b: [1, 2, 3, 4].map(s => ({ d: 4, dot: false, tu: false, r: false, n: { [s]: { f: i % 9 } } })) })), st = new alphaTab.Settings(), im = new alphaTab.importer.AlphaTexImporter(); im.initFromString(__tab.songTex({ id: 'x', title: 'Made up ' + tuning, tempo: 100, tuning, capo, bars }, { title: true }), st); return [...new alphaTab.exporter.Gp7Exporter().export(im.readScore(), st)]; }))).map(x => Buffer.from(x)); await c.close(); });
after(async () => { await S.close(); });
beforeEach(async () => { for (const c of open.splice(0)) await c.close(); S.realTools = false; S.slow = []; S.over.clear(); await setGps(); });

/* ---------- the bar ---------- */
const look = p => p.evaluate(() => {
  const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, bar = document.querySelector('#topbar'), bt = [...bar.querySelectorAll('button')].filter(b => b.offsetWidth);
  const v = [...document.querySelectorAll('.view')].pop(), main = v ? v.querySelector('iframe') || v : document.querySelector('#page'), vt = [...document.querySelectorAll('#tbmid .vt>:not(.hide)')];
  const small = bt.filter(b => { const r = b.getBoundingClientRect(); let n = 0; for (let y = 0; y < 52; y += .5) { const e = document.elementFromPoint(r.x + r.width / 2, y); if (e && b.contains(e)) n++; } return r.width < 44 || n < 87; }).map(b => b.id || b.textContent);
  const items = [...[...bar.querySelectorAll('.ibtn,.pill')].filter(b => b.offsetWidth), ...vt].map(e => ({ n: e.id || e.className || e.tagName, t: vt.includes(e), ...box(e) })), over = [];
  items.forEach((a, i) => items.slice(i + 1).forEach(b => { if (!(a.t && b.t) && a.x < b.r - .5 && b.x < a.r - .5) over.push(a.n + '/' + b.n); }));
  const mid = vt[0] && box(vt[0]);
  return { bar: box(bar), main: box(main).y, tuner: box(document.querySelector('#tbtune')), small, over, mid: mid && mid.x + mid.w / 2, cut: vt.map(e => e.scrollWidth > e.clientWidth + 1), title: vt[0] && vt[0].textContent, wide: document.documentElement.scrollWidth > innerWidth, out: items.some(i => i.x < 0 || i.r > innerWidth || i.y < 0 || i.b > 52) };
});
for (const [size, kind] of [['390', phone], ['1366', desk]]) for (const lang of ['he', 'en']) for (const teacher of [false, true]) test(`bar ${size} ${lang}${teacher ? ' from the teacher page' : ''}: 52 pixels, the tuner in one place, nothing overlaps`, async () => {
  S.realTools = !real.skip; const c = await kind(); if (teacher) await teach(c); const p = await studentLogin(c, S, A), W = p.viewportSize().width; if (lang === 'en') await p.click('#tblang');
  const check = async name => { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(120); const m = await look(p), at = [size, lang, name].join(' ');
    eq([m.bar.y, m.bar.h, m.bar.w, Math.round(m.main)], [0, 52, W, 52], at); eq([m.tuner.x, m.tuner.r, m.tuner.w, m.tuner.h], [W - 52, W - 8, 44, 44], at); eq([m.small, m.over, m.wide, m.out], [[], [], false, false], at); assert.equal(await p.locator('#tbback').count(), teacher ? 1 : 0); assert.equal(await p.locator('#tblang').count(), name === 'home' ? 1 : 0); if (!teacher && !(size === '390' && /chart|inner|all/.test(name))) assert.ok(Math.abs(m.mid - W / 2) < 2, at + ' in the middle ' + m.mid); await shot(p, `${size}-${lang}${teacher ? '-t' : ''}-${name}`); return m; };
  await check('home'); await p.click('[data-bn=tab]'); await p.waitForSelector('.view iframe.on'); if (S.realTools) await p.waitForSelector('#tblist'); await check('tab');
  await p.click('[data-bn=strum]'); await check('strum'); await p.click('#store'); await p.waitForSelector('.view iframe.on'); await check('inner'); const [bk, tn] = [await p.locator('#tbb').boundingBox(), await p.locator('#tbtune').boundingBox()]; assert.ok(tn.x - bk.x - bk.width >= 0 && tn.x - bk.x - bk.width < 8, 'back is next to the tuner'); await p.click('#tbb'); await until(async () => await views(p) === 1);
  await p.click('[data-bn=chord]'); await check('chord'); await p.click('[data-cf="0"][data-v=chart]'); await p.waitForSelector('.view iframe.on'); await check('chart'); assert.equal(await p.locator('#tbmid h2').count(), 0); await p.click('#tbb'); await until(async () => await views(p) === 1); await p.click('#allc'); await check('all');
  await p.click('[data-bn=met]'); await check('met'); assert.equal(await p.locator('#tbmid h2').count(), 0); await p.click('[data-bn=home]'); await p.click('.latest .row.k-met'); await check('met100'); assert.equal(await p.textContent('#tbmid p'), '100 BPM'); eq(errs(c), []);
});
test('a long name is cut and does not go under the buttons; the lock screen is as before', async () => {
  const D = await S.read(A); D.name = 'שם ארוך מאוד שלא נכנס בשורה אחת בטלפון בשום אופן'; await S.write(A, D); S.sync(); const c = await phone(); await teach(c); const p = await c.newPage(); await p.goto(SITE + '#' + A); await p.waitForSelector('#lock:not(.hide)'); eq([await p.isVisible('#title'), await p.isVisible('#lklang'), await p.isVisible('#topbar')], [true, true, false]);
  await p.click('#lklang'); assert.equal(await p.getAttribute('html', 'dir'), 'ltr'); await p.click('#lklang'); await p.fill('#pw', S.codes[A]); await p.click('#gob'); await p.waitForSelector('#bnav:not(.hide)'); const m = await look(p); eq([m.cut[0], m.over, m.out], [true, [], false]); assert.match(m.title, /^השיעורים של שם ארוך/); await p.click('#tbback'); await p.waitForURL(/teacher\.html/);
});
test('the language button: one press, a clear name, and the lessons follow', async () => {
  const p = await studentLogin(await phone(), S, A); eq([await p.textContent('#tblang'), await p.getAttribute('#tblang', 'aria-label')], ['EN', 'החלפת השפה לאנגלית (EN)']); await p.click('#tblang'); eq([await p.textContent('#tblang'), await p.getAttribute('#tblang', 'aria-label')], ['עב', 'Switch the language to Hebrew (עב)']); assert.match(await p.textContent('.latest'), /What we did/); await p.click('#tblang'); assert.equal(await p.getAttribute('html', 'dir'), 'rtl');
});
test('tabs: a tool without the two buttons, or with more of them, keeps its own rows', async () => {
  const page = extra => `<!doctype html><body class="stu"><header class="top"><button id="bLib">l</button>${extra}<button id="bSet">s</button></header><div class="songbar"><button id="bTun"><span id="tunTxt">Drop D</span></button></div>`, c = await phone({ serviceWorkers: 'block' }); let body = page('').replace('id="bSet"', ''); await c.route('**/tabstorage/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body })); const p = await studentLogin(c, S, B);
  const rows = async () => { await p.click('[data-bn=tab]'); await p.waitForSelector('.view iframe.on'); const r = [await frame(p, /tabstorage/).locator('header.top').isVisible(), await p.locator('#tblist').count(), await p.locator('#tbtset').count()]; await p.click('[data-bn=home]'); return r; };
  eq(await rows(), [true, 0, 0]); body = page('<button id="bExport">e</button>'); eq(await rows(), [true, 0, 0]); body = page(''); eq(await rows(), [false, 1, 1]);
});

/* ---------- the tuner's window ---------- */
test('tuner: four ways to close, one history entry, nothing under it is loaded again', async () => {
  const c = await phone(), p = await studentLogin(c, S, A); await p.locator('.tnote textarea').scrollIntoViewIfNeeded(); await p.locator('.tnote textarea').pressSequentially('התחלתי לכת'); const y = await p.evaluate(() => scrollY); assert.ok(y > 100); await p.evaluate(() => { window.KEEP = document.querySelector('.tnote textarea'); }); const n = await p.evaluate(() => history.length);
  for (const [name, close] of Object.entries(WAYS)) {
    await p.click('#tbtune'); await p.waitForSelector('.tnwin iframe.on'); if (name === 'outside') await p.waitForTimeout(550); eq(await p.evaluate(() => [document.activeElement.className, document.querySelector('.tnwin').getAttribute('role'), scrollY]), ['ibtn tnclose', 'dialog', y]);
    const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), w = q('.tnwin'), x = q('.tnclose'); return [w.width, w.x, w.height, x.width, x.height, x.x - w.x < 12 && x.y - w.y < 12, document.elementFromPoint(360, 20).className, document.elementFromPoint(200, 820).className]; }); eq(r, [358, 16, 480, 44, 44, true, 'tnov', 'tnov']); assert.match(await p.getAttribute('.tnwin iframe', 'src'), /whatsthekey\/\?embed=1&tuner=1&lang=he$/);
    await close(p); await until(async () => await win(p) === 0); await p.waitForTimeout(150); eq(await p.evaluate(() => [scrollY, document.activeElement.id, KEEP.isConnected && KEEP.value, history.state.i]), [y, 'tbtune', 'התחלתי לכת', 0], name); assert.ok(await p.evaluate(() => history.length) <= n + 1); assert.equal(await p.isVisible('#page'), true); }
  eq(c.errors, []);
});
test('tuner: a fast double press opens one window; forward does not bring it back', async () => {
  const p = await studentLogin(await phone(), S, A); await p.dblclick('#tbtune'); await p.waitForTimeout(400); assert.equal(await win(p), 1); eq(await p.evaluate(() => history.state.i), 1); await p.goBack(); await until(async () => await win(p) === 0); await p.goForward().catch(() => { }); await p.waitForTimeout(400); eq([await win(p), await p.isVisible('#page'), await p.evaluate(() => history.state.i)], [0, true, 0]);
  await p.evaluate(() => { const b = document.querySelector('#tbtune'); b.click(); b.click(); }); assert.equal(await win(p), 1); await p.click('.tnclose'); await p.waitForTimeout(200); await p.click('[data-bn=strum]'); await p.goBack(); await until(async () => await views(p) === 0);
});
test('back from an inner screen with the tuner over it: the tuner, then the screen, then the lesson', async () => {
  const p = await studentLogin(await phone(), S, A); for (const first of ['back', 'x', 'Escape']) { await p.click('[data-bn=chord]'); await p.click('#allc'); await until(async () => await views(p) === 2); await p.click('#tbtune'); assert.equal(await win(p), 1); await WAYS[first](p); await until(async () => await win(p) === 0); await p.waitForTimeout(200); assert.equal(await views(p), 2, first); await p.goBack(); await until(async () => await views(p) === 1); await p.waitForTimeout(150); assert.equal(await views(p), 1); assert.equal(await p.textContent('#tbmid h2'), 'אקורדים'); await p.goBack(); await until(async () => await views(p) === 0); await until(() => p.isVisible('#page')); }
  await p.click('[data-bn=strum]'); await p.click('#tbtune'); await p.click('.tnclose'); await p.waitForTimeout(200); await p.click('[data-bn=met]'); await p.goBack(); await until(async () => await views(p) === 0); assert.match(p.url(), /lessons/);
});
test('refresh with the tuner open', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('[data-bn=chord]'); await p.click('#tbtune'); await p.reload(); await p.waitForSelector('#bnav:not(.hide)'); eq([await win(p), await views(p), await p.isVisible('#page')], [0, 0, true]);
  await p.click('#tbtune'); await p.goBack(); await until(async () => await win(p) === 0); await p.waitForTimeout(200); assert.equal(await p.isVisible('#page'), true); await p.click('[data-bn=strum]'); await p.goBack(); await until(async () => await views(p) === 0); assert.match(p.url(), /lessons/); assert.equal(await p.isVisible('#page'), true);
  await p.goBack(); await until(() => p.url() === 'about:blank'); // from the lesson one press leaves the page, as before
});
test('a video or a sound that plays in the page is paused, and does not start again', async () => {
  const p = await studentLogin(await phone(), S, A); await p.evaluate(() => { const c = new AudioContext(), a = document.createElement('audio'); a.id = 'aud'; a.srcObject = c.createMediaStreamDestination().stream; document.body.append(a); return a.play(); }); assert.equal(await p.evaluate(() => document.querySelector('#aud').paused), false); await p.click('#tbtune'); assert.equal(await p.evaluate(() => document.querySelector('#aud').paused), true); await p.click('.tnclose'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => document.querySelector('#aud').paused), true);
});

/* ---------- v1.22: the offer to tune ---------- */
const hints = p => p.locator('.tnhint').count();
test('the offer to tune: after the code, under the tuner button, opens the tuner, and goes by itself', async () => {
  const c = await phone(), p = await studentLogin(c, S, A); await p.waitForSelector('.tnhint'); eq(await p.locator('.tnhint button').allTextContents(), ['לכוון את הגיטרה?', 'אל תציג לי שוב']);
  const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), h = q('.tnhint'), t = q('#tbtune'); return [h.top >= 52 && h.top < 70, h.right <= innerWidth && h.right > t.left, h.left >= 0, ...[...document.querySelectorAll('.tnhint button')].map(b => b.getBoundingClientRect().height >= 44)]; }); eq(r, [true, true, true, true, true]);
  await p.click('.tnhint .go'); assert.equal(await win(p), 1); assert.equal(await hints(p), 0); await p.click('.tnclose'); await p.waitForTimeout(300); assert.equal(await hints(p), 0, 'once per entry'); await p.click('#tblang'); assert.equal(await hints(p), 0);
  await p.reload(); await p.waitForSelector('.tnhint'); await p.click('[data-bn=strum]'); assert.equal(await hints(p), 0); assert.equal(await views(p), 1, 'the press still works');
  await p.reload(); await p.waitForSelector('.tnhint'); await p.waitForTimeout(10500); assert.equal(await hints(p), 0); eq(c.errors, []);
});
test('the offer to tune: "do not show again" stays after entering again, the tuner button stays', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('.tnhint .never'); assert.equal(await hints(p), 0); await p.reload(); await p.waitForSelector('#bnav:not(.hide)'); await p.waitForTimeout(300); assert.equal(await hints(p), 0); await p.click('#tbtune'); assert.equal(await win(p), 1);
});
test('the offer to tune: not on the code screen; again after half an hour away, not after a moment', async () => {
  const c = await phone(), p = await c.newPage(); await p.goto(SITE + '#' + A); await p.waitForSelector('#pw'); assert.equal(await hints(p), 0);
  const q = await studentLogin(await phone(), S, A); await q.click('#tbmid h2'); await q.waitForTimeout(100); assert.equal(await hints(q), 0);
  const away = ms => q.evaluate(ms => { const d = Date.now, vis = h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; vis(true); Date.now = () => d() + ms; vis(false); Date.now = d; }, ms);
  await away(60000); assert.equal(await hints(q), 0); await away(31 * 60000); assert.equal(await hints(q), 1);
});

/* ---------- with the real tools and a made-up microphone ---------- */
const T = p => frame(p, /tabstorage/), W = p => frame(p, /tuner=1/), tabUp = async p => { await until(() => T(p)?.evaluate(() => !!window.__tab && !document.body.classList.contains('noTabs') && /^Made up/.test(__tab.song.title)).catch(() => false)); await p.waitForSelector('#tblist'); await until(() => T(p).evaluate(() => __tab.diag().ready)); };
const micOn = p => until(() => p.evaluate(() => TR.length > 0 && TR.at(-1).readyState === 'live')), tuned = async p => { await until(() => W(p)?.evaluate(() => !!document.querySelector('.tntn')).catch(() => false)); return W(p).evaluate(() => localStorage.getItem('wtk_tune_g6')); };
for (const [name, kind] of [['390', phone], ['1366', desk]]) test('real tool ' + name + ': tab in the middle of a song, loop and 70%, the tuner while it plays, closed in each way', real, async () => {
  S.realTools = true; const D = await S.read(A); D.lessons[0].did.find(x => x.type === 'tab').bars = 'תיבות 21–24'; await S.write(A, D); S.sync(); const c = await kind(), p = await studentLogin(c, S, A); await p.click('.latest .row.k-tab'); await tabUp(p); await p.waitForTimeout(700);
  const t = T(p); for (let i = 0; i < 20 && await t.evaluate(() => __tab.set.speed) > 70; i++) await t.click('#kSlow'); await p.evaluate(() => { window.KEEP = document.querySelector('.view iframe'); }); await t.evaluate(() => { window.MARK = 1; });
  const st = () => t.evaluate(() => { const a = __tab.api(); return { mark: window.MARK, sel: [__tab.sel.a.bar + 1, __tab.sel.b.bar + 1], loop: __tab.set.loop, speed: __tab.set.speed, real: a.playbackSpeed, range: a.playbackRange && [a.playbackRange.startTick, a.playbackRange.endTick], song: __tab.song.title }; }), pos = () => t.evaluate(() => ({ state: __tab.diag().state, tick: __tab.api().tickPosition, top: document.getElementById('sheet').scrollTop }));
  await t.click('#kPlay'); await until(() => t.evaluate(() => __tab.diag().state === 1), 25000); await p.waitForTimeout(1800); const s0 = await st(); eq([s0.sel, s0.loop, s0.speed, s0.real], [[21, 24], true, 70, .7]);
  for (const [way, close] of Object.entries(WAYS)) {
    assert.equal((await pos()).state, 1, way + ': plays before'); await p.click('#tbtune'); await until(async () => (await pos()).state !== 1); await micOn(p); assert.equal(await tuned(p), 'dropd'); await p.waitForTimeout(800); const a = await pos(); if (way === 'x') await shot(p, 'tuner-tab-' + name); await close(p); await until(async () => await win(p) === 0); await ended(p); await p.waitForTimeout(700);
    const b = await pos(); eq([b.state, b.tick, b.top], [a.state, a.tick, a.top], way + ': stays paused, same place'); eq(await st(), s0, way); assert.ok(await p.evaluate(() => KEEP.isConnected && KEEP === document.querySelector('.view iframe'))); assert.equal(await views(p), 1);
    await t.click('#kPlay'); await until(async () => (await pos()).state === 1); await p.waitForTimeout(250); const n = await pos(), bar = 3840; assert.ok(n.tick >= a.tick - 60 && n.tick - a.tick < bar || n.tick < a.tick && n.tick >= s0.range[0] && a.tick > s0.range[1] - bar, `${way}: goes on from ${a.tick}, not ${n.tick}`); await p.waitForTimeout(600); }
  assert.equal(await ended(p), 4); eq(errs(c), []);
});
test('real tool: the bar presses the list and the settings; tuning and capo under the name follow the song', real, async () => {
  S.realTools = true; const c = await phone(), p = await studentLogin(c, S, A); await p.click('[data-bn=tab]'); await tabUp(p); const t = T(p); await until(async () => await p.textContent('#tbmid p') === 'Drop D · קאפו 2'); eq([await t.locator('header.top').isVisible(), await t.locator('.songbar').isVisible()], [false, false]);
  await p.click('#tbtune'); assert.equal(await tuned(p), 'dropd'); await p.click('.tnclose'); await p.waitForTimeout(200); await p.click('#tblist'); await t.waitForSelector('#ov:not([hidden]) .lib'); await shot(p, 'tab-list'); await t.locator('.lib').getByText('Made up std').first().click(); await until(() => t.evaluate(() => __tab.song.title === 'Made up std')); await until(async () => !await p.isVisible('#tbmid p')); await p.click('#tbtune'); assert.equal(await tuned(p), 'std'); await p.click('.tnclose'); await p.waitForTimeout(200);
  await p.click('#tbtset'); await t.waitForSelector('#ov:not([hidden])'); assert.ok(await t.getByText('ייצוא').last().isVisible()); await shot(p, 'tab-settings'); await t.click('#dlgX');
  await p.click('[data-bn=home]'); await p.click('.latest .row.k-tab'); await tabUp(p); await until(async () => await p.textContent('#tbmid p') === 'Drop D · קאפו 2'); assert.equal(await p.textContent('#tbmid h2'), 'טאב מומצא ב'); await p.click('#tblist'); await t.waitForSelector('#ov:not([hidden]) .lib').catch(() => { }); await T(p).locator('.lib').getByText('Made up std').first().click(); await until(async () => await p.textContent('#tbmid h2') === 'טאבים' && !await p.isVisible('#tbmid p')); eq(errs(c), []);
});
test('real tool: a student without tabs', real, async () => {
  S.realTools = true; const D = await S.read(B); D.lessons = [lesson(1, -2, { tuning: 'half' })]; await S.write(B, D); S.sync(); const c = await phone(), p = await studentLogin(c, S, B); await p.click('[data-bn=tab]'); await p.waitForSelector('#tblist'); const t = T(p); assert.ok(await t.evaluate(() => document.body.classList.contains('noTabs'))); assert.ok(await t.locator('#noT').isVisible()); assert.equal(await p.isVisible('#tbmid p'), false); await shot(p, 'no-tabs');
  await p.click('#tblist'); await t.waitForSelector('#ov:not([hidden])'); await t.click('#dlgX'); await p.click('#tbtset'); await t.waitForSelector('#ov:not([hidden])'); await t.click('#dlgX'); await p.click('#tbtune'); assert.equal(await tuned(p), 'half', 'the tuning of the last lesson'); eq(errs(c), []);
});
test('real tool: metronome, drums with the count before them, and a pattern stop and stay as they were', real, async () => {
  S.realTools = true; const c = await phone(), p = await studentLogin(c, S, A); await p.click('[data-bn=met]'); const m = () => frame(p, /whatsthekey(?!.*tuner)/), run = () => m().evaluate(() => mRun), tun = async on => { await p.click('#tbtune'); await until(async () => !await run()); await p.waitForTimeout(500); if (on) await micOn(p); await p.click('.tnclose'); await p.waitForTimeout(600); assert.equal(await run(), false); };
  await until(() => m()?.evaluate(() => document.readyState === 'complete')); await p.waitForTimeout(500); await m().evaluate(() => { mSet(133); }); await m().click('#mgo'); await until(run); await tun(true); assert.equal(await m().evaluate(() => mBpm), 133); await tun(false); // not running: stays off
  await p.click('#topbar [data-t="6"]'); await m().evaluate(() => { ciOn = true; }); await m().click('#mgo'); await until(() => m().evaluate(() => !!document.querySelector('#mgo .cn'))); await tun(true); eq([await m().evaluate(() => [mBpm, dOn]), await p.getAttribute('#topbar [data-t="6"]', 'aria-pressed')], [[133, true], 'true']);
  await p.click('[data-bn=home]'); await p.click('.latest .row.k-strum'); const s = () => frame(p, /strumstorage/); await until(() => s()?.evaluate(() => document.readyState === 'complete')); await p.waitForTimeout(400); await s().evaluate(() => { if (!playing) document.getElementById('playBtn').click(); }); assert.equal(await s().evaluate(() => playing), true); await p.click('#tbtune'); assert.equal(await s().evaluate(() => playing), false); await micOn(p); await p.click('.tnclose'); await p.waitForTimeout(500); assert.equal(await s().evaluate(() => playing), false);
  await p.click('[data-bn=home]'); await p.click('.latest [data-prac]'); await until(() => s()?.evaluate(() => !!document.getElementById('prGo')).catch(() => false)); await p.waitForTimeout(300); await s().click('#prGo'); await until(() => s().evaluate(() => PR.running && playing)); await p.waitForTimeout(900); await p.click('#tbtune'); eq(await s().evaluate(() => [PR.running, PR.done, playing]), [false, true, false]); await p.click('.tnclose'); await p.waitForTimeout(400); assert.ok(await s().locator('.prdone').isVisible(), 'the summary'); await ended(p); eq(errs(c), []);
});
test('real tool: English metronome stops too', real, async () => {
  S.realTools = true; const p = await studentLogin(await phone(), S, A); await p.click('#tblang'); await p.click('[data-bn=met]'); const m = () => frame(p, /whatsthekey(?!.*tuner)/); await until(() => m()?.evaluate(() => document.readyState === 'complete')); await p.waitForTimeout(400); await p.click('#tbtune'); await p.waitForTimeout(500); assert.equal(await m().evaluate(() => mRun), false, 'does not start'); await p.click('.tnclose'); await p.waitForTimeout(200); await m().click('#mgo'); await until(() => m().evaluate(() => mRun)); await p.click('#tbtune'); await until(async () => !await m().evaluate(() => mRun)); await p.waitForTimeout(700); assert.equal(await m().evaluate(() => mRun), false);
});
test("real tool: the metronome asks nothing about the tuning, and a tuner inside it lets go of the microphone", real, async () => {
  S.realTools = true; const D = await S.read(A); D.lessons[0].tuning = 'half'; await S.write(A, D); S.sync(); const c = await phone(), p = await studentLogin(c, S, A); await p.click('[data-bn=met]'); const m = () => frame(p, /whatsthekey(?!.*tuner)/);
  await until(() => m()?.evaluate(() => !!window.wtkTuner && document.readyState === 'complete').catch(() => false)); await p.waitForTimeout(700); assert.equal(await m().evaluate(() => !!document.querySelector('.spdlg')), false);
  await m().evaluate(() => wtkTuner.open()); await micOn(p); await p.click('#tbtune'); await until(() => p.evaluate(() => TR.length === 2)); await micOn(p); assert.equal(await p.evaluate(() => TR[0].readyState), 'ended'); await p.click('.tnclose'); await ended(p); eq(errs(c), []);
});
test('real tool: the microphone is let go: while the browser asks, before the tool is loaded, on leaving the page', real, async () => {
  S.realTools = true; const c = await phone(), p = await studentLogin(c, S, A); await p.evaluate(() => { window.GUM = 1500; }); await p.click('#tbtune'); await until(() => p.evaluate(() => TR.length === 1)); await p.click('.tnclose'); await p.waitForTimeout(2000); assert.equal(await ended(p), 1);
  await p.evaluate(() => { window.GUM = 0; }); S.slow = [[/whatsthekey\/(index\.html)?$/, 1500]]; const n = await p.evaluate(() => ASK); await p.click('#tbtune'); await p.waitForTimeout(300); await p.click('.tnclose'); await p.waitForTimeout(2200); assert.equal(await p.evaluate(() => ASK), n); S.slow = [];
  await p.click('#tbtune'); await micOn(p); await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))); assert.equal(await win(p), 0); await ended(p); await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await until(() => p.evaluate(() => history.state.i === 0)); await p.click('#tbtune'); await micOn(p); await p.goBack(); await until(async () => await win(p) === 0); await ended(p); eq(errs(c), []);
});
test('real tool: a low screen: the window fits, its inside scrolls, ✕ stays; inner panels', real, async () => {
  S.realTools = true; const c = await phone({ viewport: { width: 740, height: 340 } }), p = await studentLogin(c, S, A); await p.click('#tbtune'); await micOn(p); const b = await p.locator('.tnwin').boundingBox(); eq([b.width, b.y, b.height], [380, 16, 308]); assert.ok(await W(p).evaluate(() => { const e = document.querySelector('.tnc'); return e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY === 'auto'; })); await shot(p, 'tuner-low');
  await W(p).click('.tntn'); await W(p).waitForSelector('.tnpan'); const back = await W(p).locator('.tnpan .ph .ib').boundingBox(), x = await p.locator('.tnclose').boundingBox(); assert.ok(back.x > x.x + x.width, 'they do not overlap'); await W(p).locator('.tnpan .ph .ib').click(); assert.equal(await W(p).locator('.tnpan').count(), 0); assert.equal(await W(p).locator('.tnx').isVisible(), false);
});
