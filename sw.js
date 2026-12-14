const CACHE = 'zimeiti-v11';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './studio.js',
  './manifest.webmanifest',
  './vendor/opencc-cn2t.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

// 规范化请求：去掉 sharecode 等查询参数，让「带凭据/不带凭据/离线」的请求命中同一份缓存
function cleanURL(url){
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  return u.href;
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 收到页面「立即更新」指令时，跳过等待直接接管
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const key = cleanURL(e.request.url);
  const url = new URL(e.request.url);

  // 页面/导航请求：网络优先，保证每次打开拿到最新版本；断网时回落缓存
  const isNavigation = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isNavigation) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(key, clone));
        }
        return res;
      }).catch(() => caches.match(key).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // 静态资源：缓存优先，保证离线可用
  e.respondWith(
    caches.match(key).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(key, clone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
