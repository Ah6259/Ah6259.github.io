# Mémoire du projet — Portail clicvia.com (dépôt Ah6259/Ah6259.github.io)

## EN TOUT PREMIER (24/11/2026, problème vu par Ahmed)
- La mémoire générale, les « update workflow » et le journal de TOUS les sites sont dans le dépôt PRIVÉ **`Ah6259/projets-ahmed`**
  (le dépôt général), PAS ici. Une session ouverte sur ce seul dépôt ne voit donc pas le dernier travail d'Ahmed (le 24/11, une session
  a répondu « dernier update workflow : 22/11 » alors qu'il y en avait deux le jour même dans projets-ahmed).
- **Au début de CHAQUE session, avant de répondre quoi que ce soit** : si `../projets-ahmed` n'existe pas, le brancher
  (`add_repo` Ah6259/projets-ahmed, puis `git clone --depth 30 https://github.com/Ah6259/projets-ahmed ../projets-ahmed`) ; sinon `git pull` ;
  puis `python3 "debut de session.py" portail` dans `../projets-ahmed` et en résumer le résultat à Ahmed.
- « Dernier workflow / dernière mise à jour » = regarder `git log` de projets-ahmed ET de ce dépôt (toutes branches), jamais un seul.

Fichier lu automatiquement par Claude Code au début de chaque session dans ce dossier. Dépôt PUBLIC : rien de personnel ni de secret.
Le détail de chaque fonction est dans **README.md** (à tenir à jour en même temps que ce fichier, à chaque « update workflow »).

## Qui et comment travailler
- Propriétaire : Ahmed (compte GitHub `Ah6259`), débutant : expliquer simplement, **en français**. Toujours demander avant d'installer
  un logiciel. Tout doit être automatique. **Toujours `git pull` avant de travailler** (Ahmed modifie aussi depuis son téléphone).
- Commits : `user.name Ah6259`, `user.email 200752748+Ah6259@users.noreply.github.com`.
- Règles communes à tous les sites : `regles communes a tous les sites.md` du dépôt PRIVÉ `Ah6259/projets-ahmed` (procédure d'un nouveau
  site : `nouveau site - procedure.md`). Toute remarque d'Ahmed sur un site s'applique à tous.

## Le site
- Adresse **https://clicvia.com/** (CNAME) ; trois langues : `/`, `/ar/`, `/en/`, **fabriquées par `python tools/construire.py`**
  (gabarit `tools/gabarit.html`, listes `SITES`, `THEMES`, `TEXTES`) : **ne jamais modifier index.html à la main**.
  Nouveau site : une ligne dans `SITES` + son icône `assets/sites/`, une ligne `Sitemap:` dans robots.txt, puis construire.
- `robots.txt` COMMUN à tous les sites (robots d'IA interdits) ; clé IndexNow à la racine (ne pas supprimer) ; fichier Google à garder.
- Robots : `indexnow` (14h37), `facebook` (publications de la page Clicvia), `facebook-rafraichir` (aperçus des rapports), `tests.yml`.
  Secrets `FB_PAGE_ID`, `FB_PAGE_TOKEN` (jamais écrits ici).

- **Page « Comment fonctionne le site ? »** (25/10/2026) : `a-propos/`, `ar/a-propos/`, `en/a-propos/`, fabriquées par `construire.py`
  (textes dans `A_PROPOS`, fonction `page_a_propos()`), lien dans le pied de page de toutes les pages (`pied()`), dans le plan du site.
- **RÈGLE D'AHMED (25/10/2026, règle commune § 44) : la page Comment fonctionne le site ? est mise à jour à CHAQUE modification visible,
  dans le même envoi (3 langues) ; test FONCTIONS dans `tools/test_portail.mjs`** (nouvelle fonction = une ligne dans FONCTIONS + son
  explication dans `A_PROPOS`, sinon test rouge = publication bloquée).

## Tests (avant tout envoi)
- `node tools/test_portail.mjs`, `node tools/test_video.mjs`, `python3 tools/visiteur_simule.py` (copie IDENTIQUE de l'outil commun
  `outils communs/visiteur-simule/` de projets-ahmed : liens morts, page trop large, « NaN », et depuis le 19/10/2026 le **contrôle des
  espaces** de la règle commune § 29 : éléments qui se touchent, espaces inégaux, bouton pas centré). 0 anomalie avant publication.

## Historique court
- 19/10/2026 : CLAUDE.md créé (avant, la mémoire du portail n'était que dans README.md) ; contrôle des espaces installé, 0 anomalie.
- 25/10/2026 : page « Comment fonctionne le site ? » (3 langues) + test FONCTIONS (règle commune § 44).
- 08/11/2026 : plan SEO d'Ahmed appliqué au portail (phase 2 ; contrôle commun `outils visibilite/controle_seo.mjs`, plan
  `consignes des taches/seo-portail.md` de projets-ahmed) : `titre_seo()` / `desc_seo()` dans `tete_page()` (titre <= 70 caractères, coupé à
  « : » ; description <= 165, coupée en fin de phrase) pour les 3 accueils et les 3 pages « Comment fonctionne le site ? » ; description
  de la page vidéo raccourcie (tools/page_video.json). Avant : titres de 83 à 125 caractères, descriptions de 237 à 327 (Google les coupait).
- 08/11/2026 : `node tools/page_video.mjs` seul REFAIT video/index.html SANS la liste des 21 vidéos des sites (robot tests rouge à 09:00) : après tout changement de la page vidéo, lancer `python tools/construire.py` (qui replace la liste entre ses repères), puis les deux tests.

- 09/11/2026 : Mon agent immobilier passe de 2 à 4 publications Facebook sur 10 jours (« publication automatique », Ahmed), comme l'Immobilier :
  une place de Concours et une de Prix des Eaux (chacun en garde une) dans `TOUR` de tools/facebook.mjs. Sa 1re publication est sortie le
  09/11 à 14h49 (robot du matin lancé en retard par GitHub). Changer `TOUR` décale le compteur de pages des autres sites (une page peut repasser).
- **09/11/2026 — robot `monagent-post` (demande d'Ahmed : « une publication Instagram et Facebook entre les deux publications de l'Immobilier,
  chacune différente, et totalement différente de celles de l'Immobilier : personne ne doit faire le lien entre les deux sites »)** :
  `tools/monagent_post.mjs`, chaque jour 13h20 (entre les Reels de 8h20 et 18h20). UNE image 1080 × 1350 par jour = une CONVERSATION avec
  l'agent : la question d'un visiteur (français, arabe ou tunisien en lettres latines, ~1 200 questions possibles) et la réponse chiffrée
  calculée sur les vraies annonces du site (donnees/index.js + assets/comprendre.js de monagent.clicvia.com, même filtre strict que
  agent.js) ; 5 mises en page (chat, recherche, sms, fiche, ticket) × 8 palettes (bleus / encre, jamais terre cuite, sable ni or) × 4 polices
  (Plus Jakarta Sans, Manrope, Sora, Outfit) × 12 accroches, mémoire `donnees/monagent-posts.json` (rien de commun avec les 4 derniers posts,
  gouvernorat jamais repris sur 6 jours, écriture différente de la veille). Légende : accroche-question, chiffres, lien qui ouvre la réponse
  (`?q=` + utm_source / utm_medium / utm_campaign : les clics se lisent dans GoatCounter), 10 mots-dièse au plus. INTERDITS (vérifiés avant
  publication + test) : « Immobilier Tunisie », « Clicvia » (hors l'adresse monagent.clicvia.com), « IA ». Image enregistrée dans `monagent/`
  et servie par clicvia.com ; Facebook = page Clicvia (secrets FB_*) ou page propre (MONAGENT_FB_PAGE_ID / _TOKEN) ; **Instagram seulement avec
  un compte PROPRE à Mon agent (secret MONAGENT_IG_USER_ID)** : le compte @immobilier.clicvia ferait le lien entre les deux sites — tant qu'il
  manque, journal « compte propre à créer », pas de rouge (gestes d'Ahmed : `GERER SANS CLAUDE/mon agent immobilier.md`). Test
  `tools/test_monagent_post.mjs` (9, dans tests.yml et dans le robot ; sabotage « IA » dans l'image : attrapé). Leçon : Chrome sans écran ne
  dessine pas les ~85 derniers pixels de la fenêtre → capture plus haute puis recadrage (la ligne du bas était invisible).
- 09/11/2026 (nuit) : design des publications de Mon agent refait avec l'outil Design de Claude (canevas « Publications Mon agent »,
  https://claude.ai/artifact/PPCp6kHvkwV6ZwYDyhjN8B : 5 tableaux = les 5 mises en page, mêmes couleurs et textes que le robot ; Ahmed peut y
  commenter) ; reporté dans tools/monagent_post.mjs : point « en ligne » + avatar « M » devant les bulles de l'agent, curseur de saisie et
  pastilles « français · عربي · tounsi » sous la barre de recherche (mise en page en colonne : plus de chevauchement quand la question
  tient sur deux lignes). Un changement de design = le canevas ET le robot, ensemble.
- **11/11/2026 — publications de Mon agent des 10 et 11/11 PERDUES : jeton d'une heure** (le dernier « Generate Access Token » du 10/11 à
  00h40 n'était pas étendu ; la page publiée à 00h58 l'a été dans l'heure, puis « Session has expired », code 190 : même panne qu'au 28/10
  pour Clicvia). Réparé : `examinerJeton()` (Facebook /debug_token) AVANT chaque publication → message clair « JETON D'UNE DURÉE LIMITÉE :
  refaire l'étape Étendre » au lieu d'une erreur illisible ; entrée `verifier = 1` du robot (jeton durable, autorisations, page et Instagram
  reliés, sans rien publier), comme reels.yml. Horaires : GitHub a lancé le passage de 13h20 avec 7 h de retard deux jours de suite
  (19h42 UTC) → cron 12:17 UTC (minute inhabituelle) + 2e chance 14:41 UTC (déjà publié = rien à faire ; échec du midi = nouvel essai).
  Le jeton est à REFAIRE par Ahmed (étape « Étendre » puis débogueur « Expiration : Jamais » avant de coller le secret).
- **17/11/2026 — page 404 qui CHERCHE (Ahmed : « Page introuvable » fait partir le visiteur)** : `assets/404.js` affiche « Recherche de la
  page… », lit la liste des sites sur l'accueil (un nouveau site est trouvé seul), demande l'adresse à chaque sous-domaine (HEAD ; GitHub
  Pages répond `Access-Control-Allow-Origin: *`) et y renvoie dès qu'un site l'a ; « Page introuvable » seulement si aucun ne l'a (8 s au plus).
  CSP de 404.html : `connect-src 'self' https://*.clicvia.com`. Cas d'origine : `clicvia.com/fiche/…` = statistique GoatCounter d'un annuaire
  comptée SANS son préfixe (compteur lancé avant page.js, réparé dans le moteur des annuaires). Test dans `tools/test_portail.mjs`.
- **18/11/2026 — Mon agent : zéro vue sur Instagram (Ahmed) → REEL + heure garantie.** Causes : (1) une PHOTO n'est montrée qu'aux abonnés
  (compte neuf = aucun), alors que les REELS de l'Immobilier sont proposés à des inconnus ; (2) GitHub lance ce dépôt avec 7 à 9 h de retard :
  les publications de « 13h20 » sortaient entre 20h et minuit ; (3) 4 publications seulement (10-14/11 perdues, jeton). Réparé dans
  `tools/monagent_post.mjs` : l'image du jour devient aussi un Reel 1080 × 1920 de 9 s (fond de la palette, zoom lent, fondu, musique du
  domaine public Vivaldi RV 425 `tools/monagent/musique.m4a` + licence, extrait et sens du zoom changeant chaque jour ; jamais le Bach de
  l'Immobilier), couverture = l'image JPEG ; Reel refusé ou non fabriqué = la photo est publiée (rien de perdu). Facebook : photo comme avant
  (lien cliquable). Heure : 3 lancements tôt (02:13, 04:47, 08:23 UTC) et étape « Attendre l'heure de publication » (PHASE=attendre, fonction
  `attente()`) jusqu'à 12:20 UTC = 13h20 à Tunis ; après 20:30 UTC pas de publication (journal, pas de rouge) ; lancement à la main sans
  attente ; timeout 360 min (dépôt public : gratuit). Tests ajoutés (heure, format du Reel, musique propre, fabrication si ffmpeg est là).
  Leçon (essai du 18/11) : une sortie d'étape SAUTÉE est vide, et GitHub compare vide == '0' (conversion en nombre) → toutes les étapes
  sautées ; sortie en `oui`/`non`. Essai sur GitHub ensuite : 12/12 vérifications, Reel fabriqué. Règle : jamais 0/1 dans une sortie testée par `!=`.
- **18/11/2026 (suite, Ahmed : « l'Immobilier publie aussi sur Facebook, pas Mon agent »)** : Mon agent publiait bien chaque jour sur SA page
  Facebook (neuve, presque sans abonnés) mais en PHOTO, montrée aux seuls abonnés ; l'Immobilier publie un REEL sur la page Clicvia (montré aux
  inconnus). Maintenant le Reel du jour part aussi sur la page Facebook de Mon agent (`publierReelFacebook`, /video_reels comme reels.py, lien
  cliquable dans le texte) ; Reel refusé = photo. Test ajouté. À vérifier par Ahmed : la publication se voit-elle sans être connecté (application
  Meta en mode développement = publications cachées au public).
- **18/11/2026 — REFONTE DE L'ACCUEIL (Ahmed : analyse stratégique de Clicvia + design de niveau agence)** : bandeau marine + motif du logo,
  recherche instantanée (`assets/accueil.js`, `MOTS`), 9 catégories par besoin (`THEMES`, `THEMES_COURT`, `THEMES_SOUS`, ordre = logement
  d'abord), menu des catégories collant, barre du haut et pied communs (`barre()`, `pied()`), style unique dans `tools/gabarit.html`.
  Adresses, liens des 20 sites, H1, titres et descriptions SEO INCHANGÉS. Aperçu de partage : nombre de sites calculé (disait « 18 »).
  Analyse stratégique écrite : `etude strategie clicvia 2026-11-18.md` de projets-ahmed. Leçon : le test FONCTIONS ignorait en silence une
  fonction dont le repère avait disparu (la section « Prix et achats » aurait pu casser sans rouge) : c'est maintenant un échec.
- **19/11/2026 — motif du logo en 3D (Ahmed : « le cube du logo doit bouger en 3D »)** : CSS 3D seul (tools/gabarit.html, bloc .motif) : 9 petits cubes
  (face du dessus = la case, 4 côtés = ::before/::after des deux <s> de chaque case, balisage dans page()) sur un plateau vu de biais qui tourne en 48 s,
  vague de hauteur, cube doré qui monte et tourne sur lui-même ; ordinateur seulement (≥ 960 px) ; mouvement réduit demandé = scène 3D immobile.
- **19/11/2026 — CV.9 (« ok » d'Ahmed : « pourquoi le cube 3D n'apparaît que sur PC ? »)** : le motif 3D existe aussi sur TÉLÉPHONE, en petit (cases
  46 px), SOUS la recherche et les promesses (titre + recherche dans le 1er écran) ; tailles en variables CSS (--t, --e, --p, --o, --v), ordinateur
  = les mêmes cubes en grand ; mouvement réduit demandé = immobile.
- **19/11/2026 (soir, captures d'Ahmed : « les cartes ne sont pas bien positionnées, enlève le vide entre les sections »)** : sur ordinateur, le bas
  des cartes touchait la ligne de séparation de la catégorie suivante -> `.cat` padding 32px en haut ET en bas (≥ 1024 px) ; bandeau 52/44 px au lieu
  de 64/80 ; catégories 30 px (téléphone) / 36 px (tablette) ; pied de page 40 px au lieu de 72 ; lien vidéo 24 px. Mesuré à 1316 et 390 px.
- **23/11/2026 — « Vos projets » sur l'accueil (Ahmed, « fais » pour CE.5 du cercle économique, `cercle economique Clicvia.md` de projets-ahmed)** :
  parcours de vie (`PARCOURS` de construire.py, 3 langues) avant les catégories, parties repliées (§ 66), clics comptés `lien-site/portail-<site>`
  (assets/accueil.js) ; un parcours ne contient que des sites de `SITES`, jamais The Message / Mosquées / Points d'eau (`HORS_CERCLE`, la
  construction s'arrête sinon). Nouveau parcours ou nouvelle étape : une ligne dans `PARCOURS`, puis construire + tests.

## 25/11/2026 — plan Google (B.2, « fais » d'Ahmed après la chute Google d'octobre)
- **lastmod HONNÊTE** : `python tools/construire.py` passe sitemap.xml par `tools/lastmod.py` (outil COMMUN, copié tel quel) : date du
  dernier VRAI changement du contenu de chaque page (empreinte sans menus, pied, scripts, ?v= ni dates, gardée dans
  `donnees/lastmod.json`) au lieu de la date du jour ; les 13 adresses ont maintenant une date (avant : 7 sans). Test :
  `python3 tools/test_lastmod.py donnees/lastmod.json` (tests.yml ; données inventées + vrai plan ; vérifié par sabotage). Aucune page maigre.
- **29/11/2026 — Reels de Mon agent refaits (« fais A et B, mais les Reels de Mon agent ne doivent pas ressembler à ceux de l'Immobilier »)** :
  1 à 26 vues (Immobilier 3 à 119) avec l'ancien Reel = l'image d'application qui zoome. `fabriquerReel()` de tools/monagent_post.mjs : Reel de ~11 s
  en SCÈNES 1080 × 1920 : (1) ouverture = GRAND titre avec le LIEU posé comme une question à l'agent (« Ariana : un terrain à vendre ? », `titreLieu()`,
  3 à 7 mots, petit « Question à Mon agent ») ; (2) un grand chiffre par image (annonces trouvées, prix le plus bas + la moitié entre, 2 quartiers
  principaux : vrais chiffres du filtre strict, ordre qui tourne) ; (3) fin « Posez votre question » + monagent.clicvia.com. Derrière le titre : photo du
  lieu (tools/reels/photos.json, lue par Special:FilePath?width=1280 car Wikimedia refuse les originaux) ou carte OpenStreetMap (tuiles, z 12,
  chef-lieu `CENTRES`) ; crédit dans l'image et la légende (`ajouterCredit`). Identité propre : 3 ouvertures `OUVERTURES` (bulle-photo, ecran-partage,
  carte-epingle, jamais celle de la veille), photo en DUOTONE aux couleurs de la palette dans un cadre ARRONDI, titre dans la bulle de l'agent, avatar
  « M », transitions xfade qui tournent ; jamais la photo que l'Immobilier a publiée pour ce gouvernorat les 7 derniers jours (donnees/reels.json :
  photos[g][style % n]) ni la dernière de Mon agent pour ce lieu. Couverture = 1re scène (`<date>-couverture.jpg`) ; l'image 1080 × 1350 reste pour la
  photo de secours ; Reel en scènes raté = ancien Reel, puis photo. Règle § 59.6 : `verifierTexte()` (phrases toutes faites refusées, 2 émojis au plus),
  aucun effet brillant, légende datée (« Chiffres du JJ/MM/AAAA » = date des annonces). Test : 22 vérifications (lieu dans le titre, ≤ 8 grands mots,
  photo/carte + crédit, différent de l'Immobilier, photo de la semaine évitée, § 59.6, rendu MP4) ; sabotages attrapés (photo de l'Immobilier reprise,
  « Découvrez » dans une accroche).
- **29/11/2026 (suite, « corrige les deux points » d'Ahmed après les essais)** : (1) photos RECONNAISSABLES seulement : sélection propre à Mon agent
  `tools/monagent/photos-lieux.json` (titre Commons -> « reconnaissable » : centre-ville, monument connu, médina, port, plage, rue ; 50 sur 72) ; paysages
  anonymes exclus (lac et campagne de Sidi Thabet pour Ariana, plaines, collines, désert, gorges, olivier) ; Gafsa, Kébili, Sidi Bouzid = toujours la carte ;
  photo reconnaissable prise par l'Immobilier cette semaine = la carte. Robot reels non touché. (2) étiquette au-dessus du titre : « Question à Mon agent » /
  « سؤال لوكيلي » (tunisien : en français, plus de « Sou2el l Mon agent ») ; plus aucun mot à chiffres « arabizi » dans les images. Test : 24 vérifications
  (photos reconnaissables, étiquette ≤ 4 mots sans arabizi) ; sabotages attrapés (lac marqué reconnaissable, ancienne étiquette remise).
- **29/11/2026 — PORTE COMMUNE, MÉMOIRE COMMUNE, VUES ET CONTRÔLE DU JOUR des publications (règle commune § 59.7, « Fait » d'Ahmed, PUB.1)** :
  `tools/publication-reseaux/` = COPIE du module `outils communs/publication-reseaux/` de projets-ahmed (porte.mjs + porte.py + regles-publication.json
  + vecteurs + tests ; empreinte porte.empreinte, test qui rougit si la copie diffère) : NE JAMAIS LA MODIFIER ICI (module puis synchroniser.py).
  (1) Les 4 robots qui publient (reels.py, monagent_post.mjs, facebook.mjs, facebook-publication.mjs) appellent la porte AVANT de publier (étape
  « fabrication » : contenu ; étape « publication » : + jeton durable + heure du créneau). Refus de contenu : Mon agent publie la photo de secours
  (plus de Reel « image animée » = capture d'application) ; reels.py essaie le format suivant (3 au plus) ; facebook.mjs la page / l'article suivant ;
  refus d'heure = rien sans rouge. Immobilier : légende à 1 émoji (repère « Réf. <g> <date> », l'ancien « 📍 » encore reconnu), carte OSM derrière
  le titre des formats duel / classement / fiches, prix des fiches = une info par image. Facebook : un seul 📊 / 🔎 par message.
  (2) Mémoire `donnees/reseaux/memoire-<robot>[-<créneau>].json` (migrée le 29/11 depuis reels.json et monagent-posts.json, qui restent écrits).
  (3) `stats-reseaux.yml` chaque lundi : `python3 tools/stats_reseaux.py --enregistrer` -> vues.json + resume-semaine.json ; reels.py / Mon agent
  choisissent format / ouverture avec `porte.choisir` (variété § 49 gardée). (4) `controle-publications.yml` chaque jour 9h23 UTC -> controle.txt.
  (5) Horaires : reels 3 crons par créneau (matin 7:20, soir 17:20 UTC), facebook 2 crons pour chacun de 4 créneaux, attente `porte.mjs attendre`,
  un groupe de concurrence par créneau, timeout 360 min. Nouveau robot qui publie : se déclarer dans regles-publication.json (module), appeler
  la porte + noter la mémoire (test_reseaux_portail.mjs le BLOQUE sinon), ajouter son `git add donnees/reseaux`.
- **29/11/2026 — robot facebook, Mosquées** : depuis la réduction du plan du site (VIS.3), les fiches `mosquee/…` ne sont plus dans le plan : `garder` de mosquees (tools/facebook.mjs) = ses pages de rubrique (grandes-mosquees, role-de-la-mosquee, histoires-des-mosquees, construire-une-mosquee, grandes-mosquees-du-monde). Leçon : un site qui réduit son plan du site doit être revérifié dans `garder` du robot facebook (ESSAI=1 SITE=<site>).
- **01/12/2026 — PUB.3 : la musique des Reels change (Ahmed : « les visiteurs ferment la vidéo, c'est toujours la même musique ; garde celle
  qui fait le plus de vues, change quand elle n'a plus d'effet »)** : banque `tools/musiques/` (35 extraits de 25 s de Kevin MacLeod,
  CC BY 4.0, preuves de licence dans `preuves/`, liste `musiques.json` avec les sites permis ; LISEZMOI.md). Choix COMMUN aux deux robots :
  `tools/musiques/musiques.mjs` (reels.py l'appelle en ligne de commande, monagent_post.mjs l'importe) : poids = `porte.poids` sur le champ
  `musique` des vues (60 jours), musique « usée » (2 dernières publications sous la médiane) = poids 0,3 ; la meilleure est GARDÉE, jamais plus
  de 3 fois de suite ; sinon tirage pondéré, jamais la précédente ni une des 5 dernières, jamais celle de l'autre site le même jour (mémoire
  commune + fabrication du matin de Mon agent dans donnees/monagent-posts.json). La musique est notée dans la mémoire commune (`musique`),
  recopiée dans vues.json par stats_reseaux.py (+ `par_musique` du résumé). Extrait lu en boucle (`-stream_loop -1`) ; crédit
  `Musique : "Titre" – Kevin MacLeod (incompetech.com), CC BY 4.0` dans chaque légende (Mon agent : seulement si le Reel part, pas la photo).
  Secours : anciens fichiers Bach / Vivaldi. Test `tools/test_musiques.mjs` (tests.yml, reels.yml, monagent-post.yml ; sabotages attrapés).
  Porte commune NON modifiée. Tar Sahno (Free Music Archive) volontairement exclu (fichier pris sans compte : pas assez propre).
- **03/12/2026 — robot `voiture-post` (Ahmed : « un Reel chaque jour pour le site voiture, Instagram + Facebook, heure fixe comme Mon agent »)** :
  `tools/voiture_post.mjs` (importe carte / photo / JPEG de monagent_post.mjs), 19:20 UTC = 20h20 à Tunis (réveil Cloudflare 19:15 + 3 crons de secours qui attendent),
  bonne affaire du jour lue dans https://voiture.clicvia.com/donnees/ (annonces-accueil.json, marche.json, neuf.json), 8 à 40 % sous l'estimation, ≥ 3 semblables ;
  données de plus de 2 jours = rien publié. 3 ouvertures propres (carte-repere, plaque, photo-ville) + photo de secours « fiche » (regles-publication.json, mises.voiture),
  6 palettes, 4 polices, 20 musiques de la banque (`"voiture": true`). Garde-fou `concurrent()` (aucun nom de site d'annonces, aucune photo d'annonce).
  Facebook : page Clicvia tant que `VOITURE_FB_PAGE_ID` manque ; Instagram : seulement avec `VOITURE_IG_USER_ID` (geste d'Ahmed VO.PUB). facebook.mjs : la place
  « voiture » du tour publie maintenant les pages annonces / marche / neuf / location / pièces. Essai à blanc sur le PC : voir l'en-tête de voiture_post.mjs
  (VO_PNG_PIL=1 : le ffmpeg 6.1 du PC ne lit pas certains PNG de Chrome). Test : tools/test_voiture_post.mjs (20).
- **05/12/2026 — DESIGN.1 (§ 77, amélioration de voiture.clicvia.com reprise ici)** : raccourcis des cartes (gouvernorats, marques, leçons…) à 24 px
  à toucher (18 px avant) ; menu des catégories qui défile estompé au bout (`deborde-fin`, posée par assets/accueil.js, aussi en arabe) ; bloc
  DESIGN.1 de tools/gabarit.html ; tests DESIGN.1 de tools/test_portail.mjs (vérifiés par sabotage) ; `audit_accueils.mjs` : 0 défaut (fr, ar, en).
- **10/12/2026 — LANGUES.LIENS (Bing montrait une page d'une autre langue, vu sur Documents)** : cause = le menu de langue (`barre()`) liait déjà
  les 3 adresses mais SANS `hreflang`, aucun `content-language`, plan du site sans xhtml:link pour a-propos / confidentialite / conditions, descriptions
  des accueils de 158 à 162 caractères. Réparé dans tools/construire.py : liens vers les AUTRES langues avec `hreflang="xx" rel="alternate"`,
  `<meta http-equiv="content-language">` posé par `tete_page()`, `titre_seo()` <= 60 (70 en arabe) et `desc_seo()` <= 155 sans « … », xhtml:link
  fr/ar/en/x-default pour chaque page de texte, descriptions des accueils raccourcies ; page vidéo : tools/page_video.json raccourci (titre 57, description 145).
  Test « LANGUES.LIENS » de tools/test_portail.mjs (12 pages + vidéo + plan), vérifié par 2 sabotages (hreflang/content-language retirés, titre à 90).
  Contrôle commun : `python "outils visibilite/liens_langues.py" portail --pages 4` (projets-ahmed).

- **24/12/2026 — Reels de l'Immobilier : format « vue »** (Ahmed : « plus d'imagination, des vidéos plus attirantes, de jolies vues ») : de BEAUX BIENS (villas, salons, chambres : `tools/reels/beaux-biens.json`, Unsplash, « Photo d'illustration » ; Ahmed :
  « on n'est pas un site d'excursions » -> plus de paysages ici) en plein écran et en mouvement (`monter_vues()`, un bien nouveau toutes les 2 s), avec une devinette : 3 à 5 quartiers du moins cher au plus cher, la réponse à la fin (`scenes_vue()`).
  Une vidéo sur deux jusqu'à `VUE_ESSAIS` = 6, puis ses vues décident (porte.poids). Mise réservée à l'Immobilier (§ 59.5, règles communes) : Mon agent garde ses propres mises.
  Vues Instagram du 10 au 24/12 : Immobilier médiane 33 (liste « classement » 167, « photo » seule 14), Mon agent médiane 4 -> une jolie photo ne suffit pas, c'est la LISTE de prix qui attire.

- **24/12/2026 (soir) — Reels « UNE VIDÉO = UNE IDÉE » (Ahmed : « elles sont parfaites, c'est dans ce sens que tu dois imaginer et créer les autres » ; règle § 59.9, qui S'AJOUTE aux § 48-49 et 59)** :
  `tools/reels_idees.py` + `tools/reels/idees/<id>.html` (animation `window.seek(t)`, `commun.css|js`, scène de fin commune `fin.html`), filmées image par image par Playwright + Chrome, sons calés
  fabriqués sur place. 7 idées : alerte, filtre, nombre (validées par Ahmed), loyer, budget (vrais chiffres du jour, la ville change), vendre, prix (EXEMPLE). Le créneau du SOIR (18h20) prend une idée
  (jamais montrée d'abord, puis les vues par `porte.choisir`, repos par idée) ; aucune idée libre ou conforme = formats habituels ; le MATIN ne change pas. Porte : genre « reel-idee », mises « idee-<id> »
  réservées à l'Immobilier. Essai : Actions -> reels -> idee=<id>, essai=1. Test `tools/test_reels_idees.py` (tests.yml, reels.yml). Liste des idées : projets-ahmed `immobilier/reels idees/IDEES ET REGLES.md`.
- **25/12/2026 — Reels « idées » (Ahmed : « à chaque icône qui apparaît, elle fait ping », étiquettes de la page 3 de l'alerte muettes)** : un son à CHAQUE élément qui apparaît (`sons` d'IDEES ; test qui bloque) ; alerte et filtre avec de VRAIES vidéos (`films`, clips de 3 s dans `tools/reels/films/`, Pexels, crédit dans la légende), validé par Ahmed. Les clips sont dans le dépôt : ne jamais les télécharger par un robot (Pexels demande une vérification humaine).
- **26/12/2026 — Reels et publications Facebook EN DOUBLE (capture d'Ahmed), depuis le 15/12** : le réveil Cloudflare et l'horaire de secours attendaient dans DEUX files (`manuel` et `matin`/`soir`),
  se terminaient à la même minute et publiaient chacun avant de voir la mémoire de l'autre. Réparé : `concurrency.group` de reels.yml et facebook.yml commence par `github.event.inputs.reveil ||` (même file par
  créneau, le 2e relit la mémoire et s'arrête). Tests : test_reseaux_portail.mjs (tout workflow avec l'entrée « reveil », même futur ; vérifié par sabotage). Contrôle du jour : `doublons()` de
  tools/controle_publications.mjs (Instagram et Facebook en ligne, même début de texte le même jour = DÉFAUT « …-doubles »). Doubles déjà en ligne : LAISSÉS (décision d'Ahmed, 26/12) : ne jamais les supprimer ni le reproposer.
- **27/12/2026 — PHRASES FLASH (idée d'Ahmed et de son architecte : « vous voulez un S+2 à moins de 150 000 ? »)** : les vidéos sur les fonctions du site (alerte 15 vues, filtre 22) n'attirent pas. Idée `flash` de
  `tools/reels_idees.py` : un vrai prix qui surprend, « Ça existe. », le nombre d'annonces et 4 gouvernorats. Table `FLASH` = une entrée par DATE, seulement après le oui d'Ahmed sur la vidéo ; passe avant les autres idées ce soir-là, jamais un autre jour.
  Jamais « bonne affaire » (prix très bas = à vérifier). Porte : sujet jusqu'à 7 mots, « 150 000 » = un mot.
- **27/12/2026 — Mon agent (38 publications, 304 vues) : essai demandé par Ahmed** = reprendre des SUJETS qui ont marché chez l'Immobilier avec le style de Mon agent. Vidéo déjà faite et validée : `tools/monagent/prevus/<date>.json|.mp4|.jpg|-couverture.jpg`
  (`videoPrevue()`, mise « question-prix »), publiée à sa date à 13h20 ; refusée = publication habituelle. 28/12 : prix du m² à Tunis (1 260 vues chez l'Immobilier). Ensuite, à montrer à Ahmed : Ben Arous puis Sousse, du plus cher au moins cher.
