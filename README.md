# PharmaLED

Application web (Next.js + TypeScript) pour concevoir les motifs et animations d'un feu de pharmacie à matrice LED 16×16 (quatre matrices 8×8) et générer le fichier binaire de son **EPROM 2764** unique.

Tout fonctionne localement dans le navigateur : dessin, génération des frames, encodage et création du ZIP. Aucun serveur ni base de données n'est nécessaire.

Le format binaire est décrit dans [docs/FORMAT_BINAIRE.md](docs/FORMAT_BINAIRE.md).

---

## 1. Installation

Prérequis : **Node.js 20.9 ou plus récent** (testé avec Node 22) et npm.

```bash
npm install
npm run dev
```

Ouvrir ensuite <http://localhost:3000>.

Autres commandes :

| Commande | Rôle |
|---|---|
| `npm run build` puis `npm start` | version de production optimisée |
| `npm test` | tests automatiques du moteur d'encodage (Vitest) |
| `npm run typecheck` | vérification TypeScript |

## 2. Utilisation

L'application comporte trois onglets. Le projet est sauvegardé automatiquement dans le navigateur ; les boutons **Enregistrer / Ouvrir** permettent d'échanger un fichier `projet_pharmaled.json`.

### 2.1 Dessin & animation

1. La matrice 16×16 est affichée avec ses lignes numérotées **L1 (haut) à L16 (bas)** : l'ordre des lignes est fixé par l'application. Les lignes L1–L8 correspondent aux sorties Y0–Y7 du 74HC138 pour les deux matrices du haut, L9–L16 pour celles du bas.
2. Cliquez sur le bouton **L1…L16** d'une ligne (ou utilisez ↑ / ↓) pour la sélectionner.
3. Les autres lignes deviennent grisées et verrouillées.
4. Cliquez sur les LED de la ligne active pour les allumer / éteindre (un glisser allume ou éteint plusieurs LED d'un coup). Plusieurs LED peuvent être allumées sur une même ligne.
5. Le rendu se met à jour immédiatement, ainsi que le panneau **Octets générés** qui montre les 16 octets de la ligne mémoire contenant la ligne active.

Outils supplémentaires : tout allumer / éteindre / inverser la ligne, copier la ligne du dessus, effacer, négatif, miroirs et décalages de la frame entière, annuler / rétablir (Ctrl+Z / Ctrl+Y).

**Frames** (bandeau du bas) : nouvelle frame, dupliquer, déplacer ◀ ▶, supprimer, cliquer sur une vignette pour l'éditer. L'ordre du bandeau est l'ordre d'écriture dans l'EPROM.

**Durée** : chaque frame a un nombre de *répétitions* = nombre d'images de 128 octets qu'elle occupe (64 au total). Une répétition dure `128 / f_horloge` secondes.

**Visualiser l'animation** : le lecteur joue la séquence avec les durées réelles calculées à partir de la fréquence d'horloge (réglable dans l'onglet Export, 512 Hz par défaut).

### 2.2 Motifs prédéfinis

| Motif | Réglages |
|---|---|
| **Croix de pharmacie** | épaisseur des bras, marge, pleine ou contour, animation : statique, clignotante, battement, croissance |
| **Mot PHARMACIE** | mot modifiable, une lettre par frame, grande (10×14) ou petite (5×7) police, frame noire entre les lettres, croix finale |
| **Message défilant** | texte libre, taille, sens, pas (colonnes par frame), entrée/sortie complètes, durée par frame |

Chaque motif est prévisualisé en direct avec sa consommation mémoire. **Remplacer l'animation** ou **Ajouter à la fin** copie les frames dans l'éditeur, où elles restent modifiables. Si un motif est trop long, le bouton **Ajuster automatiquement** réduit la durée puis augmente le pas de défilement.

Police : A–Z, 0–9 et `! " # % & ' ( ) * + , - . / : ; = ? @`. Les accents sont retirés (É → E) et les caractères inconnus deviennent « ? ».

### 2.3 Export EPROM

- **Génération** : jauge de capacité (64 images) ; l'export est bloqué si l'animation dépasse 64 images.
- **Télécharger le ZIP** : `pharmaled_eprom.zip` contient `pharmaled_2764.bin` (8192 octets), un `README.txt` (format et table des images de chaque frame) et le projet `.json`.
- **Relecture du binaire** : reconstruit chaque image à partir du fichier généré (décodage inverse).
- **Contenu hexadécimal** : une image (128 octets) par page, une ligne mémoire par ligne.

Dans Proteus : propriété *Image File* de la 2764 = `pharmaled_2764.bin`.

## 3. Format binaire

Résumé (détails et exemple dans [docs/FORMAT_BINAIRE.md](docs/FORMAT_BINAIRE.md)) :

```
adresse  = F × 128 + m × 16 + j      F = image (A7–A12), m = ligne mémoire (A4–A6), j = octet (A0–A3)
colonne  = 15 − j                    ligne = (m + 1) mod 8 en haut, + 8 en bas
octet    = bit 1 vert haut, bit 4 vert bas, autres bits à 0
frame    = R images identiques       R = répétitions de la frame
```

Capacité : 64 images de 128 octets, soit par exemple 8 frames de 8 répétitions.

## 4. Architecture

```
src/
├── app/                    Next.js (App Router) : page, layout, styles
├── components/             composants d'interface réutilisables
│   ├── LedMatrixEditor     éditeur 16×16 avec sélection de ligne
│   ├── FrameTimeline       gestion des frames
│   ├── AnimationPlayer     lecteur d'animation (durées réelles)
│   ├── MatrixCanvas        rendu canvas (vignettes, aperçus)
│   ├── PatternsView        motifs prédéfinis
│   ├── ExportView          export, relecture, hexadécimal
│   └── …
├── hooks/useProject.ts     état de l'application (frames, config, annuler/rétablir)
└── lib/
    ├── matrix.ts           modèle de frame (16 lignes × 16 bits)
    ├── font.ts             police bitmap 5×7
    ├── patterns.ts         générateurs : croix, mot, défilement
    ├── encoder/            ★ MOTEUR D'ENCODAGE, indépendant de l'interface
    │   ├── encode.ts       format 2764, frames → 8192 octets, contrôle de capacité
    │   ├── decode.ts       décodage inverse (vérification)
    │   └── readme.ts       génération du README du ZIP
    ├── exporter.ts         création du ZIP (JSZip) et téléchargements
    └── project.ts          sauvegarde / chargement JSON
tests/encoder.test.ts       tests du moteur (exemple de référence, aller-retour)
```

Le dossier `src/lib/encoder` n'importe ni React ni API du navigateur : il peut être réutilisé tel quel dans un script Node. Le format est défini dans `src/lib/encoder/encode.ts`.
