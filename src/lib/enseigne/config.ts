/**
 * Configurations matérielles de l'enseigne à mémoires (portage de enseigne.py).
 *
 * Aucun processeur : des compteurs parcourent les adresses de l'EPROM et chaque
 * octet lu est poussé tel quel dans les panneaux LED (protocole HUB75).
 *
 * Octet : D0 = R1, D1 = G1, D2 = B1 (moitié haute, lignes 0..7)
 *         D3 = R2, D4 = G2, D5 = B2 (moitié basse, lignes 8..15), D6 = D7 = 0.
 * Adresse : [image (frameBits)] [ligne de balayage (rowBits)] [colonne (colBits)].
 */

export type ConfigName = "maquette" | "maquette32" | "reel";

interface ConfigSpec {
  modW: number;
  modH: number;
  modsX: number;
  modsY: number;
  colBits: number;
  rowBits: number;
  frameBits: number;
  eprom: string;
  epromSize: number;
  description: string;
}

const SPECS: Record<ConfigName, ConfigSpec> = {
  maquette: {
    modW: 16, modH: 16, modsX: 1, modsY: 1, colBits: 4, rowBits: 3, frameBits: 6,
    eprom: "2764", epromSize: 8 * 1024,
    description: "Maquette Proteus : un module 16×16 (74HC595), EPROM 2764, 64 images.",
  },
  maquette32: {
    modW: 32, modH: 16, modsX: 1, modsY: 1, colBits: 5, rowBits: 3, frameBits: 5,
    eprom: "2764", epromSize: 8 * 1024,
    description: "Variante Proteus 32×16 : 8 matrices 8×8, même EPROM 2764, 32 images.",
  },
  reel: {
    modW: 32, modH: 16, modsX: 3, modsY: 7, colBits: 10, rowBits: 3, frameBits: 6,
    eprom: "27C040", epromSize: 512 * 1024,
    description: "Enseigne réelle : 3 × 7 modules P10 RGB 32×16 (96 × 112 px), EPROM 27C040, 64 images.",
  },
};

export const CONFIG_NAMES = Object.keys(SPECS) as ConfigName[];

export interface EnseigneConfig extends ConfigSpec {
  nom: ConfigName;
  w: number;
  h: number;
  /** Lignes de balayage (1/8). */
  scan: number;
  half: number;
  /** Longueur de la chaîne de registres (pixels par moitié de ligne, tous modules). */
  chain: number;
  /** Impulsions CLK par ligne. */
  nshift: number;
  nframes: number;
  frameBytes: number;
}

export function makeConfig(nom: ConfigName): EnseigneConfig {
  const c = SPECS[nom];
  const cfg: EnseigneConfig = {
    ...c,
    nom,
    w: c.modW * c.modsX,
    h: c.modH * c.modsY,
    scan: 1 << c.rowBits,
    half: c.modH / 2,
    chain: c.modW * c.modsX * c.modsY,
    nshift: 1 << c.colBits,
    nframes: 1 << c.frameBits,
    frameBytes: (1 << c.colBits) << c.rowBits,
  };
  if (cfg.half !== cfg.scan) throw new Error("module 1/8 : chaque moitié a 8 lignes");
  if (cfg.chain > cfg.nshift) throw new Error("la chaîne doit tenir dans le compteur de colonnes");
  if (cfg.frameBytes * cfg.nframes !== cfg.epromSize) throw new Error("l'EPROM doit être pleine");
  return cfg;
}

/** Position (x, y) du pixel piloté par la case p de la chaîne (0 = côté entrée). */
export function pixel(cfg: EnseigneConfig, p: number, ligne: number, moitie: 0 | 1): [number, number] {
  const mi = Math.floor(p / cfg.modW);
  const c = p % cfg.modW;
  const my = Math.floor(mi / cfg.modsX); // modules chaînés ligne par ligne
  const mx = mi % cfg.modsX;
  return [mx * cfg.modW + c, my * cfg.modH + moitie * cfg.half + ligne];
}
