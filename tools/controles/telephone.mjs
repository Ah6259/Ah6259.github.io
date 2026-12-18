// Contrôle EN MODE TÉLÉPHONE des sites publiés (règle commune § 21, 17/10/2026 : l'ancienne carte était restée sur 187 pages de
// quartier de l'Immobilier ; Ahmed l'a vue depuis un lien Facebook, pas nous). Ouvre UNE PAGE DE CHAQUE SORTE (gabarit lu dans
// le code des pages du sitemap.xml : accueil, région, quartier, outil…) dans Chrome comme un iPhone (390 px, tactile, navigateur
// de Facebook, sans cache) et vérifie :
//   - rien ne dépasse sur le côté (la page ne défile pas horizontalement) ;
//   - aucune erreur JavaScript ;
//   - la page n'est pas vide.
// Les captures sont gardées pour être REGARDÉES (une ancienne version, un bloc cassé ne se voient qu'à l'œil).
// Une page en défaut est REVUE après RELECTURE secondes (3 min par défaut) : un défaut passager (publication en cours, réseau)
// n'est jamais signalé (règle commune § 22).
// Usage : node "outils visibilite/telephone.mjs" https://immobilier.clicvia.com/ [dossier des captures] [sortes au plus]
//         node "outils visibilite/telephone.mjs" tous [dossier] [sortes]   -> les sites de la liste de controle.mjs (même liste)
//         node "outils visibilite/telephone.mjs" carnet [dossier]          -> seulement les pages notées dans « defauts a reparer.json »
// Sortie : une ligne « ok <page> » ou « DÉFAUT <page> » par page (lue par a_reparer.py) ; code 1 s'il reste un défaut.
import "./ua_clicvia.mjs";   // nos contrôles se présentent « clicvia » (bouclier anti-robots, 02/12/2026)
import { ouvrirPage, STATUT_PAGE, LIMITE } from "./regulateur.mjs";   // 10/12/2026 : limite de vitesse § 81 (20 pages / 10 s au plus, 429 réessayé)
import { spawn } from "child_process";
import { writeFileSync, mkdirSync, mkdtempSync, existsSync, readFileSync } from "fs";
import { fermerEtEffacer } from "./profil_temp.mjs";
import { tmpdir } from "os";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const ICI = dirname(fileURLToPath(import.meta.url));
const [cible, dossier = join(tmpdir(), "controle-telephone"), maxi] = process.argv.slice(2);
if (!cible) { console.log("Usage : node telephone.mjs <adresse du site | tous | carnet> [dossier des captures] [sortes au plus]"); process.exit(2); }
const pause = ms => new Promise(r => setTimeout(r, ms));
let nbVues = 0;                      // pages contrôlées (21/10/2026 : zéro = ÉCHEC)
// 21/10/2026 : « node telephone.mjs immobilier » (nom du site, comme l'écrit CLAUDE.md) ne contrôlait RIEN et disait « Tout est bon »
// (règle commune § 17 : aucun contrôle vert qui ne fait rien) -> un nom de site devient son adresse ; tout le reste est refusé
let sites = [/^https?:\/\//.test(cible) || cible === "tous" || cible === "carnet" ? cible
  : /^[a-z0-9-]+$/.test(cible) ? `https://${cible === "portail" ? "" : cible + "."}clicvia.com/` : null], pagesSeules = null;
if (!sites[0]) { console.log(`ÉCHEC : « ${cible} » n'est ni une adresse, ni un nom de site, ni « tous » / « carnet »`); process.exit(2); }
if (cible === "carnet") {           // relecture quotidienne : seulement les pages déjà notées « à réparer »
  let c = { defauts: {} };
  try { c = JSON.parse(readFileSync(join(ICI, "..", "defauts a reparer.json"), "utf8")); } catch { /* carnet vide */ }
  pagesSeules = Object.values(c.defauts || {}).filter(x => x.source === "telephone").map(x => x.quoi);
  if (!pagesSeules.length) { console.log("Aucune page à revoir."); process.exit(0); }
  sites = ["carnet"];
}
if (cible === "tous") {             // même liste que le contrôle du lundi (un nouveau site n'est jamais oublié)
  const src = readFileSync(join(ICI, "controle.mjs"), "utf8");
  sites = JSON.parse(src.match(/const SITES = (\[[\s\S]*?\]);/)[1]).map(s => "https://" + (s ? s + "." : "") + "clicvia.com/");
}
const MAXI = +(maxi || (cible === "tous" ? 8 : 20));

// une page de chaque SORTE : module commun sortes_pages.mjs (10/12/2026, même choix pour cliquer_tout.mjs)
import { sortesDuSite } from "./sortes_pages.mjs";
async function sortes(base) {
  if (pagesSeules) return pagesSeules;
  return sortesDuSite(base, MAXI);
}

// last one: Chromium of the Claude cloud sessions (téléphone), 22/10/2026
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium",
  "/opt/pw-browsers/chromium"];
const PORT = 9400 + Math.floor(Math.random() * 400);
const PROFIL = mkdtempSync(join(tmpdir(), "tel-"));
const chrome = spawn(CHROME.find(c => existsSync(c)) || CHROME[0],
  ["--headless=new", "--mute-audio", "--disable-gpu", "--no-sandbox", `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFIL}`, "about:blank"], { stdio: "ignore" });
let cibles;
for (let i = 0; i < 80 && !cibles; i++) { try { cibles = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { await pause(250); } }
const ws = new WebSocket(cibles.find(c => c.type === "page").webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener("open", r));
let n = 0, erreurs = [];
const attente = {};
ws.addEventListener("message", e => {
  const m = JSON.parse(e.data);
  if (m.id && attente[m.id]) { attente[m.id](m.result || m); delete attente[m.id]; }
  if (m.method === "Runtime.exceptionThrown") erreurs.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || "").split("\n")[0].slice(0, 150));
});
const cmd = (method, params = {}) => new Promise(r => { const id = ++n; attente[id] = r; ws.send(JSON.stringify({ id, method, params })); });
await cmd("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd("Emulation.setTouchEmulationEnabled", { enabled: true });
await cmd("Network.setUserAgentOverride", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS] clicvia-controle" });
await cmd("Network.setCacheDisabled", { cacheDisabled: true });
await cmd("Network.enable"); await cmd("Network.setBlockedURLs", { urls: ["*goatcounter.com*", "*gc.zgo.at*"] });   // 26/10/2026 : nos contrôles ne comptent JAMAIS de visite (règle commune § 45)
await cmd("Page.enable");
await cmd("Runtime.enable");

import { MESURE } from "./mesure_telephone.mjs";   // ce qui dépasse, calculé DANS la page (module à part : testé par test_mesure_telephone.mjs)

async function controler(u) {
  erreurs = [];
  const o = await ouvrirPage(u, async x => {
    await cmd("Page.navigate", { url: x + (x.includes("?") ? "&" : "?") + "controle=" + Date.now() });
    await pause(7000);
    return (await cmd("Runtime.evaluate", { returnByValue: true, expression: STATUT_PAGE })).result?.value || 0; });
  if (o.limite) return [LIMITE];
  const r = (await cmd("Runtime.evaluate", { returnByValue: true, expression: MESURE })).result?.value || { vw: 0, sw: 0, trop: [], texte: 0 };
  const nom = (new URL(u).hostname.split(".")[0] + "_" + (new URL(u).pathname.replace(/^\/|\/$/g, "").replace(/\//g, "_") || "accueil")).slice(0, 120);
  const cap = await cmd("Page.captureScreenshot", { format: "png" });
  if (cap.data) writeFileSync(join(dossier, nom + ".png"), Buffer.from(cap.data, "base64"));
  const pb = [];
  if (r.sw > r.vw + 1) pb.push(`dépasse sur le côté (${r.sw} px pour un écran de ${r.vw}) : ${r.trop.join(", ")}`);
  if (erreurs.length) pb.push("erreur JavaScript : " + [...new Set(erreurs)].slice(0, 2).join(" | "));
  if (r.texte < 200) pb.push("page presque vide");
  if ((r.deborde || []).length) pb.push("bouton dont le texte déborde : " + r.deborde.join(", "));
  return pb;
}

mkdirSync(dossier, { recursive: true });
const douteux = [], defauts = [];
for (const base of sites) {
  for (const u of await sortes(base)) {
    const pb = await controler(u);
    nbVues++;
    if (pb.length) douteux.push(u); else console.log("ok     " + u);
  }
}
if (douteux.length) {                // revoir avant de signaler : un défaut passager n'est jamais signalé
  const attente_s = +(process.env.RELECTURE || 180);
  console.log(`\n${douteux.length} page(s) douteuse(s) : nouvel essai dans ${attente_s} s…`);
  await pause(attente_s * 1000);
  for (const u of douteux) {
    const pb = await controler(u);
    console.log((pb.length ? "DÉFAUT " : "ok     ") + u + (pb.length ? "\n         " + pb.join("\n         ") : ""));
    if (pb.length) defauts.push(u);
  }
}
ws.close(); await fermerEtEffacer(chrome, PROFIL);
// 21/10/2026 : zéro page contrôlée = ÉCHEC, jamais « Tout est bon » (règle commune § 17)
if (!nbVues) { console.log("ÉCHEC : aucune page contrôlée (adresse ou plan du site illisible ?)"); process.exit(1); }
console.log(defauts.length ? `\n${defauts.length} page(s) en défaut. Captures : ${dossier}` : `\nTout est bon. Captures à regarder : ${dossier}`);
process.exit(defauts.length ? 1 : 0);
