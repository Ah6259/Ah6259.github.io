// CHOIX DE LA MUSIQUE des Reels (PUB.3, 01/12/2026, règle d'Ahmed : « les visiteurs ferment la vidéo, c'est toujours la même musique ;
// change le plus possible ; la musique qui fait le plus de vues est GARDÉE pour les autres publications ; quand elle n'a plus d'effet,
// on passe à une autre, etc. Jamais de musique connue ni protégée »).
// Utilisé par les DEUX robots : tools/reels.py (Immobilier, par la ligne de commande) et tools/monagent_post.mjs (Mon agent, par import).
// Les vues viennent de la porte commune (tools/publication-reseaux/porte.mjs : poids() sur donnees/reseaux/vues.json, champ « musique »
// écrit dans la mémoire commune par chaque robot et recopié dans vues.json par tools/stats_reseaux.py).
//
// Règle du choix (choisirMusique) :
//   1. candidates = musiques de musiques.json permises pour ce site (immobilier / monagent / voiture) dont le fichier existe ;
//   2. poids = vues des 60 derniers jours (porte.poids : médiane de la musique ÷ médiane du site, entre 0,5 et 2 ; une musique pas encore
//      essayée (ou essayée une fois) garde le poids 1 : elle a sa chance) ; une musique dont les 2 DERNIÈRES publications sont toutes
//      les deux sous la médiane du site n'a « plus d'effet » : poids 0,3 et jamais « meilleure » ;
//   3. MEILLEURE = la musique au plus fort poids (> 1, essayée au moins 2 fois, encore efficace) : elle est GARDÉE pour les publications
//      suivantes, mais jamais plus de 3 fois de suite (après 3, une autre musique une fois, puis elle revient) ;
//   4. sinon tirage pondéré (porte.choisir), jamais la musique précédente, ni une des 5 dernières (sauf la meilleure), ni une musique
//      déjà prise LE MÊME JOUR par l'autre site de la famille (Immobilier / Mon agent : personne ne doit faire le lien).
import { readFileSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath, pathToFileURL } from "url";
import * as PORTE from "../publication-reseaux/porte.mjs";

const ICI = dirname(fileURLToPath(import.meta.url)), RACINE = join(ICI, "..", "..");
export const BANQUE = JSON.parse(readFileSync(join(ICI, "musiques.json"), "utf8")).musiques;
export const MEMOIRE_RESEAUX = join(RACINE, "donnees", "reseaux");
export const MEMOIRE_MONAGENT = join(RACINE, "donnees", "monagent-posts.json");   // Mon agent choisit sa musique tôt le matin (fabrication)
export const SUITE_MAX = 3, RECENTES = 5, POIDS_USEE = 0.3;
const ROBOT_DU_SITE = { immobilier: "reels", monagent: "monagent-post", voiture: "voiture-post" };   // 03/12/2026 : + voiture (Reel du site voiture.clicvia.com)

export const parId = id => BANQUE.find(m => m.id === id) || null;
export const fichierDe = m => join(ICI, m.fichier);
export const candidates = site => BANQUE.filter(m => m[site] === true && existsSync(fichierDe(m)));
// ligne de crédit de la légende (CC BY 4.0 : titre, auteur, licence)
export const creditLegende = m => m.credit;
const mediane = l => { const s = [...l].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const jours = (a, b) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 864e5);

// musiques « usées » : leurs 2 dernières publications (même réseau que porte.poids : Instagram d'abord) sous la médiane du site
export function usees(vues, site, aujourdhui, recul = 60) {
  const P = (vues.posts || []).filter(p => p.site === site && typeof p.vues === "number" && Math.abs(jours(aujourdhui, p.date)) <= recul);
  const reseau = P.some(p => p.reseau === "instagram") ? "instagram" : "facebook", Q = P.filter(p => p.reseau === reseau), tous = mediane(Q.map(p => p.vues));
  const parM = {};
  // 22/12/2026 : « sous la médiane » = sous le niveau DU MOMENT de la publication (porte.rapportLocal, ± 7 jours), pas des 60 jours
  for (const p of Q.filter(p => p.musique).sort((a, b) => b.date.localeCompare(a.date))) (parM[p.musique] ||= []).push(tous > 0 ? (PORTE.rapportLocal(Q, p) ?? 1) : 1);
  return new Set(Object.entries(parM).filter(([, l]) => l.length >= 2 && l.slice(0, 2).every(r => r < 1)).map(([m]) => m));
}

// musiques déjà prises aujourd'hui par les AUTRES sites de la famille (mémoire commune + fabrication du jour de Mon agent)
export function prisesParLaFamille(site, date, memoire, postsMonagent = []) {
  const f = PORTE.familleDe(site), autres = f ? f[1].sites.filter(s => s !== site) : [];
  const l = memoire.filter(e => autres.includes(e.site) && e.date === date && e.musique).map(e => e.musique);
  if (autres.includes("monagent")) l.push(...postsMonagent.filter(p => p.date === date && p.musique).map(p => p.musique));
  return new Set(l);
}

// historique de CE site (le plus récent d'abord) : musiques de ses publications ; `exclureDate` = la publication du jour qu'on refait
export function historique(site, memoire, postsMonagent = [], exclure = null) {
  const robot = ROBOT_DU_SITE[site];
  let l = memoire.filter(e => e.robot === robot && e.musique && !(exclure && e.date === exclure.date && (e.creneau || "") === (exclure.creneau || "")))
    .map(e => ({ date: e.date, heure: e.heure || "", musique: e.musique }));
  if (site === "monagent") {                     // fabriquée mais pas encore publiée : compte aussi
    const vus = new Set(l.map(e => e.date));
    l.push(...postsMonagent.filter(p => p.musique && !vus.has(p.date) && !(exclure && p.date === exclure.date)).map(p => ({ date: p.date, heure: "", musique: p.musique })));
  }
  return l.sort((a, b) => b.date.localeCompare(a.date) || b.heure.localeCompare(a.heure)).map(e => e.musique);
}

export function choisirMusique({ site, date, n = 0, memoire = [], vues = { posts: [] }, postsMonagent = [], exclure = null, options = null }) {
  const ids = (options || candidates(site)).map(m => typeof m === "string" ? m : m.id);
  if (!ids.length) return null;
  const w = PORTE.poids(vues, site, "musique", ids, { aujourdhui: date });
  const fatiguees = usees(vues, site, date);
  for (const id of ids) if (fatiguees.has(id)) w[id] = POIDS_USEE;
  const famille = prisesParLaFamille(site, date, memoire, postsMonagent);
  const histo = historique(site, memoire, postsMonagent, exclure);
  const precedente = histo[0] || null;
  let suite = 0; while (suite < histo.length && histo[suite] === precedente) suite++;
  const meilleure = ids.filter(id => w[id] > 1 && !fatiguees.has(id) && !famille.has(id)).sort((a, b) => w[b] - w[a] || a.localeCompare(b))[0] || null;
  const fin = (id, raison) => ({ ...parId(id), poids: w[id], raison });
  const suiteMeilleure = meilleure === precedente ? suite : 0;
  if (meilleure && suiteMeilleure < SUITE_MAX) return fin(meilleure, `meilleure musique (poids ${w[meilleure].toFixed(2)}) gardée (${suiteMeilleure + 1}e fois de suite)`);
  const interdites = new Set([...famille, ...(precedente ? [precedente] : [])]);      // règles fermes
  const recentes = histo.slice(0, RECENTES).filter(id => id !== meilleure);           // variété (relâchée s'il ne reste rien)
  let l = ids.filter(id => !interdites.has(id) && !recentes.includes(id));
  if (!l.length) l = ids.filter(id => !interdites.has(id));
  if (!l.length) l = ids.slice();
  const id = PORTE.choisir(l, w, `${site}-${date}-${n}`);
  return fin(id, id === meilleure ? `meilleure musique (poids ${w[id].toFixed(2)})` : `tirage pondéré par les vues (poids ${(w[id] ?? 1).toFixed(2)})`);
}

const lireJson = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { return d; } };
// choix « en vrai » : mémoire commune, vues de la semaine, fabrication de Mon agent lues sur le disque
export function choisirPourRobot(site, date, n, exclure = null) {
  return choisirMusique({ site, date, n, memoire: PORTE.lireMemoire(MEMOIRE_RESEAUX), vues: PORTE.lireVues(MEMOIRE_RESEAUX),
    postsMonagent: (lireJson(MEMOIRE_MONAGENT, { posts: [] }).posts || []), exclure });
}

// ligne de commande (tools/reels.py) : node tools/musiques/musiques.mjs choisir immobilier 2026-12-01 12 [creneau]
//   -> {"id", "titre", "credit", "chemin", "raison"} ; rien de possible -> {"id": null}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [cmd, site, date, n, creneau] = process.argv.slice(2);
  if (cmd !== "choisir") { console.log("commande inconnue : " + cmd); process.exit(2); }
  const m = choisirPourRobot(site, date, Number(n) || 0, creneau ? { date, creneau } : null);
  process.stdout.write(JSON.stringify(m ? { id: m.id, titre: m.titre, credit: m.credit, chemin: fichierDe(m), raison: m.raison } : { id: null }) + "\n");
}
