# Drawit — un atelier pour dessiner et annoter

## Direction visuelle

Palette : papier #ffffff, bureau #f3f5f9, encre #26324b, accent #4264e8, bordures #e2e7f0, texte secondaire #6b7890. La couleur du dessin reste indépendante de celle des commandes.

Les commandes utilisent Avenir Next lorsqu’elle est disponible, puis Segoe UI et la police sans sérif du système. Georgia apporte un contraste ponctuel dans la feuille d’accueil et l’exemple ; elle ne remplace pas les libellés des outils.

Disposition retenue : accueil avec une grille de projets, page de projet avec ses livres, puis atelier de dessin. Dans l’atelier, un rail vertical à gauche contient les outils. Les réglages sont repliés au départ ; leur bouton les ouvre à côté de la feuille. Sur mobile, les réglages ouverts passent dans une bande horizontale en bas.

```text
Accueil → Projet → Livre → Feuilles
Drawit       Livre               Mes livres  Importer  Exporter
Outil [Réglages] ┌─────────────────────────────────────────┐
  │     │     │                                         │
  │     │     │                 Feuille                 │
  │     │     │                                         │
              └─────────────────────────────────────────┘
Historique       Feuilles                    Vue et zoom
```

Les réglages s’ouvrent à la demande. Les animations répondent à une action et respectent la réduction des mouvements du système. Les icônes des outils sont des SVG locaux colorés, cohérents avec le crayon et la gomme illustrés.

## Choix fonctionnels

### Gomme partielle

Chaque geste produit un masque inversé dans les coordonnées locales des objets concernés. Le masque accompagne les transformations et reste sérialisable. Une gomme blanche aurait caché les documents ; les masques permettent de révéler le PDF sous les annotations. Un geste correspond à une étape d’historique. Les fonds PDF sont hors de la liste des objets effaçables.

### Crayon naturel et latence

Les points sont conservés dans le pinceau, hors du rendu React. Les événements de pointeur regroupés sont récupérés lorsqu’ils existent. Un seul aperçu est demandé par image. La pression du stylet ou une simulation à la souris module le contour ; le lissage reste modéré par défaut. La sauvegarde est différée après le geste. Le coût dépend encore de la longueur du trait et du nombre d’objets : il ne s’agit pas d’une garantie de latence sur tous les appareils.

### Assistance au tracé

La reconnaissance géométrique privilégie les gestes explicites : longue ligne peu déviée, contour fermé proche de quatre côtés. Elle corrige au relâchement, peut être désactivée et ne contacte aucun serveur. Elle ne reconnaît ni le contenu des cellules ni les tableaux manuscrits complexes. Le créateur de tableaux complète cette première assistance.

### Annotation intégrée

Le choix initial est l’import PDF dans l’application. Il permet un parcours complet — ouvrir, annoter, sauvegarder et exporter — dans le même carnet, avec le même historique et les mêmes outils. Une extension web demanderait un autre cycle de permissions, de distribution et de compatibilité et pourra être étudiée séparément.

Les PDF sont rasterisés localement à une définition bornée. Les pages sont ajoutées au carnet. L’export PDF réunit les fonds et annotations en images. Cette version ne conserve pas les liens, formulaires, texte sélectionnable ni commentaires du PDF source. Le projet Drawit conserve les annotations séparées et modifiables.

### Sauvegarde et chargement

IndexedDB conserve un index local des projets et des livres. Les livres des versions précédentes deviennent chacun un projet à un seul livre, sans déplacer leurs données. Chaque livre conserve ses feuilles et les fonds de documents ; ces fonds sont exclus des instantanés d’historique, afin de ne pas répéter les images PDF à chaque trait. Les changements sont écrits avant de quitter l’atelier pour éviter la perte d’un nom ou d’une feuille lors d’un rechargement immédiat. Le chargement prépare le fond avant de remplacer la feuille ; un document illisible ne doit pas détruire le dessin courant. Les bibliothèques PDF sont chargées à la demande dans la version web et embarquées dans le fichier autonome.

Les tableaux sont des groupes Fabric contenant les lignes et un texte par cellule. Le formulaire de remplissage met à jour ces textes sans détacher les cases du tableau. Les anciens tableaux dépourvus de textes peuvent aussi recevoir des cellules lors de leur première édition.

## Vérifications

Les tests de logique couvrent les lignes, rectangles, gestes à conserver libres, contours avec pression, diamètre constant de la gomme, projets historiques et métadonnées de documents.

Les scénarios navigateur contrôlent les pixels d’un rectangle avant et après effacement, annuler/rétablir, deux effacements successifs, déplacement d’un objet masqué, sauvegarde et réouverture, activation/désactivation du trait assisté, création d’un tableau, import de deux pages PDF et conservation du fond après gommage. Les fichiers PDF et projet exportés sont aussi relus. La disposition est vérifiée sur ordinateur et à 390 pixels de large, avec le réglage du lissage accessible par défilement. Un import endommagé conserve le dessin courant. Le fichier autonome est également testé sans réseau pour l’import PDF et l’export PNG.

Le parcours des carnets vérifie création, renommage de deux feuilles, saisie des quatre cellules d’un tableau, changement de carnet, réouverture et persistance après rechargement. L’édition du même tableau après rechargement et la suppression confirmée d’un carnet actif en présence d’un autre carnet sont également vérifiées. La disposition mobile ne produit pas de débordement horizontal à 390 pixels.

Le parcours de l’accueil vérifie création d’un projet, création et renommage d’un livre, ajout et renommage d’une feuille, puis rechargement immédiat. Le projet, le livre et la feuille restent accessibles après rechargement. Le rail d’outils s’ouvre avec les réglages repliés ; l’accueil mobile reste sans débordement horizontal à 390 pixels.

Le ressenti avec une tablette graphique physique et les limites de très gros carnets restent à éprouver sur les appareils d’utilisation.
