# Musiques des Reels (PUB.3, 01/12/2026)

**Règle d'Ahmed** : les visiteurs fermaient les vidéos parce que c'était toujours la même musique. On change de musique le plus possible ;
la musique qui fait le PLUS DE VUES est gardée pour les publications suivantes ; quand elle n'a plus d'effet (vues en baisse), on passe à une
autre, etc. Jamais de musique connue ni protégée par des droits.

## Ce qu'il y a ici
- `<id>.mp3` : extraits de 25 s (volume réglé, fondus), 96 kb/s. 35 morceaux de **Kevin MacLeod (incompetech.com)**, licence
  **Creative Commons Attribution 4.0 (CC BY 4.0)** : utilisation libre, même commerciale, à condition de CITER le titre, l'auteur et la licence.
- `musiques.json` : la liste (id, titre, auteur, licence, crédit à afficher, fichier, style, ambiance, `immobilier` / `monagent` = sites
  qui peuvent l'utiliser, adresse d'origine).
- `preuves/<id>.txt` : preuve de la licence (fiche du catalogue incompetech, extrait de la FAQ, date de vérification).
- `musiques.mjs` : le CHOIX, commun aux deux robots (`tools/reels.py` pour l'Immobilier, `tools/monagent_post.mjs` pour Mon agent).

## Comment la musique est choisie
1. Chaque publication note sa musique (`musique`) dans la mémoire commune `donnees/reseaux/` ; le robot `stats-reseaux` (chaque lundi)
   recopie les vues de chaque publication dans `vues.json`, avec sa musique.
2. Poids d'une musique = médiane de ses vues ÷ médiane du site, sur 60 jours (fonction `poids` de la porte commune). Une musique pas
   encore essayée garde le poids 1 : elle a sa chance. Si ses 2 dernières publications sont sous la médiane du site, elle n'a
   « plus d'effet » : poids 0,3.
3. La MEILLEURE (poids le plus fort, au-dessus de la médiane, encore efficace) est gardée, mais jamais plus de 3 fois de suite.
4. Sinon : tirage selon les poids, jamais la musique de la publication précédente, ni une des 5 dernières, ni celle que l'autre site
   (Immobilier / Mon agent) a prise le même jour (personne ne doit faire le lien entre les deux sites).
5. Banque absente ou erreur : l'ancienne musique (Bach pour l'Immobilier, Vivaldi pour Mon agent, domaine public).

## Crédit obligatoire (CC BY 4.0)
Chaque légende de Reel porte la ligne : `Musique : "Titre" – Kevin MacLeod (incompetech.com), CC BY 4.0`.

## Ajouter une musique
Seulement une licence libre vérifiée (CC0 ou CC BY), jamais une musique d'un site sans licence claire ni un morceau connu. Ajouter le
fichier (25 s), sa preuve et une ligne dans `musiques.json` (crédit au même format), puis `node tools/test_musiques.mjs`.
