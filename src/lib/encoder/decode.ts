/** Décodage inverse : reconstruit l'image 16×16 affichée par l'image F du fichier. */
import {
  BIT_GREEN_BOTTOM,
  BIT_GREEN_TOP,
  COLUMNS,
  MEMORY_ROWS,
  addressOf,
  columnOf,
  displayRowOf,
} from "./encode";

export function decodeImage(bin: Uint8Array, image: number): number[] {
  const rows = new Array(2 * MEMORY_ROWS).fill(0);
  for (let m = 0; m < MEMORY_ROWS; m++) {
    const y = displayRowOf(m);
    for (let j = 0; j < COLUMNS; j++) {
      const b = bin[addressOf(image, m, j)];
      const x = columnOf(j);
      if (b & BIT_GREEN_TOP) rows[y] |= 1 << x;
      if (b & BIT_GREEN_BOTTOM) rows[y + MEMORY_ROWS] |= 1 << x;
    }
  }
  return rows;
}
