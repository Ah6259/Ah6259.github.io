"""Reels « UNE VIDÉO = UNE IDÉE » d'immobilier.clicvia.com (Ahmed, 24/12/2026 : « elles sont parfaites, c'est dans ce sens que tu dois imaginer et créer
les autres »). Une image vive qui bouge et un sujet compris dès la 1re seconde, presque rien à lire, de beaux biens ensuite, l'adresse à la fin.
S'AJOUTE aux formats de reels.py (carte, classement, vue…) : le SOIR seulement ; le matin garde les listes de prix (§ 59.8, les plus vues).
Nouvelle idée = un fichier tools/reels/idees/<id>.html (window.seek(t), {{FIN}} = scène de fin) + une ligne dans IDEES + « idee-<id> » dans les mises
« immobilier » de regles-publication.json (projets-ahmed, puis synchroniser.py). Règles : § 59.9. Essai : IDEE=<id> ESSAI=1 python tools/reels.py"""
import datetime as dt, json, math, os, pathlib, re, struct, subprocess, urllib.request, wave
# § 94 (19/12/2026) : adresse avec accents / arabe / espaces encodée avant la lecture (urllib refuse le non-ASCII).
# Bloc commun : outils communs/envoi-robot/porte94.py ; vérifié par controle_robots.py --local.
import urllib.request as _ur94  # noqa: E402
if not getattr(_ur94.Request, "_ascii94", False):
    from urllib.parse import quote as _q94

    def _req94(self, url, *a, _init=_ur94.Request.__init__, **k):
        _init(self, url if not isinstance(url, str) or url.isascii() else _q94(url, safe=":/?&=%#+,;~()!*@$[]'"), *a, **k)
    _ur94.Request.__init__ = _req94
    _ur94.Request._ascii94 = True

ICI = pathlib.Path(__file__).resolve().parent
DOSSIER = ICI / "reels" / "idees"
POLICES = ICI.parent / "assets" / "clicvia-ds" / "fonts"
FPS = 30
# ordre = ordre de 1re publication ; « repos » = jours avant de repasser (une idée à chiffres change de ville, elle revient plus vite)
# sons = [(note en Hz, [instants])] : TOUT ce qui apparaît (étiquette, icône, carte, réponse) a son « ping » (Ahmed, 25/12/2026 ; test) ;
# films = de vraies vidéos au lieu des photos (validé par Ahmed le 25/12/2026) : par image, [(à partir de, clip de reels/films/, instant de sa 1re image)], 3 s par clip ; photos = [villa, intérieur] de beaux-biens.json ; couverture = instant de l'image montrée dans la grille
IDEES = {
    "flash": {"repos": 0, "duree": 9.0, "sons": [(1318, [0.0, .6, 1.4]), (1046, [2.6, 3.2, 3.6, 4.0, 4.4]), (880, [5.9, 6.3])], "photos": (0, 1), "couverture": 1.0,
              "films": {"i1": [(0, "salon", 0), (3.0, "salon", 3.0), (5.9, "terrasse", 5.9)]}, "titre": "{bien} à moins de {prix} DT",
              "texte": ("{bien} à moins de {prix} DT ? Ça existe.", "{bien_ar}"),
              "suite": ("{N} annonces trouvées en Tunisie le {jour} : {liste}.", "{N} إعلان في تونس يوم {jour}."), "lien": ""},
    "alerte": {"repos": 30, "duree": 11.0, "sons": [(1318, [0.0, .8, 1.4, 3.15, 3.75, 5.65, 6.0, 6.35]), (880, [7.25])], "photos": (0, 1), "couverture": 1.5,
               "films": {"i1": [(0, "villa", 2.5), (8.0, "terrasse", 8.1)], "i2": [(0, "salon", 5.3)]}, "titre": "Alerte",
               "texte": ("Une annonce qui vous plaît vient de sortir ? On vous prévient.", "إعلان جديد يعجبك؟ نعلموك."),
               "suite": ("Choisissez la ville, le type de bien et votre budget : l'alerte arrive sur Telegram, gratuitement.", "اختر المدينة ونوع العقار وميزانيتك، والتنبيه يوصلك على تيليغرام مجانًا."),
               "lien": "alertes/"},
    "filtre": {"repos": 30, "duree": 9.6, "sons": [(880, [.8, 1.3, 1.8, 2.3]), (1046, [3.5 + i * .5 for i in range(7)])], "photos": (0, 1), "couverture": 2.6,
               "films": {"i1": [(0, "terrasse", 6.9)], "i2": [(0, "villa", 3.1), (5.1, "salon", 5.1)]}, "titre": "Vous voulez une piscine ?",
               "texte": ("Piscine, vue mer, garage, ascenseur : cochez ce que vous voulez.", "مسبح، قرب البحر، مرآب، مصعد: اختر ما تحب."),
               "suite": ("Appartement, villa, terrain, bureau, local, dépôt ou ferme : la liste se trie toute seule.", "شقة، فيلا، أرض، مكتب، محل، مستودع أو ضيعة: القائمة تتفرز وحدها."), "lien": ""},
    "affiche": {"repos": 30, "duree": 11.0, "sons": [(1318, [0.0, 1.75, 2.9, 4.3, 5.85, 6.1, 6.6, 7.1]), (420, [.27, .54, .81, 1.08, 1.35, 1.62]), (880, [8.65])], "photos": (0, 1), "couverture": 2.3,
               "films": {"i1": [(0, "villa", 2.5), (8.6, "terrasse", 8.6)], "i2": [(0, "salon", 5.7)]}, "titre": "Affiche gratuite",
               "texte": ("Vous vendez ou louez ? Votre affiche est offerte.", "تبيع ولا تكري؟ اللافتة مجانية."),
               "suite": ("Publiez votre bien : vous recevez l'affiche « À vendre » ou « À louer » par e-mail, prête à imprimer.", "انشر عقارك وتوصلك اللافتة بالبريد الإلكتروني، جاهزة للطباعة."), "lien": "deposer/"},
    "nombre": {"repos": 30, "duree": 8.6, "sons": [(1046, [i * .09 for i in range(15)] + [1.5, 3.3, 3.7, 4.1])], "photos": (0, 1), "couverture": 2.4, "titre": "Des milliers d'annonces en Tunisie",
               "texte": ("{N} annonces immobilières en Tunisie, au même endroit.", "{N} إعلان عقاري في تونس، في مكان واحد."),
               "suite": ("À vendre ou à louer, dans les 24 gouvernorats.", "للبيع أو للكراء، في 24 ولاية."), "lien": ""},
    "loyer": {"repos": 5, "duree": 9.8, "sons": [(700, [.6, 1.6, 2.6]), (1318, [3.75, 4.6])], "photos": (2, 0), "couverture": .5, "titre": "Devinez le loyer à {ville}",
              "texte": ("Devinez le loyer d'un S+2 à {ville} : votre réponse en commentaire avant la fin.", "احزر كراء S+2 في {ville_ar}: اكتب جوابك في تعليق."),
              "suite": ("Chiffre : loyer médian de {nb} annonces de S+2 à {ville}, le {jour}.", "الرقم: وسط أسعار {nb} إعلان، يوم {jour}."), "lien": "{g}/"},
    "budget": {"repos": 6, "duree": 9.6, "sons": [(780, [0.05, .9, 1.75]), (1175, [.6, 1.45, 2.3])], "photos": (3, 1), "couverture": 4.0, "titre": "{budget} DT : combien de m² ?",
               "texte": ("Avec {budget} DT, combien de m² : {liste} ?", "بـ {budget} دينار، قدّاش من متر؟ {liste_ar}"),
               "suite": ("Calculé avec le prix médian du m² des appartements à vendre, le {jour}.", "محسوب بوسط سعر المتر للشقق المعروضة للبيع، يوم {jour}."), "lien": "prix/"},
    "vendre": {"repos": 30, "duree": 8.4, "sons": [(196, [0.0, .68, 1.36]), (1046, [3.1, 3.5, 3.9])], "photos": (2, 2), "couverture": 1.4, "titre": "À vendre",
               "texte": ("Vous vendez ou louez un bien ? L'annonce est gratuite.", "تحب تبيع ولا تكري عقارك؟ الإعلان مجاني."),
               "suite": ("Remplissez le formulaire depuis votre téléphone.", "عمّر الاستمارة من تليفونك."), "lien": "deposer/"},
    "prix": {"repos": 30, "duree": 8.6, "sons": [(330, [.35, 1.1, 1.85]), (1318, [2.45])], "photos": (3, 2), "couverture": 2.8, "titre": "Trop cher ?",
             "texte": ("Ce loyer est-il trop cher ? On le compare aux annonces semblables.", "الكراء غالي؟ نقارنوه مع إعلانات كيفو."),
             "suite": ("Quand il y a assez d'annonces semblables dans le quartier, l'avis est écrit sous le prix. (Les chiffres de la vidéo sont un exemple.)", "كي يكونو فمّا إعلانات كافية في نفس الحي، الرأي مكتوب تحت السعر. (أرقام الفيديو مثال فقط.)"), "lien": ""},
}
# PHRASES FLASH (Ahmed, 27/12/2026) : une entrée = une vidéo VALIDÉE par lui, publiée le soir de sa date seulement (jamais un vieux chiffre).
# Chiffres comptés sur le stock du jour : prix sûrs (prix.fiable), prix inhabituels et annonces de plus de 60 jours écartés, un même bien une fois.
FLASH = {
    "2026-12-27": {"bien": "Un S+2", "prix": 150000, "bien_ar": "S+2 بأقل من 150 ألف دينار؟", "n": 101, "lignes": [("Ben Arous", 31), ("Tunis", 28), ("Ariana", 13), ("Sousse", 10)]},
}
VILLES = ["sousse", "tunis", "ariana", "nabeul", "sfax", "monastir", "ben-arous", "bizerte"]
TRIOS = [("tunis", "sousse", "sfax"), ("ariana", "nabeul", "monastir"), ("ben-arous", "bizerte", "sousse"), ("tunis", "nabeul", "sfax")]
BUDGETS = [200000, 300000, 150000, 250000]
fr = lambda n: f"{int(round(n)):,}".replace(",", "\u202f")


def publiees(memoire):
    return [e for e in memoire if e.get("site") == "immobilier" and str(e.get("format") or "").startswith("idee-")]


def idees_libres(memoire, jour):
    """[jamais publiées, dans l'ordre d'IDEES], [déjà publiées mais reposées]"""
    j, der = dt.date.fromisoformat(jour), {}
    for e in publiees(memoire):
        i = e["format"][5:]
        der[i] = max(der.get(i, ""), e["date"])
    neuves = [i for i in IDEES if i not in der and i != "flash"]
    return neuves, [i for i in IDEES if i in der and i != "flash" and (j - dt.date.fromisoformat(der[i])).days >= IDEES[i]["repos"]]


def ordre(memoire, jour, n, choisir):
    """idées à essayer ce soir : d'abord une jamais montrée ; ensuite celle que les VUES choisissent (porte.choisir), jamais celle de la dernière fois"""
    if jour in FLASH and not any(e["date"] == jour and e["format"] == "idee-flash" for e in publiees(memoire)):
        return ["flash"] + ordre([*memoire, {"site": "immobilier", "format": "idee-flash", "date": jour}], jour, n, choisir)
    neuves, reposees = idees_libres(memoire, jour)
    if neuves:
        return neuves + reposees
    der = max(publiees(memoire), key=lambda e: e["date"], default={}).get("format")
    f = ["idee-" + i for i in reposees]
    if not f:
        return []
    un = choisir(f, [der] if len(f) > 1 else [])
    return [x[5:] for x in [un] + [y for y in f if y != un]]


# ---------------------------------------------------------------- vrais chiffres du jour
def valeurs(idee, lieux, chiffres, lire, memoire, jour, freres_du_jour=()):
    """valeurs écrites dans la vidéo et la légende ; lève ValueError si les chiffres du jour ne permettent pas une vidéo honnête"""
    v = {"jour": dt.date.fromisoformat(jour).strftime("%d/%m/%Y")}
    passes = [e for e in publiees(memoire) if e["format"] == "idee-" + idee]
    k = len(passes)
    if idee == "flash":
        if jour not in FLASH:
            raise ValueError("pas de phrase flash validée pour ce jour")
        f = FLASH[jour]
        v.update(bien=f["bien"], bien_ar=f["bien_ar"], prix=fr(f["prix"]), N=fr(f["n"]), N_js=str(f["n"]), lignes=f["lignes"], liste=", ".join(f"{a} {b}" for a, b in f["lignes"]))
    if idee == "nombre":
        m = re.search(r"(\d{4,6}) annonces", lire("https://immobilier.clicvia.com/"))
        if not m or int(m.group(1)) < 50000:
            raise ValueError("nombre d'annonces non lu, ou sous 50 000")
        v.update(N=fr(int(m.group(1))), N_js=m.group(1))
    if idee == "loyer":
        vues = [e.get("lieu") for e in sorted(passes, key=lambda e: e["date"], reverse=True)[:len(VILLES) - 2]]
        for g in VILLES:
            if g in vues or g in freres_du_jour:
                continue
            c = chiffres(g, lieux)
            if c["s2"] and c["n_s2"] >= 20:
                bon = round(c["s2"] / 50) * 50
                faux = sorted({round(bon * .7 / 50) * 50, round(bon * 1.4 / 50) * 50} - {bon})
                if len(faux) == 2:
                    rang = (k + VILLES.index(g)) % 3
                    # la place change d'une vidéo à l'autre : la bonne réponse n'est pas toujours au milieu
                    r = [faux[0], faux[1]]; r.insert(rang, bon)
                    return {**v, "g": g, "ville": lieux["g"][g][0], "ville_ar": lieux["g"][g][1], "nb": fr(c["n_s2"]), "bon": fr(bon), "rang": rang, "reponses": [fr(x) for x in r]}
        raise ValueError("aucune ville avec 20 loyers S+2")
    if idee == "budget":
        trio, b, L = TRIOS[k % len(TRIOS)], BUDGETS[k % len(BUDGETS)], []
        for g in trio:
            c = chiffres(g, lieux)
            if not c["m2"] or c["n_m2"] < 20:
                raise ValueError(f"{g} : pas assez de prix au m²")
            L.append((round(b / c["m2"]), *lieux["g"][g]))
        L.sort()
        v.update(budget=fr(b), villes=L, liste=", ".join(x[1] for x in L[:-1]) + " ou " + L[-1][1], liste_ar="، ".join(x[2] for x in L))
    return v


CREDIT_FILMS = {"auteur": "Alef Morais", "licence": "Pexels", "page": "https://www.pexels.com/video/38413585/"}
JS_FILMS = """
const FILMS=%s,s0=window.seek;window.seek=async t=>{s0(t);for(const [i,L] of Object.entries(FILMS)){const [,nom,d]=L.filter(x=>t>=x[0]).pop(),
n=Math.max(1,Math.min(90,1+Math.round((t-d)*30))),src=nom+'/'+String(n).padStart(3,'0')+'.jpg',e=$(i);e.style.transform='translateX(-50%%)';if(e.getAttribute('src')!==src){e.src=src;await e.decode()}}};
</script>"""


def page(idee, v, credit):
    p = (DOSSIER / f"{idee}.html").read_text(encoding="utf-8")
    R = {"FIN": (DOSSIER / "fin.html").read_text(encoding="utf-8"), "CREDIT": ", ".join(credit)}
    if idee == "nombre":
        R["N"] = v["N_js"]
    if idee == "flash":
        R.update(BIEN=v["bien"], PRIX=v["prix"], BIEN_AR=v["bien_ar"], N=v["N_js"], JOUR=v["jour"],
                 LIGNES="".join(f'<div class="ch" id="h{i}" style="top:{690 + i * 200}px"><span>{a}</span><b>{b}</b></div>' for i, (a, b) in enumerate(v["lignes"])))
    if idee == "loyer":
        R.update(VILLE=v["ville"], VILLE_AR=v["ville_ar"], A=v["reponses"][0], B=v["reponses"][1], C=v["reponses"][2], BON=v["bon"], RANG=str(v["rang"]), NB=v["nb"])
    if idee == "budget":
        R["BUDGET"] = v["budget"]
        m = v["villes"][-1][0]
        R["BARRES"] = "".join(f'<div style="position:absolute;left:80px;top:{870 + i * 255}px;font-size:58px;font-weight:850;color:#10231c">{x[1]}</div><div id="b{i}" data-p="{x[0] / m:.3f}" '
                              f'style="position:absolute;left:80px;top:{945 + i * 255}px;height:135px;border-radius:40px;background:#fff;color:#161616;display:flex;align-items:center;justify-content:flex-end;padding-right:36px;font-size:96px;font-weight:900;letter-spacing:-.03em;white-space:nowrap"><span id="v{i}" data-v="{x[0]}"></span></div>'
                              for i, x in enumerate(v["villes"]))
    for _ in range(2):
        for cle, val in R.items():
            p = p.replace("{{" + cle + "}}", val)
    if "{{" in p:
        raise ValueError("valeur manquante dans la page : " + p[p.index("{{"):][:30])
    css, js = ((DOSSIER / f).read_text(encoding="utf-8") for f in ("commun.css", "commun.js"))
    films = IDEES[idee].get("films")
    if films:                                             # vraies vidéos : une image du clip par image du Reel, voile plus léger
        css += ".v{background:linear-gradient(180deg,rgba(12,16,20,.38),rgba(12,16,20,.12) 45%,rgba(12,16,20,.5))!important}"
        p = re.sub(r"Photos d’illustration : [^<]*", "Vidéos d’illustration : Pexels", p).replace("</script>", JS_FILMS % json.dumps(films), 1)
    return (f'<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><style>{css}</style><body><img class="im" id="i1" src="villa.jpg"><img class="im" id="i2" src="salon.jpg"><div class="v"></div>'
            + p.replace("<script>", "<script>" + js, 1))


# ---------------------------------------------------------------- fabrication
def sons(chemin, duree, L):
    """petites notes calées sur les mouvements (aucun fichier à créditer)"""
    r = 44100; a = [0.0] * int(r * duree)
    for hz, instants in L:
        for t0 in instants:
            i0 = int(t0 * r)
            for m in range(min(int(r * .4), len(a) - i0)):
                x = m / r
                a[i0 + m] += .3 * math.sin(2 * math.pi * hz * x) * math.exp(-x * (12 if hz > 1200 else 20)) * min(x / .002, 1)
    with wave.open(str(chemin), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(r)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x)) * 32000)) for x in a))


def filmer(dossier, duree, video, musique, nav, ffmpeg="ffmpeg", photos_controle=()):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=nav, args=["--no-sandbox", "--allow-file-access-from-files"])
        g = b.new_page(viewport={"width": 1080, "height": 1920})
        erreurs = []; g.on("pageerror", lambda e: erreurs.append(str(e)))
        g.goto((dossier / "idee.html").as_uri())
        g.evaluate('document.fonts.ready.then(()=>Promise.all([document.fonts.load("800 50px Fig"),document.fonts.load("600 50px Kufi","ا")]))'); g.wait_for_timeout(400)
        if erreurs or not g.evaluate("typeof window.seek==='function' && [...document.images].every(i=>i.complete&&i.naturalWidth)"):
            raise ValueError("page de l'idée cassée : " + "; ".join(erreurs)[:200])
        for i, t in enumerate(photos_controle):
            g.evaluate("t=>seek(t)", t); g.screenshot(path=str(dossier / f"controle{i}.jpg"), type="jpeg", quality=80)
        if photos_controle and not video:
            b.close(); return
        f = subprocess.Popen([ffmpeg, "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", "-stream_loop", "-1", "-i", str(musique), "-i", str(dossier / "sons.wav"),
                              "-filter_complex", f"[1:a]afade=t=out:st={duree - 1.3}:d=1.3,volume=0.55[m];[m][2:a]amix=inputs=2:duration=first:normalize=0[a]", "-map", "0:v", "-map", "[a]",
                              "-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-t", str(duree), str(video)], stdin=subprocess.PIPE)
        for i in range(int(FPS * duree)):
            g.evaluate("t=>seek(t)", i / FPS); f.stdin.write(g.screenshot(type="jpeg", quality=93))
        f.stdin.close(); f.wait(); b.close()
    if f.returncode or not video.exists():
        raise ValueError("ffmpeg (idée)")


def legendes(idee, v, credit, musique, site="https://immobilier.clicvia.com"):
    d = IDEES[idee]
    x = {**v, "N": v.get("N", "")}
    t = lambda s: s.format(**x)
    lien = f"{site}/{t(d['lien'])}"
    tete = [t(d["texte"][0]), t(d["suite"][0]), "", t(d["texte"][1]), t(d["suite"][1]), ""]
    images = "Vidéos d'illustration (pas des biens du site) : Alef Morais, Misbaa eri · Pexels" if d.get("films") else "Photos d'illustration (pas des biens du site) : " + ", ".join(credit) + " · Unsplash"
    pied = ["", images] + ([musique["credit"]] if musique else []) + [
        "", "#Immobilier #Tunisie #عقارات #تونس #appartement #location" + (f" #{re.sub(r'[^A-Za-z]', '', v['ville'])}" if v.get("ville") else ""), f"Réf. idee-{idee} {v['jour']}"]
    return "\n".join(tete + ["👉 Lien dans la bio : immobilier.clicvia.com · الرابط في البروفايل"] + pied), "\n".join(tete + [f"👉 {lien}"] + pied)


def fabriquer(idee, v, dossier, musique, nav, ua, musique_secours, controle=(), video=True):
    d = IDEES[idee]
    dossier.mkdir(parents=True, exist_ok=True)
    B = json.loads((ICI / "reels" / "beaux-biens.json").read_text(encoding="utf-8"))
    ph = [B["villas"][d["photos"][0]], B["interieurs"][d["photos"][1]]]
    for p, nom in zip(ph, ("villa.jpg", "salon.jpg")):
        local = os.environ.get("PHOTOS_LOCALES")          # essai sans réseau : dossier avec villa.jpg et salon.jpg
        (dossier / nom).write_bytes((pathlib.Path(local) / nom).read_bytes() if local else urllib.request.urlopen(urllib.request.Request(p["url"], headers=ua), timeout=120).read())
    for clip in {x[1] for L in d.get("films", {}).values() for x in L}:
        (dossier / clip).mkdir(exist_ok=True)
        subprocess.run([os.environ.get("FFMPEG") or "ffmpeg", "-y", "-loglevel", "error", "-i", str(ICI / "reels" / "films" / f"{clip}.mp4"), "-q:v", "2", str(dossier / clip / "%03d.jpg")], check=True)
    for f in ("figtree-latin.woff2", "noto-kufi-arabic.woff2"):
        (dossier / f).write_bytes((POLICES / f).read_bytes())
    credit = [p["auteur"] for p in ph]
    (dossier / "idee.html").write_text(page(idee, v, credit), encoding="utf-8", newline="\n")
    sons(dossier / "sons.wav", d["duree"], d["sons"])
    sortie = dossier / f"reel-idee-{idee}.mp4" if video else None
    filmer(dossier, d["duree"], sortie, musique["chemin"] if musique else musique_secours, nav, os.environ.get("FFMPEG") or "ffmpeg", controle)
    ig, fb = legendes(idee, v, credit, musique)
    image = CREDIT_FILMS if d.get("films") else {k: ph[0][k] for k in ("auteur", "licence", "page")}
    source = image["page"] if d.get("films") else ph[0]["url"]
    pub = {"robot": "reels", "site": "immobilier", "genre": "reel-idee", "lieu": v.get("g"), "titre": d["titre"].format(**{**v, "N": ""}),
           "images": [{"infos": 1}], "mise": "idee-" + idee, "fond": {"type": "photo", "photo": source, "credit": image},
           "photo": source, "textes": [ig, fb]}
    return sortie, ig, fb, pub
