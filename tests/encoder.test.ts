import { describe, it, expect } from "vitest";
import {
  EPROM_SIZE,
  IMAGE_BYTES,
  IMAGE_COUNT,
  addressOf,
  decodeImage,
  encodeFrames,
  buildReadme,
} from "@/lib/encoder";
import { rowsFrom, emptyRows, setPixel } from "@/lib/matrix";
import { crossRows, scrollFrames, wordFrames, DEFAULT_SCROLL, DEFAULT_WORD } from "@/lib/patterns";

const random = (seed: number) => rowsFrom((r, c) => ((r * 31 + c * 17 + seed * 7) * 2654435761) % 5 < 2);
const memRow = (bin: Uint8Array, F: number, m: number) => Array.from(bin.slice(addressOf(F, m, 0), addressOf(F, m, 16)));

describe("encodeur EPROM 2764 unique", () => {
  it("produit exactement 8192 octets, 64 images de 128 octets", () => {
    const res = encodeFrames([{ rows: emptyRows(), repeat: 1 }]);
    expect(res.ok).toBe(true);
    expect(res.bin.length).toBe(EPROM_SIZE);
    expect(IMAGE_COUNT * IMAGE_BYTES).toBe(EPROM_SIZE);
  });

  it("adresse = F × 128 + m × 16 + j", () => {
    expect(addressOf(0, 0, 0)).toBe(0);
    expect(addressOf(0, 0, 15)).toBe(15);
    expect(addressOf(0, 7, 15)).toBe(127);
    expect(addressOf(1, 0, 0)).toBe(128);
    expect(addressOf(63, 7, 15)).toBe(8191);
  });

  it("croix pleine : exemple de référence (image 0, lignes mémoire 0 et 4)", () => {
    const res = encodeFrames([{ rows: crossRows(6, 0), repeat: 64 }]);
    const h = (xs: number[]) => xs.map((b) => b.toString(16).padStart(2, "0")).join(" ");
    expect(h(memRow(res.bin, 0, 0))).toBe("10 10 10 10 10 12 12 12 12 12 12 10 10 10 10 10");
    expect(h(memRow(res.bin, 0, 4))).toBe("02 02 02 02 02 12 12 12 12 12 12 02 02 02 02 02");
  });

  it("image fixe : les 64 images sont identiques", () => {
    const res = encodeFrames([{ rows: random(3), repeat: 1 }]);
    const first = res.bin.slice(0, IMAGE_BYTES);
    for (let F = 1; F < IMAGE_COUNT; F++) expect(res.bin.slice(F * IMAGE_BYTES, (F + 1) * IMAGE_BYTES)).toEqual(first);
  });

  it("colonnes inversées et lignes décalées d'une", () => {
    // Ligne 0, colonne 0 (haut-gauche) : ligne mémoire 7, octet j = 15, bit 1.
    let res = encodeFrames([{ rows: setPixel(emptyRows(), 0, 0, true), repeat: 1 }]);
    expect(res.bin[addressOf(0, 7, 15)]).toBe(0x02);
    expect(Array.from(res.bin.slice(0, IMAGE_BYTES)).filter((b) => b).length).toBe(1);
    // Ligne 9, colonne 15 : ligne mémoire 0, octet j = 0, bit 4.
    res = encodeFrames([{ rows: setPixel(emptyRows(), 9, 15, true), repeat: 1 }]);
    expect(res.bin[addressOf(0, 0, 0)]).toBe(0x10);
  });

  it("seuls les bits 1 et 4 sont utilisés (bits 6 et 7 à 0)", () => {
    const res = encodeFrames([{ rows: new Array(16).fill(0xffff), repeat: 1 }]);
    expect(new Set(res.bin)).toEqual(new Set([0x12]));
  });

  it("décodage inverse = image d'origine, frame par frame", () => {
    const frames = [0, 1, 2, 3].map((s) => ({ rows: random(s), repeat: 2 }));
    const res = encodeFrames(frames);
    expect(res.ok).toBe(true);
    for (let F = 0; F < IMAGE_COUNT; F++) expect(decodeImage(res.bin, F)).toEqual(frames[Math.floor((F % 8) / 2)].rows);
  });

  it("refuse une animation de plus de 64 images", () => {
    const res = encodeFrames([{ rows: emptyRows(), repeat: 40 }, { rows: emptyRows(), repeat: 30 }]);
    expect(res.ok).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it("avertit si la passe ne divise pas 64", () => {
    expect(encodeFrames([{ rows: emptyRows(), repeat: 3 }]).warnings.length).toBe(1);
    expect(encodeFrames([{ rows: emptyRows(), repeat: 4 }]).warnings.length).toBe(0);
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
  it("README décrit le fichier unique", () => {
    const frames = [{ rows: crossRows(6, 0), repeat: 64 }];
    const txt = buildReadme(frames, encodeFrames(frames));
    expect(txt).toMatch(/pharmaled_2764\.bin/);
    expect(txt).toMatch(/8192/);
  });
});
