# Drawit

Un carnet de dessin local : une feuille blanche couvrant la fenêtre, quelques outils flottants et aucune barre latérale. React, TypeScript, Fabric.js et Vite, sans compte ni serveur de données.

Ouvrir **`dist/Drawit.html`** dans un navigateur pour utiliser la version autonome. Aucun serveur n'est nécessaire. La sauvegarde locale dépend du navigateur ; télécharger le projet permet de garder une copie indépendante.

## Développement

Node.js 20.19+ ou 22.12+ et npm sont nécessaires.

```sh
npm install
npm run dev
```

Ouvrir l'adresse affichée dans le terminal. Pour compiler :

```sh
npm run build
```

Cette commande vérifie TypeScript, construit `dist/` et génère le fichier autonome `dist/Drawit.html`. Il faut le reconstruire après une modification du code.

## Utilisation

Le crayon noir est actif dès l'ouverture. Toute la fenêtre est du papier blanc ; aucun dessin d'exemple n'est ajouté. La petite barre du haut contient les outils et le bouton de couleur/épaisseur. Les commandes de feuille se trouvent en bas à gauche, le zoom en bas à droite. Les réglages et la liste des feuilles ne s'ouvrent qu'à la demande.

| Action | Raccourci |
| --- | --- |
| Nouvelle feuille en conservant la précédente | Ctrl + Entrée |
| Feuille précédente / suivante | Alt + ↑ / ↓ |
| Supprimer la feuille avec une animation | Ctrl + Maj + Retour arrière |
| Annuler ou récupérer la feuille juste supprimée | Ctrl + Z |
| Rétablir un tracé | Ctrl + Maj + Z |
| Déplacer la vue | Espace + glisser, ou H |
| Zoomer autour du pointeur | Molette |
| Recentrer | 0 |
| Masquer / afficher les commandes depuis le dessin | Tab |
| Crayon / sélection / gomme d'objets | B / V / E |
| Rectangle / ellipse / texte | R / O / T |
| Dupliquer la sélection | Ctrl + D |
| Télécharger le projet | Ctrl + S |

Sur Mac, utiliser ⌘ à la place de Ctrl. Les raccourcis de feuille sont désactivés pendant la saisie de texte. Les boutons restent accessibles pour les mêmes actions.

Les flèches du bas changent de feuille ; cliquer sur le nom ouvre leur liste. La suppression retire la feuille du carnet et joue une animation courte, désactivée si le système demande de réduire les mouvements. Si c'était la dernière feuille, une feuille vide la remplace. Le bouton « Récupérer » du message ou le menu des feuilles restaure la dernière feuille supprimée. Cette récupération reste possible après rechargement et via un fichier de projet téléchargé.

Le menu « … » en haut à droite donne accès à l'import d'image, aux fichiers de projet, à l'export PNG, au quadrillage et à l'aide. Le bouton voisin active le plein écran du navigateur. Double-cliquer sur un texte pour le modifier ; sélectionner un objet pour accéder à sa couleur, son opacité, sa duplication et son ordre dans les réglages.

## Conservation des dessins

Le carnet est sauvegardé automatiquement sur cet appareil, dans le stockage de ce navigateur, avec sa feuille active et les feuilles supprimées récupérables. Effacer les données du navigateur supprime cette copie. Les gros projets peuvent dépasser le quota local : il faut alors télécharger le projet depuis le menu.

La V1 est compatible : ses dessins sont conservés et une nouvelle feuille blanche est ouverte à la première mise à jour. Les anciens projets peuvent toujours être importés.

Le papier reste libre quand la fenêtre change de taille ou quand la vue se déplace. L'export PNG inclut l'étendue d'origine de la feuille et tous les éléments visibles, même ceux hors de la vue. La résolution est doublée pour les dessins ordinaires, puis limitée pour les très grandes surfaces. Le quadrillage et les commandes n'apparaissent pas dans l'export.

La gomme retire des objets entiers, pas des pixels. Le style plein/contour s'applique aux nouvelles formes. L'historique des tracés est limité à 60 étapes par feuille et n'est pas conservé après rechargement ; les dessins et les feuilles récupérables le sont. La version installable avec Tauri reste une étape suivante.

## Organisation

- `src/App.tsx` : commandes flottantes et menus temporaires.
- `src/useDrawing.ts` : dessin, navigation, animation, historique et exports.
- `src/project.ts` : format du carnet, récupération et compatibilité V1.
- `src/styles.css` : papier, commandes et animations.
- `docs/CONCEPTION.md` : choix d'interface.
