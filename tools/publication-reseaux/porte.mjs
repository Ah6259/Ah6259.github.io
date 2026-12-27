// PORTE COMMUNE des publications sur les réseaux (règle commune § 59.7, 29/11/2026, « Fait » d'Ahmed) — module commun de
// projets-ahmed « outils communs/publication-reseaux/ », recopié TEL QUEL dans chaque dépôt qui publie (synchroniser.py ; copie vérifiée
// par son empreinte porte.empreinte et par test_porte.mjs). Ne jamais modifier une copie : modifier ici, puis synchroniser.
//
// Tout robot qui publie (Reel, photo ou lien ; Instagram ou Facebook ; présent ou futur) :
//   1. appelle verifier(pub, memoire) JUSTE AVANT de publier : la moindre règle non tenue = rien n'est publié (le robot lit `refus`) ;
//   2. écrit sa publication dans la MÉMOIRE COMMUNE (noter) : site, date, créneau, lieu, photo, mise en page, format, accroche, réseaux, ids ;
//   3. est mesuré chaque semaine (vues par publication, jointes à la mémoire : tools/stats_reseaux.py du portail) et choisit ses formats
//      avec choisir() (plus souvent ce qui est vu, jamais un seul format : variété § 49 gardée) ;
//   4. est contrôlé chaque jour (publication du jour vraiment en ligne et visible de tous : tools/controle_publications.mjs du portail).
// Règles (une seule fois, pour tous) : regles-publication.json. Python (reels.py…) : porte.py appelle ce fichier (`node porte.mjs <commande>`).
// Le jeton n'est JAMAIS affiché ni écrit. Aucune fonction ici ne publie quoi que ce soit.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath, pathToFileURL } from "url";

const ICI = dirname(fileURLToPath(import.meta.url));
export const REGLES = JSON.parse(readFileSync(join(ICI, "regles-publication.json"), "utf8"));
export const GRAPH = "https://graph.facebook.com/v21.0";

// ---------------------------------------------------------------- petits outils
export const sansAccents = s => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ]/g, "'").toLowerCase().replace(/\s+/g, " ").trim();
export const mots = s => String(s || "").replace(/<[^>]+>/g, " ").split(/[\s  ]+/).filter(w => /[\p{L}\p{N}]/u.test(w));
export const emojis = t => (String(t || "").replace(/[©®™]/g, "").match(/\p{Extended_Pictographic}/gu) || []).length;
const phrases = (R = REGLES) => R.phrases_toutes_faites.map(p => new RegExp(p, "iu"));
const minutesDe = hhmm => { const [h, m] = String(hhmm).split(":").map(Number); return h * 60 + m; };
const minutesUTC = d => d.getUTCHours() * 60 + d.getUTCMinutes();
const jours = (a, b) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 864e5);
export const familleDe = (site, R = REGLES) => Object.entries(R.familles || {}).find(([, f]) => f.sites.includes(site)) || null;

// ---------------------------------------------------------------- 1. LA PORTE
// pub = { robot, site, genre: "reel"|"reel-idee"|"photo"|"lien", date: "AAAA-MM-JJ", heure: ISO, programme: bool, creneau, etape: "fabrication"|"publication",
//         essai: bool, lieu, noms_lieu: [...], titre, images: [{ infos }], fond: { type: "photo"|"carte"|"uni"|"maison", photo, credit: { auteur, licence, page } },
//         textes: [...], mise, jeton: { valide, durable, autorisations: [...] } }
// renvoie { ok, refus: [{ code, message, souple }], notes: [...] } ; souple = « pas maintenant » (heure) : pas de publication, sans rouge (§ 55.6)
export function verifier(pub, memoire = [], R = REGLES) {
  const refus = [], notes = [], non = (code, message, souple = false) => refus.push({ code, message, souple });
  const regles = R.genres[pub.genre];
  if (!regles) return { ok: false, refus: [{ code: "genre", message: `genre inconnu « ${pub.genre} » (reel, photo, lien)`, souple: false }], notes };
  const robot = R.robots[pub.robot];
  if (!robot) non("robot", `robot « ${pub.robot} » absent de regles-publication.json (un nouveau robot s'y déclare : site, créneaux, autorisations)`);
  const textes = (pub.textes || []).filter(t => t != null);
  const a = r => regles.includes(r);
  if (!textes.length) non("texte", "aucun texte à publier");
  if (a("texte")) {
    const titres = [pub.titre, ...(pub.images || []).map(i => i.titre)].filter(Boolean);
    for (const t of [...textes, ...titres]) { const p = phrases(R).find(r => r.test(t)); if (p) { non("texte", `phrase toute faite « ${t.match(p)[0]} » (§ 59.6)`); break; } }
  }
  if (a("emojis")) textes.forEach((t, i) => { if (emojis(t) > R.emojis_max) non("emojis", `texte ${i + 1} : ${emojis(t)} émojis (${R.emojis_max} au plus, § 59.6)`); });
  const fond = pub.fond || { type: "uni" };
  if (a("credit")) {
    if (fond.type === "photo") {
      const c = fond.credit || {};
      if (!c.auteur || !c.licence) non("credit", "photo sans auteur ou sans licence (§ 59.6 : vraie photo, licence libre, nom du photographe)");
      else textes.forEach((t, i) => { if (!t.includes(c.auteur) || !t.includes(c.licence)) non("credit", `texte ${i + 1} sans le crédit de la photo (${c.auteur}, ${c.licence})`); });
      if (/\b(NC|ND)\b/.test(c.licence || "")) non("credit", `licence ${c.licence} : pas une licence libre pour une publication`);
    } else if (fond.type === "carte") textes.forEach((t, i) => { if (!/OpenStreetMap/.test(t)) non("credit", `texte ${i + 1} sans « © contributeurs OpenStreetMap » (carte)`); });
  }
  if (a("fond") && !R.fonds_reel.includes(fond.type)) non("fond", `Reel sans vraie photo ni carte derrière le titre (fond « ${fond.type} », § 59.5)`);
  if (a("titre_lieu")) {
    const [mi, ma] = R.titre_mots, n = mots(pub.titre).length, noms = (pub.noms_lieu || []).filter(Boolean);
    if (!pub.titre) non("titre_lieu", "1re image sans titre (§ 59.5)");
    else {
      if (!noms.length) non("titre_lieu", "le robot n'a pas donné le nom du lieu (noms_lieu)");
      else if (!noms.some(x => sansAccents(pub.titre).includes(sansAccents(x)))) non("titre_lieu", `le titre « ${pub.titre} » ne contient pas le lieu (${noms.join(" / ")})`);
      if (n < mi || n > ma) non("titre_lieu", `titre de ${n} mots (${mi} à ${ma}) : « ${pub.titre} »`);
    }
  }
  if (a("titre_sujet")) {            // § 59.9 : « une vidéo = une idée » : le sujet en 1 à 7 mots (« 150 000 » = un mot, 27/12/2026) sur la 1re image, sans lieu obligatoire
    const [mi, ma] = R.titre_sujet_mots, n = pub.titre ? pub.titre.trim().replace(/(\d)\s(?=\d{3}(?!\d))/g, "$1").split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m)).length : 0;
    if (n < mi || n > ma) non("titre_sujet", `sujet de ${n} mots (${mi} à ${ma}, § 59.9) : « ${pub.titre || ""} »`);
  }
  if (a("une_info")) (pub.images || []).forEach((im, i) => { if ((im.infos || 0) > R.infos_par_image_max) non("une_info", `image ${i + 1} : ${im.infos} grandes informations (une seule, § 59.5)`); });
  const fam = familleDe(pub.site, R);
  if (a("famille") && fam) {
    const [, f] = fam, freres = memoire.filter(e => e && e.site !== pub.site && f.sites.includes(e.site));
    const photo = pub.photo || fond.photo;
    if (photo) { const e = freres.find(e => e.photo === photo && Math.abs(jours(pub.date, e.date)) <= f.jours_meme_photo); if (e) non("famille", `même photo que ${e.site} le ${e.date} (jamais deux sites de la famille avec la même photo la même semaine)`); }
    if (pub.lieu) { const e = freres.find(e => e.lieu === pub.lieu && e.date === pub.date); if (e) non("famille", `${e.site} a déjà publié sur « ${pub.lieu} » le même jour`); }
  }
  if (a("mise") && R.mises[pub.site]) {
    if (!pub.mise) non("mise", "mise en page non donnée (identité propre du site)");
    else if (!R.mises[pub.site].includes(pub.mise)) {
      const autre = Object.entries(R.mises).find(([s, l]) => s !== pub.site && l.includes(pub.mise));
      non("mise", autre ? `mise en page « ${pub.mise} » = celle de ${autre[0]} (même famille : jamais pareil)` : `mise en page « ${pub.mise} » inconnue (la déclarer dans regles-publication.json, mises.${pub.site})`);
    }
  }
  const avantPublication = pub.etape === "fabrication" || pub.essai;
  if (a("jeton")) {
    if (avantPublication) notes.push("jeton non examiné (" + (pub.essai ? "essai" : "fabrication") + ")");
    else {
      const j = pub.jeton;
      if (!j) non("jeton", "jeton non examiné avant la publication (examinerJeton)");
      else {
        if (j.valide === false) non("jeton", "jeton refusé par Facebook : le refaire (GERER SANS CLAUDE)" + (j.raison ? " — " + j.raison : ""));
        else if (j.valide == null) non("jeton", "examen du jeton impossible (Facebook ou réseau en panne, pas un jeton à refaire)" + (j.raison ? " — " + j.raison : ""));
        else if (j.durable !== true) non("jeton", "jeton d'une durée limitée : l'étape « Étendre le token d'accès » a été manquée");
        const manque = (robot && j.autorisations && j.autorisations.length) ? robot.autorisations.filter(x => !j.autorisations.includes(x)) : [];
        if (manque.length) non("jeton", "autorisations manquantes : " + manque.join(", "));
        if (j.autorisations && !j.autorisations.length) notes.push("autorisations du jeton non lues");
      }
    }
  }
  if (a("heure") && !avantPublication && pub.programme && robot) {
    const c = robot.creneaux[pub.creneau];
    if (!c) non("heure", `créneau « ${pub.creneau} » inconnu pour ${pub.robot}`);
    else {
      const m = minutesUTC(new Date(pub.heure || Date.now())), H = R.heure;
      if (m < minutesDe(c.cible) - H.avance_minutes || m > minutesDe(c.limite) + H.marge_minutes)
        non("heure", `${new Date(pub.heure || Date.now()).toISOString().slice(11, 16)} UTC : hors de la fenêtre du créneau ${pub.creneau} (${c.cible}-${c.limite} UTC)`, true);
    }
  }
  return { ok: refus.length === 0, refus, notes };
}
export function porte(pub, memoire, R = REGLES) {
  const v = verifier(pub, memoire, R);
  if (!v.ok) { const e = new Error("publication refusée par la porte (§ 59.7) : " + v.refus.map(x => x.message).join(" ; ")); e.refus = v.refus; e.souple = v.refus.every(x => x.souple); throw e; }
  return v;
}

// ---------------------------------------------------------------- heure de publication (créneaux de regles-publication.json)
export function attente(robot, creneau, maintenant = new Date(), R = REGLES) {
  const c = ((R.robots[robot] || {}).creneaux || {})[creneau];
  if (!c) return { publier: false, raison: `créneau « ${creneau} » inconnu pour ${robot}` };
  const m = minutesUTC(maintenant), cible = minutesDe(c.cible), limite = minutesDe(c.limite);
  if (m > limite) return { publier: false, raison: `trop tard (${maintenant.toISOString().slice(11, 16)} UTC, limite ${c.limite}) : pas de publication à une heure où personne ne regarde` };
  const min = Math.max(0, cible - m);
  if (min > R.heure.attente_max_minutes) return { publier: false, raison: `trop tôt (${min} min d'attente, plus qu'un passage GitHub ne permet) : un passage suivant publiera` };
  return { publier: true, minutes: min };
}

// ---------------------------------------------------------------- 2. LA MÉMOIRE COMMUNE (un fichier par robot dans le même dossier :
// jamais de conflit git entre deux robots qui enregistrent en même temps ; lireMemoire() réunit tout)
export function lireMemoire(dossier) {
  if (!existsSync(dossier)) return [];
  const tout = [];
  for (const f of readdirSync(dossier).filter(f => /^memoire-.+\.json$/.test(f))) {
    try { const d = JSON.parse(readFileSync(join(dossier, f), "utf8")); for (const p of d.posts || []) tout.push({ robot: d.robot, ...p }); } catch (e) { /* fichier abîmé : ignoré, jamais bloquant */ }
  }
  return tout.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.heure || "").localeCompare(a.heure || ""));
}
const cle = e => [e.date, e.creneau || "", e.sujet || ""].join("|");
// `fichier` : un fichier par créneau quand deux créneaux d'un même robot peuvent enregistrer en même temps (ex. reels-matin / reels-soir)
export function noter(dossier, robot, entree, fichier = robot) {
  if (!entree || !/^\d{4}-\d\d-\d\d$/.test(entree.date || "")) throw new Error("entrée de mémoire sans date AAAA-MM-JJ");
  if (JSON.stringify(entree).match(/access_token|EAA[A-Za-z0-9]{20}/)) throw new Error("jamais de jeton dans la mémoire (dépôt public)");
  mkdirSync(dossier, { recursive: true });
  if (!/^[a-z0-9-]+$/.test(fichier)) throw new Error("nom de fichier de mémoire invalide : " + fichier);
  const f = join(dossier, `memoire-${fichier}.json`);
  let d = { robot, posts: [] };
  try { d = JSON.parse(readFileSync(f, "utf8")); } catch (e) { /* nouveau */ }
  const ancien = d.posts.find(x => cle(x) === cle(entree));
  const e = { ...(ancien || {}), ...entree, reseaux: { ...((ancien || {}).reseaux || {}), ...(entree.reseaux || {}) } };
  d.posts = [e, ...d.posts.filter(x => cle(x) !== cle(entree))].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.heure || "").localeCompare(a.heure || "")).slice(0, 500);
  writeFileSync(f, '{"robot":' + JSON.stringify(robot) + ',"posts":[\n' + d.posts.map(p => JSON.stringify(p)).join(",\n") + "\n]}\n");
  return e;
}
export const dejaPublie = (memoire, robot, date, creneau) => memoire.find(e => e.robot === robot && e.date === date && (e.creneau || "") === (creneau || "") && e.reseaux && Object.keys(e.reseaux).length) || null;
export const recents = (memoire, site, n = 10) => memoire.filter(e => e.site === site).slice(0, n);

// ---------------------------------------------------------------- 3. APPRENDRE DES VUES
// vues.json (écrit chaque semaine par stats_reseaux.py) : { maj, posts: [{ robot, site, date, creneau, format, mise, lieu, reseau, vues }] }
export function lireVues(dossier) { try { return JSON.parse(readFileSync(join(dossier, "vues.json"), "utf8")); } catch (e) { return { posts: [] }; } }
const mediane = l => { const s = [...l].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
export function poids(vues, site, champ, options, { jours: recul = 60, aujourdhui = new Date().toISOString().slice(0, 10), min = 0.5, max = 5, minPosts = 2 } = {}) {
  const P = (vues.posts || []).filter(p => p.site === site && typeof p.vues === "number" && p[champ] != null && Math.abs(jours(aujourdhui, p.date)) <= recul);
  const reseau = P.some(p => p.reseau === "instagram") ? "instagram" : "facebook";        // Instagram d'abord (les Reels y sont proposés aux inconnus)
  const Q = P.filter(p => p.reseau === reseau), tous = mediane(Q.map(p => p.vues));
  const w = {};
  for (const o of options) {
    const l = Q.filter(p => p[champ] === o).map(p => rapportLocal(Q, p)).filter(r => r != null), m = mediane(l);
    w[o] = (l.length >= minPosts && tous > 0) ? Math.min(max, Math.max(min, m)) : 1;
  }
  return w;
}
// 22/12/2026 (§ 59.8, Reels Immobilier du 16 au 21/12) : une publication est comparée au NIVEAU DE SON MOMENT (médiane des publications
// du même site et réseau à ± 7 jours), plus à la médiane des 60 jours. Après le Reel viral de Tunis (16/12) tout le compte est passé de
// ~10 à ~80 vues : avec l'ancien calcul, tout ce qui était publié après (musique late-night-radio : 92 vues brutes, poids 5) paraissait
// exceptionnel ; comparé au niveau du moment, late-night-radio vaut 1,9 et classement 4,1, carte 3,3 (vrais effets, confirmés).
export const FENETRE_NIVEAU = 7;
export function rapportLocal(Q, p, fenetre = FENETRE_NIVEAU) {
  const l = Q.filter(q => Math.abs(jours(p.date, q.date)) <= fenetre).map(q => q.vues);
  const n = mediane(l.length >= 4 ? l : Q.map(q => q.vues));          // moins de 4 publications autour : niveau de toute la période
  return n > 0 ? p.vues / n : null;
}
// 17/12/2026 : plafond 2 -> 5 (le Reel Immobilier « carte » du 16/12 : plus de 1 000 vues ; carte et classement 5 à 7 fois plus vus que le reste) :
// ce qui marche passe nettement plus souvent ; plancher 0,5 gardé (une forme peu vue sort encore de temps en temps, variété § 49)
// choix pondéré, reproductible (numéro du jour n) ; `exclus` = ce que la variété § 49 interdit (veille, 2 derniers…) ; jamais un seul
// format possible tant qu'il en reste deux : un poids est borné entre 0,5 et 2
export function choisir(options, w, n, exclus = []) {
  let l = options.filter(o => !exclus.includes(o));
  if (!l.length) l = options.slice();
  const h = s => { let v = 2166136261; for (const c of String(s)) v = Math.imul(v ^ c.charCodeAt(0), 16777619) >>> 0;
    v ^= v >>> 16; v = Math.imul(v, 0x85ebca6b) >>> 0; v ^= v >>> 13; v = Math.imul(v, 0xc2b2ae35) >>> 0; return (v ^ (v >>> 16)) >>> 0; };   // mélange final : tirage bien réparti
  const total = l.reduce((s, o) => s + (w[o] ?? 1), 0), x = (h("choix" + n) / 4294967296) * total;
  let acc = 0;
  for (const o of l) { acc += w[o] ?? 1; if (x < acc) return o; }
  return l[l.length - 1];
}

// ---------------------------------------------------------------- jeton (Facebook /debug_token ; jamais affiché)
// 10/12/2026 (défaut reseaux/voiture-post-publiees : 0 Reel le 09/12) : le 09/12 à 19h21 UTC, /debug_token a répondu une erreur
// PASSAGÈRE (même jeton durable et valide la veille et le lendemain, secret inchangé depuis le 29/11) et la porte l'a prise pour
// « jeton refusé » : Reel perdu. Désormais : seule l'erreur 190 (jeton invalide ou expiré) dit « jeton refusé » ; toute autre
// erreur (limite d'appels 4/17/32, erreur 1/2 « temporaire », 5xx, réseau) est RÉESSAYÉE (4 essais, pauses 20 s, 60 s, 120 s) ;
// si elle dure, « examen impossible » (refus gardé, avec le vrai message de Facebook dans le journal, jamais le jeton).
export const PAUSES_JETON = [20000, 60000, 120000];
export async function examinerJeton(jeton, f = fetch, pauses = PAUSES_JETON) {
  if (!jeton) return { valide: false, durable: false, autorisations: [], raison: "jeton absent" };
  const u = `${GRAPH}/debug_token?input_token=${encodeURIComponent(jeton)}&access_token=${encodeURIComponent(jeton)}`;
  const net = t => String(t || "").split(jeton).join("***").slice(0, 200);
  let raison = "";
  for (let essai = 0; essai <= pauses.length; essai++) {
    if (essai) {
      console.log(`jeton : examen impossible (${raison}), nouvel essai dans ${Math.round(pauses[essai - 1] / 1000)} s`);
      await new Promise(ok => setTimeout(ok, pauses[essai - 1]));
    }
    try {
      const r = await f(u), corps = (await r.json().catch(() => ({}))) || {}, d = corps.data || {}, err = corps.error || d.error || null;
      const code = err && Number(err.code);
      if (code === 190 || (r.ok && d.is_valid === false && !(err && code !== 190)))   // jeton invalide / expiré : définitif
        return { valide: false, durable: false, autorisations: [], raison: "refusé par Facebook (" + net(err ? `#${err.code} ${err.message}` : "is_valid false") + ")" };
      if (r.ok && !err) return { valide: d.is_valid !== false, durable: !d.expires_at, autorisations: d.scopes || [], expire: d.expires_at ? new Date(d.expires_at * 1000).toISOString() : null,
        acces_donnees: d.data_access_expires_at ? new Date(d.data_access_expires_at * 1000).toISOString().slice(0, 10) : null };
      raison = "HTTP " + r.status + (err ? ` #${err.code} ${net(err.message)}` : "");
    } catch (e) { raison = net(e.message); }
  }
  return { valide: null, durable: null, autorisations: [], raison: "examen impossible après " + (pauses.length + 1) + " essais (" + raison + ")" };
}

// ---------------------------------------------------------------- ligne de commande (utilisée par porte.py et par les workflows)
//   node porte.mjs verifier   < {"pub": {...}, "dossier": "donnees/reseaux"}          -> {"ok":…, "refus":[…], "notes":[…]}
//   node porte.mjs noter      < {"dossier": …, "robot": …, "entree": {...}}
//   node porte.mjs lire       < {"dossier": …}
//   node porte.mjs deja       < {"dossier": …, "robot": …, "date": …, "creneau": …}
//   node porte.mjs choisir    < {"dossier": …, "site": …, "champ": …, "options": […], "n": 12, "exclus": […]}
//   node porte.mjs attente <robot> <creneau>         -> {"publier":…, "minutes":…}        (sans attendre ; pour les tests)
//   node porte.mjs attendre <robot> <creneau>        attend l'heure puis écrit publier=oui|non dans GITHUB_OUTPUT (jamais 0/1)
//   node porte.mjs jeton                              lit FB_PAGE_TOKEN (ou la variable JETON_VAR) -> {"valide":…, "durable":…} (sans le jeton)
async function cli([cmd, ...args]) {
  const lireEntree = () => { try { return JSON.parse(readFileSync(0, "utf8") || "{}"); } catch (e) { return {}; } };
  const dos = d => d.dossier || process.env.MEMOIRE_RESEAUX || "donnees/reseaux";
  const sortie = o => process.stdout.write(JSON.stringify(o) + "\n");
  if (cmd === "verifier") { const d = lireEntree(); return sortie(verifier(d.pub || {}, lireMemoire(dos(d)))); }
  if (cmd === "noter") { const d = lireEntree(); return sortie(noter(dos(d), d.robot, d.entree, d.fichier || d.robot)); }
  if (cmd === "lire") return sortie(lireMemoire(dos(lireEntree())));
  if (cmd === "deja") { const d = lireEntree(); return sortie(dejaPublie(lireMemoire(dos(d)), d.robot, d.date, d.creneau)); }
  if (cmd === "choisir") { const d = lireEntree(); return sortie({ choix: choisir(d.options, poids(lireVues(dos(d)), d.site, d.champ, d.options), d.n, d.exclus || []) }); }
  if (cmd === "attente") return sortie(attente(args[0], args[1], args[2] ? new Date(args[2]) : new Date()));
  if (cmd === "attendre") {
    const a = attente(args[0], args[1], process.env.PORTE_MAINTENANT ? new Date(process.env.PORTE_MAINTENANT) : new Date());   // PORTE_MAINTENANT : tests seulement
    if (a.publier && a.minutes > 0) { console.log(`attente de l'heure de publication (${args[1]}) : ${a.minutes} min`); await new Promise(x => setTimeout(x, a.minutes * 60000)); }
    if (!a.publier) console.log("Pas de publication par ce passage : " + a.raison);
    if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `publier=${a.publier ? "oui" : "non"}\n`, { flag: "a" });
    return;
  }
  if (cmd === "jeton") return sortie(await examinerJeton(process.env[process.env.JETON_VAR || "FB_PAGE_TOKEN"]));
  console.log("commande inconnue : " + cmd); process.exit(2);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) cli(process.argv.slice(2)).catch(e => { console.log("ÉCHEC : " + e.message); process.exit(1); });
