/* Pages partenaires (§ 99) : vérifie les champs, puis ouvre WhatsApp avec le message prêt. Rien n'est enregistré ici. */
(function () {
  var f = document.getElementById("f"), etat = document.getElementById("etat");
  f.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var manque = [], lignes = [f.dataset.objet];
    Array.prototype.forEach.call(f.querySelectorAll("[data-label]"), function (c) {
      var v = (c.value || "").trim(), bloc = c.closest(".champ");
      var ok = !c.required || (c.type === "tel" ? v.replace(/\D/g, "").length === 8 : v.length >= 2);
      bloc.classList.toggle("a-remplir", !ok);
      if (!ok) manque.push(c.dataset.label); else if (v) lignes.push(c.dataset.label + " : " + v);
    });
    if (manque.length) {
      etat.textContent = "Il manque : " + manque.join(", ") + ".";
      var p = f.querySelector(".a-remplir input, .a-remplir select, .a-remplir textarea"); if (p) p.focus();
      return;
    }
    etat.textContent = "Merci ! WhatsApp s'ouvre avec votre message : appuyez sur Envoyer.";
    if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "bouton/partenaire-" + f.dataset.page, event: true });
    setTimeout(function () { location.href = "https://wa.me/" + f.dataset.wa + "?text=" + encodeURIComponent(lignes.join("\n")); }, 700);
  });
})();
