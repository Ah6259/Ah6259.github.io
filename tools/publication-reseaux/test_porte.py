"""Test de porte.py (robots en Python) : les MÊMES vecteurs que test_porte.mjs donnent la MÊME réponse par la porte appelée depuis Python.
python3 test_porte.py   (dans le module de projets-ahmed ou dans la copie d'un site)"""
import json
import pathlib
import sys
import tempfile

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import porte  # noqa: E402

ok = ko = 0


def check(nom, cond):
    global ok, ko
    if cond:
        ok += 1
    else:
        ko += 1
        print("ÉCHEC " + nom)


V = json.loads((ICI / "vecteurs-porte.json").read_text(encoding="utf-8"))
with tempfile.TemporaryDirectory() as tmp:
    d = pathlib.Path(tmp)
    for x in V:
        (d / "memoire-essai.json").write_text(json.dumps({"robot": "essai", "posts": x["memoire"]}), encoding="utf-8")
        r = porte.verifier(x["pub"], d)
        codes = sorted({e["code"] for e in r["refus"]})
        souple = x["attendu"].get("souple")
        check(f"vecteur « {x['nom']} » depuis Python (obtenu : {'accepté' if r['ok'] else 'refusé ' + ','.join(codes)})",
              r["ok"] == x["attendu"]["ok"] and codes == x["attendu"]["codes"] and (souple is None or all(e["souple"] for e in r["refus"]) == souple))
    (d / "memoire-essai.json").unlink()
    porte.noter(d, "reels", {"date": "2026-11-29", "creneau": "soir", "site": "immobilier", "lieu": "sousse", "reseaux": {"instagram": {"lien": "i"}}})
    check("mémoire depuis Python : notée, relue, déjà publié pour ce créneau", porte.deja(d, "reels", "2026-11-29", "soir") and not porte.deja(d, "reels", "2026-11-29", "matin")
          and porte.lire(d)[0]["lieu"] == "sousse")
    check("choix depuis Python : une des options, jamais une exclue", porte.choisir(d, "immobilier", "format", ["carte", "duel", "fiches"], 3, ["carte"]) in ("duel", "fiches"))
    check("famille depuis Python : Mon agent est de la famille de l'Immobilier, Clicvia non",
          [e["site"] for e in porte.freres("immobilier", [{"site": "monagent"}, {"site": "clicvia"}, {"site": "immobilier"}])] == ["monagent"])
    check("attente depuis Python = celle de Node (10h00 UTC -> 140 min pour Mon agent)", porte.attente("monagent-post", "jour", "2026-11-30T10:00:00Z")["minutes"] == 140)
print(f"{ko} ÉCHEC(S), {ok} réussite(s)" if ko else f"{ok}/{ok} vérifications de la porte (Python) réussies.")
sys.exit(1 if ko else 0)
