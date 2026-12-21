// Règle § 45 (point 4, 08/12/2026) : TOUT navigateur qui ouvre un de nos sites EN LIGNE bloque le compteur GoatCounter, y compris un
// petit script écrit sur le moment par une session Claude (PC ou cloud/téléphone : vue « États-Unis, Linux, Chrome » dans GoatCounter).
// Constat du 08/12/2026 : ~300 fausses visites en 3 vagues (153 sur /inscription des Professionnels en une heure, 125 sur l'Immobilier…).
//
// Playwright :   import { sansCompteur } from "<projets-ahmed>/outils communs/goatcounter/sans_compteur.mjs";
//                const page = await navigateur.newPage(); await sansCompteur(page);          (ou sansCompteur(contexte))
// Chrome par remote-debugging-port (CDP) :  await cmd("Network.enable"); await cmd("Network.setBlockedURLs", { urls: ADRESSES_COMPTEUR });
export const ADRESSES_COMPTEUR = ["*goatcounter.com*", "*gc.zgo.at*"];
export const MOTIF_COMPTEUR = /goatcounter\.com|gc\.zgo\.at/;

export async function sansCompteur(pageOuContexte) {
  await pageOuContexte.route(MOTIF_COMPTEUR, r => r.abort());
  return pageOuContexte;
}
