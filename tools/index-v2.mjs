// Builder tool for the lessons site (Node 20+, no packages).
// The teacher index (data/teacher.json, v2) holds a public key, so a builder can add or update
// a student without the teacher code. Only the teacher page, with the teacher code, can read it.
//   node tools/index-v2.mjs code                               -> new random 12-digit student code
//   node tools/index-v2.mjs student <plain.json> <code> <out.json>  -> encrypted student file; prints the data key (base64)
//   node tools/index-v2.mjs file <in> <keyB64> <out.bin>       -> encrypted lesson file (12-byte IV + AES-GCM)
//   node tools/index-v2.mjs entry <teacher.json> <entry.json>  -> add or replace one student in the teacher index
// entry.json: {"id","name","key"(data key b64),"pw"(student code),"next"?,"last"?:{"n","date"}}
import { readFileSync, writeFileSync } from 'node:fs';
const { subtle } = globalThis.crypto, te = new TextEncoder();
const b64 = u => Buffer.from(u).toString('base64'), ub64 = s => new Uint8Array(Buffer.from(s, 'base64'));
const rnd = n => crypto.getRandomValues(new Uint8Array(n)), EC = { name: 'ECDH', namedCurve: 'P-256' };
const pubOnly = j => ({ kty: j.kty, crv: j.crv, x: j.x, y: j.y });
export function code() { let s = ''; for (const b of rnd(16)) { if (b < 250 && s.length < 12) s += b % 10; } return s.length === 12 ? s : code(); }
async function sharedKey(priv, pub) {
  const bits = await subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
  const h = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('sp-index-v2') }, h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function sealEntry(pubJwk, obj) {
  const pub = await subtle.importKey('jwk', pubOnly(pubJwk), EC, false, []), eph = await subtle.generateKey(EC, true, ['deriveBits']);
  const k = await sharedKey(eph.privateKey, pub), iv = rnd(12);
  return { id: obj.id, epk: pubOnly(await subtle.exportKey('jwk', eph.publicKey)), iv: b64(iv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv }, k, te.encode(JSON.stringify(obj)))) };
}
export async function studentBox(data, pw) {
  const raw = rnd(32), salt = rnd(16), i = 600000, wiv = rnd(12), iv = rnd(12);
  const base = await subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  const kek = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: i }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const dk = await subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  return { key: b64(raw), box: { v: 1, kdf: { s: b64(salt), i }, wk: { iv: b64(wiv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv: wiv }, kek, raw)) }, iv: b64(iv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv }, dk, te.encode(JSON.stringify(data)))) } };
}
export async function sealFile(bytes, keyB64) {
  const k = await subtle.importKey('raw', ub64(keyB64), 'AES-GCM', false, ['encrypt']), iv = rnd(12);
  return Buffer.concat([iv, new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes))]);
}
const [cmd, a, b, c] = process.argv.slice(2);
if (cmd === 'code') console.log(code());
else if (cmd === 'student') { const r = await studentBox(JSON.parse(readFileSync(a, 'utf8')), b); writeFileSync(c, JSON.stringify(r.box)); console.log(r.key); }
else if (cmd === 'file') writeFileSync(c, await sealFile(readFileSync(a), b));
else if (cmd === 'entry') {
  const t = JSON.parse(readFileSync(a, 'utf8')); if (t.v !== 2) throw new Error('teacher.json is not v2 yet');
  const e = JSON.parse(readFileSync(b, 'utf8')); if (!e.id || !e.key || !e.pw) throw new Error('entry needs id, key, pw');
  t.st = t.st.filter(x => x.id !== e.id).concat(await sealEntry(t.pub, e)); writeFileSync(a, JSON.stringify(t));
}
else if (cmd) { console.error('unknown command'); process.exit(1); }
