// Une page de chaque SORTE d'un site (module commun, 10/12/2026 : sorti de telephone.mjs pour cliquer_tout.mjs, même choix des pages).
// Sorte = <body data-page="…"> s'il existe, sinon la suite des blocs (classes des section/main). Adresses lues dans le plan du site
// (sitemap.xml), prises à tour de rôle dans chaque « famille » (profondeur + 1er dossier : /gouvernorat/…, /fiche/…, /ar/…) ; arrêt dès
// MAXI sortes trouvées ou après SANS_NOUVELLE pages d'affilée sans sorte nouvelle. Lectures par le régulateur commun (§ 81).
import "./ua_clicvia.mjs";   // nos contrôles se présentent « clicvia » (bouclier anti-robots, 02/12/2026)
import "./regulateur.mjs";

export async function sortesDuSite(base, maxi = 20, sansNouvelleMax = +(process.env.SANS_NOUVELLE || 40)) {
  let urls = [base];
  try { urls = [...(await (await fetch(base + "sitemap.xml")).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()); } catch { /* l'accueil seul */ }
  if (!urls.length) urls = [base];
  const familles = new Map();
  for (const u of urls.slice(0, 2000)) { let k = "?"; try { const p = new URL(u).pathname.split("/").filter(Boolean); k = p.length + ":" + (p[0] || ""); } catch {}
    if (!familles.has(k)) familles.set(k, []); familles.get(k).push(u); }
  const liste = [], files = [...familles.values()];
  for (let i = 0; liste.length < 400 && files.some(f => i < f.length); i++) for (const f of files) if (i < f.length && liste.length < 400) liste.push(f[i]);
  const vu = new Map(); let sansNouvelle = 0;
  for (let i = 0; i < liste.length && vu.size < maxi && sansNouvelle < sansNouvelleMax; i += 4) {
    await Promise.all(liste.slice(i, i + 4).map(async u => {
      let h = "";
      try { const r = await fetch(u); if (r.status === 429) return; h = await r.text(); } catch { return; }   // 429 restant : page de blocage, pas une sorte
      const dp = h.match(/<body[^>]*\sdata-page="([^"]+)"/);
      const forme = dp ? "page:" + dp[1] : "blocs:" + [...h.matchAll(/<(section|main)[^>]*class="([^"]*)"/g)].map(m => m[2]).join("|").slice(0, 300);
      if (!vu.has(forme)) { vu.set(forme, u); sansNouvelle = 0; } else sansNouvelle++;
    }));
  }
  return [...vu.values()].slice(0, maxi);
}
