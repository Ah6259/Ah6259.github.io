// Robot « page Facebook Clicvia » : DEUX publications par jour (matin et après-midi), toutes seules, deux sites différents
// (décisions d'Ahmed : 12/10/2026 « je n'ai pas le temps de publier », 13/10/2026 « deux par jour, avec d'autres sites »).
// Chaque créneau a son site, à tour de rôle sur 7 jours (TOUR) ; le robot choisit une page du site dans son plan du site, lit son
// titre et sa description (ceux que Google voit) et publie un message court FR + AR avec le lien — Facebook affiche l'aperçu
// de la page (image og:image). Aucune mémoire à garder : le choix se calcule d'après la date, donc jamais deux fois la même
// page avant d'avoir fait le tour. Concours : les pages les plus récentes d'abord.
// Sécurité contre les doublons (GitHub lance parfois avec des heures de retard) : avant de publier, le robot relit les
// dernières publications de la page ; si le lien y est déjà, il prend la page suivante du même site.
// CRENEAU=0 (matin) ou 1 (après-midi) : donné par le robot facebook.yml selon l'horaire qui l'a lancé.
//
// Secrets GitHub du dépôt (jamais dans un fichier) : FB_PAGE_ID (numéro de la page) et FB_PAGE_TOKEN (jeton de page).
// Sans ces secrets, ou avec ESSAI=1 : rien n'est publié, le message est seulement affiché.
//   node tools/facebook.mjs                 ESSAI=1 node tools/facebook.mjs        SITE=concours JOUR=2026-10-20 ESSAI=1 node tools/facebook.mjs
// Nouveau site : l'ajouter à SITES et à TOUR (règle « nouveau site », § 4 étape 6).
const SITES = {
  concours: { hote: "concours.clicvia.com", garder: /^\/concours\/[^/]+\/$/, ouverts: "donnees/concours.json", articles: true,
    art_fr: "📊 Concours publics en Tunisie — rapport du mois :", art_ar: "المناظرات العمومية في تونس — تقرير الشهر:",
    fr: "Concours public en Tunisie — date limite, postes et lien officiel :", ar: "مناظرة عمومية في تونس — آخر أجل، عدد الخطط والرابط الرسمي:", mots: "#Concours #Tunisie #مناظرات #تونس" },
  code: { hote: "code.clicvia.com", garder: /^\/(entrainement|examen|panneaux|lecons|amendes|permis)\/$/,
    fr: "Code de la route en Tunisie — révisez gratuitement, en français et en arabe :", ar: "قانون الطرقات في تونس — راجع مجانًا بالعربية والفرنسية:", mots: "#CodeDeLaRoute #Permis #Tunisie #رخصة_السياقة" },
  "prix-eau": { hote: "prix-eau.clicvia.com", garder: /^\/(marque\/[^/]+|prix-[^/]+|quelle-eau)\/$/, articles: true,
    art_fr: "📊 Prix de l'eau en bouteille en Tunisie — rapport du mois :", art_ar: "أسعار الماء المعدني في تونس — تقرير الشهر:",
    fr: "Prix de l'eau en bouteille en Tunisie, comparés chaque jour :", ar: "أسعار الماء المعدني في تونس، مقارنة كل يوم:", mots: "#PrixEau #Tunisie #أسعار #تونس" },
  documents: { hote: "documents.clicvia.com", garder: /^\/[^/]+\/$/, sauf: /^\/(a-propos|pass|video|modeles)\/$/,
    fr: "Modèle de document tunisien prêt à remplir (PDF, français et arabe) :", ar: "نموذج وثيقة تونسية جاهز للتعمير (PDF، بالعربية والفرنسية):", mots: "#Documents #Tunisie #نماذج #وثائق" },
  // ajoutés le 13/10/2026 (demande d'Ahmed : deux publications par jour, avec d'autres sites)
  // 18/10/2026 : les pages rapports/ (articles du mois) ne sont pas dans le tour normal : elles passent par la file des ARTICLES (plus bas)
  immobilier: { hote: "immobilier.clicvia.com", garder: /^\/[a-z-]+\/[^/]+\/$/, sauf: /^\/(video|a-propos|deposer|alertes|rapports)\//, articles: true,
    art_fr: "📊 Prix de l'immobilier en Tunisie — rapport du mois :", art_ar: "أسعار العقارات في تونس — تقرير الشهر:",
    fr: "Immobilier en Tunisie — annonces de vente et de location, gratuites :", ar: "عقارات في تونس — إعلانات بيع وكراء، مجانًا:", mots: "#Immobilier #Tunisie #عقارات #تونس" },
  "appels-offres": { hote: "appels-offres.clicvia.com", garder: /^\/((gouvernorat|metier)\/[^/]+|encheres)\/$/, articles: true,
    art_fr: "📊 Appels d'offres publics en Tunisie — rapport du mois :", art_ar: "طلبات العروض العمومية في تونس — تقرير الشهر:",
    fr: "Appels d'offres publics en Tunisie, mis à jour chaque jour :", ar: "طلبات العروض العمومية في تونس، تُحيَّن كل يوم:", mots: "#AppelsDoffres #Tunisie #طلبات_العروض #تونس" },
  // 03/12/2026 : voiture.clicvia.com est devenu le site des ANNONCES de véhicules (accueil = annonces, prix du marché, neuf, location, pièces) ;
  // les anciennes pages (vignette, visite…) restent en ligne mais ne sont plus publiées ici. Reel quotidien à part : robot voiture-post.yml.
  voiture: { hote: "voiture.clicvia.com", garder: /^\/((marche|neuf|location|pieces-reparateurs)\/)?$/,
    fr: "Voitures d'occasion en Tunisie — annonces du jour avec l'avis de l'IA sur le prix, prix du marché et du neuf :", ar: "سيارات مستعملة في تونس — إعلانات اليوم مع رأي الذكاء الاصطناعي في السوم، أسعار السوق والجديد:", mots: "#Voiture #Occasion #Tunisie #سيارات" },
  outils: { hote: "outils.clicvia.com", garder: /^\/(salaire-net|retenue-source|impot-revenu|credit|auto-entrepreneur)\/$/,
    fr: "Calculateur gratuit pour la Tunisie (salaire, impôt, crédit) :", ar: "حاسبة مجانية لتونس (الأجر، الضريبة، القرض):", mots: "#Salaire #Impot #Tunisie #حاسبة" },
  // 29/11/2026 : depuis la réduction du plan du site (VIS.3), les fiches mosquee/… sont hors du plan : on publie ses pages de rubrique
  mosquees: { hote: "mosquees.clicvia.com", garder: /^\/(grandes-mosquees|role-de-la-mosquee|histoires-des-mosquees|construire-une-mosquee|grandes-mosquees-du-monde)\/$/,
    fr: "Les mosquées de Tunisie et du monde — histoire, photos et carte :", ar: "مساجد تونس والعالم — التاريخ والصور والخريطة:", mots: "#Mosquée #Tunisie #مساجد #تونس" },
  eau: { hote: "eau.clicvia.com", garder: /^\/(coran-et-eau\/|majels-et-puits\/)?$/,
    fr: "Où trouver de l'eau en Tunisie — sources, fontaines et majels sur une carte :", ar: "أين تجد الماء في تونس — عيون وسبّالات ومواجل على خريطة:", mots: "#Eau #Tunisie #ماء #تونس" },
  // 01/11/2026 : Tendances de recherche (pages de catégorie, de mot, opportunités, mots tapés)
  tendances: { hote: "tendances.clicvia.com", garder: /^\/(categorie\/[a-z]+|mot\/[^/]+|opportunites|mots-tapes|semaine)\/$/,
    fr: "Ce que les Tunisiens cherchent sur Google, aujourd'hui (Google Trends) :", ar: "ماذا يبحث التونسيون على غوغل اليوم (Google Trends):", mots: "#Tunisie #GoogleTrends #Tendances #تونس #ترندات" },
  // 02/11/2026 (Ahmed : « fais les publications Facebook ») : une seule page -> une RECHERCHE d'exemple à chaque passage (lien qui
  // ouvre directement ses résultats) ; jamais deux fois la même avant d'avoir fait le tour de la liste
  monagent: { hote: "monagent.clicvia.com", garder: /^\/$/,
    exemples: ["S+2 meublé à louer à Ennasr avec parking", "Villa avec piscine à Hammamet", "S+1 à louer à La Marsa moins de 1200 DT",
      "Terrain de 500 m² à Sousse", "Appartement S+3 à vendre à Sfax", "Local commercial à louer à Tunis", "Duplex vue mer à Bizerte",
      "Studio meublé à Monastir", "Maison avec jardin à Ariana", "Appartement à la nuit à Djerba", "S+2 neuf avec ascenseur à La Soukra",
      "Bureau à louer aux Berges du Lac"],
    fr: "🔎 Cherchez votre bien en Tunisie en une phrase, comme à un agent :", ar: "ابحث عن عقارك في تونس بجملة واحدة، كما تفعل مع وكيل:",
    mots: "#Immobilier #Tunisie #Recherche #عقارات #تونس" },
  // seulement ses ARTICLES (rapports du mois), pas dans le tour normal (18/10/2026)
  conferences: { hote: "conferences.clicvia.com", garder: /^$/, articles: true,
    fr: "Conférences scientifiques dans le monde :", ar: "مؤتمرات علمية في العالم:", mots: "#Conférences #Recherche #مؤتمرات",
    art_fr: "📊 Conférences scientifiques — rapport du mois :", art_ar: "المؤتمرات العلمية — تقرير الشهر:" },
};
// deux sites par jour sur 7 jours : [matin, après-midi] × 7 (jamais le même site deux fois le même jour)
// 15/10/2026 (Ahmed : « fais les deux ») : l'immobilier passe de 2 à 4 publications par semaine (une place de Documents et une de
// Mosquées lui sont données)
// 09/11/2026 (Ahmed : « publication automatique » pour Mon agent) : Mon agent passe de 2 à 4 publications sur 10 jours, comme l'Immobilier
// (une place de Concours et une de Prix des Eaux lui sont données ; chacun garde une place)
const TOUR = ["monagent", "immobilier", "code", "appels-offres", "immobilier", "documents", "monagent", "voiture",
  "concours", "outils", "immobilier", "mosquees", "eau", "immobilier", "tendances", "documents",
  "monagent", "outils", "prix-eau", "monagent"];   // 01/11/2026 : + tendances ; 02/11/2026 : + monagent (20 créneaux = 10 jours)
const DEPART = Date.UTC(2026, 9, 12);

// 29/11/2026 (règle commune § 59.7, « Fait » d'Ahmed) : PORTE commune juste avant de publier (phrases toutes faites, émojis, jeton durable,
// bonne heure du créneau ; EXCEPTION voulue : une publication de LIEN n'a ni titre-lieu, ni crédit, ni famille : l'image est l'aperçu de notre
// propre page) ; MÉMOIRE commune des publications (donnees/reseaux/memoire-facebook.json) ; créneau servi une seule fois par jour.
import * as PORTE from "./publication-reseaux/porte.mjs";
const MEMOIRE_RESEAUX = new URL("../donnees/reseaux/", import.meta.url).pathname;
const PROGRAMME = process.env.GITHUB_EVENT_NAME === "schedule" || !!process.env.REVEIL;   // REVEIL : lancé par le réveil Cloudflare (01/12/2026) = passage programmé
const NOM_CRENEAU = PROGRAMME ? (process.env.CRENEAU_NOM || (process.env.ARTICLES === "1" ? "articles-midi" : process.env.CRENEAU === "1" ? "apres-midi" : "matin"))
  : "manuel-" + new Date().toISOString().slice(11, 16).replace(":", "");
const AUJ = new Date().toISOString().slice(0, 10);
if (PROGRAMME && PORTE.dejaPublie(PORTE.lireMemoire(MEMOIRE_RESEAUX), "facebook", AUJ, NOM_CRENEAU)) { console.log(`créneau ${NOM_CRENEAU} déjà publié aujourd'hui (mémoire commune) : rien à faire`); process.exit(0); }
const pubLien = message => ({ robot: "facebook", site: "clicvia", genre: "lien", date: AUJ, creneau: NOM_CRENEAU, programme: PROGRAMME, textes: [message] });
// contenu seulement (étape fabrication) : un texte refusé fait passer à la page / l'article suivant
const contenuRefuse = message => { const v = PORTE.verifier({ ...pubLien(message), etape: "fabrication" }, []); return v.ok ? null : v.refus.map(x => x.message).join(" ; "); };
// juste avant de publier : jeton durable + bonne heure ; « pas maintenant » (heure) = rien, sans rouge (§ 55.6)
async function porteFinale(message, jeton) {
  const v = PORTE.verifier({ ...pubLien(message), etape: "publication", heure: new Date().toISOString(), jeton: await PORTE.examinerJeton(jeton) }, []);
  if (v.ok) return;
  console.log((v.refus.every(x => x.souple) ? "Pas de publication (porte, § 59.7) : " : "ÉCHEC : publication refusée par la porte (§ 59.7) : ") + v.refus.map(x => x.message).join(" ; "));
  process.exit(v.refus.every(x => x.souple) ? 0 : 1);
}
function noterPublication(sujet, lien, id) {
  PORTE.noter(MEMOIRE_RESEAUX, "facebook", { date: AUJ, creneau: NOM_CRENEAU, sujet, heure: new Date().toISOString(), site: "clicvia", genre: "lien", lien,
    format: "lien", mise: "lien", reseaux: { facebook: { id, lien: "https://www.facebook.com/" + id } } }, "facebook-" + (PROGRAMME ? NOM_CRENEAU : "manuel"));   // un fichier par créneau : jamais de conflit git
}

const jour = process.env.JOUR ? new Date(process.env.JOUR + "T00:00:00Z") : new Date();
const jours = Math.max(0, Math.floor((Date.UTC(jour.getUTCFullYear(), jour.getUTCMonth(), jour.getUTCDate()) - DEPART) / 864e5));
const creneau = process.env.CRENEAU === "1" ? 1 : 0;
const n = jours * 2 + creneau;                     // numéro du créneau depuis le départ
const nom = process.env.SITE || TOUR[n % TOUR.length];
const site = SITES[nom];
if (!site) { console.log("site inconnu : " + nom); process.exit(1); }
// combien de fois ce site est déjà passé : c'est le numéro de la page à publier aujourd'hui
const passages = Math.floor(n / TOUR.length) * TOUR.filter(x => x === nom).length + TOUR.slice(0, n % TOUR.length).filter(x => x === nom).length;

const texte = async u => { const r = await fetch(u, { headers: { "User-Agent": "ClicviaRobot/1.0 (+https://clicvia.com/)" } }); if (!r.ok) throw new Error(u + " : " + r.status); return r.text(); };
const propre = s => String(s || "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------- ARTICLES (18/10/2026, Ahmed : « chaque article publié sur Facebook »)
// Articles = pages « rapports/AAAA-MM/(…/)? » des sites qui en ont (articles: true), écrites par leurs robots à partir de leurs vraies
// données (règle commune § 25). Chaque article est publié UNE fois : mémoire dans donnees/facebook-articles.json (enregistrée par le
// robot facebook.yml). Ordre : bilans du mois d'abord, puis les plus anciens ; sous-pages (quartier, gouvernorat…) d'un mois FINI
// jamais rattrapées (seulement son bilan) ; un article par passage (deux passages ARTICLES par jour).
const ARTICLE = /^\/rapports\/(\d{4}-\d{2})\/(.+\/)?$/;
if (process.env.ARTICLES === "1") {
  const { readFileSync, writeFileSync, existsSync, mkdirSync } = await import("fs");
  const F = new URL("../donnees/facebook-articles.json", import.meta.url);
  const memoire = existsSync(F) ? JSON.parse(readFileSync(F, "utf8")) : { publies: {} };
  const moisCourant = jour.toISOString().slice(0, 7);
  const file = [];
  for (const [nomS, s] of Object.entries(SITES)) {
    if (!s.articles || (process.env.SITE && process.env.SITE !== nomS)) continue;
    let plan;
    try { plan = await texte(`https://${s.hote}/sitemap.xml`); } catch (e) { console.log(`${nomS} : plan du site illisible (${e.message}) — passé`); continue; }
    for (const m of plan.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)) {
      const u = new URL(m[1]); const a = u.pathname.match(ARTICLE);
      if (u.host !== s.hote || !a || memoire.publies[m[1]]) continue;
      const bilan = !a[2];
      if (!bilan && a[1] < moisCourant) continue;            // sous-page d'un mois fini : on ne rattrape pas
      file.push({ url: m[1], site: nomS, bilan, mois: a[1], maj: m[2] || "" });
    }
  }
  file.sort((x, y) => (y.bilan - x.bilan) || x.mois.localeCompare(y.mois) || x.maj.localeCompare(y.maj) || x.url.localeCompare(y.url));
  console.log(`articles en attente : ${file.length}`);
  if (!file.length) { console.log("aucun nouvel article à publier"); process.exit(0); }
  let art, s, message;
  for (const essai of file.slice(0, 5)) {
  art = essai; s = SITES[art.site];
  const h = await texte(art.url);
  const titre = propre((h.match(/<meta property="og:title" content="([^"]*)"/) || h.match(/<title>([^<]*)<\/title>/) || [])[1]).replace(/\s*\|[^|]*$/, "");
  const desc = propre((h.match(/<meta name="description" content="([^"]*)"/) || [])[1]);
  if (!titre) { console.log("article sans titre : " + art.url); process.exit(1); }
  message = [s.art_fr || "📊 Nouveau rapport du mois :", "", titre, desc && desc !== titre ? desc.slice(0, 260) : "", "", s.art_ar || "تقرير الشهر الجديد:", "", "👉 " + art.url, "", s.mots]
    .filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n");
  const non = contenuRefuse(message);
  if (!non) break;
  console.log(`article ${art.url} refusé par la porte (§ 59.7) : ${non} — article suivant`); message = null;
  }
  if (!message) { console.log("aucun article dont le texte passe la porte (§ 59.7) : rien n'est publié"); process.exit(0); }
  console.log(`ARTICLE — site : ${art.site} — ${art.url}\n---\n${message}\n---`);
  if (process.env.ESSAI === "1") { console.log("ESSAI : rien n'est publié (porte : texte accepté)."); process.exit(0); }
  const ID = process.env.FB_PAGE_ID, JETON = process.env.FB_PAGE_TOKEN;
  if (!ID || !JETON) { console.log("ÉCHEC : secrets FB_PAGE_ID / FB_PAGE_TOKEN absents du dépôt : rien n'est publié."); process.exit(1); }
  await porteFinale(message, JETON);
  // déjà sur la page (relance tardive de GitHub) : noté comme publié, sans republier
  try {
    const d = await (await fetch(`https://graph.facebook.com/${ID}/feed?fields=message&limit=25&access_token=${encodeURIComponent(JETON)}`)).json();
    if ((d.data || []).some(x => (x.message || "").includes("👉 " + art.url + "\n"))) {
      memoire.publies[art.url] = jour.toISOString().slice(0, 10); mkdirSync(new URL("../donnees/", import.meta.url), { recursive: true });
      writeFileSync(F, JSON.stringify(memoire, null, 0) + "\n"); console.log("déjà publié sur la page : noté dans la mémoire"); process.exit(0);
    }
  } catch (e) { console.log("lecture des dernières publications impossible : contrôle des doublons sauté"); }
  // 18/10/2026 : Facebook relit la page AVANT la publication (sinon il peut montrer une vieille image d'aperçu gardée en mémoire)
  try { await fetch("https://graph.facebook.com/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id: art.url, scrape: "true", access_token: JETON }) }); } catch (e) { console.log("relecture de l'aperçu impossible (on publie quand même)"); }
  const r = await fetch(`https://graph.facebook.com/${ID}/feed`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ message, link: art.url, access_token: JETON }) });
  const rep = await r.json().catch(() => ({}));
  if (!r.ok || !rep.id) { console.log("ÉCHEC : Facebook a refusé la publication — " + ((rep.error && (rep.error.message + " (code " + rep.error.code + ")")) || r.status)); process.exit(1); }
  memoire.publies[art.url] = jour.toISOString().slice(0, 10);
  mkdirSync(new URL("../donnees/", import.meta.url), { recursive: true });
  writeFileSync(F, JSON.stringify(memoire, null, 0) + "\n");
  noterPublication("article:" + art.site, art.url, rep.id);
  console.log("Publié : https://www.facebook.com/" + rep.id);
  process.exit(0);
}

const plan = await texte(`https://${site.hote}/sitemap.xml`);
let pages = [...plan.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map(m => ({ url: m[1], maj: m[2] || "" }))
  .filter(p => p.url.startsWith(`https://${site.hote}/`) && site.garder.test(new URL(p.url).pathname) && !(site.sauf && site.sauf.test(new URL(p.url).pathname)));
if (site.exemples) pages = site.exemples.map(e => ({ url: `https://${site.hote}/?q=${encodeURIComponent(e)}`, ex: e }));
if (!pages.length) { console.log(`rien à publier pour ${nom} (aucune page retenue dans le plan du site)`); process.exit(0); }
if (site.ouverts) {      // Concours : seulement ceux dont les inscriptions sont encore ouvertes (au moins 2 jours), les plus proches de la fin d'abord
  const limite = new Date(jour.getTime() + 2 * 864e5).toISOString().slice(0, 10);
  const d = JSON.parse(await texte(`https://${site.hote}/${site.ouverts}`));
  const ouverts = (d.concours || []).filter(c => c.cloture_candidatures && c.cloture_candidatures >= limite)
    .sort((a, b) => a.cloture_candidatures.localeCompare(b.cloture_candidatures) || String(a.id).localeCompare(String(b.id)));
  const parAdresse = new Map(pages.map(p => [new URL(p.url).pathname, p]));
  pages = ouverts.map(c => parAdresse.get(`/concours/${c.id}/`)).filter(Boolean);
  if (!pages.length) { console.log("aucun concours ouvert à publier aujourd'hui"); process.exit(0); }
}
// dernières publications de la page (lecture seule) : pour ne jamais publier deux fois le même lien si GitHub est en retard
const ID = process.env.FB_PAGE_ID, JETON = process.env.FB_PAGE_TOKEN;
let recents = "";
if (ID && JETON) {
  try {
    const r = await fetch(`https://graph.facebook.com/${ID}/feed?fields=message&limit=25&access_token=${encodeURIComponent(JETON)}`);
    const d = await r.json();
    recents = (d.data || []).map(x => x.message || "").join("\n") + "\n";
    if (!r.ok) console.log("lecture des dernières publications impossible (" + ((d.error && d.error.code) || r.status) + ") : contrôle des doublons sauté");
  } catch (e) { console.log("lecture des dernières publications impossible : contrôle des doublons sauté"); }
}
let rang = passages % pages.length, saut = 0;
while (saut < pages.length && recents.includes("👉 " + pages[rang].url + "\n")) { rang = (rang + 1) % pages.length; saut++; }
if (saut === pages.length) { console.log(`toutes les pages de ${nom} sont dans les dernières publications : rien à publier`); process.exit(0); }
if (saut) console.log(`page déjà publiée récemment : on passe à la suivante (${saut} saut(s))`);
let page, message, refusees = 0;
while (refusees < 5) {
page = pages[rang];
const h = await texte(page.url);
const titre = propre((h.match(/<meta property="og:title" content="([^"]*)"/) || h.match(/<title>([^<]*)<\/title>/) || [])[1]).replace(/\s*[|–—-]\s*[^|–—-]*$/, m => (m.length < 45 ? "" : m));
const desc = propre((h.match(/<meta name="description" content="([^"]*)"/) || [])[1]);
if (!titre) { console.log("page sans titre : " + page.url); process.exit(1); }
message = (page.ex ? [site.fr, "", `« ${page.ex} »`, "Écrivez votre recherche comme vous parlez, en français, en arabe ou en tunisien : toutes les annonces de Tunisie qui correspondent.", "", site.ar, "اكتب بحثك كما تتكلم، بالعربية أو الفرنسية أو التونسية.", "", "👉 " + page.url, "", site.mots]
  : [site.fr, "", titre, desc && desc !== titre ? desc.slice(0, 260) : "", "", site.ar, "", "👉 " + page.url, "", site.mots]).filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n");
const non = contenuRefuse(message);
if (!non) break;
console.log(`page ${page.url} refusée par la porte (§ 59.7) : ${non} — page suivante`);
message = null; refusees++; rang = (rang + 1) % pages.length;
}
if (!message) { console.log("aucune page dont le texte passe la porte (§ 59.7) : rien n'est publié"); process.exit(0); }

console.log(`Jour ${jours}, ${creneau ? "après-midi" : "matin"} — site : ${nom} — page ${rang + 1}/${pages.length} : ${page.url}\n---\n${message}\n---`);
if (process.env.ESSAI === "1") { console.log("ESSAI : rien n'est publié (porte : texte accepté)."); process.exit(0); }
// 14/10/2026 (incident du robot Telegram de Conférences, resté vert sans exister) : secrets absents = ÉCHEC, jamais un vert silencieux
if (!ID || !JETON) { console.log("ÉCHEC : secrets FB_PAGE_ID / FB_PAGE_TOKEN absents du dépôt : rien n'est publié."); process.exit(1); }
await porteFinale(message, JETON);
const r = await fetch(`https://graph.facebook.com/${ID}/feed`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ message, link: page.url, access_token: JETON }) });
const rep = await r.json().catch(() => ({}));
if (!r.ok || !rep.id) {     // le jeton n'est jamais affiché ; seulement le message d'erreur de Facebook
  console.log("ÉCHEC : Facebook a refusé la publication — " + ((rep.error && (rep.error.message + " (code " + rep.error.code + ")")) || r.status));
  process.exit(1);
}
noterPublication(nom, page.url, rep.id);
console.log("Publié : https://www.facebook.com/" + rep.id);
