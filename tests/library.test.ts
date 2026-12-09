import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parsePattern, slugify, isValidId } from "@/lib/library";
import { listMotifs, removeMotif, writeMotif } from "@/lib/motifsStore";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "motifs-"));
});

describe("bibliothèque Mes motifs (dossier motifs/)", () => {
  it("enregistre un fichier par motif, relu par listMotifs", async () => {
    await writeMotif("Croix clignotante", [{ rows: [1, 2], repeat: 999 }], dir);
    expect(readdirSync(dir)).toEqual(["croix_clignotante.json"]);
    const list = await listMotifs(dir);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: "croix_clignotante", name: "Croix clignotante" });
    expect(list[0].frames[0].rows).toHaveLength(16);
    expect(list[0].frames[0].repeat).toBe(64);
  });

  it("même nom = fichier remplacé ; suppression", async () => {
    await writeMotif("A", [{ rows: [1], repeat: 1 }], dir);
    await writeMotif("A", [{ rows: [2], repeat: 1 }, { rows: [3], repeat: 1 }], dir);
    expect((await listMotifs(dir))[0].frames).toHaveLength(2);
    await removeMotif("a", dir);
    expect(await listMotifs(dir)).toEqual([]);
  });

  it("ignore les fichiers invalides et refuse les chemins dangereux", async () => {
    writeFileSync(path.join(dir, "casse.json"), "{pas du json");
    writeFileSync(path.join(dir, "vide.json"), JSON.stringify({ name: "x", frames: [] }));
    expect(await listMotifs(dir)).toEqual([]);
    await expect(removeMotif("../package", dir)).rejects.toThrow();
    expect(slugify("../../etc/passwd")).toBe("etc_passwd");
    expect(isValidId("..")).toBe(false);
    await expect(writeMotif("  ", [{ rows: [1], repeat: 1 }], dir)).rejects.toThrow();
    expect(parsePattern({ name: "ok", frames: [{ rows: [] }] }, "ok")?.frames[0].repeat).toBe(1);
  });
});
