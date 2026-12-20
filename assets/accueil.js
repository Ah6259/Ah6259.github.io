/* Accueil de clicvia.com (refonte du 18/11/2026) : recherche instantanée dans les cartes des sites et menu des catégories.
   - La recherche lit le nom, la description et les mots de chaque carte (data-mots, liste MOTS de tools/construire.py), en
     ignorant accents et majuscules ; une catégorie sans carte qui correspond est cachée ; message si rien ne correspond.
   - Sans JavaScript, la recherche reste cachée (attribut hidden) et la page montre toutes les cartes.
   - Le menu des catégories marque la catégorie affichée à l'écran (aria-current). Aucun cookie, rien n'est enregistré. */
/* 23/11/2026 (CE.5 du cercle économique) : partie « Vos projets » (parcours de vie, <details class="parcours">).
   - Chaque clic sur un lien d'un parcours est compté, anonymement, dans GoatCounter : événement « lien-site/portail-<site> »
     (attribut data-lien) ; la navigation n'attend pas le comptage.
   - Impression : tous les parcours s'ouvrent, puis reviennent comme avant (règle commune § 66). */
(function () {
  "use strict";
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".parcours a[data-lien]");
    if (!a) return;
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "lien-site/" + a.getAttribute("data-lien"), title: "Lien vers " + a.getAttribute("data-lien"), event: true }); } catch (x) {}
  });
  var fermes = [];
  window.addEventListener("beforeprint", function () {
    fermes = [].filter.call(document.querySelectorAll("details.parcours"), function (d) { return !d.open; });
    fermes.forEach(function (d) { d.open = true; });
  });
  window.addEventListener("afterprint", function () { fermes.forEach(function (d) { d.open = false; }); fermes = []; });
})();
(function () {
  "use strict";
  var form = document.querySelector(".cherche");
  if (!form) return;
  var champ = form.querySelector("input"), effacer = form.querySelector(".effacer");
  var etat = document.querySelector(".cherche-etat"), vide = document.querySelector(".cherche-vide");
  var cartes = [].slice.call(document.querySelectorAll("a.site")), cats = [].slice.call(document.querySelectorAll("section.cat:not(.projets)"));
  var projets = document.querySelector("section.projets");   // parcours de vie : cachés pendant une recherche
  function norme(t) {
    return (t || "").toLowerCase().normalize("NFD").replace(/[̀-ًͯ-ٰٟ]/g, "")   // accents et voyelles arabes
      .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[’'`-]/g, " ");
  }
  var textes = cartes.map(function (a) { return norme(a.textContent + " " + (a.getAttribute("data-mots") || "")); });
  form.hidden = false;

  function filtrer() {
    var mots = norme(champ.value).split(/\s+/).filter(Boolean), n = 0;
    cartes.forEach(function (a, i) {
      var ok = mots.every(function (m) { return textes[i].indexOf(m) >= 0; });
      a.hidden = !ok; if (ok) n++;
    });
    cats.forEach(function (c) { c.hidden = !c.querySelector("a.site:not([hidden])"); });
    var actif = mots.length > 0;
    effacer.hidden = !actif;
    if (projets) projets.hidden = actif;
    document.body.classList.toggle("en-recherche", actif);
    vide.hidden = !actif || n > 0;
    etat.textContent = !actif ? "" : n === 0 ? vide.textContent : n === 1 ? form.getAttribute("data-un") : form.getAttribute("data-n").replace("{n}", n);
  }
  champ.addEventListener("input", filtrer);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var premiere = cartes.filter(function (a) { return !a.hidden; })[0];
    if (premiere && champ.value.trim()) premiere.focus();
  });
  effacer.addEventListener("click", function () { champ.value = ""; filtrer(); champ.focus(); });
  champ.addEventListener("keydown", function (e) { if (e.key === "Escape") { champ.value = ""; filtrer(); } });

  // menu des catégories : la catégorie visible est marquée ; un clic vide la recherche pour montrer la catégorie entière
  var liens = [].slice.call(document.querySelectorAll(".cats a"));
  liens.forEach(function (a) {
    a.addEventListener("click", function () { if (champ.value) { champ.value = ""; filtrer(); } });
  });
  if (!("IntersectionObserver" in window)) return;
  var vues = {};
  var obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) { vues[e.target.id] = e.isIntersecting; });
    var courant = null;
    for (var i = 0; i < cats.length; i++) if (vues[cats[i].id] && !cats[i].hidden) { courant = cats[i].id; break; }
    liens.forEach(function (a) {
      if (a.getAttribute("href") === "#" + courant) {
        if (!a.hasAttribute("aria-current")) {
          a.setAttribute("aria-current", "true");
          var boite = a.parentNode;
          if (boite.scrollWidth > boite.clientWidth) {
            var g = a.offsetLeft - (boite.clientWidth - a.offsetWidth) / 2;
            boite.scrollTo ? boite.scrollTo({ left: g, behavior: "smooth" }) : (boite.scrollLeft = g);
          }
        }
      } else a.removeAttribute("aria-current");
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  cats.forEach(function (c) { obs.observe(c); });
})();
// DESIGN.1 (05/12/2026, règle § 77) : menu des catégories qui défile -> classe « deborde-fin » tant qu'il reste à voir au bout
(function () {
  function maj() {
    document.querySelectorAll(".cats-in").forEach(function (el) {
      var reste = el.scrollWidth - el.clientWidth - Math.abs(el.scrollLeft);
      el.classList.toggle("deborde-fin", reste > 4);
    });
  }
  window.majDebordement = maj;   // crochet des tests
  document.addEventListener("scroll", maj, true);
  window.addEventListener("resize", maj);
  window.addEventListener("load", maj);
  maj(); setTimeout(maj, 800);
})();
// § 89 (15/12/2026, Speed Index) : le motif 3D du bandeau reste immobile au chargement ; il bouge au 1er geste du visiteur ou après 6 s
(function () {
  var r = document.documentElement, fait = false;
  function go() { if (fait) return; fait = true; r.classList.add("anime"); ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (t) { removeEventListener(t, go, true); }); }
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (t) { addEventListener(t, go, { capture: true, passive: true }); });
  addEventListener("load", function () { setTimeout(go, 6000); });
})();
/* § 90 (15/12/2026) : convention commune des clics GoatCounter (anonymes, sans cookie ; la navigation n'attend pas le comptage) :
   lien-site/portail-carte-<site>  carte d'un service (les parcours « Vos projets » gardent lien-site/portail-<site>)
   langue/portail-<langue>         sélecteur de langue          sortie/portail-<domaine>   lien vers un site qui n'est pas Clicvia
   bouton/portail-categorie-<id>   menu des catégories          (partage/… : bouton « Partager », dans portail.js) */
(function () {
  "use strict";
  function compter(chemin, titre) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: chemin, title: titre, event: true }); } catch (x) {}
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a || a.closest(".parcours")) return;
    var u; try { u = new URL(a.getAttribute("href"), location.href); } catch (x) { return; }
    var nom = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9.-]/g, "").slice(0, 60); };
    if (a.classList.contains("site") && /\.clicvia\.com$/.test(u.hostname)) compter("lien-site/portail-carte-" + nom(u.hostname.split(".")[0]), "Carte " + u.hostname);
    else if (a.hasAttribute("hreflang") && u.hostname === location.hostname) compter("langue/portail-" + nom(a.getAttribute("hreflang")), "Langue " + a.getAttribute("hreflang"));
    else if (a.closest(".cats") && u.hash) compter("bouton/portail-categorie-" + nom(u.hash.slice(1)), "Catégorie " + u.hash.slice(1));
    else if (/^https?:$/.test(u.protocol) && !/(^|\.)clicvia\.com$/.test(u.hostname) && u.hostname !== location.hostname) compter("sortie/portail-" + nom(u.hostname.replace(/^www\./, "")), "Lien sortant " + u.hostname);
  }, true);
})();

/* § 86.5 (20/12/2026, règle générale d'Ahmed) : « Votre avis » -> service d'e-mails Clicvia (site « portail » -> contact@clicvia.com) ; Formspree en secours */
(function () {
  var f = document.getElementById("form-avis");
  if (!f) return;
  var etat = f.querySelector(".avis-etat"), btn = f.querySelector("button");
  function dire(t) { etat.textContent = t; etat.hidden = false; }
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var mail = String(f.email.value || "").trim(), texte = String(f.message.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || !texte) { dire(f.getAttribute("data-err")); return; }
    if (f._gotcha.value) { f.reset(); dire(f.getAttribute("data-ok")); return; }
    btn.disabled = true;
    var corps = { site: "portail", email: mail, message: texte, page: location.href.split("#")[0], _gotcha: "" };
    fetch("https://api-email.clicvia.com/message", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      .catch(function () { return null; })
      .then(function (r) {
        if (r && r.ok) return r;
        return fetch("https://formspree.io/f/mwlpakqj", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ site: "Portail Clicvia", email: mail, message: texte, page: corps.page }) });
      })
      .then(function (r) { if (!r || !r.ok) throw new Error("envoi"); f.reset(); dire(f.getAttribute("data-ok")); })
      .catch(function () { dire(f.getAttribute("data-panne")); })
      .then(function () { btn.disabled = false; });
  });
})();
