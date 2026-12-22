// 離線快取：網頁本身＋Firebase 程式庫都存一份，沒網路也能打開。
// 改了網站檔案就把 VERSION 加 1，手機會自動換成新版。
const VERSION = 22;
const CACHE = `skill-v${VERSION}`;
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const SHELL = ["./", "index.html", "style.css", "app.js", "store.js", "i18n.js", "help.js", "lock.js", "firebase-config.js", "manifest.webmanifest", "icon.svg"];
const LIBS = ["firebase-app.js", "firebase-firestore.js", "firebase-auth.js"].map((f) => FB + f);

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // 網頁檔案一定要存成功；程式庫個別存，某個失敗也不影響安裝
    await c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })));
    await Promise.all(LIBS.map((u) => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Firebase 程式庫：網址含版本號、內容不會變 → 先用快取
  if (url.href.startsWith(FB)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    })));
    return;
  }
  if (url.origin !== location.origin) return; // 其他外部網址（YouTube、Firebase 資料）不攔

  // 網站本身：先拿網路上的新版，沒網路才用快取
  e.respondWith((async () => {
    try {
      const r = await fetch(req, { cache: "no-cache" });
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    } catch {
      // 網址後面帶 ?i=邀請碼 或 ?v= 時也能找到快取的頁面
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") return (await caches.match("index.html")) || Response.error();
      return Response.error();
    }
  })());
});
