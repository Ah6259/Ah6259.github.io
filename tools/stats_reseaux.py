"""STATISTIQUES DES RÉSEAUX — LECTURE SEULE (27/11/2026, enquête IMM.V d'Ahmed : « pourquoi les sites immobilier ont peu de vues malgré
une publication chaque jour ? »). Ne publie RIEN. Lit, pour la page Facebook Clicvia + @immobilier.clicvia et pour la page / le compte de
Mon agent : vues et interactions des publications des 30 derniers jours (Reels Instagram, Reels et publications Facebook) et les clics sur
le lien de la bio Instagram. N'affiche QUE des totaux et des moyennes (journal d'un dépôt public : ni texte de publication, ni jeton).
Robot : .github/workflows/stats-reseaux.yml (chaque jour depuis le 17/12/2026 — avant : chaque lundi —, et à la main) ; avec --enregistrer : vues par publication
(donnees/reseaux/vues.json + resume-semaine.json, voir plus bas). Secrets : FB_PAGE_ID, FB_PAGE_TOKEN, MONAGENT_FB_PAGE_ID,
MONAGENT_FB_PAGE_TOKEN, MONAGENT_IG_USER_ID, VOITURE_FB_PAGE_ID, VOITURE_FB_PAGE_TOKEN, VOITURE_IG_USER_ID."""
import datetime as dt
import json
import os
import urllib.error
import urllib.parse
import urllib.request
# § 94 (19/12/2026) : adresse avec accents / arabe / espaces encodée avant la lecture (urllib refuse le non-ASCII).
# Bloc commun : outils communs/envoi-robot/porte94.py ; vérifié par controle_robots.py --local.
import urllib.request as _ur94  # noqa: E402
if not getattr(_ur94.Request, "_ascii94", False):
    from urllib.parse import quote as _q94

    def _req94(self, url, *a, _init=_ur94.Request.__init__, **k):
        _init(self, url if not isinstance(url, str) or url.isascii() else _q94(url, safe=":/?&=%#+,;~()!*@$[]'"), *a, **k)
    _ur94.Request.__init__ = _req94
    _ur94.Request._ascii94 = True

GRAPH = "https://graph.facebook.com/v21.0"


def api(chemin, jeton, **p):
    p["access_token"] = jeton
    try:
        with urllib.request.urlopen(f"{GRAPH}/{chemin}?{urllib.parse.urlencode(p)}", timeout=40) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            m = json.load(e).get("error", {}).get("message", "")[:120]
        except Exception:
            m = ""
        return {"erreur": f"{e.code} {m}"}
    except Exception as e:
        return {"erreur": type(e).__name__}


def valeur(ins, nom):
    for x in (ins.get("data") or []):
        if x.get("name") == nom:
            if x.get("total_value"):
                v = x["total_value"].get("value")
            else:
                v = sum(y.get("value") or 0 for y in (x.get("values") or []) if isinstance(y.get("value"), (int, float)))
            return v if isinstance(v, (int, float)) else 0
    return None


def resume(titre, lignes):
    print(f"\n== {titre}")
    for l in lignes:
        print("   " + l)


def instagram(nom, ig, jeton):
    out = []
    medias = api(f"{ig}/media", jeton, fields="id,media_product_type,timestamp,like_count,comments_count", limit=50)
    if "erreur" in medias:
        return resume(f"Instagram {nom}", [f"lecture impossible : {medias['erreur']}"])
    depuis = (dt.datetime.utcnow() - dt.timedelta(days=30)).strftime("%Y-%m-%d")
    ms30 = [m for m in (medias.get("data") or []) if (m.get("timestamp") or "") >= depuis]
    vues, portee, partages, enreg, aimes, comm, err = [], [], 0, 0, 0, 0, ""
    for m in ms30:
        ins = api(f"{m['id']}/insights", jeton, metric="views,reach,shares,saved")
        if "erreur" in ins:
            err = ins["erreur"]
            ins = api(f"{m['id']}/insights", jeton, metric="plays,reach,shares,saved")
        if "erreur" not in ins:
            v = valeur(ins, "views")
            vues.append((v if v is not None else valeur(ins, "plays")) or 0)
            portee.append(valeur(ins, "reach") or 0)
            partages += valeur(ins, "shares") or 0
            enreg += valeur(ins, "saved") or 0
        aimes += m.get("like_count") or 0
        comm += m.get("comments_count") or 0
    out.append(f"publications des 30 derniers jours : {len(ms30)} (statistiques lues : {len(vues)})" + (f" — dernière erreur : {err}" if err and not vues else ""))
    if vues:
        s = sorted(vues)
        out.append(f"vues : total {sum(vues)}, moyenne {sum(vues) // len(vues)}, médiane {s[len(s) // 2]}, max {s[-1]}, min {s[0]}")
        out.append(f"comptes touchés (portée) : moyenne {sum(portee) // len(portee)} par publication")
    out.append(f"j'aime {aimes}, commentaires {comm}, partages {partages}, enregistrements {enreg}")
    compte = api(ig, jeton, fields="followers_count,media_count")
    if "erreur" not in compte:
        out.append(f"abonnés : {compte.get('followers_count')}, publications au total : {compte.get('media_count')}")
    fin = int(dt.datetime.utcnow().timestamp())
    deb = fin - 28 * 86400
    for met in ("website_clicks", "profile_links_taps", "profile_views"):
        r = api(f"{ig}/insights", jeton, metric=met, period="day", metric_type="total_value", since=deb, until=fin)
        out.append(f"{met} (28 jours) : " + (r["erreur"] if "erreur" in r else str(valeur(r, met))))
    resume(f"Instagram {nom}", out)


def facebook(nom, page, jeton):
    out = []
    p = api(page, jeton, fields="followers_count,fan_count,instagram_business_account")
    if "erreur" in p:
        resume(f"Facebook {nom}", [f"lecture impossible : {p['erreur']}"])
        return None
    out.append(f"abonnés de la page : {p.get('followers_count')} (mentions J'aime : {p.get('fan_count')})")
    depuis = int((dt.datetime.utcnow() - dt.timedelta(days=30)).timestamp())
    reels = api(f"{page}/video_reels", jeton, fields="id,created_time", since=depuis, limit=80)
    if "erreur" in reels:
        out.append(f"Reels Facebook : {reels['erreur']}")
    else:
        vs = []
        for r in reels.get("data") or []:
            ins = api(f"{r['id']}/video_insights", jeton, metric="blue_reels_play_count")
            v = None if "erreur" in ins else valeur(ins, "blue_reels_play_count")
            if v is not None:
                vs.append(v)
        n = len(reels.get("data") or [])
        out.append(f"Reels Facebook (30 jours) : {n}" + (f", vues total {sum(vs)}, moyenne {sum(vs) // len(vs)}, max {max(vs)}" if vs else ", vues non lues"))
    posts = api(f"{page}/posts", jeton, fields="id,created_time", since=depuis, limit=100)
    if "erreur" in posts:
        out.append(f"publications Facebook : {posts['erreur']}")
    else:
        imp, clics, err = [], 0, ""
        for x in posts.get("data") or []:
            ins = api(f"{x['id']}/insights", jeton, metric="post_impressions_unique,post_clicks")
            if "erreur" in ins:
                err = ins["erreur"]
            else:
                imp.append(valeur(ins, "post_impressions_unique") or 0)
                clics += valeur(ins, "post_clicks") or 0
        n = len(posts.get("data") or [])
        out.append(f"publications Facebook (30 jours) : {n}" + (f", personnes touchées total {sum(imp)}, moyenne {sum(imp) // len(imp)}, clics {clics}" if imp else f", statistiques non lues {err}"))
    resume(f"Facebook {nom}", out)
    return (p.get("instagram_business_account") or {}).get("id")


# ---------------------------------------------------------------- 29/11/2026 (règle commune § 59.7, point 3 : « apprendre des vues »)
# Chaque semaine (robot stats-reseaux.yml, lundi), avec --enregistrer : les vues de CHAQUE publication de la mémoire commune (donnees/reseaux/)
# sont lues et jointes à ses caractéristiques (site, format, mise en page, lieu, créneau) -> donnees/reseaux/vues.json (lu par les robots :
# porte.poids / porte.choisir, le format le plus vu revient plus souvent, jamais un seul) et resume-semaine.json (totaux de la semaine, lus
# par le tableau de bord privé). Que des nombres : ni texte de publication, ni jeton.
import pathlib  # noqa: E402
import statistics  # noqa: E402
import sys  # noqa: E402

ICI = pathlib.Path(__file__).resolve().parent
MEMOIRE_RESEAUX = ICI.parent / "donnees" / "reseaux"


# Meta change le nom de ses statistiques (29/11/2026 : « post_impressions_unique » refusé, « must be a valid insights metric ») : plusieurs noms
# essayés dans l'ordre, le premier lu gagne ; aucune lue = publication sans chiffre (jamais 0 inventé)
METRIQUES = {"instagram": ["views", "plays", "reach"], "facebook_reel": ["blue_reels_play_count", "fb_reels_total_plays", "post_video_views"],
             "facebook_post": ["post_impressions_unique", "post_media_view", "post_total_media_view_unique"]}


def premiere(lire_api, chemin, site, noms):
    for nom in noms:
        ins = lire_api(chemin, site, metric=nom)
        if "erreur" not in ins:
            v = valeur(ins, nom)
            if isinstance(v, (int, float)):
                return v
    return None


def vues_publications(memoire, lire_api, comptes_ig, jours=60, aujourdhui=None):
    """memoire : entrées de la mémoire commune ; lire_api(chemin, site, **p) -> dict ; comptes_ig : {site: id Instagram}.
    Renvoie [{robot, site, date, creneau, format, mise, lieu, musique, reseau, vues}] (musique : PUB.3, 01/12/2026) (une ligne par publication et par réseau, vues lues seulement)."""
    auj = dt.date.fromisoformat(aujourdhui) if aujourdhui else dt.datetime.utcnow().date()
    depuis = (auj - dt.timedelta(days=jours)).isoformat()
    perm = {}                                    # lien Instagram -> id du média (la mémoire garde le lien public)
    for site, ig in comptes_ig.items():
        if ig:
            r = lire_api(f"{ig}/media", site, fields="id,permalink", limit=100)
            for m in (r.get("data") or []) if "erreur" not in r else []:
                if m.get("permalink"):
                    perm[m["permalink"].rstrip("/")] = (m["id"], site)
    sortie = []
    for e in memoire:
        if (e.get("date") or "") < depuis:
            continue
        base = {k: e.get(k) for k in ("robot", "site", "date", "creneau", "format", "mise", "lieu", "musique")}
        for reseau, x in (e.get("reseaux") or {}).items():
            v = None
            if reseau == "instagram":
                trouve = perm.get((x.get("lien") or "").rstrip("/"))
                if trouve:
                    v = premiere(lire_api, f"{trouve[0]}/insights", trouve[1], METRIQUES["instagram"])
            elif reseau == "facebook" and x.get("id"):
                if "_" in str(x["id"]):            # publication (lien ou photo) : personnes touchées / vues
                    v = premiere(lire_api, f"{x['id']}/insights", e.get("site"), METRIQUES["facebook_post"])
                else:                              # Reel Facebook : lectures
                    v = premiere(lire_api, f"{x['id']}/video_insights", e.get("site"), METRIQUES["facebook_reel"])
            if isinstance(v, (int, float)):
                sortie.append({**base, "reseau": reseau, "vues": int(v)})
    return sortie


def resume_semaine(posts, aujourdhui=None, deja=None):
    """totaux des 7 derniers jours par site et par réseau + médiane par format (nombres seulement)"""
    auj = dt.date.fromisoformat(aujourdhui) if aujourdhui else dt.datetime.utcnow().date()
    debut = (auj - dt.timedelta(days=7)).isoformat()
    P = [p for p in posts if debut <= (p.get("date") or "") < auj.isoformat()]
    sites = {}
    for p in P:
        r = sites.setdefault(p["site"], {}).setdefault(p["reseau"], {"publications": 0, "vues": 0, "_l": [], "_f": {}})
        r["publications"] += 1
        r["vues"] += p["vues"]
        r["_l"].append(p["vues"])
        r["_f"].setdefault(p.get("format") or "?", []).append(p["vues"])
        if p.get("musique"):                     # PUB.3 (01/12/2026) : médiane par musique (la plus vue est gardée par tools/musiques/musiques.mjs)
            r.setdefault("_m", {}).setdefault(p["musique"], []).append(p["vues"])
    for s in sites.values():
        for r in s.values():
            r["mediane"] = int(statistics.median(r.pop("_l")))
            r["par_format"] = {f: {"publications": len(l), "mediane": int(statistics.median(l))} for f, l in sorted(r.pop("_f").items())}
            if "_m" in r:
                r["par_musique"] = {m: {"publications": len(l), "mediane": int(statistics.median(l))} for m, l in sorted(r.pop("_m").items())}
    return {"maj": auj.isoformat(), "semaine": [debut, (auj - dt.timedelta(days=1)).isoformat()], "sites": sites,
            "a_analyser": a_analyser(posts, auj.isoformat(), deja), "niveaux": niveaux(posts, auj.isoformat())}


# 17/12/2026 (règle § 59.8, amélioration continue par les vues) : une publication des 7 derniers jours qui fait au moins 3 FOIS la médiane
# de son site et de son réseau sur 30 jours (et au moins 50 vues) est « à analyser » TOUT DE SUITE (pourquoi a-t-elle marché ?) ;
# lu par « debut de session.py ». Né du Reel « Tunis : le prix du m², quartier par quartier » (16/12 : 1 209 vues, médiane ~12).
# 18/12/2026 : une publication déjà analysée est notée dans donnees/reseaux/analyses.json (clé site|réseau|date|créneau|format|lieu) et
# n'est plus redemandée (la synchro ne repose pas la même question chaque jour).
FOIS, VUES_MIN = 3, 50
ANALYSES = MEMOIRE_RESEAUX / "analyses.json"
cle_analyse = lambda p: "|".join(str(p.get(k) or "") for k in ("site", "reseau", "date", "creneau", "format", "lieu"))
def deja_analysees(f=None):
    try:
        return {a["cle"] for a in json.loads(pathlib.Path(f or ANALYSES).read_text(encoding="utf-8")).get("analysees", [])}
    except Exception:
        return set()
def a_analyser(posts, aujourdhui, deja=None):
    auj = dt.date.fromisoformat(aujourdhui)
    d30, d7 = (auj - dt.timedelta(days=30)).isoformat(), (auj - dt.timedelta(days=7)).isoformat()
    med = {}
    for p in posts:
        if d30 <= (p.get("date") or "") <= aujourdhui and isinstance(p.get("vues"), (int, float)):
            med.setdefault((p["site"], p["reseau"]), []).append(p["vues"])
    out = []
    for p in posts:
        l = med.get((p["site"], p["reseau"]))
        if not l or not (d7 <= (p.get("date") or "") <= aujourdhui) or not isinstance(p.get("vues"), (int, float)):
            continue
        # 22/12/2026 : comparée au NIVEAU DE SON MOMENT (publications du même site et réseau à ± 7 jours), comme porte.poids : après le
        # Reel viral de Tunis (16/12) tout le compte Immobilier est passé de ~10 à ~80 vues et la médiane des 30 jours (12) signalait
        # chaque Reel comme exceptionnel (4 « à analyser » le 22/12 qui n'étaient que le nouveau niveau). Le saut lui-même : niveaux().
        jp = dt.date.fromisoformat(p["date"])
        m = statistics.median([q["vues"] for q in posts if (q["site"], q["reseau"]) == (p["site"], p["reseau"]) and isinstance(q.get("vues"), (int, float))
                               and q.get("date") and abs((dt.date.fromisoformat(q["date"]) - jp).days) <= 7])
        if p["vues"] >= VUES_MIN and p["vues"] >= FOIS * max(m, 1) and cle_analyse(p) not in (deja or ()):
            out.append({k: p.get(k) for k in ("site", "reseau", "date", "creneau", "format", "lieu", "vues")} | {"mediane": int(m), "fois": round(p["vues"] / max(m, 1), 1)})
    return sorted(out, key=lambda x: -x["fois"])


# 22/12/2026 : CHANGEMENT DE NIVEAU d'un compte (médiane des 7 derniers jours au moins 3 fois celle des jours 8 à 30, et au moins 30 vues) :
# signalé UNE fois par site et réseau (« debut de session.py ») ; c'est le compte entier qui monte (souvent après un Reel viral), pas une
# publication : garder ce qui l'a déclenché (§ 59.8) et lire les publications contre ce nouveau niveau.
def niveaux(posts, aujourdhui):
    auj = dt.date.fromisoformat(aujourdhui)
    d30, d7 = (auj - dt.timedelta(days=30)).isoformat(), (auj - dt.timedelta(days=7)).isoformat()
    g = {}
    for p in posts:
        if d30 <= (p.get("date") or "") <= aujourdhui and isinstance(p.get("vues"), (int, float)):
            g.setdefault((p["site"], p["reseau"]), ([], []))[0 if p["date"] >= d7 else 1].append(p["vues"])
    out = []
    for (site, reseau), (rec, anc) in sorted(g.items()):
        if len(rec) >= 3 and len(anc) >= 3:
            a, r = statistics.median(anc), statistics.median(rec)
            if r >= 30 and r >= FOIS * max(a, 1):
                out.append({"site": site, "reseau": reseau, "avant": int(a), "maintenant": int(r), "fois": round(r / max(a, 1), 1)})
    return out


def enregistrer():
    sys.path.insert(0, str(ICI / "publication-reseaux"))
    import porte
    memoire = porte.lire(MEMOIRE_RESEAUX)
    jetons = {"monagent": os.environ.get("MONAGENT_FB_PAGE_TOKEN") or os.environ.get("FB_PAGE_TOKEN", ""),
              "voiture": os.environ.get("VOITURE_FB_PAGE_TOKEN") or os.environ.get("FB_PAGE_TOKEN", "")}   # 03/12/2026 : + Reel du site voiture
    jeton_de = lambda site: jetons.get(site) or os.environ.get("FB_PAGE_TOKEN", "")
    ig_clicvia = None
    if os.environ.get("FB_PAGE_ID"):
        ig_clicvia = (api(os.environ["FB_PAGE_ID"], jeton_de("immobilier"), fields="instagram_business_account").get("instagram_business_account") or {}).get("id")
    comptes = {"immobilier": os.environ.get("IG_USER_ID") or ig_clicvia, "monagent": os.environ.get("MONAGENT_IG_USER_ID"),
               "voiture": os.environ.get("VOITURE_IG_USER_ID")}
    posts = vues_publications(memoire, lambda chemin, site, **p: api(chemin, jeton_de(site), **p), comptes)
    MEMOIRE_RESEAUX.mkdir(parents=True, exist_ok=True)
    ecr = lambda f, d: (MEMOIRE_RESEAUX / f).write_text(json.dumps(d, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
    ecr("vues.json", {"maj": dt.datetime.utcnow().date().isoformat(), "posts": posts})
    res = resume_semaine(posts, deja=deja_analysees())
    ecr("resume-semaine.json", res)
    print(f"\n== Vues par publication (mémoire commune) : {len(posts)} lues sur {sum(len(e.get('reseaux') or {}) for e in memoire)} publications-réseaux")
    if not posts:
        print("   AUCUNE vue lue : le jeton n'a sans doute pas les autorisations de statistiques (read_insights, instagram_manage_insights,"
              " pages_read_engagement) — geste d'Ahmed PUB.1b (GERER SANS CLAUDE / portail et facebook, § 3 ter) ; les robots gardent des poids égaux")
    for site, rs in res["sites"].items():
        for reseau, r in rs.items():
            print(f"   {site} / {reseau} : {r['publications']} publications cette semaine, {r['vues']} vues (médiane {r['mediane']})"
                  + "".join(f" ; {f} {x['mediane']}" for f, x in r["par_format"].items())
                  + "".join(f" ; musique {m} {x['mediane']}" for m, x in (r.get("par_musique") or {}).items()))


if __name__ == "__main__":
    print("Statistiques des réseaux (lecture seule), " + dt.datetime.utcnow().strftime("%d/%m/%Y %H:%M UTC"))
    jeton = os.environ.get("FB_PAGE_TOKEN", "")
    ig = facebook("Clicvia", os.environ.get("FB_PAGE_ID", ""), jeton)
    if ig:
        instagram("@immobilier.clicvia", ig, jeton)
    j2 = os.environ.get("MONAGENT_FB_PAGE_TOKEN") or jeton
    if os.environ.get("MONAGENT_FB_PAGE_ID"):
        facebook("Mon agent", os.environ["MONAGENT_FB_PAGE_ID"], j2)
    if os.environ.get("MONAGENT_IG_USER_ID"):
        instagram("Mon agent", os.environ["MONAGENT_IG_USER_ID"], j2)
    j3 = os.environ.get("VOITURE_FB_PAGE_TOKEN") or jeton
    if os.environ.get("VOITURE_FB_PAGE_ID"):
        facebook("Voiture", os.environ["VOITURE_FB_PAGE_ID"], j3)
    if os.environ.get("VOITURE_IG_USER_ID"):
        instagram("Voiture", os.environ["VOITURE_IG_USER_ID"], j3)
    if "--enregistrer" in sys.argv:
        enregistrer()
