// Contrôle de visibilité de TOUS les sites clicvia.com, en ligne (règle commune § 8, 12/10/2026).
//   node "outils visibilite/controle.mjs"
// Pour chaque site : page d'accueil en 200, http → https, adresse officielle (canonical) sur clicvia.com, robots.txt avec
// la ligne Sitemap, plan du site sans adresse étrangère, AUCUN lien vers l'ancienne adresse ah6259.github.io,
// lien vers le portail, données structurées (JSON-LD), compteur GoatCounter permis par la CSP, clé IndexNow, adresses de langue (ar/, en/…). Sortie 1 s'il y a un défaut.
import "./ua_clicvia.mjs";   // nos contrôles se présentent « clicvia » (bouclier anti-robots, 02/12/2026)
import { stats, limitesDepuis, LIMITE } from "./regulateur.mjs";   // limite de vitesse § 81 respectée (10/12/2026)
const CLE = "377f054ba9c5ed40d6796adc8d87d1e8";   // clé IndexNow (publique), voir portail tools/indexnow.mjs
const SITES = ["", "prix-eau", "hygiene", "eau", "mosquees", "concours", "tendances", "documents", "code", "voiture", "outils", "appels-offres", "pros",
  "auto-ecoles", "avocats", "comptables", "mariage", "entreprises", "comptes", "conferences", "immobilier", "message", "monagent", "visa", "data"];   // prophete : suspendu le 23/12, à remettre ICI (et retirer de PAS_UN_SITE) à sa remise en ligne   // nouveau site : l'ajouter ICI (plateforme § 99 : services.json + inscrire.py)
const lire = async (u, o = {}) => { try { const r = await fetch(u, { redirect: "manual", ...o }); return { s: r.status, h: r.headers, t: await r.text() }; } catch (e) { return { s: 0, h: new Headers(), t: "" }; } };
// Sites qui ont UNE ADRESSE PAR LANGUE (règle § 8, point 9) : à compléter à chaque site converti.
const LANGUES = { "": ["ar", "en"],     // le portail clicvia.com (13/10/2026)
  tendances: ["ar", "en"],              // 03/11/2026 : anglais ajouté à la demande d'Ahmed
  mosquees: ["ar", "en", "tr", "id", "ur", "de", "es", "it", "pt", "nl", "zh", "ja", "ko", "hi", "ru", "vi", "th", "tl", "sv", "ro"], eau: ["ar", "en", "tr", "id", "ur", "de", "es", "it", "pt", "nl", "zh", "ja", "ko", "hi", "ru", "vi", "th", "tl", "sv", "ro"] };
// PLATEFORMES § 99 : début (fabriqué par « plateforme mise en relation/moteur/inscrire.py » d'après services.json : ne pas modifier à la main)
SITES.push("tahlil", "tbib");
Object.assign(LANGUES, { "tahlil": ["ar"], "tbib": ["ar"] });
// PLATEFORMES § 99 : fin
const SANS_LIEN_PORTAIL = ["monagent", "hygiene"];   // hygiene : « supprime Tous nos services du site » (Ahmed, 21/11/2026)
// RÈGLE GÉNÉRALE d'Ahmed (06/11/2026) : chaque site en sous-domaine de clicvia.com est AUTOMATIQUEMENT contrôlé (GoatCounter compris),
// même si personne ne l'ajoute à la liste ci-dessus : sous-domaines trouvés seuls dans les liens du portail (accueil + plan du site)
// et dans le registre public des certificats https (crt.sh, si il répond). Ne jamais contrôler : www (renvoi vers le portail),
// data (FATMA) : contrôlé ICI depuis son ouverture (D-021, 18/12/2026 ; compteur GoatCounter gardé, oui d'Ahmed du 18/12 qui lève le « non » du 06/11).
const PAS_UN_SITE = ["www", "api-email", "photos", "pass-compteur", "prophete"];   // 27/12/2026 : services techniques (aucune page) ; prophete = suspendu (le retirer d'ici à sa remise en ligne)
// § 89 (15/12/2026, Lighthouse) : Google Fonts INTERDIT (polices hébergées sur le site). Sites pas encore convertis = liste ci-dessous
// (à VIDER site par site avec outils communs/polices-locales/) : pour eux, simple rappel « à faire » ; tout AUTRE site (nouveau compris) = DÉFAUT.
const POLICES_A_CONVERTIR = ["hygiene", "pros", "auto-ecoles", "avocats", "comptables", "mariage", "entreprises", "immobilier", "message", "monagent"];
const aConvertir = [];
async function sousDomaines() {
  const trouves = new Set();
  for (const u of ["https://clicvia.com/", "https://clicvia.com/sitemap.xml", "https://clicvia.com/en/", "https://clicvia.com/ar/"]) {
    const r = await lire(u); for (const m of r.t.matchAll(/https:\/\/([a-z0-9-]+)\.clicvia\.com/g)) trouves.add(m[1]); }
  try { const r = await fetch("https://crt.sh/?q=clicvia.com&output=json", { signal: AbortSignal.timeout(60000) });
    for (const x of await r.json()) for (const n of String(x.name_value).split("\n")) { const m = /^([a-z0-9-]+)\.clicvia\.com$/.exec(n.trim()); if (m) trouves.add(m[1]); } } catch (e) {}
  return [...trouves].filter(x => !SITES.includes(x) && !PAS_UN_SITE.includes(x)).sort();
}
const NOUVEAUX = await sousDomaines();
if (NOUVEAUX.length) console.log("Sites trouvés automatiquement (pas encore dans la liste SITES, contrôlés quand même) : " + NOUVEAUX.join(", "));
let defauts = 0;
for (const s of [...SITES, ...NOUVEAUX]) {
  const hote = (s ? s + "." : "") + "clicvia.com", base = "https://" + hote;
  const n0 = stats.limites.length;   // 429 qui restent après 3 essais pendant CE site
  const [p, rb, sm, cle, http] = await Promise.all([lire(base + "/"), lire(base + "/robots.txt"), lire(base + "/sitemap.xml"), lire(`${base}/${CLE}.txt`), lire("http://" + hote + "/")]);
  const ia = await lire(base + "/llms.txt");       // présentation du site pour les assistants IA (python "outils visibilite/llms.py")
  const js = (await Promise.all([...p.t.matchAll(/<script[^>]+src="([^"]*(?:page|protection|portail)\.js[^"]*)"/g)].map(m => lire(new URL(m[1], base + "/").href)))).map(x => x.t).join("");
  const locs = [...sm.t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1]);
  const pb = [];
  if (p.s !== 200) pb.push("accueil " + p.s);
  if (http.s !== 301 || !(http.h.get("location") || "").startsWith(base)) pb.push("http ne renvoie pas vers https");
  if (!p.t.includes(`<link rel="canonical" href="${base}/">`)) pb.push("adresse officielle (canonical) absente");
  if (/<meta\s+name="robots"[^>]*noindex/i.test(p.t)) pb.push("page interdite à Google (noindex)");
  if (!/<title>[^<]{20,}<\/title>/.test(p.t) || !/<meta name="description" content="[^"]{50,}/.test(p.t)) pb.push("titre ou description trop court");
  if ((p.t.match(/<h1[\s>]/g) || []).length !== 1) pb.push("il faut un seul titre h1");
  if (rb.s !== 200 || !rb.t.includes(`Sitemap: ${base}/sitemap.xml`)) pb.push("robots.txt sans ligne Sitemap");
  // référencement sur les IA (13/10/2026) : les assistants qui citent leur source sont autorisés, les robots d'entraînement interdits
  const groupes = rb.t.replace(/\r/g, "").split(/\n\s*\n/), regle = bot => { const g = groupes.find(x => new RegExp("^User-agent: " + bot + "$", "mi").test(x)); return g ? (/^Disallow: \/$/m.test(g) ? "interdit" : "autorisé") : "absent"; };
  if (["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-User"].some(b => regle(b) !== "autorisé")) pb.push("robots.txt : assistants IA qui citent leur source non autorisés");
  if (["GPTBot", "ClaudeBot", "CCBot"].some(b => regle(b) !== "interdit")) pb.push("robots.txt : robots d'entraînement des IA non interdits");
  if (ia.s !== 200 || !/^# \S/.test(ia.t) || !ia.t.includes(base + "/")) pb.push("llms.txt absent (présentation du site pour les assistants IA)");
  if (sm.s !== 200 || !locs.length || locs.some(l => !l.startsWith(base + "/"))) pb.push("plan du site absent ou avec des adresses étrangères");
  if (/https:\/\/ah6259\.github\.io\/[a-z]/i.test(p.t + js)) pb.push("lien vers l'ancienne adresse github.io");
  // monagent : AUCUN lien visible vers Clicvia, décision d'Ahmed du 02/11/2026 (le portail, lui, mène bien au site)
  if (s && !SANS_LIEN_PORTAIL.includes(s) && !/href="(?:https:\/\/clicvia\.com\/(?:ar\/|en\/)?"|https:\/\/clicvia\.com\/\$\{html\.lang|\$\{T\("https:\/\/clicvia\.com\/",)/.test(p.t + js)) pb.push("pas de lien vers le portail");  // § 73.7 (16/12/2026) : T("…clicvia.com/", "…/ar/") du pied de page = lien vers le portail
  if (!/application\/ld\+json/.test(p.t)) pb.push("pas de données structurées (JSON-LD)");
  // § 89 : polices Google interdites ; aucune image / feuille de style / script / police LOCAL de l'accueil en 404 (icône Visa du portail, 15/12/2026)
  if (/fonts\.(googleapis|gstatic)\.com/.test(p.t)) { if (POLICES_A_CONVERTIR.includes(s)) aConvertir.push(hote); else pb.push("Google Fonts chargé (§ 89 : polices à héberger sur le site)"); }
  const locaux = [...new Set([...p.t.matchAll(/(?:src|href|poster)="([^"#]+\.(?:svg|png|jpe?g|webp|avif|gif|ico|css|js|woff2?)(?:\?[^"]*)?)"/gi)].map(m => m[1])
    .map(u => { try { return new URL(u, base + "/"); } catch (e) { return null; } }).filter(u => u && u.host === hote).map(u => u.href))].slice(0, 80);
  const absents = [];
  for (const u of locaux) { const r = await lire(u, { method: "HEAD" }); if (r.s === 404) absents.push(u.replace(base, "")); }
  if (absents.length) pb.push(`fichier(s) de l'accueil introuvable(s) (404) : ${absents.slice(0, 4).join(" ")}`);
  // Statistiques (06/11/2026, Ahmed : monagent absent de GoatCounter) : compteur commun présent ET permis par la sécurité de la page
  if (!p.t.includes('data-goatcounter="https://prix-eaux-tunisie.goatcounter.com/count"') || !p.t.includes('src="https://gc.zgo.at/count.js"')) pb.push("compteur GoatCounter absent (visites non comptées)");
  else { const csp = (p.t.match(/Content-Security-Policy" content="([^"]*)"/) || [])[1];
    if (csp && (!/script-src[^;]*https:\/\/gc\.zgo\.at/.test(csp) || !/connect-src[^;]*prix-eaux-tunisie\.goatcounter\.com/.test(csp))) pb.push("compteur GoatCounter bloqué par la sécurité de la page (CSP)"); }
  if (cle.t.trim() !== CLE) pb.push("clé IndexNow absente");
  for (const l of LANGUES[s] || []) {          // page d'accueil de chaque langue : écrite dans la langue, à sa propre adresse
    const v = await lire(`${base}/${l}/`);
    if (v.s !== 200 || !new RegExp(`<html lang="${l}"`).test(v.t) || !v.t.includes(`<link rel="canonical" href="${base}/${l}/">`)
      || !p.t.includes(`hreflang="${l}" href="${base}/${l}/"`) || !locs.includes(`${base}/${l}/`)) pb.push(`adresse de langue ${l}/ absente ou mal déclarée`);
  }
  if (!(LANGUES[s] || []).length && /hreflang="[a-z-]+" href="[^"]*[?]lang=/.test(p.t)) pb.push("hreflang avec « ?lang= » (une langue doit avoir sa propre adresse)");
  // Robots Telegram (14/10/2026, incident Conférences : robot jamais créé, page d'abonnement « en attente » sans que rien ne sonne) :
  // chaque robot cité par les pages d'offre (lien t.me/…bot ou data-robot) doit EXISTER chez Telegram, et aucune page ne doit
  // afficher le texte de secours « lien Telegram envoyé à l'activation » (= nom du robot pas réglé).
  const offres = await Promise.all(["alertes/", "abonnement/", "investir/", "investir/pass/", "pass/", "assets/alerte.js"].map(c => lire(`${base}/${c}`)));
  const texteOffres = p.t + js + offres.filter(o => o.s === 200).map(o => o.t).join("");
  const robots = [...new Set([...texteOffres.matchAll(/(?:t\.me\/|data-robot=")([A-Za-z][A-Za-z0-9_]{3,30}[Bb]ot)\b/g)].map(m => m[1]))];
  for (const r of robots) {
    // 15/12/2026 : Concours et Conférences dits « introuvables » le 14/12 alors que les deux robots existent (t.me lent ou PC chargé) :
    // 3 essais espacés avant de conclure ; une page t.me jamais reçue = « injoignable », pas « introuvable ».
    let tg = { s: 0, t: "" };
    for (let i = 0; i < 3 && !tg.t.includes('class="tgme_page_title"'); i++) {
      if (i) await new Promise(ok => setTimeout(ok, 4000 * i));
      tg = await lire(`https://t.me/${r}`, { headers: { "User-Agent": "Mozilla/5.0 (clicvia controle)" } });
    }
    if (tg.s !== 200) pb.push(`robot Telegram @${r} : t.me injoignable (${tg.s}) après 3 essais — à revoir au prochain contrôle`);
    else if (!tg.t.includes('class="tgme_page_title"')) pb.push(`robot Telegram @${r} introuvable chez Telegram (à créer avec @BotFather)`);
  }
  if (/vous est envoyé à l'activation|is sent to you at activation/.test(texteOffres)) pb.push("page d'abonnement sans robot Telegram réglé (texte « envoyé à l'activation »)");
  // « Votre avis » / contact (règle d'Ahmed du 15/10/2026) : l'e-mail du formulaire de l'accueil est obligatoire
  for (const f of p.t.match(/<form[^>]*(?:id="(?:avis-form|contact-form)"|data-envoi="avis")[\s\S]*?<\/form>/g) || []) {
    const mail = f.match(/<input[^>]*name="email"[^>]*>/);
    if (mail && !/\srequired[\s>=]/.test(mail[0])) pb.push("formulaire « Votre avis » : e-mail facultatif (il doit être obligatoire)");
  }
  // 10/12/2026 : un 429 qui reste = notre limite de vitesse (§ 81), pas un défaut du site : on ne compte pas ses conséquences
  // (« canonical absent », « noindex »… lus sur la page de blocage) et on le dit tel quel.
  const lim = limitesDepuis(n0);
  if (lim.length) pb.splice(0, pb.length, `${LIMITE} sur ${lim.length} adresse(s) : ${lim.slice(0, 3).map(u => u.replace(/^https?:\/\/[^/]+/, "")).join(" ")}`);
  defauts += pb.length;
  console.log((pb.length ? "DÉFAUT " : "ok     ") + hote.padEnd(26) + String(locs.length).padStart(5) + " pages" + (pb.length ? "  → " + pb.join(" ; ") : ""));
}
if (aConvertir.length) console.log(`\nÀ faire (§ 89, pas compté comme défaut) : Google Fonts encore chargé par ${aConvertir.length} site(s) : ${aConvertir.join(", ")}`);
console.log(defauts ? `\n${defauts} défaut(s) à corriger.` : "\nTout est bon.");
process.exit(defauts ? 1 : 0);
