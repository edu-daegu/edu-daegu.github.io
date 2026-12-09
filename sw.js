// 서비스 워커: 앱 설치, 빠른 실행(화면 파일 저장), 푸시 알림 표시
const CACHE = 'assoc-app-v10';
const SHELL = ['./', 'index.html', 'style.css', 'config.js', 'app.js', 'js/util.js', 'js/api-demo.js', 'js/api-supabase.js', 'js/vendor/supabase.min.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/logo.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// 앱 화면 파일: 인터넷 먼저, 안 되면 저장본 (업데이트가 바로 반영되도록)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    // no-cache: 매번 서버에 '바뀌었는지'만 확인 (바뀌지 않았으면 아주 작은 응답) → 고친 내용이 바로 반영됨
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});

// 푸시 알림 받기
self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { data = { title: '대구교습소연합회', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(data.title || '대구교습소연합회', {
    body: data.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    data: { url: data.url || '#home' }
  }));
});

// 알림을 누르면 앱 열기
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL('./' + (e.notification.data?.url || '#home'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.navigate(target); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});
