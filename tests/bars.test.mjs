// The bars of a lesson's tab (student page 1.20, teacher page 1.17). The tests marked "real tool" need TOOLS_DIR (see harness.mjs). SHOTS=/folder saves pictures.
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openSite, studentLogin, teacherLogin, lesson, plain } from './harness.mjs';
import { students, files, A, C, GP, GP2 } from './fixtures.mjs';
const eq = assert.deepEqual, E = 'TestEEEE0005', G3 = 'ad11bb22cc33dd44ee55', T = process.env.TOOLS_DIR, real = { skip: !T && 'needs TOOLS_DIR' };
let S, gp; const open = [];
const phone = async o => { const c = await S.phone(o); open.push(c); return c; }, desk = async () => { const c = await S.desk({ viewport: { width: 1280, height: 800 } }); open.push(c); return c; };
const until = async (fn, ms = 10000) => { const t = Date.now(); for (;;) { if (await fn()) return; if (Date.now() - t > ms) throw new Error('timeout: ' + fn); await new Promise(r => setTimeout(r, 60)); } };
const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, n + '.png') }); };
const f3 = { fid: G3, name: 'טאב ארוך', ext: 'gp', kind: 'GP', size: 10 }, tab = bars => ({ type: 'tab', title: 'טאב ארוך', bars, file: f3, track: null });
const use = (...ls) => S.setStudents([{ plain: plain(E, 'מאיה בדיקה', ls), code: '999900001111' }, ...students()], { ...files(), [G3]: { sid: E, bytes: gp || Buffer.from('gp-c') } });
const one = bars => use(lesson(1, -2, { did: [tab(bars)], files: [f3] }));
const frame = p => p.frames().find(f => /tabstorage/.test(f.url()) && !f.isDetached()), msg = async p => { await until(() => frame(p)?.evaluate(() => (window.GOT || []).length > 0).catch(() => false)); return frame(p).evaluate(() => { const m = GOT[0]; return { t: m.type, b: m.bars, f: m.files && m.files.map(x => 'bars' in x) }; }); };
const home = p => until(async () => await p.isVisible('#page') && await p.locator('.view').count() === 0);
before(async () => { S = await openSite(); if (!T) return; S.realTools = true;
  const c = await S.desk(), p = await c.newPage(); await p.goto('https://deankilll.github.io/tabstorage/'); await p.waitForFunction(() => window.__tab && __tab.api());
  gp = Buffer.from(await p.evaluate(() => { const bars = Array.from({ length: 40 }, (_, i) => ({ ts: [4, 4], ro: false, rc: 0, b: [1, 2, 3, 4].map(s => ({ d: 4, dot: false, tu: false, r: false, n: { [s]: { f: i % 9 } } })) })), st = new alphaTab.Settings(), im = new alphaTab.importer.AlphaTexImporter(); im.initFromString(__tab.songTex({ id: 'x', title: 'Made up', tempo: 100, tuning: 'std', capo: 0, bars }, { title: true }), st); return [...new alphaTab.exporter.Gp7Exporter().export(im.readScore(), st)]; })); await c.close(); });
after(async () => { await S.close(); });
beforeEach(async () => { for (const c of open.splice(0)) await c.close(); S.realTools = false; await S.setStudents(students(), files()); });

for (const [text, bars, en] of [['תיבות 5–12', { from: 5, to: 12 }, 'Bars 5–12'], ['תיבה 5', { from: 5, to: 5 }, 'Bar 5'], ['', undefined, ''], ['תיבות 12–5', undefined, 'Bars 12–5'], ['תיבות 1–4, 9–12', undefined, null]]) test('student: "' + text + '"', async () => {
  await one(text); const c = await phone(), p = await studentLogin(c, S, E); assert.equal(await p.textContent('.latest .row.k-tab small'), text); await p.click('.latest .row.k-tab'); eq(await msg(p), { t: 'sp-tab', b: bars, f: undefined });
  await p.goBack(); await home(p); await p.click('[data-bn=tab]'); eq(await msg(p), { t: 'sp-tabs', b: undefined, f: [false] }); // the tabs list: as before
  if (en) { await p.click('#tbset'); await p.click('[data-l=en]'); await p.click('[data-bn=home]'); await until(async () => await p.textContent('.latest .row.k-tab small') === en); } eq(c.errors, []);
});
test('an old lesson without bars; the patterns tool gets the student id', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('.latest .row.k-tab'); eq(await msg(p), { t: 'sp-tab', b: undefined, f: undefined }); await p.goBack(); await home(p);
  const src = () => p.getAttribute('.view:last-child iframe', 'src'); await p.click('.latest .row.k-strum'); assert.match(await src(), new RegExp('\\?embed=1&student=1&sid=' + A + '.*#p=')); await p.goBack(); await home(p);
  await p.click('.latest [data-prac]'); assert.match(await src(), new RegExp('&sid=' + A + '.*#s='));
});

const openSt = async (p, id) => { await p.click(`[data-id=${id}]`); await p.waitForSelector('#addL'); await until(async () => (await p.textContent('#det h2')) === await p.evaluate(i => IDX.students.find(s => s.id === i).name, id)); };
const save = async p => { await p.click('#lsb'); await p.waitForSelector('#addL'); }, tabs = async (id, n) => (await S.read(id)).lessons.find(l => l.n === n).did.filter(x => x.type === 'tab').map(x => x.bars);
const up = (...n) => n.map(name => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from('gp ' + name) }));
for (const [name, ctx] of [['390', phone], ['1280', desk]]) test('teacher ' + name + ': the field is saved, checked, kept and changed', async () => {
  const c = await ctx(), p = await teacherLogin(c); await openSt(p, C); await p.click('#addL'); await p.fill('#l-title', 'עם טאבים'); await p.setInputFiles('#l-file', up('דף.pdf', 'שיר ארוך עם שם ארוך.gp', 'אחר.gp5', 'שלישי.gpx')); const F = i => p.locator('#l-files [data-b]').nth(i);
  assert.equal(await p.locator('#l-files [data-b]').count(), 3); await F(0).fill('5-12'); await F(1).fill('7'); await p.locator('#l-files').scrollIntoViewIfNeeded(); await shot(p, 'teacher-' + name);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#l-files input,#l-files button')].every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width > 20; }) && [...document.querySelectorAll('#l-files .fnm')].every(x => x.offsetWidth >= 100)));
  const n0 = S.log.filter(x => /PATCH/.test(x)).length; for (const v of ['12-5', '0', 'abc', '5-', '1-4, 9']) { await F(2).fill(v); await p.click('#lsb'); await until(async () => /תיבות/.test(await p.textContent('#lerr')) && /תיבות/.test(await p.textContent('.toast'))); assert.ok(await p.isVisible('#lsb')); } assert.equal(S.log.filter(x => /PATCH/.test(x)).length, n0, 'nothing was saved'); await shot(p, 'teacher-bad-' + name);
  await F(2).fill(' 3 – 3 '); await save(p); eq(await tabs(C, 2), ['תיבות 5–12', 'תיבה 7', 'תיבה 3']);
  await p.click('[data-e="2"]'); eq([await F(0).inputValue(), await F(1).inputValue(), await F(2).inputValue()], ['5-12', '7', '3']); await p.fill('#l-title', 'כותרת'); await save(p); eq(await tabs(C, 2), ['תיבות 5–12', 'תיבה 7', 'תיבה 3']);
  await p.click('[data-e="2"]'); await p.click('#l-files [data-x="0"]'); eq(await F(0).inputValue(), '5-12'); await F(0).fill('6-9'); await F(1).fill(''); await save(p); eq(await tabs(C, 2), ['תיבות 6–9', '', 'תיבה 3']); eq(c.errors, []);
});
test('teacher: an old lesson, and an old text that the field does not know, stay as they are', async () => {
  await one('תיבות 1–4, 9–12'); const p = await teacherLogin(await phone()); await openSt(p, A); await p.click('[data-e="3"]'); assert.equal(await p.inputValue('#l-files [data-b]'), ''); await p.fill('#l-title', 'חדש'); await save(p); eq(await tabs(A, 3), ['']);
  await p.click('#back').catch(() => {}); await openSt(p, E); await p.click('[data-e="1"]'); await p.fill('#l-title', 'חדש'); await save(p); eq(await tabs(E, 1), ['תיבות 1–4, 9–12']);
});

const errs = c => c.errors.filter(e => !/fonts\.googleapis/.test(e)); // the test browser has no internet
const st = p => frame(p).evaluate(() => ({ sel: __tab.sel && [__tab.sel.a.bar + 1, __tab.sel.b.bar + 1], loop: __tab.set.loop, top: document.getElementById('sheet').scrollTop, play: __tab.diag().state }));
const ready = async p => { await until(() => frame(p)?.evaluate(() => !!window.__tab && !document.body.classList.contains('noTabs') && __tab.song.title === 'Made up').catch(() => false)); await p.waitForTimeout(900); };
for (const [name, ctx] of [['390', phone], ['1280', desk]]) test('real tool ' + name + ': the lesson opens on its bars, a new song and a saved one; the tabs list as before', real, async () => {
  await one('תיבות 21–28'); S.realTools = true; const c = await ctx(), p = await studentLogin(c, S, E); await shot(p, 'lesson-' + name);
  for (const x of ['new', 'saved']) { await p.click('.latest .row.k-tab'); await ready(p); const s = await st(p); assert.ok(await frame(p).evaluate(() => { const r = document.getElementById('bSet').getBoundingClientRect(); return r.left < 60; }), 'the settings are in the corner'); eq([s.sel, s.loop, s.play], [[21, 28], true, 0], x); assert.ok(s.top > 50 || name === '1280'); if (x === 'new') await shot(p, 'open-' + name); await p.goBack(); await home(p); }
  await p.click('[data-bn=tab]'); await ready(p); const s = await st(p); eq([s.sel, s.loop], [null, false]); await shot(p, 'tabs-' + name); eq(errs(c), []);
});
test('real tool: bars past the end open as before; an older TabStorage ignores the bars', real, async () => {
  await one('תיבות 30–41'); S.realTools = true; let p = await studentLogin(await phone(), S, E); await p.click('.latest .row.k-tab'); await ready(p); eq((await st(p)).sel, null);
  await one('תיבות 5–12'); const c = await phone({ serviceWorkers: 'block' }); await c.route(/tabstorage\/(\?|index|$)/, r => r.fulfill({ contentType: 'text/html', body: readFileSync(join(T, 'tabstorage/versions/tabstorage-v1.0.39.html'), 'utf8') })); p = await studentLogin(c, S, E); await p.click('.latest .row.k-tab'); await ready(p); eq((await st(p)).sel, null); assert.equal(await frame(p).locator('#bExport').isVisible(), true); eq(errs(c), []);
});
test('real tool: an older student page with the new TabStorage', real, async () => {
  await one('תיבות 5–12'); S.realTools = true; const c = await phone({ serviceWorkers: 'block' }); await c.route(/\/lessons\/(\?|index|$|#)/, r => r.fulfill({ contentType: 'text/html', body: readFileSync(new URL('../versions/index-v1.19.html', import.meta.url), 'utf8') })); const p = await studentLogin(c, S, E); await p.click('.latest .row.k-tab'); await ready(p); eq((await st(p)).sel, null); eq(errs(c), []);
});
