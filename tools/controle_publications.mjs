// CONTRÔLE DU JOUR des publications sur les réseaux (règle commune § 59.7, point 4, 29/11/2026, « Fait » d'Ahmed) — LECTURE SEULE, ne publie rien.
// Chaque jour (robot controle-publications.yml) : pour la VEILLE (jour UTC fini), chaque robot de publication (regles-publication.json, par_jour)
// a-t-il bien publié ? et chaque publication de la mémoire commune (donnees/reseaux/) est-elle VRAIMENT en ligne et visible de tous ?
//  - Facebook : l'API Graph dit si la publication existe, si elle est publiée (pas un brouillon) et ouverte à tous (privacy EVERYONE) ;
//  - Instagram : la publication est dans la liste du compte (API Graph) ; sans jeton : la page publique répond (pas de 404) ;
//  - sans jeton : seulement la page publique (sans connexion).
// Sortie : donnees/reseaux/controle.txt, lignes « ok reseaux/<quoi> » ou « DÉFAUT reseaux/<quoi> <détail> », reprises chaque jour par le robot
// controle-visibilite de projets-ahmed dans « defauts a reparer.json » (règle § 22 : noté, réparé par Claude ; rouge seulement après 3 jours).
// Clés par robot et par réseau (jamais par date) : un défaut disparaît seul le jour où la publication suivante est bonne (§ 55.6 : pas de rouge ici).
//   node tools/controle_publications.mjs            (JOUR=AAAA-MM-JJ pour contrôler un autre jour ; ESSAI=1 : rien n'est écrit)
import { writeFileSync, mkdirSync } from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import { dirname, join } from "path";
import * as PORTE from "./publication-reseaux/porte.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DOSSIER = join(RACINE, "donnees", "reseaux");
const UA = { "User-Agent": "ClicviaControle/1.0 (+https://clicvia.com/)" };

// lignes du contrôle (fonction pure : la visibilité est donnée par `visible(robot, reseau, x)` -> { ok, detail })
export async function controler(memoire, jour, visible, regles = PORTE.REGLES) {
  const L = [];
  for (const [robot, r] of Object.entries(regles.robots)) {
    if (!r.par_jour) continue;
    const du = memoire.filter(e => e.robot === robot && e.date === jour && e.reseaux && Object.keys(e.reseaux).length && !String(e.sujet || "").startsWith("article:"));
    L.push(du.length >= r.par_jour ? `ok reseaux/${robot}-publiees` : `DÉFAUT reseaux/${robot}-publiees le ${jour} : ${du.length} publication(s) sur ${r.par_jour} attendue(s) (journal du robot ${robot} : porte, heure, jeton ?)`);
  }
  const par = {};
  for (const e of memoire.filter(e => e.date === jour)) for (const [reseau, x] of Object.entries(e.reseaux || {})) {
    const k = `${e.robot}-${reseau}-visible`, v = await visible(e.robot, reseau, x, e);
    (par[k] = par[k] || []).push(v.ok ? null : `${x.lien || x.id} : ${v.detail}`);
  }
  for (const [k, l] of Object.entries(par).sort()) {
    const d = l.filter(Boolean);
    L.push(d.length ? `DÉFAUT reseaux/${k} le ${jour} : ${d.join(" ; ")}` : `ok reseaux/${k}`);
  }
  return L;
}

// 26/12/2026 (Ahmed : « pourquoi reels en double ? ») : deux publications du même jour au même début de texte = DOUBLE (posts : { texte, quand, lien })
export function doublons(posts, jour) {
  const vus = {}, D = [];
  for (const p of (posts || []).filter(p => String(p.quand || "").slice(0, 10) === jour)) {
    const t = String(p.texte || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!t) continue;
    if (vus[t]) D.push(`${vus[t]} = ${p.lien}`); else vus[t] = p.lien;
  }
  return D;
}
async function lignesDoublons(jour, env = process.env) {
  const L = [], j = env.FB_PAGE_TOKEN;
  if (!j || !env.FB_PAGE_ID) return L;
  const ig = env.IG_USER_ID || ((await graph(env.FB_PAGE_ID, j, { fields: "instagram_business_account" })).instagram_business_account || {}).id;
  const listes = {
    instagram: ig ? await graph(`${ig}/media`, j, { fields: "permalink,caption,timestamp", limit: 50 }) : { erreur: "compte" },
    facebook: await graph(`${env.FB_PAGE_ID}/published_posts`, j, { fields: "message,created_time,permalink_url", limit: 50 }) };
  for (const [reseau, d] of Object.entries(listes)) {
    if (d.erreur) { console.log(`doubles ${reseau} : non vérifiable (${d.erreur})`); continue; }
    const D = doublons((d.data || []).map(m => ({ texte: m.caption || m.message, quand: m.timestamp || m.created_time, lien: m.permalink || m.permalink_url })), jour);
    L.push(D.length ? `DÉFAUT reseaux/${reseau}-doubles le ${jour} : ${D.join(" ; ")}` : `ok reseaux/${reseau}-doubles`);
  }
  return L;
}

async function graph(chemin, jeton, p = {}) {
  const u = `${PORTE.GRAPH}/${chemin}?${new URLSearchParams({ ...p, access_token: jeton })}`;
  try { const r = await fetch(u), d = await r.json().catch(() => ({})); return r.ok ? d : { erreur: (d.error || {}).code || r.status }; }
  catch (e) { return { erreur: "réseau" }; }
}
async function pagePublique(lien) {
  try {
    const r = await fetch(lien, { headers: UA, redirect: "follow" });
    if (r.status === 404 || r.status === 410) return { ok: false, detail: `la page publique répond ${r.status} (supprimée ou cachée)` };
    return { ok: true, detail: `page publique ${r.status}` };
  } catch (e) { return { ok: true, detail: "page publique non vérifiable (réseau)" }; }   // jamais un faux défaut
}
export function visibiliteReelle(env = process.env) {
  const jetonDe = robot => robot === "monagent-post" ? (env.MONAGENT_FB_PAGE_TOKEN || env.FB_PAGE_TOKEN)
    : robot === "voiture-post" ? (env.VOITURE_FB_PAGE_TOKEN || env.FB_PAGE_TOKEN) : env.FB_PAGE_TOKEN;   // 03/12/2026 : + Reel du site voiture
  const listes = {};
  async function compteIg(robot) {
    const j = jetonDe(robot);
    if (robot === "monagent-post") return env.MONAGENT_IG_USER_ID;
    if (robot === "voiture-post") return env.VOITURE_IG_USER_ID;
    if (env.IG_USER_ID) return env.IG_USER_ID;
    if (!env.FB_PAGE_ID || !j) return null;
    return ((await graph(env.FB_PAGE_ID, j, { fields: "instagram_business_account" })).instagram_business_account || {}).id || null;
  }
  return async (robot, reseau, x) => {
    const j = jetonDe(robot);
    if (reseau === "facebook" && x.id && j) {
      const reel = !String(x.id).includes("_"), d = await graph(x.id, j, { fields: reel ? "published,status" : "is_published,privacy" });
      if (d.erreur === 100) return { ok: false, detail: "introuvable sur Facebook (supprimée ?)" };
      if (d.erreur) return x.lien ? pagePublique(x.lien) : { ok: true, detail: "non vérifiable (" + d.erreur + ")" };
      if (d.published === false || d.is_published === false) return { ok: false, detail: "pas publiée (brouillon ou en attente)" };
      if (reel && d.status && d.status.video_status && !/ready|upload_complete|published/.test(d.status.video_status)) return { ok: false, detail: "vidéo pas prête (" + d.status.video_status + ")" };
      if (d.privacy && d.privacy.value && d.privacy.value !== "EVERYONE") return { ok: false, detail: "visibilité limitée (" + d.privacy.value + ")" };
      return { ok: true, detail: "publiée, ouverte à tous" };
    }
    if (reseau === "instagram" && x.lien && j) {
      if (!(robot in listes)) {
        const ig = await compteIg(robot);
        const d = ig ? await graph(`${ig}/media`, j, { fields: "permalink", limit: 50 }) : { erreur: "compte" };
        listes[robot] = d.erreur ? null : new Set((d.data || []).map(m => (m.permalink || "").replace(/\/$/, "")));
      }
      if (listes[robot]) return listes[robot].has(x.lien.replace(/\/$/, "")) ? { ok: true, detail: "dans le compte" } : { ok: false, detail: "absente des publications du compte (supprimée ou cachée ?)" };
    }
    return x.lien ? pagePublique(x.lien) : { ok: true, detail: "rien à vérifier" };
  };
}

async function main() {
  const jour = process.env.JOUR || new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const L = await controler(PORTE.lireMemoire(DOSSIER), jour, visibiliteReelle());
  L.push(...await lignesDoublons(jour));
  console.log(`Contrôle des publications du ${jour}\n` + L.join("\n"));
  if (process.env.ESSAI === "1") return;
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(join(DOSSIER, "controle.txt"), `# contrôle du ${jour} (lu par controle-visibilite de projets-ahmed -> defauts a reparer.json)\n` + L.join("\n") + "\n");
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main().catch(e => { console.log("ÉCHEC du contrôle : " + e.message); process.exit(1); });
