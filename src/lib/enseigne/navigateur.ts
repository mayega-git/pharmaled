/** Partie navigateur : canvas pour les dessins vectoriels et import de GIF/PNG. */
import { Img, MakeCtx } from "./image";
import { Grid } from "./encode";

export const makeCtx: MakeCtx = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D indisponible.");
  return ctx;
};

/** Redimensionne une image source au format du panneau (lissage haute qualité, comme LANCZOS). */
function versImg(src: CanvasImageSource, w: number, h: number): Img {
  const ctx = makeCtx(w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, w, h);
  return { w, h, data: ctx.getImageData(0, 0, w, h).data };
}

interface DecodedFrame { image: VideoFrame }
interface Decoder {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode(o: { frameIndex: number }): Promise<DecodedFrame>;
  close(): void;
}

/** Importe un GIF (toutes ses images, si le navigateur sait les décoder) ou un PNG/JPG. */
export async function importerFichier(file: File, w: number, h: number, max: number): Promise<Img[]> {
  const Ctor = (globalThis as unknown as { ImageDecoder?: new (o: { data: ReadableStream | ArrayBuffer; type: string }) => Decoder }).ImageDecoder;
  if (Ctor && file.type === "image/gif") {
    const dec = new Ctor({ data: await file.arrayBuffer(), type: file.type });
    try {
      await dec.tracks.ready;
      const n = Math.min(max, dec.tracks.selectedTrack?.frameCount ?? 1);
      const out: Img[] = [];
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        out.push(versImg(image, w, h));
        image.close();
      }
      return out;
    } finally {
      dec.close();
    }
  }
  const bmp = await createImageBitmap(file);
  try {
    return [versImg(bmp, w, h)];
  } finally {
    bmp.close();
  }
}

const COULEURS = ["#191919", "#ff0000", "#00ff00", "#ffff00", "#0000ff", "#ff00ff", "#00ffff", "#ffffff"];

/** Dessine une grille de couleurs 3 bits, chaque LED en point rond (comme apercu()). */
export function dessinerGrille(ctx: CanvasRenderingContext2D, g: Grid, w: number, h: number, t: number): void {
  ctx.fillStyle = "#080808";
  ctx.fillRect(0, 0, w * t, h * t);
  const r = Math.max(0.5, t / 2 - 1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = COULEURS[g[y * w + x]];
      ctx.beginPath();
      ctx.arc(x * t + t / 2, y * t + t / 2, r, 0, 2 * Math.PI);
      ctx.fill();
    }
}
