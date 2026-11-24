# Drawit

Un atelier de dessin et d’annotation local. Un crayon naturel, une gomme précise et des documents sur lesquels poser ses idées. React, TypeScript, Fabric.js et Vite, sans compte ni serveur de données.

## Démarrer

Node.js 20.19+ ou 22.12+ et npm sont nécessaires.

```sh
npm install
npm run dev
```

Pour vérifier et construire l’application :

```sh
npm test
npm run build
```

La compilation produit deux versions :

- `dist/index.html` : application à servir via HTTP, avec les bibliothèques PDF chargées à la demande.
- `dist/Drawit.html` : fichier autonome à ouvrir directement dans un navigateur, utilisable sans connexion. Il contient aussi le moteur PDF.

`npm run preview` permet d’ouvrir la version compilée. Après un changement de code, reconstruire le fichier autonome.

## Dessiner

La barre verticale à gauche rassemble la sélection, le déplacement, le crayon, le surligneur, la gomme, les formes, le texte et les tableaux. Les réglages de l’outil sont repliés au départ ; le dernier bouton de la barre les affiche ou les masque. Sur petit écran, les réglages ouverts passent en bas et défilent horizontalement. Tous les outils de dessin ont des icônes colorées ; le crayon et la gomme s’inspirent des objets réels.

Le crayon produit un contour lissé avec une épaisseur légèrement variable. Le réglage **Lissage** permet de privilégier un geste direct ou plus doux. La pression réelle est utilisée pour les événements de stylet ; à la souris, elle est simulée. Les événements regroupés par le navigateur sont récupérés, et l’aperçu est dessiné au rythme des images sans mise à jour React à chaque mouvement. Le surligneur utilise une largeur constante et une opacité de 30 %.

La **gomme** efface des portions des objets, de 4 à 120 pixels. Son cercle suit le zoom. Une trace bleue discrète montre le passage de la gomme pendant le geste ; l’effacement est appliqué au relâchement, en une seule opération pour garder le déplacement fluide. Les zones effacées restent attachées à l’objet lorsqu’il est déplacé ou redimensionné, et sont conservées dans l’historique, les projets et les exports. Les images importées comme objets peuvent aussi être gommées. Le fond d’un PDF reste protégé.

Le **trait assisté**, désactivé au départ, reconnaît les lignes approximativement droites et les rectangles au relâchement du crayon. Il rapproche les lignes presque horizontales ou verticales de leur axe. C’est une reconnaissance géométrique locale, sans modèle d’IA ni appel réseau. Les courbes, petits gestes et écritures restent libres. Le bouton **Tableau** crée aussi une grille de 1 à 12 lignes et de 1 à 8 colonnes, déplaçable et redimensionnable. Sélectionnez le tableau puis **Edit cells** pour saisir chaque cellule ; les textes restent dans le groupe quand vous déplacez ou redimensionnez le tableau.

## Accueil, projets, livres et feuilles

Drawit s’ouvre sur **Library**. Créez un projet avec **New project**, puis ajoutez des livres avec **New book**. Cliquez sur une couverture pour ouvrir son livre. Chaque livre contient ses propres feuilles, dessins et documents. Vous pouvez renommer les projets et les livres, changer de livre depuis **Project books**, et supprimer un livre après confirmation. Un projet vide peut aussi être supprimé. Le livre ouvert se renomme dans l’en-tête. Pour nommer une feuille, ouvrez **Sheets** en bas puis modifiez **Sheet name**. Les feuilles restent indépendantes et leur ordre est conservé.

Une feuille d’exemple peut être ajoutée depuis une feuille vide. Elle conserve toutes les feuilles existantes.

## Annoter un document

**Import** ou un glisser-déposer accepte les PDF, PNG, JPEG, WebP, SVG et les projets `.drawit.json`.

- Les PDF sont ajoutés au carnet, avec une feuille par page. Limites : 30 Mo et 30 pages. Les documents protégés par mot de passe doivent être déverrouillés au préalable.
- Les pages PDF sont converties localement en images, avec une définition plafonnée à 1 800 pixels sur leur plus grand côté. Elles ne deviennent pas des objets sélectionnables : seuls les annotations et dessins sont modifiables.
- Les images sont ajoutées comme objets à la feuille active. Limite : 15 Mo.
- L’ouverture d’un fichier Drawit l’ajoute comme nouveau livre au projet courant et l’ouvre. Limite d’import : 100 Mo.

Le menu **Export** propose le carnet entier en PDF, la feuille courante en PNG et le projet modifiable Drawit. Le PDF exporté est aplati en images : le texte du document d’origine n’y est pas sélectionnable et les annotations ne sont pas des commentaires PDF éditables. Gardez le projet Drawit pour continuer à les modifier. Les exports de pages PDF respectent les bords de la page ; ceux des feuilles libres incluent les objets hors de la vue.

L’annotation d’une page web en place via une extension de navigateur ne fait pas partie de cette version. Pour annoter un contenu web, importez une capture ou un PDF enregistré depuis le navigateur.

## Raccourcis

| Action | Raccourci |
| --- | --- |
| Crayon / gomme / surligneur | B / E / M |
| Sélection / déplacement | V / H |
| Rectangle / ellipse / texte | R / O / T |
| Taille de gomme | [ / ] |
| Annuler / rétablir | Ctrl Z / Ctrl Maj Z |
| Nouvelle feuille | Ctrl Entrée |
| Feuille précédente / suivante | Alt ↑ / Alt ↓ |
| Supprimer la feuille | Ctrl Maj Retour arrière |
| Récupérer la feuille juste supprimée | Ctrl Z |
| Déplacer la vue | Espace + glisser |
| Zoomer autour du pointeur | Molette |
| Recentrer / masquer les commandes | 0 / Tab depuis le dessin |
| Dupliquer la sélection / télécharger le projet | Ctrl D / Ctrl S |
| Aide | ? |

Sur Mac, utiliser ⌘ à la place de Ctrl. Les raccourcis sont suspendus pendant la saisie. Double-cliquer sur un texte pour le modifier.

## Conservation

Les projets, livres, documents et feuilles supprimées récupérables sont enregistrés dans **IndexedDB**, sur cet appareil et pour cette adresse de l’application. Les anciens carnets sont repris automatiquement : chacun devient un projet contenant un livre, sans déplacer ses données. L’historique des dessins est limité à 60 étapes par feuille et reste en mémoire jusqu’au rechargement.

Le stockage dépend du navigateur, de son quota et de l’adresse utilisée. Effacer les données du navigateur efface cette copie. Le fichier de projet téléchargé constitue une copie indépendante. Un échec de sauvegarde est indiqué dans l’en-tête. Les fichiers autonomes peuvent bénéficier de règles de stockage différentes selon le navigateur.

## Organisation

- `src/LibraryHome.tsx` et `src/home.css` : accueil et navigation entre projets et livres.
- `src/App.tsx` et `src/styles.css` : atelier, outils, réglages et disposition mobile.
- `src/useDrawing.ts` : coordination du canevas, des feuilles, de l’historique et des commandes.
- `src/brushes.ts` : aperçu du crayon, pression, événements regroupés et masques de gomme.
- `src/strokes.ts` : contours du crayon et reconnaissance géométrique.
- `src/documents.ts` : chargement des pages, import PDF et rendu des exports.
- `src/project.ts` et `src/storage.ts` : format, compatibilité et persistance locale.
- `tests/` : reconnaissance, contours, compatibilité et validation des projets.
- `docs/CONCEPTION.md` : choix de conception et limites de cette version.

Le contour du crayon s’appuie sur [perfect-freehand](https://github.com/steveruizok/perfect-freehand), la lecture des PDF sur [PDF.js](https://mozilla.github.io/pdf.js/) et l’écriture sur [pdf-lib](https://pdf-lib.js.org/).
