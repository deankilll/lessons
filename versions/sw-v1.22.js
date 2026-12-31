// lessons service worker — v1.22
// רשת קודם: תלמיד עם קליטה תמיד מקבל את העדכני. בלי קליטה (או אחרי 4 שניות) מוצג העותק השמור.
// דף המורה ו-data/teacher.json לא נשמרים כלל.
const VERSION = 'lessons-v1.22';
const WAIT_MS = 4000;
const SKIP = /(^|\/)(teacher\.html|sw\.js)$|\/data\/teacher\.json$|\/tools\//;
const FIXED = /\/pdfjs\/\d[\d.]*\//; // PDF.js: the version is in the path, so a saved copy is never out of date

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  // the saved copies move to the new version; without this the page would not open offline until two more visits
  const now = await caches.open(VERSION);
  for (const k of await caches.keys()) if (k.startsWith('lessons-') && k !== VERSION) {
    const old = await caches.open(k);
    for (const req of await old.keys()) if (!await now.match(req)) await now.put(req, await old.match(req));
    await caches.delete(k);
  }
  await self.clients.claim();
})()));

const INDEX = new URL('index.html', self.registration.scope).href;
const isPage = req => req.mode === 'navigate' && [INDEX, self.registration.scope].includes(req.url.split(/[?#]/)[0]);

async function fromCache(req) {
  const c = await caches.open(VERSION);
  let r = await c.match(req, { ignoreSearch: true });
  if (!r && req.mode === 'navigate') r = await c.match(INDEX, { ignoreSearch: true });
  return r;
}

function netAndStore(req) {
  return fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }).then(res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      const key = isPage(req) ? INDEX : req.url;
      caches.open(VERSION).then(c => c.put(key, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || SKIP.test(u.pathname)) return;
  e.respondWith((async () => {
    if (FIXED.test(u.pathname)) return await fromCache(req) || netAndStore(req);
    const net = netAndStore(req);
    const cached = await fromCache(req);
    if (!cached) return net;
    try {
      const res = await Promise.race([net, new Promise((_, no) => setTimeout(no, WAIT_MS))]);
      return res.status >= 500 ? cached : res;
    } catch (x) {
      return cached;
    }
  })());
});
