import { describe, it, expect } from "vitest";
import {
  DEFAULT_ENCODER_CONFIG,
  EncoderConfig,
  encodeFrames,
  decodeSlice,
  columnsToByte,
  buildReadme,
} from "@/lib/encoder";
import { rowsFrom, emptyRows, setPixel } from "@/lib/matrix";
import { crossRows, scrollFrames, wordFrames, DEFAULT_SCROLL, DEFAULT_WORD } from "@/lib/patterns";

const cfg = DEFAULT_ENCODER_CONFIG;
const random = (seed: number) => rowsFrom((r, c) => ((r * 31 + c * 17 + seed * 7) * 2654435761) % 5 < 2);

describe("encodage par défaut", () => {
  it("place le pixel (0,0) sur le bit D0 de l'adresse 0 de l'EPROM 1", () => {
    const res = encodeFrames([{ rows: setPixel(emptyRows(), 0, 0, true), repeat: 1 }], cfg);
    expect(res.ok).toBe(true);
    expect(res.images).toHaveLength(4);
    expect(res.images[0].length).toBe(8192);
    expect(res.images[0][0]).toBe(0x01);
    expect(res.images[1][0]).toBe(0x00);
  });

  it("place le pixel (15,15) sur D7, ligne 7, EPROM 4 (BD)", () => {
    const res = encodeFrames([{ rows: setPixel(emptyRows(), 15, 15, true), repeat: 1 }], cfg);
    expect(res.images[3][7]).toBe(0x80);
    expect(res.images[3][6]).toBe(0x00);
  });

  it("répète chaque frame sur N tranches et conserve l'ordre", () => {
    const a = rowsFrom((r) => r === 0);
    const b = rowsFrom((r) => r === 1);
    const res = encodeFrames(
      [
        { rows: a, repeat: 2 },
        { rows: b, repeat: 3 },
      ],
      { ...cfg, fillMode: "ETEINT" },
    );
    const img = res.images[0];
    for (let s = 0; s < 2; s++) expect(img[s * 8 + 0]).toBe(0xff);
    for (let s = 2; s < 5; s++) {
      expect(img[s * 8 + 0]).toBe(0x00);
      expect(img[s * 8 + 1]).toBe(0xff);
    }
    expect(img[5 * 8 + 1]).toBe(0x00);
    expect(res.slicesUsed).toBe(5);
  });

  it("recopie la zone 0x000–0xFFF dans 0x1000–0x1FFF (A12 non reliée)", () => {
    const res = encodeFrames([{ rows: random(1), repeat: 7 }], cfg);
    for (const img of res.images) expect(Array.from(img.slice(4096))).toEqual(Array.from(img.slice(0, 4096)));
  });

  it("refuse une animation qui dépasse la capacité", () => {
    const res = encodeFrames([{ rows: random(1), repeat: 300 }, { rows: random(2), repeat: 300 }], cfg);
    expect(res.ok).toBe(false);
    expect(res.errors.join(" ")).toMatch(/Capacité dépassée/);
    expect(res.images).toHaveLength(0);
  });

  it("accepte exactement 512 tranches (4096 octets)", () => {
    const res = encodeFrames([{ rows: random(1), repeat: 512 }], cfg);
    expect(res.ok).toBe(true);
    expect(res.bytesUsed).toBe(4096);
  });

  it("accepte 8192 octets si les 13 bits d'adresse sont utilisés", () => {
    const res = encodeFrames([{ rows: random(1), repeat: 1024 }], { ...cfg, addressBits: 13 });
    expect(res.ok).toBe(true);
    expect(res.sliceCapacity).toBe(1024);
  });
});

describe("aller-retour encodage → décodage pour toutes les configurations", () => {
  const variants: Partial<EncoderConfig>[] = [];
  for (const bitOrder of ["D0_GAUCHE", "D7_GAUCHE"] as const)
    for (const activeLow of [false, true])
      for (const rowOrder of ["HAUT_EN_PREMIER", "BAS_EN_PREMIER"] as const)
        for (const addressLayout of ["LIGNE_BITS_BAS", "LIGNE_BITS_HAUTS"] as const)
          variants.push({ bitOrder, activeLow, rowOrder, addressLayout });
  variants.push({ quadrantOrder: ["BD", "BG", "HD", "HG"] });

  it.each(variants.map((v) => [JSON.stringify(v), v]))("%s", (_, v) => {
    const c = { ...cfg, ...(v as Partial<EncoderConfig>), fillMode: "ETEINT" as const };
    const frames = [0, 1, 2, 3].map((i) => ({ rows: random(i), repeat: i + 1 }));
    const res = encodeFrames(frames, c);
    expect(res.ok).toBe(true);
    for (const p of res.placements)
      for (let k = 0; k < p.sliceCount; k++)
        expect(decodeSlice(res.images, p.firstSlice + k, c)).toEqual(frames[p.frameIndex].rows);
  });
});

describe("options d'octet", () => {
  it("D7_GAUCHE inverse l'ordre des bits", () => {
    expect(columnsToByte(0b00000001, { ...cfg, bitOrder: "D7_GAUCHE" })).toBe(0b10000000);
  });
  it("activeLow inverse les bits et remplit avec 0xFF", () => {
    expect(columnsToByte(0b00000011, { ...cfg, activeLow: true })).toBe(0b11111100);
    const res = encodeFrames([{ rows: emptyRows(), repeat: 1 }], { ...cfg, activeLow: true, fillMode: "ETEINT" });
    expect(res.images[0][100]).toBe(0xff);
  });
  it("mode REPETER écrit des copies entières", () => {
    const res = encodeFrames([{ rows: random(3), repeat: 100 }], cfg);
    expect(res.copies).toBe(5);
    expect(decodeSlice(res.images, 450, cfg)).toEqual(random(3));
    expect(decodeSlice(res.images, 505, cfg)).toEqual(emptyRows());
  });
});

describe("motifs", () => {
  it("la croix est symétrique", () => {
    const rows = crossRows(6, 0);
    expect(rows[0]).toBe(0b0000011111100000);
    expect(rows[4]).toBe(0b0000011111100000);
    expect(rows[5]).toBe(0xffff);
    expect(rows[10]).toBe(0xffff);
    expect(rows[15]).toBe(rows[0]);
  });
  it("PHARMACIE donne 9 frames", () => {
    expect(wordFrames(DEFAULT_WORD)).toHaveLength(9);
  });
  it("le défilement commence et finit sur un écran vide", () => {
    const f = scrollFrames({ ...DEFAULT_SCROLL, text: "AB" });
    expect(f[0].rows).toEqual(emptyRows());
    expect(f[f.length - 1].rows).toEqual(emptyRows());
    const right = scrollFrames({ ...DEFAULT_SCROLL, text: "AB", direction: "droite" });
    expect(right).toHaveLength(f.length);
  });
  it("README décrit la configuration", () => {
    const frames = [{ rows: crossRows(6, 0), repeat: 32 }];
    const txt = buildReadme(frames, encodeFrames(frames, cfg), cfg);
    expect(txt).toMatch(/ACTIVE HAUTE/);
    expect(txt).toMatch(/eprom1_U3_HG\.bin/);
  });
});
