// Tests du portail en trois langues : node tools/test_portail.mjs  (aucune dépendance)
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), lire = f => readFileSync(join(root, f), "utf8");
let pb = 0;
const check = (nom, ok) => { console.log((ok ? "OK   " : "ÉCHEC ") + nom); if (!ok) pb++; };
const BASE = "https://clicvia.com/", PAGES = { fr: "index.html", ar: "ar/index.html", en: "en/index.html" };
const adresse = l => l === "fr" ? BASE : BASE + l + "/";
const liens = h => [...h.matchAll(/<a class="site" href="([^"]+)"/g)].map(m => m[1]);
const nFr = liens(lire(PAGES.fr)).length;
check(`accueil français : ${nFr} sites (au moins 18)`, nFr >= 18);
for (const [l, f] of Object.entries(PAGES)) {
  const h = existsSync(join(root, f)) ? lire(f) : "";
  check(`${f} : langue « ${l} »${l === "ar" ? ", écrite de droite à gauche" : ""}, adresse officielle ${adresse(l)}`,
    h.includes(`<html lang="${l}"${l === "ar" ? ' dir="rtl"' : ""}`) && h.includes(`<link rel="canonical" href="${adresse(l)}">`) && h.includes(`og:url" content="${adresse(l)}"`));
  check(`${f} : les 3 langues proposées à Google (hreflang) et x-default = français`,
    Object.keys(PAGES).every(x => h.includes(`hreflang="${x}" href="${adresse(x)}"`)) && h.includes(`hreflang="x-default" href="${BASE}"`));
  check(`${f} : mêmes ${nFr} sites, tous en https://<site>.clicvia.com/, bouton de langue et bouton Partager`,
    liens(h).length === nFr && liens(h).every(u => /^https:\/\/[a-z-]+\.clicvia\.com\/(\?lang=(ar|en)|(ar|en|fr)\/)?$/.test(u))
    && h.includes('class="langues"') && h.includes("data-partager-video") && h.includes("/assets/langue.js") && h.includes("/assets/portail.js"));
  // § 73 (16/12/2026, robot liens-sites) : un lien vers un autre de nos sites = même langue que la page ; Documents : arabe à la racine, français sous fr/
  check(`${f} : liens vers Documents dans la langue de la page (${l === "ar" ? "racine" : "fr/"})`,
    [...h.matchAll(/href="(https:\/\/documents\.clicvia\.com\/[^"]*)"/g)].every(m => l === "ar" ? !m[1].includes("/fr/") : m[1].startsWith("https://documents.clicvia.com/fr/")));
  check(`${f} : image d'aperçu de partage (JPEG, type et dimensions), données structurées lisibles`,
    h.includes('og:image" content="https://clicvia.com/og-image-v2.jpg"') && h.includes('og:image:type" content="image/jpeg"')
    && JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"][2].numberOfItems === nFr);
}
const ar = lire(PAGES.ar), en = lire(PAGES.en);
check("page arabe : écrite en arabe (titre, cartes), liens vers la version arabe des sites", /<h1>[^<]*[؀-ۿ]/.test(ar) && ar.includes("https://mosquees.clicvia.com/ar/") && ar.includes("https://code.clicvia.com/?lang=ar"));
check("page anglaise : écrite en anglais, Mosquées et Points d'eau en /en/, étiquette de langue sur chaque carte", en.includes("<h1>Free services for Tunisia</h1>") && en.includes("https://mosquees.clicvia.com/en/") && en.includes("https://eau.clicvia.com/en/") && (en.match(/class="langues-site"/g) || []).length === nFr);
check("The Message : pas de version arabe (lien simple sur la page arabe), anglais sur la page anglaise", ar.includes('href="https://message.clicvia.com/"') && en.includes("https://message.clicvia.com/?lang=en"));
const plan = lire("sitemap.xml");
check("plan du site : les 3 adresses de langue et la page vidéo", Object.keys(PAGES).every(l => plan.includes(`<loc>${adresse(l)}</loc>`)) && plan.includes(`<loc>${BASE}video/</loc>`));
check("fabrication : index.html est bien celui de tools/construire.py (gabarit + listes)", existsSync(join(root, "tools/gabarit.html")) && existsSync(join(root, "tools/construire.py")));
// 25/10/2026 (RÈGLE d'Ahmed, règle commune § 44 : « la page Comment fonctionne le site doit être mise à jour chaque fois qu'on modifie
// le site ») : chaque fonction visible du portail (repère dans les pages ou le code) doit être expliquée dans a-propos/ (et ar/, en/) ;
// nouvelle fonction = une ligne ici + son explication dans A_PROPOS de tools/construire.py. Liste lue en entier, une ligne par fonction.
{ const ap = { fr: "a-propos/index.html", ar: "ar/a-propos/index.html", en: "en/a-propos/index.html" };
  const txt = f => existsSync(join(root, f)) ? lire(f).replace(/&#x27;/g, "'").replace(/\u00a0/g, " ") : "";
  const acc = lire(PAGES.fr), js = lire("assets/portail.js"), cons = lire("tools/construire.py");
  const FONCTIONS = [
    ["cartes des sites, rangées par thème", /<a class="site"/.test(acc) && /class="theme"/.test(acc), { fr: /Touchez une carte/, ar: /بطاقات المواقع/, en: /Website cards/ }],
    ["trois langues (une adresse par langue)", /class="langues"/.test(acc) && existsSync(join(root, PAGES.ar)) && existsSync(join(root, PAGES.en)), { fr: /Trois langues/, ar: /ثلاث لغات/, en: /Three languages/ }],
    ["étiquette de langue des cartes (page anglaise)", /class="langues-site"/.test(lire(PAGES.en)), { fr: /dans quelles langues/, ar: /لغات الموقع/, en: /which languages/ }],
    ["« Votre avis » (§ 86.5 : service d'e-mails Clicvia -> contact@clicvia.com, Formspree en secours)", /id="form-avis"/.test(acc) && /api-email\.clicvia\.com\/message/.test(lire("assets/accueil.js")) && /site: "portail"/.test(lire("assets/accueil.js")) && /connect-src[^;]*api-email\.clicvia\.com/.test(acc), { fr: /« Votre avis »/, ar: /«رأيك»/, en: /“Your opinion”/ }],
    ["bouton « Partager »", /data-partager-video/.test(acc) && /partagerLien/.test(js), { fr: /bouton « Partager »/, ar: /زر «شارك»/, en: /“Share” button/ }],
    ["vidéo de présentation", existsSync(join(root, "video/index.html")) && /lien-video/.test(js), { fr: /vidéo de présentation/, ar: /الفيديو التقديمي/, en: /presentation video/ }],
    ["page Facebook Clicvia (publications automatiques)", /facebook\.com\/1327283777142447/.test(acc) && existsSync(join(root, "tools/facebook.mjs")), { fr: /Facebook[\s\S]*publiées automatiquement/, ar: /فيسبوك[\s\S]*آليًا/, en: /Facebook[\s\S]*posted there automatically/ }],
    ["compte Instagram de l'Immobilier (vidéos automatiques)", /instagram\.com\/immobilier\.clicvia/.test(acc) && existsSync(join(root, "tools/reels.py")), { fr: /Instagram[\s\S]*vidéos/, ar: /إنستغرام/, en: /Instagram[\s\S]*videos/ }],
    ["données ouvertes (donnees.json)", existsSync(join(root, "donnees.json")), { fr: /donnees\.json/, ar: /donnees\.json/, en: /donnees\.json/ }],
    ["statistiques anonymes sans cookies", /goatcounter/.test(acc), { fr: /anonymes, sans cookies/, ar: /مجهولة الهوية/, en: /anonymous, with no cookies/ }],
    ["moteurs de recherche prévenus (IndexNow)", existsSync(join(root, "tools/indexnow.mjs")), { fr: /moteurs de recherche sont prévenus/, ar: /محركات البحث/, en: /search engines are notified/ }],
    ["gratuit / partie payante (Pass) des sites", true, { fr: /gratuit[\s\S]*« Pass »/, ar: /Pass/, en: /free[\s\S]*“Pass”/ }],
    ["sites indépendants, non officiels", /indépendants, non officiels/.test(acc), { fr: /indépendants et non officiels/, ar: /مستقلة وغير رسمية/, en: /independent and unofficial/ }],
    // 18/11/2026 (refonte) : chaque catégorie est une <section class="cat"> (titre + phrase, puis ses cartes)
    ["section « Prix et achats » (sites de prix)", /<h2 class="theme"[^>]*>Prix et achats<\/h2><p class="cat-sous">[^<]*<\/p><\/div>\s*<div class="cartes">\s*<a class="site" href="https:\/\/prix-eau\.clicvia\.com\/"/.test(acc), { fr: /prix et achats/, ar: /الأسعار والمشتريات/, en: /prices and shopping/ }],
    ["raccourcis vers les gouvernorats de l'Immobilier (sous sa carte)", /<nav class="raccourcis"[^>]*>[\s\S]*?href="https:\/\/immobilier\.clicvia\.com\/tunis\/"/.test(acc) && /href="https:\/\/immobilier\.clicvia\.com\/ar\/sousse\/"/.test(lire(PAGES.ar)), { fr: /raccourcis ouvrent directement les pages les plus utiles/, ar: /روابط مختصرة/, en: /shortcuts open the most useful pages/ }],
    ["raccourcis sous les cartes Prix des Eaux, Concours et Code de la route", /href="https:\/\/prix-eau\.clicvia\.com\/marque\/safia\/"/.test(acc) && /href="https:\/\/concours\.clicvia\.com\/gouvernorat\/tunis\/"/.test(acc) && /href="https:\/\/code\.clicvia\.com\/ar\/examen\/"/.test(lire(PAGES.ar)), { fr: /le prix d'une marque d'eau/, ar: /سعر علامة ماء/, en: /the price of a water brand/ }],
    ["lien privé des prix des gaufrettes, biscuits et chips (sous Prix des Eaux)", /class="lien-prive" href="\/tableau-bord\/prix-snacks\/" rel="nofollow"/.test(acc), { fr: /Espace privé des prix/, ar: /الفضاء الخاص بالأسعار/, en: /Private price area/ }],
    // 18/11/2026 (refonte de l'accueil) : recherche instantanée dans les cartes et menu des catégories qui reste en haut de l'écran
    ["recherche d'un service (accueil)", /<form class="cherche" role="search" hidden/.test(acc) && /data-mots="[^"]+"/.test(acc) && existsSync(join(root, "assets/accueil.js")), { fr: /La recherche : tapez/, ar: /البحث: اكتب/, en: /Search: type/ }],
    ["menu des catégories", /<nav class="cats"/.test(acc) && /<section class="cat" id="maison"/.test(acc), { fr: /menu des catégories/, ar: /قائمة الأقسام/, en: /category menu/ }],
    // 23/11/2026 (CE.5 du cercle économique) : parcours de vie « Vos projets » avant les catégories
    ["parcours de vie « Vos projets »", /<section class="cat projets" id="projets"/.test(acc) && /<details class="parcours"/.test(acc), { fr: /« Vos projets »[\s\S]*parcours de vie/, ar: /«مشاريعكم»/, en: /“Your plans”[\s\S]*life journeys/ }],
    ["fabrication automatique (construire.py)", /def page_a_propos/.test(cons), { fr: /fabriqués automatiquement/, ar: /تُصنع آليًا/, en: /built automatically/ }]];
  const manque = [];
  for (const [nom, sur, re] of FONCTIONS) { if (!sur) manque.push(`${nom} : repère introuvable dans le site`); else for (const l of Object.keys(ap)) if (!re[l].test(txt(ap[l]))) manque.push(`${nom} (${l})`); }
  check(`page « Comment fonctionne le site ? » à jour : chaque fonction du portail y est expliquée, en 3 langues (${FONCTIONS.length} fonctions)` + (manque.length ? " — manque : " + manque.join(", ") : ""),
    manque.length === 0);
  const titres = { fr: "<h1>Comment fonctionne le site\u00a0?</h1>", ar: "<h1>كيف يعمل الموقع؟</h1>", en: "<h1>How does the site work?</h1>" };
  check("page « Comment fonctionne le site ? » : titre dans chaque langue, lien dans le pied de page de l'accueil (3 langues), de la page vidéo et dans le plan du site",
    Object.keys(ap).every(l => existsSync(join(root, ap[l])) && lire(ap[l]).includes(titres[l]) && lire(ap[l]).includes('class="pied-liens"'))
    && lire(PAGES.fr).includes('<a href="/a-propos/">') && lire(PAGES.ar).includes('<a href="/ar/a-propos/">') && lire(PAGES.en).includes('<a href="/en/a-propos/">')
    && lire("video/index.html").includes('<a href="/a-propos/">')
    && Object.keys(ap).every(l => lire("sitemap.xml").includes(`<loc>${BASE}${l === "fr" ? "" : l + "/"}a-propos/</loc>`))
    && Object.values(ap).every(f => !/ on[a-z]+=|<script>(?!\s*$)/.test(lire(f)))); }
// 28/10/2026 (Ahmed) : petit lien discret « Espace privé » vers le tableau de bord, en bas des 3 accueils, non suivi par Google
check("pied de page : lien discret « Espace privé » vers /tableau-bord/ (rel=nofollow) sur les 3 accueils",
  ["index.html", "ar/index.html", "en/index.html"].every(f => /<a class="prive" href="\/tableau-bord\/" rel="nofollow">/.test(lire(f))));
// 28/10/2026 (Ahmed) : lien « Statistiques » vers GoatCounter (tableau protégé par connexion), en bas des 3 accueils
check("pied de page : lien « Statistiques » vers GoatCounter (rel=nofollow) sur les 3 accueils",
  ["index.html", "ar/index.html", "en/index.html"].every(f => /<a class="stats" href="https:\/\/prix-eaux-tunisie\.goatcounter\.com\/" rel="nofollow noopener"/.test(lire(f))));
// 29/10/2026 (Ahmed) : lien vers le compte Instagram @immobilier.clicvia à côté de Facebook, sur les 3 accueils
check("pied de page : lien « Instagram » vers @immobilier.clicvia à côté de Facebook, sur les 3 accueils",
  ["index.html", "ar/index.html", "en/index.html"].every(f => /<a class="ig" href="https:\/\/www\.instagram\.com\/immobilier\.clicvia\/" target="_blank" rel="noopener">/.test(lire(f))));
// 29/10/2026 (Ahmed) : sous la vidéo du portail, les vidéos de CHAQUE site (VIDEOS de tools/construire.py), une seule fois
{ const pv = lire("video/index.html"), cons = lire("tools/construire.py");
  const attendues = [...cons.matchAll(/"([a-z-]+)": \[("[^\]]+")\]/g)].filter(m => /video\/|instagram/.test(m[2]))
    .flatMap(m => [...m[2].matchAll(/"([^"]+)"/g)].map(v => v[1] === "instagram" ? "https://www.instagram.com/immobilier.clicvia/" : `https://${m[1]}.clicvia.com/${v[1]}`));
  check(`page vidéo : les ${attendues.length} vidéos des sites listées sous la vidéo du portail, une seule liste`,
    attendues.length >= 20 && attendues.every(u => pv.includes(`href="${u}"`)) && pv.split("<!-- liste des vidéos des sites").length === 2); }
// 17/11/2026 (Ahmed : « Page introuvable » fait partir le visiteur) : la page 404 CHERCHE l'adresse sur nos sites avant de dire « introuvable »
{ const h = lire("404.html"), js = lire("assets/404.js");
  check("page 404 : cherche la page sur nos sites (« Recherche de la page… »), CSP qui le permet, « introuvable » seulement après",
    /connect-src 'self' https:\/\/\*\.clicvia\.com/.test(h) && /id="titre"/.test(h) && /id="texte-ar"/.test(h) &&
    js.includes("Recherche de la page") && /method: "HEAD"/.test(js) && js.includes('fetch("/"')); }
// 17/11/2026 (20 points d'Ahmed, règle commune § 58) : pages Confidentialité et Conditions COMMUNES à tous les sites, en 3 langues,
// liées en bas de chaque page du portail et dans le plan du site (les autres sites mettent un lien vers elles).
for (const [fr, ar, en] of [["confidentialite/index.html", "ar/confidentialite/index.html", "en/confidentialite/index.html"], ["conditions/index.html", "ar/conditions/index.html", "en/conditions/index.html"]]) {
  const slug = fr.split("/")[0];
  check(`page ${slug} : 3 langues, loi 2004-63 / droit tunisien, dans le plan du site et en bas des 3 accueils`,
    [fr, ar, en].every(f => existsSync(join(root, f)) && /<h1>/.test(lire(f))) && /2004-63|droit tunisien/.test(lire(fr)) && /2004|للقانون التونسي/.test(lire(ar)) &&
    ["", "ar/", "en/"].every(l => lire("sitemap.xml").includes(`<loc>${BASE}${l}${slug}/</loc>`) && lire((l || "") + "index.html").includes(`href="/${l}${slug}/"`)));
}
// 18/11/2026 (refonte de l'accueil) : la recherche marche VRAIMENT (jsdom) : « notaire » ne laisse que Avocats et notaires,
// « كراء » trouve l'Immobilier, un mot inconnu affiche le message ; chaque catégorie du menu a sa section ; chaque site une seule fois.
{ const { JSDOM } = await import("jsdom").catch(() => ({}));
  for (const [l, f] of Object.entries(PAGES)) {
    const h = lire(f), nav = (h.match(/<nav class="cats"[\s\S]*?<\/nav>/) || [""])[0], ids = [...nav.matchAll(/href="#([a-z]+)"/g)].map(m => m[1]);
    check(`${f} : menu des catégories (${ids.length}) = sections de la page, chaque site une seule fois`,
      ids.length >= 5 && ids.every(x => h.includes(`<section class="cat" id="${x}"`)) && new Set(liens(h)).size === liens(h).length);
    if (!JSDOM) { check("jsdom présent pour essayer la recherche (npm install --no-save jsdom)", false); continue; }
    const dom = new JSDOM(h.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { runScripts: "outside-only", url: adresse(l) });
    dom.window.eval(lire("assets/accueil.js"));
    const d = dom.window.document, champ = d.querySelector("#cherche");
    const essai = m => { champ.value = m; champ.dispatchEvent(new dom.window.Event("input")); return [...d.querySelectorAll("a.site")].filter(a => !a.hidden).map(a => a.href); };
    const notaire = essai("notaire"), kra = essai("كراء"), rien = essai("zzzqx"), vide = !d.querySelector(".cherche-vide").hidden;
    const tout = essai("");
    check(`${f} : recherche instantanée (« notaire » -> avocats, « كراء » -> immobilier, mot inconnu -> message, champ vide -> toutes les cartes)`,
      !d.querySelector(".cherche").hidden && notaire.length === 1 && notaire[0].includes("avocats.clicvia.com") && kra.some(u => u.includes("immobilier.clicvia.com"))
      && rien.length === 0 && vide && tout.length === nFr && d.querySelector(".cherche-vide").hidden);
    // 23/11/2026 : parcours cachés pendant une recherche, revenus quand le champ est vide ; un clic compté « lien-site/portail-<site> »
    const projets = d.querySelector("section.projets");
    essai("notaire"); const cacheRecherche = projets.hidden; essai(""); const revenu = !projets.hidden;
    const comptes = []; dom.window.goatcounter = { count: o => comptes.push(o) };
    const lien = d.querySelector('.parcours a[data-lien="portail-immobilier"]');
    lien.addEventListener("click", e => e.preventDefault());
    lien.querySelector("strong").dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true }));
    dom.window.dispatchEvent(new dom.window.Event("beforeprint")); const toutOuvert = [...d.querySelectorAll("details.parcours")].every(x => x.open);
    dom.window.dispatchEvent(new dom.window.Event("afterprint")); const refermes = [...d.querySelectorAll("details.parcours")].every(x => !x.open);
    check(`${f} : parcours cachés pendant une recherche puis revenus, clic compté (lien-site/portail-immobilier, événement), tout ouvert à l'impression puis refermé`,
      cacheRecherche && revenu && comptes.length === 1 && comptes[0].path === "lien-site/portail-immobilier" && comptes[0].event === true && toutOuvert && refermes);
  }
}
// 23/11/2026 (Ahmed, « fais » pour CE.5 du cercle économique) : parcours de vie « Vos projets » sur les 3 accueils : au moins logement,
// mariage, voiture, emploi ; parties repliées au départ (règle § 66) avec leur nombre d'étapes ; chaque lien vers un site de la liste
// (même adresse que sa carte, donc https://<site>.clicvia.com/ dans la langue de la page), compté lien-site/portail-<site> ;
// jamais The Message, Mosquées ni Points d'eau (hors du cercle commercial) ; placés avant les catégories.
{ const TITRES = { fr: ["J&#x27;achète ou je loue un logement", "Je me marie", "Je passe le permis", "Je cherche un emploi"],
                   ar: ["أشتري أو أكتري مسكنًا", "أستعدّ للزواج", "أجتاز الرخصة", "أبحث عن شغل"],
                   en: ["Buying or renting a home", "Getting married", "Getting a licence and a car", "Looking for a job"] };
  const NB = { fr: /^(\d+) étapes$/, ar: /^(\d+) مراحل$/, en: /^(\d+) steps$/ };
  for (const [l, f] of Object.entries(PAGES)) {
    const h = lire(f), sec = (h.match(/<section class="cat projets"[\s\S]*?<\/section>/) || [""])[0];
    const cartes = new Set(liens(h)), det = [...sec.matchAll(/<details class="parcours"[^>]*>([\s\S]*?)<\/details>/g)];
    const pb2 = [];
    if (!sec || h.indexOf(sec) > h.indexOf('<section class="cat" id=')) pb2.push("partie absente ou après les catégories");
    if (det.length < 4) pb2.push(`${det.length} parcours`);
    if (/<details class="parcours"[^>]* open/.test(sec)) pb2.push("un parcours ouvert au départ");
    for (const t of TITRES[l]) if (!sec.includes(t)) pb2.push("titre manquant : " + t);
    for (const [, d] of det) {
      const nb = (d.match(/<span class="p-nb">([^<]+)<\/span>/) || [])[1] || "", n = +((nb.match(NB[l]) || [])[1] || -1);
      const ls = [...d.matchAll(/<li><a href="([^"]+)" data-lien="portail-([a-z-]+)"><strong>[^<]+<\/strong><span>[^<]+<\/span><\/a><\/li>/g)];
      if (ls.length < 3 || n !== ls.length || ls.length !== (d.match(/<li>/g) || []).length) pb2.push(`nombre d'étapes faux (${nb})`);
      for (const [, u, id] of ls) {
        if (!cartes.has(u) || !u.startsWith(`https://${id}.clicvia.com/`)) pb2.push("lien hors de la liste des sites : " + u);
        if (["message", "mosquees", "eau"].includes(id)) pb2.push("site hors du cercle : " + id);
      }
    }
    check(`${f} : « ${l === "fr" ? "Vos projets" : l === "ar" ? "مشاريعكم" : "Your plans"} », ${det.length} parcours repliés avec leur nombre d'étapes, liens vers nos sites comptés lien-site/portail-<site>` + (pb2.length ? " — " + pb2.join(" ; ") : ""),
      pb2.length === 0);
  }
  const js = lire("assets/accueil.js");
  check("assets/accueil.js : clic d'un parcours compté dans GoatCounter (\"lien-site/\" + data-lien, event: true), sans bloquer la navigation",
    /closest\("\.parcours a\[data-lien\]"\)/.test(js) && /path: "lien-site\/" \+ a\.getAttribute\("data-lien"\)/.test(js) && /event: true/.test(js));
}
// DESIGN.1 (05/12/2026, règle § 77) : raccourcis (gouvernorats, marques…) d'au moins 24 px à toucher (18 px avant) ; menu des catégories qui
// défile estompé au bout (classe deborde-fin posée par assets/accueil.js, aussi en arabe de droite à gauche). Contrôle commun : audit_accueils.mjs.
{ const js = lire("assets/accueil.js");
  for (const [l, f] of Object.entries(PAGES)) { const h = lire(f);
    check(`${f} : DESIGN.1, raccourcis d'au moins 24 px à toucher`, /nav\.raccourcis a\{[^}]*display:inline-block[^}]*min-height:(2[4-9]|[3-9]\d)px/.test(h));
    check(`${f} : DESIGN.1, rangée des catégories estompée au bout (deborde-fin, aussi de droite à gauche)`, /\.deborde-fin\{[^}]*mask-image:linear-gradient\(to right/.test(h) && /\[dir="rtl"\] \.deborde-fin\{[^}]*to left/.test(h) && h.includes("/assets/accueil.js")); }
  check("assets/accueil.js : DESIGN.1, classe deborde-fin posée sur .cats-in tant qu'il reste à voir", /querySelectorAll\("\.cats-in"\)/.test(js) && /classList\.toggle\("deborde-fin"/.test(js)); }
// LANGUES.LIENS (10/12/2026) : Bing montrait une page d'une autre langue (vu sur Documents) ; chaque page servie doit avoir, SANS script :
// content-language = <html lang>, un vrai lien <a hreflang rel="alternate"> vers chaque autre version listée dans le <head>, titre <= 60
// (70 en arabe) sans « … », description 40-155 ; le plan du site a, pour chaque page de langue, les xhtml:link fr/ar/en/x-default du <head>.
{ const ent = t => t.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const plan = lire("sitemap.xml"), urls = Object.fromEntries([...plan.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)].map(m => [m[1], m[2]]));
  for (const slug of ["", "a-propos/", "confidentialite/", "conditions/"]) for (const l of ["fr", "ar", "en"]) {
    const f = (l === "fr" ? "" : l + "/") + slug + "index.html", h = lire(f), fautes = [];
    const lang = (h.match(/<html lang="([^"]+)"/) || [])[1];
    if (lang !== l || !h.includes(`<meta http-equiv="content-language" content="${l}">`)) fautes.push("content-language");
    const alt = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
    if (alt.length !== 4) fautes.push("hreflang du <head>");
    const corps = h.slice(h.indexOf("<body"));
    for (const [, x, u] of alt) {
      if (x === "x-default" || x === l) continue;
      const a = [...corps.matchAll(/<a href="([^"]+)"[^>]*>/g)].find(m => new URL(m[1], BASE + f.replace(/index\.html$/, "")).href === u && m[0].includes(` hreflang="${x}"`) && m[0].includes('rel="alternate"'));
      if (!a) fautes.push("pas de lien <a hreflang> vers " + x);
    }
    const t = ent((h.match(/<title>([^<]*)<\/title>/) || [, ""])[1]), d = ent((h.match(/<meta name="description" content="([^"]*)"/) || [, ""])[1]);
    if (t.length > (l === "ar" ? 70 : 60) || /…|\.\.\./.test(t)) fautes.push(`titre ${t.length} car.`);
    if (d.length > 155 || d.length < 40 || /…/.test(d)) fautes.push(`description ${d.length} car.`);
    const u = urls[BASE + (l === "fr" ? "" : l + "/") + slug];
    if (!u || !alt.every(([, x, v]) => u.includes(`<xhtml:link rel="alternate" hreflang="${x}" href="${v}"/>`))) fautes.push("plan du site sans xhtml:link");
    check(`LANGUES.LIENS ${f} : content-language, liens <a hreflang> vers les autres langues, titre et description, plan du site` + (fautes.length ? " — " + fautes.join(" ; ") : ""), !fautes.length);
  }
  const v = lire("video/index.html"), tv = ent((v.match(/<title>([^<]*)<\/title>/) || [, ""])[1]), dv = ent((v.match(/<meta name="description" content="([^"]*)"/) || [, ""])[1]);
  check(`LANGUES.LIENS video/ : titre ${tv.length} <= 60 et description ${dv.length} entre 40 et 155, sans « … »`, tv.length <= 60 && dv.length >= 40 && dv.length <= 155 && !/…/.test(tv + dv));
  check("LANGUES.LIENS : plan du site avec xmlns:xhtml", plan.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
}
// § 89 (15/12/2026, Lighthouse) : polices hébergées sur le site, fichiers locaux tous présents et versionnés, rien d'animé au chargement
{
  const PAGES89 = ["index.html", "ar/index.html", "en/index.html", "a-propos/index.html", "ar/a-propos/index.html", "en/a-propos/index.html",
    "confidentialite/index.html", "conditions/index.html", "video/index.html", "404.html"].filter(f => existsSync(join(root, f)));
  const manquants = [], sansV = [], google = [];
  for (const f of PAGES89) {
    const h = lire(f);
    if (/fonts\.(googleapis|gstatic)\.com/.test(h)) google.push(f);
    for (const m of h.matchAll(/(?:src|href|poster)="(\/(?:assets|og-image)[^"#]*)"|url\((\/assets\/[^)]+)\)/g)) {
      const u = (m[1] || m[2]), chemin = u.split("?")[0];
      if (!existsSync(join(root, chemin))) manquants.push(f + " -> " + chemin);
      else if (f !== "404.html" && chemin.startsWith("/assets/") && !/\?v=[0-9a-f]{10}$/.test(u)) sansV.push(f + " -> " + u);
    }
  }
  check("§ 89 : aucune page ne charge Google Fonts (polices dans assets/polices/)" + (google.length ? " : " + google.join(", ") : ""), !google.length);
  check("§ 89 : aucune image / police / script local manquant (404)" + (manquants.length ? " : " + manquants.slice(0, 5).join(" | ") : ""), !manquants.length);
  check("§ 89 : chaque fichier local de /assets/ a ?v=<empreinte> (cache long possible)" + (sansV.length ? " : " + sansV.slice(0, 5).join(" | ") : ""), !sansV.length);
  const fr = lire("index.html"), csp = (fr.match(/Content-Security-Policy" content="([^"]*)"/) || [])[1] || "";
  check("§ 89 : CSP sans Google Fonts, polices du site permises (font-src 'self')", /font-src 'self'/.test(csp) && !/googleapis|gstatic/.test(csp));
  check("§ 89 : licence OFL des polices présente", ["OFL-figtree.txt", "OFL-noto-kufi-arabic.txt"].every(x => existsSync(join(root, "assets/polices", x))));
  const css = (fr.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || "";
  const animes = [...css.matchAll(/([^{}]+)\{[^{}]*animation:[^;}]*infinite/g)].map(m => m[1].trim()).filter(s => !/html\.anime/.test(s));
  check("§ 89 : rien d'animé en boucle au chargement (le motif attend « html.anime », posée par accueil.js)" + (animes.length ? " : " + animes.join(", ") : ""),
    !animes.length && lire("assets/accueil.js").includes('classList.add("anime")'));
  const js = lire("assets/accueil.js");
  check("§ 90 : clics comptés (cartes lien-site/portail-carte-, langue/, sortie/, bouton/portail-categorie-)",
    ["lien-site/portail-carte-", "langue/portail-", "sortie/portail-", "bouton/portail-categorie-"].every(x => js.includes(x)));
}
{ // § 91 (15/12/2026) : design system commun clicvia-ds. Le portail en est la SOURCE (ses variables = les jetons du système) : elles restent alignées.
  const css = (lire("index.html").match(/<style>([\s\S]*?)<\/style>/) || [])[1] || "", ds = existsSync(join(root, "assets/clicvia-ds/clicvia-ds.css")) ? lire("assets/clicvia-ds/clicvia-ds.css") : "";
  const v = (t, n) => ((t.match(new RegExp(n.replace(/-/g, "\\-") + ":([^;}]+)")) || [])[1] || "").trim().toUpperCase();
  const paires = [["--fond", "--ds-fond"], ["--surface", "--ds-surface"], ["--encre", "--ds-encre"], ["--ligne", "--ds-ligne"], ["--ligne-forte", "--ds-ligne-forte"], ["--rayon", "--ds-r-lg"], ["--large", "--ds-large"], ["--or", "--ds-or"]];
  const ecarts = paires.filter(([a, b]) => !v(css, a) || v(css, a) !== v(ds, b)).map(([a, b]) => `${a} ${v(css, a)} ≠ ${b} ${v(ds, b)}`);
  check("§ 91 : variables du portail = jetons de clicvia-ds (assets/clicvia-ds/, copie de projets-ahmed)" + (ecarts.length ? " : " + ecarts.join(" | ") : ""), ds && !ecarts.length);
  const pages = ["design/index.html", "ar/design/index.html"].map(p => existsSync(join(root, p)) ? lire(p) : "");
  check("§ 91 : page de référence clicvia.com/design/ (FR + AR), noindex, sans script, hors du plan du site", pages.every(p => /noindex/.test(p) && /clicvia-ds\.css/.test(p) && !/<script/.test(p))
    && /dir="rtl"/.test(pages[1]) && !lire("sitemap.xml").includes("/design/"));
}
console.log(pb ? `\n${pb} PROBLÈME(S)` : "\nTOUT PASSE");
process.exit(pb ? 1 : 0);
