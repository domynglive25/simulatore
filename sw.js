/* Serve il Simulatore dalla memoria del telefono: funziona anche senza Internet. */
const G = "guscio-2", F = ["./", "index.html", "guscio.js", "manifest.webmanifest", "icona-180.png", "icona-192.png", "icona-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(G).then(c => c.addAll(F.map(x => new Request(x, {cache: "reload"})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(x => x.startsWith("guscio-") && x !== G).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), base = new URL("./", self.location).pathname; if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const r = u.pathname.slice(base.length);
  if (r.startsWith("app/")) {
    const chi = u.origin + base + (r === "app/" ? "app/index.html" : r);
    e.respondWith(caches.open("simulatore").then(c => c.match(chi)).then(x => x || (e.request.mode === "navigate" ? Response.redirect(u.origin + base, 302) : new Response("", {status: 404})))); return;
  }
  if (r === "info.json" || r.endsWith(".bin")) return;
  e.respondWith(caches.open(G).then(c => c.match(e.request, {ignoreSearch: true})).then(x => x || fetch(e.request)));
});
