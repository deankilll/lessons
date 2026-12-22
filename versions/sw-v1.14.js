// lessons service worker — v1.13
// רשת קודם: תלמיד עם קליטה תמיד מקבל את העדכני. בלי קליטה (או אחרי 4 שניות) מוצג העותק השמור.
// דף המורה ו-data/teacher.json לא נשמרים כלל.
const VERSION = 'lessons-v1.14';
const WAIT_MS = 4000;
const SKIP = /(^|\/)(teacher\.html|sw\.js)$|\/data\/teacher\.json$|\/tools\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('lessons-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));

async function fromCache(req) {
  const c = await caches.open(VERSION);
  let r = await c.match(req, { ignoreSearch: true });
  if (!r && req.mode === 'navigate') r = await c.match(new URL('index.html', self.registration.scope).href, { ignoreSearch: true });
  return r;
}

function netAndStore(req) {
  return fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }).then(res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      const key = req.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : req.url;
      caches.open(VERSION).then(c => c.put(key, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || SKIP.test(u.pathname)) return;
  e.respondWith((async () => {
    const net = netAndStore(req);
    const cached = await fromCache(req);
    if (!cached) return net;
    try {
      return await Promise.race([net, new Promise((_, no) => setTimeout(no, WAIT_MS))]);
    } catch (x) {
      return cached;
    }
  })());
});
