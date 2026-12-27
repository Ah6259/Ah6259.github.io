// Test du robot « publication du jour de Mon agent immobilier » (tools/monagent_post.mjs) : node tools/test_monagent_post.mjs
// Données : celles du site en ligne (ou MAI_DONNEES / MAI_COMPRENDRE = fichiers locaux). Sans Chrome, la fabrication de l'image est sautée (dit).
import { existsSync, mkdtempSync, rmSync, statSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import * as M from "./monagent_post.mjs";

let ok = 0, ko = 0;
const check = (nom, cond) => { if (cond) ok++; else { ko++; console.log("ÉCHEC " + nom); } };

const D = M.chargerDonnees(), comprendre = M.chargerComprendre();
const qs = M.questions(D, comprendre);
check("questions : au moins 300 questions possibles, dans les 3 écritures (français, arabe, tunisien), sur au moins 15 gouvernorats",
  qs.length >= 300 && ["fr", "ar", "tn"].every(l => qs.some(q => q.langue === l)) && new Set(qs.map(q => q.g)).size >= 15);
check("questions : chaque question est comprise par le moteur du site exactement comme voulue (transaction, type, pièces, gouvernorat)",
  qs.every(q => q.q.t === q.tr && q.q.types[0] === q.type && q.q.c === q.pieces && q.q.zones.length === 1 && q.q.zones[0].g === q.gi));
check("questions : le chiffre publié = le filtre strict du site, au moins " + M.MIN + " annonces", qs.every(q => M.filtrer(D, q.q).length === q.n && q.n >= M.MIN));
check("questions : français avec majuscule et espace insécable avant « ? » ; arabe sans lettres latines hors « S+N »",
  qs.filter(q => q.langue !== "ar").every(q => /^[A-ZÉ]/.test(q.texte) && !/ \?/.test(q.texte)) && qs.filter(q => q.langue === "ar").every(q => !/[a-zA-Z]/.test(q.texte.replace(/S\+\d/g, ""))));

// 40 jours de suite : jamais le même gouvernorat dans les 6 derniers, jamais couleurs + mise en page + police d'un des 4 derniers, jamais l'accroche des 10 derniers
let histo = [], pb = [];
for (let n = 0; n < 40; n++) {
  const style = M.choisirStyle(n, histo), q = M.choisirQuestion(n, qs, histo);
  if (histo.slice(0, 6).some(x => x.g === q.g)) pb.push(`jour ${n} : gouvernorat ${q.g} déjà vu`);
  if (histo.slice(0, 4).some(r => r.style % M.PALETTES.length === style % M.PALETTES.length)) pb.push(`jour ${n} : même palette qu'un des 4 derniers`);
  if (histo.slice(0, 4).some(r => r.style % M.MISES.length === style % M.MISES.length)) pb.push(`jour ${n} : même mise en page qu'un des 4 derniers`);
  if (histo.slice(0, 10).some(r => r.style % M.ACCROCHES.length === style % M.ACCROCHES.length)) pb.push(`jour ${n} : même accroche qu'un des 10 derniers`);
  if (histo[0] && histo[0].langue === q.langue) pb.push(`jour ${n} : même écriture que la veille`);
  histo.unshift({ style, g: q.g, type: q.type, tr: q.tr, langue: q.langue, date: "j" + n });
}
check("40 jours : chaque publication différente des précédentes (gouvernorat, couleurs, mise en page, accroche, écriture)" + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0);

// aucun lien visible avec l'autre site ni avec une « IA » : légendes et pages de 40 jours, toutes les mises en page
pb = [];
for (let n = 0; n < 40; n++) {
  const q = M.choisirQuestion(n, qs, histo.slice(n)), style = n, rep = M.reponse(D, M.filtrer(D, q.q), q.q, q.langue === "ar");
  for (const t of [M.html(q, rep, style), M.legende(q, rep, style, "2026-11-10", "facebook"), M.legende(q, rep, style, "2026-11-10", "instagram")]) {
    const m = M.interdit(t); if (m) pb.push(`jour ${n} : ${m}`);
  }
  const l = M.lien(q, "facebook", "2026-11-10");
  if (!/^https:\/\/monagent\.clicvia\.com\/\?q=.+&utm_source=facebook&utm_medium=post&utm_campaign=monagent-2026-11-10$/.test(l)) pb.push(`jour ${n} : lien ${l}`);
  const leg = M.legende(q, rep, style, "2026-11-10", "facebook");
  if (!leg.includes(l) || !leg.includes(M.nb(rep.n)) || (leg.match(/#\w/g) || []).length > 10 || leg.length > 1200) pb.push(`jour ${n} : légende`);
}
check("légendes et images : jamais « Immobilier Tunisie », « Clicvia » (hors l'adresse du site), « IA » ; lien avec ?q= et utm ; chiffre et 10 mots-dièse au plus" + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0);
check("mots interdits : le contrôle attrape bien « Immobilier Tunisie », « clicvia.com/ », « IA »", ["voir Immobilier Tunisie", "sur https://clicvia.com/", "notre IA estime", "un lien Clicvia"].every(t => M.interdit(t)) && !M.interdit("monagent.clicvia.com — gratuit"));
check("couleurs et polices : rien de la terre cuite / sable / or ni des polices des Reels de l'Immobilier",
  !M.PALETTES.some(p => p.some(c => /^#(c2410c|fdf3e7|f7dcc0|f2c14e|b4532f|f7f2ea)$/i.test(c))) && !M.POLICES.flat().some(f => /Fraunces|Poppins|Montserrat|Cairo|Tajawal|Amiri|Changa|Almarai|Archivo|Space Grotesk|DM Serif/.test(f)));

// 18/11/2026 : Reel (Instagram montre les Reels aux inconnus, les photos presque seulement aux abonnés) et heure de publication
const t = (h, m) => new Date(Date.UTC(2026, 10, 18, h, m));
check("heure : lancé à 10h00 UTC -> attend 140 min jusqu'à 12h20 UTC (13h20 à Tunis) ; 15h00 -> publie tout de suite ; 21h00 -> ne publie pas ; 02h13 (GitHub à l'heure) -> laisse un passage suivant",
  M.attente(t(10, 0)).publier && M.attente(t(10, 0)).minutes === 140 && M.attente(t(15, 0)).minutes === 0 && !M.attente(t(21, 0)).publier && !M.attente(t(2, 13)).publier && M.attente(t(8, 23)).publier);
const cmd = M.commandeVideo("a.jpg", "a.mp4", 3, 5), cmd2 = M.commandeVideo("a.jpg", "a.mp4", 4, 6);
check("Reel : vidéo verticale 1080 × 1920, musique du domaine public propre à Mon agent (jamais le Bach de l'Immobilier), extrait et zoom différents d'un jour à l'autre",
  cmd.join(" ").includes("s=1080x1920") && existsSync(M.MUSIQUE) && !/reels[\/]musique/.test(M.MUSIQUE) && /Vivaldi/.test(readFileSync(M.MUSIQUE.replace("musique.m4a", "musique-licence.json"), "utf8"))
  && cmd[cmd.indexOf("-ss") + 1] !== cmd2[cmd2.indexOf("-ss") + 1] && cmd.join(" ").includes("(1.05-") !== cmd2.join(" ").includes("(1.05-"));

const src = readFileSync(new URL("./monagent_post.mjs", import.meta.url), "utf8");
check("publication : le Reel part sur Instagram (media_type REELS) ET sur Facebook (video_reels), avec la photo en secours sur les deux (18/11/2026)",
  /media_type: "REELS"/.test(src) && /video_reels/.test(src) && (src.match(/la PHOTO est publiée à la place/g) || []).length === 2);

// 29/11/2026 (Ahmed : « fais A et B, mais les Reels de Mon agent ne doivent pas ressembler à ceux de l'Immobilier ») : Reel en scènes
const motsGrand = h => ((h.match(/<div class="grand">([\s\S]*?)<\/div>/) || [, ""])[1]).replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").split(/[\s ]+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
pb = [];
for (const q of qs) {
  const t = M.titreLieu(q, D), lieu = M.lieuDe(q, D);
  if (!t.includes(lieu)) pb.push(`titre sans le lieu : ${t}`);
  const w = t.split(/[\s ]+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length;
  if (w < 3 || w > 7) pb.push(`titre de ${w} mots : ${t}`);
}
check("A. titre de la 1re image : le LIEU de la question, 3 à 7 mots, pour chacune des " + qs.length + " questions" + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0);
const fondPhoto = { type: "photo", fichier: "lieu-photo.jpg", url: "u", credit: { auteur: "Auteur Essai", licence: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:X.jpg" } };
const fondCarte = { type: "carte", tuiles: [{ src: "tuiles/12-1-1.png", x: 0, y: 0 }], largeur: 968, hauteur: 1240 };
pb = []; let ordres = new Set();
histo = [];
for (let n = 0; n < 40; n++) {
  const q = M.choisirQuestion(n, qs, histo), style = M.choisirStyle(n, histo), rep = M.reponse(D, M.filtrer(D, q.q), q.q, q.langue === "ar");
  const ouv = M.choisirOuverture(n, histo), fond = ouv === "carte-epingle" ? fondCarte : fondPhoto;
  const S = M.scenes(q, rep, style, n, D, fond, ouv), h0 = S[0][1], fin = S[S.length - 1][1];
  if (histo[0] && histo[0].ouverture === ouv) pb.push(`jour ${n} : même ouverture que la veille`);
  if (motsGrand(h0) > 8) pb.push(`jour ${n} : ${motsGrand(h0)} grands mots sur la 1re image`);
  if (!h0.includes(M.lieuDe(q, D).replace(/&/g, "&amp;"))) pb.push(`jour ${n} : lieu absent de la 1re image`);
  if (!/class="cadre"/.test(h0) || !(fond.type === "photo" ? /class="ph" src="lieu-photo\.jpg"/.test(h0) : /class="tu" src="tuiles\//.test(h0))) pb.push(`jour ${n} : ni photo ni carte derrière le titre`);
  if (!h0.includes(M.texteCredit(fond)) || !fin.includes(M.texteCredit(fond))) pb.push(`jour ${n} : crédit absent`);
  if (/Posez votre question|اطرح سؤالك|Es2el/.test(h0) || !/monagent\.clicvia\.com/.test(fin)) pb.push(`jour ${n} : « Posez votre question » pas à la fin`);
  if (!S.slice(1, -1).some(x => x[1].includes(`>${M.nb(rep.n)}<`))) pb.push(`jour ${n} : le vrai nombre d'annonces n'est pas en grand`);
  for (const [, h] of S) { const m = M.interdit(h.replace(/Photo : [^<]*Wikimedia Commons/, "")); if (m) pb.push(`jour ${n} : ${m}`); }
  if (/box-shadow:0 [1-9]|glow|neon|linear-gradient|radial-gradient|text-shadow/.test(S.map(x => x[1]).join(""))) pb.push(`jour ${n} : effet brillant (ombre, néon, dégradé)`);
  ordres.add(S.map(x => x[2]).join(">"));
  histo.unshift({ style, g: q.g, type: q.type, tr: q.tr, langue: q.langue, ouverture: ouv, date: "j" + n });
}
check("A+B. 40 jours de Reels : 1re image = lieu en grand (8 mots au plus), photo ou carte DERRIÈRE dans le cadre, crédit, vrai chiffre en grand, « Posez votre question » à la fin, rien d'interdit ni de brillant, ouverture différente de la veille" + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0);
// 24/12/2026 : test rouge depuis le 23/12 selon les annonces DU JOUR : depuis le 17/12 la scène « prix par quartier » vient toujours en premier et remplace
// « Surtout à… » : ces jours-là il ne reste que 2 ordres possibles (compte / prix). On vérifie donc la RÈGLE dans chaque cas, pas un total (§ 37, § 55.3).
{ const L = [...ordres], avec = L.filter(o => o.includes("prix-quartiers")), sans = L.filter(o => !o.includes("prix-quartiers"));
  check(`§ 49 : l'ordre des scènes du milieu change d'un jour à l'autre (avec prix par quartier : ${avec.length} ordres ; sans : ${sans.length})`,
    (avec.length === 0 || avec.length >= 2) && avec.every(o => o.startsWith("ouverture>prix-quartiers>")) && L.length >= 2); }
const srcReels = readFileSync(new URL("./reels.py", import.meta.url), "utf8");
const formatsImmo = JSON.parse((srcReels.match(/^FORMATS = (\[.*\])/m) || [, "[]"])[1].replace(/'/g, '"'));
const h1 = M.scenes(qs[0], M.reponse(D, M.filtrer(D, qs[0].q), qs[0].q), 0, 0, D, fondPhoto, "bulle-photo")[0][1];
check("pas comme l'Immobilier : ouvertures propres à Mon agent (aucun format des Reels de l'Immobilier), photo en DUOTONE dans un cadre ARRONDI (jamais plein écran), titre dans la bulle de l'agent avec l'avatar « M »",
  formatsImmo.length >= 4 && !M.OUVERTURES.some(o => formatsImmo.includes(o)) && /\.cadre\{[^}]*border-radius:64px/.test(h1) && /mix-blend-mode:multiply/.test(h1) && /mix-blend-mode:lighten/.test(h1)
  && /class="bulle"/.test(h1) && /class="avatar">M</.test(h1) && !/class="fond"|class="voile"|sur-photo/.test(h1));
// photo : jamais celle que l'Immobilier a publiée cette semaine pour ce gouvernorat
const photos = M.lirePhotos(), g0 = Object.keys(photos)[0], nb0 = photos[g0].length;
pb = [];
for (let s = 0; s < 6; s++) for (let n = 0; n < 6; n++) {
  const p = M.choisirPhoto(g0, n, "2026-11-30", [], [{ site: "immobilier", lieu: g0, date: "2026-11-27", photo: photos[g0][s % nb0].url }]);
  if (p && (p.index === s % nb0 || !M.reconnaissable(g0, p))) pb.push(`style ${s}, jour ${n}`);
}
const vieux = M.choisirPhoto(g0, 0, "2026-11-30", [], [{ site: "immobilier", lieu: g0, date: "2026-11-01", photo: photos[g0][0].url }]);
const toutes = M.choisirPhoto(g0, 0, "2026-11-30", [], photos[g0].map(p => ({ site: "immobilier", lieu: g0, date: "2026-11-29", photo: p.url })));
check("B. photo du lieu : jamais celle que l'Immobilier a publiée pour ce gouvernorat les 7 derniers jours (mémoire commune donnees/reseaux/), libre après ; toutes prises = la carte ; chaque photo a auteur + licence libre"
  + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0 && vieux && vieux.index === 0 && toutes === null
  && Object.values(photos).flat().every(p => p.auteur && /^(CC0|CC BY|CC BY-SA|Domaine public|Public domain)/i.test(p.licence) && !/NC|ND/.test(p.licence)));
// 29/11/2026 (Ahmed : « le lac et la forêt ne sont pas Ariana ») : seulement des photos où un Tunisien reconnaît le lieu, sinon la carte
const sel = M.lireSelection();
pb = [];
for (const [g, l] of Object.entries(photos)) {
  if (!sel[g] || sel[g].length !== l.length || !l.every(p => sel[g].some(x => x.titre === p.titre && typeof x.reconnaissable === "boolean"))) pb.push(`${g} : sélection incomplète`);
  for (let n = 0; n < 8; n++) { const p = M.choisirPhoto(g, n, "2026-11-30", [], []); if (p && !M.reconnaissable(g, p)) pb.push(`${g} : ${p.titre} non reconnaissable`); }
  for (const x of sel[g] || []) if (x.reconnaissable && /^(lac|campagne|plaine|collines?|désert|gorges|olivier|dunes|palmeraie|champs|parc national|montagne|entrée des gorges|vallée)/i.test(x.sujet)) pb.push(`${g} : paysage anonyme marqué reconnaissable (${x.titre})`);
}
const ar0 = [0, 1, 2, 3, 4, 5].map(n => M.choisirPhoto("ariana", n, "2026-11-30", [], [])).filter(Boolean);
check("B. photos reconnaissables : chaque photo que Mon agent peut prendre est marquée « reconnaissable » (centre-ville, monument, médina, port, plage), jamais un paysage anonyme ; Ariana = la rue du centre, jamais le lac de Sidi Thabet ; Gafsa, Kébili, Sidi Bouzid (aucune) = la carte"
  + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0 && ar0.length && ar0.every(p => !/Sidi Thabet/.test(p.titre)) && ["gafsa", "kebili", "sidi-bouzid"].every(g => M.choisirPhoto(g, 0, "2026-11-30", [], []) === null)
  && M.choisirPhoto("ariana", 0, "2026-11-30", [], [{ site: "immobilier", lieu: "ariana", date: "2026-11-29", photo: photos.ariana[0].url }]) === null);
// étiquette au-dessus du titre : naturelle, 4 mots au plus, sans « arabizi » (Ahmed : « Sou2el l Mon agent » sonnait faux)
pb = [];
for (const lg of ["fr", "ar", "tn"]) {
  const q = qs.find(x => x.langue === lg), h = M.scenes(q, M.reponse(D, M.filtrer(D, q.q), q.q, lg === "ar"), 0, 0, D, fondPhoto, "bulle-photo").map(x => x[1]);
  const lab = (h[0].match(/<div class="lab">([^<]*)<\/div>/) || [, ""])[1];
  if (!lab || lab.split(/\s+/).length > 4 || /[a-z][0-9]|[0-9][a-z]/i.test(lab) || /Sou2el/.test(lab)) pb.push(`${lg} : « ${lab} »`);
  if (/\b[a-z]*[2379][a-z]+\b/i.test(h.join(" ").replace(/<[^>]+>|S\+\d|https?:\S+|\d[\d\s ]*/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(w => /[a-z]/i.test(w) && /\d/.test(w)).join(" "))) pb.push(`${lg} : mot « arabizi » dans les images`);
}
check("étiquette « Question à Mon agent » / « سؤال لوكيلي » : naturelle, 4 mots au plus, aucun mot à chiffres (« Sou2el ») dans les images" + (pb.length ? " — " + pb.join(" ; ") : ""), pb.length === 0);
// § 59.6 (Ahmed, 29/11/2026) : rien qui fasse « fait par une IA »
pb = [];
for (let n = 0; n < 40; n++) {
  const q = M.choisirQuestion(n, qs, histo.slice(n)), rep = M.reponse(D, M.filtrer(D, q.q), q.q, q.langue === "ar");
  for (const r of ["facebook", "instagram"]) { const t = M.ajouterCredit(M.legende(q, rep, n, "2026-11-10", r), fondPhoto), e = M.verifierTexte(t); if (e) pb.push(`jour ${n} ${r} : ${e}`); }
}
check("§ 59.6 : légendes de 40 jours sans phrase toute faite et avec 2 émojis au plus" + (pb.length ? " — " + pb.slice(0, 3).join(" ; ") : ""), pb.length === 0);
check("§ 59.6 : le contrôle refuse « Découvrez », « Ne manquez pas », « Plongez dans », « Dans un monde où », « اكتشف », « لا تفوّت » et 3 émojis",
  ["Découvrez nos annonces", "Ne manquez pas ça", "Plongez dans le marché", "Dans un monde où tout va vite", "اكتشف الآن", "لا تفوّت الفرصة", "Bon 👇 👉 🏠"].every(t => M.verifierTexte(t)) && !M.verifierTexte("232 annonces à Sousse 👇"));
const avecCredit = M.ajouterCredit("a\n\n#Tunisie", fondPhoto);
check("§ 59.6 : crédit du photographe dans la légende quand il y a une photo (avant les mots-dièse), OpenStreetMap pour une carte",
  /Photo : Auteur Essai, CC BY-SA 4\.0, Wikimedia Commons \(https:\/\/commons/.test(avecCredit) && avecCredit.indexOf("Photo") < avecCredit.indexOf("#Tunisie")
  && /© contributeurs OpenStreetMap/.test(M.ajouterCredit("a", fondCarte)) && /ajouterCredit\(textes\[k\], reel\.fond\)/.test(src) && /verifierTexte\(t\)/.test(src));

// 29/11/2026 — PORTE commune (§ 59.7) : le Reel de chaque jour passe la porte ; la porte refuse ce qui doit l'être ; mémoire commune
import * as PORTE from "./publication-reseaux/porte.mjs";
check("porte : l'attente de Mon agent est celle de la porte commune (créneau « jour » de regles-publication.json)",
  [[10, 0], [15, 0], [21, 0], [2, 13], [8, 23]].every(([h, m]) => JSON.stringify(M.attente(t(h, m))) === JSON.stringify(PORTE.attente("monagent-post", "jour", t(h, m)))));
pb = []; histo = [];
for (let n = 0; n < 40; n++) {
  const q = M.choisirQuestion(n, qs, histo), style = M.choisirStyle(n, histo), rep = M.reponse(D, M.filtrer(D, q.q), q.q, q.langue === "ar");
  const ouv = M.choisirOuverture(n, histo), fond = ouv === "carte-epingle" ? fondCarte : fondPhoto;
  const S = M.scenes(q, rep, style, n, D, fond, ouv);
  const textes = ["facebook", "instagram"].map(r => M.ajouterCredit(M.legende(q, rep, style, "2026-11-30", r), fond));
  const pub = { robot: "monagent-post", site: "monagent", genre: "reel", date: "2026-11-30", creneau: "jour", etape: "fabrication", lieu: q.g,
    noms_lieu: [M.lieuDe(q, D), D.g[q.gi][1]], titre: M.titreLieu(q, D), images: S.map(([, h, nom]) => ({ infos: (h.match(/class="chiffre"/g) || []).length || (nom === "quartiers" ? 1 : 0) })),
    mise: ouv, fond: { type: fond.type, ...(fond.credit ? { credit: fond.credit, photo: fond.url } : {}) }, photo: fond.url || null, textes };
  const v = PORTE.verifier(pub, []);
  if (!v.ok) pb.push(`jour ${n} : ${v.refus.map(x => x.message).join(" ; ")}`);
  histo.unshift({ style, g: q.g, type: q.type, tr: q.tr, langue: q.langue, ouverture: ouv, date: "j" + n });
}
check("porte : 40 jours de Reels de Mon agent passent la porte commune (lieu en titre, une info par image, crédit, mise en page propre)" + (pb.length ? " — " + pb.slice(0, 2).join(" | ") : ""), pb.length === 0);
const q0 = M.choisirQuestion(5, qs, [], []);
check("porte : jamais le gouvernorat que l'Immobilier a déjà publié aujourd'hui (évité au choix de la question)",
  M.choisirQuestion(5, qs, [], [q0.g]).g !== q0.g && M.freres([{ site: "immobilier" }, { site: "monagent" }, { site: "clicvia" }]).length === 1);
const pubPhoto = { robot: "monagent-post", site: "monagent", genre: "reel", date: "2026-11-30", creneau: "jour", etape: "fabrication", lieu: "ariana", noms_lieu: ["Ariana"],
  titre: "Ariana : un S+2 à louer ?", images: [{ infos: 0 }, { infos: 1 }], mise: "bulle-photo", fond: { type: "photo", photo: "https://x/p.jpg", credit: fondPhoto.credit }, photo: "https://x/p.jpg",
  textes: [M.ajouterCredit("a", fondPhoto)] };
check("porte : refuse un Reel de Mon agent avec la photo que l'Immobilier a publiée cette semaine, la mise en page de l'Immobilier, ou une capture sans lieu",
  !PORTE.verifier(pubPhoto, [{ site: "immobilier", lieu: "sousse", date: "2026-11-28", photo: "https://x/p.jpg" }]).ok
  && !PORTE.verifier({ ...pubPhoto, mise: "carte" }, []).ok && !PORTE.verifier({ ...pubPhoto, titre: "J'ai trouvé 232 annonces", fond: { type: "uni" } }, []).ok && PORTE.verifier(pubPhoto, []).ok);
{
  const dos = mkdtempSync(join(tmpdir(), "memoire-"));
  try {
    M.noterCommune({ date: "2026-11-30", g: "ariana", style: 7, question: "S+2 à Ariana ?", fb: "https://www.facebook.com/reel/123", ig: "https://www.instagram.com/reel/AbC/" }, pubPhoto, dos);
    M.noterCommune({ date: "2026-11-29", g: "sousse", fb: "déjà publiée" }, pubPhoto, dos);
    const m = PORTE.lireMemoire(dos);
    check("mémoire commune : Mon agent note site, lieu, photo, mise en page, réseaux et id du Reel Facebook (rien pour « déjà publiée »)",
      m.length === 1 && m[0].site === "monagent" && m[0].lieu === "ariana" && m[0].photo === "https://x/p.jpg" && m[0].mise === "bulle-photo" && m[0].reseaux.facebook.id === "123" && m[0].reseaux.instagram.lien);
  } finally { rmSync(dos, { recursive: true, force: true }); }
}
check("porte : la publication passe la porte AVANT Facebook et Instagram (jeton, heure ; « pas maintenant » = rien sans rouge) et la note dans la mémoire commune",
  src.indexOf("PORTE.verifier(pub,") > 0 && src.indexOf("PORTE.verifier(pub,") < src.indexOf("post.fb = await publierFacebook") && /noterCommune\(post, pub\)/.test(src) && /every\(x => x\.souple\)/.test(src)
  && !/donnees", "reels\.json"/.test(src));

// image : 1080 × 1350 en JPEG (seulement si Chrome est là)
if (M.navigateur()) {
  const dossier = mkdtempSync(join(tmpdir(), "monagent-"));
  try {
    const sauve = process.env.HOME; process.env.HOME = sauve;
    const q = M.choisirQuestion(3, qs, []), rep = M.reponse(D, M.filtrer(D, q.q), q.q, q.langue === "ar");
    const base = join(dossier, "essai");
    const { writeFileSync } = await import("fs");
    writeFileSync(base + ".html", M.html(q, rep, 2));
    M.photographier(base + ".html", base + ".png"); M.enJpeg(base + ".png", base + ".jpg");
    const j = readFileSync(base + ".jpg");
    const dims = (() => { let i = 2; while (i < j.length) { if (j[i] !== 0xff) return null; const m = j[i + 1], l = j.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc2) return [j.readUInt16BE(i + 7), j.readUInt16BE(i + 5)]; i += 2 + l; } return null; })();
    check("image : JPEG de 1080 × 1350 (recadrée : le navigateur sans écran ne dessine pas le bas de la fenêtre)", j[0] === 0xff && j[1] === 0xd8 && dims && dims[0] === M.W && dims[1] === M.H && statSync(base + ".jpg").size > 20000);
    const ff = (await import("child_process")).spawnSync(process.env.FFMPEG || "ffmpeg", ["-version"]);
    if (ff.status === 0) {
      M.enVideo(base + ".jpg", base + ".mp4", 2, 3);
      const v = readFileSync(base + ".mp4");
      check("Reel : fichier MP4 fabriqué (image + musique), de taille raisonnable pour Instagram", v.slice(4, 8).toString() === "ftyp" && v.length > 50000 && v.length < 15e6);
      // Reel en scènes (photo d'essai fabriquée ici : aucune lecture de Wikimedia dans le test)
      (await import("child_process")).spawnSync(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=s=1280x960", "-frames:v", "1", join(dossier, "lieu-photo.jpg")]);
      const S = M.scenes(q, rep, 2, 3, D, fondPhoto, "bulle-photo");
      const pngs = S.map(([, h], i) => { writeFileSync(join(dossier, `s${i}.html`), h); return M.photographierScene(join(dossier, `s${i}.html`), join(dossier, `s${i}.png`)); });
      const [f2, ...a2] = M.commandeReel(pngs, S.map(x => x[0]), 3, join(dossier, "r.mp4"));
      const r2 = (await import("child_process")).spawnSync(f2, a2);
      const pr = (await import("child_process")).spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "csv=p=0", join(dossier, "r.mp4")]);
      const sortie = String(pr.stdout || "");
      check("Reel en scènes : MP4 1080 × 1920 de 8 à 15 s (ouverture, chiffres, fin)", r2.status === 0 && /1080,1920/.test(sortie) && (d => d >= 8 && d <= 15)(parseFloat(sortie.split("\n").filter(Boolean).pop())));
    } else console.log("(Reel non testé : ffmpeg introuvable)");
  } finally { rmSync(dossier, { recursive: true, force: true }); }
} else console.log("(image non testée : Chrome introuvable)");

// 27/12/2026 : vidéo prévue (déjà validée par Ahmed) : complète, conforme à la porte, seulement à sa date ; une vidéo refusée laisse la publication habituelle
{
  const { readdirSync, cpSync, writeFileSync: ecr } = await import("fs");
  const dates = readdirSync(M.PREVUS).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5));
  check("vidéos prévues : fichiers complets, textes et porte acceptés", dates.every(d => { const p = M.videoPrevue(d, 10, [], []); return p && p.post.date === d && p.post.porte.mise === "question-prix"; }));
  check("vidéos prévues : rien à une autre date", M.videoPrevue("2020-01-01", 10, [], []) === null);
  const essai = mkdtempSync(join(tmpdir(), "prevus-"));
  for (const d of dates.slice(0, 1)) {
    for (const f of [".mp4", ".jpg", "-couverture.jpg"]) cpSync(join(M.PREVUS, d + f), join(essai, d + f));
    const j = JSON.parse(readFileSync(join(M.PREVUS, d + ".json"), "utf8"));
    ecr(join(essai, d + ".json"), JSON.stringify({ ...j, facebook: j.facebook + "\nClicvia" }));
    check("vidéo prévue avec un mot interdit : refusée", M.videoPrevue(d, 10, [], [], essai) === null);
    ecr(join(essai, d + ".json"), JSON.stringify(j)); rmSync(join(essai, d + ".mp4"));
    check("vidéo prévue sans son fichier vidéo : refusée", M.videoPrevue(d, 10, [], [], essai) === null);
  }
  rmSync(essai, { recursive: true, force: true });
}

console.log(ko ? `${ko} ÉCHEC(S), ${ok} réussite(s)` : `${ok}/${ok} vérifications réussies — tout est bon.`);
process.exit(ko ? 1 : 0);
