# ah6259.github.io — site racine

- Page d'accueil qui présente tous les sites.
- `robots.txt` COMMUN à tous les sites (les robots ne lisent que celui de la racine) : moteurs de recherche autorisés,
  robots d'IA et aspirateurs interdits, page de relecture du code de la route exclue, sitemaps de tous les sites.
- Fichier de vérification Google Search Console (propriété « préfixe d'URL » https://ah6259.github.io/ = tous les sites).

Ajouter un nouveau site : une ligne dans la liste `SITES` de `tools/construire.py` (puis `python tools/construire.py`, jamais
index.html à la main : voir « Trois langues » plus bas) + une ligne `Sitemap:` dans robots.txt + `SITES`/`TOUR` de `tools/facebook.mjs`
+ la liste `SITES` de `tools/indexnow.mjs`.
The Message (islam, multilingue ; nom unique dans toutes les langues depuis le 12/10/2026) : carte ajoutée le 11/10/2026 (thème « Religion et patrimoine ») ; depuis le 12/10/2026 son adresse est
https://message.clicvia.com/ (dépôt sur un autre compte GitHub : lemessagelemessage8-lab) ; icône `assets/sites/le-message.svg`.

- Statistiques **GoatCounter** (anonymes, sans cookies) : compteur partagé `https://prix-eaux-tunisie.goatcounter.com`
  (chaque site est séparé par son chemin). CSP : `script-src https://gc.zgo.at` seulement, `connect-src` / `img-src` + le compteur.
- Image d'aperçu `og-image-v2.jpg` (11/10/2026 : adresse clicvia.com, « 17 services », l'immobilier en tête ; 1200 × 630, JPEG < 250 Ko,
  sinon WhatsApp n'affiche qu'une petite vignette) : modèle `tools/og-image.html`, capture Chrome sans écran puis `convert` en JPEG.
  Si on la change : **nouveau nom** (`og-image-v2.jpg`), WhatsApp/Facebook gardent l'ancienne en cache.

- **Vidéo de présentation** (06/10/2026) : `assets/video/presentation.mp4` (1080 × 1920, vraies captures de chaque site et annuaire ;
  musique de fond : J. S. Bach, Aria des Variations Goldberg, enregistrement Musopen, CC0) + couverture et aperçu 1200 × 630.
  Page **`video/`** (lecteur, bouton « Ouvrir le site », Partager ; og:video / og:image) fabriquée par `node tools/page_video.mjs`
  à partir de index.html (à relancer si index.html change). Bouton « Partager » (en haut de l'accueil, `assets/portail.js`) : envoie
  le lien de la page vidéo + l'adresse du portail. CSP : `script-src 'self'` ajouté pour ce fichier, `media-src 'self'`.
  Test : `node tools/test_video.mjs` (robot `tests.yml`). Pour refaire la vidéo : `python fabriquer.py portail` dans le dossier
  PRIVÉ du PC `videos (outil)/`.

- **Adresse depuis le 11/10/2026 : https://clicvia.com/** (fichier CNAME ; Cloudflare : `@` et `www` en CNAME → ah6259.github.io, nuage gris). Les 16 sites ont chacun leur sous-domaine (fichier CNAME propre), ils ne bougent pas avec le portail. Logos des sites copiés dans assets/sites/.

- **Visibilité Google (12/10/2026, règle commune § 8)** : liens vers nos autres sites en `https://<site>.clicvia.com/` (jamais `ah6259.github.io`), lien « Tous nos services » → https://clicvia.com/ dans le pied de page, `robots.txt` avec ligne Sitemap, `sitemap.xml` daté, JSON-LD sur l'accueil, clé IndexNow `377f054ba9c5ed40d6796adc8d87d1e8.txt` à la racine (ne pas supprimer : robot `indexnow` du portail). Contrôle : `node "outils visibilite/controle.mjs"` (dépôt projets-ahmed). Sitemap envoyé dans Search Console par Ahmed le 12/10/2026.
- **Robot `indexnow`** (`tools/indexnow.mjs`, chaque jour 14h37) : prévient Bing / Yandex des pages nouvelles de tous les sites ; nouveau site = l'ajouter à sa liste `SITES`.

- **Robot `facebook`** (`.github/workflows/facebook.yml`, `tools/facebook.mjs`) : DEUX publications par jour sur la page Facebook Clicvia depuis le 13/10/2026 (6h10 et 13h40 à Tunis), deux sites différents à tour de rôle parmi 10 (liste `TOUR` sur 7 jours : Concours — seulement ceux encore ouverts —, Immobilier 4 fois par semaine, Code de la route, Appels d'offres, Documents, Prix des Eaux, Ma voiture, Outils, Mosquées, Points d'eau ; depuis le 01/11 Tendances et depuis le 02/11 Mon agent immobilier, 4 fois sur 10 jours depuis le 09/11/2026 à la demande d'Ahmed) ; depuis le 18/10/2026, deux passages ARTICLES de plus (10h10 et 19h10 : un « rapport du mois » d'un site, Conférences comprises) ; titre et description lus sur la page, message FR + AR, lien. Autres robots : `facebook-rafraichir` (5h40, Facebook relit les pages « rapports du mois ») et `facebook-publication` (publication préparée image + texte, lancée à la main). Secrets du dépôt : `FB_PAGE_ID`, `FB_PAGE_TOKEN` (sans eux : essai, rien n'est publié). Essai : `ESSAI=1 node tools/facebook.mjs`. Nouveau site : l'ajouter à `SITES` et `TOUR` de `tools/facebook.mjs`.

- **Robot `monagent-post`** (`.github/workflows/monagent-post.yml`, `tools/monagent_post.mjs`, 09/11/2026) : chaque jour à 13h20, UNE image (question d'un visiteur + réponse chiffrée de Mon agent immobilier, calculée sur les vraies annonces du site) publiée sur la page Facebook, et sur Instagram dès que Mon agent a son propre compte (secret `MONAGENT_IG_USER_ID`). Chaque publication est différente des précédentes (mise en page, couleurs, police, accroche, question, gouvernorat) et ne mentionne jamais l'Immobilier ni Clicvia. Image servie par `clicvia.com/monagent/`, mémoire `donnees/monagent-posts.json`, test `tools/test_monagent_post.mjs`. Essai : Actions → monagent-post → Run workflow (essai = 1).
- **Robot `voiture-post`** (`.github/workflows/voiture-post.yml`, `tools/voiture_post.mjs`, 03/12/2026) : chaque jour à 20h20 (heure de Tunis), UN Reel du site voiture.clicvia.com : la meilleure « bonne affaire » du jour (prix demandé, prix estimé par l'IA du site, écart, nombre d'annonces semblables) + un fait du marché (prix du neuf du même modèle, modèle le plus proposé, nombre de voitures à vendre, neuf le moins cher), lus dans les données du site. 1re image = titre avec le gouvernorat sur une carte OpenStreetMap ou une photo libre de la ville ; jamais la photo ni le texte d'une annonce, jamais le nom d'un site d'annonces. Français un jour, arabe le lendemain. Facebook (page Clicvia ou `VOITURE_FB_PAGE_ID`), Instagram dès que le site a son compte (`VOITURE_IG_USER_ID`). Photo de secours si la vidéo échoue. Image servie par `clicvia.com/voiture-post/`, mémoire `donnees/voiture-posts.json`, test `tools/test_voiture_post.mjs`. Essai : Actions → voiture-post → Run workflow (essai = 1).
- **Page Facebook Clicvia (12/10/2026)** : https://www.facebook.com/1327283777142447 — le robot `facebook` du dépôt du portail (`Ah6259.github.io`, `tools/facebook.mjs`, deux fois par jour : 6h10 et 13h40, plus les articles à 10h10 et 19h10) publie tout seul une page d'un site à son tour (titre, description et image `og:image` lus sur la page : les garder soignés). Ahmed ne publie rien à la main. Détail et dépannage : `nouveau site - procedure.md` § 4 étape 6 (dépôt projets-ahmed).

## Trois langues (13/10/2026, demande d'Ahmed)
Le portail existe en français (`/`), en arabe (`/ar/`) et en anglais (`/en/`), une adresse par langue. Les trois pages et le plan
du site sont fabriqués par `python tools/construire.py` à partir de `tools/gabarit.html` (en-tête et style) et des listes du
script (`SITES`, `THEMES`, `TEXTES`). **Ne plus modifier `index.html` à la main.** Nouveau site : une ligne dans `SITES` (nom et
description dans les 3 langues, et dans quelles langues le site existe), son icône dans `assets/sites/`, puis construire.
Tests : `node tools/test_video.mjs` et `node tools/test_portail.mjs`. `assets/langue.js` : anciens liens `/?lang=ar` → `/ar/`.

## Refonte de l'accueil (18/11/2026, demande d'Ahmed : analyse stratégique + design de niveau agence)
- Bandeau encre marine avec le motif du logo (9 cases, une dorée = « le service qu'il vous faut »), barre du haut (logo + langues)
  commune à toutes les pages (`barre()`), pied de page avec la signature « Un besoin, un site. » (`pied()`).
- **Recherche instantanée** dans les cartes (`assets/accueil.js`, mots de chaque site dans `MOTS` de construire.py, en français, arabe,
  anglais et tunisien ; accents ignorés) ; sans JavaScript elle reste cachée et toutes les cartes s'affichent.
- **9 catégories par besoin** (`THEMES`, nom court `THEMES_COURT` pour le menu, phrase `THEMES_SOUS`), dans l'ordre : logement, emploi et
  marchés publics, papiers, argent, prix, voiture, artisans, religion, recherche. Menu des catégories qui reste en haut de l'écran.
  Les sites sont triés selon l'ordre des catégories (`SITES.sort`). Grand écran : titre de la catégorie à gauche, cartes à droite.
- Feuille de style unique dans `tools/gabarit.html` (couleurs en variables, mode sombre, droite à gauche, mouvement réduit respecté).
  Après un changement de style : `python tools/construire.py`, `node tools/page_video.mjs`, de nouveau `construire.py`, puis les tests.
- Test : un repère de fonction introuvable dans le site est désormais un ÉCHEC (avant : ignoré en silence) ; recherche essayée dans jsdom.
- **23/11/2026 — « Vos projets » (parcours de vie, solution CE.5 du cercle économique)** : partie placée avant les catégories, liste `PARCOURS`
  de construire.py (logement, mariage, permis et voiture, emploi, maison au quotidien) ; chaque parcours = une partie repliée (`<details>`,
  titre + nombre d'étapes, règle § 66) avec nos sites dans l'ordre (même adresse que leur carte). Clic compté dans GoatCounter :
  `lien-site/portail-<site>` (`assets/accueil.js`) ; cachée pendant une recherche ; tout s'ouvre à l'impression. Jamais The Message,
  Mosquées ni Points d'eau (hors du cercle commercial, `HORS_CERCLE`). Tests dans `tools/test_portail.mjs`.

- **19/10/2026** : `CLAUDE.md` créé (mémoire lue automatiquement par Claude Code) ; visiteur simulé avec le contrôle des espaces (règle commune § 29), 0 anomalie.

- **25/10/2026 — page « Comment fonctionne le site ? »** (règle commune § 44) : https://clicvia.com/a-propos/ (aussi `/ar/a-propos/`, `/en/a-propos/`),
  fabriquée par `python tools/construire.py` (textes `A_PROPOS`), lien dans le pied de page. À mettre à jour à chaque modification visible ;
  le test `FONCTIONS` de `tools/test_portail.mjs` échoue si une fonction du portail n'y est pas expliquée.

- **17/11/2026 — 20 points d'Ahmed (règle commune § 58)** : pages COMMUNES à tous les sites **Confidentialité** (`/confidentialite/`, `/ar/…`,
  `/en/…`) et **Conditions d'utilisation** (`/conditions/`…), textes dans `tools/pages_legales.py`, fabriquées par `construire.py` (même gabarit
  que « Comment fonctionne le site ? »), liens dans `pied()`, dans le plan du site ; test dans `tools/test_portail.mjs`. Une donnée nouvelle
  recueillie par un site = une ligne dans pages_legales.py (3 langues). **Page 404** (`404.html` + `assets/404.js`) : cherche l'adresse sur tous
  nos sites (« Recherche de la page… ») avant « Page introuvable » ; les autres sites ont la même (`outils communs/page-404` de projets-ahmed).

## Publications sur les réseaux : porte, mémoire, vues, contrôle (29/11/2026, règle commune § 59.7, « Fait » d'Ahmed)
Tous les robots qui publient (Reels de l'Immobilier `reels.py`, Mon agent `monagent_post.mjs`, page Facebook Clicvia `facebook.mjs`,
publication préparée `facebook-publication.mjs`, et tout robot futur) passent par le module COMMUN `tools/publication-reseaux/`
(copie TELLE QUELLE de `outils communs/publication-reseaux/` du dépôt privé projets-ahmed, empreinte `porte.empreinte` ; ne jamais le modifier
ici : modifier le module puis `python3 synchroniser.py`) :
1. **Porte** (`porte.mjs`, appelée depuis Python par `porte.py`) juste avant de publier : lieu dans le titre de la 1re image (3 à 8 mots), une
   grande information par image, vraie photo créditée ou carte OpenStreetMap, aucune phrase toute faite, 2 émojis au plus, jamais la photo
   ni le lieu du jour d'un site de la même famille (Immobilier / Mon agent), mise en page propre au site, jeton durable, bonne heure du créneau.
   Règles dans `regles-publication.json` (une règle ajoutée là vaut pour tous). « Pas maintenant » (heure) = rien, sans rouge.
2. **Mémoire commune** `donnees/reseaux/memoire-*.json` (un fichier par robot / créneau : jamais de conflit git) : site, date, créneau, lieu,
   photo, mise en page, format, accroche, réseaux et ids. Mon agent n'y lit plus `donnees/reels.json`.
3. **Vues** : robot `stats-reseaux` chaque lundi -> `donnees/reseaux/vues.json` (vues de chaque publication jointes à la mémoire) et
   `resume-semaine.json` (totaux lus par le tableau de bord privé) ; les robots choisissent leurs formats avec ces vues (`porte.choisir`,
   poids de 0,5 à 2 : jamais un seul format).
4. **Contrôle du jour** : robot `controle-publications` -> `donnees/reseaux/controle.txt` (publiée ? visible de tous ?), repris dans le carnet
   des défauts de projets-ahmed.
Heures : `reels` et `facebook` sont lancés tôt (plusieurs fois par créneau) et ATTENDENT l'heure du créneau (`porte.mjs attendre`), un créneau
n'est servi qu'une fois par jour. Tests : `tools/publication-reseaux/test_porte.mjs` + `test_porte.py` (mêmes vecteurs), `tools/test_reseaux_portail.mjs`,
`tools/test_stats_reseaux.py`, `tools/test_monagent_post.mjs` (tous dans `tests.yml`).
