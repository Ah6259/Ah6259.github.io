// Robot « Reel du jour du site voiture.clicvia.com » (03/12/2026, demande d'Ahmed : « ajoute aussi une publication à ce site », précisé :
// « UN REEL publié CHAQUE JOUR, Instagram + Facebook, à une heure fixe garantie comme Mon agent immobilier ; photo seulement en secours »).
// Modèle : tools/monagent_post.mjs (même déroulé : fabriquer -> enregistrer l'image -> publier ; même porte commune § 59.7).
//
// CONTENU VRAI, tiré des données du jour du site (https://voiture.clicvia.com/donnees/) :
//  - annonces-accueil.json : la meilleure « bonne affaire » du jour (prix demandé, prix estimé par l'IA du site, écart %, nombre d'annonces semblables) ;
//  - marche.json : le modèle le plus proposé, le nombre de voitures à vendre de la semaine ;
//  - neuf.json : le prix du neuf du même modèle (ou la voiture neuve la moins chère).
//  Moins d'une bonne affaire sûre : Reel « marché de la semaine » (modèle le plus proposé, nombre de voitures, neuf le moins cher).
// JAMAIS : la photo d'une annonce (elle appartient au site d'origine), le nom d'un site d'annonces, le texte ou le téléphone du vendeur.
// Fond de la 1re image (§ 59.5 / 59.6) : carte OpenStreetMap du gouvernorat de l'annonce (© contributeurs OpenStreetMap) ou photo à licence libre
// de la ville (liste vérifiée tools/reels/photos.json, sélection « reconnaissable » tools/monagent/photos-lieux.json), crédit dans l'image ET le texte.
// Design différent chaque jour (§ 49) : palette, police, ouverture, ordre des scènes, transition, musique (banque commune tools/musiques/).
// Langue : un jour français, le lendemain arabe (texte principal) ; chaque légende a aussi une ligne dans l'autre langue.
// Lien touchable : dans le texte Facebook (https://voiture.clicvia.com/?modele=…, ouvre les annonces du modèle) ; Instagram : « lien dans la bio ».
//
// Secrets (dépôt du portail) : VOITURE_FB_PAGE_ID / VOITURE_FB_PAGE_TOKEN (page propre au site, si Ahmed la crée), sinon la page Clicvia
// (FB_PAGE_ID / FB_PAGE_TOKEN) ; VOITURE_IG_USER_ID (compte Instagram propre au site, relié à la page). Sans lui : Facebook seulement, pas de rouge.
// Phases (workflow voiture-post.yml) : PHASE=fabriquer (Reel + photo de secours + légendes + mémoire), git commit, PHASE=publier.
// ESSAI=1 : fabriquer seulement. JOUR=AAAA-MM-JJ : date simulée. VO_DONNEES=<dossier> : lire les données sur le disque (tests, essai à blanc).
// Essai à blanc sur le PC : NAVIGATEUR=<chrome.exe> FFMPEG=<ffmpeg.exe> VCODEC=mpeg4 VO_PNG_PIL=1 ESSAI=1 VO_SORTIE=<dossier> node tools/voiture_post.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { execFileSync, spawnSync } from "child_process";
import { join, dirname } from "path";
import { fileURLToPath, pathToFileURL } from "url";
import * as PORTE from "./publication-reseaux/porte.mjs";
import * as MUSIQUES from "./musiques/musiques.mjs";
import { preparerCarte, telechargerPhoto, lirePhotos, lireSelection, reconnaissable, navigateur as navigateurMonagent, enJpeg, CENTRES } from "./monagent_post.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SITE = "https://voiture.clicvia.com/";
const HOTE_IMAGES = "https://clicvia.com/voiture-post/";
const MEMOIRE = join(RACINE, "donnees", "voiture-posts.json");
export const MEMOIRE_RESEAUX = join(RACINE, "donnees", "reseaux");
const DOSSIER = process.env.VO_SORTIE || join(RACINE, "voiture-post");
export const DEPART = Date.UTC(2026, 11, 3);
export const RW = 1080, RH = 1920, PW = 1080, PH = 1350;
const GRAPH = "https://graph.facebook.com/v21.0";
const UA = "ClicviaVoitureRobot/1.0 (+https://voiture.clicvia.com/)";

// ---------------------------------------------------------------- gouvernorats (slugs du site voiture = ceux de CENTRES)
export const GOUV = {
  tunis: ["Tunis", "تونس"], ariana: ["Ariana", "أريانة"], "ben-arous": ["Ben Arous", "بن عروس"], manouba: ["La Manouba", "منوبة"],
  nabeul: ["Nabeul", "نابل"], zaghouan: ["Zaghouan", "زغوان"], bizerte: ["Bizerte", "بنزرت"], beja: ["Béja", "باجة"], jendouba: ["Jendouba", "جندوبة"],
  "le-kef": ["Le Kef", "الكاف"], siliana: ["Siliana", "سليانة"], sousse: ["Sousse", "سوسة"], monastir: ["Monastir", "المنستير"], mahdia: ["Mahdia", "المهدية"],
  sfax: ["Sfax", "صفاقس"], kairouan: ["Kairouan", "القيروان"], kasserine: ["Kasserine", "القصرين"], "sidi-bouzid": ["Sidi Bouzid", "سيدي بوزيد"],
  gabes: ["Gabès", "قابس"], medenine: ["Médenine", "مدنين"], tataouine: ["Tataouine", "تطاوين"], gafsa: ["Gafsa", "قفصة"], tozeur: ["Tozeur", "توزر"], kebili: ["Kébili", "قبلي"],
};
const aFr = nom => /^Le /.test(nom) ? "au " + nom.slice(3) : "à " + nom;
export const nomsLieu = g => g === "tunisie" ? ["Tunisie", "تونس"] : [...new Set([GOUV[g][0], GOUV[g][0].replace(/^(Le|La) /, ""), GOUV[g][1]])];

// ---------------------------------------------------------------- identité visuelle PROPRE au site voiture (rien de Mon agent ni de l'Immobilier)
// [fond, fond 2, accent, texte, texte sur l'accent]
export const PALETTES = [
  ["#0E1222", "#1E2A6E", "#F2B544", "#FFFFFF", "#0E1222"],   // bleu nuit du site et or
  ["#F4F6FB", "#FFFFFF", "#1E2A6E", "#121A33", "#FFFFFF"],   // le site, de jour
  ["#0F2A22", "#16392F", "#3DDC97", "#FFFFFF", "#0F2A22"],   // vert route
  ["#1A0F12", "#2A171C", "#FF5A4E", "#FFFFFF", "#1A0F12"],   // rouge sport
  ["#1F2328", "#2B3036", "#FFD23F", "#FFFFFF", "#1F2328"],   // asphalte et jaune de marquage
  ["#EAF2FB", "#FFFFFF", "#2F6FB3", "#0E1222", "#FFFFFF"],   // ciel et bleu du site
];
export const POLICES = [["Archivo", "Cairo"], ["Space Grotesk", "Tajawal"], ["Barlow", "Almarai"], ["Lexend", "Changa"]];
export const OUVERTURES = ["carte-repere", "plaque", "photo-ville"];
export const TRANSITIONS = ["wipeleft", "slidedown", "radial", "fadeblack", "smoothup", "diagtl"];

// ---------------------------------------------------------------- données du site
export function telecharger(url) {
  try { return execFileSync("curl", ["-sfL", "--max-time", "120", "-A", UA, url], { maxBuffer: 64 << 20 }).toString("utf8"); }
  catch (e) { throw new Error("téléchargement impossible : " + url); }
}
export function chargerDonnees(dossier = process.env.VO_DONNEES) {
  const lire = f => JSON.parse(dossier ? readFileSync(join(dossier, f), "utf8") : telecharger(SITE + "donnees/" + f));
  const acc = lire("annonces-accueil.json"), marche = lire("marche.json");
  let neuf = { versions: [] };
  try { neuf = lire("neuf.json"); } catch (e) { console.log("prix du neuf non lus (" + e.message + ") : sans eux"); }
  if (!Array.isArray(acc.a) || !Array.isArray(acc.cols) || !acc.cols.includes("ec")) throw new Error("annonces-accueil.json illisible");
  const annonces = acc.a.map(r => Object.fromEntries(acc.cols.map((c, i) => [c, r[i]])));
  let histo = null;
  try { histo = lire("historique-modeles.json"); } catch (e) { console.log("historique des modèles non lu (" + e.message + ") : sans lui"); }
  return { maj: acc.maj, genre: acc.genre, annonces, marche, neuf, histo };
}
export const ageJours = (maj, date) => Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(maj + "T00:00:00Z")) / 864e5);

// bonnes affaires SÛRES : vente d'occasion, avis de l'IA donné (≥ 3 semblables), 8 à 40 % sous le prix estimé (au-delà : erreur ou épave probable)
export function affaires(D) {
  const vu = new Set();
  return D.annonces.filter(a => a.tr === "vente" && a.cat === "voiture" && a.etat !== "neuf" && a.prix > 0 && a.est > 0 && typeof a.ec === "number"
    && a.ec <= -8 && a.ec >= -40 && (a.nc || 0) >= 3 && a.marque && a.modele && a.annee && GOUV[a.gouv])
    .filter(a => { const k = [a.marque, a.modele, a.annee, a.km, a.gouv].join("|"); if (vu.has(k)) return false; vu.add(k); return true; })   // même voiture publiée deux fois
    .sort((x, y) => x.ec - y.ec || y.nc - x.nc);
}
export const lireMemoire = () => existsSync(MEMOIRE) ? JSON.parse(readFileSync(MEMOIRE, "utf8")) : { posts: [] };
// jamais une annonce déjà publiée, jamais le même modèle que les 3 derniers Reels, jamais le gouvernorat de la veille (s'il reste un choix)
export function choisirAnnonce(liste, histo) {
  const ids = new Set(histo.map(x => x.id).filter(Boolean)), modeles = histo.slice(0, 3).map(x => x.modele), veille = histo[0] && histo[0].g;
  const l1 = liste.filter(a => !ids.has(a.id));
  const l2 = l1.filter(a => !modeles.includes(a.marque + " " + a.modele));
  const l3 = l2.filter(a => a.gouv !== veille);
  return l3[0] || l2[0] || l1[0] || null;
}
export function prixNeuf(D, marque, modele) {
  const v = (D.neuf.versions || []).filter(x => x.prix > 0 && x.marque === marque && (x.modele === modele || String(x.modele).startsWith(modele + " ")));
  return v.length ? Math.min(...v.map(x => x.prix)) : null;
}
export function neufMoinsCher(D) {
  const v = (D.neuf.versions || []).filter(x => x.prix > 15000 && ["essence", "diesel"].includes(x.energie)).sort((a, b) => a.prix - b.prix);
  return v[0] || null;
}
// ---------------------------------------------------------------- Reels PAR MODÈLE (Ahmed, 17/12/2026 : « pour voiture, ce n'est pas très
// intéressant par gouvernorat mais par modèle : le classement des modèles, les moins chères, les plus chères du marché tunisien… »).
// Né du Reel Immobilier « Tunis : le prix du m², quartier par quartier » (16/12/2026, plus de 1 000 vues, nouveaux abonnés) : une LISTE
// de vrais chiffres utiles se garde et se partage. Un thème par jour, à tour de rôle, jamais celui de la veille ; un thème sans données est sauté.
export const THEMES = ["affaire", "classement", "prix-annees", "moins-cheres", "plus-cheres"];
const UTILITAIRE = /\b(van|pick-?up|cargo|fourgon|utilitaire|ch[aâ]ssis|plateau|camion|bus)\b/i;
// un prix par modèle neuf (le plus bas = prix d'entrée), voitures de tourisme seulement
export function neufParModele(D, { thermique = false } = {}) {
  const m = new Map();
  for (const x of D.neuf.versions || []) {
    if (!(x.prix > 15000) || !x.marque || !x.modele || UTILITAIRE.test(x.modele + " " + (x.version || ""))) continue;
    if (thermique && !["essence", "diesel", "hybride"].includes(x.energie)) continue;     // pas de micro-voiture électrique en « moins chère »
    const k = x.marque + " " + x.modele;
    if (!m.has(k) || x.prix < m.get(k).valeur) m.set(k, { nom: k, valeur: x.prix });
  }
  return [...m.values()];
}
export const listeNeuf = (D, sens) => neufParModele(D, { thermique: sens > 0 }).sort((a, b) => sens * (a.valeur - b.valeur)).slice(0, 5);
export const listeClassement = D => (D.marche.top || []).slice(0, 5).map(([nom, k]) => ({ nom, valeur: k }));
// prix moyen demandé d'un modèle d'occasion, par année (historique-modeles.json du site : médiane et nombre d'annonces par semaine) ;
// seulement les années d'au moins 3 annonces ; 5 années au plus, bien réparties de la plus ancienne à la plus récente
export function prixParAnnee(D, modele) {
  const par = {};
  for (const sem of Object.values((D.histo && D.histo.semaines) || {}))
    for (const [an, v] of Object.entries(sem[modele] || {})) if (Array.isArray(v) && v[0] > 0 && v[1] > 0) { (par[an] ||= { s: 0, k: 0 }); par[an].s += v[0] * v[1]; par[an].k += v[1]; }
  const ans = Object.keys(par).filter(a => par[a].k >= 3 && /^(19|20)\d\d$/.test(a)).sort();
  const pris = ans.length <= 5 ? ans : [...new Set([0, 1, 2, 3, 4].map(i => ans[Math.round(i * (ans.length - 1) / 4)]))];
  return pris.map(a => ({ nom: a, valeur: Math.round(par[a].s / par[a].k / 100) * 100 }));
}
// le modèle du jour : le plus proposé qui n'a pas eu son Reel « prix par année » dans les 6 derniers
export function choisirModelePrix(D, histo) {
  const deja = histo.filter(x => x.theme === "prix-annees").slice(0, 6).map(x => x.modele), top = (D.marche.top || []).map(x => x[0]);
  return top.find(m => !deja.includes(m) && prixParAnnee(D, m).length >= 4) || top.find(m => prixParAnnee(D, m).length >= 4) || null;
}
export function contenuTheme(t, D, histo, base) {
  if (t === "affaire") { const a = choisirAnnonce(affaires(D), histo); return a ? { ...base, mode: "affaire", theme: t, a, D, fait: faitsDuJour(D, a, base.n)[0] || null } : null; }
  let liste = null, modele = null;
  if (t === "classement") liste = listeClassement(D);
  else if (t === "moins-cheres") liste = listeNeuf(D, 1);
  else if (t === "plus-cheres") liste = listeNeuf(D, -1);
  else if (t === "prix-annees") { modele = choisirModelePrix(D, histo); liste = modele ? prixParAnnee(D, modele) : null; }
  return liste && liste.length >= 4 ? { ...base, mode: "liste", theme: t, liste, modele, D } : null;
}
// jamais le nom d'un site d'annonces ni d'un concurrent dans ce qu'on publie (même liste que le test du site voiture + sources lues)
export const CONCURRENTS = ["tayara", "affare", "sayarti", "sayyara", "automobile.tn", "vehicle.tn", "khadamet", "autoplus", "mediagateway", "سيارتي تونس"];
export const concurrent = t => CONCURRENTS.find(x => String(t || "").toLowerCase().includes(x.toLowerCase())) || null;
export const nb = v => Math.round(v).toLocaleString("fr-FR").replace(/[  ]/g, " ");

// ---------------------------------------------------------------- choix du jour
export function numeroDuJour(date) { return Math.max(0, Math.floor((Date.parse(date + "T00:00:00Z") - DEPART) / 864e5)); }
export function choisirStyle(n, histo) {
  const r = histo.filter(x => "style" in x).map(x => x.style).slice(0, 3);
  for (let k = 0; k < 200; k++) {
    const m = n + k;
    if (r.every(s => m % PALETTES.length !== s % PALETTES.length && m % POLICES.length !== s % POLICES.length)) return m;
  }
  return n;
}
export function choisirOuverture(n, histo, vues = PORTE.lireVues(MEMOIRE_RESEAUX)) {
  const veille = histo[0] && histo[0].ouverture;
  return PORTE.choisir(OUVERTURES, PORTE.poids(vues, "voiture", "format", OUVERTURES), "voiture-" + n, veille ? [veille] : []);
}
// le « fait du marché » (3e grande information du Reel) : tourne chaque jour
export const FAITS = ["neuf-modele", "top", "total", "neuf-moins-cher"];
export function faitsDuJour(D, a, n) {
  const ok = FAITS.filter(f => f === "neuf-modele" ? a && prixNeuf(D, a.marque, a.modele) : f === "top" ? (D.marche.top || []).length
    : f === "total" ? D.marche.total_ventes > 0 : !!neufMoinsCher(D));
  return ok.length ? ok.slice(n % ok.length).concat(ok.slice(0, n % ok.length)) : [];
}

// ---------------------------------------------------------------- textes
const motsDe = s => PORTE.mots(s).length;
const ANNONCES = c => L(c, "annonces", "إعلان");
export function titre(c) {
  if (c.mode === "liste") {
    if (c.theme === "classement") return L(c, "Tunisie : les voitures les plus proposées", "تونس: السيارات الأكثر عرضًا للبيع");
    if (c.theme === "moins-cheres") return L(c, "Tunisie : les voitures neuves les moins chères", "تونس: أرخص السيارات الجديدة");
    if (c.theme === "plus-cheres") return L(c, "Tunisie : les voitures neuves les plus chères", "تونس: أغلى السيارات الجديدة");
    const court = c.modele.split(" ").slice(1).join(" ") || c.modele;
    const essais = c.lg === "ar" ? [`${c.modele} مستعملة في تونس: السعر حسب العام`, `${court} مستعملة في تونس: السعر حسب العام`]
      : [`${c.modele} d'occasion en Tunisie : prix par année`, `${court} d'occasion en Tunisie : prix par année`, `Tunisie : ${court}, prix par année`];
    return essais.find(t => motsDe(t) <= 8 && motsDe(t) >= 3) || essais[essais.length - 1];
  }
  if (c.mode === "marche") {
    const top = (c.D.marche.top || [])[0];
    return c.lg === "ar" ? `في تونس، الأكثر عرضًا: ${top[0]}` : `En Tunisie, la plus proposée : ${top[0]}`;
  }
  const a = c.a, [fr, ar] = GOUV[a.gouv], m = `${a.marque} ${a.modele}`;
  const essais = c.lg === "ar" ? [`فرصة اليوم في ${ar}: ${m}`, `${ar}: ${m}`, `${ar}: ${a.modele}`]
    : [`Bonne affaire ${aFr(fr)} : ${m}`, `${fr} : ${m}`, `${fr} : ${a.modele}`];
  return essais.find(t => motsDe(t) <= 8 && motsDe(t) >= 3) || essais[essais.length - 1];
}
const L = (c, fr, ar) => c.lg === "ar" ? ar : fr;
// une scène = [étiquette, grand chiffre, mot sous le chiffre, détail] (UNE grande information par image, § 59.5)
export function sceneFait(c, f) {
  const D = c.D, a = c.a;
  if (f === "prix") return [L(c, "Prix demandé", "السوم المطلوب"), nb(a.prix), L(c, "DT", "دينار"),
    `${a.marque} ${a.modele} · ${a.annee}${a.km ? " · " + nb(a.km) + " km" : ""}`];
  if (f === "avis") return [L(c, "L'avis de l'IA du site", "رأي الذكاء الاصطناعي"), `−${Math.abs(a.ec)} %`, L(c, "sous le prix estimé", "تحت السعر المقدّر"),
    L(c, `estimé à ${nb(a.est)} DT d'après ${a.nc} annonces semblables`, `مقدّر بـ ${nb(a.est)} دينار حسب ${a.nc} إعلانات مشابهة`)];
  if (f === "neuf-modele") { const p = prixNeuf(D, a.marque, a.modele);
    return [L(c, "Et neuve ?", "وجديدة؟"), nb(p), L(c, "DT au minimum", "دينار على الأقل"), L(c, `${a.marque} ${a.modele} neuve, prix d'entrée`, `${a.marque} ${a.modele} جديدة، أقل سعر`)]; }
  if (f === "top") { const [m, k] = D.marche.top[0];
    return [L(c, "La plus proposée cette semaine", "الأكثر عرضًا هذا الأسبوع"), nb(k), L(c, "annonces", "إعلان"), m]; }
  if (f === "total") return [L(c, "Cette semaine", "هذا الأسبوع"), nb(D.marche.total_ventes), L(c, "voitures à vendre", "سيارة للبيع"), L(c, "comparées par le site", "قارنها الموقع")];
  const v = neufMoinsCher(D);
  return [L(c, "La voiture neuve la moins chère", "أرخص سيارة جديدة"), nb(v.prix), L(c, "DT", "دينار"), `${v.marque} ${v.modele}`];
}
// le grand chiffre qui suit la liste (une seule information) : le n° 1, ou le prix du neuf du modèle
export function sceneFaitListe(c) {
  const x = c.liste[0], l = c.liste;
  if (c.theme === "classement") return [L(c, "N° 1 cette semaine", "رقم 1 هذا الأسبوع"), nb(x.valeur), ANNONCES(c), x.nom];
  if (c.theme === "moins-cheres") return [L(c, "La moins chère", "الأرخص"), nb(x.valeur), L(c, "DT neuve", "دينار جديدة"), x.nom];
  if (c.theme === "plus-cheres") return [L(c, "La plus chère", "الأغلى"), nb(x.valeur), L(c, "DT neuve", "دينار جديدة"), x.nom];
  const [marque, ...m] = c.modele.split(" "), p = prixNeuf(c.D, marque, m.join(" ")) || prixNeuf(c.D, marque + "-Benz", m.join(" "));
  if (p) return [L(c, "Et neuve ?", "وجديدة؟"), nb(p), L(c, "DT au minimum", "دينار على الأقل"), L(c, `${c.modele} neuve, prix d'entrée`, `${c.modele} جديدة، أقل سعر`)];
  const z = l[l.length - 1];
  return [L(c, `La plus récente (${z.nom})`, `الأحدث (${z.nom})`), nb(z.valeur), L(c, "DT en moyenne", "دينار في المعدل"), c.modele];
}
const uniteListe = c => c.theme === "classement" ? ANNONCES(c) : L(c, "DT", "دينار");
export function texteFait(c, f) {
  const [lab, big, mot, det] = sceneFait(c, f);
  if (f === "prix") return null;
  if (f === "avis") return L(c, `Avis de l'IA du site : ${Math.abs(c.a.ec)} % sous le prix estimé (${nb(c.a.est)} DT, d'après ${c.a.nc} annonces semblables : même modèle, 2 ans d'écart au plus, moins de 30 000 km d'écart)`,
    `رأي الذكاء الاصطناعي للموقع: ${Math.abs(c.a.ec)} % تحت السعر المقدّر (${nb(c.a.est)} دينار، حسب ${c.a.nc} إعلانات مشابهة)`);
  if (f === "neuf-modele") return L(c, `Neuve, la ${c.a.marque} ${c.a.modele} coûte au moins ${big} DT`, `جديدة، ${c.a.marque} ${c.a.modele} تبدأ من ${big} دينار`);
  if (f === "top") return L(c, `Le modèle le plus proposé cette semaine : ${det} (${big} annonces)`, `الأكثر عرضًا هذا الأسبوع: ${det} (${big} إعلان)`);
  if (f === "total") return L(c, `${big} voitures à vendre comparées cette semaine`, `${big} سيارة للبيع قارنها الموقع هذا الأسبوع`);
  return L(c, `La voiture neuve la moins chère : ${det}, ${big} DT`, `أرخص سيارة جديدة: ${det}، ${big} دينار`);
}
export function lien(c, source, date) {
  const base = SITE + (c.lg === "ar" ? "ar/" : "");
  const m = c.mode === "affaire" ? `${c.a.marque} ${c.a.modele}` : c.modele, q = m ? "modele=" + encodeURIComponent(m) + "&" : "";
  return `${base}?${q}utm_source=${source}&utm_medium=reel&utm_campaign=voiture-${date}`;
}
export const ACCROCHES = [
  ["{prix} DT pour une {m} de {annee} : bon prix ?", "{prix} دينار في {m} موديل {annee}: سوم باهي؟"],
  ["{ec} % sous le prix estimé, {lieu}.", "{ec} % تحت السعر المقدّر في {lieuar}."],
  ["La bonne affaire du jour {lieu} 🚗", "فرصة اليوم في {lieuar} 🚗"],
  ["Avant d'acheter une {modele}, regardez ce prix.", "قبل ما تشري {modele}، شوف هالسوم."],
  ["Le site a comparé {nc} annonces semblables. Résultat :", "الموقع قارن {nc} إعلانات مشابهة. النتيجة:"],
];
export function legende(c, date, reseau) {
  const ar = c.lg === "ar", D = c.D, j = (D.maj || date).split("-").reverse().join("/");
  const lignes = [];
  let acc, autre, tags;
  if (c.mode === "affaire") {
    const a = c.a, [fr, arn] = GOUV[a.gouv];
    acc = ACCROCHES[c.style % ACCROCHES.length][ar ? 1 : 0].replace("{prix}", nb(a.prix)).replace("{m}", `${a.marque} ${a.modele}`).replace("{annee}", a.annee)
      .replace("{ec}", Math.abs(a.ec)).replace("{lieu}", aFr(fr)).replace("{lieuar}", arn).replace("{modele}", a.modele).replace("{nc}", a.nc);
    const desc = [`${a.marque} ${a.modele} ${ar ? "موديل" : "de"} ${a.annee}`, a.km ? nb(a.km) + " km" : null,
      a.energie ? (ar ? { essence: "بنزين", diesel: "ديزل", hybride: "هجينة", "électrique": "كهربائية" }[a.energie] || a.energie : a.energie) : null,
      a.boite ? (ar ? { manuelle: "يدوية", automatique: "أوتوماتيك" }[a.boite] || a.boite : "boîte " + a.boite) : null].filter(Boolean).join(", ");
    lignes.push(`${desc} — ${ar ? arn : fr}${a.deleg && !ar ? " (" + a.deleg + ")" : ""}`, L(c, `Prix demandé : ${nb(a.prix)} DT`, `السوم المطلوب: ${nb(a.prix)} دينار`));
    for (const f of ["avis", c.fait]) { const t = texteFait(c, f); if (t) lignes.push(t); }
    autre = ar ? `${a.marque} ${a.modele} ${a.annee} à ${fr} : ${nb(a.prix)} DT, ${Math.abs(a.ec)} % sous le prix estimé par le site.`
      : `${a.marque} ${a.modele} ${a.annee} في ${arn}: ${nb(a.prix)} دينار، ${Math.abs(a.ec)} % تحت السعر المقدّر.`;
    tags = ["#Voiture", "#Occasion", "#Tunisie", "#سيارات", "#تونس", "#" + a.marque.replace(/[^\p{L}\p{N}]/gu, ""), "#" + fr.replace(/[^\p{L}]/gu, "")];
  } else if (c.mode === "liste") {
    const t = c.theme, u = uniteListe(c);
    acc = t === "classement" ? L(c, "Les voitures les plus proposées à la vente en Tunisie cette semaine :", "أكثر السيارات المعروضة للبيع في تونس هذا الأسبوع:")
      : t === "moins-cheres" ? L(c, "Les voitures neuves les moins chères en Tunisie (prix d'entrée) :", "أرخص السيارات الجديدة في تونس (أقل سعر):")
      : t === "plus-cheres" ? L(c, "Les voitures neuves les plus chères en Tunisie (prix d'entrée) :", "أغلى السيارات الجديدة في تونس (أقل سعر):")
      : L(c, `${c.modele} d'occasion : combien selon l'année ? Prix moyen demandé :`, `${c.modele} مستعملة: قداش حسب العام؟ معدل السوم المطلوب:`);
    c.liste.forEach((x, i) => lignes.push(`${t === "prix-annees" ? x.nom : (i + 1) + ". " + x.nom} : ${nb(x.valeur)} ${u}`));
    if (t === "prix-annees") { const f = sceneFaitListe(c); if (/neuve|جديدة/.test(f[0])) lignes.push(L(c, `Neuve : ${f[1]} DT au minimum`, `جديدة: ${f[1]} دينار على الأقل`)); }
    autre = ar ? { classement: "Les voitures les plus proposées en Tunisie cette semaine.", "moins-cheres": "Les voitures neuves les moins chères en Tunisie.",
      "plus-cheres": "Les voitures neuves les plus chères en Tunisie.", "prix-annees": `${c.modele} d'occasion : le prix année par année.` }[t]
      : { classement: "أكثر السيارات المعروضة في تونس هذا الأسبوع.", "moins-cheres": "أرخص السيارات الجديدة في تونس.",
      "plus-cheres": "أغلى السيارات الجديدة في تونس.", "prix-annees": `${c.modele} مستعملة: السعر عام بعام.` }[t];
    tags = ["#Voiture", t === "prix-annees" || t === "classement" ? "#Occasion" : "#VoitureNeuve", "#Tunisie", "#سيارات", "#تونس",
      ...(c.modele ? ["#" + c.modele.split(" ")[0].replace(/[^\p{L}\p{N}]/gu, "")] : [])];
  } else {
    acc = L(c, "Le marché de la voiture d'occasion cette semaine, en chiffres.", "سوق السيارات المستعملة هذا الأسبوع، بالأرقام.");
    for (const f of c.faits) lignes.push(texteFait(c, f));
    autre = ar ? "Le marché de l'occasion cette semaine : annonces, prix estimés et prix du neuf." : "سوق المستعمل هذا الأسبوع: إعلانات، أسعار مقدّرة وأسعار الجديد.";
    tags = ["#Voiture", "#Occasion", "#Tunisie", "#سيارات", "#تونس"];
  }
  const ou = reseau === "instagram"
    ? L(c, "Toutes les annonces, avec l'avis sur le prix : voiture.clicvia.com (lien dans la bio)", "كل الإعلانات مع رأي في السوم: voiture.clicvia.com (الرابط في البيو)")
    : (c.mode === "liste" && c.modele ? L(c, `👉 Toutes les ${c.modele} à vendre, avec l'avis sur le prix : `, `👉 كل ${c.modele} للبيع، مع رأي في السوم: `)
      : c.mode === "affaire" ? L(c, `👉 Toutes les ${c.a.marque} ${c.a.modele} à vendre, avec l'avis sur le prix : `, `👉 كل ${c.a.marque} ${c.a.modele} للبيع، مع رأي في السوم: `)
      : L(c, "👉 Les annonces du jour, avec l'avis sur le prix : ", "👉 إعلانات اليوم مع رأي في السوم: ")) + lien(c, reseau, date);
  const prudence = c.mode === "affaire" ? L(c, "Avis indicatif, calculé sur les annonces : vérifiez toujours l'état du véhicule avant d'acheter.",
    "رأي تقريبي محسوب من الإعلانات: ثبّت ديما في حالة السيارة قبل ما تشري.") : null;
  return [acc, "", L(c, `• Chiffres du ${j}`, `• أرقام يوم ${j}`), ...lignes.map(x => "• " + x), "", ou, ...(prudence ? ["", prudence] : []), "", autre, "", tags.join(" ")].join("\n");
}
export function ajouterCredit(texte, ligne) {
  const i = texte.lastIndexOf("\n\n#");
  return i < 0 ? texte + "\n\n" + ligne : texte.slice(0, i) + "\n\n" + ligne + texte.slice(i);
}
export const creditFond = f => f.type === "photo" ? `Photo : ${f.credit.auteur}, ${f.credit.licence}, Wikimedia Commons` : f.type === "carte" ? "Carte : © contributeurs OpenStreetMap" : "";
export const creditFondLegende = f => f.type === "photo" ? `Photo : ${f.credit.auteur}, ${f.credit.licence}, Wikimedia Commons (${f.credit.page})` : creditFond(f);

// ---------------------------------------------------------------- fond de la 1re image
const CENTRE_TUNISIE = [34.3, 9.6];
export function choisirPhoto(g, n, date, memoire = PORTE.lireMemoire(MEMOIRE_RESEAUX), photos = lirePhotos(), sel = lireSelection()) {
  const ph = (photos[g] || []).filter(p => reconnaissable(g, p, sel));
  const prises = new Set(memoire.filter(e => e.photo && e.date && Math.abs(ageJours(e.date, date)) <= 7).map(e => e.photo));   // pas la photo d'un autre Reel de la semaine
  const ok = ph.filter(p => !prises.has(p.url));
  return ok.length ? ok[n % ok.length] : null;
}
function carte(g, dossier, taille) {
  if (g !== "tunisie") return preparerCarte(g, dossier, ...taille);
  CENTRES.tunisie = CENTRE_TUNISIE;                            // pays entier : niveau de zoom 7
  try { return preparerCarte("tunisie", dossier, taille[0], taille[1], 7); } finally { delete CENTRES.tunisie; }
}
export function preparerFond(g, n, date, dossier, ouverture) {
  if (ouverture === "photo-ville" && g !== "tunisie") {
    const p = choisirPhoto(g, n, date);
    if (p) try { return { type: "photo", fichier: telechargerPhoto(p, dossier).split(/[\\/]/).pop(), url: p.url, credit: { auteur: p.auteur, licence: p.licence, page: p.page } }; }
    catch (e) { console.log("photo de la ville non lue (" + e.message + ") : la carte à la place"); }
  }
  const taille = ouverture === "plaque" ? [968, 1080] : [RW, 1260];
  try { return { type: "carte", ...carte(g, dossier, taille), largeur: taille[0], hauteur: taille[1] }; }
  catch (e) { console.log("carte non lue (" + e.message + ") : pas de Reel (photo de secours)"); return { type: "uni" }; }
}

// ---------------------------------------------------------------- scènes du Reel (HTML 1080 × 1920)
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// petite voiture dessinée (notre dessin, jamais une photo d'annonce)
const VOITURE = c => `<svg viewBox="0 0 64 32" width="100%" height="100%"><path d="M6 22 L10 13 Q12 9 17 9 L41 9 Q46 9 49 13 L54 18 Q60 19 60 24 L60 26 L4 26 L4 24 Q4 22 6 22 Z" fill="${c}"/><circle cx="17" cy="26" r="5" fill="${c}" stroke="#000" stroke-opacity=".25" stroke-width="2"/><circle cx="47" cy="26" r="5" fill="${c}" stroke="#000" stroke-opacity=".25" stroke-width="2"/></svg>`;
export function scenes(c, fond, ouverture, n) {
  const [fondC, fond2, accent, texte, surAccent] = PALETTES[c.style % PALETTES.length], [pLat, pAr] = POLICES[c.style % POLICES.length];
  const ar = c.lg === "ar", dir = ar ? "rtl" : "ltr", T = esc(titre(c)), credit = creditFond(fond);
  const fonts = `https://fonts.googleapis.com/css2?family=${pLat.replace(/ /g, "+")}:wght@500;700;800&family=${pAr.replace(/ /g, "+")}:wght@500;700;800&display=swap`;
  const tete = `<!doctype html><html lang="${ar ? "ar" : "fr"}" dir="${dir}"><head><meta charset="utf-8"><link rel="stylesheet" href="${fonts}"><style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${RW}px;height:${RH}px;overflow:hidden}
body{background:${fondC};color:${texte};font-family:"${ar ? pAr : pLat}","${ar ? pLat : pAr}",system-ui,sans-serif;font-weight:500;position:relative}
.marque{position:absolute;top:80px;left:80px;right:80px;display:flex;align-items:center;gap:20px;font-size:38px;font-weight:800;direction:ltr}
.marque .ic{width:92px;height:46px}
.cadre{position:absolute;overflow:hidden;background:${fond2}}
.cadre img.tu{position:absolute;width:256px;height:256px}
.cadre img.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pin{position:absolute;width:120px;height:120px;border-radius:50% 50% 50% 0;transform:translate(-50%,-100%) rotate(-45deg);background:${accent};box-shadow:0 10px 30px rgba(0,0,0,.35)}
.pin i{position:absolute;inset:26px;border-radius:50%;background:${fondC}}
.grand{font-size:100px;line-height:1.05;font-weight:800;letter-spacing:-.02em}
[dir=rtl] .grand{letter-spacing:0;line-height:1.3}
.lab{font-size:40px;font-weight:700;opacity:.9;margin-bottom:18px}
.credit{position:absolute;font-size:24px;left:70px;right:70px}
.credit span{background:${fondC};color:${texte};padding:6px 18px;border-radius:999px;opacity:.92}
.route{position:absolute;left:0;right:0;bottom:0;height:22px;background:repeating-linear-gradient(90deg,${accent} 0 90px,transparent 90px 150px)}
.centre{position:absolute;left:80px;right:80px;top:560px}
.tag{display:inline-block;background:${accent};color:${surAccent};font-size:44px;font-weight:800;padding:14px 34px;border-radius:14px}
.chiffre{font-size:250px;line-height:1;font-weight:800;letter-spacing:-.04em;margin-top:60px;white-space:nowrap}
.mot{font-size:80px;font-weight:800;color:${accent};margin-top:10px}
.det{font-size:46px;line-height:1.3;opacity:.9;margin-top:50px}
.fond-auto{position:absolute;left:${ar ? "auto" : "420px"};right:${ar ? "420px" : "auto"};top:1480px;width:760px;height:380px;opacity:.13}
</style></head><body dir="${dir}">`;
  const page = h => tete + h + "</body></html>";
  const marque = `<div class="marque"><span class="ic">${VOITURE(accent)}</span><span>voiture.clicvia.com</span></div>`;
  const tuiles = f => f.type === "carte" ? f.tuiles.map(t => `<img class="tu" src="${t.src}" style="left:${t.x}px;top:${t.y}px" alt="">`).join("") + `<div class="pin" style="left:${f.largeur / 2}px;top:${f.hauteur / 2 + 60}px"><i></i></div>`
    : f.type === "photo" ? `<img class="ph" src="${esc(f.fichier)}" alt="">` : "";
  const lab = esc(etiquette(c));
  let ouv;
  if (ouverture === "plaque") ouv = `<style>.cadre{left:56px;right:56px;top:220px;height:1080px;border-radius:40px}
.plaque{position:absolute;left:70px;right:70px;top:1180px;background:#111;color:#fff;border:10px solid #fff;outline:6px solid #111;border-radius:26px;padding:40px 44px}
.plaque .lab{color:#F2B544}</style>${marque}<div class="cadre">${tuiles(fond)}</div>
<div class="plaque"><div class="lab">${lab}</div><div class="grand">${T}</div></div><div class="credit" style="bottom:60px"><span>${esc(credit)}</span></div><div class="route"></div>`;
  else if (ouverture === "photo-ville") ouv = `<style>.cadre{left:0;right:0;top:0;height:1150px;clip-path:polygon(0 0,100% 0,100% 88%,0 100%)}
.bas{position:absolute;left:80px;right:80px;top:1180px}</style><div class="cadre">${tuiles(fond)}</div><div class="credit" style="top:60px"><span>${esc(credit)}</span></div>
<div class="bas"><span class="tag">${lab}</span><div class="grand" style="margin-top:36px">${T}</div></div><div class="route"></div>`;
  else ouv = `<style>.cadre{left:0;right:0;top:0;height:1260px}
.bande{position:absolute;left:0;right:0;top:1180px;bottom:0;background:${fondC};border-top:16px solid ${accent};padding:60px 80px}</style>
<div class="cadre">${tuiles(fond)}</div><div class="credit" style="top:60px"><span>${esc(credit)}</span></div>
<div class="bande"><div class="lab">${lab}</div><div class="grand">${T}</div></div>`;
  const fin = () => page(`${marque}<div class="centre" style="top:620px"><div class="grand" style="font-size:112px">${esc(L(c, "Comparez avant d'acheter", "قارن قبل ما تشري"))}</div>
<div style="margin-top:60px"><span class="tag" style="font-size:52px;direction:ltr">voiture.clicvia.com</span></div>
<div class="det">${esc(L(c, "annonces · avis sur le prix · prix du neuf", "إعلانات · رأي في السوم · أسعار الجديد"))}</div></div>
<div class="credit" style="bottom:80px"><span>${esc(credit)}</span></div><div class="route"></div>`);
  if (c.mode === "liste") {               // la LISTE (une seule information : un classement en barres, § 59.5), puis le grand chiffre phare
    const max = Math.max(...c.liste.map(x => x.valeur)), u = uniteListe(c);
    const lignes = c.liste.map((x, i) => `<div class="rg"><div class="rg-n">${c.theme === "prix-annees" ? "" : `<b>${i + 1}</b>`}${esc(x.nom)}</div>
<div class="rg-b"><i style="width:${Math.max(16, Math.round(100 * x.valeur / max))}%"></i><span>${esc(nb(x.valeur))} ${esc(u)}</span></div></div>`).join("");
    const liste = page(`<style>.rg{margin-bottom:46px}.rg-n{font-size:54px;font-weight:800;margin-bottom:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rg-n b{display:inline-block;min-width:76px;color:${accent}}.rg-b{position:relative;height:88px;background:${fond2};border-radius:18px;overflow:hidden}
.rg-b i{position:absolute;top:0;bottom:0;${ar ? "right" : "left"}:0;background:${accent};border-radius:18px}
.rg-b span{position:absolute;top:0;bottom:0;${ar ? "right" : "left"}:28px;display:flex;align-items:center;font-size:46px;font-weight:800;color:${surAccent};direction:ltr;
text-shadow:0 0 12px ${accent}}</style>${marque}<div class="centre" style="top:300px"><span class="tag">${lab}</span>
<div class="grand" style="font-size:76px;margin:40px 0 60px">${T}</div>${lignes}</div><div class="route"></div>`);
    const [l, big, mot, det] = sceneFaitListe(c), taille = big.length > 8 ? 190 : 250;
    const phare = page(`${marque}<div class="centre"><span class="tag">${esc(l)}</span><div class="chiffre" style="font-size:${taille}px">${esc(big)}</div>
<div class="mot">${esc(mot)}</div><div class="det">${esc(det)}</div></div><div class="fond-auto">${VOITURE(accent)}</div><div class="route"></div>`);
    return [[2.8, page(ouv), "ouverture"], [5.2, liste, "liste"], [2.6, phare, "phare"], [2.8, fin(), "fin"]];
  }
  const faits = c.mode === "affaire" ? ["prix", "avis", c.fait].filter(Boolean) : c.faits;
  const ordres = [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 0, 1], [1, 2, 0], [2, 1, 0]];
  const ordre = ordres[n % ordres.length].filter(i => i < faits.length);
  const milieu = ordre.map(i => {
    const [l, big, mot, det] = sceneFait(c, faits[i]), taille = big.length > 8 ? 190 : 250;
    return [2.6, page(`${marque}<div class="centre"><span class="tag">${esc(l)}</span><div class="chiffre" style="font-size:${taille}px">${esc(big)}</div>
<div class="mot">${esc(mot)}</div><div class="det">${esc(det)}</div></div><div class="fond-auto">${VOITURE(accent)}</div><div class="route"></div>`), faits[i]];
  });
  return [[2.8, page(ouv), "ouverture"], ...milieu, [2.8, fin(), "fin"]];
}

export function etiquette(c) {
  if (c.mode === "affaire") return L(c, "Avis de prix du jour", "رأي السوم لليوم");
  if (c.mode !== "liste") return L(c, "Le marché de la semaine", "سوق الأسبوع");
  return c.theme === "classement" ? L(c, "Le classement de la semaine", "ترتيب الأسبوع") : c.theme === "prix-annees" ? L(c, "Prix d'occasion", "أسعار المستعمل")
    : L(c, "Prix du neuf", "أسعار الجديد");
}

// ---------------------------------------------------------------- photo de secours (1080 × 1350, notre propre mise en page, aucune image extérieure)
export function htmlPhoto(c) {
  const [fondC, fond2, accent, texte, surAccent] = PALETTES[c.style % PALETTES.length], [pLat, pAr] = POLICES[c.style % POLICES.length];
  const ar = c.lg === "ar", fonts = `https://fonts.googleapis.com/css2?family=${pLat.replace(/ /g, "+")}:wght@500;800&family=${pAr.replace(/ /g, "+")}:wght@500;800&display=swap`;
  const lignes = c.mode === "affaire" ? ["prix", "avis", c.fait].filter(Boolean).map(f => sceneFait(c, f))
    : c.mode === "liste" ? c.liste.slice(0, 4).map((x, i) => [c.theme === "prix-annees" ? x.nom : `${i + 1}. ${x.nom}`, nb(x.valeur), uniteListe(c)]) : c.faits.map(f => sceneFait(c, f));
  return `<!doctype html><html lang="${ar ? "ar" : "fr"}" dir="${ar ? "rtl" : "ltr"}"><head><meta charset="utf-8"><link rel="stylesheet" href="${fonts}"><style>
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${PW}px;height:${PH}px;overflow:hidden}
body{background:${fondC};color:${texte};font-family:"${ar ? pAr : pLat}","${ar ? pLat : pAr}",sans-serif;padding:90px 80px;position:relative}
h1{font-size:76px;line-height:1.1;font-weight:800;margin:30px 0 50px}.tag{display:inline-block;background:${accent};color:${surAccent};font-size:36px;font-weight:800;padding:10px 28px;border-radius:12px}
.l{background:${fond2};border-radius:28px;padding:30px 40px;margin-bottom:24px}.l .a{font-size:32px;opacity:.85}.l .b{font-size:72px;font-weight:800}.l .b small{font-size:36px;color:${accent};margin:0 12px}
.pied{position:absolute;left:80px;right:80px;bottom:70px;font-size:40px;font-weight:800;color:${accent};direction:ltr;text-align:center}
.route{position:absolute;left:0;right:0;bottom:0;height:18px;background:repeating-linear-gradient(90deg,${accent} 0 90px,transparent 90px 150px)}
</style></head><body><span class="tag">${esc(c.mode === "affaire" ? L(c, "Bonne affaire du jour", "فرصة اليوم") : etiquette(c))}</span>
<h1>${esc(titre(c))}</h1>${lignes.map(([l, b, m]) => `<div class="l"><div class="a">${esc(l)}</div><div class="b">${esc(b)}<small>${esc(m)}</small></div></div>`).join("")}
<div class="pied">voiture.clicvia.com</div><div class="route"></div></body></html>`;
}

// ---------------------------------------------------------------- images et vidéo
export function navigateur() { return process.env.NAVIGATEUR && existsSync(process.env.NAVIGATEUR) ? process.env.NAVIGATEUR : navigateurMonagent(); }
export function capture(fichierHtml, sortiePng, w, h) {
  const nav = navigateur();
  if (!nav) throw new Error("Chrome introuvable (variable NAVIGATEUR)");
  spawnSync(nav, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-sandbox", "--allow-file-access-from-files", "--force-device-scale-factor=1",
    `--window-size=${w},${h + 160}`, "--virtual-time-budget=10000", `--screenshot=${sortiePng}`, pathToFileURL(fichierHtml).href], { timeout: 120000 });
  // Chrome sous Windows rend la main avant d'avoir fini d'écrire le fichier (essai du 03/12/2026) : attendre que sa taille ne bouge plus
  for (let i = 0, avant = -1; i < 40; i++) {
    const t = existsSync(sortiePng) ? statSync(sortiePng).size : 0;
    if (t > 10000 && t === avant) break;
    avant = t; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  if (!existsSync(sortiePng) || statSync(sortiePng).size < 10000) throw new Error("image non fabriquée : " + fichierHtml);
  // VO_PNG_PIL=1 (essai sur le PC seulement) : le ffmpeg 6.1 du PC ne lit pas certains PNG de Chrome (« inflate error -3 ») : PNG réécrit par Pillow
  if (process.env.VO_PNG_PIL === "1") spawnSync("python", ["-c", `from PIL import Image; Image.open(${JSON.stringify(sortiePng)}).save(${JSON.stringify(sortiePng)})`]);
  return sortiePng;
}
export function commandeReel(pngs, durees, n, mp4, musique, ff = process.env.FFMPEG || "ffmpeg") {
  const T = 0.4, total = durees.reduce((a, b) => a + b, 0) - T * (durees.length - 1);
  const args = [ff, "-y", "-loglevel", "error"];
  pngs.forEach((p, i) => args.push("-loop", "1", "-t", String(durees[i] + T), "-i", p));
  args.push("-stream_loop", "-1", "-i", musique);
  const f = pngs.map((p, i) => `[${i}:v]crop=${RW}:${RH}:0:0,fps=30,setsar=1,format=yuv420p[s${i}]`);
  let prec = "s0", off = 0;
  for (let i = 1; i < pngs.length; i++) {
    off += durees[i - 1] - T;
    const out = i === pngs.length - 1 ? "v" : "x" + i;
    f.push(`[${prec}][s${i}]xfade=transition=${TRANSITIONS[(n + i) % TRANSITIONS.length]}:duration=${T}:offset=${off.toFixed(2)}[${out}]`);
    prec = out;
  }
  f.push(`[${pngs.length}:a]afade=t=in:d=0.6,afade=t=out:st=${(total - 1.3).toFixed(2)}:d=1.3,volume=0.8[a]`);
  const video = process.env.VCODEC === "mpeg4" ? ["-c:v", "mpeg4", "-q:v", "3"] : ["-c:v", "libx264", "-preset", "medium", "-crf", "21"];   // mpeg4 : essai sur un PC sans libx264
  args.push("-filter_complex", f.join(";"), "-map", "[v]", "-map", "[a]", ...video, "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart", "-t", total.toFixed(2), mp4);
  return args;
}
export function fabriquerReel(c, n, date, histo, base, travail, musique) {
  const g = c.mode === "affaire" ? c.a.gouv : "tunisie";
  let ouverture = OUVERTURES.includes(process.env.VO_OUVERTURE) ? process.env.VO_OUVERTURE : choisirOuverture(n, histo);   // VO_OUVERTURE : essai seulement
  if (g === "tunisie" && ouverture === "photo-ville") ouverture = "carte-repere";
  const fond = preparerFond(g, n, date, travail, ouverture);
  if (fond.type === "uni") throw new Error("ni carte ni photo pour la 1re image");
  if (ouverture === "photo-ville" && fond.type === "carte") ouverture = "carte-repere";
  const S = scenes(c, fond, ouverture, n);
  for (const [, h] of S) { const m = concurrent(h); if (m) throw new Error("nom d'un autre site dans le Reel : " + m); }
  const pngs = S.map(([, h], i) => { const f = join(travail, `scene${i}.html`); writeFileSync(f, h); return capture(f, join(travail, `scene${i}.png`), RW, RH); });
  const cov = base + "-couverture.jpg";
  const cv = spawnSync(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-i", pngs[0], "-vf", `crop=${RW}:${RH}:0:0`, "-q:v", "3", cov]);
  if (cv.status !== 0) throw new Error("couverture non fabriquée — " + String(cv.stderr || cv.error || "").slice(-300));
  const [ff, ...args] = commandeReel(pngs, S.map(x => x[0]), n, base + ".mp4", MUSIQUES.fichierDe(musique));
  const r = spawnSync(ff, args, { timeout: 300000 });
  if (r.status !== 0 || !existsSync(base + ".mp4") || statSync(base + ".mp4").size < 50000) throw new Error("vidéo non fabriquée — " + String(r.stderr || r.error || "").slice(-300));
  return { ouverture, fond, scenes: S.map(x => x[2]), pngs, couverture: cov, images: S.map(([, h]) => ({ infos: (h.match(/class="chiffre"/g) || []).length })) };
}

// ---------------------------------------------------------------- fabrication
export function contenuDuJour(D, date, histo) {
  const n = numeroDuJour(date), style = choisirStyle(n, histo), lg = n % 2 === 0 ? "fr" : "ar";
  const veille = histo[0] && (histo[0].theme || histo[0].mode), k = n % THEMES.length, tour = THEMES.slice(k).concat(THEMES.slice(0, k));
  for (const t of [...tour.filter(t => t !== veille), ...tour.filter(t => t === veille)]) {
    const c = contenuTheme(t, D, histo, { lg, style, n });
    if (c) return c;
  }
  const faits = ["top", "total", "neuf-moins-cher"].filter(f => faitsDuJour(D, null, 0).includes(f));
  if (!faits.includes("top")) return null;
  return { mode: "marche", lg, style, n, D, faits };
}
export function fabriquer(date, D, dossier = DOSSIER) {
  const memoire = lireMemoire(), histo = memoire.posts;
  if (histo[0] && histo[0].date === date && histo[0].fb) { console.log("déjà publié aujourd'hui : rien à faire"); return null; }
  if (ageJours(D.maj, date) > 2) { console.log(`::warning::données du site voiture du ${D.maj} (plus de 2 jours) : pas de publication avec des chiffres périmés (robot annonces.yml du site ?)`); return null; }
  const c = contenuDuJour(D, date, histo.filter(x => x.date !== date));
  if (!c) { console.log("::warning::ni bonne affaire sûre ni chiffres du marché aujourd'hui : pas de publication"); return null; }
  const n = c.n, style = c.style, memo = PORTE.lireMemoire(MEMOIRE_RESEAUX);
  mkdirSync(dossier, { recursive: true });
  const base = join(dossier, date);
  writeFileSync(base + ".html", htmlPhoto(c));
  capture(base + ".html", base + ".png", PW, PH);
  enJpeg(base + ".png", base + ".jpg");
  rmSync(base + ".png", { force: true });
  let musique = null;
  try { musique = MUSIQUES.choisirMusique({ site: "voiture", date, n, memoire: memo, vues: PORTE.lireVues(MEMOIRE_RESEAUX), exclure: { date, creneau: "jour" } }); }
  catch (e) { console.log("choix de la musique impossible (" + e.message + ")"); }
  console.log("musique : " + (musique ? `${musique.titre} (${musique.raison})` : "aucune : pas de Reel"));
  const textes = { facebook: legende(c, date, "facebook"), instagram: legende(c, date, "instagram") };
  for (const t of [textes.facebook, textes.instagram, htmlPhoto(c)]) { const m = concurrent(t); if (m) throw new Error("nom d'un autre site dans la publication : " + m); }
  const sansCredit = { ...textes };
  let reel = null;
  const travail = mkdtempSync(join(tmpdir(), "voiture-reel-"));
  try { if (musique) { reel = fabriquerReel(c, n, date, histo, base, travail, musique); console.log(`Reel du jour : ${base}.mp4 (${reel.ouverture}, fond ${reel.fond.type}, scènes ${reel.scenes.join(" > ")})`); } }
  catch (e) { console.log("Reel non fabriqué (" + e.message + ") : la PHOTO sera publiée"); reel = null; }
  finally { if (process.env.VO_GARDER_SCENES && reel) for (const [i, p] of reel.pngs.entries()) try { writeFileSync(`${base}-scene${i}.png`, readFileSync(p)); } catch (e) { /* essai seulement */ }
    rmSync(travail, { recursive: true, force: true }); }
  if (reel) for (const k of ["facebook", "instagram"]) textes[k] = ajouterCredit(ajouterCredit(textes[k], creditFondLegende(reel.fond)), MUSIQUES.creditLegende(musique));
  const g = c.mode === "affaire" ? c.a.gouv : "tunisie";
  const porteBase = { robot: "voiture-post", site: "voiture", date, creneau: "jour", lieu: g, noms_lieu: nomsLieu(g) };
  let porteReel = null;
  if (reel) {
    porteReel = { ...porteBase, genre: "reel", titre: titre(c), images: reel.images, mise: reel.ouverture,
      fond: { type: reel.fond.type, ...(reel.fond.url ? { photo: reel.fond.url } : {}), ...(reel.fond.credit ? { credit: reel.fond.credit } : {}) }, photo: reel.fond.url || null };
    const v = PORTE.verifier({ ...porteReel, etape: "fabrication", textes: [textes.facebook, textes.instagram] }, memo);
    if (!v.ok) {
      console.log("Reel REFUSÉ par la porte (§ 59.7) : " + v.refus.map(x => x.message).join(" ; ") + " — la PHOTO sera publiée");
      for (const f of [base + ".mp4", base + "-couverture.jpg"]) rmSync(f, { force: true });
      reel = null; porteReel = null; Object.assign(textes, sansCredit);
    }
  }
  const portePhoto = { ...porteBase, genre: "photo", mise: "fiche", fond: { type: "maison" } };
  const vp = PORTE.verifier({ ...portePhoto, etape: "fabrication", textes: [textes.facebook, textes.instagram] }, memo);
  if (!vp.ok) throw new Error("publication refusée par la porte (§ 59.7) : " + vp.refus.map(x => x.message).join(" ; "));
  writeFileSync(base + ".txt", textes.facebook + "\n\n=== Instagram ===\n" + textes.instagram, "utf8");
  const post = { date, style, langue: c.lg, mode: c.mode, palette: style % PALETTES.length, police: POLICES[style % POLICES.length][0], image: date + ".jpg", g,
    ...(c.mode === "affaire" ? { theme: "affaire", id: c.a.id, modele: `${c.a.marque} ${c.a.modele}`, prix: c.a.prix, ec: c.a.ec, fait: c.fait }
      : c.mode === "liste" ? { theme: c.theme, ...(c.modele ? { modele: c.modele } : {}), liste: c.liste.map(x => x.nom) } : { faits: c.faits }),
    accroche: textes.facebook.split("\n")[0],
    ...(reel ? { ouverture: reel.ouverture, fond: reel.fond.type, scenes: reel.scenes, couverture: date + "-couverture.jpg", musique: musique.id, ...(reel.fond.url ? { photo: reel.fond.url } : {}) } : {}),
    porte: porteReel || portePhoto };
  if (!process.env.VO_SORTIE) {
    memoire.posts = [post, ...histo.filter(x => x.date !== date)].slice(0, 400);
    mkdirSync(dirname(MEMOIRE), { recursive: true });
    writeFileSync(MEMOIRE, JSON.stringify(memoire, null, 0) + "\n");
  }
  console.log(`Jour ${n} — ${c.mode} / ${c.lg} / palette ${style % PALETTES.length} / ${POLICES[style % POLICES.length][0]} / ${reel ? reel.ouverture : "photo"} — ${titre(c)}\n---\n${textes.facebook}\n---`);
  return post;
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
const pageEtJeton = () => [process.env.VOITURE_FB_PAGE_ID || process.env.FB_PAGE_ID, process.env.VOITURE_FB_PAGE_TOKEN || process.env.FB_PAGE_TOKEN];
async function examinerJeton() {
  const [page, jeton] = pageEtJeton();
  if (!page || !jeton) throw new Error("secrets FB_PAGE_ID / FB_PAGE_TOKEN absents : rien n'est publié");
  const j = await PORTE.examinerJeton(jeton);
  console.log(`jeton : durable ${j.durable}, valide ${j.valide}${j.acces_donnees ? ", accès aux données jusqu'au " + j.acces_donnees : ""} (page ${process.env.VOITURE_FB_PAGE_ID ? "propre au site voiture" : "Clicvia"})`);
  if (process.env.VERIFIER === "1") {
    try {
      const p = await api("GET", `${page}?fields=name,instagram_business_account{id,username}`, jeton), ig = p.instagram_business_account || {};
      console.log(`page : ${p.name} ; Instagram relié : @${ig.username || "aucun"} (numéro ${ig.id || "-"}) ; secret VOITURE_IG_USER_ID : ${process.env.VOITURE_IG_USER_ID ? "posé" : "absent"}`);
    } catch (e) { console.log("lecture de la page impossible : " + e.message); }
  }
  return j;
}
async function publierReelFacebook(page, jeton, video, texte) {
  const debut = await api("POST", `${page}/video_reels`, jeton, { upload_phase: "start" });
  const corps = readFileSync(video);
  const r = await fetch(debut.upload_url, { method: "POST", body: corps, headers: { Authorization: "OAuth " + jeton, offset: "0", file_size: String(corps.length) } });
  if (!r.ok) throw new Error(`envoi de la vidéo refusé (${r.status})`);
  const fin = await api("POST", `${page}/video_reels`, jeton, { upload_phase: "finish", video_id: debut.video_id, video_state: "PUBLISHED", description: texte });
  if (!fin.success) throw new Error("Reel non publié — " + JSON.stringify(fin).slice(0, 200));
  console.log("Publié sur Facebook (Reel) : https://www.facebook.com/reel/" + debut.video_id);
  return "https://www.facebook.com/reel/" + debut.video_id;
}
async function publierFacebook(imageUrl, texte, repere, video) {
  const [page, jeton] = pageEtJeton();
  try {
    const recents = (await api("GET", `${page}/feed?fields=message&limit=25`, jeton)).data || [];
    if (recents.some(x => (x.message || "").includes(repere))) { console.log("Facebook : déjà publié (relance tardive de GitHub)"); return "déjà publiée"; }
  } catch (e) { console.log("Facebook : lecture des dernières publications impossible (" + e.message + ") — contrôle des doublons sauté"); }
  if (video && existsSync(video)) {
    try { return await publierReelFacebook(page, jeton, video, texte); }
    catch (e) { console.log("Facebook : Reel non publié (" + e.message + ") — la PHOTO est publiée à la place"); }
  }
  const r = await api("POST", `${page}/photos`, jeton, { url: imageUrl, message: texte });
  console.log("Publié sur Facebook (photo) : https://www.facebook.com/" + (r.post_id || r.id));
  return "https://www.facebook.com/" + (r.post_id || r.id);
}
async function publierInstagram(imageUrl, texte, video, couverture) {
  const ig = process.env.VOITURE_IG_USER_ID, jeton = pageEtJeton()[1];
  if (!ig) { console.log("Instagram : pas encore de compte propre au site voiture (secret VOITURE_IG_USER_ID, geste d'Ahmed VO.PUB) — Facebook seulement."); return null; }
  const attendre = async (id, fois, pause) => {
    for (let i = 0; i < fois; i++) {
      const e = await api("GET", `${id}?fields=status_code,status`, jeton);
      if (e.status_code === "FINISHED") return;
      if (e.status_code === "ERROR" || e.status_code === "EXPIRED") throw new Error("Instagram a refusé le média — " + e.status);
      await new Promise(x => setTimeout(x, pause));
    }
    throw new Error("média toujours en préparation chez Instagram");
  };
  let cont = null;
  if (video && existsSync(video)) {
    try {
      cont = await api("POST", `${ig}/media`, jeton, { media_type: "REELS", upload_type: "resumable", caption: texte, share_to_feed: "true", cover_url: couverture });
      const corps = readFileSync(video);
      const r = await fetch(cont.uri, { method: "POST", body: corps, headers: { Authorization: "OAuth " + jeton, offset: "0", file_size: String(corps.length) } });
      if (!r.ok) throw new Error(`envoi de la vidéo refusé (${r.status})`);
      await attendre(cont.id, 48, 10000);
    } catch (e) { console.log("Instagram : Reel non publié (" + e.message + ") — la PHOTO est publiée à la place"); cont = null; }
  }
  if (!cont) { cont = await api("POST", `${ig}/media`, jeton, { image_url: imageUrl, caption: texte }); await attendre(cont.id, 30, 5000); }
  const pub = await api("POST", `${ig}/media_publish`, jeton, { creation_id: cont.id });
  const l = (await api("GET", `${pub.id}?fields=permalink`, jeton)).permalink || pub.id;
  console.log("Publié sur Instagram : " + l);
  return l;
}
export function noterCommune(post, pub, dossier = MEMOIRE_RESEAUX) {
  const vrai = l => l && /^https?:/.test(l), r = {};
  if (vrai(post.fb)) r.facebook = { lien: post.fb, ...((post.fb.match(/reel\/(\d+)/) || [])[1] ? { id: post.fb.match(/reel\/(\d+)/)[1] } : {}) };
  if (vrai(post.ig)) r.instagram = { lien: post.ig };
  if (!Object.keys(r).length) return null;
  const reel = pub.genre === "reel";
  return PORTE.noter(dossier, "voiture-post", { date: post.date, creneau: "jour", heure: new Date().toISOString(), site: "voiture", genre: reel ? "reel" : "photo",
    lieu: post.g, mise: pub.mise, format: pub.mise, style: post.style, fond: (pub.fond || {}).type, ...(reel && pub.photo ? { photo: pub.photo } : {}),
    ...(reel && post.musique ? { musique: post.musique } : {}), accroche: post.accroche, reseaux: r });
}
async function publier(date) {
  const memoire = lireMemoire(), post = memoire.posts.find(x => x.date === date);
  if (!post) { console.log("rien à publier pour " + date + " (rien de fabriqué : voir l'étape précédente)"); return; }
  if (post.fb) { console.log("déjà publié : " + post.fb); return; }
  const textes = readFileSync(join(DOSSIER, date + ".txt"), "utf8").split("\n\n=== Instagram ===\n");
  const imageUrl = HOTE_IMAGES + post.image, video = join(DOSSIER, date + ".mp4");
  const jeton = await examinerJeton();
  const pt = post.porte, enReel = pt.genre === "reel" && existsSync(video);
  const pub = { ...pt, ...(enReel ? {} : { genre: "photo", mise: "fiche", fond: { type: "maison" } }), etape: "publication", heure: new Date().toISOString(),
    programme: process.env.GITHUB_EVENT_NAME === "schedule" || !!process.env.REVEIL, textes: enReel ? textes : textes, jeton };
  const v = PORTE.verifier(pub, PORTE.lireMemoire(MEMOIRE_RESEAUX).filter(e => !(e.robot === "voiture-post" && e.date === date)));
  if (!v.ok && v.refus.every(x => x.souple)) { console.log("Pas de publication (porte, § 59.7) : " + v.refus.map(x => x.message).join(" ; ")); return; }
  if (!v.ok) throw new Error("publication refusée par la porte (§ 59.7) : " + v.refus.map(x => x.message).join(" ; "));
  if (!(await attendreEnLigne(imageUrl))) throw new Error("image toujours pas en ligne sur clicvia.com après 8 minutes : " + imageUrl);
  const couverture = post.couverture && existsSync(join(DOSSIER, post.couverture)) ? HOTE_IMAGES + post.couverture : imageUrl;
  if (couverture !== imageUrl && !(await attendreEnLigne(couverture, 4))) console.log("couverture pas encore en ligne");
  post.fb = await publierFacebook(imageUrl, textes[0], `voiture-${date}`, enReel ? video : null);
  try { post.ig = await publierInstagram(imageUrl, textes[1], enReel ? video : null, couverture); } catch (e) { console.log("ÉCHEC Instagram : " + e.message); post.ig_erreur = e.message; }
  writeFileSync(MEMOIRE, JSON.stringify(memoire, null, 0) + "\n");
  noterCommune(post, pub);
}

async function main() {
  const date = process.env.JOUR || new Date().toISOString().slice(0, 10);
  const phase = process.env.PHASE || "fabriquer";
  if (process.env.VERIFIER === "1") { await examinerJeton(); console.log("Vérification terminée, rien n'est publié."); return; }
  if (phase === "fabriquer") { fabriquer(date, chargerDonnees()); if (process.env.ESSAI === "1") console.log("ESSAI : rien n'est publié."); }
  else if (phase === "publier") await publier(date);
  else throw new Error("PHASE inconnue : " + phase);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main().catch(e => { console.log("ÉCHEC : " + e.message); process.exit(1); });
