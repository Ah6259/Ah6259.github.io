// Mesure faite DANS la page par telephone.mjs (règle commune § 21) : ce qui dépasse sur le côté, et les boutons dont le texte sort.
// Module à part depuis le 10/12/2026 pour être testé (test_mesure_telephone.mjs) sans ouvrir un site en ligne.
export const MESURE = String.raw`(() => {
  const vw = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth, trop = [];
  for (const el of document.querySelectorAll("body *")) {
    const b = el.getBoundingClientRect();
    if (!b.width || b.right <= vw + 1 || getComputedStyle(el).position === "fixed") continue;
    let p = el.parentElement, cache = false;        // dans une boîte qui coupe ce qui dépasse (carte, carrousel) : pas visible
    while (p && p !== document.body) { if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(p).overflowX)) { cache = true; break; } p = p.parentElement; }
    if (!cache) trop.push(el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
  }
  // 21/10/2026 (Immobilier, « Partager la vidéo » écrasé dans un rond de 38 px, texte débordant dessous) : un BOUTON dont le texte
  // sort de sa boîte (plus haut ou plus large qu'elle) est un défaut visible
  const deborde = [];
  for (const el of document.querySelectorAll("button, a[class*='btn'], .btn")) {
    if (!el.offsetParent || !(el.innerText || "").trim()) continue;
    if (!(el.scrollHeight > el.clientHeight + 4 || el.scrollWidth > el.clientWidth + 4)) continue;
    // 10/12/2026 (outils.clicvia.com/auto-entrepreneur/, « Pass Journée 7 DT ») : le REFLET animé des boutons de paiement (::after en
    // position absolute, coupé par overflow:hidden) agrandit scrollWidth une partie du temps -> faux défaut. On vérifie que c'est bien
    // le TEXTE (et les icônes) qui sort de la boîte : un décor coupé n'est pas visible.
    const rg = document.createRange(); rg.selectNodeContents(el);
    const t = rg.getBoundingClientRect(), bx = el.getBoundingClientRect();
    if (t.width && (t.right > bx.right + 4 || t.left < bx.left - 4 || t.bottom > bx.bottom + 4 || t.top < bx.top - 4))
      deborde.push(el.tagName.toLowerCase() + "." + String(el.className).trim().split(/\s+/).slice(0, 2).join(".") + " « " + el.innerText.trim().slice(0, 25) + " »");
  }
  return { vw, sw, trop: [...new Set(trop)].slice(0, 5), deborde: deborde.slice(0, 5), texte: ((document.body && document.body.innerText) || "").trim().length };
})()`;
