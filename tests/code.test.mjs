// The code in a copied WhatsApp message is one run of digits; "copy code" copies only the digits.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { openSite, teacherLogin } from './harness.mjs';
import { students, files, A, C } from './fixtures.mjs';

let S; before(async () => { S = await openSite(); }); after(() => S.close());
beforeEach(async () => { await S.setStudents(students(), files()); });

async function open(width = 390) {
  const c = await S.phone({ viewport: { width, height: 700 } }), p = await teacherLogin(c);
  await p.evaluate(() => { window.COPIED = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { COPIED.push(t); } }, configurable: true }); });
  return { c, p };
}
const click = async (p, sel) => { await p.locator(sel).first().click(); return p.evaluate(() => COPIED.at(-1)); };
const msg = (t, code) => { assert.match(code, /^(\d{8}|\d{12})$/); assert.equal(t.split('\n').at(-1), 'קוד: ' + code); };
const stored = (p, name) => p.evaluate(n => IDX.students.find(s => s.name === n).pw, name);
const toastIs = async (p, t) => assert.equal(await p.textContent('.toast'), t);
/* every "copy code" button: at least 44px, its row is one line and nothing runs off the screen */
const layout = async p => assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.cr')].filter(r => {
  const b = r.querySelector('button').getBoundingClientRect(), R = r.getBoundingClientRect(), k = r.querySelector('code').getBoundingClientRect();
  return b.height < 44 || b.width < 44 || R.height > b.height + 1 || Math.min(b.left, k.left) < 0 || Math.max(b.right, k.right) > innerWidth || document.documentElement.scrollWidth > innerWidth;
}).map(r => r.textContent)), []);

for (const width of [320, 390]) test('student page ' + width + ': 12 and old 8 digit codes, hidden and shown', async () => {
  const { p } = await open(width);
  for (const [id, code] of [[A, '111122223333'], [C, '12345678']]) {
    await p.click(`[data-id=${id}]`); await p.waitForSelector('#addL'); await layout(p);
    assert.equal(await p.textContent('#pwv'), '••••••');
    assert.equal(await click(p, '#pwc'), code); await toastIs(p, 'הקוד הועתק');
    msg(await click(p, '#copy'), code); await toastIs(p, 'הועתק – אפשר להדביק בוואטסאפ');
    await p.click('#pws'); assert.equal(await p.textContent('#pwv'), code.replace(/(\d{4})(?=\d)/g, '$1 ')); await layout(p);
    assert.equal(await click(p, '#pwc'), code);
    await p.click('#back');
  }
});
test('new student, bulk add and code replacement at 320', async () => {
  const { c, p } = await open(320);
  await p.click('#addS'); await p.fill('#s-name', 'תלמיד מומצא'); await p.click('#ssb'); await p.waitForSelector('#rck'); await layout(p);
  let code = await stored(p, 'תלמיד מומצא'); assert.match(code, /^\d{12}$/); assert.equal(await click(p, '#rck'), code); await toastIs(p, 'הקוד הועתק'); msg(await click(p, '#rcp'), code);

  await p.click('#pback'); await p.click('#back'); await p.click('#addM'); await p.fill('#b-txt', 'ראשון מומצא עם שם ארוך מאוד | 105\nשני מומצא'); await p.click('#bsb'); await p.waitForSelector('#ball'); await layout(p);
  const names = ['ראשון מומצא עם שם ארוך מאוד', 'שני מומצא'], all = await click(p, '#ball');
  for (const [i, n] of names.entries()) {
    code = await stored(p, n); assert.match(code, /^\d{12}$/);
    assert.equal(await click(p, `[data-k="${i}"]`), code); msg(await click(p, `[data-c="${i}"]`), code); assert.ok(all.includes('קוד: ' + code));
  }

  await p.click('#pback'); await p.click('#back'); await p.click('#rotb'); await p.click('#rotgo'); await p.waitForSelector('#rotall'); await layout(p);
  const list = await p.evaluate(() => [...document.querySelectorAll('[data-rc]')].map(b => b.parentElement.querySelector('b').textContent)), every = await click(p, '#rotall');
  assert.ok(list.length >= 6);
  for (const [i, n] of list.entries()) {
    code = await stored(p, n); assert.match(code, /^\d{12}$/);
    assert.equal(await click(p, `[data-k="${i}"]`), code); msg(await click(p, `[data-rc="${i}"]`), code); assert.ok(every.includes('קוד: ' + code));
  }
  assert.ok(!/קוד: \d+ /.test(every)); assert.deepEqual(c.errors.filter(e => !/api\.github/.test(e)), []); // 404 from the fake GitHub: the "is this id free" check
});
