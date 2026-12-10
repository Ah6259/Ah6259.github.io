// NOM DE NOS ROBOTS DE CONTRÔLE (02/12/2026, défaut « pros.clicvia.com : accueil 403 » ; Ahmed : « règle ces défauts »).
// Depuis le bouclier anti-robots Cloudflare (BOT.1, 01/12/2026, outils communs/cloudflare-bouclier/), un visiteur hors de Tunisie
// reçoit un « défi » (403) SAUF si son User-Agent contient « clicvia ». Nos contrôles tournent sur GitHub (États-Unis) : sans ce nom,
// ils voyaient pros.clicvia.com « cassé » (0 page, 403) alors que le site marche.
// RÈGLE : tout outil de contrôle qui lit nos sites avec fetch() importe ce fichier EN PREMIER :
//     import "./ua_clicvia.mjs";
// Il ajoute « clicvia-controle » à chaque demande qui n'a pas déjà son propre User-Agent. test_ua_clicvia.mjs le vérifie (robot
// controle-visibilite, chaque jour) : un nouvel outil qui l'oublie rend le robot ROUGE avant même de contrôler.
// 10/12/2026 : il importe aussi le RÉGULATEUR commun (limite de vitesse § 81 : 20 pages par 10 s au plus, 429 réessayé) -> regulateur.mjs
import "./regulateur.mjs";
export const UA = "clicvia-controle/1.0 (robot de controle Clicvia, lecture seule)";
const brut = globalThis.fetch;
if (brut && !brut.__clicvia) {
  const avecNom = (u, o = {}) => {
    const h = new Headers(o.headers || (u && typeof u === "object" && u.headers) || {});
    if (!h.has("user-agent")) h.set("User-Agent", UA);
    return brut(u, { ...o, headers: h });
  };
  avecNom.__clicvia = true;
  globalThis.fetch = avecNom;
}
