// Test du robot « Reel du jour du site voiture » (03/12/2026) : node tools/test_voiture_post.mjs
// Aucun réseau, aucun jeton, rien n'est publié, rien n'est écrit dans le dépôt : données inventées (même forme que voiture.clicvia.com/donnees/).
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import * as V from "./voiture_post.mjs";
import * as PORTE from "./publication-reseaux/porte.mjs";
import * as MQ from "./musiques/musiques.mjs";

const ICI = dirname(fileURLToPath(import.meta.url)), RACINE = join(ICI, "..");
let ok = 0, ko = 0;
const check = (nom, c) => { if (c) ok++; else { ko++; console.log("ÉCHEC " + nom); } };
const lire = f => readFileSync(join(RACINE, f), "utf8");
// Un test ne doit jamais écrire d'annotation ::warning:: dans le journal du robot (11/12/2026 : l'essai « données du 30/11 » ci-dessous
// laissait « données du site voiture du 2026-11-30 (plus de 2 jours) » dans chaque journal de voiture-post, pris pour une vraie panne).
// muet(f) garde les messages pour les vérifier ; un ::warning:: sorti hors de muet() fait échouer le test.
const logVrai = console.log; let avertissementsPerdus = 0;
console.log = (...m) => { if (m.join(" ").includes("::warning::")) avertissementsPerdus++; logVrai(...m); };
const muet = f => { const sortie = []; const avant = console.log; console.log = (...m) => sortie.push(m.join(" ")); try { return [f(), sortie]; } finally { console.log = avant; } };

// ---- données inventées
const A = (id, o) => ({ id, src: "tayara", url: "https://www.tayara.tn/item/" + id, titre: "Peugeot à vendre tel 98 000 000", cat: "voiture", tr: "vente", etat: "occasion",
  marque: "Peugeot", modele: "208", annee: 2020, km: 90000, energie: "essence", boite: "manuelle", gouv: "sousse", deleg: "Sousse Ville", prix: 30000,
  photo: "https://www.tayara.tn/mediaGateway/resize-image?img=x", est: 36000, n: 1, nc: 5, ec: -17, ...o });
const D = { maj: "2026-12-03", genre: "bonnes", annonces: [
  A("a1", {}), A("a2", { marque: "Kia", modele: "Rio", gouv: "tunis", ec: -22, prix: 40000, est: 51000 }),
  A("a3", { marque: "Kia", modele: "Rio", gouv: "tunis", ec: -22, prix: 40000, est: 51000 }),          // la même voiture publiée deux fois
  A("a4", { ec: -5 }), A("a5", { ec: -55 }), A("a6", { nc: 2 }), A("a7", { tr: "location" }), A("a8", { gouv: null }), A("a9", { est: null, ec: null }),
  A("a10", { marque: "Mercedes", modele: "Classe C", gouv: "sidi-bouzid", ec: -12 }), A("a11", { marque: "Renault", modele: "Clio", gouv: "le-kef", ec: -9 })],
  marche: { top: [["Volkswagen Golf", 181], ["Renault Clio", 158]], total_ventes: 3451 },
  neuf: { versions: [{ marque: "Kia", modele: "Rio", prix: 59990, energie: "essence" }, { marque: "Bako", modele: "Bee", prix: 18260, energie: "électrique" },
    { marque: "Suzuki", modele: "Celerio", prix: 28457, energie: "essence" }] } };

// 1. bonnes affaires sûres seulement
const L = V.affaires(D), ids = L.map(a => a.id);
check("affaires : vente d'occasion, avis de l'IA (≥ 3 semblables), 8 à 40 % sous l'estimation, gouvernorat connu, doublons retirés, la meilleure d'abord",
  ids.join() === "a2,a1,a10,a11");
// 2. variété (§ 49)
check("choix : jamais une annonce déjà publiée, jamais le modèle des 3 derniers Reels, jamais le gouvernorat de la veille",
  V.choisirAnnonce(L, []).id === "a2" && V.choisirAnnonce(L, [{ id: "a2", modele: "Kia Rio", g: "tunis" }]).id === "a1"
  && V.choisirAnnonce(L, [{ id: "x", modele: "Peugeot 208", g: "tunis" }, { modele: "Kia Rio" }]).id === "a10"
  && V.choisirAnnonce(L, [{ id: "x", modele: "Fiat Uno", g: "sousse" }]).id === "a2");
check("style : palette et police différentes des 3 derniers Reels", (() => { const h = [{ style: 0 }, { style: 1 }, { style: 2 }], s = V.choisirStyle(0, h);
  return h.every(x => s % V.PALETTES.length !== x.style % V.PALETTES.length && s % V.POLICES.length !== x.style % V.POLICES.length); })());
// 3. titre de la 1re image : le LIEU, 3 à 8 mots, pour tous les gouvernorats et les deux langues (§ 59.5)
const longs = Object.keys(V.GOUV).flatMap(g => ["fr", "ar"].map(lg => ({ g, lg, t: V.titre({ mode: "affaire", lg, a: A("t", { gouv: g, marque: "Mercedes-Benz", modele: "Classe GLE Coupé" }) }) })));
const pbT = longs.filter(x => { const n = PORTE.mots(x.t).length; return n < 3 || n > 8 || !V.nomsLieu(x.g).some(l => PORTE.sansAccents(x.t).includes(PORTE.sansAccents(l))); });
check("titre : lieu dedans, 3 à 8 mots, 24 gouvernorats × FR / AR" + (pbT.length ? " — " + pbT.map(x => x.t).join(" | ") : ""), pbT.length === 0);
check("titre : « au Kef », jamais « à Le Kef »", V.titre({ mode: "affaire", lg: "fr", a: A("k", { gouv: "le-kef" }) }) === "Bonne affaire au Kef : Peugeot 208");
// 4. contenu du jour, légendes (§ 59.6), lien touchable, aucun concurrent
const c = { ...V.contenuDuJour(D, "2026-12-03", []), D };
const cAr = { ...V.contenuDuJour(D, "2026-12-04", []), D };
check("contenu : jour pair en français, jour impair en arabe, meilleure affaire, fait du marché qui tourne", c.mode === "affaire" && c.lg === "fr" && cAr.lg === "ar" && c.a.id === "a2"
  && V.faitsDuJour(D, c.a, 0)[0] === "neuf-modele" && V.faitsDuJour(D, c.a, 1)[0] === "top" && V.faitsDuJour(D, A("z", { marque: "Fiat" }), 0)[0] === "top");
const textes = [c, cAr].flatMap(x => ["facebook", "instagram"].map(r => V.legende(x, "2026-12-03", r)));
check("légendes : aucune phrase toute faite, 2 émojis au plus, chiffres datés", textes.every(t => PORTE.verifier({ robot: "voiture-post", site: "voiture", genre: "photo", date: "2026-12-03",
  creneau: "jour", mise: "fiche", fond: { type: "maison" }, etape: "fabrication", textes: [t] }).ok && /03\/12\/2026/.test(t)));
check("légendes : vrais chiffres (prix demandé, estimation, écart, nombre de semblables)", /40 000 DT/.test(textes[0]) && /51 000 DT/.test(textes[0]) && /22 %/.test(textes[0]) && /5 annonces semblables/.test(textes[0]));
check("lien touchable sur Facebook (annonces du modèle + mesure des clics), « lien dans la bio » sur Instagram, /ar/ en arabe",
  textes[0].includes("https://voiture.clicvia.com/?modele=Kia%20Rio&utm_source=facebook&utm_medium=reel&utm_campaign=voiture-2026-12-03") && /lien dans la bio/.test(textes[1])
  && textes[2].includes("https://voiture.clicvia.com/ar/?modele=") && /الرابط في البيو/.test(textes[3]));
check("aucun nom de site d'annonces ni de concurrent, ni le texte ni la photo de l'annonce (FR + AR, légendes + images)",
  [...textes, V.htmlPhoto(c), V.htmlPhoto(cAr)].every(t => !V.concurrent(t) && !t.includes("98 000 000") && !/mediaGateway/i.test(t)));
check("garde-fou : un nom de concurrent est attrapé", V.concurrent("vu sur Tayara") === "tayara" && V.concurrent("automobile.tn") === "automobile.tn");
// 5. scènes du Reel : une grande information par image, crédit de la carte, jamais la photo de l'annonce ; la porte accepte le Reel
const fond = { type: "carte", tuiles: [{ src: "tuiles/1.png", x: 0, y: 0 }], largeur: 1080, hauteur: 1260 };
for (const ouv of V.OUVERTURES) {
  const S = V.scenes(c, ouv === "photo-ville" ? { type: "photo", fichier: "lieu-photo.jpg", url: "https://upload.wikimedia.org/x.jpg", credit: { auteur: "Auteur", licence: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:x.jpg" } } : fond, ouv, 3);
  const f = ouv === "photo-ville" ? { type: "photo", url: "https://upload.wikimedia.org/x.jpg", credit: { auteur: "Auteur", licence: "CC BY-SA 4.0", page: "p" } } : { type: "carte" };
  const t = textes.slice(0, 2).map(x => V.ajouterCredit(x, f.type === "photo" ? "Photo : Auteur, CC BY-SA 4.0, Wikimedia Commons" : "Carte : © contributeurs OpenStreetMap"));
  const v = PORTE.verifier({ robot: "voiture-post", site: "voiture", genre: "reel", date: "2026-12-03", creneau: "jour", lieu: "tunis", noms_lieu: V.nomsLieu("tunis"), titre: V.titre(c),
    images: S.map(([, h]) => ({ infos: (h.match(/class="chiffre"/g) || []).length })), mise: ouv, fond: { type: f.type, photo: f.url, credit: f.credit }, etape: "fabrication", textes: t }, []);
  check(`Reel « ${ouv} » : 5 scènes, 1 grand chiffre au plus par image, crédit visible, porte OK` + (v.ok ? "" : " — " + v.refus.map(x => x.message).join(" ; ")),
    v.ok && S.length === 5 && S.every(([, h]) => (h.match(/class="chiffre"/g) || []).length <= 1) && /OpenStreetMap|Wikimedia Commons/.test(S[0][1]) && S.every(([, h]) => !V.concurrent(h)));
}
// 6. pas de bonne affaire : Reel « marché de la semaine » (lieu = Tunisie) ; données périmées : pas de publication
const cM = { ...V.contenuDuJour({ ...D, annonces: [] }, "2026-12-03", []), D: { ...D, annonces: [] } };
check("sans bonne affaire : Reel du marché (modèle le plus proposé, total, neuf le moins cher hors micro-voiture électrique)", cM.mode === "marche"
  && cM.faits.join() === "top,total,neuf-moins-cher" && V.neufMoinsCher(D).modele === "Celerio" && /Tunisie/.test(V.titre(cM)) && PORTE.mots(V.titre(cM)).length <= 8);
const [perime, msgPerime] = muet(() => V.fabriquer("2026-12-03", { ...D, maj: "2026-11-30" }, "/inexistant"));
check("données de plus de 2 jours : rien n'est publié (jamais de chiffres périmés), avertissement gardé hors du journal", V.ageJours("2026-11-30", "2026-12-03") > 2
  && perime === null && msgPerime.some(m => /::warning::.*2026-11-30.*plus de 2 jours/.test(m)));
// 7. branchements : règles communes, musique, heure, réveil, workflow
const R = PORTE.REGLES.robots["voiture-post"];
check("porte : robot voiture-post déclaré (1 par jour, 19:20 UTC = 20h20 à Tunis), mises en page propres au site", R && R.par_jour === 1 && R.creneaux.jour.cible === "19:20"
  && V.OUVERTURES.every(o => PORTE.REGLES.mises.voiture.includes(o)) && PORTE.REGLES.mises.voiture.includes("fiche"));
check("heure : attend 20h20 ; trop tard après 22h30 (heure de Tunis) = rien, sans rouge", PORTE.attente("voiture-post", "jour", new Date("2026-12-03T16:00:00Z")).minutes === 200
  && !PORTE.attente("voiture-post", "jour", new Date("2026-12-03T21:45:00Z")).publier);
check(`musique : au moins 15 musiques libres permises au site voiture (${MQ.candidates("voiture").length})`, MQ.candidates("voiture").length >= 15
  && MQ.choisirMusique({ site: "voiture", date: "2026-12-03", n: 1 }) !== null);
const wf = lire(".github/workflows/voiture-post.yml");
check("workflow : attend le créneau (porte.mjs attendre voiture-post jour), sorties oui/non, essai sans publier, mémoire commune enregistrée",
  /porte\.mjs attendre voiture-post jour/.test(wf) && !/!= '0'|== '1' && steps/.test(wf) && /git add [^\n]*donnees\/reseaux/.test(wf) && /essai != '1'/.test(wf));

check("aucune annotation ::warning:: écrite par le test dans le journal du robot (essais d'erreur passés par muet())", avertissementsPerdus === 0);
console.log(`${ok}/${ok + ko} vérifications du robot voiture réussies.`);
process.exit(ko ? 1 : 0);
