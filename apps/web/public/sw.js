/* Local PWA shell, never a proxy for game state. Rooms still require the LAN server. */
const CACHE = "opg-festival-shell-v3";
const SHELL = "/";
const MANIFEST = "/manifest.webmanifest";

async function primeShell() {
  const cache = await caches.open(CACHE);
  await cache.addAll([SHELL, MANIFEST, "/festival/icon-192.png"]);
  // The first page may have loaded before worker activation. Prime the built
  // entry script and stylesheet immediately, without caching an API response.
  const response = await cache.match(SHELL);
  if (!response) return;
  const html = await response.text();
  const paths = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1]);
  if (paths.length) await cache.addAll(paths);
}
async function activateShell() {
  const keys = await caches.keys();
  await Promise.all(keys.filter((name) => name.startsWith("opg-festival-shell-") && name !== CACHE).map((name) => caches.delete(name)));
  await self.clients.claim();
}
self.addEventListener("install", (event) => {
  event.waitUntil(primeShell());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(activateShell());
});

async function fresh(request, fallback) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    const cacheable = response.ok && response.type === "basic";
    const html = response.headers.get("content-type")?.includes("text/html");
    if (cacheable && (!fallback || html)) await cache.put(fallback || request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(fallback || request);
    if (cached) return cached;
    throw error;
  }
}
async function hashedAsset(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  return cached || fresh(request);
}
function gameTraffic(path) {
  return path.startsWith("/api/") || path.startsWith("/ws") || path === "/lan-config.json";
}
function appNavigation(path) {
  return ["/", "/join", "/credits", "/privacy"].includes(path) || /^\/(?:host\/)?[A-Z]{4}$/i.test(path);
}
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never store or synthesize room/API state, local addresses, or socket traffic.
  if (gameTraffic(url.pathname)) return;
  if (request.mode === "navigate" && appNavigation(url.pathname)) {
    event.respondWith(fresh(request, SHELL));
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(hashedAsset(request));
    return;
  }
  if (url.pathname.startsWith("/festival/") || url.pathname === MANIFEST) {
    event.respondWith(fresh(request));
  }
});
