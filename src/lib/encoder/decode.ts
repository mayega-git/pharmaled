/**
 * Décodage inverse : reconstruit l'image 16×16 affichée pour une tranche
 * donnée à partir des 4 images EPROM. Sert à vérifier les fichiers générés
 * (tests automatiques et « relecture » dans l'interface).
 */
import { EncoderConfig } from "./config";
import { addressOf, byteToColumns, hwRowToLogical } from "./encode";

export function decodeSlice(images: Uint8Array[], slice: number, cfg: EncoderConfig): number[] {
  const rows = new Array(16).fill(0);
  for (let e = 0; e < 4; e++) {
    const q = cfg.quadrantOrder[e];
    const rowOffset = q === "HG" || q === "HD" ? 0 : 8;
    const colOffset = q === "HG" || q === "BG" ? 0 : 8;
    for (let hw = 0; hw < cfg.rowsPerScan; hw++) {
      const logicalRow = hwRowToLogical(hw, cfg);
      const cols = byteToColumns(images[e][addressOf(slice, hw, cfg)], cfg);
      rows[rowOffset + logicalRow] |= cols << colOffset;
    }
  }
  return rows;
}

/** Simule le compteur : retourne l'image affichée pour une valeur de compteur (12 bits). */
export function decodeCounter(images: Uint8Array[], counter: number, cfg: EncoderConfig): number[] {
  const addressable = 2 ** cfg.addressBits;
  const slice = Math.floor((counter % addressable) / cfg.rowsPerScan);
  return decodeSlice(images, slice, cfg);
}
