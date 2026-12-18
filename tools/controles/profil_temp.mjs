// 18/12/2026 : les profils de navigateur temporaires (cliquer-, tel-, vitesse-) n'étaient jamais effacés :
// sous Windows, Chrome tient encore ses fichiers juste après kill(), rmSync échouait en silence -> 38 Go dans Temp, disque plein.
// Ici : on ferme le navigateur, on ATTEND qu'il soit vraiment arrêté, puis on efface avec plusieurs essais.
import { rmSync } from "fs";

export async function fermerEtEffacer(proc, dossier) {
  try {
    if (proc && proc.exitCode === null) {
      const fin = new Promise(r => proc.once("exit", r));
      proc.kill();
      await Promise.race([fin, new Promise(r => setTimeout(r, 5000))]);
    }
  } catch {}
  if (!dossier) return;
  for (let i = 0; i < 10; i++) {
    try { rmSync(dossier, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); return; }
    catch { await new Promise(r => setTimeout(r, 500)); }
  }
}
