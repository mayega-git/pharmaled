/**
 * Moteur de conversion frames → contenu des 4 EPROM.
 *
 * Module pur (aucune dépendance à React ni au navigateur) : il peut être
 * utilisé dans l'application, dans des tests ou dans un script Node.
 *
 * Modèle :
 *   - Une frame est découpée en 4 quadrants 8×8 (un par EPROM).
 *   - Un quadrant = 8 octets, un par ligne ; chaque octet = 8 colonnes.
 *   - Une « tranche » = un balayage complet des 8 lignes = 8 adresses.
 *   - Une frame répétée N fois occupe N tranches consécutives.
 *   - Les frames sont écrites dans l'ordre de l'animation.
 */
import { EncoderConfig, QuadrantId, validateConfig } from "./config";

export interface EncodableFrame {
  /** 16 lignes de 16 bits, bit c = colonne c (0 = gauche), ligne 0 = haut. */
  rows: number[];
  /** Nombre de tranches (balayages de 8 lignes) occupées par la frame. */
  repeat: number;
}

export interface FramePlacement {
  frameIndex: number;
  /** Première tranche occupée. */
  firstSlice: number;
  sliceCount: number;
  /** Adresse du premier octet (dans la disposition LIGNE_BITS_BAS : firstSlice × 8). */
  firstAddress: number;
  /** Adresse du dernier octet de la frame (même remarque). */
  lastAddress: number;
}

export interface EncodeResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  /** Contenu des 4 EPROM (toujours epromSize octets chacune). Vide si !ok. */
  images: Uint8Array[];
  /** Nombre de tranches disponibles dans la zone adressée par le compteur. */
  sliceCapacity: number;
  /** Nombre de tranches utilisées par une passe de l'animation. */
  slicesUsed: number;
  /** Octets utilisés par EPROM pour une passe (slicesUsed × 8). */
  bytesUsed: number;
  /** Octets adressables par le compteur (2^addressBits). */
  bytesAddressable: number;
  /** Nombre de copies de l'animation écrites (mode REPETER). */
  copies: number;
  placements: FramePlacement[];
}

/** Extrait les 8 octets logiques (bit c = colonne c du quadrant, 0 = gauche) d'un quadrant. */
export function quadrantRows(rows: number[], q: QuadrantId): number[] {
  const rowOffset = q === "HG" || q === "HD" ? 0 : 8;
  const colOffset = q === "HG" || q === "BG" ? 0 : 8;
  const out: number[] = [];
  for (let r = 0; r < 8; r++) out.push(((rows[rowOffset + r] ?? 0) >> colOffset) & 0xff);
  return out;
}

/** Inverse l'ordre des 8 bits d'un octet. */
export function reverseByte(b: number): number {
  let out = 0;
  for (let i = 0; i < 8; i++) if ((b >> i) & 1) out |= 1 << (7 - i);
  return out;
}

/** Convertit 8 colonnes logiques (bit c = colonne c) en octet de donnée EPROM. */
export function columnsToByte(logical: number, cfg: EncoderConfig): number {
  let b = logical & 0xff;
  if (cfg.bitOrder === "D7_GAUCHE") b = reverseByte(b);
  if (cfg.activeLow) b = ~b & 0xff;
  return b;
}

/** Inverse de columnsToByte. */
export function byteToColumns(byte: number, cfg: EncoderConfig): number {
  let b = byte & 0xff;
  if (cfg.activeLow) b = ~b & 0xff;
  if (cfg.bitOrder === "D7_GAUCHE") b = reverseByte(b);
  return b;
}

/** Octet correspondant à une ligne entièrement éteinte. */
export function blankByte(cfg: EncoderConfig): number {
  return cfg.activeLow ? 0xff : 0x00;
}

/** Ligne logique du quadrant (0 = haut) affichée lorsque le décodeur active la ligne matérielle `hwRow`. */
export function hwRowToLogical(hwRow: number, cfg: EncoderConfig): number {
  return cfg.rowOrder === "HAUT_EN_PREMIER" ? hwRow : cfg.rowsPerScan - 1 - hwRow;
}

/** Adresse mémoire d'un octet (tranche, ligne matérielle). */
export function addressOf(slice: number, hwRow: number, cfg: EncoderConfig): number {
  if (cfg.addressLayout === "LIGNE_BITS_BAS") return slice * cfg.rowsPerScan + hwRow;
  const slices = (1 << cfg.addressBits) / cfg.rowsPerScan;
  return hwRow * slices + slice;
}

/** Contenu d'une tranche (8 octets indexés par ligne matérielle) pour une EPROM. */
export function sliceBytes(rows: number[], q: QuadrantId, cfg: EncoderConfig): number[] {
  const logical = quadrantRows(rows, q);
  const out: number[] = [];
  for (let hw = 0; hw < cfg.rowsPerScan; hw++) out.push(columnsToByte(logical[hwRowToLogical(hw, cfg)], cfg));
  return out;
}

export function encodeFrames(frames: EncodableFrame[], cfg: EncoderConfig): EncodeResult {
  const errors = validateConfig(cfg);
  const warnings: string[] = [];
  const bytesAddressable = 2 ** Math.min(cfg.addressBits, Math.log2(cfg.epromSize));
  const sliceCapacity = Math.floor(bytesAddressable / cfg.rowsPerScan);

  const placements: FramePlacement[] = [];
  let slice = 0;
  frames.forEach((f, i) => {
    const n = Math.max(1, Math.round(f.repeat));
    placements.push({
      frameIndex: i,
      firstSlice: slice,
      sliceCount: n,
      firstAddress: slice * cfg.rowsPerScan,
      lastAddress: (slice + n) * cfg.rowsPerScan - 1,
    });
    slice += n;
  });
  const slicesUsed = slice;
  const bytesUsed = slicesUsed * cfg.rowsPerScan;

  if (frames.length === 0) errors.push("L'animation ne contient aucune frame.");
  if (slicesUsed > sliceCapacity)
    errors.push(
      `Capacité dépassée : l'animation occupe ${bytesUsed} octets par EPROM ` +
        `(${slicesUsed} tranches de 8 lignes) alors que seuls ${bytesAddressable} octets ` +
        `(${sliceCapacity} tranches) sont adressables. Réduisez le nombre de frames ou leurs répétitions.`,
    );

  const base: EncodeResult = {
    ok: false,
    errors,
    warnings,
    images: [],
    sliceCapacity,
    slicesUsed,
    bytesUsed,
    bytesAddressable,
    copies: 0,
    placements,
  };
  if (errors.length > 0) return base;

  // Séquence des tranches : index de frame pour chaque tranche de la zone adressable.
  const sliceFrame: (number | null)[] = new Array(sliceCapacity).fill(null);
  let copies = 1;
  const sequence: number[] = [];
  placements.forEach((p) => {
    for (let k = 0; k < p.sliceCount; k++) sequence.push(p.frameIndex);
  });
  sequence.forEach((fi, s) => (sliceFrame[s] = fi));
  if (cfg.fillMode === "REPETER") {
    copies = Math.floor(sliceCapacity / slicesUsed);
    for (let c = 1; c < copies; c++) sequence.forEach((fi, s) => (sliceFrame[c * slicesUsed + s] = fi));
    const rest = sliceCapacity - copies * slicesUsed;
    if (rest > 0)
      warnings.push(
        `La mémoire contient ${copies} copie(s) entière(s) de l'animation ; les ${rest} dernière(s) ` +
          `tranche(s) sont éteintes (courte pause avant que le compteur ne reboucle).`,
      );
  } else if (cfg.fillMode === "DERNIERE_FRAME") {
    for (let s = slicesUsed; s < sliceCapacity; s++) sliceFrame[s] = frames.length - 1;
  } else if (slicesUsed < sliceCapacity) {
    warnings.push(
      `${sliceCapacity - slicesUsed} tranche(s) restent éteintes : l'affichage sera noir entre la fin ` +
        `de l'animation et le rebouclage du compteur.`,
    );
  }

  const blank = blankByte(cfg);
  const images: Uint8Array[] = [];
  for (let e = 0; e < 4; e++) {
    const img = new Uint8Array(cfg.epromSize).fill(blank);
    const q = cfg.quadrantOrder[e];
    const cache = frames.map((f) => sliceBytes(f.rows, q, cfg));
    for (let s = 0; s < sliceCapacity; s++) {
      const fi = sliceFrame[s];
      if (fi === null) continue;
      const bytes = cache[fi];
      for (let hw = 0; hw < cfg.rowsPerScan; hw++) img[addressOf(s, hw, cfg)] = bytes[hw];
    }
    if (cfg.mirrorUnusedAddresses && bytesAddressable < cfg.epromSize) {
      for (let off = bytesAddressable; off < cfg.epromSize; off += bytesAddressable)
        img.copyWithin(off, 0, bytesAddressable);
    }
    images.push(img);
  }

  if (bytesAddressable < cfg.epromSize && !cfg.mirrorUnusedAddresses)
    warnings.push(
      `Les adresses ${hex(bytesAddressable, 4)}–${hex(cfg.epromSize - 1, 4)} ne sont pas parcourues par le ` +
        `compteur et sont laissées éteintes.`,
    );

  return { ...base, ok: true, images, copies: cfg.fillMode === "REPETER" ? copies : 1 };
}

export function hex(n: number, width = 2): string {
  return "0x" + n.toString(16).toUpperCase().padStart(width, "0");
}
