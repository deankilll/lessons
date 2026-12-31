// Local test site: the real pages, invented students, a fake GitHub API. Nothing here reads data/ or files/, and
// the browser cannot reach the internet (every host is mapped to this server or to nothing).
//   BROWSER=webkit   run in WebKit instead of Chromium
//   TOOLS_DIR=/path  optional folder with clones of tabstorage, strumstorage, guitar-chord-sheet, whatsthekey (used by the test that sets realTools; else stubs)
import { createServer } from 'node:https';
import { createServer as plainServer } from 'node:http';
import { connect } from 'node:net';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdtempSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { sealEntry, studentBox, sealFile } from '../tools/index-v2.mjs';

let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const { chromium, webkit, devices } = pw.default || pw;
export const WEBKIT = process.env.BROWSER === 'webkit'; // the engine of the iPhone; not every test can run in it
export { chromium, devices };
export const ROOT = process.env.SITE_DIR ? resolve(process.env.SITE_DIR) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = 'https://deankilll.github.io/lessons/';
export const TEACHER = 'invented-teacher-code';
const TOOLS = ['tabstorage', 'strumstorage', 'guitar-chord-sheet', 'whatsthekey'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const te = new TextEncoder(), { subtle } = globalThis.crypto, b64 = u => Buffer.from(u).toString('base64');
export const day = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* ---------- invented content ---------- */
const empty = () => ({ chords: [], strums: [], songs: [] });
export function lesson(n, off, more = {}) { return { n, date: day(off), title: 'שיעור בדיקה ' + n, summary: 'סיכום מומצא', tuning: 'std', did: [], tasks: [{ min: 5, text: 'משימה מומצאת' }], files: [], ...more }; }
export function plain(id, name, lessons = [], more = {}) {
  const u = empty(), cf = [];
  for (const L of lessons.slice().sort((a, b) => a.n - b.n)) for (const x of L.did) {
    if (x.type === 'chords') { x.chords.forEach(c => u.chords.includes(c) || u.chords.push(c)); cf.unshift({ title: x.title || L.title, chords: x.chords, capo: x.capo || 0, lesson: L.n, ...(x.file ? { file: x.file } : {}) }); }
    if (x.type === 'strum') u.strums.unshift({ name: x.name, m: x.m, res: x.res, s: x.s, lesson: L.n });
    if (x.type === 'tab') u.songs.unshift({ title: x.title, file: x.file, lesson: L.n });
  }
  return { v: 1, id, name, since: day(-60), first: 1, unlocked: u, chordFiles: cf, lessons: lessons.slice().sort((a, b) => b.n - a.n), extra: { ...empty(), chordFiles: [] }, ...more };
}
async function teacherIndex(pwd, students) {
  const EC = { name: 'ECDH', namedCurve: 'P-256' }, kp = await subtle.generateKey(EC, true, ['deriveBits']), j = await subtle.exportKey('jwk', kp.publicKey);
  const pub = { kty: j.kty, crv: j.crv, x: j.x, y: j.y }, raw = await subtle.exportKey('pkcs8', kp.privateKey), salt = randomBytes(16), iv = randomBytes(12), i = 600000;
  const base = await subtle.importKey('raw', te.encode(pwd), 'PBKDF2', false, ['deriveKey']);
  const kek = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: i }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const st = []; for (const s of students) st.push(await sealEntry(pub, s));
  return { v: 2, kdf: { s: b64(salt), i }, pub, priv: { iv: b64(iv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw)) }, st };
}

/* ---------- server ---------- */
export async function openSite() {
  const cert = mkdtempSync(join(tmpdir(), 'lessons-test-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', join(cert, 'k.pem'), '-out', join(cert, 'c.pem')], { stdio: 'ignore' });
  const S = {
    pages: new Map(),            // data/… and files/… as the public site serves them
    repo: { commits: new Map(), trees: new Map(), blobs: new Map(), head: null }, // the fake repository behind the API
    publish: true,               // false: the public site keeps the old copy after a save (GitHub Pages takes about a minute)
    down: false, lose: false /* true: the next save goes through but its answer is lost */, realTools: false, slow: [], fail: [], log: [], notes: [], over: new Map(),
    codes: {}, keys: {},
  };
  const git = S.repo, sha = () => randomBytes(20).toString('hex');
  const setHead = map => { const t = sha(), c = sha(); git.trees.set(t, map); git.commits.set(c, { tree: t, parents: git.head ? [git.head] : [] }); git.head = c; };
  S.repoFiles = () => git.trees.get(git.commits.get(git.head).tree);
  S.sync = () => { S.pages = new Map(S.repoFiles()); };
  S.setStudents = async (list, files = {}) => { // list: [{plain, code}], files: {fid: {sid, bytes}}
    const map = new Map(), idx = [];
    for (const { plain: D, code, off } of list) {
      const { key, box } = await studentBox(D, code); S.codes[D.id] = code; S.keys[D.id] = key; map.set('data/' + D.id + '.json', Buffer.from(JSON.stringify(box)));
      const L = D.lessons[0]; idx.push({ id: D.id, name: D.name, pw: code, key, since: D.since, ...(D.next ? { next: D.next } : {}), ...(off ? { off: true } : {}), ...(L ? { last: { n: L.n, date: L.date, title: L.title } } : {}) });
    }
    for (const [fid, f] of Object.entries(files)) map.set('files/' + fid + '.bin', await sealFile(f.bytes, S.keys[f.sid]));
    map.set('data/teacher.json', Buffer.from(JSON.stringify(await teacherIndex(TEACHER, idx)))); setHead(map); S.sync();
  };
  S.change = fn => { const m = new Map(S.repoFiles()); fn(m); setHead(m); };
  S.read = async (id, from = S.repoFiles()) => { const box = JSON.parse(from.get('data/' + id + '.json')), k = await subtle.importKey('raw', Buffer.from(S.keys[id], 'base64'), 'AES-GCM', false, ['decrypt']); return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(box.iv, 'base64') }, k, Buffer.from(box.ct, 'base64')))); };
  S.write = async (id, D) => { const f = S.repoFiles(), box = JSON.parse(f.get('data/' + id + '.json')), k = await subtle.importKey('raw', Buffer.from(S.keys[id], 'base64'), 'AES-GCM', false, ['encrypt']), iv = randomBytes(12); const out = { ...box, iv: b64(iv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv }, k, te.encode(JSON.stringify(D)))) }; S.change(m => m.set('data/' + id + '.json', Buffer.from(JSON.stringify(out)))); };

  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, Authorization', 'Access-Control-Allow-Methods': '*' };
  const api = (p, method, q, body) => {
    const J = (o, s = 200) => [s, 'application/json', JSON.stringify(o)], r = p.replace(/^\/repos\/deankilll\/lessons/, '');
    if (r === '') return J({ full_name: 'deankilll/lessons' });
    if (r === '/git/ref/heads/main') return J({ object: { sha: git.head } });
    let m;
    if ((m = r.match(/^\/git\/commits\/(\w+)$/)) && method === 'GET') return J({ tree: { sha: git.commits.get(m[1]).tree } });
    if ((m = r.match(/^\/contents\/(.+)$/))) { const ref = q.get('ref'), t = git.trees.get(git.commits.get(ref === 'main' ? git.head : ref).tree), b = t.get(m[1]); return b ? [200, 'application/octet-stream', b] : J({}, 404); }
    if (r === '/git/blobs') { const s = sha(); git.blobs.set(s, Buffer.from(body.content, 'base64')); return J({ sha: s }, 201); }
    if (r === '/git/trees') { const t = new Map(git.trees.get(body.base_tree)); for (const e of body.tree) { if (e.sha === null) { if (!t.delete(e.path)) return J({ message: 'BadObjectState' }, 422); } else t.set(e.path, git.blobs.get(e.sha)); } const s = sha(); git.trees.set(s, t); return J({ sha: s }, 201); }
    if (r === '/git/commits') { const s = sha(); git.commits.set(s, { tree: body.tree, parents: body.parents, message: body.message }); return J({ sha: s }, 201); }
    if (r === '/git/refs/heads/main' && method === 'PATCH') { if (git.commits.get(body.sha).parents[0] !== git.head) return J({ message: 'not a fast forward' }, 422); git.head = body.sha; if (S.publish) S.sync(); if (S.lose) { S.lose = false; return null; } return J({}); }
    return J({ message: 'not mocked ' + method + ' ' + r }, 500);
  };
  const server = createServer({ key: readFileSync(join(cert, 'k.pem')), cert: readFileSync(join(cert, 'c.pem')) }, async (req, res) => {
    const host = (req.headers.host || '').split(':')[0], u = new URL(req.url, 'https://' + host), full = host + u.pathname;
    let raw = []; for await (const c of req) raw.push(c); raw = Buffer.concat(raw);
    S.log.push(req.method + ' ' + full);
    if (S.down === true || (S.down && S.down.test(full))) return req.socket.destroy();
    if (req.method !== 'OPTIONS') for (const [re, ms] of S.slow) if (re.test(full)) { await new Promise(r => setTimeout(r, ms)); break; }
    if (S.down === true) return req.socket.destroy();
    const send = (s, t, b, h = {}) => { res.writeHead(s, { 'Content-Type': t, ...h }); res.end(b); };
    for (const [re, st] of S.fail) if (re.test(full)) return send(st, 'text/plain', 'x', cors);
    if (host === 'api.github.com') { if (req.method === 'OPTIONS') return send(204, 'text/plain', '', cors); const a = api(u.pathname, req.method, u.searchParams, raw.length ? JSON.parse(raw) : null); return a ? send(...a, cors) : req.socket.destroy(); }
    if (host.startsWith('edward.')) { if (req.method === 'OPTIONS') return send(204, 'text/plain', '', cors); return send(200, 'application/json', JSON.stringify(u.pathname === '/notes' ? { notes: S.notes } : { marked: 1 }), cors); }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const top = p.split('/')[1];
    if (top === 'lessons') {
      const rel = p.slice(9); if (S.over.has(rel)) return send(200, MIME[extname(rel)] || 'text/plain', S.over.get(rel));
      if (/^(data|files)\//.test(rel)) { const b = S.pages.get(rel); return b ? send(200, rel.endsWith('.json') ? MIME['.json'] : 'application/octet-stream', b, { 'Cache-Control': 'max-age=600' }) : send(404, 'text/plain', 'no'); }
      const f = resolve(ROOT, rel); if (f.startsWith(ROOT) && existsSync(f) && statSync(f).isFile()) return send(200, MIME[extname(f)] || 'application/octet-stream', readFileSync(f));
      return send(404, 'text/plain', 'no');
    }
    if (TOOLS.includes(top)) {
      if (S.realTools) { const f = join(process.env.TOOLS_DIR, p); return existsSync(f) ? send(200, MIME[extname(f)] || 'application/octet-stream', readFileSync(f)) : send(404, 'text/plain', 'no'); }
      if (!p.endsWith('index.html')) return send(404, 'text/plain', 'no');
      return send(200, MIME['.html'], `<!doctype html><title>stub ${top}</title><body><p>${top}</p><script>window.GOT=[];addEventListener('message',e=>GOT.push(e.data));if(location.hash==='#from-student')parent.postMessage({type:'sp-ready'},location.origin)</script>`);
    }
    send(404, 'text/plain', 'no');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const port = server.address().port;
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k))); env.LC_ALL = 'C.UTF-8'; // Hebrew file names
  let tunnel = null; // WebKit has no host map: a small proxy that sends every host to this server
  if (WEBKIT) { tunnel = plainServer((q, a) => a.destroy()); tunnel.on('connect', (q, sock, head) => { const up = connect(port, '127.0.0.1', () => { sock.write('HTTP/1.1 200 OK\r\n\r\n'); up.write(head); up.pipe(sock); sock.pipe(up); }); up.on('error', () => sock.destroy()); sock.on('error', () => up.destroy()); }); await new Promise(r => tunnel.listen(0, '127.0.0.1', r)); }
  const browser = WEBKIT ? await webkit.launch({ env, proxy: { server: 'http://127.0.0.1:' + tunnel.address().port } }) : await chromium.launch({ env, args: ['--no-proxy-server', '--ignore-certificate-errors', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
    `--host-resolver-rules=MAP deankilll.github.io 127.0.0.1:${port},MAP api.github.com 127.0.0.1:${port},MAP edward.deankilll.workers.dev 127.0.0.1:${port},MAP * ~NOTFOUND,EXCLUDE 127.0.0.1`] });
  S.browser = browser; S.tunnelUrl = tunnel && 'http://127.0.0.1:' + tunnel.address().port; S.close = async () => { await browser.close(); server.closeAllConnections(); server.close(); if (tunnel) { tunnel.closeAllConnections(); tunnel.close(); } };
  S.phone = async (more = {}) => track(await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, ignoreHTTPSErrors: true, locale: 'he-IL', timezoneId: 'Asia/Jerusalem', acceptDownloads: true, ...more }));
  S.desk = async (more = {}) => track(await browser.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true, locale: 'he-IL', timezoneId: 'Asia/Jerusalem', acceptDownloads: true, ...more }));
  function track(ctx) { ctx.errors = []; ctx.on('page', p => { p.on('pageerror', e => ctx.errors.push('pageerror ' + e.message)); p.on('console', m => m.type() === 'error' && ctx.errors.push('console ' + m.text() + ' ' + (m.location().url || ''))); }); return ctx; }
  return S;
}
export async function studentLogin(ctx, S, id, hash = id) { const p = await ctx.newPage(); await p.goto(SITE + '#' + hash); await p.fill('#pw', S.codes[id]); await p.click('#gob'); await p.waitForSelector('#bnav:not(.hide)'); return p; }
export async function teacherLogin(ctx, { token = true } = {}) {
  const p = await ctx.newPage(); p.on('dialog', d => d.accept()); await p.goto(SITE + 'teacher.html'); await p.fill('#pw', TEACHER); await p.click('#gob'); await p.waitForSelector('#main:not(.hide)');
  if (token) { await p.click('#ghb'); await p.fill('#gtk', 'invented-token'); await p.click('#gsb'); await p.waitForFunction(() => !document.querySelector('#gtk')); }
  return p;
}
