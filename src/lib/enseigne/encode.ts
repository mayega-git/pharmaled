/** Image -> couleurs 3 bits -> contenu EPROM, et simulateur du matériel (indépendant de l'encodeur). */
import { EnseigneConfig, pixel } from "./config";
import type { Img } from "./image";

/** Grille de couleurs : grid[y * w + x] = 0..7 (R = 1, G = 2, B = 4). */
export type Grid = Uint8Array;

/** Chaque canal est allumé ou éteint (seuil 128) : 8 couleurs. */
export function quantifier(img: Img): Grid {
  const out = new Uint8Array(img.w * img.h);
  for (let i = 0; i < out.length; i++) {
    const d = i * 4;
    out[i] = (img.data[d] >= 128 ? 1 : 0) | (img.data[d + 1] >= 128 ? 2 : 0) | (img.data[d + 2] >= 128 ? 4 : 0);
  }
  return out;
}

/** Une image -> frameBytes octets, dans l'ordre exact où le matériel les lit. */
export function encoderImage(cfg: EnseigneConfig, grid: Grid): Uint8Array {
  const out = new Uint8Array(cfg.frameBytes);
  for (let ligne = 0; ligne < cfg.scan; ligne++) {
    // Le compteur de lignes avance juste après le verrouillage (LAT) :
    // les données lues à la ligne mémoire m s'affichent sur la ligne physique m + 1.
    const m = (ligne - 1 + cfg.scan) % cfg.scan;
    for (let j = 0; j < cfg.nshift; j++) {
      const p = cfg.nshift - 1 - j; // dernier octet poussé = case 0 de la chaîne
      if (p >= cfg.chain) continue; // octet de remplissage, ressort au bout de la chaîne
      const [xh, yh] = pixel(cfg, p, ligne, 0);
      const [xb, yb] = pixel(cfg, p, ligne, 1);
      out[m * cfg.nshift + j] = grid[yh * cfg.w + xh] | (grid[yb * cfg.w + xb] << 3);
    }
  }
  return out;
}

export function construireBanque(cfg: EnseigneConfig, images: Img[]): { mem: Uint8Array; grids: Grid[] } {
  if (images.length !== cfg.nframes) throw new Error(`Il faut ${cfg.nframes} images, reçu ${images.length}.`);
  const grids = images.map(quantifier);
  const mem = new Uint8Array(cfg.epromSize);
  grids.forEach((g, f) => mem.set(encoderImage(cfg, g), f * cfg.frameBytes));
  return { mem, grids };
}

/** Rejoue compteurs -> EPROM -> registres à décalage -> verrou -> décodeur de lignes. */
export function simuler(cfg: EnseigneConfig, mem: Uint8Array, frame: number): Grid {
  const n = cfg.chain;
  const chaine = new Uint8Array(n); // tampon circulaire : chaine[(tete + p) % n] = case p
  let tete = 0;
  const ecran = new Uint8Array(cfg.w * cfg.h);
  const base = frame * cfg.frameBytes;
  for (let passe = 0; passe < 2; passe++) { // 1re passe : remplir la chaîne
    for (let m = 0; m < cfg.scan; m++) {
      for (let j = 0; j < cfg.nshift; j++) { // front de CLK : décalage d'une case
        tete = (tete - 1 + n) % n;
        chaine[tete] = mem[base + m * cfg.nshift + j];
      }
      if (!passe) continue;
      const ligne = (m + 1) % cfg.scan; // LAT, puis A, B, C passent à la ligne suivante
      for (let p = 0; p < n; p++) {
        const octet = chaine[(tete + p) % n];
        const [xh, yh] = pixel(cfg, p, ligne, 0);
        const [xb, yb] = pixel(cfg, p, ligne, 1);
        ecran[yh * cfg.w + xh] = octet & 7;
        ecran[yb * cfg.w + xb] = (octet >> 3) & 7;
      }
    }
  }
  return ecran;
}

/** Simule chaque image et compte celles qui diffèrent de ce qui devait être affiché. */
export function verifier(cfg: EnseigneConfig, mem: Uint8Array, grids: Grid[]): { vues: Grid[]; erreurs: number } {
  const vues = grids.map((_, f) => simuler(cfg, mem, f));
  const erreurs = vues.filter((v, f) => v.some((c, i) => c !== grids[f][i])).length;
  return { vues, erreurs };
}
