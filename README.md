# PharmaLED

Application web (Next.js + TypeScript) pour concevoir les motifs et animations d'un feu de pharmacie à matrice LED 16×16 (quatre matrices 8×8) et générer les fichiers binaires de ses **quatre EPROM 27C64**.

Tout fonctionne localement dans le navigateur : dessin, génération des frames, encodage et création du ZIP. Aucun serveur ni base de données n'est nécessaire.

> ⚠️ **Le format binaire par défaut n'a pas été validé sur le montage réel.** Il a été déduit du schéma Proteus du rapport de projet (voir [docs/FORMAT_BINAIRE.md](docs/FORMAT_BINAIRE.md)). Vérifiez la polarité, le sens des colonnes, l'ordre des lignes, la broche A12 et l'affectation EPROM ↔ matrice avant de programmer des composants. Tous ces points se règlent dans l'onglet **Export EPROM**.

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
5. Le rendu se met à jour immédiatement, ainsi que le panneau **Octets générés** qui montre la valeur exacte écrite dans chaque EPROM pour la ligne active.

Outils supplémentaires : tout allumer / éteindre / inverser la ligne, copier la ligne du dessus, effacer, négatif, miroirs et décalages de la frame entière, annuler / rétablir (Ctrl+Z / Ctrl+Y).

**Frames** (bandeau du bas) : nouvelle frame, dupliquer, déplacer ◀ ▶, supprimer, cliquer sur une vignette pour l'éditer. L'ordre du bandeau est l'ordre d'écriture dans les EPROM.

**Durée** : chaque frame a un nombre de *répétitions* = nombre de balayages complets des 8 lignes. Une répétition occupe 8 octets par EPROM et dure `8 / f_horloge` secondes.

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

- **Configuration d'encodage** : affectation EPROM ↔ quadrant, ordre des bits, polarité, ordre des lignes, organisation des adresses, nombre de bits d'adresse pilotés, recopie des adresses hautes, remplissage de la fin de mémoire.
- **Génération** : jauge de capacité ; l'export est bloqué si l'animation dépasse la mémoire adressable.
- **Télécharger le ZIP** : `pharmaled_eprom.zip` contient les 4 fichiers `.bin` (8192 octets chacun), un `README.txt` décrivant le format exact utilisé (avec la table des adresses de chaque frame) et le projet `.json`. Chaque fichier peut aussi être téléchargé séparément.
- **Relecture des binaires** : reconstruit l'image à partir des 4 fichiers générés (décodage inverse) pour vérifier ce que le montage affichera.
- **Contenu hexadécimal** : visualiseur de chaque image EPROM.

Dans Proteus : propriété *Image File* de chaque 27C64 = fichier `.bin` correspondant.

## 3. Format binaire

Résumé du format par défaut (détails, exemples et procédure de vérification dans [docs/FORMAT_BINAIRE.md](docs/FORMAT_BINAIRE.md)) :

```
adresse  = tranche × 8 + ligne          (ligne = Q0–Q2 du 74HC4040 = A0–A2)
octet    = 8 colonnes du quadrant        D0 = colonne de gauche, 1 = LED allumée
frame    = R tranches identiques         R = répétitions de la frame
zone     = 0x0000–0x0FFF parcourue (A0–A11), recopiée en 0x1000–0x1FFF (A12)
EPROM 1 = U3 = haut-gauche · EPROM 2 = U4 = haut-droite · EPROM 3 = U5 = bas-gauche · EPROM 4 = U6 = bas-droite
```

Capacité : 512 tranches de 8 lignes par EPROM, soit par exemple 16 frames de 32 répétitions.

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
│   ├── EncoderSettings     formulaire de configuration d'encodage
│   ├── ExportView          export, relecture, hexadécimal
│   └── …
├── hooks/useProject.ts     état de l'application (frames, config, annuler/rétablir)
└── lib/
    ├── matrix.ts           modèle de frame (16 lignes × 16 bits)
    ├── font.ts             police bitmap 5×7
    ├── patterns.ts         générateurs : croix, mot, défilement
    ├── encoder/            ★ MOTEUR D'ENCODAGE, indépendant de l'interface
    │   ├── config.ts       paramètres du format (à adapter au câblage)
    │   ├── encode.ts       frames → 4 images EPROM, contrôle de capacité
    │   ├── decode.ts       décodage inverse (vérification)
    │   ├── readme.ts       génération du README du ZIP
    │   └── files.ts        noms des fichiers
    ├── exporter.ts         création du ZIP (JSZip) et téléchargements
    └── project.ts          sauvegarde / chargement JSON
tests/encoder.test.ts       tests du moteur (aller-retour sur toutes les configurations)
```

Le dossier `src/lib/encoder` n'importe ni React ni API du navigateur : il peut être réutilisé tel quel dans un script Node. Pour changer le format par défaut, modifier `DEFAULT_ENCODER_CONFIG` dans `src/lib/encoder/config.ts`.
