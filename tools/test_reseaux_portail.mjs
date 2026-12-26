// Test « règle commune § 59.7 » du portail : node tools/test_reseaux_portail.mjs
// Chaque robot qui publie (présent ou FUTUR) passe la porte commune, écrit la mémoire commune, est mesuré et contrôlé ; le contrôle du jour
// trouve une publication manquante ou cachée. Aucun réseau, aucun jeton.
import { readFileSync, readdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import * as PORTE from "./publication-reseaux/porte.mjs";
import { controler, doublons } from "./controle_publications.mjs";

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
// 26/12/2026 : JAMAIS DE DOUBLE. Un robot lancé par le réveil Cloudflare ET par un horaire de secours a UNE seule file d'attente par créneau
// (sinon les deux passages se terminent à la même minute et publient chacun) ; tous les workflows, présents ou futurs, qui ont l'entrée « reveil ».
const reveilles = readdirSync(join(RACINE, ".github/workflows")).filter(f => /\n\s+reveil:/.test(lire(".github/workflows/" + f)));
const deuxFiles = reveilles.filter(f => { const g = (lire(".github/workflows/" + f).match(/\n  group: (.*)/) || [])[1] || ""; return !g || (g.includes("${{") && !/\$\{\{ github\.event\.inputs\.reveil \|\| /.test(g)); });
check(`réveil et horaire de secours dans la même file (jamais de publication en double) : ${reveilles.join(", ")}` + (deuxFiles.length ? " — DEUX FILES : " + deuxFiles.join(", ") : ""), reveilles.length >= 4 && deuxFiles.length === 0);
const DB = [{ texte: "Jendouba : acheter ou louer ?\nA", quand: "2026-12-26T07:22:47+0000", lien: "a" }, { texte: "Jendouba : acheter ou  louer ?\nA", quand: "2026-12-26T07:23:04+0000", lien: "b" }];
check("contrôle du jour : deux publications au même texte = DOUBLE ; textes différents ou autre jour = rien", doublons(DB, "2026-12-26").length === 1 && doublons(DB, "2026-12-25").length === 0 && doublons([DB[0], { ...DB[1], texte: "ALERTE" }], "2026-12-26").length === 0);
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

// 10/12/2026 (§ 77 : Reel voiture perdu le 09/12, erreur PASSAGÈRE de /debug_token prise pour « jeton refusé ») : AUCUN robot n'examine le
// jeton lui-même sans nouveaux essais. Les robots Node passent par PORTE.examinerJeton ; reels.py (Python) a examiner_debug, même règle :
// seule l'erreur 190 = jeton refusé, les autres réessayées 4 fois, jeton jamais écrit.
for (const f of readdirSync(ICI).filter(f => /\.(mjs|js)$/.test(f) && !f.startsWith("test_"))) {
  const s = lire("tools/" + f).replace(/\/\/.*$/gm, "");
  if (/debug_token/.test(s)) check(`${f} : examine le jeton lui-même (/debug_token) au lieu de PORTE.examinerJeton`, false);
}
check("monagent_post.mjs : examen du jeton par la porte commune", /PORTE\.examinerJeton\(/.test(lire("tools/monagent_post.mjs")));
{
  const { spawnSync } = await import("child_process");
  const r = spawnSync(process.env.PYTHON || (process.platform === "win32" ? "python" : "python3"), ["-"], { cwd: RACINE, encoding: "utf8", input: `import io, json, sys, urllib.error
sys.path.insert(0, "tools")
import reels
class R(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *a): pass
def faux(reps):
    n = {"k": 0}
    def ouvrir(req):
        x = reps[min(n["k"], len(reps) - 1)]; n["k"] += 1
        x = x() if callable(x) else x
        if isinstance(x, Exception): raise x
        return R(json.dumps(x).encode())
    return ouvrir, n
def http(code, err):
    return urllib.error.HTTPError("u", code, "x", {}, io.BytesIO(json.dumps({"error": err}).encode()))
bon = {"data": {"is_valid": True, "expires_at": 0, "scopes": ["pages_manage_posts"]}}
o1, n1 = faux([lambda: http(500, {"code": 2, "message": "temporarily unavailable"}), OSError("reset"), bon])
d1 = reels.examiner_debug("SECRET9", (0, 0, 0), o1, lambda s: None)
o2, n2 = faux([lambda: http(400, {"code": 190, "message": "Session has expired SECRET9"}), bon])
d2 = reels.examiner_debug("SECRET9", (0, 0, 0), o2, lambda s: None)
o3, n3 = faux([lambda: http(400, {"code": 4, "message": "Application request limit reached"})])
d3 = reels.examiner_debug("SECRET9", (0, 0, 0), o3, lambda s: None)
ok = (d1[0] and d1[0]["is_valid"] and n1["k"] == 3 and d2[0] is None and d2[2] and n2["k"] == 1 and "SECRET9" not in d2[1]
      and d3[0] is None and not d3[2] and n3["k"] == 4 and "limit" in d3[1])
print("OK" if ok else f"KO {d1} {n1} {d2} {n2} {d3} {n3}")
`, env: { ...process.env, PYTHONUTF8: "1" } });
  check("reels.py examiner_debug : erreur passagère réessayée, 190 = refusé tout de suite, 4 essais puis « examen impossible », jeton jamais écrit ("
    + ((r.stdout || "").trim().split("\n").pop() || (r.stderr || "").slice(-200)) + ")", /^OK$/m.test(r.stdout || ""));
}

console.log(ko ? `${ko} ÉCHEC(S), ${ok} réussite(s)` : `${ok}/${ok} vérifications § 59.7 du portail réussies.`);
process.exit(ko ? 1 : 0);
