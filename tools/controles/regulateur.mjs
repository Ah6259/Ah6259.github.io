// RÉGULATEUR COMMUN de nos contrôles (10/12/2026, panne « réponse 429 » : nos propres robots dépassaient la limite de vitesse § 81).
// La règle Cloudflare de la zone clicvia.com (outils communs/cloudflare-bouclier/bouclier.py, NE PAS la changer) : plus de 30 PAGES
// (adresses finissant par « / », tous les sous-domaines ENSEMBLE, comptées par adresse IP) en 10 s = bloqué 10 s, réponse 429.
// Nos contrôles la respectent maintenant au lieu de compter de faux défauts :
//   1. au plus UNE page de *.clicvia.com toutes les PAS_MS (500 ms = 20 pages par 10 s, marge sous 30), pour tout le programme
//      (plusieurs sites en parallèle partagent la même file : la limite compte toute la zone) ;
//   2. une réponse 429 = attendre ATTENTE_429_MS (11 s, fin du blocage) et réessayer, au plus ESSAIS_429 fois ;
//   3. un 429 qui reste après ces essais est renvoyé tel quel ET noté dans `limites` : chaque outil l'écrit « limite de vitesse »
//      (jamais « canonical absent », « noindex », « lien cassé »…).
// UTILISATION : tout outil qui lit nos sites importe ce fichier (ua_clicvia.mjs l'importe déjà) ; avec un navigateur (Chrome DevTools,
// Playwright) : `await ouvrirPage(url, async u => { …aller à u… ; return statut })` à chaque page. test_regulateur.mjs le vérifie.
export const PAS_MS = +(process.env.REGULATEUR_PAS_MS || 500);
export const ATTENTE_429_MS = +(process.env.REGULATEUR_ATTENTE_MS || 11000);
export const ESSAIS_429 = 3;
export const LIMITE = "limite de vitesse (réponse 429 après 3 essais)";
export const stats = { pages: 0, attente_ms: 0, reessais: 0, limites: [] };
const ZONE = /(^|\.)clicvia\.com$/i;
const dormir = ms => new Promise(r => setTimeout(r, ms));
let prochain = 0;            // heure (ms) du prochain tour libre pour une page de la zone

const adresse = u => { try { return new URL(typeof u === "string" ? u : (u && (u.url || u.href)) || String(u)); } catch { return null; } };
export const estNotreSite = u => { const a = adresse(u); return !!a && ZONE.test(a.hostname); };
export const estPage = u => { const a = adresse(u); return !!a && ZONE.test(a.hostname) && a.pathname.endsWith("/"); };

// attendre son tour (réserve le créneau tout de suite : des appels en parallèle reçoivent des créneaux successifs)
export async function tour(u) {
  if (!estPage(u)) return;
  const maintenant = Date.now(), t = Math.max(maintenant, prochain);
  prochain = t + PAS_MS; stats.pages++;
  if (t > maintenant) { stats.attente_ms += t - maintenant; await dormir(t - maintenant); }
}
// après un 429 : toute la zone est bloquée ~10 s pour notre adresse -> plus personne ne part avant la fin
function bloque() { prochain = Math.max(prochain, Date.now() + ATTENTE_429_MS); }

// fetch régulé (remplace globalThis.fetch une seule fois)
const brut = globalThis.fetch;
if (brut && !brut.__regule) {
  const regule = async (u, o = {}) => {
    if (!estNotreSite(u)) return brut(u, o);
    for (let essai = 0; ; essai++) {
      await tour(u);
      let opts = o;
      // l'attente (file ou 429) ne doit pas faire expirer le délai de l'outil avant même la demande
      if (o.signal && o.signal.aborted && o.signal.reason && o.signal.reason.name === "TimeoutError") opts = { ...o, signal: AbortSignal.timeout(30000) };
      const r = await brut(u, opts);
      if (r.status !== 429) return r;
      if (essai >= ESSAIS_429) { stats.limites.push(String(adresse(u) || u)); return r; }
      try { await r.body?.cancel(); } catch { /* rien à libérer */ }
      stats.reessais++; bloque();
      await dormir(ATTENTE_429_MS);
    }
  };
  regule.__regule = true;
  if (brut.__clicvia) regule.__clicvia = true;
  globalThis.fetch = regule;
}

// navigateur : ouvrir(u) va à la page et renvoie son statut HTTP (0 si inconnu). Renvoie { statut, limite }.
export async function ouvrirPage(u, ouvrir) {
  for (let essai = 0; ; essai++) {
    await tour(u);
    const statut = await ouvrir(u);
    if (statut !== 429) return { statut, limite: false };
    if (essai >= ESSAIS_429) { stats.limites.push(String(u)); return { statut, limite: true }; }
    stats.reessais++; bloque();
    await dormir(ATTENTE_429_MS);
  }
}
// statut de la page ouverte, lu DANS la page (Chrome DevTools : Runtime.evaluate de cette expression)
export const STATUT_PAGE = "(performance.getEntriesByType('navigation')[0] || {}).responseStatus || 0";
// adresses toujours en 429 depuis n (pour savoir si UN site a été touché : const n0 = stats.limites.length … limitesDepuis(n0))
export const limitesDepuis = n => stats.limites.slice(n);

// bilan à la fin (mesure de l'effet sur la durée des robots), sur la sortie d'erreur : jamais lu comme « ok » / « DÉFAUT »
if (typeof process !== "undefined" && !globalThis.__bilanRegulateur) {
  globalThis.__bilanRegulateur = true;
  process.on("exit", code => {
    // 17/12/2026 (§ 77) : Node 24 sous Windows plante APRÈS process.exit() quand fetch() a servi (« Assertion failed:
    // !(handle->flags & UV_HANDLE_CLOSING) », code 127) : le vrai code est perdu (titres courts « 0 défaut » lu en défaut).
    // On l'écrit ici, avant le plantage ; sortie_node.py (controle_complet.py) le relit. Ligne sur la sortie d'erreur seulement.
    process.stderr.write(`code de sortie node : ${code}\n`);
    if (stats.pages) process.stderr.write(`régulateur : ${stats.pages} pages clicvia, attente ${Math.round(stats.attente_ms / 1000)} s, `
      + `${stats.reessais} 429 réessayé(s), ${stats.limites.length} limite(s) de vitesse\n`);
  });
}
