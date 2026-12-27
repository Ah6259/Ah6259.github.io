// Robot « publication du jour de Mon agent immobilier » (09/11/2026, demande d'Ahmed : « une publication Instagram et Facebook entre les deux
// publications du site Immobilier ; chaque publication différente des autres, et totalement différente de celles de l'Immobilier : personne
// ne doit faire un lien entre ces deux sites »).
//
// Une IMAGE par jour (1080 × 1350, le format qui prend le plus de place dans le fil), à 13h20 (entre les Reels de 8h20 et 18h20), fabriquée
// comme une CONVERSATION avec un agent : la question d'un visiteur (français, arabe ou tunisien écrit en lettres latines) et la réponse
// chiffrée de Mon agent, calculée sur les VRAIES annonces du site (https://monagent.clicvia.com/donnees/index.js, même moteur de compréhension
// que le site : assets/comprendre.js, même filtre que assets/agent.js). Puis une légende courte (accroche-question, chiffres, appel à l'action,
// lien qui ouvre directement la réponse sur le site, mots-dièse locaux).
//
// RÈGLES :
// - Jamais un mot, une couleur ni une police des publications de l'Immobilier (reels.py : terre cuite / sable / or, Fraunces, Poppins…) ;
//   ici : les bleus et le gris encre du site Mon agent et des palettes voisines, polices Plus Jakarta Sans / Manrope / Sora / Outfit.
// - Jamais « Immobilier Tunisie », jamais « Clicvia » (hors l'adresse monagent.clicvia.com), jamais « IA » (décision d'Ahmed du 02/11/2026) :
//   INTERDITS, vérifié avant toute publication et dans le test.
// - Chaque publication différente des précédentes (règle commune § 49) : question, gouvernorat, palette, mise en page, police et accroche
//   gardés dans donnees/monagent-posts.json ; un style trop proche des 4 derniers est décalé (choisirStyle).
// - Mesure des clics : le lien porte utm_source=facebook|instagram, utm_medium=post, utm_campaign=monagent-<date> (GoatCounter les lit).
//
// Publication (depuis le 18/11/2026 : REEL sur Instagram ET sur Facebook, photo en secours) : page Facebook (secrets MONAGENT_FB_PAGE_ID / MONAGENT_FB_PAGE_TOKEN, sinon la page Clicvia : FB_PAGE_ID / FB_PAGE_TOKEN) ;
// Instagram SEULEMENT sur un compte propre à Mon agent (secret MONAGENT_IG_USER_ID + MONAGENT_FB_PAGE_TOKEN) : le compte @immobilier.clicvia
// et son lien de bio feraient le lien entre les deux sites. Sans ce secret : « Instagram : compte propre à créer » dans le journal, pas de rouge.
// L'image est enregistrée dans le dépôt (monagent/<date>.jpg) et servie par clicvia.com : Instagram et Facebook la lisent à cette adresse.
//
// Phases (workflow monagent-post.yml) : PHASE=fabriquer (image + légende + mémoire « en attente »), git commit, PHASE=publier (attend que
// l'image soit en ligne, publie, note les liens). ESSAI=1 : fabriquer seulement. JOUR=AAAA-MM-JJ : date simulée (tests).
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, mkdtempSync, rmSync, copyFileSync } from "fs";
import { tmpdir } from "os";
import { execFileSync, spawnSync } from "child_process";
import { join, dirname } from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";
// 29/11/2026 (règle commune § 59.7, « Fait » d'Ahmed) : PORTE commune (règles de toutes les publications, une seule fois pour tous les robots)
// + MÉMOIRE commune des publications (donnees/reseaux/, tous les robots : remplace la lecture de donnees/reels.json) + choix appris des vues.
import * as PORTE from "./publication-reseaux/porte.mjs";
import * as MUSIQUES from "./musiques/musiques.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://monagent.clicvia.com/";
const HOTE_IMAGES = "https://clicvia.com/monagent/";
const MEMOIRE = join(RACINE, "donnees", "monagent-posts.json");
export const MEMOIRE_RESEAUX = join(RACINE, "donnees", "reseaux");
const DOSSIER = join(RACINE, "monagent");
export const W = 1080, H = 1350;
export const DEPART = Date.UTC(2026, 10, 9);
const GRAPH = "https://graph.facebook.com/v21.0";

// ---------------------------------------------------------------- mots interdits (décision d'Ahmed du 02/11/2026 : aucun lien visible)
export const INTERDITS = [/immobilier\s*tunisie/i, /\bclicvia\b(?!\.com\/monagent|\.com\b)/i, /https?:\/\/clicvia\.com/i, /\bIA\b/, /intelligence artificielle/i, /ذكاء/];
export const interdit = s => { const t = String(s || "").replace(/monagent\.clicvia\.com/g, "MONAGENT"); return INTERDITS.find(r => r.test(t)) || null; };

// ---------------------------------------------------------------- styles : rien de commun avec les Reels de l'Immobilier
// fond, fond 2, accent, texte, bulle du visiteur, bulle de l'agent, texte de la bulle agent
export const PALETTES = [
  ["#0B1220", "#121C33", "#4F8CFF", "#FFFFFF", "#1E2A44", "#0F5BD8", "#FFFFFF"],   // encre et bleu électrique (le site, de nuit)
  ["#F5F7FB", "#FFFFFF", "#0F5BD8", "#0B1220", "#E8F0FE", "#0F5BD8", "#FFFFFF"],   // le site, de jour
  ["#062C3F", "#0B3B52", "#19C2A0", "#FFFFFF", "#114B66", "#19C2A0", "#042A24"],   // océan et menthe
  ["#1B1340", "#271C5A", "#A78BFA", "#FFFFFF", "#33266E", "#8B5CF6", "#FFFFFF"],   // violet profond
  ["#FFFFFF", "#F3F4F6", "#111827", "#111827", "#F3F4F6", "#111827", "#FFFFFF"],   // blanc et noir, minimal
  ["#0F2A3D", "#163A52", "#FFB020", "#FFFFFF", "#1E4866", "#FFB020", "#1A1A1A"],   // nuit bleue et ambre
  ["#EAF3FF", "#FFFFFF", "#0A3F99", "#0A3F99", "#FFFFFF", "#0A3F99", "#FFFFFF"],   // ciel pâle et bleu foncé
  ["#101820", "#182430", "#5EEAD4", "#FFFFFF", "#223240", "#14B8A6", "#042F2E"],   // graphite et turquoise
];
export const POLICES = [["Plus Jakarta Sans", "IBM Plex Sans Arabic"], ["Manrope", "Readex Pro"], ["Sora", "Noto Kufi Arabic"], ["Outfit", "Rubik"]];
export const MISES = ["chat", "recherche", "sms", "fiche", "ticket"];
// accroches de la légende (première ligne : une question que le lecteur se pose, ou un chiffre) ; {q} = la question, {n} = le nombre
export const ACCROCHES = [
  ["{q} 👇", "{q} 👇"],
  ["On a posé la question à notre agent. Réponse : {n} annonces.", "سألنا وكيلنا. الجواب: {n} إعلان."],
  ["{n} annonces en une phrase. Sans formulaire.", "{n} إعلان بجملة واحدة. بلا استمارة."],
  ["Vous l'auriez trouvé en 10 secondes ?", "كنت تلقاه في 10 ثواني؟"],
  ["Écrivez comme vous parlez, il comprend.", "اكتب كيما تتكلم، هو يفهم."],
  ["Une phrase. {n} réponses. Zéro inscription.", "جملة وحدة. {n} إجابة. بلا تسجيل."],
  ["Le réflexe avant d'appeler une agence 👇", "العادة الجديدة قبل ما تتصل بوكالة 👇"],
  ["Combien ça coûte vraiment ? Demandez-lui.", "بكم بالحق؟ اسألو."],
  ["Testé ce matin : {n} annonces pour cette phrase.", "جرّبناه الصباح: {n} إعلان على هذه الجملة."],
  ["En français, en arabe ou en tunisien : même réponse.", "بالفرنسية، بالعربية ولا بالتونسي: نفس الجواب."],
  ["Pas de filtres à cocher. Juste votre phrase.", "لا خانات تعمّرها. غير جملتك."],
  ["La réponse tient en une image 👇", "الجواب في صورة وحدة 👇"],
];
export const HASHTAGS = ["#Tunisie", "#تونس", "#Logement", "#Location", "#Achat", "#كراء", "#بيع", "#Appartement", "#Maison", "#Terrain", "#شقة", "#منزل"];

// ---------------------------------------------------------------- données du site Mon agent (mêmes fichiers que le site)
const TYPES = ["appartement", "maison", "terrain", "bureau", "commerce", "industriel", "terrainind", "agricole", "autre"];
const SORTES = ["studio", "duplex", "penthouse", "villa", "etage_villa", "maison_trad"];
const STRICTES = { studio: 1, duplex: 1, penthouse: 1, etage_villa: 1 };

export function telecharger(url) {
  // Node lit directement ; dans une session qui passe par un relais (HTTPS_PROXY), curl le respecte
  try { return execFileSync("curl", ["-sfL", "--max-time", "120", url], { maxBuffer: 64 << 20 }).toString("utf8"); }
  catch (e) { throw new Error("téléchargement impossible : " + url); }
}

export function chargerDonnees() {
  const js = process.env.MAI_DONNEES ? readFileSync(process.env.MAI_DONNEES, "utf8") : telecharger(SITE + "donnees/index.js");
  const d = JSON.parse(js.slice(js.indexOf("{"), js.lastIndexOf("}") + 1));
  if (!Array.isArray(d.a) || d.a.length < 1000 || !Array.isArray(d.g) || d.g.length !== 24) throw new Error("données du site illisibles ou incomplètes");
  return d;
}
export function chargerComprendre() {
  const src = process.env.MAI_COMPRENDRE ? readFileSync(process.env.MAI_COMPRENDRE, "utf8") : telecharger(SITE + "assets/comprendre.js");
  const mod = { exports: {} };
  new Function("module", "exports", "window", src)(mod, mod.exports, {});
  if (typeof mod.exports.comprendre !== "function") throw new Error("comprendre.js : fonction comprendre absente");
  return mod.exports.comprendre;
}

// même filtre que assets/agent.js (criteres + filtrer, STRICT : sans assouplissement) : le chiffre publié = celui que le visiteur verra
export function filtrer(D, q) {
  const dansZone = (a, z) => z.k === "g" ? a[3] === z.g : z.k === "l" ? a[4] === z.l : (a[3] === z.g && !!D.l[a[4]] && D.l[a[4]][4] === z.d);
  const cs = [];
  if (q.t) cs.push(a => a[1] === (q.t === "v" ? 1 : 0));
  if (q.per) cs.push(a => a[1] === 0 && (q.per === "m" ? a[13] === 0 : q.per === "c" ? a[13] > 0 : a[13] === (q.per === "n" ? 1 : 2)));
  else cs.push(a => a[1] === 1 || !a[13]);
  if (q.types.length) { const ti = q.types.map(y => TYPES.indexOf(y)); cs.push(a => ti.includes(a[2])); }
  const st = q.sortes.filter(s => STRICTES[s]);
  if (st.length) { const si = st.map(s => SORTES.indexOf(s)); cs.push(a => si.includes(a[9]) || (si.includes(0) && a[7] === 0)); }
  if (q.c !== null) cs.push(a => a[7] !== null && a[7] === q.c);
  if (q.cMin !== null) cs.push(a => a[7] !== null && a[7] >= q.cMin);
  if (q.pMin !== null || q.pMax !== null) cs.push(a => a[5] !== null && (q.pMax === null || a[5] <= q.pMax) && (q.pMin === null || a[5] >= q.pMin));
  if (q.sMin !== null || q.sMax !== null) cs.push(a => a[6] !== null && (q.sMax === null || a[6] <= q.sMax) && (q.sMin === null || a[6] >= q.sMin));
  q.at.forEach(k => cs.push(a => !!(a[8] & (1 << k))));
  q.sansAt.forEach(k => cs.push(a => !(a[8] & (1 << k))));
  if (q.et !== null) cs.push(a => a[10] === q.et);
  if (q.zones.length) cs.push(a => q.zones.some(z => dansZone(a, z)));
  return D.a.filter(a => cs.every(c => c(a)));
}

// ---------------------------------------------------------------- questions : français, arabe, tunisien en lettres latines
export const TYPES_Q = {
  appartement: { fr: ["un appartement", "appartement"], ar: "شقة", tn: "chka", tag: "#Appartement #شقة" },
  maison: { fr: ["une maison", "maison"], ar: "دار", tn: "dar", tag: "#Maison #منزل" },
  terrain: { fr: ["un terrain", "terrain"], ar: "أرض", tn: "ardh", tag: "#Terrain #أرض" },
  commerce: { fr: ["un local commercial", "local commercial"], ar: "محل", tn: "7anout", tag: "#Local #محل" },
};
const TR = { l: { fr: "à louer", ar: "للكراء", tn: "lel kra", tag: "#Location #كراء" }, v: { fr: "à vendre", ar: "للبيع", tn: "lel bi3", tag: "#Achat #بيع" } };
const lieuFr = nom => /^Le /.test(nom) ? "au " + nom.slice(3) : /^La /.test(nom) ? "à " + nom : "à " + nom;
export const GABARITS = [     // [langue, phrase] ; {T} type, {t} transaction, {L} lieu, {S} « S+2 »
  ["fr", "Je cherche {Tun} {S} {t} {L}"], ["fr", "{T} {S} {t} {L}, vous avez ?"], ["fr", "{Tun} {S} {t} {L}, pas trop cher"],
  ["ar", "نلوّج على {T} {S} {t} في {L}"], ["ar", "{T} {S} {t} في {L}؟"], ["ar", "عندكم {T} {S} {t} في {L}؟"],
  ["tn", "Nlawej 3la {T} {S} {t} fi {L}"], ["tn", "Famma {T} {S} {t} fi {L} ?"], ["tn", "N7eb {T} {S} {t} fi {L}"],
];
const majuscule = s => s.charAt(0).toUpperCase() + s.slice(1);

export function phrase(gab, type, tr, g, pieces) {
  const [lg, m] = gab, ty = TYPES_Q[type], S = pieces ? "S+" + pieces : "";
  let s = lg === "fr" ? m.replace("{Tun}", ty.fr[0]).replace("{T}", majuscule(ty.fr[1])).replace("{t}", TR[tr].fr).replace("{L}", lieuFr(g[1]))
    : lg === "ar" ? m.replace("{T}", ty.ar).replace("{t}", TR[tr].ar).replace("{L}", g[2] || g[1])
    : m.replace("{T}", ty.tn).replace("{t}", TR[tr].tn).replace("{L}", g[1]);
  s = s.replace("{S}", S).replace(/\s+/g, " ").replace(/\s+([؟,])/g, "$1").replace(/\s*\?/g, "\u00a0?").trim();   // français : espace insécable avant « ? »
  return lg === "ar" ? s : majuscule(s);
}

// toutes les questions possibles dont la réponse est assez riche (>= MIN annonces) et que le moteur du site COMPREND exactement comme voulu
export const MIN = 15;
export function questions(D, comprendre, minimum = MIN) {
  const out = [];
  D.g.forEach((g, gi) => {
    for (const type of Object.keys(TYPES_Q)) for (const tr of ["l", "v"]) {
      const pieces = type === "appartement" ? [null, 1, 2, 3] : [null];
      for (const p of pieces) {
        let n = null;
        for (let k = 0; k < GABARITS.length; k++) {
          const texte = phrase(GABARITS[k], type, tr, g, p);
          const q = comprendre(texte, D);
          const bon = q.t === tr && q.types.length === 1 && q.types[0] === type && q.c === p && q.zones.length === 1 && q.zones[0].k === "g" && q.zones[0].g === gi
            && q.pMax === null && q.pMin === null && q.sortes.filter(s => STRICTES[s]).length === 0 && !q.at.length && !q.sansAt.length;
          if (!bon) continue;
          if (n === null) n = filtrer(D, q);
          if (n.length < minimum) break;
          out.push({ texte, langue: GABARITS[k][0], gabarit: k, type, tr, g: g[0], gi, pieces: p, q, n: n.length });
        }
      }
    }
  });
  return out;
}

// ---------------------------------------------------------------- chiffres de la réponse
export const nb = v => Math.round(v).toLocaleString("fr-FR").replace(/ | /g, " ");
export function reponse(D, liste, q, ar = false) {
  const prix = liste.map(a => a[5]).filter(v => v !== null && v > 0).sort((x, y) => x - y);
  const unite = q.t === "v" ? " DT" : " DT / mois";
  const quart = k => prix.length >= 8 ? prix[Math.floor((prix.length - 1) * k)] : null;
  const lieux = {};
  liste.forEach(a => { const l = D.l[a[4]]; if (l) { const nom = (ar && l[3]) || l[2]; lieux[nom] = (lieux[nom] || 0) + 1; } });
  const top = Object.entries(lieux).sort((x, y) => y[1] - x[1]).slice(0, 3);
  return { n: liste.length, min: prix.length ? prix[0] : null, q1: quart(0.25), q3: quart(0.75), unite, top, photos: liste.filter(a => a[12]).length,
    pq: prixQuartiers(D, liste, ar) };
}
// 17/12/2026 (Ahmed : « fais pareil pour Mon agent : prix par quartier », après le Reel Immobilier « Tunis : le prix du m², quartier par
// quartier », 1 209 vues) : le prix HABITUEL (médiane) par quartier pour la question du jour ; quartiers d'au moins 3 annonces avec prix,
// les 5 qui en ont le plus, rangés du plus cher au moins cher. Présenté comme la RÉPONSE de l'agent (liste dans une bulle), jamais comme
// la carte ou les barres de l'Immobilier (§ 59.5 : personne ne doit faire le lien).
export const PQ_MIN = 3;
export function prixQuartiers(D, liste, ar = false) {
  const par = {};
  for (const a of liste) { const l = D.l[a[4]]; if (!l || !(a[5] > 0)) continue; const nom = (ar && l[3]) || l[2]; (par[nom] ||= []).push(a[5]); }
  const med = v => { const s = v.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const arrondi = v => v >= 100000 ? Math.round(v / 1000) * 1000 : v >= 2000 ? Math.round(v / 50) * 50 : Math.round(v / 10) * 10;
  return Object.entries(par).filter(([, v]) => v.length >= PQ_MIN).sort((x, y) => y[1].length - x[1].length).slice(0, 5)
    .map(([nom, v]) => ({ nom, prix: arrondi(med(v)), n: v.length })).sort((x, y) => y.prix - x.prix);
}

// ---------------------------------------------------------------- choix du jour (différent des précédents)
export const lireMemoire = () => existsSync(MEMOIRE) ? JSON.parse(readFileSync(MEMOIRE, "utf8")) : { posts: [] };
export function choisirStyle(n, histo) {
  const recents = histo.filter(x => "style" in x).map(x => x.style);
  for (let k = 0; k < 400; k++) {
    const m = n + k;
    if (recents.slice(0, 4).every(r => m % PALETTES.length !== r % PALETTES.length && m % MISES.length !== r % MISES.length && m % POLICES.length !== r % POLICES.length)
        && recents.slice(0, 10).every(r => m % ACCROCHES.length !== r % ACCROCHES.length)) return m;
  }
  return n;
}
export function choisirQuestion(n, qs, histo, evites = []) {
  // jamais un gouvernorat des 6 derniers posts, jamais le même couple type + transaction que les 2 derniers, jamais la même langue que la veille ;
  // 29/11/2026 (§ 59.7) : jamais le gouvernorat qu'un site de la même famille (l'Immobilier) a déjà publié aujourd'hui (`evites`)
  const gs = [...histo.slice(0, 6).map(x => x.g), ...evites], couples = histo.slice(0, 2).map(x => x.type + x.tr), lg = histo[0] && histo[0].langue;
  const ok = qs.filter(x => !gs.includes(x.g) && !couples.includes(x.type + x.tr) && x.langue !== lg);
  const riches = ok.filter(x => x.n >= 40);          // une réponse riche convainc plus qu'une poignée d'annonces
  const liste = riches.length ? riches : ok.length ? ok : qs;
  // mélange déterministe par le numéro du jour (un ordre différent chaque jour, reproductible)
  const h = s => { let v = 2166136261; for (const c of s) v = Math.imul(v ^ c.charCodeAt(0), 16777619) >>> 0; return v; };
  return liste.slice().sort((x, y) => h(n + x.texte) - h(n + y.texte))[0];
}

// ---------------------------------------------------------------- image (HTML -> Chrome -> JPEG)
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function html(choix, rep, style) {
  const pal = PALETTES[style % PALETTES.length], [pLat, pAr] = POLICES[style % POLICES.length], mise = MISES[style % MISES.length];
  const [fond, fond2, accent, texte, bulleV, bulleA, texteA] = pal;
  const ar = choix.langue === "ar", dir = ar ? "rtl" : "ltr";
  const L = (fr, a) => ar ? a : fr;
  const prixMin = rep.min !== null ? L("à partir de ", "ابتداءً من ") + nb(rep.min) + L(rep.unite, rep.unite.replace("DT", "د").replace("mois", "الشهر")) : "";
  const moitie = rep.q1 !== null ? L(`la moitié entre ${nb(rep.q1)} et ${nb(rep.q3)}`, `النصف بين ${nb(rep.q1)} و ${nb(rep.q3)}`) : "";
  const lieux = rep.top.length ? L("surtout à ", "خاصة في ") + rep.top.map(x => x[0]).join(L(", ", "، ")) : "";
  const trouve = L(`J'ai trouvé <b>${nb(rep.n)} annonces</b>.`, `لقيت <b>${nb(rep.n)} إعلان</b>.`);
  const cta = L("Posez votre question", "اطرح سؤالك"), gratuit = L("gratuit · sans inscription", "مجاني · بلا تسجيل");
  const site = "monagent.clicvia.com";
  const fonts = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(pLat).replace(/%20/g, "+")}:wght@500;700;800&family=${encodeURIComponent(pAr).replace(/%20/g, "+")}:wght@500;700&display=swap`;
  const base = `<!doctype html><html lang="${ar ? "ar" : "fr"}" dir="${dir}"><head><meta charset="utf-8"><link rel="stylesheet" href="${fonts}">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:${fond};color:${texte};font-family:"${pLat}","${pAr}",system-ui,sans-serif;font-weight:500;position:relative}
[dir=rtl] body,body[dir=rtl]{font-family:"${pAr}","${pLat}",system-ui,sans-serif}
b{font-weight:800}
.marque{position:absolute;left:64px;right:64px;bottom:56px;display:flex;align-items:center;justify-content:space-between;font-size:30px}
.marque .site{font-weight:800;color:${accent};letter-spacing:-.01em}
.marque .g{opacity:.75;font-size:26px}
.cta{display:inline-block;background:${accent};color:${fond};font-weight:800;font-size:38px;padding:22px 44px;border-radius:999px}
.q{font-size:44px;line-height:1.25;font-weight:700}
.r{font-size:40px;line-height:1.3}
.r b{font-size:1.15em}
.petit{font-size:30px;opacity:.85;line-height:1.35}
.pastille{display:inline-block;background:${fond2};color:${texte};border:3px solid ${accent};border-radius:999px;padding:10px 24px;font-size:28px;font-weight:700}
</style></head><body dir="${dir}">`;
  const marque = `<div class="marque"><span class="site">${site}</span><span class="g">${esc(gratuit)}</span></div>`;
  let corps = "";
  if (mise === "chat") corps = `<style>
.fil{position:absolute;top:120px;left:64px;right:64px;display:flex;flex-direction:column;gap:36px}
.b{max-width:82%;padding:34px 40px;border-radius:40px;font-size:42px;line-height:1.3}
.v{align-self:flex-start;background:${bulleV};color:${texte};border-bottom-left-radius:10px}
[dir=rtl] .v{align-self:flex-end;border-radius:40px;border-bottom-right-radius:10px}
.a{align-self:flex-end;background:${bulleA};color:${texteA};border-bottom-right-radius:10px}
[dir=rtl] .a{align-self:flex-start;border-radius:40px;border-bottom-left-radius:10px}
.a .petit{opacity:.9;margin-top:14px}
.heure{font-size:26px;opacity:.75;text-align:center;display:flex;justify-content:center;align-items:center;gap:14px}
.point{width:14px;height:14px;border-radius:50%;background:#22C55E;display:inline-block}
.ag{display:flex;align-items:flex-end;gap:16px;align-self:flex-start;max-width:86%}
[dir=rtl] .ag{align-self:flex-end}
.avatar{width:56px;height:56px;border-radius:50%;background:${accent};color:${fond};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:28px;flex:none;font-family:"${pLat}",sans-serif}
.ag .a{align-self:auto}
.ctaz{position:absolute;left:64px;right:64px;bottom:150px;text-align:center}
</style><div class="fil"><div class="heure"><span class="point"></span>${L("Mon agent · en ligne", "وكيلي · متّصل الآن")}</div>
<div class="b v">${esc(choix.texte)}</div>
<div class="ag"><div class="avatar">M</div><div class="b a">${trouve}<div class="petit">${esc(prixMin)}${moitie ? " · " + esc(moitie) : ""}</div>${lieux ? `<div class="petit">${esc(lieux)}</div>` : ""}</div></div>
<div class="b v">${L("Je peux voir les photos ?", "نجم نشوف الصور؟")}</div>
<div class="ag"><div class="avatar">M</div><div class="b a">${L("Oui, écrivez-moi la même phrase sur", "إي، اكتبلي نفس الجملة على")} <b>${site}</b></div></div></div>
<div class="ctaz"><span class="cta">${esc(cta)}</span></div>${marque}`;
  else if (mise === "recherche") corps = `<style>
.col{position:absolute;top:110px;left:64px;right:64px;display:flex;flex-direction:column;gap:36px}
.titre{font-size:40px;font-weight:700;opacity:.8}
.barre{background:${fond2};border:4px solid ${accent};border-radius:28px;padding:34px 40px;font-size:42px;line-height:1.3;display:flex;gap:24px;align-items:center}
.barre .loupe{width:44px;height:44px;border:6px solid ${accent};border-radius:50%;flex:none;position:relative}
.barre .loupe:after{content:"";position:absolute;width:6px;height:22px;background:${accent};right:-12px;bottom:-16px;transform:rotate(-45deg)}
.curseur{display:inline-block;width:3px;height:44px;background:${accent};margin:0 6px;vertical-align:middle}
.langues{display:flex;gap:14px;flex-wrap:wrap}
.carte{background:${bulleA};color:${texteA};border-radius:36px;padding:48px 48px}
.carte .n{font-size:110px;font-weight:800;line-height:1;letter-spacing:-.03em}
.carte .l{font-size:40px;margin-top:8px;font-weight:700}
.carte .petit{margin-top:26px;font-size:32px;opacity:.92}
.ctaz{position:absolute;left:64px;right:64px;bottom:150px;text-align:center}
</style><div class="col"><div class="titre">${L("Tapez votre recherche comme vous la diriez", "اكتب تلقّيك كيما تقولو")}</div>
<div class="barre"><span class="loupe"></span><span>${esc(choix.texte)}<span class="curseur"></span></span></div>
<div class="langues"><span class="pastille">français</span><span class="pastille">عربي</span><span class="pastille">tounsi</span></div>
<div class="carte"><div class="n">${nb(rep.n)}</div><div class="l">${L("annonces trouvées", "إعلان لقيناه")}</div>
<div class="petit">${esc(prixMin)}</div>${moitie ? `<div class="petit">${esc(moitie)}</div>` : ""}${lieux ? `<div class="petit">${esc(lieux)}</div>` : ""}</div></div>
<div class="ctaz"><span class="cta">${esc(cta)}</span></div>${marque}`;
  else if (mise === "sms") corps = `<style>
.tel{position:absolute;top:80px;left:150px;right:150px;bottom:170px;background:${fond2};border:14px solid ${accent};border-radius:70px;padding:60px 40px 40px;overflow:hidden;display:flex;flex-direction:column}
.tel .nom{text-align:center;font-size:28px;font-weight:700;opacity:.7;margin-bottom:28px}
.b{max-width:88%;padding:24px 30px;border-radius:32px;font-size:32px;line-height:1.3;margin-bottom:22px}
.v{background:${bulleV};color:${texte};margin-left:auto;border-bottom-right-radius:8px}
[dir=rtl] .v{margin-left:0;margin-right:auto;border-radius:34px;border-bottom-left-radius:8px}
.a{background:${bulleA};color:${texteA};border-bottom-left-radius:8px}
[dir=rtl] .a{border-radius:34px;border-bottom-right-radius:8px}
.a .petit{opacity:.9;margin-top:10px;font-size:26px}
.saisie{margin-top:auto;background:${fond};color:${texte};border-radius:999px;padding:20px 32px;font-size:28px;opacity:.9}
.point{width:12px;height:12px;border-radius:50%;background:#22C55E;display:inline-block;margin:0 10px}
</style><div class="tel"><div class="nom"><span class="point"></span>${L("Mon agent · en ligne", "وكيلي · متّصل الآن")}</div>
<div class="b v">${esc(choix.texte)}</div>
<div class="b a">${trouve}<div class="petit">${esc(prixMin)}</div>${moitie ? `<div class="petit">${esc(moitie)}</div>` : ""}${lieux ? `<div class="petit">${esc(lieux)}</div>` : ""}</div>
<div class="b v">${L("Et pour voir les photos ?", "والصور؟")}</div>
<div class="b a">${L("Tout est sur", "الكل على")} <b>${site}</b> — ${esc(gratuit)}</div>
<div class="saisie">${L("Écrivez votre phrase…", "اكتب جملتك…")}</div></div>${marque}`;
  else if (mise === "fiche") corps = `<style>
.haut{position:absolute;top:100px;left:64px;right:64px}
.haut .q{background:${bulleV};padding:34px 40px;border-radius:30px}
.chiffre{position:absolute;top:400px;left:64px;right:64px;text-align:center}
.chiffre .n{font-size:220px;font-weight:800;line-height:1;color:${accent};letter-spacing:-.04em}
.chiffre .l{font-size:48px;font-weight:700;margin-top:10px}
.lignes{position:absolute;top:760px;left:64px;right:64px;display:flex;flex-direction:column;gap:20px;align-items:center}
.ctaz{position:absolute;left:64px;right:64px;bottom:150px;text-align:center}
</style><div class="haut"><div class="q">« ${esc(choix.texte)} »</div></div>
<div class="chiffre"><div class="n">${nb(rep.n)}</div><div class="l">${L("annonces, pour cette seule phrase", "إعلان، على هذه الجملة فقط")}</div></div>
<div class="lignes">${prixMin ? `<span class="pastille">${esc(prixMin)}</span>` : ""}${moitie ? `<span class="pastille">${esc(moitie)}</span>` : ""}${lieux ? `<span class="pastille">${esc(lieux)}</span>` : ""}</div>
<div class="ctaz"><span class="cta">${esc(cta)}</span></div>${marque}`;
  else corps = `<style>
.q1{position:absolute;top:0;left:0;right:0;height:560px;background:${bulleA};color:${texteA};padding:120px 72px 0}
.q1 .e{font-size:30px;opacity:.8;margin-bottom:26px;font-weight:700}
.q1 .q{font-size:52px;line-height:1.2}
.dent{position:absolute;top:530px;left:0;right:0;height:60px;background:radial-gradient(circle at 30px 0, ${bulleA} 30px, transparent 31px) 0 0/60px 60px}
.r2{position:absolute;top:640px;left:72px;right:72px}
.r2 .e{font-size:30px;opacity:.75;margin-bottom:22px;font-weight:700}
.r2 .r{font-size:46px}
.r2 .petit{margin-top:22px;font-size:32px}
.ctaz{position:absolute;left:64px;right:64px;bottom:150px;text-align:center}
</style><div class="q1"><div class="e">${L("LA QUESTION", "السؤال")}</div><div class="q">${esc(choix.texte)}</div></div><div class="dent"></div>
<div class="r2"><div class="e">${L("LA RÉPONSE DE MON AGENT", "جواب وكيلي")}</div><div class="r">${trouve}</div>
<div class="petit">${esc(prixMin)}${moitie ? "<br>" + esc(moitie) : ""}${lieux ? "<br>" + esc(lieux) : ""}</div></div>
<div class="ctaz"><span class="cta">${esc(cta)}</span></div>${marque}`;
  return base + corps + "</body></html>";
}

export function navigateur() {
  const cands = [process.env.NAVIGATEUR, "/opt/pw-browsers/chromium", "google-chrome", "chromium", "chromium-browser", "chrome"];
  for (const c of cands) {
    if (!c) continue;
    if (c.startsWith("/")) { if (existsSync(c)) return c; continue; }
    const r = spawnSync("which", [c]); if (r.status === 0) return r.stdout.toString().trim();
  }
  return null;
}
export function photographier(fichierHtml, sortiePng) {
  const nav = navigateur();
  if (!nav) throw new Error("Chrome introuvable (variable NAVIGATEUR)");
  // la fenêtre sans écran ne dessine pas ses ~85 derniers pixels (09/11/2026 : ligne du bas invisible) : capture plus haute, recadrée en JPEG
  spawnSync(nav, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-sandbox", "--force-device-scale-factor=1", `--window-size=${W},${H + 160}`,
    "--virtual-time-budget=8000", `--screenshot=${sortiePng}`, pathToFileURL(fichierHtml).href], { timeout: 120000 });
  if (!existsSync(sortiePng) || statSync(sortiePng).size < 10000) throw new Error("image non fabriquée");
  return sortiePng;
}
export function enJpeg(png, jpg) {
  const ff = spawnSync(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-vf", `crop=${W}:${H}:0:0`, "-q:v", "3", jpg]);
  if (ff.status !== 0 || !existsSync(jpg)) {
    const py = spawnSync("python3", ["-c", `from PIL import Image; Image.open(${JSON.stringify(png)}).convert("RGB").crop((0, 0, ${W}, ${H})).save(${JSON.stringify(jpg)}, quality=90)`]);
    if (py.status !== 0 || !existsSync(jpg)) throw new Error("conversion JPEG impossible (ffmpeg ou Pillow)");
  }
  return jpg;
}

// ---------------------------------------------------------------- Reel (18/11/2026, Ahmed : « zéro vue sur Instagram, alors que l'Immobilier a des vues »)
// Cause : une PHOTO n'est montrée par Instagram qu'aux abonnés (le compte neuf n'en a pas) ; un REEL est proposé à des inconnus (onglet
// Reels, Explorer) : c'est ce que fait l'Immobilier. L'image du jour devient donc un Reel vertical 1080 × 1920 de quelques secondes :
// image sur le fond de sa palette, zoom lent, fondu, musique du DOMAINE PUBLIC (Vivaldi, concerto pour mandoline RV 425, Milan Baroque
// Soloists, Wikimedia Commons, tools/monagent/musique-licence.json) — jamais le Bach des Reels de l'Immobilier (personne ne fait le lien).
// L'extrait change chaque jour (règle § 49). Si la vidéo ne se fait pas ou est refusée : la photo est publiée comme avant (jamais rien perdu).
export const VW = 1080, VH = 1920, VDUREE = 9, VHAUT = 170;
export const MUSIQUE = join(RACINE, "tools", "monagent", "musique.m4a");
// PUB.3 (01/12/2026) : la musique vient de la banque commune tools/musiques/ (choix de musiques.mjs, la plus vue gardée) ; MUSIQUE = secours
export function commandeVideo(jpg, mp4, style, n, ff = process.env.FFMPEG || "ffmpeg", musique = null) {
  const fond = "0x" + PALETTES[style % PALETTES.length][0].slice(1);
  const debut = (n * 7) % 48, avant = n % 2 === 0;           // extrait de musique et sens du zoom différents chaque jour
  const z = avant ? `(1+0.05*t/${VDUREE})` : `(1.05-0.05*t/${VDUREE})`;
  const filtres = [
    `[0:v]fps=30,scale=w='trunc(${W}*${z}/2)*2':h=-2:eval=frame,crop=${W}:${H},setsar=1,scale=in_range=pc:out_range=tv,format=yuv420p[img]`,
    `color=c=${fond}:s=${VW}x${VH}:d=${VDUREE}:r=30[fond]`,
    `[fond][img]overlay=0:${VHAUT}:shortest=1,fade=t=in:st=0:d=0.5:color=${fond},format=yuv420p[v]`,
    `[1:a]afade=t=in:d=0.6,afade=t=out:st=${VDUREE - 1.3}:d=1.3,volume=0.8[a]`];
  return [ff, "-y", "-loglevel", "error", "-loop", "1", "-t", String(VDUREE), "-i", jpg, ...(musique ? ["-stream_loop", "-1", "-i", musique] : ["-ss", String(debut), "-t", String(VDUREE), "-i", MUSIQUE]),
    "-filter_complex", filtres.join(";"), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-color_range", "tv",
    "-r", "30", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-t", String(VDUREE), mp4];
}
export function enVideo(jpg, mp4, style, n) {
  const [ff, ...args] = commandeVideo(jpg, mp4, style, n);
  const r = spawnSync(ff, args, { timeout: 180000 });
  if (r.status !== 0 || !existsSync(mp4) || statSync(mp4).size < 50000) throw new Error("vidéo non fabriquée — " + String(r.stderr || r.error || "").slice(-300));
  return mp4;
}

// ---------------------------------------------------------------- Reel en SCÈNES (29/11/2026, Ahmed : « fais A et B, mais les Reels de Mon agent
// ne doivent pas ressembler à ceux de l'Immobilier Tunisie »). Constat : 1 à 26 vues (l'Immobilier : 3 à 119) ; l'ancien Reel = une image
// d'application (petit texte, barre de recherche, bulles) qui zoome : rien de lisible en 1 seconde sur un téléphone.
// A. 1re image : un GRAND titre de 3 à 6 mots avec le LIEU de la question, posé comme une question À l'agent (« Sousse : un S+1 à louer ? »),
//    puis la réponse de l'agent, UN grand chiffre par image (vrais chiffres du filtre strict du site, jamais inventés), « Posez votre question » à la FIN.
// B. Derrière le titre : une vraie photo du lieu (liste vérifiée tools/reels/photos.json : Wikimedia Commons, licence libre, crédit dans l'image
//    et la légende) OU une carte OpenStreetMap (© contributeurs OpenStreetMap, dit dans l'image et la légende).
// JAMAIS comme l'Immobilier (photo plein écran + titre centré, terre cuite / sable / or, Fraunces / Poppins) : ici la photo est en DUOTONE aux
// couleurs de Mon agent, DANS un cadre arrondi (carte de l'agent), le titre dans la BULLE de l'agent, avatar « M » ; 3 ouvertures propres à Mon agent
// (OUVERTURES), qui tournent ; ordre des scènes du milieu qui tourne ; jamais la photo que l'Immobilier a publiée pour ce gouvernorat les
// 7 derniers jours (donnees/reels.json : le robot reels garde format + style, la photo = photos[g][style % nombre]).
export const RW = 1080, RH = 1920;
export const OUVERTURES = ["bulle-photo", "ecran-partage", "carte-epingle"];
export const PHOTOS_LIEUX = join(RACINE, "tools", "reels", "photos.json");
const UA_ROBOT = "MonAgentRobot/1.0 (+https://monagent.clicvia.com/)";
// chef-lieu de chaque gouvernorat (centre de la carte)
export const CENTRES = { tunis: [36.8065, 10.1815], ariana: [36.8625, 10.1956], "ben-arous": [36.7531, 10.2189], manouba: [36.8081, 10.0972],
  nabeul: [36.4561, 10.7376], zaghouan: [36.4029, 10.1429], bizerte: [37.2744, 9.8739], beja: [36.7256, 9.1817], jendouba: [36.5011, 8.7802],
  "le-kef": [36.1742, 8.7049], siliana: [36.0849, 9.3708], sousse: [35.8256, 10.6084], monastir: [35.7643, 10.8113], mahdia: [35.5047, 11.0622],
  sfax: [34.7406, 10.7603], kairouan: [35.6781, 10.0963], kasserine: [35.1676, 8.8365], "sidi-bouzid": [35.0382, 9.4849], gabes: [33.8815, 10.0982],
  medenine: [33.3549, 10.5055], tataouine: [32.9297, 10.4518], gafsa: [34.425, 8.7842], tozeur: [33.9197, 8.1335], kebili: [33.7044, 8.969] };

const TITRE_TYPE = {
  fr: { appartement: p => p ? "un S+" + p : "un appartement", maison: () => "une maison", terrain: () => "un terrain", commerce: () => "un local" },
  ar: { appartement: p => p ? "شقة S+" + p : "شقة", maison: () => "دار", terrain: () => "أرض", commerce: () => "محل" },
  tn: { appartement: p => p ? "chka S+" + p : "chka", maison: () => "dar", terrain: () => "ardh", commerce: () => "7anout" },
};
// le grand titre de la 1re image : le LIEU d'abord, puis le bien (même type, transaction, pièces et gouvernorat que la question : même chiffre)
export function titreLieu(choix, D) {
  const g = D.g[choix.gi], lg = choix.langue, typ = TITRE_TYPE[lg][choix.type](choix.pieces), tr = TR[choix.tr][lg];
  if (lg === "ar") return `${g[2] || g[1]}: ${typ} ${tr}؟`;
  return `${g[1]} : ${typ} ${tr} ?`;
}
export const lieuDe = (choix, D) => choix.langue === "ar" ? (D.g[choix.gi][2] || D.g[choix.gi][1]) : D.g[choix.gi][1];

// ---- photo du lieu : jamais celle qu'un site de la même famille (l'Immobilier) a publiée cette semaine, jamais la dernière de Mon agent pour ce lieu.
// 29/11/2026 (§ 59.7) : lue dans la MÉMOIRE COMMUNE des publications (donnees/reseaux/, adresse de la photo), plus dans donnees/reels.json.
const jours = (a, b) => Math.round((Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) / 864e5);
export function lirePhotos() { try { return JSON.parse(readFileSync(PHOTOS_LIEUX, "utf8")); } catch (e) { return {}; } }
export const lireMemoireCommune = () => PORTE.lireMemoire(MEMOIRE_RESEAUX);
const FAMILLE = (PORTE.familleDe("monagent") || [, { sites: [], jours_meme_photo: 7 }])[1];
export const freres = memoire => memoire.filter(e => e && e.site !== "monagent" && FAMILLE.sites.includes(e.site));
export function photosFamilleSemaine(g, date, memoire) {
  return new Set(freres(memoire).filter(e => e.photo && e.date && Math.abs(jours(date, e.date)) <= FAMILLE.jours_meme_photo).map(e => e.photo));
}
// 29/11/2026 (Ahmed : la photo d'un lac « n'est pas Ariana ») : seulement les photos où un Tunisien RECONNAÎT le lieu (centre-ville, monument
// connu, médina, port, plage, rue) : sélection propre à Mon agent, tools/monagent/photos-lieux.json (« reconnaissable »), jamais un paysage anonyme ;
// aucune = la carte OpenStreetMap. Le robot de l'Immobilier n'est pas touché.
export const SELECTION = join(RACINE, "tools", "monagent", "photos-lieux.json");
export function lireSelection() { try { return JSON.parse(readFileSync(SELECTION, "utf8")); } catch (e) { return {}; } }
export const reconnaissable = (g, p, sel = lireSelection()) => (sel[g] || []).some(x => x.titre === p.titre && x.reconnaissable === true);
export function choisirPhoto(g, n, date, histo, memoire = lireMemoireCommune(), photos = lirePhotos(), sel = lireSelection()) {
  const ph = photos[g] || [];
  if (!ph.length) return null;
  const prises = photosFamilleSemaine(g, date, memoire), interdites = new Set(ph.map((p, i) => i).filter(i => prises.has(ph[i].url)));
  const derniere = (histo.find(x => x.g === g && x.photo) || {}).photo;
  const bonnes = ph.map((p, i) => i).filter(i => reconnaissable(g, ph[i], sel) && !interdites.has(i));
  let ok = bonnes.filter(i => ph[i].url !== derniere);
  if (!ok.length) ok = bonnes;
  if (!ok.length) return null;                                   // toutes prises par l'Immobilier cette semaine : la carte
  const i = ok[n % ok.length];
  return { ...ph[i], index: i };
}
// ouverture du jour : tourne, jamais celle de la veille ; « carte-epingle » = carte ; les deux autres = photo (sinon carte)
// 29/11/2026 (§ 59.7) : plus souvent l'ouverture la plus VUE (vues de la semaine, donnees/reseaux/vues.json), jamais une seule (poids 0,5 à 2)
export function choisirOuverture(n, histo, vues = PORTE.lireVues(MEMOIRE_RESEAUX)) {
  const veille = histo[0] && histo[0].ouverture;
  return PORTE.choisir(OUVERTURES, PORTE.poids(vues, "monagent", "format", OUVERTURES), n, veille ? [veille] : []);
}

function curl(url, sortie) {
  const r = spawnSync("curl", ["-sfL", "--max-time", "90", "-A", UA_ROBOT, "-o", sortie, url], { timeout: 120000 });
  return r.status === 0 && existsSync(sortie) && statSync(sortie).size > 200;
}
const estImage = f => { try { const b = readFileSync(f); return (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50); } catch (e) { return false; } };
export function telechargerPhoto(photo, dossier) {
  const f = join(dossier, "lieu-photo.jpg"), titre = (photo.page || "").split("File:")[1] || photo.titre || "";
  // Wikimedia refuse souvent les gros originaux aux robots (429) : la page Special:FilePath avec une largeur donne une vignette
  const essais = [titre && `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(titre.replace(/ /g, "_"))}?width=1280`, photo.url].filter(Boolean);
  for (const u of essais) if (curl(u, f) && estImage(f) && statSync(f).size > 20000) return f;
  throw new Error("photo du lieu introuvable : " + (photo.page || photo.url));
}
// carte OpenStreetMap autour du chef-lieu (tuiles gardées dans le dossier, une pause polie entre deux tuiles)
export function preparerCarte(g, dossier, largeur = 968, hauteur = 1240, z = 12) {
  const [lat, lon] = CENTRES[g] || CENTRES.tunis;
  const n2 = 256 * 2 ** z, cx = (lon + 180) / 360 * n2, cy = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n2;
  const gx = cx - largeur / 2, gy = cy - hauteur / 2, tuiles = [];
  const rep = join(dossier, "tuiles"); mkdirSync(rep, { recursive: true });
  for (let tx = Math.floor(gx / 256); tx <= Math.floor((gx + largeur) / 256); tx++)
    for (let ty = Math.floor(gy / 256); ty <= Math.floor((gy + hauteur) / 256); ty++) {
      const nom = `tuiles/${z}-${tx}-${ty}.png`, f = join(dossier, nom);
      if (!existsSync(f)) {
        if (!curl(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`, f) || !estImage(f)) throw new Error("tuile OpenStreetMap non lue");
        spawnSync("sleep", ["0.3"]);
      }
      tuiles.push({ src: nom, x: Math.round(tx * 256 - gx), y: Math.round(ty * 256 - gy) });
    }
  return { tuiles, largeur, hauteur };
}
// le fond du jour : { type: "photo", fichier, credit } ou { type: "carte", tuiles } ; jamais bloquant (rien = fond uni de la palette)
export function preparerFond(choix, n, date, histo, dossier, ouverture) {
  if (ouverture !== "carte-epingle") {
    const p = choisirPhoto(choix.g, n, date, histo);
    if (p) try {
      const fichier = telechargerPhoto(p, dossier);
      return { type: "photo", fichier: fichier.split(/[\\/]/).pop(), url: p.url, index: p.index, credit: { auteur: p.auteur, licence: p.licence, page: p.page } };
    } catch (e) { console.log("photo du lieu non lue (" + e.message + ") : la carte à la place"); }
  }
  const taille = ouverture === "ecran-partage" ? [RW, 1060] : ouverture === "carte-epingle" ? [968, 1240] : [968, 1180];
  try { return { type: "carte", ...preparerCarte(choix.g, dossier, ...taille) }; }
  catch (e) { console.log("carte non lue (" + e.message + ") : fond uni"); return { type: "uni" }; }
}
export const texteCredit = f => f.type === "photo" ? `Photo : ${f.credit.auteur}, ${f.credit.licence}, Wikimedia Commons`
  : f.type === "carte" ? "Carte : © contributeurs OpenStreetMap" : "";

const lum = h => { const v = parseInt(h.slice(1), 16); return 0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255); };
// duotone aux couleurs de Mon agent : ombres = la couleur sombre de la palette, lumières = la claire (jamais la photo brute)
function duo(pal) { const [fond, , accent] = pal; return lum(fond) < lum(accent) ? [fond, accent] : [accent, fond]; }

// ---- les scènes du Reel (HTML 1080 × 1920) : [ [durée, html], … ] ; 1re = ouverture, dernière = « Posez votre question »
export function scenes(choix, rep, style, n, D, fond, ouverture) {
  const pal = PALETTES[style % PALETTES.length], [pLat, pAr] = POLICES[style % POLICES.length];
  const [fondC, fond2, accent, texte, bulleV, bulleA, texteA] = pal, [sombre, clair] = duo(pal);
  const ar = choix.langue === "ar", tn = choix.langue === "tn", dir = ar ? "rtl" : "ltr";
  const L = (fr, a, t = fr) => ar ? a : tn ? t : fr;   // tunisien : textes de l'image en français (naturel, sans chiffres « arabizi »)
  const lieu = esc(lieuDe(choix, D)), titre = esc(titreLieu(choix, D)), credit = texteCredit(fond) ? `<span class="cr">${esc(texteCredit(fond))}</span>` : "";
  const fonts = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(pLat).replace(/%20/g, "+")}:wght@500;700;800&family=${encodeURIComponent(pAr).replace(/%20/g, "+")}:wght@500;700;800&display=swap`;
  const tete = `<!doctype html><html lang="${ar ? "ar" : "fr"}" dir="${dir}"><head><meta charset="utf-8"><link rel="stylesheet" href="${fonts}"><style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${RW}px;height:${RH}px;overflow:hidden}
body{background:${fondC};color:${texte};font-family:"${ar ? pAr : pLat}","${ar ? pLat : pAr}",system-ui,sans-serif;font-weight:500;position:relative}
.avatar{width:96px;height:96px;border-radius:50%;background:${accent};color:${fondC};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:50px;flex:none;font-family:"${pLat}",sans-serif;box-shadow:0 0 0 8px ${fondC}}
.qui{display:flex;align-items:center;gap:22px;font-size:38px;font-weight:700}
.qui .en{width:16px;height:16px;border-radius:50%;background:#22C55E;display:inline-block}
.cadre{position:absolute;overflow:hidden;border-radius:64px;background:${clair}}
.cadre img.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.12) brightness(1.04);mix-blend-mode:multiply}
.cadre .tu{position:absolute;filter:grayscale(1) contrast(1.05);mix-blend-mode:multiply}
.cadre:after{content:"";position:absolute;inset:0;background:${sombre};mix-blend-mode:lighten}
.bulle{position:absolute;background:${bulleA};color:${texteA};border-radius:56px;padding:46px 54px 52px}
.bulle .lab{font-size:36px;font-weight:700;opacity:.9;margin-bottom:14px}
.grand{font-size:104px;line-height:1.04;font-weight:800;letter-spacing:-.02em}
[dir=rtl] .grand{letter-spacing:0;line-height:1.25}
.credit{position:absolute;font-size:24px;opacity:.85;color:${texte};left:70px;right:70px}
.cr{background:${fondC};color:${texte};padding:6px 18px;border-radius:999px;opacity:1}
.chiffre{font-size:300px;line-height:.95;font-weight:800;letter-spacing:-.05em;color:${accent}}
.mot{font-size:84px;font-weight:800;line-height:1.1}
.sous{font-size:44px;opacity:.88;line-height:1.3;margin-top:28px}
.pastille{display:inline-block;border:4px solid ${accent};border-radius:999px;padding:12px 30px;font-size:36px;font-weight:700}
.milieu{position:absolute;left:90px;right:90px;top:520px}
.haut{position:absolute;left:90px;right:90px;top:150px}
</style></head><body dir="${dir}">`;
  const qui = `<div class="qui"><span class="avatar">M</span><span>Mon agent</span><span class="en"></span></div>`;
  // étiquette au-dessus du titre (29/11/2026, Ahmed : « Sou2el l Mon agent » sonnait faux) : phrase naturelle, 4 mots au plus, sans chiffres « arabizi »
  const lab = L("Question à Mon agent", "سؤال لوكيلي");
  const imgs = fond.type === "photo" ? `<img class="ph" src="${esc(fond.fichier)}" alt="">`
    : fond.type === "carte" ? fond.tuiles.map(t => `<img class="tu" src="${t.src}" style="left:${t.x}px;top:${t.y}px;width:256px;height:256px" alt="">`).join("") : "";
  let ouv;
  if (ouverture === "ecran-partage") ouv = `<style>.cadre{left:0;right:0;top:0;height:1060px;border-radius:0 0 120px 120px}
.bulle{left:70px;right:70px;top:960px}.haut2{position:absolute;left:70px;top:70px;z-index:2;background:${fondC};border-radius:999px;padding:14px 30px 14px 14px}
[dir=rtl] .haut2{left:auto;right:70px;padding:14px 14px 14px 30px}.credit{top:1010px;color:${clair};opacity:.95;z-index:3}</style>
<div class="cadre">${imgs}</div><div class="haut2">${qui}</div><div class="bulle"><div class="lab">${esc(lab)}</div><div class="grand">${titre}</div></div><div class="credit" style="top:auto;bottom:70px;color:${texte}">${credit}</div>`;
  else if (ouverture === "carte-epingle") ouv = `<style>.cadre{left:56px;right:56px;top:300px;height:1240px}
.epingle{position:absolute;left:${RW / 2 - 36}px;top:${300 + 620 - 90}px;width:72px;height:72px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${accent};z-index:2}
.bulle{left:70px;right:70px;top:${300 + 620 + 40}px;z-index:3}.bulle:before{content:"";position:absolute;top:-34px;left:${RW / 2 - 70 - 30}px;border:30px solid transparent;border-bottom-color:${bulleA};border-top:0}
.haut{top:110px}.credit{bottom:90px}</style>
<div class="haut">${qui}</div><div class="cadre">${imgs}</div><div class="epingle"></div><div class="bulle"><div class="lab">${esc(lab)}</div><div class="grand">${titre}</div></div><div class="credit">${credit}</div>`;
  else ouv = `<style>.cadre{left:56px;right:56px;top:96px;height:1180px}
.bulle{left:110px;right:56px;top:1080px}[dir=rtl] .bulle{left:56px;right:110px}
.av2{position:absolute;left:40px;top:1290px;z-index:3}[dir=rtl] .av2{left:auto;right:40px}
.bulle{border-bottom-left-radius:14px}[dir=rtl] .bulle{border-bottom-left-radius:56px;border-bottom-right-radius:14px}
.credit{top:1220px;color:${clair};z-index:2;opacity:.95}.pied{position:absolute;bottom:110px;left:90px;right:90px;font-size:38px;font-weight:700;opacity:.8}</style>
<div class="cadre">${imgs}</div><div class="credit" style="top:110px;left:100px;right:100px">${credit}</div><div class="bulle"><div class="lab">${esc(lab)}</div><div class="grand">${titre}</div></div><div class="av2"><span class="avatar">M</span></div>
<div class="pied">Mon agent · ${esc(L("répond", "يجاوب"))}</div>`;

  const unite = choix.tr === "v" ? L("DT", "د") : L("DT / mois", "د / الشهر");
  const milieu = [];
  milieu.push(["compte", 2.4, `<div class="haut">${qui}</div><div class="milieu"><div class="mot">${esc(L("J'ai trouvé", "لقيت"))}</div>
<div class="chiffre">${nb(rep.n)}</div><div class="mot">${esc(L("annonces", "إعلان"))}</div><div class="sous"><span class="pastille">${lieu}</span></div></div>`]);
  if (rep.min !== null) milieu.push(["prix", 2.4, `<div class="haut">${qui}</div><div class="milieu"><div class="mot">${esc(L("À partir de", "ابتداءً من"))}</div>
<div class="chiffre" style="font-size:${nb(rep.min).length > 7 ? 200 : 250}px">${nb(rep.min)}</div><div class="mot">${esc(unite)}</div>
${rep.q1 !== null ? `<div class="sous">${esc(L(`la moitié entre ${nb(rep.q1)} et ${nb(rep.q3)}`, `النصف بين ${nb(rep.q1)} و ${nb(rep.q3)}`))}</div>` : ""}</div>`]);
  if (rep.top.length >= 2) milieu.push(["quartiers", 2.4, `<div class="haut">${qui}</div><div class="milieu"><div class="mot">${esc(L("Surtout à", "خاصة في"))}</div>
${rep.top.slice(0, 2).map(x => `<div class="mot" style="color:${accent};font-size:96px;margin-top:26px">${esc(x[0])}</div><div class="sous" style="margin-top:6px">${nb(x[1])} ${esc(L("annonces", "إعلان"))}</div>`).join("")}</div>`]);
  // ordre des scènes du milieu : il tourne d'un jour à l'autre (règle § 49)
  const ordres = [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 0, 1], [1, 2, 0], [2, 1, 0]];
  let ordre = ordres[n % ordres.length].filter(i => i < milieu.length);
  // 17/12/2026 : le prix par quartier (ce qui fait regarder, garder et partager) vient JUSTE APRÈS la question ; il remplace la scène
  // « Surtout à … » (mêmes quartiers, sans les prix)
  if ((rep.pq || []).length >= 3) {
    const iq = milieu.findIndex(x => x[0] === "quartiers");
    const lignes = rep.pq.map(x => `<div class="pq-l"><span class="pq-n">${esc(x.nom)}</span><span class="pq-p">${nb(x.prix)}</span></div>`).join("");
    milieu.push(["prix-quartiers", 4.6, `<style>.pq{position:absolute;left:70px;right:70px;top:330px;background:${bulleA};color:${texteA};border-radius:56px;padding:56px 56px 40px}
.pq{border-top-left-radius:14px}[dir=rtl] .pq{border-top-left-radius:56px;border-top-right-radius:14px}
.pq .t{font-size:58px;font-weight:800;line-height:1.15}.pq .u{font-size:34px;opacity:.85;margin:12px 0 30px}
.pq-l{display:flex;justify-content:space-between;align-items:baseline;gap:30px;padding:26px 0;border-top:3px dashed ${texteA}55}
.pq-n{font-size:52px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pq-p{font-size:64px;font-weight:800;direction:ltr;white-space:nowrap}
.pq-pied{position:absolute;left:90px;right:90px;top:1640px;font-size:34px;opacity:.85}</style>
<div class="haut">${qui}</div><div class="pq"><div class="t">${esc(L("Le prix habituel, quartier par quartier", "السوم العادي، حي بحي"))}</div>
<div class="u">${esc(unite)} · ${lieu}</div>${lignes}</div><div class="pq-pied">${esc(L("Prix médian des annonces de chaque quartier", "السوم الأوسط لإعلانات كل حي"))}</div>`]);
    const ipq = milieu.length - 1;
    ordre = [ipq, ...ordre.filter(i => i !== iq)];
  }
  const fin = `<div class="haut">${qui}</div><div class="milieu" style="top:600px"><div class="mot" style="font-size:110px">${esc(L("Posez votre question", "اطرح سؤالك"))}</div>
<div class="sous" style="margin-top:50px"><span class="pastille" style="background:${accent};color:${fondC};border-color:${accent};font-size:44px">monagent.clicvia.com</span></div>
<div class="sous">français · عربي · tounsi</div></div><div class="credit" style="bottom:80px">${credit}</div>`;
  const page = c => tete + c + "</body></html>";
  return [[2.8, page(ouv), "ouverture"], ...ordre.map(i => [milieu[i][1], page(milieu[i][2]), milieu[i][0]]), [2.8, page(fin), "fin"]];
}

// capture d'une scène 1080 × 1920 (même astuce que l'image : fenêtre plus haute puis recadrage)
export function photographierScene(fichierHtml, sortiePng) {
  const nav = navigateur();
  if (!nav) throw new Error("Chrome introuvable (variable NAVIGATEUR)");
  spawnSync(nav, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-sandbox", "--allow-file-access-from-files", "--force-device-scale-factor=1", `--window-size=${RW},${RH + 160}`,
    "--virtual-time-budget=10000", `--screenshot=${sortiePng}`, pathToFileURL(fichierHtml).href], { timeout: 120000 });
  if (!existsSync(sortiePng) || statSync(sortiePng).size < 10000) throw new Error("scène non fabriquée");
  return sortiePng;
}
export const TRANSITIONS = ["slideup", "smoothleft", "circleopen", "fade", "slideleft", "wiperight"];
export function commandeReel(pngs, durees, n, mp4, ff = process.env.FFMPEG || "ffmpeg", musique = null) {
  const T = 0.4, total = durees.reduce((a, b) => a + b, 0) - T * (durees.length - 1), debut = (n * 7) % 48;
  const args = [ff, "-y", "-loglevel", "error"];
  pngs.forEach((p, i) => args.push("-loop", "1", "-t", String(durees[i] + T), "-i", p));
  if (musique) args.push("-stream_loop", "-1", "-i", musique);          // extrait de 25 s de la banque (en boucle si besoin)
  else args.push("-ss", String(debut), "-t", String(Math.ceil(total)), "-i", MUSIQUE);
  const f = pngs.map((p, i) => `[${i}:v]crop=${RW}:${RH}:0:0,fps=30,setsar=1,format=yuv420p[s${i}]`);
  let prec = "s0", off = 0;
  for (let i = 1; i < pngs.length; i++) {
    off += durees[i - 1] - T;
    const out = i === pngs.length - 1 ? "v" : "x" + i;
    f.push(`[${prec}][s${i}]xfade=transition=${TRANSITIONS[(n + i) % TRANSITIONS.length]}:duration=${T}:offset=${off.toFixed(2)}[${out}]`);
    prec = out;
  }
  if (pngs.length === 1) f.push(`[s0]null[v]`);
  f.push(`[${pngs.length}:a]afade=t=in:d=0.6,afade=t=out:st=${(total - 1.3).toFixed(2)}:d=1.3,volume=0.8[a]`);
  args.push("-filter_complex", f.join(";"), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p",
    "-r", "30", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-t", total.toFixed(2), mp4);
  return args;
}
// fabrique le Reel : scènes -> PNG -> MP4 ; la 1re scène devient la couverture (JPEG 1080 × 1920)
export function fabriquerReel(choix, rep, style, n, D, date, histo, base, dossierTravail, musique = null) {
  const ouverture = choisirOuverture(n, histo);
  const fond = preparerFond(choix, n, date, histo, dossierTravail, ouverture);
  const S = scenes(choix, rep, style, n, D, fond, ouverture);
  for (const [, h] of S) { const m = interdit(h.replace(/Photo : [^<]*Wikimedia Commons/, "")); if (m) throw new Error("mot interdit dans le Reel : " + m); }
  const pngs = S.map(([, h], i) => { const f = join(dossierTravail, `scene${i}.html`); writeFileSync(f, h); return photographierScene(f, join(dossierTravail, `scene${i}.png`)); });
  const cov = base + "-couverture.jpg";
  const c = spawnSync(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-i", pngs[0], "-vf", `crop=${RW}:${RH}:0:0`, "-q:v", "3", cov]);
  if (c.status !== 0) throw new Error("couverture non fabriquée");
  const [ff, ...args] = commandeReel(pngs, S.map(x => x[0]), n, base + ".mp4", undefined, musique ? MUSIQUES.fichierDe(musique) : null);
  const r = spawnSync(ff, args, { timeout: 300000 });
  if (r.status !== 0 || !existsSync(base + ".mp4") || statSync(base + ".mp4").size < 50000) throw new Error("vidéo non fabriquée — " + String(r.stderr || r.error || "").slice(-300));
  // grandes informations par image (porte § 59.5 : une seule) : les grands chiffres ; la liste des quartiers compte pour une
  const images = S.map(([, h, nom]) => ({ infos: (h.match(/class="chiffre"/g) || []).length || (nom === "quartiers" || nom === "prix-quartiers" ? 1 : 0) }));
  return { ouverture, fond, scenes: S.map(x => x[2]), pngs, couverture: cov, images };
}

// ---------------------------------------------------------------- heure de publication (18/11/2026)
// GitHub lance les robots programmés de ce dépôt avec 7 à 9 HEURES de retard : la publication de « 13h20 » sortait entre 20h et minuit
// (heure de Tunis), quand presque personne ne regarde. Maintenant : 3 lancements tôt le matin, et le robot ATTEND l'heure prévue
// (12:20 UTC = 13h20 à Tunis). Trop tard (après 20:30 UTC = 21h30 à Tunis) : il ne publie pas, le journal le dit, pas de rouge ;
// attente de plus de 5 h 30 (limite d'un passage GitHub : 6 h) : un passage suivant s'en charge. Lancement à la main : pas d'attente.
// 29/11/2026 (§ 59.7) : le créneau (12:20 → 20:30 UTC) est celui de la porte commune (regles-publication.json), le même pour l'attente et la porte
export function attente(maintenant = new Date()) { return PORTE.attente("monagent-post", "jour", maintenant); }

// ---------------------------------------------------------------- textes « pas faits par une IA » (règle commune § 59.6, Ahmed, 29/11/2026)
// phrases toutes faites refusées, 2 émojis au plus, crédit de la photo quand il y a une photo
export const PHRASES_TOUTES_FAITES = [/d[ée]couvrez/i, /ne manquez pas/i, /plongez/i, /dans un monde o[ùu]/i, /incontournable/i, /n'attendez plus/i,
  /\bvéritable joyau\b/i, /اكتشف/, /لا تفوّ?ت/, /لا تفو[تّ]/, /انغمس/, /في عالم/];
export const emojis = t => (String(t).match(/\p{Extended_Pictographic}/gu) || []).length;
export function verifierTexte(t) {
  const p = PHRASES_TOUTES_FAITES.find(r => r.test(t)); if (p) return "phrase toute faite " + p;
  if (emojis(t) > 2) return `${emojis(t)} émojis (2 au plus)`;
  return null;
}
export function ajouterCredit(texte, fond) {
  const ligne = typeof fond === "string" ? fond      // ligne toute faite (crédit de la musique, PUB.3)
    : fond.type === "photo" ? `Photo : ${fond.credit.auteur}, ${fond.credit.licence}, Wikimedia Commons (${fond.credit.page})` : "Carte : © contributeurs OpenStreetMap";
  const i = texte.lastIndexOf("\n\n#");
  return i < 0 ? texte + "\n\n" + ligne : texte.slice(0, i) + "\n\n" + ligne + texte.slice(i);
}
// ---------------------------------------------------------------- légende
export function lien(choix, source, date) {
  return `${SITE}?q=${encodeURIComponent(choix.texte)}&utm_source=${source}&utm_medium=post&utm_campaign=monagent-${date}`;
}
export function legende(choix, rep, style, date, reseau) {
  const ar = choix.langue === "ar";
  const acc = ACCROCHES[style % ACCROCHES.length][ar ? 1 : 0].replace("{q}", choix.texte).replace("{n}", nb(rep.n));
  const L = (fr, a) => ar ? a : fr;
  const chiffres = [L(`${nb(rep.n)} annonces trouvées pour « ${choix.texte} »`, `${nb(rep.n)} إعلان على «${choix.texte}»`)];
  if (rep.min !== null) chiffres.push(L(`à partir de ${nb(rep.min)}${rep.unite}`, `ابتداءً من ${nb(rep.min)}${rep.unite.replace("DT", "د").replace("mois", "الشهر")}`));
  if (rep.q1 !== null) chiffres.push(L(`la moitié entre ${nb(rep.q1)} et ${nb(rep.q3)}`, `النصف بين ${nb(rep.q1)} و ${nb(rep.q3)}`));
  if ((rep.pq || []).length >= 3) {          // 17/12/2026 : le prix habituel par quartier, aussi dans le texte
    const u = rep.unite.trim(), ua = u.replace("DT", "د").replace("mois", "الشهر");
    chiffres.push(L("prix habituel par quartier :", "السوم العادي حسب الحي:"), ...rep.pq.map(x => `${x.nom} : ${nb(x.prix)} ${ar ? ua : u}`));
  }
  const ou = reseau === "instagram" ? L("Écrivez votre phrase sur monagent.clicvia.com (gratuit, sans inscription).", "اكتب جملتك على monagent.clicvia.com (مجاني، بلا تسجيل).")
    : L("👉 Voyez la réponse complète (gratuit, sans inscription) : ", "👉 شوف الجواب الكامل (مجاني، بلا تسجيل): ") + lien(choix, reseau, date);
  const autre = ar ? `${nb(rep.n)} annonces pour « ${choix.texte} ». Écrivez comme vous parlez : français, arabe ou tunisien.` : `${nb(rep.n)} إعلان على «${choix.texte}». اكتب كيما تتكلم: فرنسية، عربية ولا تونسي.`;
  const tags = [...new Set([TYPES_Q[choix.type].tag, TR[choix.tr].tag, "#" + choix.g.split("-").map(majuscule).join(""), "#Tunisie", "#تونس", "#Logement"].join(" ").split(" "))].slice(0, 10).join(" ");
  return [acc, "", ...chiffres.map(x => "• " + x), "", ou, "", autre, "", tags].join("\n");
}

// ---------------------------------------------------------------- API Facebook / Instagram (le jeton n'est jamais affiché)
async function api(methode, chemin, jeton, donnees) {
  let u = `${GRAPH}/${chemin}`, init = { method: methode };
  if (methode === "GET") u += (u.includes("?") ? "&" : "?") + "access_token=" + encodeURIComponent(jeton);
  else init.body = new URLSearchParams({ ...(donnees || {}), access_token: jeton });
  const r = await fetch(u, init), rep = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`refus de l'API (${chemin.split("?")[0].split("/").pop()}) — ${(rep.error || {}).message || r.status} (code ${(rep.error || {}).code || r.status})`);
  return rep;
}
async function attendreEnLigne(url, minutes = 8) {
  for (let i = 0; i < minutes * 6; i++) {
    try { const r = await fetch(url, { method: "HEAD", cache: "no-store" }); if (r.ok) return true; } catch (e) { /* pas encore */ }
    await new Promise(x => setTimeout(x, 10000));
  }
  return false;
}
// 11/11/2026 : le jeton collé le 10/11 était un jeton D'UNE HEURE (dernier « Generate Access Token » sans l'étape « Étendre », comme le 28/10
// pour Clicvia) : deux publications perdues avec une erreur illisible (code 190). Maintenant, AVANT de publier, le jeton est examiné
// (Facebook /debug_token) : un jeton qui expire = message clair avec la marche à suivre ; VERIFIER=1 = seulement cet examen.
async function examinerJeton() {
  const page = process.env.MONAGENT_FB_PAGE_ID || process.env.FB_PAGE_ID, jeton = process.env.MONAGENT_FB_PAGE_TOKEN || process.env.FB_PAGE_TOKEN;
  if (!page || !jeton) throw new Error("secrets FB_PAGE_ID / FB_PAGE_TOKEN absents : rien n'est publié");
  // 10/12/2026 (§ 77, même réparation que voiture-post) : examen par la PORTE commune (PORTE.examinerJeton) : seule l'erreur 190 = jeton
  // refusé ; toute autre erreur de Facebook ou du réseau est réessayée 4 fois (20 s, 60 s, 120 s), puis « examen impossible » (pas un jeton à refaire).
  const j = await PORTE.examinerJeton(jeton);
  if (j.valide == null) { console.log("examen du jeton impossible (" + j.raison + ") : la porte refusera, nouvel essai au prochain passage (pas un jeton à refaire)"); return j; }
  if (j.valide === false) throw new Error("JETON EXPIRÉ ou invalide (" + j.raison + ") — refaire le jeton : Explorateur de l'API Graph → Generate Access Token → ⓘ → Ouvrir dans l'outil Token d'accès → « Étendre le token d'accès » (OBLIGATOIRE) → coller le jeton ÉTENDU dans l'Explorateur → <numéro de la page>?fields=access_token → vérifier « Expiration : Jamais » dans le débogueur → secret MONAGENT_FB_PAGE_TOKEN (fiche GERER SANS CLAUDE / mon agent immobilier)");
  const expire = j.expire ? new Date(j.expire) : null, scopes = j.autorisations || [];
  const manque = ["pages_manage_posts", "pages_read_engagement", "instagram_basic", "instagram_content_publish"].filter(x => scopes.length && !scopes.includes(x));
  console.log(`jeton : expiration : ${expire ? expire.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "jamais"}, valide : ${j.valide}` + (manque.length ? `, autorisations manquantes : ${manque.join(", ")}` : ""));
  if (expire) throw new Error(`JETON D'UNE DURÉE LIMITÉE (expire le ${expire.toISOString().slice(0, 16).replace("T", " ")} UTC) : l'étape « Étendre le token d'accès » a été manquée. Refaire : Generate Access Token → ⓘ → Ouvrir dans l'outil Token d'accès → Étendre → coller le jeton étendu → <numéro de la page>?fields=access_token → débogueur « Expiration : Jamais » → secret MONAGENT_FB_PAGE_TOKEN`);
  if (manque.length) throw new Error("JETON SANS LES AUTORISATIONS " + manque.join(", ") + " : les cocher dans l'Explorateur avant Generate Access Token");
  // 15/11/2026 : un jeton « Expiration : Jamais » garde quand même un ACCÈS AUX DONNÉES de 90 jours (data_access_expires_at, renouvelé
  // quand Ahmed réutilise l'application). Prévenir 15 jours avant, dans le journal ET en avertissement GitHub, pour refaire le jeton à temps.
  const acces = j.acces_donnees ? new Date(j.acces_donnees + "T00:00:00Z") : null;
  if (acces) {
    const jours = Math.round((acces - Date.now()) / 864e5);
    console.log(`accès aux données jusqu'au ${acces.toISOString().slice(0, 10)} (dans ${jours} jours)`);
    if (jours <= 15) console.log(`::warning::Mon agent : l'accès aux données du jeton Facebook finit le ${acces.toISOString().slice(0, 10)} : refaire le jeton avant (fiche GERER SANS CLAUDE / mon agent immobilier)`);
  }
  if (process.env.VERIFIER === "1") {
    const p = await api("GET", `${page}?fields=name,instagram_business_account{username}`, jeton);
    console.log(`page : ${p.name} ; Instagram relié : @${(p.instagram_business_account || {}).username || "?"} (secret MONAGENT_IG_USER_ID : ${process.env.MONAGENT_IG_USER_ID || "absent"})`);
  }
  return j;   // pour la porte (§ 59.7)
}

// 18/11/2026 (Ahmed : « l'Immobilier publie aussi sur Facebook, pas Mon agent ») : l'Immobilier publie un REEL sur Facebook (montré aux
// inconnus), Mon agent une PHOTO sur sa page neuve (montrée aux seuls abonnés : presque personne). Maintenant le Reel du jour part aussi sur
// la page Facebook (le lien du texte y est cliquable, comme pour l'Immobilier) ; Reel refusé ou absent = la photo, comme avant.
async function publierReelFacebook(page, jeton, video, texte) {
  const debut = await api("POST", `${page}/video_reels`, jeton, { upload_phase: "start" });
  const corps = readFileSync(video);
  const r = await fetch(debut.upload_url, { method: "POST", body: corps, headers: { Authorization: "OAuth " + jeton, offset: "0", file_size: String(corps.length) } });
  if (!r.ok) throw new Error(`envoi de la vidéo refusé (${r.status})`);
  const fin = await api("POST", `${page}/video_reels`, jeton, { upload_phase: "finish", video_id: debut.video_id, video_state: "PUBLISHED", description: texte });
  if (!fin.success) throw new Error("Reel non publié — " + JSON.stringify(fin).slice(0, 200));
  const lienFb = `https://www.facebook.com/reel/${debut.video_id}`;
  console.log("Publié sur Facebook (Reel) : " + lienFb);
  return lienFb;
}
async function publierFacebook(imageUrl, texte, repere, video) {
  const page = process.env.MONAGENT_FB_PAGE_ID || process.env.FB_PAGE_ID, jeton = process.env.MONAGENT_FB_PAGE_TOKEN || process.env.FB_PAGE_TOKEN;
  if (!page || !jeton) throw new Error("secrets FB_PAGE_ID / FB_PAGE_TOKEN absents : rien n'est publié");
  // contrôle des doublons (relance tardive de GitHub) : une LECTURE que Facebook peut refuser à une page hors du portfolio de l'application
  // (#10, 10/11/2026, page Mon agent) ; la mémoire donnees/monagent-posts.json protège déjà des doublons -> jamais bloquant
  try {
    const recents = (await api("GET", `${page}/feed?fields=message&limit=25`, jeton)).data || [];
    if (recents.some(x => (x.message || "").includes(repere))) { console.log("Facebook : déjà publiée (relance tardive de GitHub)"); return "déjà publiée"; }
  } catch (e) { console.log("Facebook : lecture des dernières publications impossible (" + e.message + ") — contrôle des doublons sauté"); }
  if (video && existsSync(video)) {
    try { return await publierReelFacebook(page, jeton, video, texte); }
    catch (e) { console.log("Facebook : Reel non publié (" + e.message + ") — la PHOTO est publiée à la place (rien n'est perdu)"); }
  } else console.log("Facebook : pas de vidéo du jour — publication en photo");
  const r = await api("POST", `${page}/photos`, jeton, { url: imageUrl, message: texte });
  const lienFb = `https://www.facebook.com/${r.post_id || r.id}`;
  console.log("Publié sur Facebook : " + lienFb);
  return lienFb;
}
async function publierReel(ig, jeton, video, coverUrl, texte) {
  const cont = await api("POST", `${ig}/media`, jeton, { media_type: "REELS", upload_type: "resumable", caption: texte, share_to_feed: "true", cover_url: coverUrl });
  const corps = readFileSync(video);
  const r = await fetch(cont.uri, { method: "POST", body: corps, headers: { Authorization: "OAuth " + jeton, offset: "0", file_size: String(corps.length) } });
  if (!r.ok) throw new Error(`envoi de la vidéo refusé (${r.status})`);
  for (let i = 0; i < 48; i++) {                 // Instagram prépare la vidéo (souvent 30 s à 2 min)
    const e = await api("GET", `${cont.id}?fields=status_code,status`, jeton);
    if (e.status_code === "FINISHED") break;
    if (e.status_code === "ERROR" || e.status_code === "EXPIRED") throw new Error("Instagram a refusé la vidéo — " + e.status);
    if (i === 47) throw new Error("vidéo toujours en préparation chez Instagram après 8 minutes");
    await new Promise(x => setTimeout(x, 10000));
  }
  const pub = await api("POST", `${ig}/media_publish`, jeton, { creation_id: cont.id });
  const lienIg = (await api("GET", `${pub.id}?fields=permalink`, jeton)).permalink || pub.id;
  console.log("Publié sur Instagram (Reel) : " + lienIg);
  return lienIg;
}
async function publierInstagram(imageUrl, texte, repere, video, couverture = imageUrl) {
  const ig = process.env.MONAGENT_IG_USER_ID, jeton = process.env.MONAGENT_FB_PAGE_TOKEN || process.env.FB_PAGE_TOKEN;
  if (!ig) { console.log("Instagram : pas encore de compte propre à Mon agent (secret MONAGENT_IG_USER_ID) — voir GERER SANS CLAUDE ; Facebook seulement."); return null; }
  try {
    const recents = (await api("GET", `${ig}/media?fields=caption&limit=12`, jeton)).data || [];
    if (recents.some(x => (x.caption || "").includes(repere))) { console.log("Instagram : déjà publiée"); return "déjà publiée"; }
  } catch (e) { console.log("Instagram : lecture des dernières publications impossible (" + e.message + ") — contrôle des doublons sauté"); }
  if (video && existsSync(video)) {
    try { return await publierReel(ig, jeton, video, couverture, texte); }
    catch (e) { console.log("Instagram : Reel non publié (" + e.message + ") — la PHOTO est publiée à la place (rien n'est perdu)"); }
  } else console.log("Instagram : pas de vidéo du jour — publication en photo");
  const cont = await api("POST", `${ig}/media`, jeton, { image_url: imageUrl, caption: texte });
  for (let i = 0; i < 30; i++) {
    const e = await api("GET", `${cont.id}?fields=status_code,status`, jeton);
    if (e.status_code === "FINISHED") break;
    if (e.status_code === "ERROR" || e.status_code === "EXPIRED") throw new Error("Instagram a refusé l'image — " + e.status);
    await new Promise(x => setTimeout(x, 5000));
  }
  const pub = await api("POST", `${ig}/media_publish`, jeton, { creation_id: cont.id });
  const lienIg = (await api("GET", `${pub.id}?fields=permalink`, jeton)).permalink || pub.id;
  console.log("Publié sur Instagram : " + lienIg);
  return lienIg;
}

// ---------------------------------------------------------------- phases
export function numeroDuJour(date) { return Math.max(0, Math.floor((Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - DEPART) / 864e5)); }

// 27/12/2026 : VIDÉO PRÉVUE = une vidéo déjà faite et validée par Ahmed pour CETTE date (tools/monagent/prevus/<date>.json + .mp4 + .jpg + -couverture.jpg).
// Mêmes contrôles que les autres (mots interdits, texte, porte commune) ; refusée ou incomplète = la publication habituelle du jour.
export const PREVUS = join(dirname(fileURLToPath(import.meta.url)), "monagent", "prevus");
export function videoPrevue(date, n, histo, memo, dossierPrevus = PREVUS) {
  const src = join(dossierPrevus, date), fichiers = [".json", ".mp4", ".jpg", "-couverture.jpg"];
  if (!existsSync(src + ".json")) return null;
  const non = raison => { console.log("vidéo prévue du " + date + " REFUSÉE (" + raison + ") : publication habituelle"); return null; };
  const manque = fichiers.filter(f => !existsSync(src + f)); if (manque.length) return non("fichier absent " + manque.join(", "));
  const p = JSON.parse(readFileSync(src + ".json", "utf8")), textes = { facebook: p.facebook, instagram: p.instagram };
  for (const t of [p.titre, textes.facebook, textes.instagram]) { const m = interdit(t) || verifierTexte(t); if (m) return non(m); }
  const porte = { robot: "monagent-post", site: "monagent", date, creneau: "jour", lieu: p.g, noms_lieu: p.noms_lieu, genre: "reel", titre: p.titre, images: p.images, mise: p.mise, fond: p.fond, photo: p.fond.photo };
  const v = PORTE.verifier({ ...porte, etape: "fabrication", textes: [textes.facebook, textes.instagram] }, memo);
  if (!v.ok) return non(v.refus.map(x => x.message).join(" ; "));
  const style = choisirStyle(n, histo);
  return { src, textes, post: { date, style, question: p.question, langue: p.langue, g: p.g, type: p.type, tr: p.tr, pieces: p.pieces, palette: style % PALETTES.length, mise: MISES[style % MISES.length],
    police: POLICES[style % POLICES.length][0], image: date + ".jpg", musique: p.musique, ouverture: p.mise, fond: p.fond.type, scenes: ["prevue"], couverture: date + "-couverture.jpg", photo: p.fond.photo, porte } };
}

export function fabriquer(date, D, comprendre, dossier = DOSSIER) {
  const memoire = lireMemoire(), histo = memoire.posts;
  if (histo[0] && histo[0].date === date && histo[0].fb) { console.log("déjà publiée aujourd'hui : rien à faire"); return null; }
  const n = numeroDuJour(date);
  const prevue = videoPrevue(date, n, histo, lireMemoireCommune());
  if (prevue) {
    mkdirSync(dossier, { recursive: true });
    for (const f of [".mp4", ".jpg", "-couverture.jpg"]) copyFileSync(prevue.src + f, join(dossier, date + f));
    writeFileSync(join(dossier, date + ".txt"), prevue.textes.facebook + "\n\n=== Instagram ===\n" + prevue.textes.instagram, "utf8");
    memoire.posts = [prevue.post, ...histo.filter(x => x.date !== date)].slice(0, 400);
    writeFileSync(MEMOIRE, JSON.stringify(memoire, null, 0) + "\n");
    console.log("vidéo prévue du jour (validée par Ahmed) : " + prevue.post.question + "\n---\n" + prevue.textes.facebook + "\n---");
    return prevue.post;
  }
  const qs = questions(D, comprendre);
  if (!qs.length) throw new Error("aucune question assez riche (données du site vides ?)");
  const memo = lireMemoireCommune(), evites = freres(memo).filter(e => e.date === date && e.lieu).map(e => e.lieu);
  const style = choisirStyle(n, histo), choix = choisirQuestion(n, qs, histo, evites);
  const rep = reponse(D, filtrer(D, choix.q), choix.q, choix.langue === "ar");
  const page = html(choix, rep, style);
  const textes = { facebook: legende(choix, rep, style, date, "facebook"), instagram: legende(choix, rep, style, date, "instagram") };
  for (const t of [page, textes.facebook, textes.instagram]) { const m = interdit(t); if (m) throw new Error("mot interdit dans la publication : " + m); }
  mkdirSync(dossier, { recursive: true });
  const base = join(dossier, date);
  writeFileSync(base + ".html", page);
  photographier(base + ".html", base + ".png");
  enJpeg(base + ".png", base + ".jpg");
  // 29/11/2026 : Reel en scènes (titre avec le lieu, photo duotone ou carte, un grand chiffre par image) ; secours : l'ancien Reel de l'image
  let reel = null;
  // PUB.3 (01/12/2026) : musique du jour (banque commune, la plus vue gardée, jamais celle de l'Immobilier le même jour) ; secours : Vivaldi
  let musique = null;
  try { musique = MUSIQUES.choisirMusique({ site: "monagent", date, n, memoire: memo, vues: PORTE.lireVues(MEMOIRE_RESEAUX), postsMonagent: histo, exclure: { date, creneau: "jour" } }); }
  catch (e) { console.log("choix de la musique impossible (" + e.message + ") : musique de secours"); }
  console.log("musique : " + (musique ? `${musique.titre} (${musique.raison})` : "Vivaldi (secours)"));
  const travail = mkdtempSync(join(tmpdir(), "monagent-reel-"));
  try { reel = fabriquerReel(choix, rep, style, n, D, date, histo, base, travail, musique); console.log(`Reel du jour : ${base}.mp4 (${reel.ouverture}, fond ${reel.fond.type}, scènes ${reel.scenes.join(" > ")})`); }
  // 29/11/2026 (§ 59.5 / 59.7) : plus de Reel « image animée » en secours (= capture d'application en 1re image, refusée par la porte) : la photo
  catch (e) { console.log("Reel en scènes non fabriqué (" + e.message + ") : la PHOTO sera publiée"); reel = null; }
  finally { rmSync(travail, { recursive: true, force: true }); }
  if (/^\d{4}-\d\d-\d\d$/.test(D.maj || "")) {               // chiffres datés (règle § 59.6) : date des annonces du site
    const j = D.maj.split("-").reverse().join("/"), ar = choix.langue === "ar";
    for (const k of ["facebook", "instagram"]) textes[k] = textes[k].replace("\n\n", "\n\n" + (ar ? `• أرقام يوم ${j}` : `• Chiffres du ${j}`) + "\n");
  }
  const sansCredit = { ...textes };
  if (reel && reel.fond.type !== "uni") {                     // licence libre / OpenStreetMap : crédit obligatoire dans la légende
    for (const k of ["facebook", "instagram"]) textes[k] = ajouterCredit(textes[k], reel.fond);
  }
  if (reel && musique) for (const k of ["facebook", "instagram"]) textes[k] = ajouterCredit(textes[k], MUSIQUES.creditLegende(musique));   // CC BY 4.0
  for (const t of [textes.facebook, textes.instagram]) { const m = verifierTexte(t); if (m) throw new Error("légende refusée : " + m); }
  // PORTE commune (§ 59.7), étape fabrication (jeton et heure examinés juste avant de publier) : le Reel, sinon la photo de secours
  const porteBase = { robot: "monagent-post", site: "monagent", date, creneau: "jour", lieu: choix.g, noms_lieu: [...new Set([lieuDe(choix, D), D.g[choix.gi][1], D.g[choix.gi][2]].filter(Boolean))] };
  let porteReel = null;
  if (reel) {
    porteReel = { ...porteBase, genre: "reel", titre: titreLieu(choix, D), images: reel.images, mise: reel.ouverture,
      fond: { type: reel.fond.type, ...(reel.fond.url ? { photo: reel.fond.url } : {}), ...(reel.fond.credit ? { credit: reel.fond.credit } : {}) }, photo: reel.fond.url || null };
    const v = PORTE.verifier({ ...porteReel, etape: "fabrication", textes: [textes.facebook, textes.instagram] }, memo);
    if (!v.ok) {
      console.log("Reel REFUSÉ par la porte (§ 59.7) : " + v.refus.map(x => x.message).join(" ; ") + " — la PHOTO sera publiée");
      for (const f of [base + ".mp4", base + "-couverture.jpg"]) rmSync(f, { force: true });
      reel = null; porteReel = null; Object.assign(textes, sansCredit);
    }
  }
  const portePhoto = { ...porteBase, genre: "photo", mise: "conversation", fond: { type: "maison" } };
  const vp = PORTE.verifier({ ...portePhoto, etape: "fabrication", textes: [textes.facebook, textes.instagram] }, memo);
  if (!vp.ok) throw new Error("publication refusée par la porte (§ 59.7) : " + vp.refus.map(x => x.message).join(" ; "));
  writeFileSync(base + ".txt", textes.facebook + "\n\n=== Instagram ===\n" + textes.instagram, "utf8");
  const post = { date, style, question: choix.texte, langue: choix.langue, g: choix.g, type: choix.type, tr: choix.tr, pieces: choix.pieces, n: rep.n,
    palette: style % PALETTES.length, mise: MISES[style % MISES.length], police: POLICES[style % POLICES.length][0], image: date + ".jpg",
    ...(reel && musique ? { musique: musique.id } : {}),
    ...(reel ? { ouverture: reel.ouverture, fond: reel.fond.type, scenes: reel.scenes, couverture: date + "-couverture.jpg", ...(reel.fond.type === "photo" ? { photo: reel.fond.url } : {}) } : {}),
    porte: porteReel || portePhoto };
  memoire.posts = [post, ...histo.filter(x => x.date !== date)].slice(0, 400);
  mkdirSync(dirname(MEMOIRE), { recursive: true });
  writeFileSync(MEMOIRE, JSON.stringify(memoire, null, 0) + "\n");
  console.log(`Jour ${n} — ${MISES[style % MISES.length]} / palette ${style % PALETTES.length} / ${POLICES[style % POLICES.length][0]} — ${choix.langue} : ${choix.texte} -> ${rep.n} annonces\n---\n${textes.facebook}\n---`);
  return post;
}

async function publier(date) {
  const memoire = lireMemoire(), post = memoire.posts.find(x => x.date === date);
  if (!post) throw new Error("rien à publier pour " + date + " (phase fabriquer d'abord)");
  if (post.fb) { console.log("déjà publiée : " + post.fb); return; }
  const textes = readFileSync(join(DOSSIER, date + ".txt"), "utf8").split("\n\n=== Instagram ===\n");
  const imageUrl = HOTE_IMAGES + post.image, repere = `monagent-${date}`;
  const jeton = await examinerJeton(), video = join(DOSSIER, date + ".mp4");
  // PORTE commune (§ 59.7) juste avant de publier : toutes les règles + jeton durable + bonne heure ; « pas maintenant » (heure) = rien, sans rouge
  const pt = post.porte || { robot: "monagent-post", site: "monagent", genre: "photo", date, creneau: "jour", lieu: post.g, mise: "conversation", fond: { type: "maison" } };
  const pub = { ...pt, genre: pt.genre === "reel" && existsSync(video) ? "reel" : "photo", ...(pt.genre === "reel" && !existsSync(video) ? { mise: "conversation", fond: { type: "maison" } } : {}),
    etape: "publication", heure: new Date().toISOString(), programme: process.env.GITHUB_EVENT_NAME === "schedule" || !!process.env.REVEIL, textes, jeton };
  const v = PORTE.verifier(pub, lireMemoireCommune().filter(e => !(e.robot === "monagent-post" && e.date === date)));
  if (!v.ok && v.refus.every(x => x.souple)) { console.log("Pas de publication (porte, § 59.7) : " + v.refus.map(x => x.message).join(" ; ")); return; }
  if (!v.ok) throw new Error("publication refusée par la porte (§ 59.7) : " + v.refus.map(x => x.message).join(" ; "));
  if (!(await attendreEnLigne(imageUrl))) throw new Error("image toujours pas en ligne sur clicvia.com après 8 minutes : " + imageUrl);
  const couverture = post.couverture && existsSync(join(DOSSIER, post.couverture)) ? HOTE_IMAGES + post.couverture : imageUrl;
  if (couverture !== imageUrl && !(await attendreEnLigne(couverture, 4))) console.log("couverture pas encore en ligne : l'image sert de couverture");
  post.fb = await publierFacebook(imageUrl, textes[0], repere, video);
  try { post.ig = await publierInstagram(imageUrl, textes[1], repere, video, couverture); } catch (e) { console.log("ÉCHEC Instagram : " + e.message); post.ig_erreur = e.message; }
  writeFileSync(MEMOIRE, JSON.stringify(memoire, null, 0) + "\n");
  noterCommune(post, pub);
}
// MÉMOIRE COMMUNE des publications (§ 59.7) : lue par la porte (sites de la même famille), les statistiques et le contrôle du jour
export function noterCommune(post, pub, dossier = MEMOIRE_RESEAUX) {
  const vrai = l => l && /^https?:/.test(l), r = {};
  if (vrai(post.fb)) r.facebook = { lien: post.fb, ...((post.fb.match(/reel\/(\d+)/) || [])[1] ? { id: post.fb.match(/reel\/(\d+)/)[1] } : {}) };
  if (vrai(post.ig)) r.instagram = { lien: post.ig };
  if (!Object.keys(r).length) return null;
  const reel = /\/reel\//.test(post.fb || post.ig || "");
  return PORTE.noter(dossier, "monagent-post", { date: post.date, creneau: "jour", heure: new Date().toISOString(), site: "monagent", genre: reel ? "reel" : "photo",
    lieu: post.g, mise: reel ? pub.mise : "conversation", format: reel ? pub.mise : "conversation", style: post.style, fond: reel ? (pub.fond || {}).type : "maison",
    ...(reel && pub.photo ? { photo: pub.photo } : {}), ...(reel && post.musique ? { musique: post.musique } : {}), accroche: post.question, reseaux: r });
}

async function main() {
  const date = process.env.JOUR || new Date().toISOString().slice(0, 10);
  const phase = process.env.PHASE || "fabriquer";
  if (process.env.VERIFIER === "1") { await examinerJeton(); console.log("Vérification terminée : jeton durable, rien n'est publié."); return; }
  if (phase === "attendre") {                    // workflow : écrit publier=oui|non dans GITHUB_OUTPUT (pas 1/0 : GitHub compare une sortie vide d étape sautée égale à « 0 »)
    const a = attente();
    if (a.publier && a.minutes > 0) { console.log(`attente de l'heure de publication : ${a.minutes} min (13h20 à Tunis)`); await new Promise(x => setTimeout(x, a.minutes * 60000)); }
    if (!a.publier) console.log("Pas de publication par ce passage : " + a.raison);
    if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `publier=${a.publier ? "oui" : "non"}\n`, { flag: "a" });
    return;
  }
  if (phase === "fabriquer") { fabriquer(date, chargerDonnees(), chargerComprendre()); if (process.env.ESSAI === "1") console.log("ESSAI : rien n'est publié."); }
  else if (phase === "publier") await publier(date);
  else throw new Error("PHASE inconnue : " + phase);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main().catch(e => { console.log("ÉCHEC : " + e.message); process.exit(1); });
