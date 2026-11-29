// Test de la PORTE commune des publications (§ 59.7) : node test_porte.mjs   (dans le module de projets-ahmed OU dans la copie d'un site)
// Vecteurs : vecteurs-porte.json (les MÊMES que test_porte.py : Node et Python donnent la même réponse). Dans la copie d'un site :
// l'empreinte porte.empreinte doit correspondre (copie jamais modifiée à la main) et, si projets-ahmed est à côté (ou PROJETS_AHMED),
// chaque fichier doit être identique au module.
import { readFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { createHash } from "crypto";
import * as P from "./porte.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
export const FICHIERS = ["porte.mjs", "porte.py", "regles-publication.json", "vecteurs-porte.json", "test_porte.mjs", "test_porte.py"];
let ok = 0, ko = 0;
const check = (nom, c) => { if (c) ok++; else { ko++; console.log("ÉCHEC " + nom); } };

// 1. vecteurs
const V = JSON.parse(readFileSync(join(ICI, "vecteurs-porte.json"), "utf8"));
for (const x of V) {
  const r = P.verifier(x.pub, x.memoire), codes = [...new Set(r.refus.map(e => e.code))].sort();
  const bon = r.ok === x.attendu.ok && JSON.stringify(codes) === JSON.stringify(x.attendu.codes) && (x.attendu.souple === undefined || r.refus.every(e => e.souple) === x.attendu.souple);
  check(`vecteur « ${x.nom} » (obtenu : ${r.ok ? "accepté" : "refusé " + codes.join(",")})`, bon);
}
check("au moins 30 vecteurs, qui couvrent chaque règle (texte, émojis, crédit, fond, titre-lieu, une info, famille, mise, jeton, heure)",
  V.length >= 30 && ["texte", "emojis", "credit", "fond", "titre_lieu", "une_info", "famille", "mise", "jeton", "heure"].every(c => V.some(x => x.attendu.codes.includes(c))));
let leve = null; try { P.porte(V[1].pub, []); } catch (e) { leve = e; }
check("porte() lève une erreur qui dit pourquoi, et « souple » seulement pour l'heure", leve && /refusée par la porte/.test(leve.message) && leve.souple === false
  && (() => { try { P.porte(V.find(x => x.attendu.souple).pub, []); } catch (e) { return e.souple === true; } return false; })());

// 2. heure : mêmes créneaux pour l'attente et la porte
const t = (h, m) => new Date(Date.UTC(2026, 10, 30, h, m));
check("attente Mon agent : 10h00 UTC -> 140 min ; 15h00 -> tout de suite ; 21h00 -> trop tard ; 02h13 -> trop tôt (passage suivant)",
  P.attente("monagent-post", "jour", t(10, 0)).minutes === 140 && P.attente("monagent-post", "jour", t(15, 0)).minutes === 0
  && !P.attente("monagent-post", "jour", t(21, 0)).publier && !P.attente("monagent-post", "jour", t(2, 13)).publier);
check("attente Immobilier : matin 05h03 -> 137 min ; soir 22h -> trop tard ; créneau inconnu -> rien",
  P.attente("reels", "matin", t(5, 3)).minutes === 137 && !P.attente("reels", "soir", t(22, 0)).publier && !P.attente("reels", "nuit", t(9, 0)).publier);
check("chaque robot déclaré a un site, des autorisations et des créneaux HH:MM (cible avant limite)",
  Object.values(P.REGLES.robots).every(r => r.site && Array.isArray(r.autorisations) && Object.values(r.creneaux).every(c => /^\d\d:\d\d$/.test(c.cible) && /^\d\d:\d\d$/.test(c.limite) && c.cible < c.limite)));

// 3. mémoire commune
const tmp = mkdtempSync(join(tmpdir(), "porte-"));
try {
  P.noter(tmp, "reels", { date: "2026-11-29", creneau: "matin", site: "immobilier", lieu: "sousse", reseaux: { instagram: { lien: "https://www.instagram.com/reel/A/" } } });
  P.noter(tmp, "reels", { date: "2026-11-29", creneau: "matin", reseaux: { facebook: { lien: "https://www.facebook.com/reel/1" } } });
  P.noter(tmp, "reels", { date: "2026-11-29", creneau: "soir", site: "immobilier", lieu: "sfax", reseaux: { instagram: { lien: "s" } } }, "reels-soir");
  P.noter(tmp, "monagent-post", { date: "2026-11-30", creneau: "jour", site: "monagent", lieu: "ariana", reseaux: { facebook: { lien: "f" } } });
  const M = P.lireMemoire(tmp);
  check("mémoire : un fichier PAR robot (jamais de conflit git), lue comme UNE mémoire, la plus récente d'abord, une entrée par créneau complétée (Instagram puis Facebook)",
    existsSync(join(tmp, "memoire-reels.json")) && existsSync(join(tmp, "memoire-monagent-post.json")) && M.length === 3 && M[0].robot === "monagent-post" && existsSync(join(tmp, "memoire-reels-soir.json")) && M.filter(e => e.robot === "reels").length === 2
    && (m => m && m.reseaux.instagram && m.reseaux.facebook && m.lieu === "sousse")(M.find(e => e.creneau === "matin")));
  check("mémoire : déjà publié pour ce créneau = vrai (même dans le fichier d'un créneau) ; autre créneau ou autre jour = faux",
    P.dejaPublie(M, "reels", "2026-11-29", "matin") && P.dejaPublie(M, "reels", "2026-11-29", "soir") && !P.dejaPublie(M, "reels", "2026-11-30", "soir"));
  let refuse = 0;
  try { P.noter(tmp, "reels", { date: "2026-11-29", x: "access_token=abc" }); } catch (e) { refuse++; }
  try { P.noter(tmp, "reels", { creneau: "soir" }); } catch (e) { refuse++; }
  try { P.noter(tmp, "reels", { date: "2026-11-29" }, "../x"); } catch (e) { refuse++; }
  check("mémoire : refuse un jeton (dépôt public), une entrée sans date et un nom de fichier hors du dossier", refuse === 3);
  writeFileSync(join(tmp, "memoire-abime.json"), "{pas du json");
  check("mémoire : un fichier abîmé est ignoré, jamais bloquant", P.lireMemoire(tmp).length === 3);
  // 4. vues -> poids -> choix
  const posts = [];
  for (let i = 0; i < 6; i++) posts.push({ site: "immobilier", reseau: "instagram", format: "carte", vues: 100 + i, date: "2026-11-2" + i });
  for (let i = 0; i < 6; i++) posts.push({ site: "immobilier", reseau: "instagram", format: "fiches", vues: 10 + i, date: "2026-11-2" + i });
  writeFileSync(join(tmp, "vues.json"), JSON.stringify({ posts }));
  const opts = ["carte", "classement", "photo", "duel", "fiches"], w = P.poids(P.lireVues(tmp), "immobilier", "format", opts, { aujourdhui: "2026-11-30" });
  check("poids : le format le plus vu pèse plus (au plus 2), le moins vu moins (borné à 0,5), un format sans chiffres = 1", w.carte > 1.5 && w.carte <= 2 && w.fiches === 0.5 && w.duel === 1);
  const tir = Array.from({ length: 400 }, (_, n) => P.choisir(opts, w, n, []));
  const compte = o => tir.filter(x => x === o).length;
  check("choix : le format le plus vu sort plus souvent, mais TOUS les formats sortent encore (variété § 49, jamais un seul)",
    compte("carte") > compte("duel") && compte("duel") > compte("fiches") && opts.every(o => compte(o) > 0));
  check("choix : jamais un format exclu (veille, 2 derniers) tant qu'il en reste un autre ; reproductible",
    Array.from({ length: 50 }, (_, n) => P.choisir(opts, w, n, ["carte", "photo"])).every(o => o !== "carte" && o !== "photo") && P.choisir(opts, w, 7) === P.choisir(opts, w, 7));
  // 5. ligne de commande (celle qu'appellent porte.py et les workflows)
  const cli = (args, entree) => spawnSync(process.execPath, [join(ICI, "porte.mjs"), ...args], { input: JSON.stringify(entree || {}), encoding: "utf8" });
  const r = JSON.parse(cli(["verifier"], { pub: V[0].pub, dossier: tmp }).stdout);
  const r2 = JSON.parse(cli(["attente", "monagent-post", "jour", "2026-11-30T10:00:00Z"]).stdout);
  const env = { ...process.env, GITHUB_OUTPUT: join(tmp, "sortie") };
  spawnSync(process.execPath, [join(ICI, "porte.mjs"), "attendre", "monagent-post", "jour"], { env: { ...env, PORTE_MAINTENANT: "2026-11-30T22:00:00Z" }, encoding: "utf8", input: "" });
  check("ligne de commande : verifier, attente ; « attendre » écrit publier=oui|non (jamais 0/1)", r.ok === true && r2.minutes === 140 && /^publier=non$/m.test(readFileSync(join(tmp, "sortie"), "utf8")));
} finally { rmSync(tmp, { recursive: true, force: true }); }
const src = readFileSync(join(ICI, "porte.mjs"), "utf8");
check("rien ne publie dans la porte (aucun POST, media_publish, video_reels, /feed)", !/method:\s*"POST"|media_publish|video_reels|\/feed|\/photos/.test(src));

// 6. copie d'un site : empreinte + identique au module
const emp = createHash("sha256"); for (const f of FICHIERS) emp.update(f + "\n").update(readFileSync(join(ICI, f)));
const empreinte = emp.digest("hex");
if (existsSync(join(ICI, "porte.empreinte"))) {
  check("copie du site : empreinte porte.empreinte = fichiers (copie jamais modifiée à la main : synchroniser.py)", readFileSync(join(ICI, "porte.empreinte"), "utf8").trim() === empreinte);
  const cands = [process.env.PROJETS_AHMED && join(process.env.PROJETS_AHMED, "outils communs", "publication-reseaux"),
    resolve(ICI, "../../../projets-ahmed/outils communs/publication-reseaux")].filter(Boolean);
  const mod = cands.find(c => existsSync(join(c, "porte.mjs")));
  if (mod) check("copie du site identique au module de projets-ahmed (" + mod + ")", FICHIERS.every(f => readFileSync(join(mod, f)).equals(readFileSync(join(ICI, f)))));
  else console.log("(module projets-ahmed introuvable à côté : comparaison sautée, l'empreinte suffit)");
}
console.log(ko ? `${ko} ÉCHEC(S), ${ok} réussite(s)` : `${ok}/${ok} vérifications de la porte réussies.`);
process.exit(ko ? 1 : 0);
