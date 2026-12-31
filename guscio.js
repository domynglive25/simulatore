"use strict";
/* Scarica i pacchi chiusi, li apre con la password e mette i file nella memoria del telefono (cache "simulatore"). Poi li serve sw.js, anche senza Internet. */
const $ = i => document.getElementById(i), mostra = i => ["aggiungi", "chiave", "scarica"].forEach(x => { $(x).hidden = x !== i; });
const da64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), a64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const pulita = s => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const importa = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
const apri = async (k, b) => crypto.subtle.decrypt({name: "AES-GCM", iv: b.slice(0, 12)}, k, b.slice(12));
const via = () => location.replace("app/index.html");
const prendi = async u => { const r = await fetch(u, {cache: "no-store"}); if (!r.ok) throw new Error("rete"); return r; };
async function installa(raw, info) {
  mostra("scarica"); $("ancora").hidden = true; $("bar").style.width = "0"; $("dice").textContent = localStorage.getItem("app-versione") ? "Aggiorno il Simulatore. Le Sue risposte restano." : "Preparo il Simulatore…";
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const k = await importa(raw), c = await caches.open("simulatore"), fatti = JSON.parse(localStorage.getItem("app-pacchi") || "{}"), miei = fatti.v === info.v ? fatti : {v: info.v, n: []}, avevo = JSON.parse(localStorage.getItem("app-impronte") || "[]");
    if (info.imp && await intero()) info.imp.forEach((x, i) => { if (avevo[i] === x && !miei.n.includes(i) && i < info.pacchi - 1) miei.n.push(i); });   /* aggiornamento: scarica solo i pacchi cambiati */
    for (let i = 0; i < info.pacchi; i++) {
      if (!miei.n.includes(i)) {
        const b = await apri(k, await (await prendi("p" + i + ".bin?v=" + info.v)).arrayBuffer());
        const t = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        const n = new DataView(t).getUint32(0), ind = JSON.parse(new TextDecoder().decode(new Uint8Array(t, 4, n))); let p = 4 + n;
        for (const [nome, tipo, peso] of ind) { await c.put(new URL("app/" + nome, location.href).href, new Response(t.slice(p, p + peso), {headers: {"Content-Type": tipo, "Content-Length": String(peso)}})); p += peso; }
        miei.n.push(i); localStorage.setItem("app-pacchi", JSON.stringify(miei));
      }
      $("bar").style.width = Math.round(100 * (i + 1) / info.pacchi) + "%"; $("dice").textContent = "Scaricato: " + (i + 1) + " di " + info.pacchi;
    }
    localStorage.setItem("app-versione", info.v); localStorage.setItem("app-chiave", a64(raw)); localStorage.setItem("app-impronte", JSON.stringify(info.imp || [])); localStorage.removeItem("app-pacchi"); via();
  } catch (e) {
    if (localStorage.getItem("app-chiave") && await intero().catch(() => false)) { $("dice").textContent = "Aggiornamento non riuscito. Apro quello che c'è già."; setTimeout(via, 2000); return; }   /* chi lo ha già non resta mai chiuso fuori */
    $("dice").textContent = e && e.name === "QuotaExceededError" ? "Sul telefono non c'è abbastanza spazio. Ne liberi un po' e tocchi Riprovare." : "Il collegamento si è interrotto. Tocchi Riprovare: riprende da qui.";
    $("ancora").hidden = false; $("ancora").onclick = () => installa(raw, info);
  }
}
const ricarica = () => { mostra("scarica"); $("dice").textContent = "Il collegamento si è interrotto. Tocchi Riprovare."; $("ancora").hidden = false; $("ancora").onclick = () => location.reload(); };
const intero = async () => localStorage.getItem("app-versione") && "caches" in window && !!(await caches.match(new URL("app/index.html", location.href).href));
(async () => {
  if (!("serviceWorker" in navigator) || !window.DecompressionStream || !crypto.subtle) { mostra("scarica"); $("dice").textContent = "Questo telefono ha un sistema troppo vecchio. Lo aggiorni: Impostazioni, Generali, Aggiornamento Software."; return; }
  try { await navigator.serviceWorker.register("sw.js"); } catch (e) { if (!navigator.serviceWorker.controller) return ricarica(); }
  if (!await Promise.race([navigator.serviceWorker.ready.then(() => 1), new Promise(si => setTimeout(() => si(0), 20000))])) return ricarica();
  const mia = localStorage.getItem("app-versione"), ch = localStorage.getItem("app-chiave"), c = await intero();
  let info = null; try { info = await Promise.race([prendi("info.json").then(r => r.json()), new Promise((_, no) => setTimeout(() => no(new Error("lento")), c ? 1500 : 15000))]); } catch (e) {}
  if (c && (!info || info.v === mia)) return via();
  if (ch && info) return installa(da64(ch), info);
  const icona = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches, iph = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const chiedi = () => { mostra("chiave"); };
  $("safari").hidden = icona || iph || !/Macintosh/.test(navigator.userAgent) || !/Safari\//.test(navigator.userAgent) || /Chrome|Chromium|Edg|Firefox/.test(navigator.userAgent);
  $("qui").onclick = chiedi; if (iph && !icona) mostra("aggiungi"); else chiedi();
  $("chiave").onsubmit = async e => {
    e.preventDefault(); const p = pulita($("pw").value); if (!p) { $("ko").textContent = "Scriva la password."; return; }
    $("entra").disabled = true; $("ko").textContent = "Controllo…";
    try {
      if (!info) info = await (await prendi("info.json")).json();
      const m = await crypto.subtle.importKey("raw", new TextEncoder().encode(p), "PBKDF2", false, ["deriveBits"]);
      const raw = await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: da64(info.sale), iterations: info.giri}, m, 256);
      try { await apri(await importa(raw), da64(info.prova).buffer); } catch (x) { $("ko").textContent = "Password sbagliata. La ricontrolli."; $("entra").disabled = false; return; }
      $("ko").textContent = ""; installa(raw, info);
    } catch (x) { $("ko").textContent = "Non c'è Internet. Riprovi."; $("entra").disabled = false; }
  };
})();
