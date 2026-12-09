/** Image RGBA minimale et primitives de dessin au pixel près (équivalent des appels PIL du script). */

export type RGB = readonly [number, number, number];

export interface Img {
  w: number;
  h: number;
  /** RGBA, 4 octets par pixel. */
  data: Uint8ClampedArray;
}

/** Contexte 2D pour les dessins vectoriels (navigateur uniquement). */
export type MakeCtx = (w: number, h: number) => CanvasRenderingContext2D;

export const NOIR: RGB = [0, 0, 0];
export const VERT: RGB = [0, 255, 0];
export const ROUGE: RGB = [255, 0, 0];
export const BLEU: RGB = [0, 0, 255];
export const JAUNE: RGB = [255, 255, 0];
export const CYAN: RGB = [0, 255, 255];
export const MAGENTA: RGB = [255, 0, 255];
export const BLANC: RGB = [255, 255, 255];
export const ARC: RGB[] = [ROUGE, JAUNE, VERT, CYAN, BLEU, MAGENTA, BLANC];

export function newImg(w: number, h: number): Img {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { w, h, data };
}

export function put(img: Img, x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const i = (y * img.w + x) * 4;
  img.data[i] = c[0];
  img.data[i + 1] = c[1];
  img.data[i + 2] = c[2];
  img.data[i + 3] = 255;
}

/** Rectangle plein, bornes incluses (comme PIL). */
export function rect(img: Img, x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = Math.max(0, y0); y <= Math.min(img.h - 1, y1); y++)
    for (let x = Math.max(0, x0); x <= Math.min(img.w - 1, x1); x++) put(img, x, y, c);
}

/** Contour d'un pixel d'épaisseur, bornes incluses. */
export function rectOutline(img: Img, x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  rect(img, x0, y0, x1, y0, c);
  rect(img, x0, y1, x1, y1, c);
  rect(img, x0, y0, x0, y1, c);
  rect(img, x1, y0, x1, y1, c);
}

/** Arrondi de Python 3 (au pair le plus proche pour les .5). */
export function pyRound(v: number): number {
  const f = Math.floor(v);
  if (v - f === 0.5) return f % 2 === 0 ? f : f + 1;
  return Math.round(v);
}

/** Division entière de Python (vers -infini). */
export const idiv = (a: number, b: number) => Math.floor(a / b);

/** Toile suréchantillonnée (×4 sur l'enseigne réelle) pour les dessins vectoriels. */
export function toile(w: number, h: number, makeCtx: MakeCtx | undefined) {
  if (!makeCtx) throw new Error("Ce dessin vectoriel nécessite un canvas (navigateur).");
  const ss = w > 32 ? 4 : 1;
  const W = w * ss;
  const H = h * ss;
  const ctx = makeCtx(W, H);
  ctx.fillStyle = "rgb(0,0,0)";
  ctx.fillRect(0, 0, W, H);
  return { ctx, ss, W, H };
}

/** Réduction par moyenne de blocs ss × ss (équivalent de Image.BOX). */
export function reduire(ctx: CanvasRenderingContext2D, w: number, h: number, ss: number): Img {
  const W = w * ss;
  const src = ctx.getImageData(0, 0, W, h * ss).data;
  const img = newImg(w, h);
  const n = ss * ss;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let dy = 0; dy < ss; dy++)
          for (let dx = 0; dx < ss; dx++) s += src[((y * ss + dy) * W + x * ss + dx) * 4 + ch];
        img.data[(y * w + x) * 4 + ch] = Math.round(s / n);
      }
  return img;
}

export const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
