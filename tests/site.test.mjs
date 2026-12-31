// node --test tests/*.test.mjs        (Playwright + Chromium; see harness.mjs. SITE_DIR=… runs the same tests on another copy of the site)
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openSite, studentLogin, teacherLogin, lesson, plain, day, SITE, TEACHER, ROOT } from './harness.mjs';
import { students, files, A, B, C, CHF, GP } from './fixtures.mjs';
const eq = assert.deepEqual;
let S; const open = [];
const phone = async o => { const c = await S.phone(o); open.push(c); return c; }, desk = async () => { const c = await S.desk(); open.push(c); return c; };
before(async () => { S = await openSite(); });
after(async () => { await S.close(); });
beforeEach(async () => { for (const c of open.splice(0)) await c.close(); Object.assign(S, { publish: true, down: false, lose: false, realTools: false, slow: [], fail: [], notes: [] }); S.over.clear(); await S.setStudents(students(), files()); });
const clean = c => eq(c.errors, []);
const until = async (fn, ms = 8000) => { const t = Date.now(); for (;;) { if (await fn()) return; if (Date.now() - t > ms) throw new Error('timeout: ' + fn); await new Promise(r => setTimeout(r, 60)); } };
const views = p => p.locator('.view').count();
const got = async p => { const f = p.frames().find(f => /tabstorage/.test(f.url())); return f ? f.evaluate(() => (window.GOT || []).map(m => [m.type, m.files ? m.files.map(f => f.name) : m.name])) : []; };
const fits = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= p.viewportSize().width, 'no sideways scroll');

/* ---------- student: opening ---------- */
test('student: wrong code, then the right one with spaces; remembered after refresh', async () => {
  const c = await phone(), p = await c.newPage(); await p.goto(SITE + '#' + A);
  await p.fill('#pw', '000000000000'); await p.click('#gob'); await p.waitForFunction(() => document.querySelector('#err').textContent === 'הקוד לא נכון');
  await p.fill('#pw', '1111 2222 3333'); await p.click('#gob'); await p.waitForSelector('#bnav:not(.hide)');
  assert.match(await p.textContent('#title'), /נועם בדיקה/); await fits(p); await p.reload(); await p.waitForSelector('.latest'); assert.equal(await p.isVisible('#lock'), false); clean(c);
});
test('student: a link that does not exist', async () => { const p = await (await phone()).newPage(); await p.goto(SITE + '#Nobody000000'); await p.waitForFunction(() => document.querySelector('#title').textContent === 'הקישור לא נמצא'); });
test('student: no connection is not "link not found", and the page recovers', async () => {
  const c = await phone(), p = await c.newPage(); S.down = /lessons\/data\//; await p.goto(SITE + '#' + A); await until(async () => await p.textContent('#title') === 'לא הצלחתי לטעון, נסו שוב');
  S.down = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForSelector('#lock:not(.hide)');
});
test('student: another personal link in the same tab opens the other page', async () => {
  const p = await studentLogin(await phone(), S, A); await p.goto(SITE + '#' + B); await p.waitForSelector('#lock:not(.hide)'); await p.fill('#pw', S.codes[B]); await p.click('#gob'); await p.waitForFunction(() => /שירה/.test(document.title));
});

/* ---------- student: tabs and tools ---------- */
test('tabs: the tab hands over the files of all lessons, oldest first', async () => {
  const c = await phone(), p = await studentLogin(c, S, A); await p.click('[data-bn=tab]'); await until(async () => (await got(p)).length);
  eq(await got(p), [['sp-tabs', ['טאב מומצא א.gp', 'טאב מומצא ב.gp']]]); assert.ok(await p.locator('.view iframe.on').count()); clean(c);
});
test('tabs: one missing file does not block the others', async () => {
  const p = await studentLogin(await phone(), S, A); S.fail = [[new RegExp('files/' + GP), 404]]; await p.click('[data-bn=tab]'); await until(async () => (await got(p)).length);
  eq(await got(p), [['sp-tabs', ['טאב מומצא ב.gp']]]); assert.equal(await p.textContent('.toast'), 'לא הצלחתי לפתוח את הקובץ');
});
const tool = (noTabs) => `<!doctype html><body class="${noTabs ? 'noTabs' : ''}">tool<script>window.GOT=[];addEventListener('message',e=>GOT.push(e.data));if(location.hash)parent.postMessage({type:'sp-ready'},'*')</script>`;
for (const [name, noTabs, visible] of [['first visit shows loading and not "no tabs yet"', true, false], ['saved tabs show at once', false, true]]) test('tabs, slow connection: ' + name, async () => {
  const c = await phone(); await c.route('**/tabstorage/**', r => r.fulfill({ contentType: 'text/html', body: tool(noTabs) })); const p = await studentLogin(c, S, A); S.slow = [[/files\//, 2500]];
  await p.click('[data-bn=tab]'); await p.waitForTimeout(1200); assert.equal(await p.locator('.view iframe.on').count() > 0, visible); assert.equal(await p.locator('.view .loading').count() > 0, !visible);
  await p.waitForSelector('.view iframe.on'); assert.equal(await p.locator('.view .loading').count(), 0); await until(async () => (await got(p)).length); eq((await got(p))[0][0], 'sp-tabs');
});
test('bottom bar: after one pattern or tab was opened from a lesson, the tab opens its full list', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('.latest .row.k-strum'); await p.click('[data-bn=strum]'); await p.waitForSelector('.view .pat'); assert.equal(await p.locator('.view .pat').count(), 2);
  await p.click('[data-bn=home]'); await p.click('.latest .row.k-tab'); await until(async () => (await got(p)).length); await p.click('[data-bn=tab]'); await until(async () => { const g = await got(p).catch(() => []); return g.length && g[0][0] === 'sp-tabs'; }); assert.equal(await views(p), 1);
});
test('the language is switched on the first screen only, in one press; the tools open in the new language', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('[data-bn=met]'); assert.equal(await p.locator('#tblang').count(), 0); await p.click('[data-bn=home]'); assert.equal(await p.textContent('#tblang'), 'EN'); await p.click('#tblang'); assert.equal(await p.textContent('#tblang'), 'עב'); assert.equal(await p.getAttribute('html', 'dir'), 'ltr'); await p.click('[data-bn=met]');
  assert.equal(await p.isVisible('#page'), false); assert.equal(await views(p), 1); assert.equal(await p.textContent('#topbar [aria-pressed=true]'), 'Metronome'); assert.match(await p.getAttribute('.view iframe', 'src'), /lang=en/);
  await p.goBack(); await until(() => p.isVisible('#page')); assert.equal(await views(p), 0);
});
test('phone back button after switching tabs: one press returns to the lesson', async () => {
  const p = await studentLogin(await phone(), S, A), page = () => until(async () => await p.isVisible('#page') && await views(p) === 0);
  await p.click('[data-bn=chord]'); await p.click('#allc'); await until(async () => await views(p) === 2); await p.click('[data-bn=strum]'); await until(async () => await views(p) === 1); await p.goBack(); await page();
  await p.click('[data-bn=chord]'); await p.click('#allc'); await until(async () => await views(p) === 2); await p.goBack(); await until(async () => await views(p) === 1); await p.goBack(); await page();
  await p.click('[data-bn=strum]'); await p.click('[data-bn=home]'); await p.click('[data-bn=chord]'); await p.goBack(); await page(); assert.match(p.url(), /lessons/);
  await p.goForward().catch(() => {}); await p.waitForTimeout(500); await page(); await p.click('[data-bn=strum]'); await p.goBack(); await page();
});
test('refresh inside a tool, then the phone\'s back button', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('[data-bn=met]'); await p.reload(); await p.waitForSelector('#bnav:not(.hide)'); await p.click('[data-bn=chord]'); await p.goBack(); await until(async () => await views(p) === 0);
});
test('no lessons yet, patterns open: nothing is marked "new"', async () => {
  const c = await phone(), p = await studentLogin(c, S, B); await p.click('[data-bn=strum]'); await p.waitForSelector('.view .pat'); assert.equal(await p.locator('.view .new').count(), 0); await p.click('[data-bn=tab]'); await p.waitForSelector('.view iframe.on'); eq(await got(p), []); clean(c);
});
test('every chord in the teacher\'s picker has a diagram', async () => {
  const names = readFileSync(ROOT + '/teacher.html', 'utf8').match(/const CHG=(\[\[.*?\]\])\.map/)[1].match(/'[^']+'/g).map(x => x.slice(1, -1)).filter((_, i) => i % 2).join(' ').split(' ');
  const p = await studentLogin(await phone(), S, A); assert.ok(names.length > 20); eq(await p.evaluate(n => n.filter(c => !SHAPES[c]), names), []);
});
test('files: download is the decrypted original', async () => {
  const p = await studentLogin(await phone(), S, A); await p.click('.latest [data-file="1"]'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.view [data-dl]')]); await p.goBack(); await until(() => p.isVisible('#page')); assert.equal(d.suggestedFilename(), 'דף מומצא.pdf'); assert.equal(readFileSync(await d.path(), 'utf8'), '%PDF-1.4 invented');
  S.down = /files\//; await p.click('.latest [data-file="0"]'); await p.waitForFunction(() => /ההורדה לא הצליחה/.test(document.querySelector('.toast')?.textContent)); assert.equal(await p.locator('.busy').count(), 0);
});

/* ---------- student: note to the teacher and practice days ---------- */
test('note: text and practice days, in the page\'s order', async () => {
  const c = await phone(), p = await studentLogin(c, S, A), send = '.tnote button', names = 'אבגדהוש', w = new Date(day(-2) + 'T12:00').getDay();
  await p.evaluate(() => { window.SH = []; Object.defineProperty(navigator, 'share', { value: async o => { SH.push(o.text); }, configurable: true }); });
  assert.equal(await p.isDisabled(send), true); await p.click('.latest [data-day="2"]'); await p.click('.latest [data-day="0"]'); await p.click(send);
  await p.fill('.tnote textarea', ' היה קשה\nבתיבה 3 '); await p.click(send); await p.click('.latest [data-day="0"]'); await p.click(send); await p.click('.latest [data-day="2"]'); await p.click(send);
  const head = 'נועם בדיקה · שיעור 3', d0 = names[w], d2 = names[(w + 2) % 7];
  eq(await p.evaluate(() => SH), [`${head}\nתרגלתי 2 ימים: ${d0}, ${d2}`, `${head}\nהיה קשה\nבתיבה 3\nתרגלתי 2 ימים: ${d0}, ${d2}`, `${head}\nהיה קשה\nבתיבה 3\nתרגלתי יום אחד: ${d2}`, `${head}\nהיה קשה\nבתיבה 3`]);
  await p.reload(); await p.waitForSelector('.tnote textarea'); assert.equal(await p.inputValue('.tnote textarea'), ' היה קשה\nבתיבה 3 '); clean(c);
});
for (const works of [true, false]) test('note: no share window and a blocked clipboard, copy ' + (works ? 'falls back' : 'says it failed'), async () => {
  const p = await studentLogin(await phone(), S, A); await p.evaluate(w => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); navigator.clipboard.writeText = () => Promise.reject(new Error('no')); document.execCommand = () => { window.COPIED = document.activeElement.value; return w; }; }, works);
  await p.fill('.tnote textarea', 'שלום'); await p.click('.tnote button'); await p.waitForSelector('.toast'); assert.equal(await p.textContent('.toast'), works ? 'הועתק, אפשר להדביק בוואטסאפ' : 'לא הצלחתי להעתיק'); if (works) assert.equal(await p.evaluate(() => COPIED), 'נועם בדיקה · שיעור 3\nשלום');
});
test('practice days: today is right after the clock moves to summer time', async () => {
  const D = 'TestDDDD0004'; await S.setStudents([{ plain: plain(D, 'דנה בדיקה', [{ ...lesson(1, 0), date: '2027-03-24' }]), code: '777788889999' }]);
  const p = await (await phone()).newPage(); await p.clock.setFixedTime(new Date('2027-03-28T12:00:00+03:00')); await p.goto(SITE + '#' + D); await p.fill('#pw', '777788889999'); await p.click('#gob'); await p.waitForSelector('.days');
  assert.equal(await p.getAttribute('.latest .d.today', 'data-day'), '4'); assert.equal(await p.isDisabled('.latest .d.today'), false);
});
test('practice days: the page stayed open past midnight', async () => {
  const p = await (await phone()).newPage(); await p.clock.setFixedTime(new Date(day(0) + 'T20:00:00+02:00')); await p.goto(SITE + '#' + A); await p.fill('#pw', S.codes[A]); await p.click('#gob'); await p.waitForSelector('.days'); assert.equal(await p.isDisabled('.latest [data-day="3"]'), true);
  await p.fill('.tnote textarea', 'נשאר'); await p.clock.setFixedTime(new Date(day(1) + 'T09:00:00+02:00')); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); assert.equal(await p.isDisabled('.latest [data-day="3"]'), false); assert.equal(await p.inputValue('.tnote textarea'), 'נשאר');
});

/* ---------- offline and version updates ---------- */
const cached = p => p.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).map(r => r.url.split('/lessons/')[1]); return o; });
const has = (p, ...need) => until(async () => { const all = Object.values(await cached(p)).flat(); return need.every(n => all.includes(n)); });
const offline = async (p, id) => { S.down = true; await p.goto('about:blank'); await p.goto(SITE + '#' + id); await p.waitForSelector('.latest'); S.down = false; };
test('offline: the page opens after one visit', async () => { const p = await studentLogin(await phone(), S, A); await has(p, 'index.html', 'data/' + A + '.json', 'fonts/karantina-hebrew-700-normal.woff2'); await offline(p, A); });
test('version update: new page at once, and it still opens offline with the lesson files', async () => {
  const p = await studentLogin(await phone(), S, A); await has(p, 'index.html', 'data/' + A + '.json'); await p.click('.latest [data-file="1"]'); const file = 'files/ff11bb22cc33dd44ee55.bin'; await has(p, file);
  S.over.set('sw.js', readFileSync(ROOT + '/sw.js', 'utf8').replace(/lessons-v[\d.]+/, 'lessons-v9.99')); S.over.set('index.html', readFileSync(ROOT + '/index.html', 'utf8').replace(/VERSION='v[\d.]+'/, "VERSION='v9.99'"));
  await p.goto('about:blank'); await p.goto(SITE + '#' + A); await p.waitForSelector('footer'); assert.match(await p.textContent('footer'), /v9\.99/);
  await until(async () => { const k = Object.keys(await cached(p)); return k.length === 1 && k[0] === 'lessons-v9.99'; }, 20000); await has(p, 'index.html', 'data/' + A + '.json', file); await offline(p, A); assert.match(await p.textContent('footer'), /v9\.99/);
});
test('server error or a very slow connection: the saved copy is shown', async () => {
  const p = await studentLogin(await phone(), S, A); await has(p, 'index.html', 'data/' + A + '.json'); S.fail = [[/github\.io\/lessons\/(data|$)/, 503]]; await p.goto('about:blank'); await p.goto(SITE + '#' + A); await p.waitForSelector('.latest');
  S.fail = []; S.slow = [[/github\.io\/lessons/, 30000]]; await p.goto('about:blank'); await p.goto(SITE + '#' + A, { waitUntil: 'commit' }); await p.waitForSelector('.latest', { timeout: 20000 });
});
test('offline: another page of the site does not take the place of the student page', async () => {
  const c = await phone(), p = await studentLogin(c, S, A); await has(p, 'index.html', 'data/' + A + '.json'); S.over.set('preview/start.html', '<title>OTHER</title>'); const q = await c.newPage(); await q.goto(SITE + 'preview/start.html'); await has(p, 'preview/start.html').catch(() => {}); await offline(p, A);
});
test('offline copy never holds the teacher page or index', async () => { const c = await phone(), p = await studentLogin(c, S, A); await has(p, 'index.html'); const t = await teacherLogin(c, { token: false }); await t.waitForTimeout(500); assert.ok(!Object.values(await cached(p)).flat().some(u => /teacher/.test(u))); });

test('the tools do not delete the saved copy of the student page', { skip: !process.env.TOOLS_DIR && 'needs TOOLS_DIR' }, async () => {
  S.realTools = true; const p = await studentLogin(await phone(), S, A); await has(p, 'index.html', 'data/' + A + '.json');
  for (const [k, pre] of [['tab', 'tab-'], ['met', 'wtk-']]) { await p.click(`[data-bn=${k}]`); await until(async () => (await p.evaluate(() => caches.keys())).some(x => x.startsWith(pre)), 20000); }
  await p.click('[data-bn=strum]'); await p.click('#store'); await until(async () => (await p.evaluate(() => caches.keys())).some(x => x.startsWith('strum-')), 20000);
  await p.click('[data-bn=chord]'); await p.click('#allc'); await until(async () => (await p.evaluate(() => caches.keys())).some(x => x.startsWith('gcs-')), 20000);
  await p.waitForTimeout(2000); assert.equal((await p.evaluate(() => caches.keys())).length, 5); await offline(p, A);
});
test('tasks: the minutes circle appears only when there are minutes', async () => { const p = await studentLogin(await phone(), S, A); assert.equal(await p.locator('.latest .tasks .min').count(), 1); await p.click('[data-nv="1"]'); assert.equal(await p.textContent('.latest .tasks li'), 'בלי דקות'); });

/* ---------- teacher ---------- */
const openSt = async (p, id) => { await p.click(`[data-id=${id}]`); await p.waitForSelector('#addL'); await until(async () => (await p.textContent('#det h2')) === await p.evaluate(i => IDX.students.find(s => s.id === i).name, id)); };
const saved = p => p.waitForFunction(() => /^נשמר/.test(document.querySelector('.toast')?.textContent || ''));
test('teacher: wrong code; and a slow or broken connection is not "wrong password"', async () => {
  const p = await (await phone()).newPage(), msg = () => p.textContent('#err'); await p.goto(SITE + 'teacher.html'); await p.fill('#pw', 'nope'); await p.click('#gob'); await until(async () => await msg() === 'הסיסמה לא נכונה');
  S.down = /teacher\.json/; await p.reload(); await until(async () => await msg() === 'אין חיבור לאינטרנט'); await p.fill('#pw', TEACHER); await p.click('#gob'); await until(async () => await msg() === 'אין חיבור לאינטרנט' && !await p.isDisabled('#gob')); S.down = false; await p.click('#gob'); await p.waitForSelector('#main:not(.hide)');
  S.slow = [[/teacher\.json/, 1500]]; await p.reload(); await p.fill('#pw', TEACHER); await p.click('#gob'); await p.waitForSelector('#main:not(.hide)');
});
for (const [name, ctx] of [['390', phone], ['1280', desk]]) test('teacher ' + name + ': a new lesson with files is saved once, only for that student', async () => {
  const c = await ctx(), p = await teacherLogin(c), before = new Map(S.repoFiles()); await openSt(p, C); await p.click('#addL'); assert.equal(await p.inputValue('#l-n'), '2');
  await p.fill('#l-title', 'שיעור עם קובץ'); await p.fill('.tt', 'לתרגל'); await p.click('[data-c="C#m"]'); await p.setInputFiles('#l-file', [{ name: 'דף.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF x') }, { name: 'שיר.gp5', mimeType: '', buffer: Buffer.from('gp') }]); await fits(p);
  S.down = /api\.github/; await p.click('#lsb'); await p.waitForFunction(() => document.querySelector('#lerr').textContent === 'אין חיבור לאינטרנט'); assert.equal(await p.inputValue('#l-title'), 'שיעור עם קובץ'); S.down = false;
  await p.click('#lsb'); await saved(p); await p.waitForSelector('#addL'); await fits(p);
  const L = (await S.read(C)).lessons; eq(L.map(x => x.n), [2, 1]); eq(L[0].did.map(x => x.type), ['chords', 'tab']); eq(L[0].files.map(f => f.kind), ['PDF', 'GP']);
  const now = S.repoFiles(), changed = [...new Set([...before.keys(), ...now.keys()])].filter(k => !before.get(k) || !now.get(k) || !before.get(k).equals(now.get(k))).sort(); eq(changed, ['data/' + C + '.json', 'data/teacher.json', ...L[0].files.map(f => 'files/' + f.fid + '.bin')].sort());
  const s = await studentLogin(await phone(), S, C); assert.match(await s.textContent('.latest'), /שיעור עם קובץ/); eq(c.errors.filter(e => !/api\.github/.test(e)), []);
});
test('teacher: a student that loads slowly does not replace a form that was opened meanwhile', async () => {
  const p = await teacherLogin(await desk()); S.slow = [[/contents\/data\/Test/, 1000]]; await p.click(`[data-id=${C}]`); await p.click('#addS'); await p.fill('#s-name', 'תלמיד מומצא'); await p.waitForTimeout(1600); assert.equal(await p.inputValue('#s-name'), 'תלמיד מומצא');
});
test('teacher: quick switch between students shows the last one chosen', async () => {
  const p = await teacherLogin(await desk()); S.slow = [[new RegExp('contents/data/' + A), 1000]]; await p.click(`[data-id=${A}]`); await p.click(`[data-id=${C}]`); await p.waitForTimeout(1600); assert.equal(await p.textContent('#det h2'), 'אורי בדיקה'); assert.equal(await p.locator('#det .card').count(), 1);
});
test('teacher 390: a student that did not load has a way back to the list', async () => {
  const p = await teacherLogin(await phone()); S.down = /data\/Test/; await p.click(`[data-id=${C}]`); await p.waitForFunction(() => /לא הצלחתי לפתוח/.test(document.querySelector('#det').textContent)); await p.click('#back'); assert.ok(await p.isVisible('#lst'));
});
test('teacher: moving to another student while saving keeps both students and the open form', async () => {
  const p = await teacherLogin(await desk()); await openSt(p, A); await p.click('#addL'); await p.fill('#l-title', 'נשמר ברקע'); S.slow = [[/git\/trees/, 1500]]; await p.click('#lsb'); await openSt(p, C); await p.click('#addL'); await p.fill('#l-title', 'הטקסט שלי'); await saved(p);
  assert.equal(await p.inputValue('#l-title'), 'הטקסט שלי'); eq(await p.evaluate(() => IDX.students.map(s => s.id).sort()), [A, B, C]); S.slow = []; await p.click('#lsb'); await until(async () => (await S.read(C)).lessons.length === 2); assert.equal((await S.read(A)).lessons[0].title, 'נשמר ברקע'); assert.equal((await S.read(C)).lessons[0].title, 'הטקסט שלי');
});
test('teacher: the answer to "new student" was lost, a second try does not add a second student', async () => {
  const p = await teacherLogin(await phone()), lost = () => { S.lose = true; }, count = () => [...S.repoFiles().keys()].filter(k => /^data\/(?!teacher)/.test(k)).length;
  await p.click('#addS'); await p.fill('#s-name', 'תלמיד מומצא'); lost(); await p.click('#ssb'); await p.waitForFunction(() => document.querySelector('#serr2').textContent); await p.click('#ssb'); await p.waitForSelector('#rcp'); assert.equal(count(), 4);
  await p.click('#pback'); await p.click('#back'); await p.click('#addM'); await p.fill('#b-txt', 'ראשון מומצא | 5\nשני מומצא'); lost(); await p.click('#bsb'); await p.waitForFunction(() => document.querySelector('#berr').textContent); await p.click('#bsb'); await p.waitForSelector('#ball'); assert.equal(count(), 6);
});

/* ---------- saving never replaces or deletes content that the form does not know ---------- */
test('teacher: a new lesson from an outdated page must not replace a lesson with the same number', async () => {
  const p = await teacherLogin(await phone()); await openSt(p, A); const D = await S.read(A); D.lessons.unshift(lesson(4, 0, { title: 'ממכשיר אחר' })); await S.write(A, D);
  await p.click('#addL'); await p.fill('#l-title', 'שיעור אחר'); await p.click('#lsb'); await p.waitForTimeout(1500); assert.ok((await S.read(A)).lessons.some(l => l.title === 'ממכשיר אחר'));
});
test('teacher: editing only the title must keep the chord sheet file and the chord order', async () => {
  const p = await teacherLogin(await phone()); await openSt(p, A); await p.click('[data-e="3"]'); await p.fill('#l-title', 'כותרת אחרת'); await p.click('#lsb'); await saved(p); assert.ok(S.repoFiles().has('files/' + CHF + '.bin')); eq((await S.read(A)).lessons[0].did.find(x => x.type === 'chords').chords, ['Bm7', 'G', 'D']);
});
test('teacher: a student that did not load must not show the previous student\'s lessons', async () => {
  const p = await teacherLogin(await phone()); await openSt(p, A); await p.click('#back'); S.down = /data\/Test/; await p.click(`[data-id=${C}]`); await p.waitForFunction(() => /לא הצלחתי לפתוח/.test(document.querySelector('#det').textContent)); S.down = false; await p.click('#botb'); await p.click('#pback'); assert.ok(!/שיעור בדיקה 3/.test(await p.textContent('#det')));
});
test('teacher: after "saved from another device" the lesson can be saved with the next number', async () => {
  const p = await teacherLogin(await phone()); await openSt(p, A); const D = await S.read(A); D.lessons.unshift(lesson(4, 0, { title: 'ממכשיר אחר' })); D.next = '2031-01-01'; await S.write(A, D);
  await p.click('#addL'); await p.fill('#l-title', 'שיעור אחר'); await p.click('#lsb'); await p.waitForFunction(() => /שיעור 4 כבר נשמר/.test(document.querySelector('#lerr').textContent));
  await p.fill('#l-n', '5'); await p.click('#lsb'); await saved(p); const N = await S.read(A); eq(N.lessons.slice(0, 2).map(l => l.title), ['שיעור אחר', 'ממכשיר אחר']); assert.equal(N.next, '2031-01-01');
});
test('teacher: an edit or a delete from an outdated page does not touch a newer edit', async () => {
  const p = await teacherLogin(await phone()); await openSt(p, A); const D = await S.read(A); D.lessons[0].title = 'עריכה חדשה'; await S.write(A, D);
  await p.click('[data-e="3"]'); await p.fill('#l-title', 'עריכה ישנה'); await p.click('#lsb'); await p.waitForFunction(() => /השתנה ממכשיר אחר/.test(document.querySelector('#lerr').textContent)); await p.click('#ldel'); await p.waitForTimeout(1500);
  const N = await S.read(A); assert.equal(N.lessons.length, D.lessons.length); assert.equal(N.lessons[0].title, 'עריכה חדשה');
  await p.click('#pback'); await p.click('[data-e="3"]'); assert.equal(await p.inputValue('#l-title'), 'עריכה חדשה'); await p.fill('#l-title', 'שלישית'); await p.click('#lsb'); await saved(p); assert.equal((await S.read(A)).lessons[0].title, 'שלישית');
});
test('teacher: an edit whose answer was lost can be saved again', async () => {
  const p = await teacherLogin(await phone()); await openSt(p, A); await p.click('[data-e="3"]'); await p.fill('#l-title', 'נשמר פעמיים'); S.lose = true; await p.click('#lsb');
  await p.waitForFunction(() => { const e = document.querySelector('#lerr'); return !e || e.textContent; }); assert.equal(S.lose, false); if (await p.isVisible('#lsb')) await p.click('#lsb'); await until(async () => !await p.isVisible('#lsb')); // the browser itself may send the request again
  const N = await S.read(A); assert.equal(N.lessons.filter(l => l.title === 'נשמר פעמיים').length, 1); assert.equal(N.lessons.filter(l => l.n === 3).length, 1);
});
test('teacher: a second group of chords stays, and changing the chords asks before the chord sheet is deleted', async () => {
  const p = await teacherLogin(await phone()), D = await S.read(A); D.lessons[0].did.push({ type: 'chords', chords: ['Am', 'E7'], capo: 2, title: 'קבוצה שנייה' }); await S.write(A, D); await openSt(p, A);
  let asked = 0, yes = false; p.removeAllListeners('dialog'); p.on('dialog', d => { asked++; return yes ? d.accept() : d.dismiss(); });
  await p.click('[data-e="3"]'); await p.fill('#l-ch', 'F#m'); await p.click('#lsb'); await until(() => asked === 1); assert.ok(S.repoFiles().has('files/' + CHF + '.bin'));
  yes = true; await p.click('#lsb'); await saved(p); assert.equal(asked, 2); const c = (await S.read(A)).lessons[0].did.filter(x => x.type === 'chords'); assert.equal(c.length, 2); eq(c[1].chords, ['Am', 'E7']); assert.ok(c[0].chords.includes('F#m')); assert.ok(!S.repoFiles().has('files/' + CHF + '.bin'));
});
