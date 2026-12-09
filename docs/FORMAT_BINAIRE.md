# Spécification du format binaire PharmaLED

Ce document décrit le contenu des quatre fichiers `.bin` produits pour les EPROM 27C64 (8192 × 8 bits), d'abord avec la configuration par défaut, puis avec chaque option.

## 1. Ce qui a été lu sur le schéma

Source : schéma Proteus du rapport `projet_feu_pharmacie.pdf` (page 9). L'image est en basse résolution ; les points marqués « ? » sont des lectures incertaines.

| Élément | Lecture du schéma | Conséquence pour le format |
|---|---|---|
| 74HC4040 Q0, Q1, Q2 | ADR0–ADR2 → entrées A, B, C du 74HC138 **et** A0–A2 des quatre EPROM | Les 3 bits de poids faible de l'adresse = numéro de ligne |
| 74HC4040 Q3…Q11 | ADR7…ADR15 → A3…A11 des EPROM | Bits suivants = numéro de « tranche » |
| EPROM A12 (broche 2) | non reliée (?) | Seuls 4096 octets sont parcourus |
| 74HC138 Y0…Y7 (actives basses) | DEC1…DEC8 → lignes communes aux matrices | La ligne active est tirée à l'état bas |
| EPROM D0…D7 | MATx_0…MATx_7 → colonnes de la matrice | 1 octet = 8 colonnes d'une ligne d'un quadrant |
| U3, U4, U5, U6 | MAT2, MAT3, MAT1, MAT4 | Supposé : haut-gauche, haut-droite, bas-gauche, bas-droite (?) |
| Ancienne application du groupe | « Vitesse (Répétition) : 32 » | Chaque frame répétée N fois |

**Non vérifié :** la polarité réelle des colonnes (on suppose que la ligne active est à 0 et qu'une colonne à 1 allume la LED), le fait que `MATx_0` soit la colonne de gauche, que Y0 soit la ligne du haut, l'état de A12 et la position physique de MAT1–MAT4.

## 2. Format par défaut

### 2.1 Découpage en quadrants

```
          colonnes 0–7     colonnes 8–15
lignes 0–7    HG → EPROM 1 (U3)   HD → EPROM 2 (U4)
lignes 8–15   BG → EPROM 3 (U5)   BD → EPROM 4 (U6)
```
Ligne 0 = haut, colonne 0 = gauche (comme dans l'éditeur, L1 = ligne 0).

### 2.2 Octet de données

Pour une ligne `r` (0–7) d'un quadrant :

```
bit :    D7  D6  D5  D4  D3  D2  D1  D0
colonne:  7   6   5   4   3   2   1   0      (0 = gauche du quadrant)
valeur : 1 = LED allumée, 0 = éteinte (polarité active haute)
```
Exemple : colonnes 3 à 7 allumées → `0b11111000` = `0xF8`.

### 2.3 Adresses

```
adresse = (tranche << 3) | ligne_matérielle
  A2..A0  = ligne matérielle 0–7 (= sortie Y0–Y7 du 74HC138 ; Y0 = ligne du haut)
  A11..A3 = tranche 0–511
  A12     = non pilotée : la zone 0x0000–0x0FFF est recopiée en 0x1000–0x1FFF
```
Une **tranche** = 8 octets = un balayage complet des 8 lignes = 8 coups d'horloge.

### 2.4 Frames

Les frames sont écrites dans l'ordre de l'animation. Une frame de `R` répétitions occupe `R` tranches identiques consécutives (`8 × R` octets). La frame `k` commence à la tranche `Σ R_i (i < k)`.

Durée d'affichage d'une frame : `R × 8 / f_horloge`. Exemple : R = 32 à 512 Hz → 0,5 s.

Capacité : `Σ R_i ≤ 512` (4096 octets). Au-delà, l'application refuse l'export.

### 2.5 Fin de mémoire

Quand l'animation est plus courte que 512 tranches, le compteur continue jusqu'à 4095 avant de reboucler. Par défaut, l'animation est **recopiée autant de fois qu'elle tient entièrement** ; les tranches restantes sont éteintes (`0x00`). Le README du ZIP indique le nombre de copies et la durée de la pause éventuelle.

### 2.6 Exemple complet

Animation d'une frame « croix pleine, épaisseur 6 » (bras sur les lignes et colonnes 5 à 10), R = 32. Première tranche de chaque EPROM :

```
adresse   0x0000 0x0001 0x0002 0x0003 0x0004 0x0005 0x0006 0x0007
ligne       0      1      2      3      4      5      6      7
EPROM 1 HG  0xE0   0xE0   0xE0   0xE0   0xE0   0xFF   0xFF   0xFF
EPROM 2 HD  0x07   0x07   0x07   0x07   0x07   0xFF   0xFF   0xFF
EPROM 3 BG  0xFF   0xFF   0xFF   0xE0   0xE0   0xE0   0xE0   0xE0
EPROM 4 BD  0xFF   0xFF   0xFF   0x07   0x07   0x07   0x07   0x07
```
`0xE0` = `11100000` : colonnes 5, 6, 7 du quadrant gauche allumées (D0 à gauche). `0x07` = colonnes 0, 1, 2 du quadrant droit, soit les colonnes 8, 9, 10 de la matrice. Ces 8 octets sont répétés 32 fois (0x0000–0x00FF), puis l'animation est recopiée jusqu'à 0x0FFF, et la zone 0x0000–0x0FFF est recopiée en 0x1000–0x1FFF.

Les valeurs de la première tranche de chaque EPROM figurent aussi dans le `README.txt` de chaque ZIP généré.

## 3. Options (onglet Export EPROM / `src/lib/encoder/config.ts`)

| Option | Valeurs | Effet |
|---|---|---|
| `quadrantOrder` | permutation de HG, HD, BG, BD | Quadrant écrit dans l'EPROM 1, 2, 3, 4 |
| `epromNames` | texte | Repère utilisé dans le nom des fichiers |
| `bitOrder` | `D0_GAUCHE` (défaut), `D7_GAUCHE` | Sens des colonnes dans l'octet |
| `activeLow` | `false` (défaut), `true` | `true` : tous les bits inversés, une LED allumée = 0, octet vide = `0xFF` |
| `rowOrder` | `HAUT_EN_PREMIER` (défaut), `BAS_EN_PREMIER` | Ligne du quadrant affichée quand Y0 est active |
| `addressLayout` | `LIGNE_BITS_BAS` (défaut), `LIGNE_BITS_HAUTS` | `adresse = tranche × 8 + ligne` ou `adresse = ligne × N + tranche` (N = nombre de tranches) |
| `addressBits` | 10 à 13 (défaut 12) | Bits d'adresse réellement pilotés ; 13 = 8192 octets utilisables |
| `mirrorUnusedAddresses` | `true` (défaut) | Recopie la zone utile dans les adresses non pilotées |
| `fillMode` | `REPETER` (défaut), `ETEINT`, `DERNIERE_FRAME` | Contenu des tranches non utilisées |

## 4. Vérifier le format sur le montage

1. Dans l'éditeur, allumer uniquement la LED **L1, colonne 1** (coin haut-gauche), exporter et charger les 4 fichiers dans Proteus.
2. La LED doit s'allumer en haut à gauche de l'ensemble 16×16. Sinon :
   - allumée sur la **mauvaise matrice** → changer l'affectation EPROM ↔ quadrant ;
   - allumée à **droite** du bon quadrant → `bitOrder = D7_GAUCHE` ;
   - allumée en **bas** du bon quadrant → `rowOrder = BAS_EN_PREMIER` ;
   - **toutes les LED allumées sauf une** → `activeLow = true` ;
   - affichage incohérent ou partiel → vérifier le câblage des adresses (A0–A2 sur Q0–Q2, `addressLayout`, `addressBits`).
3. Recommencer avec la croix de pharmacie, puis avec le mot PHARMACIE pour valider l'ordre des frames.
