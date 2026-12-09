import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  BANQUES, CONFIG_NAMES, besoinCanvas, encoderImage, genererBanque, makeConfig, newImg, put, simuler, Grid,
} from "@/lib/enseigne";
import { encodeFrames } from "@/lib/encoder";
import { crossRows } from "@/lib/patterns";

const aleatoire = (n: number, seed: number): Grid =>
  Uint8Array.from({ length: n }, (_, i) => ((i * 2654435761 + seed * 97) >>> 7) % 8);

describe("enseigne : configurations", () => {
  it("chaque EPROM est pleine", () => {
    for (const nom of CONFIG_NAMES) {
      const cfg = makeConfig(nom);
      expect(cfg.frameBytes * cfg.nframes).toBe(cfg.epromSize);
    }
    expect(makeConfig("reel")).toMatchObject({ w: 96, h: 112, chain: 672, nshift: 1024, epromSize: 524288 });
  });
});

describe("enseigne : encodeur et simulateur", () => {
  it("maquette : mêmes octets que l'encodeur 2764 de l'application pour une croix verte", () => {
    const cfg = makeConfig("maquette");
    const rows = crossRows(6, 0);
    const grid = new Uint8Array(256);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((rows[y] >> x) & 1) grid[y * 16 + x] = 2;
    expect(encoderImage(cfg, grid)).toEqual(encodeFrames([{ rows, repeat: 64 }]).bin.slice(0, 128));
  });

  it("simulation = image d'origine (8 couleurs) sur toutes les configurations", () => {
    for (const nom of CONFIG_NAMES) {
      const cfg = makeConfig(nom);
      const grid = aleatoire(cfg.w * cfg.h, 3);
      const mem = new Uint8Array(cfg.epromSize);
      mem.set(encoderImage(cfg, grid), cfg.frameBytes * 2);
      expect(simuler(cfg, mem, 2)).toEqual(grid);
    }
  });

  it("bits 6 et 7 toujours à 0", () => {
    const cfg = makeConfig("reel");
    const out = encoderImage(cfg, new Uint8Array(cfg.w * cfg.h).fill(7));
    expect(out.every((b) => (b & 0xc0) === 0)).toBe(true);
  });
});

describe("enseigne : banques", () => {
  it("les animations sans canvas se génèrent et passent la simulation", () => {
    for (const nom of CONFIG_NAMES) {
      const cfg = makeConfig(nom);
      BANQUES.forEach((_, b) => {
        if (besoinCanvas(cfg, b)) return;
        const banque = genererBanque(cfg, b);
        expect(banque.mem.length).toBe(cfg.epromSize);
        expect(banque.erreurs).toBe(0);
      });
    }
  });

  it("une image importée est rejouée en boucle", () => {
    const cfg = makeConfig("maquette");
    const a = newImg(16, 16);
    put(a, 0, 0, [255, 0, 0]);
    const b = newImg(16, 16);
    const banque = genererBanque(cfg, 2, { remplacement: { nom: "mon anim", images: [a, b] } });
    expect(banque.fichier).toBe("eprom2_mon_anim_2764.bin");
    expect(banque.vues[0][0]).toBe(1);
    expect(banque.vues[1][0]).toBe(0);
    expect(banque.vues[62][0]).toBe(1);
  });
});

describe("enseigne : fichier de référence", () => {
  it("maquette32, banque 1 = eprom1_ouvert_24h_2764.bin octet pour octet", () => {
    const attendu = new Uint8Array(readFileSync(path.resolve(__dirname, "../eprom1_ouvert_24h_2764.bin")));
    const banque = genererBanque(makeConfig("maquette32"), 1);
    expect(banque.fichier).toBe("eprom1_ouvert_24h_2764.bin");
    expect(banque.erreurs).toBe(0);
    expect(Buffer.from(banque.mem).equals(Buffer.from(attendu))).toBe(true);
  });
});
