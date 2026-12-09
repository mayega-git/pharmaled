/**
 * Configuration de l'encodage binaire.
 *
 * TOUT ce qui dépend du câblage réel des EPROM est regroupé ici. Pour adapter
 * le format au montage, il suffit de modifier DEFAULT_ENCODER_CONFIG (ou de
 * régler les options dans l'onglet « Export EPROM » de l'application).
 *
 * Valeurs par défaut déduites du schéma Proteus du rapport de projet
 * (projet_feu_pharmacie.pdf, page 9) — À VÉRIFIER sur le montage réel :
 *   - 74HC4040 Q0..Q2 → 74HC138 (A,B,C) ET EPROM A0..A2 : sélection de la ligne.
 *   - 74HC4040 Q3..Q11 → EPROM A3..A11 : numéro de « tranche » (8 lignes).
 *   - EPROM A12 non reliée sur le schéma → seuls 4096 octets sont parcourus.
 *   - EPROM D0..D7 → colonnes MATx_0..MATx_7 de la matrice 8×8 associée.
 *   - U3 → MAT2, U4 → MAT3, U5 → MAT1, U6 → MAT4.
 */

export type QuadrantId = "HG" | "HD" | "BG" | "BD";

export const QUADRANT_LABELS: Record<QuadrantId, string> = {
  HG: "Haut-gauche",
  HD: "Haut-droite",
  BG: "Bas-gauche",
  BD: "Bas-droite",
};

/** Ordre des bits dans un octet de données. */
export type BitOrder =
  /** D0 (bit de poids faible) = colonne la plus à gauche du quadrant. */
  | "D0_GAUCHE"
  /** D7 (bit de poids fort) = colonne la plus à gauche du quadrant. */
  | "D7_GAUCHE";

/** Correspondance entre le numéro de ligne matériel (sortie du 74HC138) et la ligne affichée. */
export type RowOrder =
  /** Ligne matérielle 0 (Y0) = ligne du haut du quadrant. */
  | "HAUT_EN_PREMIER"
  /** Ligne matérielle 0 (Y0) = ligne du bas du quadrant. */
  | "BAS_EN_PREMIER";

/** Position des bits de ligne dans l'adresse mémoire. */
export type AddressLayout =
  /** adresse = tranche × 8 + ligne (lignes sur A0..A2, comme sur le schéma). */
  | "LIGNE_BITS_BAS"
  /** adresse = ligne × nbTranches + tranche (lignes sur les bits de poids fort). */
  | "LIGNE_BITS_HAUTS";

/** Contenu des tranches non utilisées par l'animation. */
export type FillMode =
  /** Les tranches restantes sont éteintes (pause noire en fin de cycle). */
  | "ETEINT"
  /** L'animation est recopiée autant de fois qu'elle tient entière, le reste est éteint. */
  | "REPETER"
  /** La dernière frame reste affichée jusqu'à la fin de la mémoire. */
  | "DERNIERE_FRAME";

export interface EncoderConfig {
  /** Taille physique de chaque EPROM en octets (27C64 = 8192). */
  epromSize: number;
  /** Nombre de lignes d'adresse réellement pilotées par le compteur (12 → 4096 octets). */
  addressBits: number;
  /** Recopie la zone utile dans les adresses hautes non pilotées (sécurité si A12 flotte). */
  mirrorUnusedAddresses: boolean;
  /** Nombre de lignes balayées par le décodeur (74HC138 = 8). */
  rowsPerScan: number;
  /** Quadrant affiché par chaque EPROM, dans l'ordre EPROM 1, 2, 3, 4. */
  quadrantOrder: [QuadrantId, QuadrantId, QuadrantId, QuadrantId];
  /** Nom (repère du schéma) de chaque EPROM, utilisé pour nommer les fichiers. */
  epromNames: [string, string, string, string];
  bitOrder: BitOrder;
  /** true = une LED allumée correspond à un bit à 0 (sorties actives à l'état bas). */
  activeLow: boolean;
  rowOrder: RowOrder;
  addressLayout: AddressLayout;
  fillMode: FillMode;
}

export const DEFAULT_ENCODER_CONFIG: EncoderConfig = {
  epromSize: 8192,
  addressBits: 12,
  mirrorUnusedAddresses: true,
  rowsPerScan: 8,
  quadrantOrder: ["HG", "HD", "BG", "BD"],
  epromNames: ["U3", "U4", "U5", "U6"],
  bitOrder: "D0_GAUCHE",
  activeLow: false,
  rowOrder: "HAUT_EN_PREMIER",
  addressLayout: "LIGNE_BITS_BAS",
  fillMode: "REPETER",
};

export const ALL_QUADRANTS: QuadrantId[] = ["HG", "HD", "BG", "BD"];

/** Vérifie la cohérence d'une configuration ; retourne la liste des erreurs. */
export function validateConfig(cfg: EncoderConfig): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(cfg.epromSize) || cfg.epromSize <= 0)
    errors.push("La taille d'EPROM doit être un entier positif.");
  if ((cfg.epromSize & (cfg.epromSize - 1)) !== 0)
    errors.push("La taille d'EPROM doit être une puissance de 2.");
  const maxBits = Math.log2(cfg.epromSize);
  if (!Number.isInteger(cfg.addressBits) || cfg.addressBits < 3 || cfg.addressBits > maxBits)
    errors.push(`Le nombre de bits d'adresse utilisés doit être compris entre 3 et ${maxBits}.`);
  if (cfg.rowsPerScan !== 8) errors.push("Le balayage doit porter sur 8 lignes (quadrants 8×8).");
  if (new Set(cfg.quadrantOrder).size !== 4)
    errors.push("Chaque quadrant doit être affecté à exactement une EPROM.");
  return errors;
}
