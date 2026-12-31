/* Pages partenaires (§ 99.31) : vérifie les champs, envoie l'inscription au service d'e-mails de Clicvia ; WhatsApp seulement si le service ne répond pas. */
(function () {
  var f = document.getElementById("f"), etat = document.getElementById("etat"), gps = document.getElementById("gps"), pos = null;
  if (gps) gps.addEventListener("click", function () {
    if (!navigator.geolocation) { gps.textContent = "Position indisponible : l'adresse suffit"; return; }
    gps.textContent = "Recherche…"; gps.disabled = true;
    navigator.geolocation.getCurrentPosition(function (p) { pos = p.coords; gps.textContent = "✓ Position ajoutée"; },
      function () { gps.disabled = false; gps.textContent = "Position refusée : l'adresse suffit"; }, { enableHighAccuracy: true, timeout: 20000 });
  });
  f.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var manque = [], lignes = [f.dataset.objet], champs = {}, bouton = f.querySelector("button[type=submit]"), accord = document.getElementById("accord");
    Array.prototype.forEach.call(f.querySelectorAll("[data-label]"), function (c) {
      var v = (c.value || "").trim(), bloc = c.closest(".champ");
      var ok = c.type === "tel" ? v.replace(/\D/g, "").replace(/^(00)?216(?=\d{8}$)/, "").length === 8 : !c.required || v.length >= 2;
      bloc.classList.toggle("a-remplir", !ok);
      if (!ok) manque.push(c.dataset.label); else if (v) { lignes.push(c.dataset.label + " : " + v); champs[c.name] = v; }
    });
    if (!accord.checked) manque.push("votre accord");
    if (manque.length) {
      etat.textContent = "Il manque : " + manque.join(", ") + ".";
      var p = f.querySelector(".a-remplir input, .a-remplir select, .a-remplir textarea") || accord; p.focus();
      return;
    }
    var corps = { page: f.dataset.page, champs: champs, accord: true, site_web: f.elements.site_web.value };
    if (pos) { corps.la = pos.latitude; corps.lo = pos.longitude; }
    bouton.disabled = true; etat.textContent = "Envoi…";
    fetch("https://api-email.clicvia.com/pro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw new Error(j.erreur || "reseau"); return j; }); })
      .then(function (j) {
        etat.textContent = j.deja ? "Votre demande est déjà reçue. Nous vous appelons bientôt." : j.enligne ? "Merci ! Vous êtes en ligne : les clients proches vous voient dans une minute." : "Merci ! Votre demande est reçue. Nous vous appelons.";
        if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "bouton/partenaire-" + f.dataset.page, event: true });
      }, function (x) {
        bouton.disabled = false;
        if (x.message === "telephone") { etat.textContent = "Le numéro de téléphone n'est pas correct."; return; }
        etat.textContent = "L'envoi n'a pas marché. ";
        var a = document.createElement("a"); a.textContent = "Envoyer par WhatsApp"; a.rel = "noopener";
        a.href = "https://wa.me/" + f.dataset.wa + "?text=" + encodeURIComponent(lignes.join("\n")); etat.appendChild(a);
      });
  });
})();
