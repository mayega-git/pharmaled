/**
 * Moteur de conversion frames → contenu de l'EPROM unique (2764, 8 Ko)
 * qui pilote tout le panneau 16×16.
 *
 * Organisation du fichier :
 *   64 images de 128 octets. L'image F occupe F × 128 … F × 128 + 127.
 *   adresse = F × 128 + m × 16 + j
 *     F (A7..A12, 0..63) : numéro d'image
 *     m (A4..A6,  0..7)  : ligne mémoire
 *     j (A0..A3,  0..15) : ordre de passage dans les 74HC595
 *
 * Décalages imposés par le matériel :
 *   - colonnes inversées : l'octet j s'affiche sur la colonne x = 15 − j ;
 *   - lignes décalées d'une : la ligne mémoire m s'affiche sur la ligne
 *     y = (m + 1) mod 8 (moitié haute) et y + 8 (moitié basse).
 *
 * Contenu d'un octet (1 = LED allumée) :
 *   bit 0 rouge haut, 1 vert haut, 2 bleu haut,
 *   bit 3 rouge bas,  4 vert bas,  5 bleu bas, bits 6 et 7 à 0.
 * Le prototype n'a que des matrices vertes : un pixel allumé pose le bit 1
 * (ligne y) ou le bit 4 (ligne y + 8).
 */

export const EPROM_SIZE = 8192;
export const IMAGE_COUNT = 64;
export const IMAGE_BYTES = 128;
export const MEMORY_ROWS = 8;
export const COLUMNS = 16;
export const BIT_GREEN_TOP = 0x02;
export const BIT_GREEN_BOTTOM = 0x10;
export const BIN_FILE_NAME = "pharmaled_2764.bin";

export interface EncodableFrame {
  rows: number[];
  /** Nombre d'images (de 128 octets) occupées par la frame. */
  repeat: number;
}

export interface FramePlacement {
  frameIndex: number;
  firstImage: number;
  imageCount: number;
}

export interface EncodeResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  /** Contenu complet de l'EPROM (8192 octets). */
  bin: Uint8Array;
  /** Nombre d'images occupées par une passe de l'animation. */
  imagesUsed: number;
  /** Nombre de passes (complètes ou non) de l'animation dans les 64 images. */
  copies: number;
  placements: FramePlacement[];
}

export const hex = (n: number, width = 2) => "0x" + n.toString(16).toUpperCase().padStart(width, "0");

export function addressOf(image: number, memRow: number, slot: number): number {
  return image * IMAGE_BYTES + memRow * COLUMNS + slot;
}

/** Ligne affichée (moitié haute, 0..7) par la ligne mémoire m. */
export function displayRowOf(memRow: number): number {
  return (memRow + 1) % MEMORY_ROWS;
}

/** Ligne mémoire qui contient la ligne affichée y (0..15). */
export function memRowOf(displayRow: number): number {
  return (displayRow + MEMORY_ROWS - 1) % MEMORY_ROWS;
}

/** Colonne affichée par l'octet j. */
export function columnOf(slot: number): number {
  return COLUMNS - 1 - slot;
}

const lit = (rows: number[], r: number, c: number) => ((rows[r] ?? 0) >> c) & 1;

/** Les 16 octets (j = 0..15) de la ligne mémoire m pour une image 16×16. */
export function memRowBytes(rows: number[], memRow: number): number[] {
  const y = displayRowOf(memRow);
  const out: number[] = [];
  for (let j = 0; j < COLUMNS; j++) {
    const x = columnOf(j);
    out.push((lit(rows, y, x) ? BIT_GREEN_TOP : 0) | (lit(rows, y + MEMORY_ROWS, x) ? BIT_GREEN_BOTTOM : 0));
  }
  return out;
}

/** Les 128 octets d'une image. */
export function imageBytes(rows: number[]): Uint8Array {
  const out = new Uint8Array(IMAGE_BYTES);
  for (let m = 0; m < MEMORY_ROWS; m++) out.set(memRowBytes(rows, m), m * COLUMNS);
  return out;
}

export function encodeFrames(frames: EncodableFrame[]): EncodeResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const bin = new Uint8Array(EPROM_SIZE);

  const placements: FramePlacement[] = [];
  let imagesUsed = 0;
  frames.forEach((f, frameIndex) => {
    placements.push({ frameIndex, firstImage: imagesUsed, imageCount: f.repeat });
    imagesUsed += f.repeat;
  });

  if (frames.length === 0) errors.push("Aucune frame à encoder.");
  if (imagesUsed > IMAGE_COUNT)
    errors.push(
      `L'animation occupe ${imagesUsed} images alors que l'EPROM n'en contient que ${IMAGE_COUNT}. ` +
        "Réduisez les répétitions ou le nombre de frames.",
    );
  if (errors.length) return { ok: false, errors, warnings, bin, imagesUsed, copies: 0, placements };

  // Une passe de l'animation, puis recopie jusqu'à remplir les 64 images
  // (une image fixe donne donc 64 images identiques).
  const sequence: Uint8Array[] = [];
  frames.forEach((f) => {
    const img = imageBytes(f.rows);
    for (let k = 0; k < f.repeat; k++) sequence.push(img);
  });
  for (let F = 0; F < IMAGE_COUNT; F++) bin.set(sequence[F % imagesUsed], F * IMAGE_BYTES);

  if (IMAGE_COUNT % imagesUsed !== 0)
    warnings.push(
      `${IMAGE_COUNT} n'est pas un multiple de ${imagesUsed} : la dernière passe de l'animation est tronquée ` +
        `(${IMAGE_COUNT % imagesUsed} image(s)) avant le retour à l'image 0.`,
    );

  return { ok: true, errors, warnings, bin, imagesUsed, copies: Math.ceil(IMAGE_COUNT / imagesUsed), placements };
}
