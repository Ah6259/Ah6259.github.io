"""PORTE COMMUNE des publications (règle commune § 59.7) pour les robots écrits en Python (reels.py…).
Une seule implémentation des règles : porte.mjs (Node), appelée ici en ligne de commande ; mêmes règles (regles-publication.json),
mêmes vecteurs de test (vecteurs-porte.json, lus par test_porte.mjs ET test_porte.py). Copie TEL QUELLE du module de projets-ahmed
« outils communs/publication-reseaux/ » : ne jamais la modifier dans un site (synchroniser.py). Aucune fonction ici ne publie.

    import porte
    v = porte.verifier(pub, dossier)        # {"ok": bool, "refus": [{"code", "message", "souple"}], "notes": [...]}
    porte.noter(dossier, "reels", entree)   # mémoire commune (donnees/reseaux/memoire-reels.json)
    porte.deja(dossier, "reels", date, creneau), porte.lire(dossier), porte.choisir(dossier, site, champ, options, n, exclus)
"""
import json
import os
import pathlib
import shutil
import subprocess

ICI = pathlib.Path(__file__).resolve().parent
NODE = os.environ.get("NODE") or shutil.which("node") or "node"
REGLES = json.loads((ICI / "regles-publication.json").read_text(encoding="utf-8"))


def freres(site, memoire):
    """publications des AUTRES sites de la même famille (ex. Mon agent pour l'Immobilier) : règle § 59.5"""
    f = next((x for x in REGLES.get("familles", {}).values() if site in x["sites"]), None)
    return [e for e in memoire if f and e.get("site") != site and e.get("site") in f["sites"]]


def _appeler(commande, donnees=None, *args):
    r = subprocess.run([NODE, str(ICI / "porte.mjs"), commande, *args], input=json.dumps(donnees or {}, ensure_ascii=False),
                       capture_output=True, text=True, encoding="utf-8", timeout=60)
    lignes = [l for l in (r.stdout or "").splitlines() if l.strip()]
    if r.returncode != 0 or not lignes:
        raise RuntimeError(f"porte.mjs {commande} : " + ((r.stdout or "") + (r.stderr or "")).strip()[-300:])
    return json.loads(lignes[-1])


def verifier(pub, dossier):
    return _appeler("verifier", {"pub": pub, "dossier": str(dossier)})


def noter(dossier, robot, entree, fichier=None):
    return _appeler("noter", {"dossier": str(dossier), "robot": robot, "entree": entree, "fichier": fichier or robot})


def lire(dossier):
    return _appeler("lire", {"dossier": str(dossier)})


def deja(dossier, robot, date, creneau):
    return _appeler("deja", {"dossier": str(dossier), "robot": robot, "date": date, "creneau": creneau})


def choisir(dossier, site, champ, options, n, exclus=()):
    return _appeler("choisir", {"dossier": str(dossier), "site": site, "champ": champ, "options": list(options), "n": n, "exclus": list(exclus)})["choix"]


def attente(robot, creneau, maintenant_iso=None):
    return _appeler("attente", None, robot, creneau, *([maintenant_iso] if maintenant_iso else []))


def message(v):
    return " ; ".join(x["message"] for x in v.get("refus", []))
