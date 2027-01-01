// Outil commun (§ 77, 10/12/2026, Ahmed : « certains boutons du tableau de bord ne fonctionnent pas ... que ça ne se reproduise pas »).
// TOUT ce qui se clique dans une page est cliqué pour de vrai (souris au centre de l'élément), en taille téléphone ET ordinateur :
//   boutons, parties repliables (<summary>), lignes / cases qui ont un écouteur de clic, liens « # », listes déroulantes (<select>).
// Défaut si : erreur JavaScript (ou console.error), clic SANS EFFET (page, défilement, cases cochées identiques avant / après),
// élément caché sous un autre (le doigt touche autre chose), lien mort (404 / 410 / adresse introuvable ; les liens vers un autre
// onglet ou un autre site sont vérifiés sans être ouverts).
// Chrome du système par « remote-debugging-port » (aucun paquet à installer) ; compteur GoatCounter toujours bloqué (§ 45).
// 16/12/2026 : « --enable-automation » -> navigator.webdriver vrai, comme un navigateur piloté (Mosquées : sans lui, l'écran d'entrée de la
// récitation, voulu pour un vrai visiteur, restait devant la page -> 85 clics « sans effet »).
//
// Site entier : node "outils visibilite/cliquer_tout.mjs" --site <nom>   (accueil + une page de chaque sorte ; point 17 du contrôle complet)
// Ligne de commande :  node "outils visibilite/cliquer_tout.mjs" <adresse> [--avant fichier.js] [--ignorer "sélecteur CSS"] [--max-par-groupe 6]
//   --avant : code JavaScript lancé dans la page avant les clics (ex. taper le code d'accès) ; il peut renvoyer une promesse.
//   (module) avertirLiens : sélecteur des listes RELEVÉES ailleurs (ex. pages vues par Bing) : un lien mort y est signalé sans échec.
//   (module) controles : code JavaScript qui renvoie une liste de défauts propres à la page, lancé après « avant ».
//   Cartes (Leaflet, MapLibre) laissées de côté : marqueurs et zooms sont ceux de la bibliothèque, déjà essayés par elle.
//   Est cliqué : bouton, <summary>, <select>, lien, [role=button], écouteur de clic, et tout ce qui montre la main au survol.
// En module :  import { cliquerTout } from ".../outils visibilite/cliquer_tout.mjs";
//              const { defauts, cliques } = await cliquerTout(adresse, { avant, ignorer, maxParGroupe });
// Code de sortie 1 s'il y a un défaut. Test de l'outil lui-même (page piégée) : test_cliquer_tout.mjs.
import { spawn } from "child_process";
import { mkdtempSync, existsSync, readFileSync } from "fs";
import { fermerEtEffacer } from "./profil_temp.mjs";
import { tmpdir } from "os";
import { join } from "path";
import { pathToFileURL } from "url";
import { ADRESSES_COMPTEUR } from "../outils communs/goatcounter/sans_compteur.mjs";   // § 45 (équivalent sansCompteur pour Chrome par CDP)
import { ouvrirPage, STATUT_PAGE, LIMITE } from "./regulateur.mjs";
// 18/12/2026 (contrôle complet Immobilier : 3 faux défauts « status of 429 » sur /, /tunis/, /prix/) : un 429 est la limite anti-copie (§ 81)
// qui freine NOTRE contrôle ; le régulateur réessaie la page, son vrai statut est vérifié à part -> jamais une erreur JavaScript du site
export const JOURNAL_IGNORE = /ERR_BLOCKED_BY_CLIENT|goatcounter|gc\.zgo\.at|favicon|status of 429\b/;   // § 81 : 20 pages / 10 s au plus, 429 réessayé (fetch des liens régulé aussi)
import { sortesDuSite } from "./sortes_pages.mjs";

const pause = ms => new Promise(r => setTimeout(r, ms));
const CHROME = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium", "/opt/pw-browsers/chromium"].filter(Boolean);

// Posé dans la page AVANT ses propres scripts : note chaque élément qui reçoit un écouteur de clic.
// Note aussi les effets qui ne changent pas la page : partage, copie, impression, nouvel onglet (window.__effets).
const ESPION = `(() => { const a = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (t, f, o) { if (t === "click" && this instanceof Element) this.__clics = (this.__clics || 0) + 1; return a.call(this, t, f, o); };
  window.__effets = 0; const eff = () => { window.__effets++; };
  try { navigator.share = async () => { eff(); }; navigator.canShare = () => true; } catch {}
  try { const c = navigator.clipboard; if (c) { c.writeText = async () => { eff(); }; c.write = async () => { eff(); }; } } catch {}
  const ex = document.execCommand.bind(document); document.execCommand = (...x) => { if (x[0] === "copy") eff(); return ex(...x); };
  // 21/12/2026 (Ahmed : « sans rien faire j'entends la lecture… je suis en réunion ») : la voix de lecture (speechSynthesis) passe par
  // Windows, PAS par le son du navigateur : --mute-audio ne la coupe pas. Voix MUETTE : elle « commence » (onstart) et ne parle jamais.
  try { const voixMuette = { speaking: false, pending: false, paused: false, onvoiceschanged: null, getVoices: () => [],
      speak(u) { eff(); this.speaking = true; setTimeout(() => { try { u.onstart && u.onstart({}); } catch {} }, 5); },
      cancel() { this.speaking = false; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => voixMuette }); } catch {}
  window.open = () => { eff(); return null; }; window.print = eff;
  // 31/12/2026 (Immobilier, « Signaler les photos ») : confirm / prompt / alert figeaient Chrome (« ne répond plus, 90 s »). La demande est un
  // effet ; réponse TOUJOURS « Annuler » : un contrôle ne signale, n'efface et n'envoie jamais rien pour de vrai.
  window.confirm = () => { eff(); return false; }; window.prompt = () => { eff(); return null; }; window.alert = eff;
  // 15/12/2026 (Ma voiture, liste « carburant » de /echeances/) : un choix ENREGISTRÉ sur le téléphone (localStorage) est un effet,
  // même si rien ne change encore à l'écran (les échéances n'apparaissent qu'une fois les dates remplies)
  try { const si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { eff(); return si.call(this, k, v); }; } catch {}
})();`;

// Dans la page : liste des éléments à cliquer, avec un chemin pour les retrouver après un nouvel affichage.
const LISTER = (ignorer, avertirLiens) => `(() => {
  const ign = ${JSON.stringify(ignorer || "")};
  const chemin = e => { const p = []; for (let x = e; x && x.nodeType === 1 && x !== document.documentElement; x = x.parentElement) {
    let i = 0, s = x; while ((s = s.previousElementSibling)) i++; p.unshift(i); } return p.join("."); };
  const tous = [...document.querySelectorAll("button, summary, select, a[href], [role=button], [onclick], input[type=checkbox], input[type=radio], *")]
    .filter((e, i, t) => t.indexOf(e) === i)
    .filter(e => e.matches("button, summary, select, a[href], [role=button], [onclick], input[type=checkbox], input[type=radio]")
      // écouteur posé sur une GRANDE zone qui contient elle-même 3 boutons / liens ou plus (écoute « déléguée » d'une grille) : ce sont
      // ses boutons qui sont cliqués, pas la zone
      // 15/12/2026 (Ma voiture, onglets « Voiture 1 / + Ajouter une voiture ») : une BARRE dont tous les enfants sont des boutons / liens
      // écoute pour eux (délégation) : ses boutons sont cliqués un par un, pas la barre (le doigt n'y touche que le vide entre eux)
      || (e.__clics && e.querySelectorAll("a[href], button, summary, select, input, [role=button]").length < 3
          && !(e.children.length && [...e.children].every(c => c.matches("a[href], button, [role=button]")))
          // 15/12/2026 (Ma voiture /entretien/, carnet vide) : tableau ou liste entière qui écoute pour ses futures lignes : pas une case
          && !e.matches("table, thead, tbody, tfoot, ul, ol, dl")
          // 18/12/2026 (FATMA, fenêtre de détail) : le fond d'une fenêtre [role=dialog] écoute pour « clic à côté = fermer » ; le doigt au centre
          // touche la boîte, pas le fond : ses boutons (×…) sont cliqués un par un, pas la fenêtre entière
          && !e.matches("[role=dialog], dialog"))
      // a l'air cliquable (main au survol) sans être dans une autre zone cliquable : doit faire quelque chose
      || (getComputedStyle(e).cursor === "pointer" && !(e.parentElement && getComputedStyle(e.parentElement).cursor === "pointer") && !e.closest("label")))
    .filter(e => !(ign && e.closest(ign)) && !e.closest(".leaflet-container, .maplibregl-map, .mapboxgl-map") && !e.disabled && !e.closest("[inert], [aria-hidden=true]"))
    // 11/12/2026 : un bouton radio DÉJÀ coché ne change rien quand on le touche (normal) : pas un défaut
    .filter(e => !(e.matches("input[type=radio]") && e.checked));   // caché exprès (liste remplacée par une liste maison…)
  return tous.map(e => {
    const s = e.closest("details.section, section, details")?.querySelector("summary")?.textContent.trim().slice(0, 30) || "";
    const nom = (e.getAttribute("aria-label") || e.textContent || e.value || e.tagName).replace(/\\s+/g, " ").trim().slice(0, 60);
    const groupe = e.tagName + "." + [...e.classList].sort().join(".") + (e.tagName === "TR" ? "" : "") + "|" + s;
    const lien = e.tagName === "A" ? { href: e.href, brut: e.getAttribute("href"), cible: e.target || "", releve: !!(${JSON.stringify(avertirLiens)} && e.closest(${JSON.stringify(avertirLiens)})) } : null;
    // bouton déjà choisi (filtre actif) : le recliquer ne change rien, normal
    const choisi = ["aria-pressed", "aria-selected", "aria-current"].some(a => e.getAttribute(a) === "true" || e.getAttribute(a) === "page")
      // bouton d'envoi d'un formulaire encore vide : le navigateur affiche « Veuillez remplir ce champ » (bulle hors de la page)
      || (e.form && (e.type === "submit" || (e.tagName === "BUTTON" && !e.getAttribute("type"))) && !e.form.noValidate && !e.form.checkValidity());
    return { chemin: chemin(e), tag: e.tagName.toLowerCase(), nom, groupe, lien, choisi };
  });
})()`;

// Empreinte de ce qui se voit : page (attributs open / hidden / aria-pressed / classes compris), cases cochées, valeurs, défilement, adresse.
// (liste de choix : sans les valeurs des champs, sinon le choix lui-même compterait comme un effet)
const EMPREINTE_PAGE = `(() => { const h = document.documentElement.outerHTML; let x = 0; for (let i = 0; i < h.length; i++) x = (x * 31 + h.charCodeAt(i)) | 0;
  return [x, h.length, Math.round(scrollY), location.href, window.__effets || 0].join("~"); })()`;
const EMPREINTE = `(() => { const h = document.documentElement.outerHTML; let x = 0; for (let i = 0; i < h.length; i++) x = (x * 31 + h.charCodeAt(i)) | 0;
  const f = [...document.querySelectorAll("input, select, textarea")].map(e => e.type === "checkbox" || e.type === "radio" ? +e.checked : e.value).join("|");
  const ouverts = [...document.querySelectorAll("details")].map(d => +d.open).join("");
  const cachees = [...document.querySelectorAll("[hidden]")].length;
  return [x, h.length, f, ouverts, cachees, Math.round(scrollY), Math.round(document.scrollingElement.scrollLeft), location.href, window.__effets || 0, window.__ouvert ? 1 : 0].join("~"); })()`;

const TROUVER = c => `(() => { let e = document.documentElement; for (const i of ${JSON.stringify(c)}.split(".")) { e = e && e.children[+i]; } return e; })()`;

export async function cliquerTout(adresse, { avant = "", controles = "", ignorer = "", avertirLiens = "", maxParGroupe = 6, liensParGroupe = Infinity,
  liensVus = new Map(), tailles, journal = console.log, verifierLiens = true } = {}) {
  const chemin = CHROME.find(c => existsSync(c));
  if (!chemin) throw new Error("Chrome introuvable (variable CHROME pour l'indiquer)");
  const profil = mkdtempSync(join(tmpdir(), "cliquer-"));
  const PORT = 9800 + Math.floor(Math.random() * 150);
  const chrome = spawn(chemin, ["--headless=new", "--enable-automation", "--mute-audio", "--disable-gpu", "--no-sandbox", "--no-first-run", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
  const defauts = [], avertissements = [], cliques = { total: 0, liens: 0 };
  let ws;
  try {
    let cibles;
    for (let i = 0; i < 80 && !cibles; i++) { try { cibles = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { await pause(250); } }
    if (!cibles) throw new Error("Chrome n'a pas démarré (20 s)");
    ws = new WebSocket(cibles.find(c => c.type === "page").webSocketDebuggerUrl);
    await new Promise((r, ko) => { ws.addEventListener("open", r); ws.addEventListener("error", () => ko(new Error("Chrome injoignable"))); setTimeout(() => ko(new Error("Chrome injoignable (30 s)")), 30000); });
    let n = 0; const attente = {}; let erreursJs = [];
    ws.addEventListener("message", e => {
      const m = JSON.parse(e.data);
      if (m.id && attente[m.id]) { attente[m.id](m.result || m); delete attente[m.id]; }
      if (m.method === "Runtime.exceptionThrown") erreursJs.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || "").split("\n")[0]);
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") erreursJs.push("console.error : " + m.params.args.map(a => a.value ?? a.description ?? "").join(" ").slice(0, 200));
      if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !JOURNAL_IGNORE.test(m.params.entry.text + (m.params.entry.url || "")))
        erreursJs.push("journal : " + m.params.entry.text.slice(0, 160) + (m.params.entry.url ? " " + m.params.entry.url : ""));
    });
    // 15/12/2026 : Chrome mort ou muet = l'outil restait figé sans fin (45 min sur Ma voiture, 0 ligne écrite). Chaque ordre attend 90 s
    // au plus, et Chrome fermé fait échouer tout de suite les ordres en attente : la page est notée « non ouverte », jamais un blocage.
    let ferme = "";
    ws.addEventListener("close", () => { ferme = "Chrome fermé pendant le contrôle"; for (const k of Object.keys(attente)) { attente[k](null, ferme); delete attente[k]; } });
    const cmd = (method, params = {}) => new Promise((r, ko) => {
      if (ferme) return ko(new Error(ferme));
      const id = ++n, minuterie = setTimeout(() => { delete attente[id]; ko(new Error(`Chrome ne répond plus (${method}, 90 s)`)); }, 90000);
      attente[id] = (res, err) => { clearTimeout(minuterie); err ? ko(new Error(err)) : r(res); };
      ws.send(JSON.stringify({ id, method, params }));
    });
    const val = async expression => { const r = await cmd("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression }); return r.result?.value; };
    await cmd("Page.enable"); await cmd("Runtime.enable"); await cmd("Log.enable");
    await cmd("Network.enable"); await cmd("Network.setCacheDisabled", { cacheDisabled: true });
    await cmd("Network.setBlockedURLs", { urls: ADRESSES_COMPTEUR });   // § 45 : jamais compté comme visite
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source: ESPION });
    // fenêtres ouvertes par un clic (window.open / target=_blank) : refermées tout de suite
    await cmd("Target.setDiscoverTargets", { discover: true });
    ws.addEventListener("message", e => { const m = JSON.parse(e.data); if (m.method === "Target.targetCreated" && m.params.targetInfo.type === "page" && m.params.targetInfo.openerId) cmd("Target.closeTarget", { targetId: m.params.targetInfo.targetId }).catch(() => {}); });

    let chargements = 0;
    ws.addEventListener("message", e => { if (JSON.parse(e.data).method === "Page.loadEventFired") chargements++; });
    const ouvrir = async () => {
      await pause(800);   // laisse finir un rechargement lancé par le clic précédent
      // page blanche d'abord : un clic qui n'a changé que le « #… » de l'adresse (fiche ouverte) serait gardé par une navigation directe
      { const c0 = chargements; await cmd("Page.navigate", { url: "about:blank" }); for (let i = 0; i < 30 && chargements === c0; i++) await pause(50); }
      const o = await ouvrirPage(adresse, async u => {
        const c0 = chargements;
        await cmd("Page.navigate", { url: u });
        for (let i = 0; i < 100 && chargements === c0; i++) await pause(100);
        return (await val(STATUT_PAGE)) || 0;
      });
      if (o.limite) throw new Error(LIMITE);
      if (o.statut >= 400) throw new Error(`page en erreur ${o.statut}`);
      await pause(300);
      if (avant) { const r = await val(`(async () => { ${avant} })()`); if (r === false) throw new Error("préparation de la page ratée (--avant)"); }
      await pause(300);
      await val("window.__ouvert = 1");   // disparaît si un clic recharge la page
      for (const e of erreursJs) defauts.push(`à l'ouverture de la page : erreur JavaScript « ${e} »`);
      erreursJs = [];
    };
    for (const [taille, w, h, mobile] of tailles || [["téléphone", 390, 844, true], ["ordinateur", 1300, 900, false]]) {
      await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cmd("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      await ouvrir();
      if (controles) for (const d of (await val(`(async () => { ${controles} })()`)) || []) defauts.push(`${taille} : ${d}`);   // contrôles propres à la page
      const parGroupe = {};
      const faits = new Set(), deuxieme = new Set();
      for (let tour = 0; tour < 4000; tour++) {
        const r = await cmd("Runtime.evaluate", { returnByValue: true, expression: LISTER(ignorer, avertirLiens) });
        if (r.exceptionDetails || !Array.isArray(r.result?.value)) throw new Error("liste des éléments illisible : " + JSON.stringify(r.exceptionDetails || r).slice(0, 300));
        const liste = r.result.value;
                // les éléments sans clic (liens vérifiés, groupes déjà assez essayés) sont passés sans relire la page
        let el;
        for (const x of liste) {
          if (faits.has(x.chemin + "|" + x.nom)) continue;
          faits.add(x.chemin + "|" + x.nom);
          parGroupe[x.groupe] = (parGroupe[x.groupe] || 0) + 1;
          if (parGroupe[x.groupe] > (x.lien ? liensParGroupe : maxParGroupe)) continue;
          if (x.lien && !/^(#|javascript:)/i.test(x.lien.brut || "")) {
            cliques.liens++;
            if (!verifierLiens || /^(mailto|tel|sms|whatsapp):/i.test(x.lien.href)) continue;
            if (!liensVus.has(x.lien.href)) liensVus.set(x.lien.href, await etatLien(x.lien.href));
            const etat = liensVus.get(x.lien.href), l = x.lien.releve ? avertissements : defauts;
            if (etat.mort && !l.some(d => d.includes(x.lien.href))) l.push(`lien mort (${etat.raison}) : « ${x.nom} » -> ${x.lien.href}`);
            continue;
          }
          el = { ...x, essaiApresRechargement: deuxieme.has(x.chemin + "|" + x.nom) }; break;
        }
        if (!el) break;
        const ici = `${taille} : ${el.tag} « ${el.nom} »`;
        if (process.env.CLIQUER_DETAIL) journal("  " + ici);
        // ouvre les parties repliées qui contiennent l'élément, puis le met au centre de l'écran
        const immobile = async () => { for (let i = 0, y0 = null; i < 30; i++) { const y = await val("Math.round(scrollY)"); if (y === y0) return y; y0 = y; await pause(100); } };
        await immobile();
        const placer = () => val(`(() => { const e = ${TROUVER(el.chemin)}; if (!e) return null;
          for (let d = e.parentElement?.closest("details"); d; d = d.parentElement?.closest("details")) if (!d.open && !(e.tagName === "SUMMARY" && e.parentElement === d)) d.open = true;
          e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) return { invisible: true };
          // 16/12/2026 : élément placé HORS de l'écran même après défilement (lien d'évitement « Aller aux produits » montré seulement au
          // clavier, transform translateY(-110%)) = invisible voulu, pas « caché sous » un autre élément
          if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return { invisible: true };
          // point où le doigt touche l'élément lui-même (pas un lien ou un bouton placé dedans, pas un voile posé dessus)
          const actif = "a[href], button, input, select, textarea, summary, label, [role=button]";
          let premier = null;
          for (const fy of [0.5, 0.25, 0.75, 0.1, 0.9]) for (const fx of [0.5, 0.8, 0.2, 0.95, 0.05]) {
            const cx = Math.max(1, Math.min(innerWidth - 2, r.left + r.width * fx)), cy = Math.max(1, Math.min(innerHeight - 2, r.top + Math.min(r.height * fy, r.height - 1)));
            const dessus = document.elementFromPoint(cx, cy);
            if (!dessus) continue;
            if (!premier) premier = dessus;
            const a = dessus.closest(actif);
            if (e.contains(dessus) && (!a || a === e || !e.contains(a))) return { cx, cy, couvert: "" };
          }
          // voile posé exprès (affiche, fenêtre) : fermé comme le ferait un visiteur (croix / bouton « Fermer » / Échap), puis 2e essai
          let voile = null; for (let v = premier; v && v !== document.body; v = v.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(v).position)) { voile = v; break; }
          // 16/12/2026 (Immobilier : la fiche d'une annonce, MÊME fenêtre rouverte par chaque « Description et contact ») : une fenêtre
          // déjà fermée une fois puis rouverte par un clic suivant est refermée de nouveau (jusqu'à 30 fois : jamais de boucle sans fin)
          const vf = (window.__voilesFermes ||= new Map());
          if (voile && !voile.contains(e) && (vf.get(voile) || 0) < 30) {
            vf.set(voile, (vf.get(voile) || 0) + 1);
            const croix = voile.querySelector("[data-fermer], [aria-label^='Fermer' i], [aria-label^='Close' i], .fermer, .close, button[title^='Fermer' i]")
              || [...voile.querySelectorAll("button")].find(b => /^(×|✕|x|fermer|close|إغلاق)$/i.test(b.textContent.trim()));
            if (croix) croix.click(); else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            return { voile: true };
          }
          return { couvert: premier ? (premier.tagName + (premier.className ? "." + String(premier.className).split(" ")[0] : "")) : "?" }; })()`);
        let pret = await placer();
        for (let k = 0; k < 3 && pret?.voile; k++) { await pause(400); pret = await placer(); }
        // la page défilait encore (défilement doux d'un clic précédent) : on replace l'élément
        for (let k = 0; k < 3 && pret && !pret.invisible; k++) { const y = await val("Math.round(scrollY)"); await pause(120); if (y === (await immobile())) break; pret = await placer(); }
        if (!pret) continue;
        if (pret.invisible) continue;   // élément hors affichage (ex. version ordinateur d'un menu téléphone)
        if (pret.couvert && !el.essaiApresRechargement) {   // voile laissé par un clic précédent (bulle d'aide ouverte…) : page rouverte, 2e essai
          await ouvrir(); faits.delete(el.chemin + "|" + el.nom); parGroupe[el.groupe]--; deuxieme.add(el.chemin + "|" + el.nom); continue;
        }
        if (pret.couvert) { defauts.push(`${ici} caché sous ${pret.couvert} (le doigt touche autre chose)`); continue; }
        cliques.total++;
        erreursJs = [];
        if (el.tag === "select") {   // chaque choix de la liste déroulante
          const choix = await val(`(() => { const e = ${TROUVER(el.chemin)}; return [...e.options].map(o => o.value); })()`);
          const depart = await val(`(() => { const e = ${TROUVER(el.chemin)}; return e ? e.value : ""; })()`);
          // défaut seulement si AUCUN choix ne change rien (deux magasins sans produit donnent le même affichage : normal)
          let effets = 0, essais = 0;
          for (const c of choix.slice(0, 8)) {
            const avantSel = await val(EMPREINTE_PAGE);
            const change = await val(`(() => { const e = ${TROUVER(el.chemin)}; if (!e || e.value === ${JSON.stringify(c)}) return false; e.value = ${JSON.stringify(c)}; e.dispatchEvent(new Event("input", {bubbles:true})); e.dispatchEvent(new Event("change", {bubbles:true})); return true; })()`);
            if (!change) continue;
            essais++;
            await pause(400);
            if ((await val(EMPREINTE_PAGE)) !== avantSel) effets++;
          }
          // 11/12/2026 : liste d'un FORMULAIRE (nom + formulaire, ex. « Métier » de la page Professionnels) : le choix est envoyé avec le
          // formulaire, rien ne doit changer à l'écran -> jamais « sans effet »
          // 15/12/2026 (Ma voiture /location/) : la liste est remise à son choix de départ, sinon le filtre laissé (marque « Toyota » =
          // 1 annonce) faisait croire que les listes suivantes (modèle, tri) ne servaient à rien
          if (essais) await val(`(() => { const e = ${TROUVER(el.chemin)}; if (!e || e.value === ${JSON.stringify(depart ?? "")}) return; e.value = ${JSON.stringify(depart ?? "")}; e.dispatchEvent(new Event("input", {bubbles:true})); e.dispatchEvent(new Event("change", {bubbles:true})); })()`);
          const champ = await val(`(() => { const e = ${TROUVER(el.chemin)}; return !!(e && e.name && e.form); })()`);
          // 15/12/2026 (Ma voiture /location/ : « Trier » muet parce qu'un filtre posé par un clic précédent ne laissait qu'une annonce) :
          // avant de conclure, 2e essai sur la page rouverte (état neuf)
          if (essais && !effets && !champ && !el.essaiApresRechargement) {
            cliques.total--; await ouvrir(); faits.delete(el.chemin + "|" + el.nom); parGroupe[el.groupe]--; deuxieme.add(el.chemin + "|" + el.nom); continue;
          }
          if (essais && !effets && !champ) defauts.push(`${ici} : liste de choix SANS EFFET (${essais} choix essayés)`);
        } else {
          const avantClic = await val(EMPREINTE);
          for (const type of ["mousePressed", "mouseReleased"])
            await cmd("Input.dispatchMouseEvent", { type, x: pret.cx, y: pret.cy, button: "left", clickCount: 1 });
          let apres = avantClic;
          for (let i = 0; i < 8 && apres === avantClic; i++) { await pause(i < 2 ? 120 : 250); apres = await val(EMPREINTE).catch(() => "navigation"); }
          // 18/12/2026 (tableau de bord : page de 90 000 px au téléphone quand le test a TOUT ouvert ; le Chrome Linux de GitHub perd alors
          // les clics tout en bas) : 2e essai après avoir refermé les parties repliables qui ne contiennent pas l'élément, comme le ferait
          // une personne ; « sans effet » seulement si ce 2e clic ne fait rien non plus.
          let essai2 = "";
          if (apres === avantClic && !erreursJs.length && !el.choisi) {
            const ferme = await val(`(() => { const e = ${TROUVER(el.chemin)}; if (!e) return 0; let n = 0;
              document.querySelectorAll("details[open]").forEach(d => { if (!d.contains(e)) { d.open = false; n++; } }); return n; })()`).catch(() => 0);
            // 18/12/2026 (Points d'eau : « Les points d'eau en chiffres » vu « sans effet » 3 fois sur 4 au téléphone, alors qu'un vrai clic
            // l'ouvre : la page avait bougé — résultat d'un clic précédent arrivé entre placement et clic) : l'élément est TOUJOURS replacé
            // et recliqué une 2e fois, même sans partie à refermer ; un clic vraiment sans effet le reste au 2e essai.
            await pause(1500);
            const pret2 = await placer();
            if (pret2 && !pret2.invisible && !pret2.couvert && !pret2.voile) {
              const avant2 = await val(EMPREINTE);
              for (const type of ["mousePressed", "mouseReleased"])
                await cmd("Input.dispatchMouseEvent", { type, x: pret2.cx, y: pret2.cy, button: "left", clickCount: 1 });
              let apres2 = avant2;
              for (let i = 0; i < 8 && apres2 === avant2; i++) { await pause(i < 2 ? 120 : 250); apres2 = await val(EMPREINTE).catch(() => "navigation"); }
              if (apres2 !== avant2) apres = apres2;
            }
            essai2 = ` (2e essai : ${ferme} partie(s) refermée(s), ` + (!pret2 ? "non replacé" : pret2.invisible ? "invisible" : pret2.couvert ? "caché sous " + pret2.couvert : pret2.voile ? "voile" : "recliqué @" + Math.round(pret2.cx) + "," + Math.round(pret2.cy) + " défilement " + (await val("Math.round(scrollY)").catch(() => "?"))) + ")";
          }
          if (apres === avantClic && !erreursJs.length && !el.choisi) defauts.push(`${ici} : clic SANS EFFET` + essai2 + (process.env.CLIQUER_DETAIL ? " " + avantClic.split("~").slice(3).join("~") + " @" + Math.round(pret.cx) + "," + Math.round(pret.cy) + " sous le doigt : " + (await val(`(() => { const e = document.elementFromPoint(${pret.cx}, ${pret.cy}); return e ? e.outerHTML.slice(0, 120) : "rien"; })()`)) : ""));
          if (!apres || !apres.endsWith("~1") || apres === "navigation") { await ouvrir(); }   // le clic a rechargé la page (ex. « Fermer ») : on la rouvre
        }
        await pause(50);
        for (const e of erreursJs) defauts.push(`${ici} : erreur JavaScript « ${e} »`);
      }
      journal(`${taille} : ${cliques.total} clics jusqu'ici, ${liensVus.size} liens vérifiés`);
    }
  } finally {
    try { ws?.close(); } catch {}
    await fermerEtEffacer(chrome, profil);
  }
  return { defauts: [...new Set(defauts)], avertissements, cliques };
}

// Lien mort = 404 / 410 / adresse introuvable. 401 / 403 / 429 (connexion demandée, robots refusés) = vivant.
export async function etatLien(href) {
  if (!/^https?:/i.test(href)) return { mort: false };
  if (/goatcounter\.com\/count|gc\.zgo\.at/.test(href)) return { mort: false };
  for (let essai = 0; essai < 2; essai++) {
    try {
      const r = await fetch(href, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 (controle des liens Clicvia)" } });
      if ((r.status === 404 || r.status === 410) && /^https:\/\/github\.com\//.test(href)) return await etatGithub(href, r.status);
      if (r.status === 404 || r.status === 410) return { mort: true, raison: String(r.status) };
      return { mort: false };
    } catch (e) {
      if (essai) return /ENOTFOUND|getaddrinfo/i.test(String(e.cause?.code || e.cause || e)) && !(await nomConnuAilleurs(href)) ? { mort: true, raison: "adresse introuvable" } : { mort: false };
      await pause(1500);
    }
  }
  return { mort: false };
}

// 18/12/2026 (contrôle complet Points d'eau : « Aqua Services » -> www.aquaservices-tn.com « adresse introuvable » alors que le site
// répond 200) : le DNS du fournisseur d'accès du PC ne connaissait pas ce nom. Avant de dire « introuvable », le nom est redemandé à un
// DNS public (Cloudflare, DNS par https) : s'il y est connu, le lien est vivant (panne du DNS local, pas un lien mort).
export async function nomConnuAilleurs(href) {
  try {
    const hote = new URL(href).hostname;
    for (const type of ["A", "AAAA"]) {
      const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hote)}&type=${type}`,
        { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(10000) });
      const j = await r.json();
      if (j.Status === 0 && (j.Answer || []).length) return true;
    }
  } catch { /* DNS public injoignable : on garde le verdict du DNS local */ }
  return false;
}

// github.com répond 404 à un visiteur sans compte pour un dépôt PRIVÉ (Ahmed, connecté, le voit) : relu par l'API avec GH_TOKEN.
// Sans jeton : impossible de savoir, compté vivant.
async function etatGithub(href, statut) {
  const m = new URL(href).pathname.match(/^\/([^/]+)\/([^/]+)(?:\/(blob|tree|actions\/runs)\/([^#?]+))?/);
  // 18/12/2026 : dépôts de l'organisation CLICVIA = sa propre clé (CLICVIA_JETON) ; les autres = GH_TOKEN
  const jeton = (m && m[1] === "CLICVIA" && process.env.CLICVIA_JETON) || process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!jeton || !m) return { mort: !m, raison: String(statut) };
  const [, o, d, sorte, reste] = m;
  let api = `https://api.github.com/repos/${o}/${d}`;
  if (sorte === "actions/runs") api += `/actions/runs/${reste.split("/")[0]}`;
  else if (sorte) { const [branche, ...ch] = reste.split("/"); api += `/contents/${ch.join("/")}?ref=${branche}`; }
  try {
    const r = await fetch(api, { headers: { Authorization: `Bearer ${jeton}`, "User-Agent": "controle-liens-clicvia" }, signal: AbortSignal.timeout(15000) });
    return r.status === 404 ? { mort: true, raison: "404, même avec le jeton GitHub" } : { mort: false };
  } catch { return { mort: false }; }
}

// Site entier (contrôle complet § 63, point 17) : l'accueil + une page de chaque sorte (sortes_pages.mjs, comme telephone.mjs).
export async function cliquerSite(site, { maxi = +(process.env.SORTES_MAXI || 8), journal = console.log } = {}) {
  const base = /^https?:\/\//.test(site) ? site.replace(/\/?$/, "/") : `https://${site === "portail" ? "" : site + "."}clicvia.com/`;
  const pages = [...new Set([base, ...(await sortesDuSite(base, maxi))])].slice(0, maxi);
  const liensVus = new Map(), defauts = [], avertissements = [], cliques = { total: 0, liens: 0, pages: 0 };
  for (const p of pages) {
    try {
      const r = await cliquerTout(p, { liensVus, liensParGroupe: 10, journal: () => {} });
      cliques.total += r.cliques.total; cliques.liens += r.cliques.liens; cliques.pages++;
      for (const d of r.defauts) defauts.push(`${new URL(p).pathname} ${d}`);
      avertissements.push(...r.avertissements);
    } catch (e) { (String(e.message).startsWith(LIMITE) ? avertissements : defauts).push(`${new URL(p).pathname} : page non ouverte (${e.message})`); }
    journal(`${p} : fait`);
  }
  return { defauts: [...new Set(defauts)], avertissements, cliques, pages };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const a = process.argv.slice(2);
  const opt = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : undefined; };
  const avant = opt("--avant"), ignorer = opt("--ignorer"), max = opt("--max-par-groupe");
  const site = opt("--site");
  const adresse = a[0];
  if (!adresse && !site) { console.log("Usage : node cliquer_tout.mjs <adresse> [--avant fichier.js] [--ignorer sélecteur] [--max-par-groupe N]\n        node cliquer_tout.mjs --site <nom du site | portail>   (accueil + une page de chaque sorte)"); process.exit(2); }
  const { defauts, avertissements = [], cliques, pages } = site ? await cliquerSite(site, { journal: () => {} })
    : await cliquerTout(adresse, { avant: avant ? readFileSync(avant, "utf8") : "", ignorer, maxParGroupe: max ? +max : 6 });
  for (const x of avertissements) console.log("(signalé) " + x);
  for (const d of defauts) console.log("DÉFAUT " + d);
  console.log(`${pages ? pages.length + " pages, " : ""}${cliques.total} clics, ${cliques.liens} liens : ${defauts.length} défaut(s)`);
  process.exit(defauts.length ? 1 : 0);
}
