"""Test des vues par publication (§ 59.7 point 3) : python3 tools/test_stats_reseaux.py — Graph simulé, aucun réseau, aucun jeton."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import stats_reseaux as S  # noqa: E402

ok = ko = 0


def check(nom, c):
    global ok, ko
    ok, ko = (ok + 1, ko) if c else (ok, ko + 1)
    if not c:
        print("ÉCHEC " + nom)


MEM = [
    {"robot": "reels", "site": "immobilier", "date": "2026-11-27", "creneau": "matin", "format": "carte", "mise": "carte", "lieu": "tunis", "musique": "inc-tabuk",
     "reseaux": {"instagram": {"lien": "https://www.instagram.com/reel/AAA/"}, "facebook": {"lien": "https://www.facebook.com/reel/111", "id": "111"}}},
    {"robot": "monagent-post", "site": "monagent", "date": "2026-11-28", "creneau": "jour", "format": "bulle-photo", "lieu": "sousse",
     "reseaux": {"facebook": {"lien": "https://www.facebook.com/reel/222", "id": "222"}}},
    {"robot": "facebook", "site": "clicvia", "date": "2026-11-28", "creneau": "matin", "format": "lien", "reseaux": {"facebook": {"id": "9_333"}}},
    {"robot": "reels", "site": "immobilier", "date": "2026-08-01", "format": "duel", "reseaux": {"facebook": {"id": "444"}}},   # trop vieux
]
appels = []


def faux(chemin, site, **p):
    appels.append((chemin, site, p))
    if chemin == "IGI/media":
        return {"data": [{"id": "m1", "permalink": "https://www.instagram.com/reel/AAA/"}]}
    if chemin == "m1/insights":
        return {"data": [{"name": "views", "total_value": {"value": 120}}]}
    if chemin.endswith("/video_insights"):
        return {"data": [{"name": "blue_reels_play_count", "values": [{"value": 40 if "111" in chemin else 7}]}]}
    if chemin == "9_333/insights":           # Meta a renommé la statistique : la 1re est refusée, la suivante est lue
        return {"erreur": "400"} if p.get("metric") == "post_impressions_unique" else {"data": [{"name": p["metric"], "values": [{"value": 15}]}]}
    return {"erreur": "404"}


P = S.vues_publications(MEM, faux, {"immobilier": "IGI", "monagent": None}, aujourdhui="2026-11-30")
v = {(p["robot"], p["reseau"]): p["vues"] for p in P}
check("vues : Reel Instagram (lien -> id du compte -> views), Reel Facebook (lectures), publication de lien (nom de statistique de secours) ; vieille publication ignorée",
      v == {("reels", "instagram"): 120, ("reels", "facebook"): 40, ("monagent-post", "facebook"): 7, ("facebook", "facebook"): 15})
check("vues : chaque ligne garde site, format, mise en page, lieu et créneau (jointure avec la mémoire commune)",
      all(set(p) >= {"robot", "site", "date", "creneau", "format", "mise", "lieu", "reseau", "vues"} for p in P) and P[0]["format"] == "carte")
check("vues : le jeton de Mon agent sert à Mon agent (site transmis à l'API)", any(a[1] == "monagent" and a[0] == "222/video_insights" for a in appels))
R = S.resume_semaine(P + [{"site": "immobilier", "reseau": "instagram", "format": "duel", "vues": 30, "date": "2026-11-29"}], aujourdhui="2026-11-30")
im = R["sites"]["immobilier"]["instagram"]
check("résumé de la semaine : totaux et médianes par site, réseau et format (nombres seulement, jamais de texte ni de jeton)",
      im["publications"] == 2 and im["vues"] == 150 and im["mediane"] == 75 and im["par_format"]["carte"]["mediane"] == 120 and R["semaine"] == ["2026-11-23", "2026-11-29"]
      and "access_token" not in str(R))
check("vues : la MUSIQUE de chaque publication est gardée (PUB.3 : la plus vue est gardée)", any(p.get("musique") == "inc-tabuk" for p in P))
R2 = S.resume_semaine([{"site": "immobilier", "reseau": "instagram", "format": "carte", "musique": "inc-tabuk", "vues": 50, "date": "2026-11-29"},
                       {"site": "immobilier", "reseau": "instagram", "format": "carte", "musique": "inc-tabuk", "vues": 70, "date": "2026-11-28"}], aujourdhui="2026-11-30")
check("résumé de la semaine : médiane par musique", R2["sites"]["immobilier"]["instagram"]["par_musique"]["inc-tabuk"] == {"publications": 2, "mediane": 60})
X = [{"site": "immobilier", "reseau": "instagram", "format": f, "lieu": "tunis", "vues": v, "date": d} for f, v, d in
     [("photo", 12, "2026-12-10"), ("duel", 10, "2026-12-12"), ("fiches", 15, "2026-12-14"), ("carte", 1209, "2026-12-16"), ("classement", 40, "2026-12-16"),
      ("carte", 900, "2026-10-01")]]
A = S.a_analyser(X, "2026-12-17")
check("§ 59.8 : publication à analyser = au moins 3 fois la médiane du site sur 30 jours et 50 vues, des 7 derniers jours seulement",
      len(A) == 1 and A[0]["format"] == "carte" and A[0]["vues"] == 1209 and A[0]["mediane"] == 15)
check("§ 59.8 : une publication notée dans analyses.json n'est plus redemandée",
      S.a_analyser(X, "2026-12-17", {S.cle_analyse(A[0])}) == [] and S.cle_analyse(A[0]) == "immobilier|instagram|2026-12-16||carte|tunis")
N = [{"site": "immobilier", "reseau": "instagram", "vues": v, "date": d} for v, d in
     [(10, "2026-12-05"), (12, "2026-12-08"), (9, "2026-12-10"), (11, "2026-12-12"), (1246, "2026-12-16"), (80, "2026-12-17"), (70, "2026-12-18"),
      (113, "2026-12-20"), (152, "2026-12-20"), (79, "2026-12-21")]]
check("§ 59.8 (22/12) : après un saut du compte, les publications sont comparées au niveau du moment (± 7 jours), pas aux 30 jours",
      [x["vues"] for x in S.a_analyser(N, "2026-12-22")] == [1246])
check("§ 59.8 (22/12) : le changement de niveau du compte est signalé une fois",
      S.niveaux(N, "2026-12-22") == [{"site": "immobilier", "reseau": "instagram", "avant": 10, "maintenant": 96, "fois": 9.2}])
D = S.deja_analysees(S.ANALYSES)
check("§ 59.8 : analyses.json se lit (les 3 Reels Immobilier du 16-17/12 sont analysés)",
      "immobilier|instagram|2026-12-16|matin|carte|tunis" in D and "immobilier|instagram|2026-12-17|soir|classement|ben-arous" in D)
print(f"{ko} ÉCHEC(S), {ok} réussite(s)" if ko else f"{ok}/{ok} vérifications des vues réussies.")
sys.exit(1 if ko else 0)
