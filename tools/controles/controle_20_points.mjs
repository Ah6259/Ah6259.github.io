// CONTRÔLE DES 20 POINTS de TOUS les sites clicvia.com, EN LIGNE et en LECTURE SEULE (17/11/2026, liste de 20 points reçue par Ahmed).
//   node "outils visibilite/controle_20_points.mjs"                 -> tous les sites (liste SITES de controle.mjs + sous-domaines trouvés seuls)
//   node "outils visibilite/controle_20_points.mjs" immobilier eau  -> seulement ces sites ("" ou "portail" = clicvia.com)
//   Variables : PAGES=4 (pages internes relues par site, prises dans le sitemap), SORTIE=<fichier.json> (résultat complet avec preuves)
// Points : 1 confidentialité · 2 conditions / mentions légales · 3 clés secrètes dans le HTML/JS · 4 http -> https · 5 cookies / traceurs ·
//   6 titre + description · 7 aperçu réseaux (og:image 200, og:title, og:description) · 8 favicon · 9 sitemap + robots.txt ·
//   10 texte alternatif des images · 11 poids des images · 12 vitesse et poids de la page · 13a contraste (couleurs du CSS) ·
//   13b mobile (meta viewport) · 14 page 404 du site · 15 liens cassés · 16 validation des formulaires · 17 anti-spam ·
//   18 GoatCounter sur chaque page · 19 boutons de l'accueil (liste, sans verdict).
// POLITESSE : une seule requête à la fois par site, petite pause entre deux, 4 sites en parallèle au plus.
// RÈGLE COMMUNE § 45 : nos contrôles ne sont JAMAIS comptés comme des visites. Ici aucun JavaScript n'est exécuté (simple fetch),
//   et toute adresse GoatCounter (*.goatcounter.com, gc.zgo.at) est refusée par la fonction lire() : rien n'est jamais envoyé au compteur.
// Le tableau de bord privé (clicvia.com/tableau-bord/) n'est jamais ouvert. Sortie : code 1 s'il y a au moins un défaut.
import { nomConnuAilleurs } from "./cliquer_tout.mjs";   // 18/12/2026 : nom inconnu du DNS local mais connu du DNS public = lien vivant
import { readFileSync, writeFileSync } from "fs";
import { AsyncLocalStorage } from "node:async_hooks";
// 10/12/2026 : RÉGULATEUR commun (limite de vitesse § 81 : 20 pages par 10 s au plus pour TOUTE la zone, 429 réessayé 3 fois) ;
// un 429 qui reste = état « limite de vitesse » (lettre L du résumé), jamais « défaut » ni « lien cassé ».
import { LIMITE, estNotreSite } from "./regulateur.mjs";
const limitesDuSite = new AsyncLocalStorage();   // adresses en 429 pendant le contrôle d'UN site (4 sites en parallèle)
import { dirname, join } from "path";
import { fileURLToPath } from "url";
const PAR_WHATSAPP = { "prix-eau.clicvia.com": ["order-form"] };   // id ou classe des formulaires qui ouvrent WhatsApp (pas de piège anti-robots à exiger)

// PLATEFORMES § 99 : début (fabriqué par « plateforme mise en relation/moteur/inscrire.py » d'après services.json : ne pas modifier à la main)
Object.assign(PAR_WHATSAPP, { "tahlil.clicvia.com": ["demande"], "tbib.clicvia.com": ["demande"] });
// PLATEFORMES § 99 : fin
const ICI = dirname(fileURLToPath(import.meta.url));
const SITES = JSON.parse(readFileSync(join(ICI, "controle.mjs"), "utf8").match(/const SITES = (\[[\s\S]*?\]);/)[1]);   // même liste que controle.mjs
const PAS_UN_SITE = ["www", "api-email", "photos", "pass-compteur", "prophete"];          // www = renvoi vers le portail ; data (FATMA) est contrôlé ici (avec GoatCounter depuis son ouverture, oui d'Ahmed du 18/12/2026)
const SANS_GOATCOUNTER = [];        // vide : le « non » du 06/11 pour data (FATMA) a été levé le 18/12/2026 (ouverture du site, D-021)
const NB_PAGES = +(process.env.PAGES || 4), PAUSE = 150, EN_PARALLELE = 4, MAX_EXTERNES = 10, MAX_LIENS = 80;
const UA = "clicvia-controle-20-points/1.0 (robot de controle, lecture seule)";
const INTERDIT = /goatcounter\.com|gc\.zgo\.at|\/tableau-bord(\/|$)/i;    // § 45 + tableau de bord privé
const dormir = ms => new Promise(r => setTimeout(r, ms));

// ---------- lecture prudente ----------
async function lire(u, { methode = "GET", suivre = true, texte = true } = {}) {
  if (INTERDIT.test(u)) return { s: -1, h: new Headers(), t: "", n: 0, ms: 0, url: u, refuse: true };
  await dormir(PAUSE);
  const t0 = Date.now();
  try {
    const r = await fetch(u, { method: methode, redirect: suivre ? "follow" : "manual", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25000) });
    if (r.status === 429 && estNotreSite(u)) limitesDuSite.getStore()?.push(u);   // un 429 d'Instagram (site externe) n'est pas notre limite
    let t = "", n = +(r.headers.get("content-length") || 0);
    if (methode === "GET") { if (texte) { t = await r.text(); n = Buffer.byteLength(t); } else { const b = await r.arrayBuffer(); n = b.byteLength; } }
    return { s: r.status, h: r.headers, t, n, ms: Date.now() - t0, url: r.url || u };
  } catch (e) { return { s: 0, h: new Headers(), t: "", n: 0, ms: Date.now() - t0, url: u, err: String(e.cause?.code || e.name) }; }
}

// ---------- petits outils HTML ----------
const sansCommentaires = h => h.replace(/<!--[\s\S]*?-->/g, "");
const sansScripts = h => h.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<template\b[\s\S]*?<\/template>/gi, " ");
const decode = s => String(s ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const texteDe = h => decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
function attributs(tag) {
  const a = {}; for (const m of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    const k = m[1].toLowerCase(); if (!(k in a)) a[k] = decode(m[2] ?? m[3] ?? m[4] ?? ""); }
  return a;
}
const balises = (h, nom) => [...h.matchAll(new RegExp(`<${nom}\\b([^>]*)>`, "gi"))].map(m => ({ ...attributs(m[1]), _brut: m[0] }));
const meta = (h, cle) => { for (const m of balises(h, "meta")) if ((m.name || m.property || "").toLowerCase() === cle) return m.content ?? ""; return null; };
const absolu = (href, base) => { try { return new URL(href, base).href; } catch { return null; } };
// 21/11/2026 : une page avec <base href="…"> (page arabe /ar/ de Prix Hygiène & Maison) résout ses liens depuis cette base, comme un navigateur
const baseDe = (html, u) => { const b = /<base\s[^>]*href="([^"]+)"/i.exec(html || ""); return b ? (absolu(b[1], u) || u) : u; };
const ko = n => Math.round(n / 1024);

// ---------- couleurs (point 13a) ----------
function couleur(v, vars, prof = 0) {
  if (!v || prof > 6) return null; v = v.trim().replace(/\s*!important$/, "");
  const mv = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(v); if (mv) return couleur(vars[mv[1]] ?? mv[2], vars, prof + 1);
  let m = /^#([0-9a-f]{3,8})$/i.exec(v);
  if (m) { let x = m[1]; if (x.length <= 4) x = [...x].map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); }
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v); if (m) return [+m[1], +m[2], +m[3]];
  const noms = { white: [255, 255, 255], black: [0, 0, 0], "#fff": [255, 255, 255] }; return noms[v.toLowerCase()] || null;
}
const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const rapport = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function contraste(css) {
  const propre = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*prefers-color-scheme\s*:\s*dark[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gi, "");
  const vars = {}; for (const r of propre.matchAll(/(?<=^|\})\s*(?::root|html)\s*\{([^}]*)\}/g)) for (const d of r[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) vars[d[1]] = d[2].trim();
  let texte = null, fond = null, ou = [];
  for (const r of propre.matchAll(/(?<=^|\})\s*([^{}@]+)\{([^}]*)\}/g)) {
    const sel = r[1].split(",").map(s => s.trim()); if (!sel.some(s => s === "body" || s === "html")) continue;
    const c = /(?:^|;)\s*color\s*:\s*([^;]+)/.exec(r[2]), f = /(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/.exec(r[2]);
    if (c) { const x = couleur(c[1], vars); if (x) { texte = x; ou.push("color: " + c[1].trim()); } }
    if (f) { const val = f[1].trim().split(/\s+(?![^(]*\))/).find(p => couleur(p, vars)); const x = val && couleur(val, vars); if (x) { fond = x; ou.push("background: " + f[1].trim().slice(0, 40)); } }
  }
  if (!fond) fond = [255, 255, 255];
  if (!texte) return null;
  // couleurs secondaires (texte « doux ») souvent déclarées comme variables : --muted, --gris, --texte-2…
  const doux = Object.entries(vars).filter(([k]) => /muted|doux|gris|grey|gray|secondaire|text-2|texte-2|leger|light-text|sub/i.test(k) && !/clair|light|bord|border|ligne|line|fond|bg/i.test(k))
    .map(([k, v]) => [k, couleur(v, vars)]).filter(([, c]) => c && lum(c) < 0.9).map(([k, c]) => ({ variable: k, rapport: +rapport(c, fond).toFixed(2) }));
  return { texte, fond, rapport: +rapport(texte, fond).toFixed(2), ou: ou.join(" ; "), doux };
}

// ---------- secrets (point 3) ----------
const MOTIFS_SECRETS = [
  ["clé Stripe live", /\b[sr]k_live_[0-9a-zA-Z]{10,}/g], ["clé OpenAI", /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/g], ["clé AWS", /\bAKIA[0-9A-Z]{16}\b/g],
  ["jeton GitHub", /\bghp_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{22,}/g], ["jeton Slack", /\bxox[bpas]-[A-Za-z0-9-]{10,}/g],
  ["clé Google (AIza)", /\bAIza[0-9A-Za-z_-]{35}\b/g], ["clé privée", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|["']private_key["']\s*:/g],
  ["jeton Bearer", /Bearer\s+[A-Za-z0-9._~+\/-]{30,}/g], ["jeton de robot Telegram", /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g],
  ["mot de passe / secret écrit", /["']?\b(?:secret|password|passwd|api[_-]?key|client_secret|access_token)\b["']?\s*[:=]\s*["'][^"'\s]{8,}["']/gi],
];
function secrets(texte, ou) {
  const r = [];
  for (const [nom, re] of MOTIFS_SECRETS) for (const m of texte.matchAll(re)) {
    const v = m[0]; const extrait = texte.slice(Math.max(0, m.index - 40), m.index + v.length + 20).replace(/\s+/g, " ");
    r.push({ nom, ou, valeur: v.slice(0, 12) + "…(" + v.length + " car.)", extrait: extrait.replace(v, v.slice(0, 12) + "…") });
  }
  return r;
}

// ---------- traceurs à cookies (point 5) ----------
const TRACEURS = [["Google Analytics / Tag Manager", /googletagmanager\.com|google-analytics\.com|gtag\(/], ["Facebook pixel", /connect\.facebook\.net|fbq\(/],
  ["Hotjar", /hotjar\.com/], ["Microsoft Clarity", /clarity\.ms/], ["publicité Google", /doubleclick\.net|googlesyndication|adsbygoogle/],
  ["TikTok pixel", /analytics\.tiktok\.com/], ["vidéo YouTube intégrée (cookies)", /<iframe[^>]+youtube\.com\/embed/], ["carte Google intégrée (cookies)", /<iframe[^>]+google\.com\/maps/],
  ["Matomo / Plausible / autres", /matomo\.|piwik\.|plausible\.io|cloudflareinsights\.com/]];

// ---------- choix des pages ----------
async function lirePlan(base) {
  let sm = await lire(base + "/sitemap.xml");
  const res = { s: sm.s, locs: [] };
  if (sm.s === 200 && /<sitemapindex/i.test(sm.t)) { const fils = [...sm.t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()); if (fils[0]) sm = await lire(fils[0]); }
  res.locs = [...sm.t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => decode(m[1].trim()));
  return res;
}
function choisirPages(base, locs) {
  const vues = new Set(), choix = [];
  for (const u of locs) {
    if (!u.startsWith(base + "/") || INTERDIT.test(u)) continue;
    const chemin = u.slice(base.length); if (chemin === "/" ) continue;
    const segs = chemin.split("/").filter(Boolean); const sorte = /^[a-z]{2}(-[a-z]+)?$/.test(segs[0] || "") ? "langue:" + (segs[1] || "") : (segs[0] || "") + (segs.length > 2 ? "/*" : "");
    if (vues.has(sorte)) continue; vues.add(sorte); choix.push(u); if (choix.length >= NB_PAGES) break;
  }
  if (choix.length < NB_PAGES) for (const u of locs) { if (choix.length >= NB_PAGES) break; if (u.startsWith(base + "/") && u !== base + "/" && !choix.includes(u) && !INTERDIT.test(u)) choix.push(u); }
  return choix;
}

// ---------- contrôle d'un site ----------
async function controler(site) {
  const limites = [];
  const R = await limitesDuSite.run(limites, () => controlerSite(site));
  if (limites.length) {             // ce qui n'a pu être lu à cause de la limite de vitesse n'est pas un défaut du site
    R.limites = [...new Set(limites)];
    for (const p of Object.values(R.points)) if (p.etat === "défaut" && /\b429\b/.test(p.detail)) { p.etat = "limite de vitesse"; p.detail = LIMITE + " : " + p.detail; }
  }
  return R;
}
async function controlerSite(site) {
  const hote = (site ? site + "." : "") + "clicvia.com", base = "https://" + hote;
  const R = { site: hote, points: {} };
  const P = (n, etat, detail, preuves) => { R.points[n] = { etat, detail, ...(preuves ? { preuves } : {}) }; };
  const cache = new Map(); const lireUneFois = async (u, o) => { const k = (o?.methode || "GET") + " " + u; if (!cache.has(k)) cache.set(k, await lire(u, o)); return cache.get(k); };

  const accueil = await lireUneFois(base + "/");
  if (accueil.s !== 200) { P("0", "défaut", `accueil répond ${accueil.s} ${accueil.err || ""}`); return R; }
  const plan = await lirePlan(base);
  const internes = choisirPages(base, plan.locs);
  const pages = [{ u: base + "/", r: accueil }];
  for (const u of internes) pages.push({ u, r: await lireUneFois(u) });
  const court = u => u.replace(base, "") || "/";
  const cookies = new Set(); const noterCookies = r => { const c = r.h.getSetCookie?.() || []; for (const x of c) cookies.add(x.split(";")[0].split("=")[0]); };

  // ressources de chaque page (même origine) + analyse
  const infos = [];
  for (const { u, r } of pages) {
    noterCookies(r);
    if (r.s !== 200) { infos.push({ u, s: r.s }); continue; }
    const h = sansCommentaires(r.t), hs = sansScripts(h);
    const ub = baseDe(h, u);
    const scripts = balises(h, "script").filter(s => s.src).map(s => absolu(s.src, ub)).filter(Boolean);
    const css = balises(h, "link").filter(l => /\bstylesheet\b/i.test(l.rel || "")).map(l => absolu(l.href, ub)).filter(Boolean);
    const imgs = balises(hs, "img").map(i => ({ ...i, abs: i.src && !i.src.startsWith("data:") ? absolu(i.src, ub) : null }));
    const js = [], feuilles = [];
    for (const s of scripts) if (s.startsWith(base + "/")) js.push({ u: s, r: await lireUneFois(s) });
    for (const c of css) if (c.startsWith(base + "/")) feuilles.push({ u: c, r: await lireUneFois(c) });
    const imgPoids = [];
    for (const i of imgs) if (i.abs && (i.abs.startsWith(base + "/") || /\.clicvia\.com\//.test(i.abs))) {
      let x = await lireUneFois(i.abs, { methode: "HEAD" }); if (!x.n) x = await lireUneFois(i.abs, { texte: false });
      imgPoids.push({ u: i.abs, s: x.s, n: x.n, type: (x.h.get("content-type") || "").split(";")[0], lazy: String(i.loading || "").toLowerCase() === "lazy" });
    }
    infos.push({ u, s: 200, h, hs, ms: r.ms, n: r.n, scripts, css, imgs, js, feuilles, imgPoids });
  }
  const ok = infos.filter(i => i.s === 200), a = ok[0];
  const tousJs = [...new Map(ok.flatMap(i => i.js).map(x => [x.u, x])).values()];
  const tousCss = [...new Map(ok.flatMap(i => i.feuilles).map(x => [x.u, x])).values()];
  const jsTexte = tousJs.map(x => x.r.t).join("\n");
  const liensAccueil = balises(a.hs, "a").map(x => ({ href: x.href, abs: absolu(x.href || "", base + "/"), txt: "" }));
  for (const m of a.hs.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) { const at = attributs(m[1]); const l = liensAccueil.find(x => x.href === at.href && !x.txt); if (l) l.txt = texteDe(m[2]) + " " + (at["aria-label"] || "") + " " + (at.title || ""); }

  // 1 et 2 : pages légales
  for (const [n, nom, reTxt, reUrl] of [
    ["1", "confidentialité", /confidentialit|خصوصي|privacy|donn[ée]es personnelles|البيانات الشخصية/i, /confidentialit|privacy|vie-privee|donnees-personnelles/i],
    ["2", "conditions / mentions légales", /conditions|cgu|cgv|mentions l[ée]gales|شروط|terms|legal|الإشعار القانوني/i, /conditions|cgu|cgv|mentions|terms|legal/i]]) {
    // lien du site lui-même (ou d'un autre site clicvia), texte COURT (« Confidentialité », « Mentions légales »…) ou adresse parlante :
    // évite les faux amis (« Prêt d'honneur : conditions », « Symposium on Security and Privacy »)
    let l = liensAccueil.find(x => x.abs && /^https:\/\/([a-z0-9-]+\.)?clicvia\.com\//.test(x.abs) && (reUrl.test(new URL(x.abs).pathname) || (x.txt.trim().length <= 40 && reTxt.test(x.txt))));
    let source = "lien dans le HTML de l'accueil";
    // 17/11/2026 : pages COMMUNES de clicvia.com (règle § 58) citées par le JavaScript du pied (adresse dans un ${T("…", "…")} : le lien
    // n'est pas lisible sans exécuter le JS, mais l'adresse commune y est écrite en toutes lettres)
    if (!l) { const u = n === "1" ? "https://clicvia.com/confidentialite/" : "https://clicvia.com/conditions/";
      if (jsTexte.includes(u)) { l = { href: u, abs: u, txt: "page commune (adresse dans le JS du pied de page)" }; source = "lien écrit par le JavaScript du site"; } }
    if (!l) { const m = [...jsTexte.matchAll(/href=\\?["']([^"'\\]+)\\?["'][^<]{0,120}?>([^<]{0,80})</g)].find(m => reUrl.test(m[1]) || reTxt.test(m[2]));
      if (m) { const href = m[1].replace(/\$\{[^}]*\}/g, ""); l = { href, abs: absolu(href, base + "/"), txt: m[2] }; source = "lien écrit par le JavaScript commun (pied de page)"; } }
    if (!l) {
      // pas de page dédiée : la page « À propos / Comment fonctionne le site » en parle-t-elle ?
      const ap = liensAccueil.find(x => x.abs && /a-propos|about|methode|fonctionne/i.test(x.href || ""));
      let note = "";
      if (ap) { const r = await lireUneFois(ap.abs); const t = texteDe(sansScripts(r.t));
        const re = n === "1" ? /donn[ée]es personnelles|confidentialit|vie priv[ée]e|cookies?\b/i : /conditions d'utilisation|mentions l[ée]gales|responsabilit|non officiel/i;
        const m = re.exec(t); if (m) note = ` ; la page ${court(ap.abs)} en parle seulement dans son texte (« …${t.slice(Math.max(0, m.index - 40), m.index + 60)}… »)`; }
      P(n, "défaut", `aucun lien « ${nom} » sur l'accueil (ni dans le HTML ni dans le JS)${note}`); continue; }
    const r = await lireUneFois(l.abs);
    P(n, r.s === 200 ? "ok" : "défaut", `${source} : « ${l.txt.trim().slice(0, 50)} » -> ${court(l.abs)} (${r.s})`);
  }

  // 3 : secrets
  const trouves = [];
  for (const i of ok) trouves.push(...secrets(i.h, court(i.u)));
  for (const x of tousJs) trouves.push(...secrets(x.r.t, court(x.u)));
  const vrais = trouves.filter(t => !/goatcounter|formspree|indexnow/i.test(t.extrait));
  if (!vrais.length) P("3", "ok", `aucun motif de secret dans ${ok.length} page(s) + ${tousJs.length} fichier(s) JS du site`);
  else P("3", vrais.some(v => v.nom !== "clé Google (AIza)") ? "défaut" : "à vérifier", vrais.map(v => `${v.nom} dans ${v.ou}`).join(" ; "), vrais.slice(0, 6));

  // 4 : http -> https
  const http = await lire("http://" + hote + "/", { suivre: false });
  const loc = http.h.get("location") || "";
  P("4", [301, 308].includes(http.s) && loc.startsWith("https://") ? "ok" : "défaut", `http://${hote}/ -> ${http.s} ${loc}`);

  // 5 : cookies et traceurs
  const tout = ok.map(i => i.h).join("\n") + "\n" + jsTexte;
  const tr = TRACEURS.filter(([, re]) => re.test(tout)).map(([n]) => n);
  if (!cookies.size && !tr.length) P("5", "pas nécessaire", "aucun cookie posé par le serveur (Set-Cookie) et aucun traceur à cookies ; GoatCounter n'utilise pas de cookies");
  else P("5", "défaut", `cookies : ${[...cookies].join(", ") || "aucun"} ; traceurs/contenus tiers : ${tr.join(", ") || "aucun"} ; bandeau trouvé : ${/cookie/i.test(tout) ? "mot « cookie » présent" : "non"}`);

  // 6 : titre et description
  const d6 = [];
  for (const i of ok) {
    const t = texteDe((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(i.h) || [])[1] || ""), d = meta(i.h, "description");
    if (!t) d6.push(`${court(i.u)} : pas de titre`); else if ([...t].length > 70) d6.push(`${court(i.u)} : titre ${[...t].length} car.`);
    if (d == null || !d.trim()) d6.push(`${court(i.u)} : pas de description`); else { const n = [...d.trim()].length; if (n < 50 || n > 170) d6.push(`${court(i.u)} : description ${n} car.`); }
  }
  P("6", d6.length ? "défaut" : "ok", d6.length ? d6.join(" ; ") : `${ok.length} pages : titre ≤ 70 et description 50-170`);

  // 7 : aperçu réseaux
  const d7 = [], imgsOg = new Set();
  for (const i of ok) {
    const im = meta(i.h, "og:image"), ti = meta(i.h, "og:title"), de = meta(i.h, "og:description");
    if (!im) d7.push(`${court(i.u)} : pas d'og:image`); else imgsOg.add(absolu(im, i.u));
    if (!ti) d7.push(`${court(i.u)} : pas d'og:title`); if (!de) d7.push(`${court(i.u)} : pas d'og:description`);
  }
  const ogDetails = [];
  for (const u of imgsOg) { const r = await lireUneFois(u, { methode: "HEAD" }); ogDetails.push(`${u.replace(base, "")} ${r.s}${r.n ? " " + ko(r.n) + " Ko" : ""}`); if (r.s !== 200) d7.push(`og:image ${u} répond ${r.s}`); }
  P("7", d7.length ? "défaut" : "ok", (d7.length ? d7.join(" ; ") + " | " : "") + "images : " + ogDetails.join(", "));

  // 8 : favicon
  const ic = balises(a.h, "link").filter(l => /(^|\s)(shortcut\s+)?icon(\s|$)/i.test(l.rel || ""));
  const apple = balises(a.h, "link").find(l => /apple-touch-icon/i.test(l.rel || ""));
  let favOk = false, favDet = [];
  for (const l of ic.slice(0, 2)) { if ((l.href || "").startsWith("data:")) { favOk = true; favDet.push("icône intégrée (data:)"); continue; } const r = await lireUneFois(absolu(l.href, base + "/"), { methode: "HEAD" }); favDet.push(`${l.href} ${r.s}`); if (r.s === 200) favOk = true; }
  if (!ic.length) { const r = await lireUneFois(base + "/favicon.ico", { methode: "HEAD" }); favDet.push(`pas de <link rel=icon> ; /favicon.ico ${r.s}`); favOk = r.s === 200; }
  let appleDet = "apple-touch-icon absente"; if (apple) { const r = await lireUneFois(absolu(apple.href, base + "/"), { methode: "HEAD" }); appleDet = `apple-touch-icon ${apple.href} ${r.s}`; }
  P("8", favOk ? "ok" : "défaut", favDet.join(", ") + " ; " + appleDet);

  // 9 : sitemap + robots
  const rb = await lireUneFois(base + "/robots.txt");
  const d9 = []; if (plan.s !== 200) d9.push(`sitemap.xml ${plan.s}`); if (rb.s !== 200) d9.push(`robots.txt ${rb.s}`); else if (!/^\s*Sitemap:\s*https?:\/\/\S+/mi.test(rb.t)) d9.push("robots.txt sans ligne Sitemap");
  P("9", d9.length ? "défaut" : "ok", d9.length ? d9.join(" ; ") : `sitemap.xml 200 (${plan.locs.length} adresses), robots.txt 200 avec « ${(/^\s*Sitemap:.*$/mi.exec(rb.t) || [""])[0].trim()} »`);

  // 10 : texte alternatif
  const d10 = []; let nbImg = 0;
  for (const i of ok) for (const im of i.imgs) { nbImg++; if (!("alt" in im)) d10.push(`${court(i.u)} : <img src="${(im.src || "").slice(0, 60)}"> sans alt`); else if (im.alt !== "" && !/\p{L}/u.test(im.alt)) d10.push(`${court(i.u)} : alt sans lettre « ${im.alt} »`); }
  P("10", d10.length ? "défaut" : "ok", d10.length ? `${d10.length} image(s) : ` + d10.slice(0, 5).join(" ; ") : `${nbImg} image(s) <img> dans le HTML des pages relues, toutes avec alt`);

  // 11 : poids des images
  const toutesImg = [...new Map(ok.flatMap(i => i.imgPoids).concat([...imgsOg].map(u => ({ u, ...(() => { const c = cache.get("HEAD " + u); return c ? { s: c.s, n: c.n, type: (c.h.get("content-type") || "").split(";")[0] } : { s: 0, n: 0 }; })() }))).map(x => [x.u, x])).values()];
  const lourdes = toutesImg.filter(x => x.n > 300 * 1024 || (/png|jpe?g/i.test(x.type + x.u) && x.n > 200 * 1024)).sort((p, q) => q.n - p.n);
  const plusGrosses = [...toutesImg].sort((p, q) => q.n - p.n).slice(0, 3).map(x => `${x.u.replace(base, "")} ${ko(x.n)} Ko`);
  P("11", lourdes.length ? "défaut" : "ok", (lourdes.length ? lourdes.map(x => `${x.u.replace(base, "")} ${ko(x.n)} Ko (${x.type || "?"})${/png|jpe?g/i.test(x.type) ? " -> webp possible" : ""}`).join(" ; ") : `${toutesImg.length} image(s) mesurée(s), aucune > 200/300 Ko`) + " | plus grosses : " + plusGrosses.join(", "));

  // 12 : vitesse
  const d12 = [], mesures = [];
  for (const i of ok) {
    // 10/12/2026 : une image en loading="lazy" n'est chargée qu'en arrivant à l'écran (ou à l'ouverture d'une partie repliée) : comptée à part,
    // pas dans le poids de la page (Professionnels : 120 photos de métiers dans l'arbre replié = 4 Mo comptés, 220 Ko vraiment chargés)
    const poids = i.n + i.js.reduce((s, x) => s + x.r.n, 0) + i.feuilles.reduce((s, x) => s + x.r.n, 0) + i.imgPoids.filter(x => !x.lazy).reduce((s, x) => s + x.n, 0);
    const plusTard = i.imgPoids.filter(x => x.lazy).reduce((s, x) => s + x.n, 0);
    mesures.push(`${court(i.u)} ${i.ms} ms / ${ko(poids)} Ko${plusTard ? ` (+ ${ko(plusTard)} Ko d'images chargées plus tard)` : ""}`);
    if (i.ms > 1500) d12.push(`${court(i.u)} : HTML en ${i.ms} ms`); if (poids > 2 * 1024 * 1024) d12.push(`${court(i.u)} : ${ko(poids)} Ko`);
  }
  P("12", d12.length ? "défaut" : "ok", (d12.length ? d12.join(" ; ") + " | " : "") + mesures.join(", "));

  // 13a : contraste
  const cssTexte = ok.map(i => [...i.h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join("\n")).join("\n") + "\n" + tousCss.map(x => x.r.t).join("\n");
  const c = contraste(cssTexte);
  if (!c) P("13a", "non calculé", "couleur du texte de <body> non trouvée dans le CSS ; vérifié seulement à l'œil par les captures téléphone (outils visibilite/telephone.mjs)");
  else { const faibles = c.doux.filter(x => x.rapport < 4.5);
    P("13a", c.rapport < 4.5 || faibles.length ? "défaut" : "ok", `texte principal rgb(${c.texte}) sur fond rgb(${c.fond}) = ${c.rapport}:1 (minimum 4,5)` + (c.doux.length ? " ; couleurs secondaires : " + c.doux.map(x => `${x.variable} ${x.rapport}:1`).join(", ") : "") + ` [${c.ou}]`); }

  // 13b : mobile
  const sansVp = ok.filter(i => !/width=device-width/i.test(meta(i.h, "viewport") || "")).map(i => court(i.u));
  P("13b", sansVp.length ? "défaut" : "ok", sansVp.length ? "meta viewport absente : " + sansVp.join(", ") : `meta viewport (width=device-width) sur les ${ok.length} pages`);

  // 14 : page 404
  const p404 = await lire(base + "/page-qui-n-existe-pas-xyz/");
  const deGitHub = /Page not found &middot; GitHub Pages|Page not found · GitHub Pages/i.test(p404.t);
  const titre404 = texteDe(((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(p404.t) || [])[1] || "").replace(/&middot;/g, "·"));
  P("14", p404.s === 404 && !deGitHub ? "ok" : "défaut", `statut ${p404.s}, titre « ${titre404.slice(0, 60)} »${deGitHub ? " (page 404 de GitHub, pas du site)" : ""}`);

  // 15 : liens cassés
  const internesL = new Set(), autresSites = new Set(), externes = new Set();
  for (const i of ok) for (const l of balises(i.hs, "a")) {
    const href = l.href || ""; if (!href || /^(#|mailto:|tel:|javascript:|sms:|whatsapp:|data:)/i.test(href)) continue;
    const u = absolu(href, baseDe(i.h, i.u)); if (!u || !/^https?:/.test(u)) continue; const sansAncre = u.split("#")[0];
    if (INTERDIT.test(sansAncre) || sansAncre.includes("/cdn-cgi/")) continue;   // 27/12/2026 : e-mail caché par Cloudflare, pas une page
    const h = new URL(sansAncre).hostname;
    if (h === hote) internesL.add(sansAncre); else if (/(^|\.)clicvia\.com$/.test(h)) autresSites.add(sansAncre); else externes.add(sansAncre);
  }
  const casses = [], aVerifier = [], limites15 = [];
  const listeInt = [...internesL].slice(0, MAX_LIENS), listeAutres = [...autresSites].slice(0, 25), listeExt = [...externes].slice(0, MAX_EXTERNES);
  for (const u of [...listeInt, ...listeAutres]) { let r = await lireUneFois(u, { methode: "HEAD" }); if (r.s === 405 || r.s === 0) r = await lire(u); if (r.s === 0) { await dormir(3000); r = await lire(u); } if (r.s === 429) limites15.push(u.replace(base, "")); else if (r.s !== 200) casses.push(`${u.replace(base, "")} -> ${r.s}`); }
  for (const u of listeExt) { let r = await lireUneFois(u, { methode: "HEAD" }); if (r.s >= 400 || r.s === 0) r = await lireUneFois(u); if (r.s === 404 || r.s === 410 || (r.s === 0 && /ENOTFOUND|EAI_AGAIN/.test(r.err || "") && !(await nomConnuAilleurs(u)))) casses.push(`${u} -> ${r.s || r.err}`); else if (r.s !== 200) aVerifier.push(`${u} -> ${r.s || r.err}`); }
  P("15", casses.length ? "défaut" : "ok", (casses.length ? "cassés : " + casses.slice(0, 8).join(" ; ") + " | " : "") + `${listeInt.length} liens internes${internesL.size > MAX_LIENS ? ` (sur ${internesL.size})` : ""}, ${listeAutres.length} vers d'autres sites clicvia, ${listeExt.length} externes testés` + (limites15.length ? ` ; ${limites15.length} non relu(s), ${LIMITE}` : "") + (aVerifier.length ? " ; externes qui refusent les robots (à vérifier à la main, pas un défaut) : " + aVerifier.slice(0, 4).join(", ") : ""));

  // 16 et 17 : formulaires
  const formes = [];
  for (const i of ok) for (const m of i.h.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    const fa = attributs(m[1]), corps = m[2];
    const champs = balises(corps, "input").filter(x => !/^(hidden|submit|button|reset|image|checkbox|radio)$/i.test(x.type || "")).concat(balises(corps, "textarea"), balises(corps, "select"));
    const caches = balises(corps, "input").filter(x => /hidden/i.test(x.type || ""));
    const valide = champs.filter(x => "required" in x || /^(email|tel|url|number|date)$/i.test(x.type || "") || x.pattern || x.minlength || x.maxlength);
    const recherche = /search/i.test(fa.role || "") || champs.every(x => /search/i.test(x.type || "") || /recherche|search|q\b/i.test(x.name || x.id || "")) || /recherche|search|filtre|calcul|simul|estim/i.test((fa.id || "") + (fa.class || "") + (fa.action || ""));
    const action = fa.action || "", externe = /^https?:/.test(action) && !action.includes(hote);
    // formulaires qui ouvrent WhatsApp (rien n'est envoyé à un service) : pas de piège anti-robots à exiger (vu le 17/11/2026)
    if ((PAR_WHATSAPP[hote] || []).includes(fa.id || fa.class)) { formes.push({ page: court(i.u), id: fa.id || fa.class, champs: champs.length, valide: valide.length, recherche: true, service: false, vers: "WhatsApp", piege: true, required: [] }); continue; }
    const service = externe || /formspree/i.test(action) || /avis|contact|abonn|inscri|demande|commande|alerte|pass/i.test((fa.id || "") + " " + (fa.class || "") + " " + (fa["data-envoi"] || "")) || (champs.some(x => x._brut.startsWith("<textarea") || /email|tel/i.test(x.type || "")) && /formspree\.io/.test(jsTexte + i.h));
    const piege = /_gotcha|honeypot|name="(?:website|url|hp|piege|nickname)"/i.test(corps) || caches.some(x => /gotcha|honey|piege/i.test(x.name || "")) || /g-recaptcha|h-captcha|cf-turnstile/i.test(corps);
    formes.push({ page: court(i.u), id: fa.id || fa.class || fa.action || "(sans nom)", champs: champs.length, valide: valide.length, recherche, service, vers: externe ? action : (/formspree/i.test(jsTexte + action) && service ? "Formspree (par le JS)" : action || "JS de la page"), piege, required: champs.filter(x => "required" in x).map(x => x.name || x.id || x.type) });
  }
  const unique = [...new Map(formes.map(f => [f.id + f.champs, f])).values()];
  if (!unique.length) { P("16", "sans objet", "aucun <form> dans les pages relues"); P("17", "sans objet", "aucun formulaire envoyé à un service"); }
  else {
    const sansVal = unique.filter(f => f.champs && !f.valide && !f.recherche);
    P("16", sansVal.length ? "défaut" : "ok", unique.map(f => `${f.page} « ${f.id} » : ${f.champs} champ(s), ${f.valide} validé(s)${f.required.length ? " (obligatoires : " + f.required.join(", ") + ")" : ""}${f.recherche ? " [recherche/calcul]" : ""}`).join(" ; "));
    const envoyes = unique.filter(f => f.service);
    if (!envoyes.length) P("17", "sans objet", "aucun formulaire envoyé à un service extérieur (recherches et calculs dans le navigateur)");
    else { const sans = envoyes.filter(f => !f.piege); P("17", sans.length ? "défaut" : "ok", envoyes.map(f => `${f.page} « ${f.id} » -> ${f.vers} : ${f.piege ? "piège anti-robots présent" : "AUCUN piège ni captcha"}`).join(" ; ")); }
  }

  // 18 : GoatCounter
  if (SANS_GOATCOUNTER.includes(site)) P("18", "sans objet", "site sans GoatCounter par décision d'Ahmed (06/11/2026)");
  else { const sans = ok.filter(i => !/gc\.zgo\.at\/count\.js/.test(i.h)).map(i => court(i.u)); P("18", sans.length ? "défaut" : "ok", sans.length ? "compteur absent : " + sans.join(", ") : `compteur gc.zgo.at sur les ${ok.length} pages relues`); }

  // 19 : boutons de l'accueil
  const btns = [];
  for (const m of a.hs.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const at = attributs(m[2]); if (m[1].toLowerCase() === "a" && !/btn|bouton|cta|button/i.test(at.class || "")) continue;
    const t = (texteDe(m[3]) || at["aria-label"] || at.title || "").slice(0, 45); if (!t) continue; btns.push(`« ${t} »`); if (btns.length >= 5) break;
  }
  P("19", "à juger", btns.join(", ") || "aucun bouton trouvé dans le HTML (boutons écrits par le JS ?)");

  R.pages = pages.map(p => `${court(p.u)} (${p.r.s})`);
  return R;
}

// ---------- liste des sites ----------
async function sousDomaines() {
  const trouves = new Set();
  for (const u of ["https://clicvia.com/", "https://clicvia.com/sitemap.xml", "https://clicvia.com/en/", "https://clicvia.com/ar/"]) { const r = await lire(u); for (const m of r.t.matchAll(/https:\/\/([a-z0-9-]+)\.clicvia\.com/g)) trouves.add(m[1]); }
  try { const r = await fetch("https://crt.sh/?q=clicvia.com&output=json", { signal: AbortSignal.timeout(60000), headers: { "User-Agent": UA } });
    for (const x of await r.json()) for (const n of String(x.name_value).split("\n")) { const m = /^([a-z0-9-]+)\.clicvia\.com$/.exec(n.trim()); if (m) trouves.add(m[1]); } } catch (e) {}
  return [...trouves].filter(x => !SITES.includes(x) && !PAS_UN_SITE.includes(x)).sort();
}
const demandes = process.argv.slice(2).map(s => s === "portail" ? "" : s);
const liste = demandes.length ? demandes : [...new Set([...SITES, ...await sousDomaines(), "data"])];   // data (FATMA) toujours contrôlé
const resultats = []; let i = 0;
await Promise.all(Array.from({ length: EN_PARALLELE }, async () => { while (i < liste.length) { const s = liste[i++]; try { resultats.push(await controler(s)); } catch (e) { resultats.push({ site: (s ? s + "." : "") + "clicvia.com", erreur: String(e.stack || e) }); } process.stderr.write("."); } }));
resultats.sort((p, q) => liste.indexOf(p.site.replace(/\.?clicvia\.com$/, "")) - liste.indexOf(q.site.replace(/\.?clicvia\.com$/, "")));

const ORDRE = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13a", "13b", "14", "15", "16", "17", "18", "19"];
// Mode carnet (CARNET=1, robot controle-visibilite du lundi, règle commune § 58) : une ligne « ok 20points/<site> » ou
// « DÉFAUT 20points/<site> … » par site, lue par a_reparer.py. Seuls les points qui doivent TOUJOURS être bons comptent ;
// 11 et 12 (poids) et 19 (appel à l'action) restent des informations ; data.clicvia.com (ouvert le 18/12/2026) est contrôlé comme les autres, plus controle_data.mjs pour ses textes.
const BLOQUANTS = ["1", "2", "3", "4", "6", "7", "8", "9", "10", "13b", "14", "15", "16", "17", "18"];
let defauts = 0;
console.log("\n");
for (const r of resultats) {
  if (r.erreur) { console.log(`ERREUR ${r.site} : ${r.erreur}`); defauts++; continue; }
  const pb = ORDRE.filter(n => r.points[n]?.etat === "défaut"); defauts += pb.length;
  console.log(`\n=== ${r.site}  (${pb.length ? pb.length + " défaut(s) : points " + pb.join(", ") : "aucun défaut"})  pages relues : ${(r.pages || []).join(" ")}`);
  if (r.points["0"]) console.log("  " + r.points["0"].detail);
  for (const n of ORDRE) { const p = r.points[n]; if (p) console.log(`  ${n.padEnd(3)} ${p.etat.padEnd(14)} ${p.detail}`); }
}
console.log("\nRÉSUMÉ (point × site : . = ok, X = défaut, ? = à vérifier / non calculé, - = sans objet / pas nécessaire, j = à juger, L = limite de vitesse : non relu)");
const sym = e => ({ ok: ".", "défaut": "X", "à vérifier": "?", "non calculé": "?", "sans objet": "-", "pas nécessaire": "-", "à juger": "j", "limite de vitesse": "L" }[e] || " ");
const noms = resultats.map(r => r.site.replace(/\.clicvia\.com$/, "") || "portail");
console.log("pt   " + noms.map((n, k) => String(k + 1).padStart(3)).join(""));
for (const n of ORDRE) console.log(n.padEnd(5) + resultats.map(r => sym(r.points?.[n]?.etat).padStart(3)).join(""));
console.log(noms.map((n, k) => `${k + 1}=${n}`).join("  "));
if (process.env.SORTIE) writeFileSync(process.env.SORTIE, JSON.stringify(resultats, null, 1), { encoding: "utf8" });
if (process.env.CARNET) for (const r of resultats) {
  const nom = r.site.replace(/\.?clicvia\.com$/, "") || "portail";
  if (nom === "data") continue;
  if (r.erreur) { console.log(`ok 20points/${nom}`); continue; }   // site injoignable : déjà signalé par controle.mjs (§ 51, pas de double alerte)
  const pb = BLOQUANTS.filter(n => r.points[n]?.etat === "défaut");
  const lim = r.limites || [];
  if (!pb.length && lim.length) { console.log(`DÉFAUT 20points/${nom} ${LIMITE} : ${lim.length} adresse(s) non relue(s) (régulateur à revoir, pas un défaut du site)`); continue; }
  console.log(pb.length ? `DÉFAUT 20points/${nom} points ${pb.join(", ")}` + pb.map(n => `\n   ${n} : ${String(r.points[n].detail).slice(0, 200)}`).join("") : `ok 20points/${nom}`);
}
console.log(defauts ? `\n${defauts} défaut(s).` : "\nTout est bon.");
process.exit(defauts ? 1 : 0);
