/**
 * Modèle de données de la matrice 16×16.
 *
 * Une frame est stockée sous forme de 16 lignes ; chaque ligne est un masque
 * de 16 bits où le bit `c` vaut 1 si la LED de la colonne `c` est allumée.
 * La colonne 0 est la colonne la plus à GAUCHE, la ligne 0 la plus HAUTE.
 * Ce modèle est purement logique : il ne dit rien du câblage, c'est le
 * module `encoder` qui fait la traduction vers les octets des EPROM.
 */

export const MATRIX_SIZE = 16;
export const ROW_MASK = 0xffff;

export interface Frame {
  id: string;
  /** 16 entiers (0..0xFFFF), un par ligne, bit c = colonne c. */
  rows: number[];
  /**
   * Nombre de répétitions de la frame dans la mémoire. Une répétition = un
   * balayage complet des 8 lignes du décodeur (8 adresses). Plus la valeur
   * est grande, plus la frame reste affichée longtemps.
   */
  repeat: number;
}

let idCounter = 0;
export function newId(): string {
  idCounter += 1;
  return `f${Date.now().toString(36)}${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function emptyRows(): number[] {
  return new Array(MATRIX_SIZE).fill(0);
}

export function createFrame(rows: number[] = emptyRows(), repeat = 8): Frame {
  return { id: newId(), rows: normalizeRows(rows), repeat: clampRepeat(repeat) };
}

export function cloneFrame(frame: Frame): Frame {
  return { id: newId(), rows: [...frame.rows], repeat: frame.repeat };
}

/** Répétitions = nombre d'images de 128 octets ; l'EPROM 2764 en contient 64. */
export const MAX_REPEAT = 64;

export function clampRepeat(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(MAX_REPEAT, Math.round(n)));
}

export function normalizeRows(rows: number[]): number[] {
  const out = emptyRows();
  for (let r = 0; r < MATRIX_SIZE; r++) out[r] = (rows[r] ?? 0) & ROW_MASK;
  return out;
}

export function getPixel(rows: number[], r: number, c: number): boolean {
  return ((rows[r] >> c) & 1) === 1;
}

export function setPixel(rows: number[], r: number, c: number, on: boolean): number[] {
  if (r < 0 || r >= MATRIX_SIZE || c < 0 || c >= MATRIX_SIZE) return rows;
  const next = [...rows];
  next[r] = on ? next[r] | (1 << c) : next[r] & ~(1 << c) & ROW_MASK;
  return next;
}

export function togglePixel(rows: number[], r: number, c: number): number[] {
  return setPixel(rows, r, c, !getPixel(rows, r, c));
}

/** Construit une frame à partir d'un prédicat (r, c) => allumé. */
export function rowsFrom(fn: (r: number, c: number) => boolean): number[] {
  const rows = emptyRows();
  for (let r = 0; r < MATRIX_SIZE; r++)
    for (let c = 0; c < MATRIX_SIZE; c++) if (fn(r, c)) rows[r] |= 1 << c;
  return rows;
}

export function invertRows(rows: number[]): number[] {
  return rows.map((v) => ~v & ROW_MASK);
}

export function shiftRows(rows: number[], dx: number, dy: number): number[] {
  return rowsFrom((r, c) => {
    const sr = r - dy;
    const sc = c - dx;
    return sr >= 0 && sr < MATRIX_SIZE && sc >= 0 && sc < MATRIX_SIZE && getPixel(rows, sr, sc);
  });
}

export function mirrorHorizontal(rows: number[]): number[] {
  return rowsFrom((r, c) => getPixel(rows, r, MATRIX_SIZE - 1 - c));
}

export function mirrorVertical(rows: number[]): number[] {
  return rowsFrom((r, c) => getPixel(rows, MATRIX_SIZE - 1 - r, c));
}

export function countOn(rows: number[]): number {
  let n = 0;
  for (const v of rows) for (let c = 0; c < MATRIX_SIZE; c++) n += (v >> c) & 1;
  return n;
}

/** Représentation texte (debug / README) : '#' allumé, '.' éteint. */
export function rowsToAscii(rows: number[]): string {
  return rows
    .map((v) => Array.from({ length: MATRIX_SIZE }, (_, c) => ((v >> c) & 1 ? "#" : ".")).join(""))
    .join("\n");
}

export function asciiToRows(lines: string[]): number[] {
  return rowsFrom((r, c) => {
    const ch = lines[r]?.[c];
    return ch === "#" || ch === "X" || ch === "1";
  });
}
