"""Tests sans réseau de « une vidéo = une idée » (§ 59.9) : python3 tools/test_reels_idees.py"""
import json, pathlib, sys
ICI = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI / "publication-reseaux")]
import reels_idees as I, porte
ko = 0
def ok(nom, x):
    global ko
    print(("ok " if x else "ÉCHEC ") + nom); ko += not x
R = json.loads((ICI / "publication-reseaux" / "regles-publication.json").read_text(encoding="utf-8"))
ok("chaque idée a sa page, est déclarée pour l'Immobilier, et n'est permise à aucun autre site", all((I.DOSSIER / f"{i}.html").exists() and "idee-" + i in R["mises"]["immobilier"]
   and not any("idee-" + i in l for s, l in R["mises"].items() if s != "immobilier") for i in I.IDEES))
e = lambda i, d: {"site": "immobilier", "format": "idee-" + i, "date": d}
ok("1re semaine : alerte, filtre, nombre, dans cet ordre (Ahmed)", I.ordre([], "2026-12-25", 1, None)[0] == "alerte" and I.ordre([e("alerte", "2026-12-25")], "2026-12-26", 1, None)[0] == "filtre"
   and I.ordre([e("alerte", "2026-12-25"), e("filtre", "2026-12-26")], "2026-12-27", 1, None)[0] == "nombre")
tout = [e(i, f"2026-12-{25 + k}") for k, i in enumerate(I.IDEES)]
ok("ensuite : jamais une idée avant la fin de son repos", I.ordre(tout, "2027-01-02", 1, lambda f, x: f[0]) == ["loyer"] or "alerte" not in I.ordre(tout, "2027-01-02", 1, lambda f, x: f[0]))
ok("aucune idée reposée = liste vide (les formats habituels prennent la place)", I.ordre([{**x, "date": "2026-12-31"} for x in tout], "2027-01-01", 1, None) == [])
lieux = {"g": {g: [g.title(), "س"] for g in I.VILLES}}
ch = lambda g, l: {"s2": 1010, "n_s2": 50, "m2": 2500 + 10 * len(g), "n_m2": 90}
V = {i: I.valeurs(i, lieux, ch, lambda u: "53457 annonces", [], "2026-12-25") for i in I.IDEES}
ok("loyer : la bonne réponse est à sa place, 3 réponses différentes", V["loyer"]["reponses"][V["loyer"]["rang"]] == V["loyer"]["bon"] and len(set(V["loyer"]["reponses"])) == 3)
ok("loyer : la ville change d'une fois à l'autre, jamais celle de Mon agent le même jour", I.valeurs("loyer", lieux, ch, None, [{**e("loyer", "2026-12-20"), "lieu": "sousse"}], "2026-12-25", ["tunis"])["g"] == "ariana")
def refuse(f):
    try: f(); return False
    except ValueError: return True
ok("nombre : refusé si le site n'a pas 50 000 annonces ou ne répond pas", refuse(lambda: I.valeurs("nombre", lieux, ch, lambda u: "3 000 annonces", [], "2026-12-25")))
ok("budget : refusé si une ville n'a pas assez de prix", refuse(lambda: I.valeurs("budget", lieux, lambda g, l: {"m2": None, "n_m2": 0}, None, [], "2026-12-25")))
for i in I.IDEES:
    ig, fb = I.legendes(i, V[i], ["Auteur"], {"credit": "Musique : x"})
    pub = {"robot": "reels", "site": "immobilier", "genre": "reel-idee", "lieu": V[i].get("g"), "titre": I.IDEES[i]["titre"].format(**V[i]), "images": [{"infos": 1}], "mise": "idee-" + i, "date": "2026-12-25",
           "etape": "fabrication", "fond": {"type": "photo", "photo": "u", "credit": {"auteur": "Auteur", "licence": "Unsplash", "page": "https://unsplash.com/x"}}, "photo": "u", "textes": [ig, fb]}
    r = porte.verifier(pub, ICI / "publication-reseaux")
    p = I.page(i, V[i], ["Auteur"])
    ok(f"{i} : page complète, légende FR + AR avec crédit et lien, acceptée par la porte" + ("" if r["ok"] else " — " + porte.message(r)), r["ok"] and "{{" not in p and "{" not in ig and "IA" not in ig.split() and "immobilier.clicvia.com" in fb)
sys.exit(1 if ko else 0)
