# Drawit — plan pour la suite

**Plan validé le 30 novembre 2026.** Il prolonge [PLAN-ACTIONS.md](PLAN-ACTIONS.md) : il reprend les lots 2 à 4 du plan actif et ajoute deux chantiers, l'accessibilité au sens large et une vitrine publique. Les décisions prises sont consignées à la fin.

## État des lieux

- **Le socle tient.** Les 97 tests unitaires, le typage, ESLint, Prettier et la compilation passent. Sous Chrome et Firefox, 185 tests de bout en bout sur 186 passent en 4,8 min. Le dernier, l'OCR, n'est volontairement lancé que dans Chromium.
- **Le code n'existe qu'ici.** Le dépôt n'a aucun remote : 71 commits sur un seul disque, plein à 88 % (7,2 Go libres). Rien n'est en ligne : personne ne peut essayer Drawit sans cloner le projet.
- **WebKit n'a jamais été testé**, alors que l'iPad est la tablette la plus répandue chez les élèves.
- **L'accessibilité part sur de bonnes bases.** Les audits axe-core vérifient le niveau WCAG 2.1 AA en français et en anglais, en clair et en sombre. On compte 109 `aria-label`, un focus visible et le respect de `prefers-reduced-motion`. Les feuilles se réordonnent aussi par boutons. Il reste trois points :
  - les critères WCAG 2.2 ne sont pas audités (taille des cibles, alternative au glisser, focus masqué) ;
  - certains boutons de l'atelier font 26 px (`src/studio-base.css:90`) ;
  - le canevas reste muet pour un lecteur d'écran.
- **La feuille d'exemple dessert la vitrine.** Elle montre un croquis nature, loin d'un TD. Trois de ses textes restent en anglais dans l'interface française, faute de passer par `t()` (`src/useDrawingExample.ts:52`, `:120`, `:130`).
- **Bundle principal : 833 Ko (269 Ko gzip).** MathJax, l'OCR et PDF.js restent chargés à la demande.

## Ce que « rester accessible » veut dire

1. **Facile à prendre en main.** Sans aide, une personne qui découvre Drawit importe un exercice, y répond, retrouve son carnet et l'exporte.
2. **Utilisable par tous.** WCAG 2.2 AA, clavier seul, lecteur d'écran, stylet, gauchers, troubles dys et basse vision.
3. **Ouvert à tous.** Gratuit, sans compte et hors ligne. Les données restent sur l'appareil, et l'application tourne sur un vieil ordinateur de lycée.

### Garde-fous : la définition de « terminé » pour chaque nouveauté

| Règle | Vérification |
| --- | --- |
| Chaque action se fait au clavier, au toucher et sans glisser précis | Test e2e au clavier et au toucher (WCAG 2.5.7) |
| Cibles d'au moins 24 px partout, et 44 px sur la barre mobile | Audit axe `wcag22aa` |
| Le menu `/`, la palette et le bouton tactile partagent le libellé et le raccourci de chaque action | `tests/commands.test.mjs` |
| Français et anglais complets | `tests/i18n.test.mjs` |
| Aucun appel réseau, rien de lourd dans le bundle principal | Budget vérifié en CI : 850 Ko au plus, dont 280 Ko gzip |
| Les nouveaux outils vont dans le menu `/` et la palette ; la barre d'outils ne grandit pas | Revue |
| Une perte de contenu reproductible bloque la livraison | Règle existante |

## Étapes proposées

| Étape | Contenu | Charge | Condition pour passer à la suivante |
| --- | --- | --- | --- |
| **0. Mettre à l'abri et publier** | Dépôt GitHub, intégration continue, déploiement de test | 0,5–1 j | La CI est verte. Une adresse ouvre Drawit et l'installe sur un iPad et sur une tablette Android. |
| **1. Premiers pas sans accroc** | Lot 2 du plan actif, passe WCAG 2.2, carnet de découverte | 5–8 j | Voir ci-dessous |
| **2. La vitrine** | Site, carnets d'exemple, captures automatiques, métadonnées | 4–6 j | Voir ci-dessous |
| **3. Pensé pour tous** | Canevas lisible au lecteur d'écran, réglages d'accès, lecture à voix haute | 3–5 j | Voir ci-dessous |
| **4. Retrouver et partager** | Lot 3 du plan actif, recherche, corbeille, partage natif | 6–9 j | Voir ci-dessous |
| **5. Nouvelles briques** | Courbe de fonction (lot 4), puis selon le public visé | 6–10 j | Voir ci-dessous |

Les charges sont estimées tests compris, comme dans le plan actif. L'étape 2 touche d'autres fichiers que l'étape 1 et peut avancer en parallèle. La vitrine est d'abord partagée à quelques testeurs à la fin de l'étape 2. On ne l'annonce largement qu'après l'étape 3.

### Étape 0 — Mettre à l'abri et publier (0,5 à 1 jour)

- Créer le dépôt GitHub `drawit` et y pousser l'historique. Il reste privé le temps de vérifier l'historique, puis devient public (décision 1).
- Brancher l'intégration continue GitHub Actions sur chaque push :
  - `npm ci`, tests unitaires, `tsc -b`, lint, formatage et build ;
  - Playwright sous Chromium, Firefox **et WebKit**, une première pour le projet. WebKit ne bloque pas le déploiement tant que ses premiers échecs ne sont pas corrigés ;
  - budget du bundle ;
  - `Drawit.html` publié en artefact téléchargeable.
- Déployer automatiquement `main` sur GitHub Pages, dès que le dépôt est public.
- Faire le ménage : décider du sort de `scripts/setup-codex.sh` et supprimer les anciennes archives `output/*.zip`.

### Étape 1 — Premiers pas sans accroc (5 à 8 jours)

Avant d'inviter du monde, les premiers pas doivent être fluides.

- **Lot 2 du plan actif, tel quel.** Il couvre :
  - la destination d'import explicite et le dépôt de plusieurs fichiers ;
  - l'échelle des équations ;
  - le défilement du menu `/` ;
  - le bouton tactile d'insertion.
- **Passe WCAG 2.2.**
  - Ajouter `wcag22aa` aux audits axe.
  - Agrandir les cibles de 26 px.
  - Vérifier que le clavier virtuel et la barre mobile ne masquent jamais l'élément actif (2.4.11).
  - Offrir une alternative au glisser pour le recadrage et le déplacement, avec des boutons et les flèches.
- **Carnet de découverte.** Il remplace la feuille d'exemple par un carnet court qui fait essayer les vraies forces de Drawit : un exercice importé, une équation, un tableau, un solide et le papier Seyès. Il est entièrement traduit et sert aussi de démo à la vitrine.

**Condition.** L'audit axe WCAG 2.2 AA ne trouve aucune erreur dans la bibliothèque, l'atelier et les dialogues : en français et en anglais, en clair et en sombre, à 1280 et 390 px. Le parcours clé réussit au clavier seul. Le critère du lot 2 tient aussi : 4 personnes sur 5 qui découvrent Drawit réussissent sans aide.

### Étape 2 — La vitrine (4 à 6 jours)

**Choix faits, à valider.**

- **Même dépôt.** Le site statique vit dans `site/` (HTML et CSS, presque sans JavaScript) et l'application passe sous `/app/`. Une seule CI et une seule publication.
- **Français d'abord**, l'anglais ensuite sous `/en/`.
- **Direction visuelle choisie avec le plugin awesome-design** et posée dans un `DESIGN.md`. Celui-ci prolonge l'identité actuelle au lieu de la remplacer : bureau `#f7f7f5`, encre, bleu plume `#2d5fd4`, Public Sans, D plié. Voir les trois directions plus bas.

**La page.**

1. **Accroche** avec une vraie démonstration : une vidéo muette du replay de Drawit, remplacée par une image fixe si `prefers-reduced-motion` est actif. Un bouton « Ouvrir Drawit », sans compte.
2. **Six blocs** : importer un exercice en 3 actions, écrire des maths, solides et surfaces, lire un scan, présenter, exporter en PDF vectoriel.
3. **« Tes carnets restent chez toi »** : local, hors ligne, sans compte, sans pistage.
4. **Installer** : l'application web installable, ou le fichier unique `Drawit.html`, utile sur un poste de lycée verrouillé.
5. **Galerie** de 3 carnets d'exemple, ouverts en un clic dans l'appli (`/app/?exemple=td-maths`).
6. **Pied de page** : FAQ, nouveautés, déclaration d'accessibilité et lien « Signaler un problème ».

**Outillage.**

- `npm run captures` : un script Playwright produit les captures et les vidéos à chaque version, pour le site comme pour `docs/ui/`. La vitrine ne vieillit pas.
- **Métadonnées.**
  - Une image Open Graph et une description en français.
  - Dans le manifeste, `screenshots`, `shortcuts` et `categories`, pour une fiche d'installation plus riche sur Android et dans Chrome.

**Condition.**

- Lighthouse mobile atteint au moins 95 en performance et 100 en accessibilité, et axe ne trouve aucune erreur.
- La page pèse moins de 500 Ko avant le chargement de la vidéo.
- De la page d'accueil au premier trait, il faut 2 clics.
- Trois personnes extérieures lisent la page et savent dire ce que fait Drawit.

### Étape 3 — Pensé pour tous (3 à 5 jours)

- **Un canevas lisible au lecteur d'écran.** Chaque feuille expose dans le DOM, hors de la vue, la liste ordonnée de ses objets :
  - l'énoncé importé, avec son titre ;
  - l'équation, avec sa source LaTeX ;
  - le tableau, avec ses cellules ;
  - les notes et les cases.

  Choisir un objet dans cette liste le sélectionne sur la feuille : c'est aussi une façon de sélectionner sans pointeur. La même structure nourrira la recherche de l'étape 4.
- **Réglages d'accès.**
  - Un mode gaucher, avec les réglages de l'outil à gauche.
  - Une taille d'interface à 100, 125 ou 150 %.
  - Un espacement du texte réglable (WCAG 1.4.12).
  - La police Luciole pour les textes de feuille : une police libre conçue en France pour les personnes malvoyantes.
  - Le respect de `prefers-contrast` et de `forced-colors`, le mode contraste élevé de Windows.
- **Lire l'énoncé à voix haute.** Le texte des exercices est déjà extrait, du PDF ou par OCR. La synthèse vocale du navigateur le lit avec les voix installées sur l'appareil, sans dépendance ajoutée.

**Condition.** Le parcours clé réussit avec un lecteur d'écran : Orca sous Linux, NVDA sous Windows ou VoiceOver sur iPad. Une personne gauchère et une personne qui utilise le zoom à 150 % font le parcours sans gêne.

### Étape 4 — Retrouver et partager (6 à 9 jours)

- **Lot 3 du plan actif** : ajuster le cadre d'un exercice détecté, un sommaire nourri par les imports et des identifiants de feuille stables.
- **Recherche plein texte** dans la palette : notes, cellules, textes, sources LaTeX et texte des PDF. Un résultat ouvre directement la bonne feuille.
- **Corbeille** de carnets pendant 30 jours. Les PDF et les images restent conservés jusqu'à expiration ; l'arbitrage figure déjà dans le plan actif.
- **Partager depuis la tablette** : la feuille de partage native (Web Share) envoie le PDF ou le carnet éditable.
- **« Quoi de neuf »** s'affiche après une mise à jour. Le service worker la détecte déjà (`src/usePwa.ts`).

**Condition.** Les critères du lot 3 tiennent. En plus, 4 personnes sur 5 répondent en moins de 30 s à « Hier, tu as supprimé le mauvais carnet. Où le retrouves-tu ? ».

### Étape 5 — Nouvelles briques (6 à 10 jours, selon le public visé)

| Brique | Pour qui | Approche |
| --- | --- | --- |
| Courbe de fonction `y = f(x)` (lot 4 du plan actif) | Tout le monde | `mathExpression.ts` existe déjà. Aperçu en direct, coupure aux asymptotes, tracé vectoriel. |
| Bloc de code coloré | Supérieur, informatique | Coloration chargée à la demande. L'export PDF vectoriel reste à concevoir. |
| Règle, équerre, rapporteur, compas | Collège, lycée, élèves dyspraxiques | Le moteur d'accroche existe (`alignment.ts`). Chaque outil s'utilise aussi au clavier. |
| Sauvegarde automatique dans un dossier | Personnes qui synchronisent avec leur propre cloud | API File System Access, sous Chromium seulement. Aucun serveur Drawit. |

## Écarté, et pourquoi

- **Comptes, synchronisation par un serveur Drawit, collaboration en temps réel.** Il faudrait un serveur, des coûts et des données personnelles d'élèves, ce qui contredit le « local, gratuit, sans compte ». L'export, le partage natif et la sauvegarde dans un dossier couvrent le besoin.
- **IA intégrée** (correction, explications). Elle demande des clés d'API, coûte de l'argent, traite des données de mineurs et ne fonctionne pas hors ligne.
- **Applications des stores.** L'application web installable et `Drawit.html` suffisent pour l'instant. Une fiche Microsoft Store ou Play Store, préparée avec PWABuilder, pourra suivre si la vitrine attire du monde.
- **3D décorative.** Elle a déjà été écartée (section 4.4 du plan actif).

## Trois directions visuelles pour la vitrine

Ces directions viennent de la bibliothèque awesome-design. Ce sont des inspirations : on ne reprend ni nom, ni logo, ni police propriétaire.

| Direction | Inspirations | Ce que ça donne pour Drawit | Risque |
| --- | --- | --- | --- |
| **A. Bureau d'étude** (retenue) | Intercom : fond crème, encre charbon, un seul accent. Cal.com : fragments d'interface présentés dans des cartes. | Elle prolonge l'appli : du papier sur un bureau, le bleu plume, de vraies captures en vedette. Calme, lisible, rassurante pour les enseignants et les parents. | Elle peut paraître sage : la vidéo de démonstration doit apporter l'énergie. |
| **B. Cahier vivant** | Figma, Airtable, Miro : grands aplats pastel par section | Chaque fonction prend sa couleur de surligneur. Plus joyeuse, elle parle aux élèves. | Contrastes à surveiller sur les pastels ; ton plus « marketing ». |
| **C. Atelier de précision** | Linear, Framer : fond presque noir, un seul accent | Technique, elle parle aux étudiants en informatique. | Elle contredit la métaphore du papier et accueille moins. |

## Décisions du 30 novembre 2026

1. **Le code deviendra public**, sous licence MIT, et la vitrine sera hébergée sur GitHub Pages. Pour l'instant, le dépôt reste privé. Il passera en public sur décision explicite, ce qui activera le déploiement ; d'ici là, aucune adresse en ligne.
2. **Les étudiants du supérieur d'abord.** C'est le parcours de référence du plan actif et l'usage réel des carnets actuels. À l'étape 5, la courbe de fonction et le bloc de code passent avant les outils de géométrie.
3. **Direction A, « Bureau d'étude »**, avec les teintes de surligneur de la direction B pour distinguer les sections.
   _Mise à jour du 28 décembre 2026 : l'appli adopte la direction « Page blanche » (blanc, gris clairs, boutons noirs, surligneur pour l'outil en cours), décrite dans [DESIGN.md](../DESIGN.md). Elle remplace « Trousse ». La vitrine reprendra ces jetons._
4. **On garde « Drawit » et on démarre sur l'adresse gratuite** `calixtemaraquin.github.io/drawit/`. Une recherche rapide n'a trouvé aucun homonyme direct ; le nom le plus proche est Drawboard PDF. Le domaine s'achète après vérification à l'INPI et à l'EUIPO, et **avant l'annonce publique**. Le navigateur range les carnets par domaine : changer d'adresse plus tard obligerait chacun à exporter puis réimporter ses carnets. Les testeurs en sont prévenus.

## Outils installés pour la suite

- **ponytail** (v5.3.3) garde le code au plus simple. Lancer `/ponytail-review` avant chaque fusion, et `/ponytail-audit` pour classer les priorités du dépôt.
- **awesome-design** donne accès à 84 fichiers DESIGN.md dans `~/.claude/skills/awesome-design/library/`. Il sert à l'étape 2, pour la direction visuelle et le `DESIGN.md` de la vitrine.
- **Déjà présents** : `frontend-design`, `/code-review`, `/security-review` et le navigateur intégré pour les captures.
