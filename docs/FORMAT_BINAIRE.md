# Spécification du format binaire PharmaLED

Ce document décrit le fichier `pharmaled_2764.bin` produit pour l'EPROM 2764 (8192 × 8 bits).

## 1. Le fichier

Une seule EPROM 2764 pour tout le panneau 16 × 16, et non une par matrice.

Exactement 8 192 octets, divisés en 64 images de 128 octets. L'image `F` occupe les adresses `F × 128` à `F × 128 + 127`.

Pour une image fixe, les 64 images sont identiques.

## 2. L'adresse d'un octet

```
adresse = F × 128 + m × 16 + j
          (A7..A12)  (A4..A6)  (A0..A3)
```

| Partie | Bits    | Valeurs | Signification                       |
| ------ | ------- | ------- | ----------------------------------- |
| F      | A7..A12 | 0 à 63  | numéro d'image                      |
| m      | A4..A6  | 0 à 7   | ligne mémoire                       |
| j      | A0..A3  | 0 à 15  | ordre de passage dans les registres |

Deux décalages :

- **Colonnes inversées** : colonne affichée `x = 15 − j`. L'octet `j = 0` part en premier dans les 74HC595 et finit sur la colonne de droite ; l'octet `j = 15` part en dernier et arrive sur la colonne 0, à gauche.
- **Lignes décalées d'une** : la ligne mémoire `m` s'affiche sur la ligne `y = (m + 1) mod 8` dans la moitié haute, et sur `y + 8` dans la moitié basse (le compteur passe à la ligne suivante au moment du verrouillage). Les pixels de la ligne 0 (et 8) sont donc rangés en ligne mémoire 7, ceux de la ligne 1 (et 9) en ligne mémoire 0, etc.

## 3. Le contenu d'un octet

Chaque octet commande deux pixels de la même colonne `x` : un dans la moitié haute (ligne `y`), un dans la moitié basse (ligne `y + 8`).

| Bit  | 7 | 6 | 5        | 4        | 3         | 2         | 1         | 0          |
| ---- | - | - | -------- | -------- | --------- | --------- | --------- | ---------- |
| Rôle | 0 | 0 | bleu bas | vert bas | rouge bas | bleu haut | vert haut | rouge haut |

1 = LED allumée. Le prototype n'a que des matrices vertes : seuls le bit 1 (moitié haute) et le bit 4 (moitié basse) sont écrits ; tous les autres bits valent 0.

## 4. Animation

Une frame de `R` répétitions occupe `R` images consécutives. Une passe de l'animation occupe donc `Σ R` images (au plus 64), et elle est recopiée jusqu'à remplir les 64 images. Si 64 n'est pas un multiple de `Σ R`, la dernière passe est tronquée (avertissement à l'export).

Durée d'une image : 128 coups d'horloge.

## 5. Exemple : croix pleine

Croix d'épaisseur 6 (bras sur les lignes et colonnes 5 à 10). Image 0, ligne mémoire 0 (ligne 1 en haut, ligne 9 en bas), octets `j = 0` à `15` :

```
10 10 10 10 10 12 12 12 12 12 12 10 10 10 10 10
```

`10` (bit 4) : la ligne 9 appartient à la barre horizontale, allumée sur toute la largeur. `12` (bits 4 et 1) : la ligne 1 est en plus allumée sur la barre verticale, colonnes 5 à 10.

Ligne mémoire 4 (ligne 5 en haut, ligne 13 en bas) :

```
02 02 02 02 02 12 12 12 12 12 12 02 02 02 02 02
```
