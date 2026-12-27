// CONTRÔLE SEO de TOUS les sites clicvia.com, en ligne (08/11/2026, plan SEO d'Ahmed en 7 phases appliqué à tous les sites).
//   node "outils visibilite/controle_seo.mjs" [site ...]      (sans argument : tous les sites de controle.mjs + sous-domaines trouvés)
// Phase 1 (technique) et phase 2 (pages) du plan, mesurées comme Google les voit, sur un échantillon de pages du plan du site :
//   page en 200 · lang écrit · UN seul H1 · titre présent, propre à la page, 15 à 70 caractères · description présente, propre, 50 à 170 ·
//   canonical = la page elle-même · hreflang vers des pages qui existent · pas de noindex dans le plan du site · aucun niveau de titre sauté ·
//   pas deux langues mêlées dans une page (spans data-l="fr" ET data-l="ar" hors cartes) · photos avec ALT · texte utile (≥ 300 caractères
//   hors menus) · plan du site avec des dates (lastmod) · liens internes sans redirection ni 404 (§ 72, 27/11/2026) · textes cachés
//   (titres SVG, alt, aria-label, title, meta) dans la langue de la page (§ 73, 28/11/2026). Sortie : un bloc par site, « DÉFAUTS n » ; code 1 s'il y a un défaut.
import "./ua_clicvia.mjs";   // nos contrôles se présentent « clicvia » (bouclier anti-robots, 02/12/2026)
import { LIMITE } from "./regulateur.mjs";
import { pathToFileURL } from "url";   // 10/12/2026 : limite de vitesse § 81 respectée ; un 429 qui reste = « limite de vitesse », jamais un défaut SEO
const SITES_PAR_DEFAUT = ["", "prix-eau", "eau", "mosquees", "concours", "tendances", "documents", "code", "voiture", "outils", "appels-offres",
  "pros", "auto-ecoles", "avocats", "comptables", "mariage", "comptes", "conferences", "immobilier", "message", "monagent", "data"];
const MAX_PAGES = +(process.env.MAX_PAGES || 40);
const lire = async (u) => { try { const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(30000) }); return { s: r.status, t: await r.text() }; } catch (e) { return { s: 0, t: "" }; } };
const txt = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const attr = (h, re) => { const m = re.exec(h); return m ? m[1].replace(/&amp;/g, "&").replace(/&#39;|&#x27;|&apos;/g, "’").replace(/&quot;/g, '"').trim() : ""; };
// § 73 (28/11/2026, Ahmed : « une page = une seule langue, y compris les textes cachés : titres des cartes SVG, alt des images,
// aria-label, title, descriptions ») : immobilier.clicvia.com avait « <title>Tunis : 18132 annonces · تونس: 18132</title> » dans la carte
// de secours de ses pages FRANÇAISES. Textes cachés lus : <title> (page et dessins SVG), alt, aria-label, title, placeholder, meta
// description / og:title / og:description / og:image:alt / twitter. Exceptions (voulues, pas des défauts) : élément marqué lang="ar"
// (ou de la langue de la page arabe), bouton / lien de langue (class langue-btn…, hreflang, lien vers ar/ ou ?lang=ar). Le verset arabe
// affiché sur les pages françaises de Prix des Eaux est un texte VISIBLE : non lu ici. Page arabe : seulement une PHRASE française
// (au moins 3 mots dont un petit mot français) : les noms propres en lettres latines (La Marsa, Century 21) sont permis.
const ARABE = /[\u0600-\u06FF]/;
const PETITS_MOTS_FR = /^(le|la|les|des|du|de|une|un|pour|avec|sur|dans|ou|et|au|aux|vos|votre|voir|par|est|en)$/i;
const phraseFrancaise = v => { const t = v.replace(/&[a-z#0-9]+;/gi, " "); if (ARABE.test(t)) return false;
  const mots = t.match(/[A-Za-zÀ-ÿ’']{2,}/g) || []; return mots.length >= 3 && mots.some(w => PETITS_MOTS_FR.test(w)) && /[a-zàâçéèêëîïôûù]{3}/.test(t); };
function textesCaches(h) {
  const out = [], sans = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "");
  for (const m of sans.matchAll(/<title\b([^>]*)>([^<]*)<\/title>/g)) if (!/\blang="/.test(m[1])) out.push(["title", m[2]]);
  for (const m of sans.matchAll(/<[a-zA-Z][^<>]*>/g)) { const b = m[0];
    if (/\slang="/.test(b) && !/^<html\b/i.test(b)) continue;                                    // élément marqué dans sa langue
    if (/class="[^"]*\b(?:langue-btn|lang-btn|btn-langue|langues?)\b|\shreflang=|data-autre-langue|href="[^"]*(?:(?:^|\/)ar\/|[?&]lang=)/.test(b)) continue;   // bouton de langue
    for (const a of b.matchAll(/\s(alt|aria-label|title|placeholder)="([^"]*)"/g)) out.push([a[1], a[2]]);
    if (/^<meta\b/.test(b) && /(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"/.test(b)) {
      const c = b.match(/\scontent="([^"]*)"/); if (c) out.push(["meta", c[1]]); } }
  return out;
}
function langueCachee(h, lang) {
  if (/^(ur|fa|ps|ku|sd|ug)\b/.test(lang)) return "";          // ourdou, persan… : écrits en lettres arabes, rien à comparer ici
  const ar = /^ar\b/.test(lang);
  // Exceptions (28/11/2026, faux défauts vus au 1er passage) : texte entre guillemets (mot cherché : tendances.clicvia.com/en/mot/الشروق/) ;
  // titre ou description qui reprend un texte VISIBLE de la page (nom officiel d'un grade ou d'un organisme écrit en arabe par la source,
  // concours.clicvia.com/concours/<n°>/ : contenu affiché, pas une traduction cachée)
  const visible = txt((h.match(/<body\b[\s\S]*$/) || [""])[0]);
  for (const [k, v0] of textesCaches(h)) {
    const v = v0.replace(/“[^”]*”|«[^»]*»|"[^"]*"/g, " ");
    if (ar ? phraseFrancaise(v) : ARABE.test(v)) {
      if (!ar && (k === "title" || k === "meta") && (v.match(/[\u0600-\u06FF][\u0600-\u06FF\s]*[\u0600-\u06FF]/g) || []).every(x => visible.includes(x.trim()))) continue;
      return `${k} « ${v0.replace(/\s+/g, " ").slice(0, 60)} »`;
    }
  }
  return "";
}
// Données structurées (20/12/2026, alerte Search Console « Champ "license" manquant » sur data.clicvia.com) : JSON-LD illisible,
// ou « Dataset » sans license (JSON-LD, même dans @graph ou une liste, et microdonnées itemtype=schema.org/Dataset). Exporté pour le test.
export function defautsDonneesStructurees(h) {
  const out = [];
  const estDataset = n => n && [].concat(n["@type"] || []).includes("Dataset");
  const parcourir = n => { if (Array.isArray(n)) return n.forEach(parcourir); if (!n || typeof n !== "object") return;
    if (estDataset(n) && !n.license) out.push("Dataset sans « license » (§ 72.9)"); for (const k of Object.keys(n)) if (typeof n[k] === "object") parcourir(n[k]); };
  for (const m of h.matchAll(/<script[^>]*type="?application\/ld\+json"?[^>]*>([\s\S]*?)<\/script>/g)) {
    try { parcourir(JSON.parse(m[1])); } catch { out.push("JSON-LD illisible (données structurées ignorées par Google)"); } }
  for (const m of h.matchAll(/<(\w+)\b[^>]*itemtype="https?:\/\/schema\.org\/Dataset"[^>]*>/g)) {
    const fin = h.indexOf("</" + m[1] + ">", m.index), bloc = h.slice(m.index, fin < 0 ? undefined : fin);
    if (!/itemprop="license"/.test(bloc)) out.push("Dataset (microdonnées) sans « license » (§ 72.9)"); }
  return out;
}
// Adresse de départ des liens relatifs : <base href> de la page s'il existe (exporté pour test_controle_seo.mjs)
export function baseDe(h, u) {
  const m = /<base\b[^>]*\shref="([^"]+)"/i.exec(h.replace(/<script[\s\S]*?<\/script>/g, ""));
  try { return m ? new URL(m[1].replace(/&amp;/g, "&"), u).href : u; } catch (e) { return u; }
}
function echantillon(locs) {
  // toutes les pages si peu nombreuses ; sinon les 12 premières (pages principales) + un tirage régulier dans le reste
  if (locs.length <= MAX_PAGES) return locs;
  const tete = locs.slice(0, 12), reste = locs.slice(12), pas = Math.ceil(reste.length / (MAX_PAGES - 12));
  return tete.concat(reste.filter((_, i) => i % pas === 0)).slice(0, MAX_PAGES);
}
async function controler(site) {
  const base = "https://" + (site ? site + "." : "") + "clicvia.com";
  let sm = await lire(base + "/sitemap.xml");
  // 10/12/2026 : plan du site illisible une fois (réseau coupé, publication en cours) = « plan absent » à tort sur prix-eau -> 2 nouveaux essais
  for (let i = 0; i < 2 && (sm.s === 0 || sm.s >= 500); i++) { await new Promise(r => setTimeout(r, 15000)); sm = await lire(base + "/sitemap.xml"); }
  const locs = [...sm.t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const pb = [], titres = new Map(), descs = new Map(), limites = [];
  if (sm.s === 429) return { site, base, pages: 0, total: 0, pb, limites: ["/sitemap.xml"] };
  if (sm.s !== 200 || !locs.length) { pb.push("plan du site absent ou vide"); return { site, base, pages: 0, total: 0, pb }; }
  if (!/<lastmod>/.test(sm.t)) pb.push("plan du site sans dates (lastmod)");
  const pages = echantillon(locs);
  const liens = new Map();
  let n = 0;
  for (const u of pages) {
    const r = await lire(u); n++;
    const court = u.replace(base, "") || "/";
    if (r.s === 429) { limites.push(court); n--; continue; }   // non relue      // limite de vitesse (après 3 essais du régulateur) : pas un défaut du site
    if (r.s !== 200) { pb.push(`${court} : réponse ${r.s}`); continue; }
    const h = r.t;
    const lang = attr(h, /<html[^>]*\slang="([^"]+)"/);
    if (!lang) pb.push(`${court} : <html> sans lang`);
    const sansCartes = h.replace(/<article class="annonce[\s\S]*?<\/article>/g, "").replace(/<script[\s\S]*?<\/script>/g, "");
    const meles = /data-l="fr"/.test(sansCartes) && /data-l="ar"/.test(sansCartes) && !/data-langue-fixe/.test(h);
    if (meles) pb.push(`${court} : français et arabe mêlés dans la même page (lang="${lang}")`);
    else { const c = langueCachee(h, lang); if (c) pb.push(`${court} : texte caché dans une autre langue que la page (lang="${lang}", § 73) : ${c}`); }
    const hs = [...sansCartes.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m => [+m[1][1], txt(m[2])]);
    const h1 = hs.filter(x => x[0] === 1);
    if (h1.length !== 1) pb.push(`${court} : ${h1.length} H1`);
    else if (!h1[0][1]) pb.push(`${court} : H1 vide`);
    let niv = 1; for (const [k, t] of hs) { if (k > niv + 1) { pb.push(`${court} : h${niv} -> h${k} « ${t.slice(0, 40)} »`); break; } niv = k; }
    const titre = txt(attr(h, /<title>([\s\S]*?)<\/title>/) || "");
    if (!titre) pb.push(`${court} : pas de <title>`);
    else { if (titre.length < (/^(zh|ja|ko)/.test(lang) ? 6 : 15) || titre.length > 70) pb.push(`${court} : titre de ${titre.length} caractères « ${titre.slice(0, 50)} »`);
      if (titres.has(titre)) pb.push(`${court} : même titre que ${titres.get(titre)}`); titres.set(titre, court); }
    const desc = attr(h, /<meta name="description" content="([^"]*)"/);
    if (!desc) pb.push(`${court} : pas de description`);
    else { const cjk = /^(zh|ja|ko)/.test(lang);        // chinois, japonais, coréen : un caractère = un mot, bornes plus basses
      if (desc.length < (cjk ? 20 : 50) || desc.length > 170) pb.push(`${court} : description de ${desc.length} caractères`);
      if (descs.has(desc)) pb.push(`${court} : même description que ${descs.get(desc)}`); descs.set(desc, court); }
    const canon = attr(h, /<link rel="canonical" href="([^"]+)"/);
    if (!canon) pb.push(`${court} : pas de canonical`);
    else if (canon !== u && canon !== u.replace(/\/$/, "") && canon.replace(/\/$/, "") !== u.replace(/\/$/, "")) pb.push(`${court} : canonical ≠ page (${canon.replace(base, "")})`);
    if (/<meta name="robots" content="[^"]*noindex/.test(h)) pb.push(`${court} : noindex alors que la page est dans le plan du site`);
    const alts = [...h.matchAll(/<img\b[^>]*>/g)].filter(m => !/\balt="[^"]*\p{L}/u.test(m[0]) && !/\balt=""/.test(m[0]) && !/aria-hidden="true"|role="presentation"/.test(m[0]));
    if (alts.length) pb.push(`${court} : ${alts.length} image(s) sans ALT`);
    for (const d of defautsDonneesStructurees(h)) pb.push(`${court} : ${d}`);
    const corps = txt(h.replace(/<header[\s\S]*?<\/header>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/g, " "));
    if (corps.length < 300) pb.push(`${court} : page pauvre (${corps.length} caractères de texte)`);
    for (const m of h.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g)) {
      if (!locs.includes(m[1]) && m[1] !== base + "/" && !locs.includes(m[1].replace(/\/$/, ""))) { pb.push(`${court} : hreflang vers une page hors du plan (${m[1].replace(base, "")})`); break; }
    }
    // § 72 (27/11/2026) : liens internes de la page (hors scripts) — relus plus bas, une fois par adresse
    // 10/12/2026 : <base href="/"> (Hygiène, pages /ar/) — les liens relatifs partent de lui, comme dans un navigateur et chez Google
    // (sinon faux défauts « /ar/ar/ », « /ar/video/ » ; même correction que liens_langues.py, commit d35fe1c)
    const depart = baseDe(h, u);
    for (const m of h.replace(/<script[\s\S]*?<\/script>/g, "").matchAll(/<a\b[^>]*\shref="([^"#?]+)[^"]*"/g)) {
      let l; try { l = new URL(m[1].replace(/&amp;/g, "&"), depart).href; } catch (e) { continue; }   // liens relatifs (« examen/ », « ../ ») lus comme Google
      if (l.includes("/cdn-cgi/")) continue;   // 27/12/2026 : adresse e-mail cachée par Cloudflare, pas une page
      if (!l.startsWith(base + "/") || /\.[a-z0-9]{2,5}$/i.test(l)) continue;   // autre site, ou fichier (pdf, xml, json…)
      if (!liens.has(l)) liens.set(l, court);
    }
  }
  // § 72 : un lien interne ne doit ni rediriger (« / » final oublié : « Page avec redirection » / « Erreur liée à des redirections »
  // dans la Search Console) ni mener à une page introuvable (« Introuvable (404) »). MAX_LIENS adresses relues par site.
  const MAX_LIENS = +(process.env.MAX_LIENS || 60);
  for (const [l, depuis] of [...liens].slice(0, MAX_LIENS)) {
    let s = 0; try { s = (await fetch(l, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(20000) })).status; } catch (e) { continue; }
    const court = l.replace(base, "");
    if (s === 429) { limites.push(court); continue; }
    if (s >= 300 && s < 400) pb.push(`${depuis} : lien interne qui redirige (${court}${/\/$/.test(court) ? "" : " : « / » final manquant"})`);
    else if (s === 404) pb.push(`${depuis} : lien interne vers une page introuvable (${court})`);
  }
  if (n > 1 && !liens.size) pb.push("aucun lien interne lu (contrôle des liens à revoir)");
  return { site, base, pages: n, total: locs.length, liens: Math.min(liens.size, MAX_LIENS), pb, limites };
}
// lancé directement (pas importé par un test) : contrôle des sites
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const sites = process.argv.slice(2).length ? process.argv.slice(2).map(s => s === "portail" ? "" : s) : SITES_PAR_DEFAUT;
  // Deux sortes de défauts : ceux qu'on RÉPARE (titres, descriptions, H1, canonical, ALT, lastmod…) vont au carnet commun des défauts
  // (« ok seo/<site> » / « DÉFAUT seo/<site> », lus par a_reparer.py : rouge après 3 jours sans réparation) ; les CHANTIERS du plan
  // (« français et arabe mêlés » = une adresse par langue, phase 2 point 7 ; « page pauvre » = contenu) sont seulement comptés
  // (« chantier seo/<site> ») : ils se font site par site, avec l'accord d'Ahmed, jamais en 3 jours.
  const CHANTIER = /français et arabe mêlés|page pauvre/;
  let total = 0, chantiers = 0;
  const carnet = [];
  for (const s of sites) {
    const r = await controler(s);
    const aReparer = r.pb.filter(x => !CHANTIER.test(x)), chantier = r.pb.filter(x => CHANTIER.test(x));
    console.log(`\n== ${r.base} : ${r.pages} pages relues sur ${r.total}, ${r.liens || 0} liens internes — DÉFAUTS ${aReparer.length} · chantiers du plan ${chantier.length}`);
    for (const x of r.pb.slice(0, 25)) console.log("  - " + x);
    const lim = r.limites || [];
    if (lim.length) console.log(`  ! ${LIMITE} : ${lim.length} adresse(s) non relue(s) (${lim.slice(0, 4).join(" ")})`);
    if (r.pb.length > 25) console.log(`  … et ${r.pb.length - 25} autres`);
    total += aReparer.length; chantiers += chantier.length;
    const nom = "seo/" + (s || "portail");
    if (aReparer.length) { carnet.push(`DÉFAUT ${nom} ${aReparer.length} défaut(s) sur ${r.pages} pages relues`); for (const x of aReparer.slice(0, 8)) carnet.push("   " + x); }
    else if (lim.length) carnet.push(`DÉFAUT ${nom} ${LIMITE} : ${lim.length} adresse(s) non relue(s) (régulateur à revoir, pas un défaut du site)`);
    else carnet.push(`ok ${nom}`);
    if (chantier.length) carnet.push(`chantier ${nom} ${chantier.length} page(s) : ${CHANTIER.test(chantier[0]) ? chantier[0].replace(/^[^:]*: /, "") : ""}`);
  }
  console.log(`\nTOTAL DÉFAUTS : ${total} (à réparer) · chantiers du plan : ${chantiers}\n`);
  for (const l of carnet) console.log(l);
  process.exit(total ? 1 : 0);
}
