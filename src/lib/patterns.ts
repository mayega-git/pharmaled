/**
 * Générateurs de motifs prédéfinis. Ils produisent uniquement des tableaux de
 * lignes (modèle logique), indépendamment de l'interface et de l'encodage.
 */
import { MATRIX_SIZE, emptyRows, rowsFrom } from "./matrix";
import { GLYPH_HEIGHT, renderTextColumns, normalizeText } from "./font";

export interface PatternFrame {
  rows: number[];
  repeat: number;
}

/* ------------------------------------------------------------------ */
/* A. Croix de pharmacie                                               */
/* ------------------------------------------------------------------ */

export type CrossStyle = "plein" | "contour";
export type CrossAnimation = "statique" | "clignotant" | "croissance" | "battement";

export interface CrossOptions {
  /** Épaisseur des bras (2..12). */
  thickness: number;
  /** Marge entre le bout des bras et le bord (0..6). */
  margin: number;
  style: CrossStyle;
  animation: CrossAnimation;
  /** Répétitions par frame. */
  repeat: number;
}

export const DEFAULT_CROSS: CrossOptions = {
  thickness: 6,
  margin: 0,
  style: "plein",
  animation: "statique",
  repeat: 32,
};

/** Croix centrée sur la matrice 16×16. */
export function crossRows(thickness: number, margin: number, style: CrossStyle = "plein"): number[] {
  const t = Math.max(2, Math.min(12, Math.round(thickness)));
  const m = Math.max(0, Math.min(6, Math.round(margin)));
  const lo = Math.floor((MATRIX_SIZE - t) / 2);
  const hi = lo + t - 1;
  const min = m;
  const max = MATRIX_SIZE - 1 - m;
  const inside = (r: number, c: number) =>
    r >= min && r <= max && c >= min && c <= max && ((r >= lo && r <= hi) || (c >= lo && c <= hi));
  if (style === "plein") return rowsFrom(inside);
  return rowsFrom(
    (r, c) =>
      inside(r, c) &&
      (!inside(r - 1, c) || !inside(r + 1, c) || !inside(r, c - 1) || !inside(r, c + 1)),
  );
}

export function crossFrames(o: CrossOptions): PatternFrame[] {
  const main = crossRows(o.thickness, o.margin, o.style);
  switch (o.animation) {
    case "statique":
      return [{ rows: main, repeat: o.repeat }];
    case "clignotant":
      return [
        { rows: main, repeat: o.repeat },
        { rows: emptyRows(), repeat: o.repeat },
      ];
    case "battement":
      return [
        { rows: crossRows(o.thickness, o.margin, "plein"), repeat: o.repeat },
        { rows: crossRows(o.thickness, o.margin, "contour"), repeat: o.repeat },
      ];
    case "croissance": {
      // La croix grandit depuis le centre jusqu'à sa taille finale.
      const frames: PatternFrame[] = [];
      const steps = Math.max(1, Math.ceil((MATRIX_SIZE / 2 - o.margin) / 2));
      for (let i = steps; i >= 0; i--) {
        const margin = Math.min(7, o.margin + i * 2);
        const th = Math.min(o.thickness, MATRIX_SIZE - 2 * margin);
        frames.push({ rows: crossRows(Math.max(2, th), margin, o.style), repeat: o.repeat });
      }
      return frames;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Placement d'un texte dans une frame                                 */
/* ------------------------------------------------------------------ */

/** Dessine des colonnes de texte dans une frame, à partir de la colonne x0. */
export function drawColumns(columns: number[], x0: number, y0: number, height: number): number[] {
  const rows = emptyRows();
  for (let i = 0; i < columns.length; i++) {
    const c = x0 + i;
    if (c < 0 || c >= MATRIX_SIZE) continue;
    for (let y = 0; y < height; y++) {
      const r = y0 + y;
      if (r < 0 || r >= MATRIX_SIZE) continue;
      if ((columns[i] >> y) & 1) rows[r] |= 1 << c;
    }
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* B. Mot PHARMACIE lettre par lettre                                  */
/* ------------------------------------------------------------------ */

export interface WordOptions {
  word: string;
  /** Échelle des lettres : 1 = 5×7, 2 = 10×14. */
  scale: 1 | 2;
  repeat: number;
  /** Ajoute une frame vide entre chaque lettre (meilleure lisibilité des lettres doublées). */
  blankBetween: boolean;
  /** Termine la séquence par une croix de pharmacie. */
  endWithCross: boolean;
}

export const DEFAULT_WORD: WordOptions = {
  word: "PHARMACIE",
  scale: 2,
  repeat: 32,
  blankBetween: false,
  endWithCross: false,
};

export function letterRows(ch: string, scale: 1 | 2): number[] {
  const cols = renderTextColumns(ch, scale, 0);
  const h = GLYPH_HEIGHT * scale;
  const x0 = Math.floor((MATRIX_SIZE - cols.length) / 2);
  const y0 = Math.floor((MATRIX_SIZE - h) / 2);
  return drawColumns(cols, x0, y0, h);
}

export function wordFrames(o: WordOptions): PatternFrame[] {
  const letters = normalizeText(o.word).split("");
  const frames: PatternFrame[] = [];
  letters.forEach((ch, i) => {
    frames.push({ rows: letterRows(ch, o.scale), repeat: o.repeat });
    if (o.blankBetween && i < letters.length - 1)
      frames.push({ rows: emptyRows(), repeat: Math.max(1, Math.round(o.repeat / 4)) });
  });
  if (o.endWithCross) frames.push({ rows: crossRows(6, 0), repeat: o.repeat * 2 });
  return frames;
}

/* ------------------------------------------------------------------ */
/* C. Message défilant                                                 */
/* ------------------------------------------------------------------ */

export type ScrollDirection = "gauche" | "droite";

export interface ScrollOptions {
  text: string;
  scale: 1 | 2;
  /** Décalage en colonnes entre deux frames (1 = défilement le plus fluide). */
  step: number;
  /** Répétitions par frame (vitesse du défilement). */
  repeat: number;
  direction: ScrollDirection;
  /** Le texte entre par un bord et sort complètement par l'autre. */
  fullPass: boolean;
  /** Position verticale : null = centré. */
  yOffset: number | null;
}

export const DEFAULT_SCROLL: ScrollOptions = {
  text: "PHARMACIE",
  scale: 2,
  step: 1,
  repeat: 4,
  direction: "gauche",
  fullPass: true,
  yOffset: null,
};

export function scrollFrames(o: ScrollOptions): PatternFrame[] {
  const cols = renderTextColumns(o.text, o.scale, 1);
  if (cols.length === 0) return [];
  const h = GLYPH_HEIGHT * o.scale;
  const y0 = o.yOffset ?? Math.floor((MATRIX_SIZE - h) / 2);
  const step = Math.max(1, Math.round(o.step));
  // Position x du début du texte : de 16 (hors écran à droite) à -largeur.
  const start = o.fullPass ? MATRIX_SIZE : 0;
  const end = o.fullPass ? -cols.length : Math.min(0, MATRIX_SIZE - cols.length);
  const positions: number[] = [];
  for (let x = start; x >= end; x -= step) positions.push(x);
  if (positions[positions.length - 1] !== end) positions.push(end);
  // Défilement vers la droite : mêmes positions parcourues en sens inverse
  // (le texte entre par la gauche et sort par la droite).
  if (o.direction === "droite") positions.reverse();
  return positions.map((x) => ({ rows: drawColumns(cols, x, y0, h), repeat: o.repeat }));
}
