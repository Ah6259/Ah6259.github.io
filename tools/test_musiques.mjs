// Test de la banque de musiques des Reels et de son choix (PUB.3, 01/12/2026) : node tools/test_musiques.mjs
// Aucun réseau, aucun jeton, rien n'est publié. Si ffmpeg est là : une vraie vidéo avec la musique choisie est fabriquée et sa piste son lue.
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { tmpdir } from "os";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import * as MQ from "./musiques/musiques.mjs";
import * as PORTE from "./publication-reseaux/porte.mjs";
import { interdit, verifierTexte, ajouterCredit } from "./monagent_post.mjs";

const ICI = dirname(fileURLToPath(import.meta.url)), RACINE = join(ICI, "..");
let ok = 0, ko = 0;
const check = (nom, c) => { if (c) ok++; else { ko++; console.log("ÉCHEC " + nom); } };
const lire = f => readFileSync(join(RACINE, f), "utf8");

// 1. la banque : fichiers présents, licence libre prouvée, crédit complet, jamais de musique sans preuve
const B = MQ.BANQUE;
check(`banque : au moins 20 musiques par site (${MQ.candidates("immobilier").length} Immobilier, ${MQ.candidates("monagent").length} Mon agent)`,
  MQ.candidates("immobilier").length >= 20 && MQ.candidates("monagent").length >= 20);
const pbB = B.filter(m => !/^[a-z0-9-]+$/.test(m.id) || m.fichier !== m.id + ".mp3" || !existsSync(MQ.fichierDe(m)) || statSync(MQ.fichierDe(m)).size < 100000
  || statSync(MQ.fichierDe(m)).size > 600000 || !["CC BY 4.0", "CC0"].includes(m.licence) || !existsSync(join(ICI, "musiques", m.preuve))
  || !readFileSync(join(ICI, "musiques", m.preuve), "utf8").includes(m.titre) || !/creativecommons\.org/.test(readFileSync(join(ICI, "musiques", m.preuve), "utf8"))
  || m.credit !== `Musique : "${m.titre}" – ${m.auteur}, ${m.licence}`);
check("banque : chaque musique a son fichier (25 s, < 600 Ko), une licence libre (CC BY 4.0 / CC0), sa preuve et son crédit exact" + (pbB.length ? " — " + pbB.map(m => m.id).join(", ") : ""), pbB.length === 0);
check("banque : aucune musique de Free Music Archive ni d'un site sans licence claire (Tar Sahno exclu), aucun fichier en trop",
  !B.some(m => /tarsahno|fma/i.test(m.id)) && readdirSync(join(ICI, "musiques")).filter(f => f.endsWith(".mp3")).length === B.length);

// 2. les crédits passent les règles des légendes (porte : émojis, phrases ; Mon agent : mots interdits)
const pbC = B.filter(m => PORTE.emojis(m.credit) > 0 || interdit(m.credit) || verifierTexte(m.credit)
  || !PORTE.verifier({ robot: "monagent-post", site: "monagent", genre: "photo", date: "2026-12-01", creneau: "jour", mise: "conversation", fond: { type: "maison" }, etape: "fabrication", textes: [m.credit] }).ok);
check("crédits : aucun émoji, aucune phrase toute faite, aucun mot interdit de Mon agent (« IA », « Clicvia »…)", pbC.length === 0);
check("crédit ajouté avant les mots-dièse", ajouterCredit("texte\n\n#Tunisie", B[0].credit) === `texte\n\n${B[0].credit}\n\n#Tunisie`);

// 3. le choix
const IM = MQ.candidates("immobilier").map(m => m.id);
const pub = (robot, site, date, musique, creneau = robot === "reels" ? "matin" : "jour") => ({ robot, site, date, creneau, heure: date + "T10:00", musique });
const sansVues = { posts: [] };
// a. sans vues : la musique change chaque publication, jamais deux fois de suite, jamais une des 5 dernières
let memoire = [], vus = [];
for (let j = 0; j < 30; j++) {
  const date = new Date(Date.UTC(2026, 11, 1 + j)).toISOString().slice(0, 10);
  const m = MQ.choisirMusique({ site: "immobilier", date, n: j, memoire, vues: sansVues });
  vus.push(m.id); memoire.unshift(pub("reels", "immobilier", date, m.id));
}
check("choix sans vues : jamais la même musique deux fois de suite, jamais une des 5 dernières, au moins 15 musiques différentes en 30 jours",
  vus.every((id, i) => !vus.slice(Math.max(0, i - 5), i).includes(id)) && new Set(vus).size >= 15);
// b. une musique qui marche est GARDÉE (au plus 3 fois de suite), puis une autre, puis elle revient
const vuesBest = { posts: [] };
for (let j = 0; j < 10; j++) {
  vuesBest.posts.push({ site: "immobilier", reseau: "instagram", date: `2026-11-${String(10 + j).padStart(2, "0")}`, musique: IM[j % 5], vues: IM[j % 5] === "inc-tabuk" ? 300 : 20 });
}
const meilleure = "inc-tabuk";
check("test : inc-tabuk est une musique de l'Immobilier", IM.includes(meilleure) && IM.slice(0, 5).includes(meilleure));
const w = PORTE.poids(vuesBest, "immobilier", "musique", IM, { aujourdhui: "2026-12-01" });
check("poids : la musique la plus vue a le plus fort poids (porte.poids sur le champ « musique »), une musique jamais essayée garde 1",
  w[meilleure] === 2 && w[IM[1]] <= 1 && w[IM[20]] === 1);
memoire = [pub("reels", "immobilier", "2026-11-30", meilleure)];
const suite = [];
for (let j = 0; j < 8; j++) {
  const date = new Date(Date.UTC(2026, 11, 1 + j)).toISOString().slice(0, 10);
  const m = MQ.choisirMusique({ site: "immobilier", date, n: j, memoire, vues: vuesBest });
  suite.push(m.id); memoire.unshift(pub("reels", "immobilier", date, m.id));
}
const histo = [meilleure, ...suite];
const max = Math.max(...histo.map((id, i) => { let k = 0; while (histo[i + k] === id) k++; return k; }));
check(`meilleure musique GARDÉE : reprise aussitôt après une pause, jamais plus de 3 fois de suite (${suite.join(" > ")})`,
  suite[0] === meilleure && suite[1] === meilleure && suite[2] !== meilleure && suite[3] === meilleure && max === 3);
// c. une musique qui n'a « plus d'effet » (ses 2 dernières publications sous la médiane) n'est plus gardée
const vuesUsee = { posts: [...vuesBest.posts, { site: "immobilier", reseau: "instagram", date: "2026-11-28", musique: meilleure, vues: 5 },
  { site: "immobilier", reseau: "instagram", date: "2026-11-29", musique: meilleure, vues: 6 }] };
const u = MQ.choisirMusique({ site: "immobilier", date: "2026-12-01", n: 0, memoire: [pub("reels", "immobilier", "2026-11-30", meilleure)], vues: vuesUsee });
check("musique usée (2 dernières publications sous la médiane) : plus gardée, poids bas", MQ.usees(vuesUsee, "immobilier", "2026-12-01").has(meilleure) && u.id !== meilleure);
// d. jamais la même musique pour l'Immobilier et Mon agent le même jour (mémoire commune ET fabrication du matin de Mon agent)
let pbF = 0;
for (let j = 0; j < 40; j++) {
  const date = new Date(Date.UTC(2027, 0, 1 + j)).toISOString().slice(0, 10);
  const ma = MQ.choisirMusique({ site: "monagent", date, n: j, memoire: [], vues: vuesBest });
  const im1 = MQ.choisirMusique({ site: "immobilier", date, n: j, memoire: [], vues: vuesBest, postsMonagent: [{ date, musique: ma.id }] });
  const im2 = MQ.choisirMusique({ site: "immobilier", date, n: j, memoire: [pub("monagent-post", "monagent", date, ma.id)], vues: vuesBest });
  const ma2 = MQ.choisirMusique({ site: "monagent", date, n: j, memoire: [pub("reels", "immobilier", date, im1.id)], vues: vuesBest });
  if (im1.id === ma.id || im2.id === ma.id || ma2.id === im1.id) pbF++;
}
check("famille : l'Immobilier et Mon agent n'ont jamais la même musique le même jour (même quand c'est la meilleure)", pbF === 0);
check("famille : Mon agent ne garde pas la meilleure de l'Immobilier un jour où l'Immobilier l'a prise",
  MQ.choisirMusique({ site: "monagent", date: "2026-12-01", n: 1, memoire: [pub("reels", "immobilier", "2026-12-01", meilleure), pub("monagent-post", "monagent", "2026-11-30", meilleure)],
    vues: { posts: vuesBest.posts.map(p => ({ ...p, site: "monagent" })) } }).id !== meilleure);
// e. seulement les musiques permises au site
const MA = new Set(MQ.candidates("monagent").map(m => m.id));
check("chaque site n'a que SES musiques (ex. « Return of the Mummy » : Immobilier seulement)",
  !MA.has("inc-return-of-the-mummy") && Array.from({ length: 40 }, (_, j) => MQ.choisirMusique({ site: "monagent", date: "2026-12-01", n: j }).id).every(id => MA.has(id)));

// 4. branchement dans les deux robots, les statistiques et la mémoire
const R = lire("tools/reels.py"), A = lire("tools/monagent_post.mjs");
check("reels.py : musique choisie par musiques.mjs, lue en boucle, crédit dans la légende, notée dans la mémoire commune",
  /musiques\.mjs"?\), "choisir", "immobilier"/.test(R) && /-stream_loop", "-1", "-i", str\(musique\)/.test(R) && /mq\['credit'\]/.test(R) && /"musique": c\["musique"\]\["id"\]/.test(R));
check("monagent_post.mjs : musique choisie par musiques.mjs (Reel en scènes), crédit, notée dans les deux mémoires",
  /MUSIQUES\.choisirMusique\(/.test(A) && /commandeReel\([^;]*MUSIQUES\.fichierDe\(musique\)/.test(A) && /MUSIQUES\.creditLegende\(musique\)/.test(A)
  && /musique: musique\.id/.test(A) && /musique: post\.musique/.test(A));
check("statistiques : la musique est jointe aux vues (vues.json) et résumée par musique", /"lieu", "musique"\)/.test(lire("tools/stats_reseaux.py")) && /par_musique/.test(lire("tools/stats_reseaux.py")));

// 5. vraie vidéo (si ffmpeg) : piste son présente, durée complète même si la vidéo dépasse les 25 s de l'extrait
const ff = process.env.FFMPEG || "ffmpeg";
if (spawnSync(ff, ["-version"]).status === 0) {
  const d = mkdtempSync(join(tmpdir(), "musique-")), m = MQ.parId(meilleure);
  try {
    const img = join(d, "a.png");
    spawnSync(ff, ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x223344:s=1080x1920", "-frames:v", "1", img]);
    const out = join(d, "a.mp4");
    const r = spawnSync(ff, ["-y", "-loglevel", "error", "-loop", "1", "-t", "30", "-i", img, "-stream_loop", "-1", "-i", MQ.fichierDe(m), "-filter_complex",
      "[1:a]atrim=0:30,afade=t=in:d=1,afade=t=out:st=28.5:d=1.5[a]", "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-t", "30", out]);
    const p = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,duration", "-of", "json", out], { encoding: "utf8" });
    const s = JSON.parse(p.stdout || "{}").streams || [], son = s.find(x => x.codec_type === "audio");
    check("vidéo de 30 s avec un extrait de 25 s en boucle : piste son présente et complète", r.status === 0 && son && Number(son.duration) > 29);
  } finally { rmSync(d, { recursive: true, force: true }); }
} else console.log("(ffmpeg absent : vidéo d'essai non fabriquée)");

console.log(ko ? `${ko} ÉCHEC(S), ${ok} réussite(s)` : `${ok}/${ok} vérifications des musiques réussies.`);
process.exit(ko ? 1 : 0);
