// ROBOT DE CONTRÔLE DES PASS (18/10/2026, Ahmed : « vérifie que ce problème de Pass n'existe pas dans d'autres sites et ajoute un robot
// qui vérifie les Pass »). Chaque jour, il ouvre la page EN LIGNE de chaque Pass (pass.json) dans Chrome sans écran, à 390 px, comme un
// visiteur, et vérifie la règle commune des Pass (§ Pass des règles communes) :
//  P1 la case pour taper un code est VISIBLE sans code gardé ;
//  P2 … et AUSSI quand le téléphone a déjà gardé un AUTRE code (cas d'Ahmed : INV-AHMED2 introuvable car la case était cachée) ;
//  P3 taper un code (minuscules acceptées) le garde à la place de l'ancien ;
//  P4 jamais « essai gratuit » sur une page dont le site n'a pas d'essai ;
//  P5 rien ne dépasse de l'écran (390 px) ; P6 pas de « NaN », « undefined » ; P7 (pages d'abonnement sans case de code, lues sans
//  rien envoyer) : aucun texte interdit, ex. « motif = votre nom » alors que le motif est le code personnel ;
//  P8 la case du code est dans le haut de la page (≤ HAUT_MAX px), pas 2 ou 3 écrans plus bas.
//  P9 (28/11/2026, PASS.3, règle § 71) : chaque page de contenu de « clics » a au moins un lien vers la page d'achat portant data-clic.
// Sans dépendance : Node 22 (WebSocket intégré) + protocole DevTools de Chrome. Rouge (exit 1) si une règle n'est pas respectée.
import "../controles/ua_clicvia.mjs";   // se présenter « clicvia » (bouclier anti-robots, 02/12/2026)
import { ouvrirPage, STATUT_PAGE, LIMITE } from "../controles/regulateur.mjs";   // 10/12/2026 : limite de vitesse § 81 (20 pages / 10 s, 429 réessayé)
import { spawn } from "node:child_process";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ICI = dirname(fileURLToPath(import.meta.url));
const CONF = JSON.parse(readFileSync(join(ICI, "pass.json"), "utf8"));
const PAGES = CONF.pages;
const CLICS = CONF.clics || [];        // P9 (28/11/2026) : pages de contenu qui doivent mener à la page d'achat par un lien COMPTÉ
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(p => { try { readFileSync(p); return true; } catch { return false; } });
const PORT = 9300 + Math.floor(Math.random() * 500);
const HAUT_MAX = 1300;                  // P8 : la case du code dans le haut de la page (avant : 1 400 à 2 000 px sur 4 sites)
const attendre = ms => new Promise(r => setTimeout(r, ms));

const nav = spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${PORT}`, "--window-size=390,900",
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "pass-"))}`, ...(process.env.IGNORER_CERTIFICATS ? ["--ignore-certificate-errors"] : []), "about:blank"], { stdio: "ignore" });
let ws, id = 0; const attente = new Map();
async function cdp(method, params = {}) {
  const n = ++id; ws.send(JSON.stringify({ id: n, method, params }));
  return new Promise((ok, ko) => { attente.set(n, { ok, ko }); setTimeout(() => { if (attente.has(n)) { attente.delete(n); ko(new Error("délai " + method)); } }, 30000); });
}
async function evaluer(js) {
  const r = await cdp("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " " + ((r.exceptionDetails.exception || {}).description || ""));
  return r.result.value;
}
async function aller(url) {
  const o = await ouvrirPage(url, async u => { await cdp("Page.navigate", { url: u }); await attendre(4500); return (await evaluer(STATUT_PAGE)) || 0; });
  if (o.limite) throw new Error(LIMITE);
}

// la page de la règle : une seule fonction lue dans la page (case visible ? texte ? largeur ?)
const ETAT = (champ, form) => `(() => { const c = document.querySelector(${JSON.stringify(champ)}); let vis = !!c;
  const f = ${JSON.stringify(form || "")} ? document.querySelector(${JSON.stringify(form || "body")}) : (c && c.form);
  const ids = [c && c.id, f && f.id].filter(Boolean);
  // un lien VISIBLE dans le haut de la page qui mène à la case (« 🔑 J'ai déjà un code ») vaut aussi
  // (31/12/2026 : le lien peut aussi mener à l'ENCADRÉ qui contient la case, ex. Documents : #code-acces ; jamais à toute la page)
  const mene = id => { if (ids.includes(id)) return true; const z = id && document.getElementById(id); return !!(c && z && z.contains(c) && z.matches("section, article, details, div, fieldset") && z.offsetHeight <= 900); };
  const lien = [...document.querySelectorAll("a[href^='#']")].find(a => mene(a.getAttribute("href").slice(1)) && a.offsetParent
    && a.getBoundingClientRect().top + scrollY <= ${HAUT_MAX});
  for (let e = c; e; e = e.parentElement) { const s = getComputedStyle(e); if (e.hidden || s.display === "none" || s.visibility === "hidden") { vis = false; break; } }
  const t = document.body ? document.body.innerText : "";
  return { visible: vis && c.getBoundingClientRect().height > 0, haut: c ? Math.round(c.getBoundingClientRect().top + scrollY) : null, lien: !!lien,
           texte: t.slice(0, 20000), largeur: document.documentElement.scrollWidth }; })()`;

async function verifier(p) {
  const fautes = [];
  const base = p.url.split("#")[0];
  if (!p.champ) {                       // page SANS case de code (abonnement qui crée le code) : lecture seule, rien n'est envoyé
    await aller(base);
    const e = await evaluer(ETAT("body"));
    if (!p.essai && /essai gratuit|تجربة مجانية|التجربة المجانية/i.test(e.texte)) fautes.push("P4 « essai gratuit » annoncé alors que le site n'en a pas");
    if (e.largeur > 395) fautes.push(`P5 page plus large que l'écran (${e.largeur} px)`);
    if (/\bNaN\b|\bundefined\b/.test(e.texte)) fautes.push("P6 « NaN » ou « undefined » affiché");
    for (const r of p.interdit || []) if (new RegExp(r, "i").test(e.texte)) fautes.push(`P7 texte interdit trouvé : /${r}/`);
    return fautes;
  }
  await aller(base);
  await evaluer(`(() => { try { localStorage.removeItem(${JSON.stringify(p.cle)}); } catch (e) {} })()`);
  await aller(base);
  let e = await evaluer(ETAT(p.champ, p.form));
  if (!e.visible) fautes.push("P1 case du code invisible (aucun code gardé)");
  await evaluer(`localStorage.setItem(${JSON.stringify(p.cle)}, ${JSON.stringify(JSON.stringify(p.autre))})`);
  await aller(base);
  e = await evaluer(ETAT(p.champ, p.form));
  if (!e.visible) fautes.push("P2 case du code CACHÉE quand un autre code est gardé (cas d'Ahmed)");
  if (e.visible && e.haut > HAUT_MAX && !e.lien) fautes.push(`P8 case du code trop bas (${e.haut} px, et aucun lien en haut qui y mène ; elle doit être en haut)`);
  if (!p.essai && /essai gratuit|تجربة مجانية|التجربة المجانية/i.test(e.texte)) fautes.push("P4 « essai gratuit » annoncé alors que le site n'en a pas");
  if (e.largeur > 395) fautes.push(`P5 page plus large que l'écran (${e.largeur} px)`);
  if (/\bNaN\b|\bundefined\b/.test(e.texte)) fautes.push("P6 « NaN » ou « undefined » affiché");
  if (e.visible) {
    const garde = await evaluer(`(async () => { const c = document.querySelector(${JSON.stringify(p.champ)}); c.value = ${JSON.stringify(p.code_test.toLowerCase())};
      c.dispatchEvent(new Event("input", { bubbles: true }));
      const f = ${p.form ? `document.querySelector(${JSON.stringify(p.form)})` : "c.form"};
      if (f && f.requestSubmit) f.requestSubmit(); else if (f) f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 2500));
      try { return localStorage.getItem(${JSON.stringify(p.cle)}) || ""; } catch (x) { return ""; } })()`);
    if (p.statut) {                     // sites qui ne gardent un code qu'après l'avoir vérifié : une réponse claire doit s'afficher
      const msg = await evaluer(`(document.querySelector(${JSON.stringify(p.statut)}) || {}).textContent || ""`);
      if (!msg.trim()) fautes.push("P3 aucun message après avoir tapé un code (le visiteur ne sait pas si ça a marché)");
    } else if (!garde.toUpperCase().includes(p.code_test.toUpperCase())) fautes.push(`P3 le code tapé n'a pas remplacé l'ancien (gardé : ${garde.slice(0, 60)})`);
  }
  await evaluer(`(() => { try { localStorage.removeItem(${JSON.stringify(p.cle)}); } catch (e) {} })()`);   // la page reste propre
  return fautes;
}

let rouge = 0;
try {
  let cible = null;
  for (let i = 0; i < 120 && !cible; i++) { await attendre(250); try { cible = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === "page"); } catch { /* Chrome démarre */ } }
  if (!cible) throw new Error("Chrome n'a pas démarré (30 s)");
  ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  ws.onmessage = m => { const d = JSON.parse(m.data); const a = attente.get(d.id); if (a) { attente.delete(d.id); d.error ? a.ko(new Error(d.error.message)) : a.ok(d.result); } };
  await cdp("Page.enable"); await cdp("Runtime.enable");
  await cdp("Network.enable"); await cdp("Network.setBlockedURLs", { urls: ["*goatcounter.com*", "*gc.zgo.at*"] });   // 26/10/2026 : nos contrôles ne comptent JAMAIS de visite (règle commune § 45)
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 900, deviceScaleFactor: 2, mobile: true });
  for (const c of CLICS) {             // P9 : lecture seule, aucun clic envoyé (GoatCounter bloqué plus haut)
    let f = [];
    try {
      await aller(c.url);
      const r = await evaluer(`(() => { const re = new RegExp(${JSON.stringify(c.cible)});
        const l = [...document.querySelectorAll("a[href]")].filter(a => { try { return re.test(new URL(a.href, location.href).pathname); } catch (e) { return false; } });
        return { liens: l.length, comptes: l.filter(a => a.hasAttribute("data-clic")).length }; })()`);
      if (!r.liens) f.push(`P9 aucun lien vers la page d'achat (${c.cible})`);
      else if (!r.comptes) f.push(`P9 ${r.liens} lien(s) vers la page d'achat, AUCUN compté (data-clic manquant)`);
    } catch (x) { f = ["page illisible : " + String(x.message).slice(0, 120)]; }
    console.log(`${f.length ? "✗" : "✓"} ${c.site} (lien compté) — ${c.url}${f.length ? "\n    " + f.join("\n    ") : ""}`);
    rouge += f.length;
  }
  for (const p of PAGES) {
    let f;
    try { f = await verifier(p); } catch (x) { f = ["page illisible : " + String(x.message).slice(0, 120)]; }
    console.log(`${f.length ? "✗" : "✓"} ${p.site} — ${p.url}${f.length ? "\n    " + f.join("\n    ") : ""}`);
    rouge += f.length;
  }
} catch (x) { console.log("ÉCHEC du robot : " + x.message); rouge++; }
finally { try { ws && ws.close(); } catch {} nav.kill(); }
console.log(rouge ? `ÉCHEC - ${rouge} problème(s) sur les pages Pass` : `Pass : ${PAGES.length} pages vérifiées + ${CLICS.length} pages de contenu (liens comptés), aucun problème`);
process.exit(rouge ? 1 : 0);
