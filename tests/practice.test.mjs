// Practice of the lesson's patterns (student page 1.18, teacher page 1.16). The tests marked "real tool" need TOOLS_DIR (see harness.mjs).
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { openSite, studentLogin, teacherLogin, lesson, plain, day } from './harness.mjs';
import { students, files, A, B, C } from './fixtures.mjs';
const eq = assert.deepEqual, E = 'TestEEEE0005';
let S; const open = [], real = { skip: !process.env.TOOLS_DIR && 'needs TOOLS_DIR' };
const phone = async o => { const c = await S.phone(o); open.push(c); return c; }, desk = async () => { const c = await S.desk({ viewport: { width: 1280, height: 800 } }); open.push(c); return c; };
const until = async (fn, ms = 8000) => { const t = Date.now(); for (;;) { if (await fn()) return; if (Date.now() - t > ms) throw new Error('timeout: ' + fn); await new Promise(r => setTimeout(r, 60)); } };
const st = (name, s, m = '44') => ({ type: 'strum', name, m, res: s.length / (m === '68' ? 2 : 4), s });
const met = { type: 'metronome', bpm: 100, drums: 'rock' }, chords = { type: 'chords', chords: ['G'], capo: 0, title: 'x', new: [] };
const eight = [st('א', 'DDDD'), st('ב', 'D-D-D-DU'), st('ג', 'D-DUD-DU'), st('ד', 'D-DU-UDU'), st('ה', 'DUDUDUDU'), st('ו', 'D--U-UD-'), st('ז', 'D-D--UDU'), st('ח', 'D-DUD-DUD-DUD-DU')];
const student = lessons => ({ plain: plain(E, 'מאיה בדיקה', lessons), code: '999900001111' });
const src = async p => { const u = new URL(await p.getAttribute('.view:last-child iframe', 'src')); return { q: u.search, h: u.hash.slice(0, 3), d: JSON.parse(Buffer.from(u.hash.slice(3), 'base64url')) }; };
const views = p => p.locator('.view').count(), home = p => until(async () => await p.isVisible('#page') && await views(p) === 0);
const frame = p => p.frames().find(f => /strumstorage/.test(f.url()) && !f.isDetached());
const close = async p => { await until(() => frame(p)?.evaluate(() => document.readyState === 'complete' && !!document.body)); await frame(p).evaluate(() => parent.postMessage({ type: 'sp-close' }, location.origin)); };
before(async () => { S = await openSite(); });
after(async () => { await S.close(); });
beforeEach(async () => { for (const c of open.splice(0)) await c.close(); S.realTools = false; await S.setStudents(students(), files()); });
const use = (...lessons) => S.setStudents([student(lessons), ...students()], files());

test('an old lesson without settings: one button, tempo of its metronome, one bar, 5 minutes', async () => {
  const c = await phone(), p = await studentLogin(c, S, A); assert.equal(await p.locator('.latest [data-prac]').count(), 1); assert.equal(await p.textContent('.latest .pry small'), 'פריטה אחת · 5 דקות'); assert.equal(await p.locator('.latest .fold').count(), 0);
  await p.click('.latest [data-prac]'); let x = await src(p); assert.equal(x.h, '#s='); assert.match(x.q, /embed=1&student=1/); eq(x.d, { t: 'שיעור בדיקה 3', m: '44', f: 0, r: [[1, 'DDDD', 'רבעים']], p: 1, b: 100, e: 1, n: 5 });
  await p.goBack(); await home(p); await p.click('.latest .row.k-strum'); x = await src(p); assert.equal(x.h, '#p='); assert.equal(x.d.b, 100); await p.goBack(); await home(p);
  await p.click('[data-nv="1"]'); await p.click('.latest [data-prac]'); x = await src(p); eq([x.d.b, x.d.r.length], [90, 1]); eq(c.errors, []);
});
test('settings of the lesson, its own patterns only, in order; more than 3 are folded and the rest stays visible', async () => {
  await use(lesson(1, -9, { did: [st('ישנה', 'DDDDDDDD')] }), lesson(2, -2, { did: [...eight, chords, met], strumPr: { bpm: 72, every: 4, min: 10 } }));
  const p = await studentLogin(await phone(), S, E); assert.equal(await p.textContent('.latest .pry small'), '8 פריטות · 10 דקות');
  assert.equal(await p.isVisible('.latest .row.k-strum'), false); assert.ok(await p.isVisible('.latest .row.k-chord') && await p.isVisible('.latest .row.k-met')); await p.click('.latest .fold summary'); assert.equal(await p.locator('.latest .row.k-strum:visible').count(), 8);
  await p.click('.latest .row.k-strum >> nth=3'); let x = await src(p); eq([x.d.n, x.d.b], ['ד', 72]); await p.goBack(); await home(p);
  await p.click('.latest [data-prac]'); x = await src(p); eq(x.d.r.map(r => r[2]), [...'אבגדהוזח']); eq([x.d.b, x.d.e, x.d.n], [72, 4, 10]);
});
test('settings that are not valid fall back; a lesson without patterns has no button', async () => {
  await use(lesson(1, -9, { did: [chords, met] }), lesson(2, -2, { did: [eight[0]], strumPr: { bpm: 999, every: 3, min: 0 } }));
  const p = await studentLogin(await phone(), S, E); await p.click('.latest [data-prac]'); const { d } = await src(p); eq([d.b, d.e, d.n], [80, 1, 5]); await p.goBack(); await home(p); await p.click('[data-nv="1"]'); assert.equal(await p.locator('.latest [data-prac]').count(), 0);
});
test('4/4 and 6/8 together: a button for each, no pattern is lost; English', async () => {
  await use(lesson(1, -2, { did: [eight[0], st('שש', 'DUDUDU', '68'), eight[1]] }));
  const p = await studentLogin(await phone({ locale: 'en-US' }), S, E); await p.click('#tbset'); await p.click('[data-l=en]'); await p.click('[data-bn=home]'); await until(() => p.isVisible('.latest .pry'));
  eq(await p.locator('.latest [data-prac]').allTextContents(), ['▶ Practice the strums · 4/4', '▶ Practice the strums · 6/8']); assert.equal(await p.textContent('.latest .pry small'), '3 patterns · 5 minutes'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click('.latest [data-prac="0"]'); let x = await src(p); eq([x.d.m, x.d.r.length], ['44', 2]); assert.match(x.q, /lang=en/); await p.goBack(); await home(p); await p.click('.latest [data-prac="1"]'); x = await src(p); eq([x.d.m, x.d.r], ['68', [[3, 'DUDUDU', 'שש']]]);
  await p.click('[data-bn=strum]'); eq(await p.locator('.view [data-prac]').allTextContents(), ['▶ Play them all · 4/4', '▶ Play them all · 6/8']);
});
test('patterns tab: newest lesson first, then the order of the lesson; "play them all" uses the last lesson\'s settings', async () => {
  await use(lesson(1, -9, { did: [st('ישנה1', 'DDDDDDDD'), st('ישנה2', 'D-D-DDDD')] }), lesson(2, -2, { did: eight.slice(0, 3), strumPr: { bpm: null, every: 2, min: 7 } }));
  const p = await studentLogin(await phone(), S, E); await p.click('[data-bn=strum]'); await p.waitForSelector('.view .pat'); eq((await p.locator('.view .pat small').allTextContents()).map(t => t.match(/▶(\S+)/)[1]), ['א', 'ב', 'ג', 'ישנה1', 'ישנה2']);
  await p.click('.view [data-prac]'); const { d } = await src(p); eq([d.p, d.b, d.e, d.n, d.r.length], [1, 80, 2, 7, 5]);
});
test('"close" in the tool: back to the lesson or to the list, and the phone\'s back button still needs one press', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('.latest [data-prac]'); await close(p); await home(p);
  await p.click('.latest .row.k-strum'); await p.evaluate(() => postMessage({ type: 'sp-close' }, location.origin)); await p.waitForTimeout(300); assert.equal(await views(p), 1, 'only the open tool may close itself'); await close(p); await home(p);
  await p.click('[data-bn=strum]'); await p.click('.view .pat'); await until(async () => await views(p) === 2); await close(p); await until(async () => await views(p) === 1); assert.ok(await p.isVisible('.view .pat'));
  await p.click('.view [data-prac]'); await until(async () => await views(p) === 2); await close(p); await until(async () => await views(p) === 1); await p.goBack(); await home(p);
  await p.click('.latest [data-prac]'); await p.goBack(); await home(p); await p.click('.latest [data-prac]'); await p.click('[data-bn=strum]'); await p.waitForSelector('.view .pat'); assert.equal(await views(p), 1);
});

const openSt = async (p, id) => { await p.click(`[data-id=${id}]`); await p.waitForSelector('#addL'); await until(async () => (await p.textContent('#det h2')) === await p.evaluate(i => IDX.students.find(s => s.id === i).name, id)); };
const save = async p => { await p.click('#lsb'); await p.waitForSelector('#addL'); }, form = p => p.evaluate(() => ['#l-pb', '#l-pe', '#l-pm'].map(q => document.querySelector(q).value));
for (const [name, ctx] of [['390', phone], ['1280', desk]]) test('teacher ' + name + ': practice settings are saved in the lesson, kept in an edit, and offered in the next lesson', async () => {
  const p = await teacherLogin(await ctx()); await openSt(p, C); await p.click('#addL'); eq(await form(p), ['', '1', '5']); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.fill('#l-title', 'עם פריטות'); await p.click('[data-sl="2"]'); await p.fill('#l-pb', '76'); await p.selectOption('#l-pe', '4'); await p.fill('#l-pm', '8'); await save(p); let L = (await S.read(C)).lessons[0]; eq(L.strumPr, { bpm: 76, every: 4, min: 8 }); eq(L.did.map(x => x.type), ['strum']);
  await p.click('[data-e="2"]'); eq(await form(p), ['76', '4', '8']); await p.fill('#l-title', 'כותרת'); await save(p); L = (await S.read(C)).lessons[0]; eq([L.title, L.strumPr], ['כותרת', { bpm: 76, every: 4, min: 8 }]);
  await p.click('#addL'); eq(await form(p), ['', '4', '8']); await p.fill('#l-title', 'בלי פריטות'); await save(p); L = (await S.read(C)).lessons[0]; assert.equal('strumPr' in L, false);
});
test('teacher: an old lesson opens with the defaults', async () => { const p = await teacherLogin(await phone()); await openSt(p, A); await p.click('[data-e="3"]'); eq(await form(p), ['', '1', '5']); });

for (const [name, ctx] of [['390', phone], ['1280', desk]]) test('real tool ' + name + ': 2 presses from the lesson to playing; the student\'s own storage does not change', real, async () => {
  await use(lesson(1, -2, { did: [...eight, chords], strumPr: { bpm: 90, every: 2, min: 3 } })); S.realTools = true; const c = await ctx(), p = await studentLogin(c, S, E), K = 'strumstorage.v1';
  await p.evaluate(k => localStorage.setItem(k, JSON.stringify({ lang: 'he', sig: '68', bpms: { 44: 111, 34: 90, 68: 150 }, sheets: [{ id: 's1', title: 'שלי', m: '44', rows: [{ res: 1, s: 'DDDD', name: 'x' }] }], mine: [] })), K); const get = () => p.evaluate(k => localStorage.getItem(k), K), was = await get(), T = p.frameLocator('.view iframe');
  await p.click('.latest [data-prac]'); await T.locator('#prGo').click(); await until(() => frame(p).evaluate(() => playing && PR.running && curBpm() === 90 && S.pr.every === 2 && PR.pool.length === 8)); await T.locator('#prStop').click(); await T.locator('#prBack').click(); await home(p); assert.equal(await get(), was);
  await p.click('.latest .fold summary'); await p.click('.latest .row.k-strum >> nth=3'); await T.locator('#rcvCard .pplay').click(); await T.locator('#rcv [data-bpm="5"]').click(); assert.equal(await T.locator('#lesBpm').innerText(), '95 BPM'); await T.locator('#rcvView').click(); await home(p); assert.equal(await get(), was); eq(c.errors, []);
});
