// Test « règle commune § 59.7 » du portail : node tools/test_reseaux_portail.mjs
// Chaque robot qui publie (présent ou FUTUR) passe la porte commune, écrit la mémoire commune, est mesuré et contrôlé ; le contrôle du jour
// trouve une publication manquante ou cachée. Aucun réseau, aucun jeton.
import { readFileSync, readdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import * as PORTE from "./publication-reseaux/porte.mjs";
import { controler } from "./controle_publications.mjs";

const ICI = dirname(fileURLToPath(import.meta.url)), RACINE = join(ICI, "..");
let ok = 0, ko = 0;
const check = (nom, c) => { if (c) ok++; else { ko++; console.log("ÉCHEC " + nom); } };
const lire = f => readFileSync(join(RACINE, f), "utf8");

// 1. tout fichier de tools/ qui PUBLIE (appels de publication de l'API) passe la porte ET note dans la mémoire commune : un nouveau robot sans porte = rouge
const PUBLIE = /media_publish|upload_phase|\/(feed|photos)`, \{ method: "POST"|"POST", `\$\{\w+\}\/photos`/;   // appels qui PUBLIENT (les lectures ne comptent pas)
const robots = readdirSync(ICI).filter(f => /\.(mjs|py)$/.test(f) && !/^test_/.test(f)).filter(f => PUBLIE.test(readFileSync(join(ICI, f), "utf8")));
const pb = robots.filter(f => {
  const s = readFileSync(join(ICI, f), "utf8"), finale = s.search(/etape"?: "publication"/), publie = s.search(PUBLIE);
  // la porte « publication » (jeton + heure) est appelée, et AVANT le 1er appel qui publie (sauf fonctions de publication écrites plus haut)
  return !/(PORTE|porte)\.verifier\(/.test(s) || finale < 0 || !/(PORTE|porte)\.noter\(|noterCommune\(|noterPublication\(/.test(s)
    || (!/^(async )?function|^def /m.test(s.slice(0, publie)) && publie < finale);
});
check(`chaque robot qui publie passe la porte commune et note sa publication dans la mémoire commune (${robots.join(", ")})` + (pb.length ? " — SANS porte : " + pb.join(", ") : ""),
  robots.length >= 4 && pb.length === 0 && ["facebook.mjs", "facebook-publication.mjs", "monagent_post.mjs", "reels.py", "voiture_post.mjs"].every(f => robots.includes(f)));
// 2. chaque workflow qui lance un robot de publication est déclaré dans les règles (créneaux, autorisations) et enregistre la mémoire commune
const wf = { "monagent-post.yml": "monagent-post", "reels.yml": "reels", "facebook.yml": "facebook", "facebook-publication.yml": "facebook-publication", "voiture-post.yml": "voiture-post" };
const manque = Object.entries(wf).filter(([f, r]) => !PORTE.REGLES.robots[r] || !/git add [^\n]*donnees\/reseaux/.test(lire(".github/workflows/" + f)));
check("chaque workflow de publication est déclaré dans regles-publication.json et enregistre donnees/reseaux/", manque.length === 0);
const sansAttente = ["reels.yml", "facebook.yml"].filter(f => !/porte\.mjs attendre/.test(lire(".github/workflows/" + f)));
check("les robots programmés attendent l'heure de leur créneau (porte.mjs attendre ; Mon agent : PHASE=attendre = même créneau)", sansAttente.length === 0 && /PHASE: attendre/.test(lire(".github/workflows/monagent-post.yml")));
for (const [f, r] of Object.entries({ "reels.yml": "reels", "facebook.yml": "facebook" })) {
  const y = lire(".github/workflows/" + f), noms = [...y.matchAll(/attendre \w[\w-]* "\$\{\{ ([^"]+) \}\}"/g)].map(m => m[1]).join(" ");
  const cles = Object.keys(PORTE.REGLES.robots[r].creneaux);
  check(`${f} : chaque créneau des règles a ses lancements programmés (${cles.join(", ")})`, cles.every(c => noms.includes(`'${c}'`) || (c === "matin" && /'matin'/.test(noms))));
}
// 3. mesuré : statistiques chaque semaine, vues jointes à la mémoire ; 4. contrôlé chaque jour
check("mesure : stats-reseaux.yml chaque semaine avec --enregistrer (vues.json + resume-semaine.json, enregistrés)",
  /schedule:[\s\S]*cron/.test(lire(".github/workflows/stats-reseaux.yml")) && /--enregistrer/.test(lire(".github/workflows/stats-reseaux.yml")) && /donnees\/reseaux/.test(lire(".github/workflows/stats-reseaux.yml")));
check("contrôle : controle-publications.yml chaque jour (donnees/reseaux/controle.txt)", existsSync(join(RACINE, ".github/workflows/controle-publications.yml"))
  && /schedule:/.test(lire(".github/workflows/controle-publications.yml")) && /controle_publications\.mjs/.test(lire(".github/workflows/controle-publications.yml")));
check("les robots choisissent leurs formats avec les vues (porte.choisir), jamais Mon agent avec donnees/reels.json",
  /porte\.choisir\(/.test(lire("tools/reels.py")) && /PORTE\.choisir\(/.test(lire("tools/monagent_post.mjs")) && !/"donnees", "reels\.json"/.test(lire("tools/monagent_post.mjs")));
check("PUB.3 (01/12/2026) : les deux robots de Reels prennent leur musique dans la banque commune (tools/musiques/musiques.mjs, la plus vue gardée) et la notent dans la mémoire commune",
  /musiques\.mjs/.test(lire("tools/reels.py")) && /MUSIQUES\.choisirMusique\(/.test(lire("tools/monagent_post.mjs")) && /"musique": c\["musique"\]\["id"\]/.test(lire("tools/reels.py"))
  && /musique: post\.musique/.test(lire("tools/monagent_post.mjs")) && /node tools\/test_musiques\.mjs/.test(lire(".github/workflows/tests.yml")));

// 5. le contrôle du jour
const M = [
  { robot: "monagent-post", date: "2026-11-29", creneau: "jour", reseaux: { facebook: { id: "1", lien: "https://www.facebook.com/reel/1" }, instagram: { lien: "https://www.instagram.com/reel/A/" } } },
  { robot: "reels", date: "2026-11-29", creneau: "matin", reseaux: { instagram: { lien: "https://www.instagram.com/reel/B/" } } },
  { robot: "facebook", date: "2026-11-29", creneau: "matin", sujet: "code", reseaux: { facebook: { id: "9_1" } } },
  { robot: "facebook", date: "2026-11-29", creneau: "articles-midi", sujet: "article:immobilier", reseaux: { facebook: { id: "9_2" } } },
];
const cache = { "https://www.instagram.com/reel/B/": false };
const L = await controler(M, "2026-11-29", async (robot, reseau, x) => (cache[x.lien] === false ? { ok: false, detail: "absente du compte" } : { ok: true, detail: "" }));
const t = L.join("\n");
check("contrôle du jour : Mon agent publié et visible = ok ; Immobilier 1 sur 2 = DÉFAUT ; Reel Instagram caché = DÉFAUT ; Facebook 1 page du tour sur 2 (les articles ne comptent pas) = DÉFAUT",
  /^ok reseaux\/monagent-post-publiees$/m.test(t) && /^DÉFAUT reseaux\/reels-publiees le 2026-11-29 : 1 publication\(s\) sur 2/m.test(t) && /^DÉFAUT reseaux\/reels-instagram-visible .*absente/m.test(t)
  && /^DÉFAUT reseaux\/facebook-publiees .*1 publication\(s\) sur 2/m.test(t) && /^ok reseaux\/monagent-post-facebook-visible$/m.test(t));
check("contrôle du jour : lignes « ok … » / « DÉFAUT … » au format du carnet des défauts (a_reparer.py), clés sans date (un défaut s'efface seul)",
  L.every(l => /^(ok|DÉFAUT) reseaux\/[a-z-]+(-publiees|-visible)( |$)/.test(l)));
check("mémoire commune du portail : migrée (Immobilier et Mon agent), lisible, sans jeton", PORTE.lireMemoire(join(RACINE, "donnees/reseaux")).length >= 40
  && readdirSync(join(RACINE, "donnees/reseaux")).filter(f => f.startsWith("memoire-")).every(f => !/access_token|EAA[A-Za-z0-9]{20}/.test(lire("donnees/reseaux/" + f))));

console.log(ko ? `${ko} ÉCHEC(S), ${ok} réussite(s)` : `${ok}/${ok} vérifications § 59.7 du portail réussies.`);
process.exit(ko ? 1 : 0);
