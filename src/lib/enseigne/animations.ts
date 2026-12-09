/** Animations des 8 banques (une par EPROM), portées de enseigne.py. */
import { EnseigneConfig } from "./config";
import {
  ARC, BLANC, BLEU, CYAN, Img, JAUNE, MakeCtx, NOIR, RGB, ROUGE, VERT,
  css, idiv, newImg, put, pyRound, rect, rectOutline, reduire, toile,
} from "./image";

export type Animation = (cfg: EnseigneConfig, k: number, n: number, makeCtx?: MakeCtx) => Img;

// ---------------------------------------------------------------------------
// Police 5x7
// ---------------------------------------------------------------------------
const POLICE: Record<string, string[]> = {
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  C: [" ####", "#    ", "#    ", "#    ", "#    ", "#    ", " ####"],
  D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  G: [" ####", "#    ", "#    ", "#  ##", "#   #", "#   #", " ####"],
  H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  I: [" ### ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
  N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
  O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
  "J": ["  ###", "    #", "    #", "    #", "    #", "#   #", " ### "],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
  "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
  " ": Array(7).fill("     "),
};

const largeurTexte = (texte: string, s: number) => texte.length * 6 * s;

function ecrire(img: Img, texte: string, x0: number, y0: number, s: number, c: RGB): void {
  [...texte.toUpperCase()].forEach((ch, i) =>
    POLICE[ch].forEach((ligne, ry) =>
      [...ligne].forEach((px, rx) => {
        if (px !== "#") return;
        const x = x0 + (i * 6 + rx) * s;
        const y = y0 + ry * s;
        rect(img, x, y, x + s - 1, y + s - 1, c);
      }),
    ),
  );
}

// ---------------------------------------------------------------------------
// Croix
// ---------------------------------------------------------------------------
/** Masque des pixels d'une croix (taille = envergure, bras = épaisseur). */
function croixMasque(w: number, h: number, cx: number, cy: number, taille: number, bras: number): Uint8Array {
  const m = new Uint8Array(w * h);
  const t = taille / 2;
  const b = bras / 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if ((Math.abs(dx) <= b && Math.abs(dy) <= t) || (Math.abs(dy) <= b && Math.abs(dx) <= t)) m[y * w + x] = 1;
    }
  return m;
}

/** Dessine les pixels du masque (hauteur h) en haut de img. */
function dessiner(img: Img, w: number, h: number, masque: Uint8Array, couleur: (x: number, y: number) => RGB): Img {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (masque[y * w + x]) put(img, x, y, couleur(x, y));
  return img;
}

/** Croix verte : apparition, reflet blanc qui balaie, puis clignotement. */
const animCroix: Animation = (cfg, k) => {
  const { w, h } = cfg;
  const grand = Math.min(w, h);
  const taille = k < 16 ? grand * (0.2 + (0.8 * (k + 1)) / 16) : grand;
  const pts = croixMasque(w, h, w / 2, h / 2, taille, taille * 0.36);
  const img = newImg(w, h);
  if (k >= 16 && k < 48) {
    const pos = (((k - 16) % 16) / 15) * (w + h) * 1.2 - 0.2 * (w + h);
    const largeur = Math.max(2, (w + h) / 10);
    return dessiner(img, w, h, pts, (x, y) => (Math.abs(x + y - pos) < largeur / 2 ? BLANC : VERT));
  }
  if (k >= 48 && idiv(k, 4) % 2) return img;
  return dessiner(img, w, h, pts, () => VERT);
};

/** Petite croix en haut + texte défilant en bas (réel) ; texte seul (maquette). */
function bandeau(cfg: EnseigneConfig, k: number, n: number, texte: string, couleur: RGB, croixCouleur: (k: number) => RGB): Img {
  const { w, h } = cfg;
  const img = newImg(w, h);
  let s: number;
  let yTxt: number;
  if (h >= 64) {
    s = 3;
    const zone = h - 7 * s - 12;
    const cc = croixCouleur(k);
    dessiner(img, w, zone, croixMasque(w, zone, w / 2, zone / 2 + 2, zone - 6, (zone - 6) * 0.36), () => cc);
    yTxt = h - 7 * s - 4;
  } else {
    s = 1;
    yTxt = idiv(h - 7, 2);
  }
  const tw = largeurTexte(texte, s);
  const x0 = w - pyRound((k * (tw + w)) / (n - 1));
  ecrire(img, texte, x0, yTxt, s, couleur);
  return img;
}

const animOuvert: Animation = (cfg, k, n) => bandeau(cfg, k, n, "OUVERT 24H/24 7J/7", VERT, () => VERT);

const animGarde: Animation = (cfg, k, n) =>
  bandeau(cfg, k, n, cfg.h >= 64 ? "DE GARDE" : "GARDE", JAUNE, (k) => (idiv(k, 4) % 2 ? VERT : ROUGE));

/** Croix remplie de bandes de couleur qui défilent en diagonale. */
const animArc: Animation = (cfg, k) => {
  const { w, h } = cfg;
  const grand = Math.min(w, h);
  const pts = croixMasque(w, h, w / 2, h / 2, grand, grand * 0.36);
  const bande = Math.max(2, idiv(grand, 8));
  const pas = Math.max(1, idiv(bande, 2));
  return dessiner(newImg(w, h), w, h, pts, (x, y) => ARC[idiv(x + y + k * pas, bande) % ARC.length]);
};

// ---------------------------------------------------------------------------
// Colombe
// ---------------------------------------------------------------------------
type Pose = "haut" | "milieu" | "bas";
/** Colombe vue de profil, dans une boîte de 100 × 100 unités (tournée vers la droite). */
const AILES: Record<Pose, [number, number][]> = {
  haut: [[40, 54], [60, 53], [70, 14], [52, 22], [38, 8], [34, 30]],
  milieu: [[38, 55], [62, 55], [72, 36], [50, 34], [26, 30]],
  bas: [[40, 57], [60, 58], [44, 84], [32, 78], [18, 86]],
};
const POSES: Pose[] = ["haut", "milieu", "bas", "milieu"];

// Sur 16 × 16, le dessin vectoriel est illisible : colombe dessinée pixel par pixel.
// W blanc, C cyan (pli de l'aile), Y jaune (bec), G vert (rameau), K noir (œil)
const COLOMBE_16: Record<Pose, string[]> = {
  haut: ["................", "....W...........", "....WW..........", "....WWW.........",
    ".....WWW........", ".....WWWW.......", "......WWWW......", "......WWWW.WW...",
    "WW....WWWWWWKWY.", "WWWWWWCCCCWWW.G.", "WWWWWWWWWWWW..GG", "...WWWWWWWW....G",
    "................", "................", "................", "................"],
  milieu: ["................", "................", "................", "................",
    "................", "................", "................", "....WWWWW..WW...",
    "WW..WWWWWWWWKWY.", "WWWWWWCCCCWWW.G.", "WWWWWWWWWWWW..GG", "...WWWWWWWW....G",
    "................", "................", "................", "................"],
  bas: ["................", "................", "................", "................",
    "................", "................", "................", "...........WW...",
    "WW........WWKWY.", "WWWWWWCCCCWWW.G.", "WWWWWWWWWWWW..GG", "...WWWWWWWW....G",
    ".....WWWW.......", "....WWW.........", "...WW...........", "................"],
};
const TEINTES: Record<string, RGB> = { W: BLANC, C: CYAN, Y: JAUNE, G: VERT };

function colombe16(cfg: EnseigneConfig, k: number): Img {
  const img = newImg(cfg.w, cfg.h);
  const dy = idiv(k, 4) % 2 ? -1 : 0;
  COLOMBE_16[POSES[idiv(k, 2) % 4]].forEach((ligne, y) =>
    [...ligne].forEach((ch, x) => {
      if (TEINTES[ch] && y + dy >= 0 && y + dy < cfg.h) put(img, x, y + dy, TEINTES[ch]);
    }),
  );
  return img;
}

type Pt = [number, number];

function polygone(ctx: CanvasRenderingContext2D, pts: Pt[], c: RGB) {
  ctx.fillStyle = css(c);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, c: RGB) {
  ctx.fillStyle = css(c);
  ctx.beginPath();
  ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, 2 * Math.PI);
  ctx.fill();
}

function trait(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, c: RGB, largeur: number) {
  ctx.strokeStyle = css(c);
  ctx.lineWidth = largeur;
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.stroke();
}

/** Colombe blanche qui bat des ailes, rameau d'olivier vert dans le bec. */
const animColombe: Animation = (cfg, k, _n, makeCtx) => {
  if (cfg.w <= 16) return colombe16(cfg, k);
  const { ctx, ss, W, H } = toile(cfg.w, cfg.h, makeCtx);
  const cote = Math.min(W, H) * 0.98;
  const ox = (W - cote) / 2;
  const oy = (H - cote) / 2 + cote * 0.04 * (idiv(k, 4) % 2 ? 1 : -1); // léger planement
  const P = (x: number, y: number): Pt => [ox + (x * cote) / 100, oy + (y * cote) / 100];

  const pose = POSES[idiv(k, 2) % 4];
  const arriere = AILES[pose].slice(0, 4).map(([x, y]): Pt => [x, y + (pose === "haut" ? 6 : -4)]);
  polygone(ctx, arriere.map(([x, y]) => P(x, y)), CYAN); // aile arrière, ombrée
  polygone(ctx, ([[30, 55], [6, 46], [8, 68], [30, 64]] as Pt[]).map(([x, y]) => P(x, y)), BLANC); // queue
  ellipse(ctx, ...P(26, 47), ...P(74, 67), BLANC); // corps
  ellipse(ctx, ...P(64, 38), ...P(84, 58), BLANC); // tête
  polygone(ctx, ([[83, 45], [93, 49], [83, 53]] as Pt[]).map(([x, y]) => P(x, y)), JAUNE); // bec
  polygone(ctx, AILES[pose].map(([x, y]) => P(x, y)), BLANC); // aile
  trait(ctx, P(40, 56), P(60, 55), CYAN, Math.max(1, Math.trunc(cote / 60))); // repli de l'aile
  const oeil = (cote / 100) * 2.2;
  const [cx, cy] = P(76, 46);
  ellipse(ctx, cx - oeil, cy - oeil, cx + oeil, cy + oeil, NOIR);
  // rameau d'olivier
  trait(ctx, P(90, 51), P(99, 64), VERT, Math.max(1, Math.trunc(cote / 50)));
  for (const [fx, fy] of [[93, 56], [97, 61], [95, 66]]) ellipse(ctx, ...P(fx - 2.5, fy - 1.5), ...P(fx + 2.5, fy + 1.5), VERT);
  return reduire(ctx, cfg.w, cfg.h, ss);
};

// ---------------------------------------------------------------------------
// Serpent (bâton d'Asclépios)
// ---------------------------------------------------------------------------
function serpent16(cfg: EnseigneConfig, k: number): Img {
  const img = newImg(cfg.w, cfg.h);
  const phase = (2 * Math.PI * k) / 16;
  const pts: [number, number, number][] = [];
  for (let y = 14; y > 2; y--) {
    const a = (2 * Math.PI * y) / 7 + phase;
    pts.push([pyRound(7.5 + 4.2 * Math.sin(a)), y, Math.cos(a)]);
  }
  const tracer = (devant: boolean) => {
    for (let i = 1; i < pts.length; i++) {
      const [x0] = pts[i - 1];
      const [x1, y1, c] = pts[i];
      if (c >= 0 === devant) rect(img, Math.min(x0, x1), y1, Math.max(x0, x1), y1, VERT);
    }
  };
  tracer(false);
  rect(img, 7, 1, 8, 15, JAUNE);
  rect(img, 6, 1, 9, 1, JAUNE);
  tracer(true);
  const [hx, hy] = pts[pts.length - 1];
  const s = hx >= 8 ? 1 : -1;
  put(img, hx, hy - 1, VERT);
  put(img, hx + s, hy - 1, VERT);
  put(img, hx + s, hy - 2, ROUGE); // œil
  if (idiv(k, 3) % 2) put(img, hx + 2 * s, hy - 1, ROUGE); // langue
  return img;
}

/** Bâton d'Asclépios : serpent vert qui s'enroule et monte le long d'un bâton doré. */
const animSerpent: Animation = (cfg, k, _n, makeCtx) => {
  if (cfg.w <= 16) return serpent16(cfg, k);
  const { ctx, ss, W, H } = toile(cfg.w, cfg.h, makeCtx);
  const cx = W / 2;
  const haut = H * 0.06;
  const bas = H * 0.97;
  const largBaton = Math.max(2 * ss, W * 0.09);
  const ep = Math.max(ss, W * 0.07); // épaisseur du serpent
  const amp = W * 0.17;
  const lam = (bas - haut) * 0.3; // pas de l'hélice
  const phase = (2 * Math.PI * k) / 16; // 4 tours de montée par boucle
  const yTete = haut + (bas - haut) * 0.16;
  const yQueue = bas - (bas - haut) * 0.06;

  const pts: [number, number, number][] = [];
  for (let y = yQueue; y >= yTete; y -= Math.max(0.5, ss / 2)) {
    const a = (2 * Math.PI * (y - haut)) / lam + phase;
    pts.push([cx + amp * Math.sin(a), y, Math.cos(a)]);
  }
  const tracer = (devant: boolean) => {
    for (const [x, y, prof] of pts)
      if (prof >= 0 === devant) ellipse(ctx, x - ep / 2, y - ep / 2, x + ep / 2, y + ep / 2, VERT);
  };
  tracer(false); // derrière le bâton
  ctx.fillStyle = css(JAUNE);
  ctx.fillRect(cx - largBaton / 2, haut, largBaton, bas - haut);
  ellipse(ctx, cx - largBaton, haut - largBaton * 0.6, cx + largBaton, haut + largBaton * 0.9, JAUNE);
  tracer(true); // devant le bâton
  // tête : au bout du corps, tournée vers l'extérieur
  const [hx, hy] = pts[pts.length - 1];
  const sens = hx >= cx ? 1 : -1;
  const r = ep * 0.9;
  ellipse(ctx, hx - r + sens * r * 0.6, hy - r * 1.2, hx + r + sens * r * 0.6, hy + r * 0.6, VERT);
  if (idiv(k, 3) % 2) { // langue qui sort
    const lx = hx + sens * r * 1.6;
    trait(ctx, [lx, hy - r * 0.3], [lx + sens * r * 1.2, hy - r * 0.3], ROUGE, Math.max(1, Math.trunc(ep / 3)));
  }
  if (r >= 2) ellipse(ctx, hx + sens * r * 0.8 - r / 4, hy - r * 0.7, hx + sens * r * 0.8 + r / 4, hy - r * 0.2, ROUGE);
  return reduire(ctx, cfg.w, cfg.h, ss);
};

// ---------------------------------------------------------------------------
// Enchaînement et mire
// ---------------------------------------------------------------------------
/** Croix, puis colombe, puis serpent, environ 21 images chacun. */
const animEnchainement: Animation = (cfg, k, n, makeCtx) => {
  const part = idiv(k * 3, n);
  const sous = (k * 3) % n;
  return [animCroix, animColombe, animSerpent][part](cfg, part === 0 ? 16 + (sous % 32) : sous, n, makeCtx);
};

/** Mire de test : contour de chaque module, coins repérés, couleurs. */
const animMire: Animation = (cfg, k) => {
  const { w, h } = cfg;
  const img = newImg(w, h);
  const etape = idiv(k, 8) % 4;
  if (etape === 0) { // contours des modules + repères de coin
    for (let my = 0; my < cfg.modsY; my++)
      for (let mx = 0; mx < cfg.modsX; mx++) {
        const x0 = mx * cfg.modW;
        const y0 = my * cfg.modH;
        rectOutline(img, x0, y0, x0 + cfg.modW - 1, y0 + cfg.modH - 1, BLANC);
      }
    rect(img, 0, 0, 3, 3, ROUGE); // haut-gauche = rouge
    rect(img, w - 4, 0, w - 1, 3, VERT); // haut-droite = vert
    rect(img, 0, h - 4, 3, h - 1, BLEU); // bas-gauche = bleu
  } else if (etape === 1) { // damier 1 pixel
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + y) % 2) put(img, x, y, BLANC);
  } else if (etape === 2) { // barres de couleur
    ARC.forEach((c, i) => rect(img, idiv(i * w, 7), 0, idiv((i + 1) * w, 7) - 1, h - 1, c));
  } else { // une ligne qui descend (balayage)
    const y = idiv((k % 8) * h, 8);
    rect(img, 0, y, w - 1, y + Math.max(0, idiv(h, 8) - 1), BLANC);
  }
  return img;
};

export const BANQUES = ["croix", "ouvert_24h", "garde", "arc_en_ciel", "colombe", "serpent", "enchainement", "mire"] as const;

export const ANIMATIONS: Animation[] = [
  animCroix, animOuvert, animGarde, animArc, animColombe, animSerpent, animEnchainement, animMire,
];

/** Vrai si l'animation de la banque b a besoin d'un canvas pour cette configuration. */
export const besoinCanvas = (cfg: EnseigneConfig, b: number) => cfg.w > 16 && b >= 4 && b <= 6;
