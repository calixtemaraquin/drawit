# Drawit — plan d'actions

> La suite, validée le 30 novembre 2026, est décrite dans [PLAN-SUITE.md](PLAN-SUITE.md).

## Feuille de route active du 28 novembre 2026

**Priorité absolue — pouvoir rouvrir demain le travail enregistré aujourd’hui.** Drawit sait déjà extraire un exercice d’un PDF, reconnaître un scan, insérer des équations et des solides, écrire dans un tableau et exporter la correction. Le parcours de référence pour les prochaines versions est celui d’une personne qui prépare un TD, le complète en cours, puis retrouve et partage sa réponse.

### Avancement au 28 novembre 2026

**Lot 1 réalisé.** Quand deux onglets modifient le même carnet, le second conserve son travail dans une copie récupérée. Drawit reconstruit un index endommagé à partir des carnets lisibles et garde l’index d’origine. Si le stockage est plein, on peut télécharger le carnet éditable. Passer en arrière-plan valide aussi le texte de la cellule active. Depuis le panneau **Feuilles**, on peut désormais supprimer le carnet ouvert et toutes ses feuilles après confirmation.

Les 25 fichiers de tests unitaires passent. Les 10 scénarios ciblés passent sous Chromium et Firefox, dont la poursuite de l’édition après un conflit, la récupération de deux carnets avec leurs images et la réouverture d’une copie exportée après saturation du stockage. Le typage, ESLint, le formatage et la compilation passent également. Les essais sous WebKit, sur tablette physique et avec de nouveaux utilisateurs restent à faire.

**Prochain ticket du lot 2.** Afficher le nom du carnet destinataire et la liste des fichiers lors d’un dépôt multiple, puis permettre de reprendre un import partiellement réussi.

### Avancement au 25 décembre 2026

**Lot 2, partie code réalisée.** Une équation agrandie garde sa taille quand on modifie sa formule. Le menu `/` suit le choix actif au clavier et s'ouvre aussi d'un bouton, au doigt comme à la souris. Un dépôt de plusieurs fichiers les ajoute tous, annonce le carnet destinataire et nomme les fichiers refusés. La feuille d'exemple et trois infobulles sont traduites.

**Lot 4 réalisé.** « Courbe de fonction » trace `y = f(x)` avec des bornes choisies et s'interrompt aux asymptotes (`src/curve.ts`).

Les 107 tests unitaires passent. Les 106 scénarios de bout en bout passent sous Chromium, et 105 sous Firefox, où l'OCR n'est volontairement pas lancé. Restent à faire : les essais avec cinq personnes, sur tablette physique et sous WebKit. Le script principal pèse 847 Ko pour un budget de 850 Ko : la prochaine nouveauté devra se charger à la demande.

### Ce que révèle la revue du code

Revue ciblée de `main` au commit `d43912c`, avec les modifications locales des raccourcis et des tableaux. Les 25 fichiers de tests unitaires passent, ainsi que le typage et ESLint. Un essai supplémentaire dans Chrome a utilisé deux onglets d’un profil de test et les fonctions de stockage de l’application. Les autres constats ci-dessous proviennent de la lecture du code. Les objectifs de temps et d’utilisabilité plus bas restent à mesurer sur le terrain.

| Priorité | Scénario et effet pour la personne | Correction et preuve attendue |
| --- | --- | --- |
| P0 · reproduit | Deux onglets lisent le même carnet. A renomme la feuille et enregistre. B renomme le carnet à partir de sa copie et enregistre. À la réouverture, le nom de feuille de A a disparu. La file d’écriture est locale à chaque onglet et l’écriture remplace le carnet entier. `src/storage.ts:304` | Comparer la révision lue à la révision stockée dans la même transaction IndexedDB. En cas de conflit, conserver la modification de B dans une copie récupérable. Rejouer les deux ordres d’écriture, y compris quand un onglet passe en arrière-plan. |
| P0 · lecture du code | Un index de bibliothèque présent mais invalide peut suivre le parcours de première ouverture. Un nouvel index est alors écrit et les anciens carnets peuvent disparaître de la liste. Une erreur générale de lecture peut aussi ouvrir une feuille vierge. `src/storage.ts:231`, `src/storage.ts:289`, `src/useDrawingCanvas.ts:167` | Distinguer première visite, erreur temporaire et index endommagé. Préserver l’index original, inventorier les carnets lisibles et proposer récupération ou export. Injecter un index invalide avec deux carnets intacts et vérifier que les deux peuvent être récupérés avec leurs images. |
| P1 · lecture du code | Le texte en cours de saisie dans une cellule vit dans le composant. Tant que la cellule garde le focus, la sauvegarde de fond lit le carnet sans ce brouillon. `src/TableCellEditor.tsx:68`, `src/useDrawingPersistence.ts:91` | Rendre le brouillon récupérable par feuille et cellule. Tester saisie → passage en arrière-plan → fermeture → reprise, puis vérifier qu’Échap abandonne bien le brouillon et que Tab produit une seule modification annulable. |
| P1 · lecture du code | Après agrandissement d’une équation sur la feuille, modifier uniquement son LaTeX remplace l’objet en recopiant sa position et sa rotation, mais omet son échelle. `src/useDrawingEquations.ts:40` | Conserver la transformation appliquée par la personne. Vérifier édition, annulation et export sur une équation étirée et tournée. Le choix explicite d’une autre taille dans l’éditeur doit rester effectif. |
| P1 · lecture du code | Déposer trois fichiers transmet uniquement le premier à l’importateur. Depuis la bibliothèque, la destination d’un PDF ou d’une image dépend du carnet déjà actif. `src/App.tsx:567`, `src/App.tsx:214` | Afficher le carnet destinataire et le nombre de fichiers avant validation. Traiter la liste dans l’ordre. Avec deux fichiers valides et un illisible, indiquer exactement lesquels ont été ajoutés et permettre de reprendre le troisième. |
| P2 · lecture du code | Dans le menu `/`, les flèches changent l’option active sans faire défiler la liste. En français, le texte initial de l’outil Texte et une ligne de l’aide restent en anglais. `src/InsertMenu.tsx:89`, `src/useDrawingCanvas.ts:268`, `src/StudioDialogs.tsx:135` | Garder l’option active visible comme dans la palette. Tester la dernière option sur un écran de 390 px et le parcours Texte → Aide en français. |

### Ordre de réalisation proposé

Les charges sont des estimations pour une personne connaissant le projet, tests compris. Chaque lot peut être livré séparément.

| Lot | Travail à livrer | Condition pour passer au suivant |
| --- | --- | --- |
| **1. Fiabilité du carnet** · 4–7 jours | Traiter les deux P0, la reprise de saisie et le cas du quota plein. Ajouter une action « Télécharger une copie » au message d’échec. Transformer l’essai à deux onglets en test de régression du dépôt. | Les deux modifications concurrentes sont récupérables. Une panne de lecture conserve la bibliothèque originale. En simulant un quota plein, on peut exporter le travail courant et le rouvrir dans un profil vierge. |
| **2. Première utilisation** · 3–5 jours | Rendre la destination d’import explicite, traiter les dépôts multiples, corriger l’échelle des équations et les deux problèmes d’interface relevés. Donner au menu d’insertion un bouton tactile visible. Utiliser les mêmes actions et libellés dans ce bouton, le menu `/` et la palette. | Au moins 4 personnes sur 5 découvrant Drawit importent un exercice, remplissent deux cellules et retrouvent leur carnet sans aide. Réussite au tactile et au clavier. Relever le premier endroit où chacune hésite. |
| **3. Préparer un TD et y revenir** · 4–7 jours | Permettre de corriger le cadre d’un exercice détecté avant insertion. Ajouter un sommaire local basé sur les exercices importés, avec titre modifiable et lien vers la feuille. Conserver les identifiants quand on renomme ou déplace les feuilles. | Un énoncé coupé sur un scan peut être récupéré avec sa figure. Dans un carnet de 30 feuilles, 4 personnes sur 5 retrouvent l’exercice demandé en moins de 15 secondes. Les liens fonctionnent après export et réimport du carnet éditable. |
| **4. Tracer une fonction dans la réponse** · 3–5 jours, après validation de l’usage | Ajouter « Courbe de fonction » dans Insertion. Réutiliser `mathExpression.ts` pour saisir une expression, choisir des bornes et insérer axes et courbe en vectoriel. Conserver l’expression pour le double-clic. | Tester `x²` avec une syntaxe explicitement indiquée dans l’éditeur, une sinusoïde, une expression invalide et `1/x`. Le tracé laisse une coupure à l’asymptote. La courbe reste modifiable après réouverture et nette dans le PDF. |

**Arbitrage produit.** La corbeille de carnets est la prochaine candidate si les essais montrent que la récupération pose encore problème. La suppression actuelle efface le carnet et programme le nettoyage des ressources (`src/storage.ts:387`). Une corbeille devra conserver les PDF et images référencés jusqu’à expiration. Si les essais montrent surtout des difficultés pour retrouver les corrections, investir d’abord dans le sommaire et la recherche des notes et cellules.

### Ce que Drawit peut reprendre d’autres applications

- **Goodnotes** permet d’ajouter une page à un sommaire nommé. Dans Drawit, l’import connaît déjà le titre de l’exercice. Créer l’entrée à ce moment-là évite de demander à l’élève de classer une seconde fois son travail. [Documentation Goodnotes](https://support.goodnotes.com/hc/en-us/articles/7353757101071-Create-and-manage-document-outlines)
- **OneNote** propose une annulation immédiate et un espace où retrouver les pages supprimées ultérieurement. Pour Drawit, la question à poser en test est « Hier, tu as supprimé le mauvais carnet. Où vas-tu le chercher aujourd’hui ? ». [Documentation Microsoft](https://support.microsoft.com/en-us/onenote/delete-a-page-in-onenote-for-windows)
- **Desmos** associe une expression à son tracé visible. Une prévisualisation pendant la saisie permettrait de vérifier les bornes et la courbe avant de les placer à côté de la réponse. [Guide Desmos](https://help.desmos.com/hc/en-us/articles/4406040715149-Getting-Started-Desmos-Graphing-Calculator)
- **W3C et Vercel** donnent des critères concrets pour l’interaction. Pour le recadrage, prévoir à la fois les poignées et des boutons pour ajuster chaque bord. Vérifier que l’élément actif reste visible au clavier, y compris quand le clavier virtuel réduit la hauteur disponible. [W3C, gestes de déplacement](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements) · [Guide de revue d’interface Vercel](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md)

### Comment décider qu’une version est prête

1. **Avant le premier lot**, chronométrer trois tâches avec cinq élèves ou enseignants, sur ordinateur et tablette selon leur usage habituel. Garder le même petit corpus pour la comparaison ultérieure — un PDF texte de 80 pages, un scan dont le cadre coupe une figure et un ancien carnet annoté. Noter temps, erreurs et recours à l’aide.
2. **À chaque version**, exécuter les tests de stockage, d’import, d’édition et d’export dans Chromium et Firefox, puis le parcours critique dans WebKit et sur une tablette réelle. Inclure le clavier AZERTY, le stylet, la reprise hors ligne et le passage d’un ancien carnet à la nouvelle version. Une perte de contenu reproductible bloque la livraison.
3. **Sur une grande feuille**, mesurer le délai entre la fin d’un trait et la prochaine interaction sur un appareil identifié. Aujourd’hui chaque validation sérialise le canevas entier (`src/useDrawingHistory.ts:48`). Mesurer 30 traits sur une feuille de 2 000 objets et viser un 95e percentile inférieur à 100 ms. Si la mesure dépasse la cible, profiler séparément sérialisation, historique et écriture avant de choisir quoi optimiser.
4. **Après chaque lot**, refaire les tâches concernées avec de nouveaux utilisateurs. Consigner le résultat et la prochaine décision dans la section d’avancement.

---

## Historique et propositions des sprints 1 à 5

Novembre 2026. Ce plan part d'une review du code (v0.4.0, commit `62c5275`). Il couvre trois sujets :

1. les corrections faites pendant la review ;
2. l'import ciblé de documents (« importer seulement l'exercice 1 du cours 1 ») ;
3. une nouvelle direction artistique inspirée de Notion, avec de la 3D là où elle sert vraiment.

Objectif produit : **importer l'exercice 1 d'un cours de 80 pages, recadré et prêt à annoter, en 3 actions et moins de 10 secondes.**

---

## 1. Review : état du projet

Le socle est sain. Tests unitaires (59), typage strict, ESLint sans avertissement, Prettier et build passent. Les 13 tests e2e de la bibliothèque, des feuilles, du PDF et des extraits passent sous Firefox. `npm audit` ne signale aucune vulnérabilité en production. PDF.js tourne avec `isEvalSupported: false`.

### Corrigé pendant la review

| Problème | Effet | Correction |
| --- | --- | --- |
| Les feuilles supprimées étaient gardées sans limite dans `deletedPages`, avec leur fond JPEG et leur PDF d'origine | Le livre et le fichier `.drawit.json` exporté grossissaient à chaque suppression, sans jamais rétrécir | Seules les 20 dernières suppressions restent restaurables (`DELETED_SHEET_LIMIT`, `rememberDeletedPage` dans `src/project.ts`). Les anciens livres sont élagués au chargement. |
| Les fichiers stockés dans IndexedDB (PDF, fonds de page, images) n'étaient jamais effacés, même après la suppression d'un livre | L'espace occupé dans le navigateur ne faisait que croître | `collectUnusedAssets()` dans `src/storage.ts` supprime les fichiers qu'aucune valeur stockée ne référence. Le nettoyage s'exécute dans une seule transaction, 5 s après le démarrage et après chaque suppression de livre. |

Tests ajoutés : 2 tests unitaires (`tests/project.test.mjs`, `tests/storage-assets.test.mjs`) et 1 test e2e (`tests/e2e/storage-cleanup.spec.mjs`). Le test e2e vérifie qu'un fichier orphelin disparaît et que le livre rouvre toujours son PDF.

### Corrigé ensuite : l'import PDF « ne faisait rien »

Quand la feuille courante contenait des objets, même entièrement effacés, l'import ajoutait le PDF à la fin du livre sans l'afficher. On restait sur une feuille d'apparence vide. Désormais, l'import ouvre toujours la première page importée. La notification propose « Back to <feuille> » pendant 6 s. Un texte en cours de saisie est validé avant le changement de feuille.

### Sprint 1 : livré

- **Sélecteur de pages** (`PdfImportDialog.tsx`, `pdfPageRange.ts`).
  - Tout PDF de plus d'une page ouvre une grille de miniatures, rendues au fil du défilement.
  - Un champ de plage (`3-5, 8`, `10-`) permet de choisir les pages, ainsi que le Maj+clic.
  - Entrée importe la sélection.
  - Un PDF de 188 pages s'ouvre ; on en importe au plus 30 pages à la fois. La taille maximale passe de 30 à 50 Mo.
- **Extraits nets** (`renderPdfRegion` dans `pdfClip.ts`). `/clip` refait le rendu de la zone depuis le PDF d'origine, jusqu'à 4× et 2 400 px. Avant, il découpait l'aperçu JPEG. La taille affichée ne change pas. Si le rendu échoue, on revient à l'ancienne découpe.
- **Sauvegarde plus légère** (`storageAssets.ts`). L'empreinte SHA-256 de chaque fichier est réutilisée d'une sauvegarde à l'autre. Les octets ne sont décodés que si le fichier manque dans IndexedDB. Avant, chaque trait ré-hachait tout le PDF.
- **Tests.**
  - 4 tests unitaires de plus (63 au total).
  - Nouveau `tests/e2e/pdf-import.spec.mjs`.
  - Les tests e2e existants valident le sélecteur via `confirmPdfPages`.
  - 144 tests e2e passent sous Chrome et Firefox. WebKit n'est pas installé ici.

### Sprint 2 : livré

- **Détection des exercices** (`exerciseDetection.ts`, code pur et testé).
  - **Titres reconnus.**
    - Mots-clés : *Exercice*, *Problème*, *Partie*, *Question*.
    - Titres numérotés (`2. Entiers signés`), retenus s'ils se distinguent du texte : plus grands, ou en gras de même taille.
    - Le niveau d'exigence est le plus strict qui trouve au moins deux titres. Les listes numérotées de code ne sont donc jamais prises pour des titres.
  - **Hiérarchie.** Un *Problème* contient ses exercices numérotés. Une reprise comme « Problème 1 - Suite » prolonge le bloc ouvert. La numérotation peut continuer ou repartir à 1.
  - **Pages.** En-têtes, pieds de page répétés, numéros de page et leurs filets sont exclus. Un exercice qui déborde sur la page suivante donne plusieurs parties.
  - **Essais réels.** Les 10 sujets et TD de `Téléchargements` sont bien découpés. Aucun faux positif sur les présentations, fiches, notes et le roman de 188 pages.
- **Images d'exercice** (`pdfExercises.ts`). Chaque partie est rendue depuis le PDF jusqu'à 3×. Les marges blanches sont rognées au pixel près. Les parties sont empilées avec un bord gauche commun.
- **Onglet « Exercises »** du sélecteur. Il s'ouvre par défaut quand des exercices sont trouvés, avec :
  - une liste hiérarchique à cocher ;
  - un aperçu recadré de l'exercice survolé ;
  - trois gabarits mémorisés : *Answer below* (feuille portrait), *Answer beside* (feuille paysage), *This sheet* (image annulable sur la feuille courante).
  - **Parcours en 3 actions** : importer le PDF, cocher l'exercice, cliquer sur *Import*.
  - Un PDF d'une seule page qui contient des exercices ouvre aussi le sélecteur.
- **`/clip`.** « Exercises on this page » présélectionne la zone d'un exercice, rognée sur l'aperçu.
- **Tests.**
  - 12 tests unitaires de plus (75 au total).
  - `tests/e2e/pdf-exercises.spec.mjs` sur un PDF généré : pied de page, exercice sur deux pages, figure.
  - 152 tests e2e passent sous Chrome et Firefox.

**Reste du sprint 2 prévu, non fait :**
- les poignées pour ajuster le cadre dans l'onglet Exercises (on peut passer par `/clip`) ;
- la commande `/ex 1` dans la palette ;
- l'option de fond Seyès ou quadrillé dans la zone de réponse ;
- l'incorporation vectorielle des énoncés à l'export PDF (aujourd'hui une image PNG nette) ;
- l'OCR des scans, prévu au sprint 5.

### Sprint 3 : livré

- **Jetons** (`appearance.css`). Bureau `#F7F7F5`, papier blanc, encre `#2C2B28`, graphite `#6B6963`, filets `#E6E4DF`. Un seul accent, le bleu encre `#2D5FD4` (`#8DB0F7` en sombre). Le thème sombre est en gris neutres chauds. Les ombres teintées ardoise sont remplacées par des ombres neutres, réservées aux calques flottants.
- **Typographie.** Public Sans Variable, intégrée à l'app : hors ligne, et dans `Drawit.html`, qui intègre maintenant les `.woff2`.
- **Bibliothèque.**
  - Barre latérale : *Rechercher* (palette, raccourci affiché), *Bibliothèque*, *Réglages*.
  - Arbre *Projets → Carnets* dépliable, qui ouvre un carnet en un clic.
  - Couvertures en pile de feuilles posées sur le bureau.
- **Studio.** Fil d'Ariane *Drawit › projet › carnet*. En-tête plus compact.
- **Interface en français** (`i18n.ts`, `locales/fr.ts`).
  - 520 textes, détection de la langue du navigateur, choix dans les Réglages.
  - Pluriels à la française, typographie française (espaces insécables, guillemets « »).
  - Raccourcis affichés en *Espace* et *Maj*.
  - Le vocabulaire passe à *carnet* plutôt que *livre*.
  - L'anglais reste la langue de repli, donc les tests e2e en anglais n'ont pas changé.
- **Accessibilité.** axe-core sans erreur WCAG 2.1 AA, en anglais et en français, en clair et en sombre. Il a relevé un défaut corrigé : le nom du bouton de recherche ne contenait pas son texte visible.
- **Captures** dans `docs/ui/`, référencées par `docs/CONCEPTION.md`.
- **Tests.**
  - 4 tests unitaires de traduction (79 au total).
  - `tests/e2e/french.spec.mjs` : langue, bascule, arbre, sélecteur et audits.
  - 158 tests e2e passent sous Chrome et Firefox.

**Choix assumés :**
- Le logo bleu marine est conservé (identité posée au commit précédent).
- La 3D décorative est écartée (voir 4.4).
- La barre d'outils reste un rail latéral : la pilule flottante et le menu `/` dans la feuille sont reportés au sprint 4.

### Sprint 4 : livré

- **Équations LaTeX** (`equations.ts`, `EquationDialog.tsx`, `useDrawingEquations.ts`).
  - **Éditeur** : `Ctrl+M` ouvre un éditeur avec aperçu en direct, barre de symboles (fraction, racine, puissance, indice, somme, intégrale, limite, vecteur, ℝ, grec…) et trois tailles. `Entrée` insère, et un double-clic modifie.
  - **Rendu** : MathJax (chargé à la demande, 1,3 Mo à part) produit des chemins vectoriels Fabric. L'export PDF les garde en vectoriel ; c'est vérifié par un test qui contrôle l'absence d'image dans le PDF.
  - **Erreurs** : une erreur TeX s'affiche (« Erreur dans la formule : Missing close brace ») et bloque l'insertion.
- **Papiers** (`paper.ts`) : uni, ligné, quadrillé 5 mm, Seyès (2 mm, 8 mm, marge rouge), millimétré, pointé. Ils sont tracés à l'échelle (le grand côté de la feuille vaut 297 mm) et visibles dans les aperçus et tous les exports. On les choisit dans le panneau Feuilles, la palette ou le menu `/`.
- **Menu `/`** (`InsertMenu.tsx`) au curseur, filtrable en français ou en anglais : équation, texte, tableau, exercice ou extrait d'un PDF, image, note, case à cocher, papiers, nouvelle feuille. L'équation s'insère à l'endroit pointé.
- **Corrigé en route** :
  - Sous Firefox, l'équation ne s'insérait pas : l'attribut `xmlns` était en double dans le SVG, ce que le lecteur XML strict refuse.
  - Le build signalait un import dynamique inutile, et la limite de taille de la version autonome a été ajustée.
- **Tests.**
  - 6 tests unitaires de papier (85 au total).
  - `tests/e2e/math.spec.mjs` : insertion, édition, erreurs, export vectoriel, menu `/`, papier persistant.
  - 164 tests e2e passent sous Chrome et Firefox.

**Choix assumés :**
- La barre d'outils reste un rail vertical flottant. Une pilule en bas entrerait en conflit avec la navigation des feuilles et la barre mobile, et masquerait le bas de la feuille où l'on écrit.
- Pas de barre contextuelle au-dessus de la sélection pour l'instant. Une équation se modifie par double-clic ou par la palette (« Modifier l'équation »).
- Les feuilles libres sans équation ni annotation restent exportées en image, comme avant : c'est un choix testé du projet.
- Le grapheur `y = f(x)`, les outils de géométrie et les blocs de code ne sont pas faits : à placer dans un sprint suivant.
- La version autonome `Drawit.html` pèse 4,9 Mo, car elle embarque MathJax.

### Sprint 5 : livré

- **Solides** (`solids.ts`, `solidObjects.ts`, `FigureDialog.tsx`) : cube, pavé droit, pyramide à base carrée, prisme droit, tétraèdre, cylindre, cône, sphère.
  - **Dessin** : perspective cavalière (45°, coefficient 0,5) ou vue libre que l'on fait pivoter en glissant. Les arêtes cachées sont calculées par la visibilité des faces et tracées en pointillés.
  - **Sommets** : on peut les nommer (ABCDEFGH pour le cube). Les noms se placent dans le plus grand angle libre.
  - **Utilisation** : un double-clic modifie la figure, et l'export PDF reste vectoriel.
- **Surfaces z = f(x, y)** : un analyseur maison (`mathExpression.ts`, sans `eval`) accepte la notation des élèves (`2x`, `xy`, `0,5x`, `cos π`). Les cellules sont dessinées de l'arrière vers l'avant et ombrées. Les surfaces trop hautes sont aplaties, et la boîte l'annonce.
- **OCR des scans** (`ocr.ts`) : tesseract.js et le modèle français compact, chargés à la demande (4,5 Mo hors pré-cache, aucun appel à un CDN).
  - Sur ton sujet `CC_blanc` scanné, il retrouve les 10 exercices en 10 s.
  - Il n'est pas disponible dans `Drawit.html`.
- **Corrigé en route** :
  - Des exercices placés en haut de page (« Exercice 1 », « Exercice 3 ») étaient pris pour un en-tête répété et ignorés.
  - Le sélecteur attendait la recherche d'exercices sur toutes les pages avant de s'ouvrir. Il s'ouvre maintenant tout de suite et la recherche tourne en arrière-plan, sans décaler la mise en page.
  - Les curseurs de la vue libre avaient perdu leur rail.
- **Tests.**
  - 11 tests unitaires de plus (96 au total).
  - `tests/e2e/figures.spec.mjs` et `tests/e2e/ocr.spec.mjs` (scan généré, aucune requête externe).
  - 171 tests e2e passent. L'OCR n'est testé que dans Chromium, car il occupe un cœur pendant 20 s ; il a été vérifié à la main dans Firefox.

**Choix assumés :**
- **Pas de three.js.** La vue 3D est une projection orthographique calculée dans Drawit. L'aperçu correspond exactement au dessin inséré. Le bundle principal ne gagne que 21 Ko (802 → 823 Ko) pour les solides et l'analyseur. L'OCR et MathJax restent chargés à part.
- **Pas encore faits :** les molécules, le grapheur `y = f(x)` (l'analyseur est prêt), les outils de géométrie, les blocs de code et les poignées d'ajustement du cadre d'un exercice.

### Relevé, à arbitrer (non corrigé)

- **« Importer » depuis la bibliothèque ajoute le fichier au dernier livre ouvert**, et non à un nouveau livre. Ce choix est défendable, mais il surprend. Il faut au moins l'annoncer dans la notification.
- **Interface en anglais** alors que le public visé (exercices, cours) est francophone. Toutes les chaînes sont en dur dans les composants.
- **Glisser-déposer : seul le premier fichier est pris.**
- `scripts/setup-codex.sh` n'est pas suivi par Git : à committer ou à ignorer.

---

## 2. Import ciblé de documents (priorité 1)

Le projet a déjà les briques nécessaires. `pdfPageText.ts` extrait le texte avec ses positions. `PdfClipDialog` découpe une région. `pdfClip` garde le lien vers la source, et l'action « Open clip source » permet d'y revenir. Il manque un import qui ne charge pas tout le PDF, et une détection automatique des exercices.

### Phase A — Ouvrir un PDF sans tout importer (fondation)

- Nouveau dialogue **« Importer depuis un PDF »**. Il affiche une grille de miniatures rendues à la demande, et non toutes les pages en JPEG. On coche des pages ou on tape une plage (`3-5, 8`).
- La limite de 30 pages ne s'applique plus qu'aux pages importées. Le PDF ouvert peut faire 300 pages et 100 Mo.
- Le PDF d'origine est stocké une seule fois. Le stockage est déjà adressé par contenu, ce qui garantit qu'un même PDF n'est jamais dupliqué. Les extraits suivants le réutilisent sans le réimporter.
- Fichiers : découper `readPdf` en `openPdf()` et `importPages(indices)` dans `documents.ts`. Créer `PdfImportDialog.tsx` en réutilisant `ClipPreview`.
- Tests e2e : PDF de 80 pages, import des pages 3 à 4 seulement.

### Phase B — Détecter les exercices automatiquement

1. **Titres d'exercice.** Chercher dans les lignes de texte (`PdfTextCache`) les motifs `Exercice 1`, `Exercise 2`, `Ex. 3`, `Problème`, `Partie II` et `Question 4`. Compléter par une heuristique de style : police grasse, ou corps supérieur de 15 % à la médiane de la page.
2. **Découpage.** Un exercice commence à son titre et s'arrête avant le titre suivant de même niveau. Un exercice qui déborde sur la page suivante produit deux régions, que l'on assemble.
3. **Cadre exact.** Prendre la bande verticale entre deux titres, puis rogner les marges blanches en analysant les pixels de l'aperçu. Cette méthode simple capte aussi les figures, les tableaux et les formules dessinées.
4. **Interface.** Dans le dialogue d'import, une liste latérale affiche « Exercice 1, Exercice 2… » avec un aperçu. Un clic présélectionne la région, qui reste ajustable par poignées. Le bouton « Insérer » termine l'opération.
5. **Raccourcis.** Dans la palette `Ctrl+K` : `/ex 1` ou « Exercice 2 de cours1.pdf » insère directement l'exercice. On peut aussi glisser un PDF en maintenant `Alt` pour ouvrir le dialogue au lieu de tout importer.
6. **PDF scannés (sans texte).** OCR avec `tesseract.js` (langues `fra` et `eng`), chargé à la demande seulement. À défaut, découpage par blocs de blanc.

Tests unitaires : la détection et la segmentation sont des fonctions pures, testables sur des lignes de texte fictives.

### Phase C — Recadrer et mettre en page

- **Qualité.** Refaire le rendu de la région depuis le PDF d'origine à 3× avec PDF.js, au lieu de découper le JPEG. Pour l'export PDF, `pdf-lib` peut incorporer la région en vectoriel (`embedPage` avec un cadre de découpe) : le texte de l'énoncé reste net et sélectionnable.
- **Gabarits « exercice ».** Créer une nouvelle feuille dimensionnée à partir de l'extrait, avec une zone de réponse. Deux dispositions : *énoncé en haut, réponse dessous*, ou *côte à côte* en paysage. Une option ajoute un fond Seyès ou quadrillé dans la zone de réponse.
- **Lot.** « Importer les exercices 1 à 5 » crée une feuille par exercice, nommée automatiquement (`Cours 1 · Ex. 3`).

### Phase D — Autres sources

- Glisser-déposer de plusieurs fichiers à la fois.
- Rognage automatique des marges blanches sur une capture d'écran collée (le collage d'images existe déjà).
- Un panneau **« Sources »** par projet. Il liste les PDF importés et leurs exercices détectés, pour réutiliser un cours sans le rouvrir.
- Word et PowerPoint : non pris en charge côté navigateur. Le message d'erreur doit conseiller d'exporter en PDF.

---

## 3. Outils maths, info et sciences

Ces outils sont rapides à utiliser grâce aux raccourcis et au menu `/` (voir la DA).

| Outil | Approche recommandée | Pourquoi |
| --- | --- | --- |
| Équations LaTeX (`Ctrl+M` ou `/eq`) | MathJax en sortie SVG, chargé à la demande, puis converti en chemins Fabric | Les chemins restent vectoriels à l'export PDF, sans police à embarquer. KaTeX produit du HTML, plus difficile à exporter. |
| Papiers | Seyès, quadrillé 5 mm, millimétré, pointé, en fonds de feuille imprimables | La grille actuelle est un calque d'affichage. Elle n'apparaît pas à l'export. |
| Grapheur | `y = f(x)` avec axes et graduations, rendu en `Path` | Vectoriel, modifiable, exportable |
| Géométrie | Règle, équerre, rapporteur, compas, points nommés, accroche perpendiculaire et parallèle | Le moteur de guides et d'accroche existe déjà (`alignment.ts`). |
| Code | Bloc de code coloré avec Shiki, chargé à la demande | L'export PDF actuel rastérise le texte stylé : à prévoir. |
| Solides 3D | Voir la section 4.4 | |

---

## 4. Nouvelle direction artistique « type Notion »

### 4.1 Principes

Notion se distingue par **le contenu d'abord et une interface qui s'efface**. Les éléments ne sont ni néons ni glassmorphiques.

- **Neutres chauds au lieu du bleu ardoise.** Repères d'inspiration : fond `#FFFFFF`, barre latérale `#F7F7F5`, encre `#37352F`, bordures `rgba(55,53,47,.09)`. En sombre : `#191919` et `#202020`, des gris neutres non teintés de bleu.
- **Un seul accent**, utilisé avec parcimonie (bleu de type `#2383E2`). Une palette de 9 couleurs douces (gris, brun, orange, jaune, vert, bleu, violet, rose, rouge) sert à la fois aux étiquettes de livres et aux couleurs d'annotation par défaut.
- **Typographie.** Inter Variable, auto-hébergée avec `@fontsource-variable/inter` pour rester hors ligne. Corps de 14 px pour l'interface et de 16 px pour le contenu. On peut choisir Défaut, Serif ou Mono pour les textes de feuille, comme dans Notion.
- **Rayons de 6 à 8 px et ombres réservées aux calques flottants** (menus, palette, barre d'outils). Les états de survol restent gris très légers.
- **Mouvement** : 150 à 200 ms en ease-out, en respectant `prefers-reduced-motion`.

### 4.2 Écrans

- **Bibliothèque comme un espace de travail.** Barre latérale repliable en arbre *Projets → Livres → Feuilles*, avec `+` et `…` au survol et un glisser-déposer pour ranger. Chaque livre a une icône (emoji ou Lucide) et une couverture, comme une page Notion.
- **En-tête.** Fil d'Ariane `Projet / Livre / Feuille`. Exporter et Présenter à droite. État de sauvegarde discret.
- **Studio.**
  - Barre d'outils flottante en pilule, en bas au centre.
  - Barre de propriétés contextuelle au-dessus de la sélection.
  - Panneau de réglages masqué par défaut.
- **Menu `/` dans la feuille.** Taper `/` à l'endroit du curseur ouvre l'insertion : équation, tableau, exercice PDF, graphique, solide 3D, papier. La palette gère déjà `/clip`. Il s'agit de la généraliser et de l'ancrer au curseur.
- **Langue.** Interface en français, avec l'anglais en option. Extraire les chaînes dans un dictionnaire, sans bibliothèque lourde.

### 4.3 Méthode

1. Commencer par les jetons, puisque `appearance.css` centralise déjà les couleurs. Changer la palette, la police, les rayons et les ombres d'un coup.
2. Migrer les écrans un par un : Bibliothèque, puis en-tête, barre d'outils, dialogues et mobile.
3. Pour chaque passe, faire des captures avant et après à 1280 px et 390 px, en clair et en sombre, comme le fait déjà `docs/CONCEPTION.md`. Lancer aussi un audit d'accessibilité (`axe-core` est déjà en dépendance).

### 4.4 La 3D : où elle a sa place

Recommandation : **pas de 3D dans l'interface.** Elle contredit la sobriété visée. La 3D sert en revanche le contenu :

- **Solides et surfaces pour les maths et les sciences.**
  - Bibliothèque de solides : cube, pavé, pyramide, prisme, cylindre, cône, sphère, tétraèdre.
  - Surfaces `z = f(x, y)`.
  - Molécules simples.
  - On les fait pivoter dans une petite vue 3D, puis on les **aplatit en dessin vectoriel** sur la feuille, avec les arêtes cachées en pointillés.
- **Perspective cavalière.** La convention du secondaire français (45°, coefficient 0,5) se calcule en 2D, sans WebGL : c'est le gain le plus rapide.
- **Pile technique.** `three`, `@react-three/fiber` et `@react-three/drei`, dans un bloc chargé avec `React.lazy`. Utiliser `frameloop="demand"` (rendu seulement quand la vue change) et libérer les géométries à la fermeture. Le bundle principal fait déjà 720 Ko : la 3D ne doit jamais y entrer.
- **Option décorative** : au plus une petite illustration 3D sur la bibliothèque vide, chargée à la demande. Elle doit avoir un repli statique et respecter `prefers-reduced-motion`.

---

## 5. Skills, plugins et agents à utiliser

### Déjà disponibles dans Claude Code

- **`frontend-design`** : direction artistique, typographie, éviter l'aspect « gabarit ». À utiliser pour la passe DA.
- **`/code-review`, `/simplify` et `/security-review`** : review avant chaque fusion.
- **`run` et le navigateur intégré** : lancer Drawit et faire les captures avant et après.

### Plugins à installer (annuaire Anthropic)

| Plugin | Usage pour Drawit |
| --- | --- |
| **Design** (Anthropic) | `design-system` pour les jetons, `ux-copy` pour les textes FR, `accessibility-review` et `design-critique` |
| **UI Design Review** (UXKIN, communauté) | Review des écrans rendus sur mobile et desktop, puis corrections dans le style de l'app |
| **audit-suite** (Orbit, communauté) | Inclut `web-animation-design`, `make-interfaces-feel-better` et `vercel-react-best-practices` |
| **Figma** (officiel) | Seulement si tu maquettes d'abord dans Figma : `figma-design-to-code`, `figma-generate-library` |

Pour la 3D, il existe des skills communautaires (`r3f-best-practices`, `r3f-performance`). Lis leur source avant de les installer.

### Agents personnalisés proposés (`.claude/agents/`)

- **`pdf-import`** : spécialiste de PDF.js et pdf-lib, qui connaît `documents.ts`, `pdfPageText.ts` et `pdfExport.ts`. Il porte les phases A à C.
- **`ui-review`** : il fait les captures des 8 vues de `CONCEPTION.md`, lance axe-core et compare avec les principes de la section 4.1.
- **`e2e`** : il lance les tests Playwright ciblés par fichier modifié et résume les échecs.

---

## 6. Ordre de réalisation

| Sprint | Contenu | Critère de fin |
| --- | --- | --- |
| 1 | Phase A (import sélectif) et rendu net des extraits | Importer les pages 3 et 4 d'un PDF de 80 pages. L'extrait reste net à un zoom de 200 %. |
| 2 | Phases B et C (détection d'exercices, rognage, gabarits) | « Exercice 1 » détecté et inséré en 3 actions sur trois cours réels |
| 3 | DA : jetons, bibliothèque en arbre, en-tête, interface en français | Captures avant et après validées, axe-core sans erreur |
| 4 | Studio : barre flottante, menu `/`, équations LaTeX, papiers | `Ctrl+M`, saisie de la formule et `Entrée` insèrent une équation vectorielle à l'export PDF |
| 5 | Solides (cavalière puis 3D chargée à la demande), OCR des scans | Bundle principal inchangé. Solide exporté en vectoriel. |

Chaque sprint ajoute ses tests unitaires et e2e. Il se termine par `npm test`, `tsc -b`, `lint`, `format:check` et `build`.
