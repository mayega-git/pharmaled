/** Accès disque au dossier motifs/ (serveur uniquement). */
import { promises as fs } from "node:fs";
import path from "node:path";
import { SavedPattern, isValidId, parsePattern, slugify } from "./library";
import type { PatternFrame } from "./patterns";

export const MOTIFS_DIR = process.env.PHARMALED_MOTIFS_DIR ?? path.join(process.cwd(), "motifs");

export async function listMotifs(dir = MOTIFS_DIR): Promise<SavedPattern[]> {
  await fs.mkdir(dir, { recursive: true });
  const out: SavedPattern[] = [];
  for (const file of (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort()) {
    const id = file.slice(0, -5);
    if (!isValidId(id)) continue;
    try {
      const p = parsePattern(JSON.parse(await fs.readFile(path.join(dir, file), "utf8")), id);
      if (p) out.push(p);
    } catch {
      // fichier illisible : ignoré, les autres motifs restent disponibles
    }
  }
  return out.sort((a, b) => a.savedAt - b.savedAt);
}

export async function writeMotif(name: string, frames: PatternFrame[], dir = MOTIFS_DIR): Promise<SavedPattern> {
  const id = slugify(name);
  const p = parsePattern({ name, frames, savedAt: Date.now() }, id);
  if (!p) throw new Error("Motif invalide : il faut un nom et au moins une frame.");
  await fs.mkdir(dir, { recursive: true });
  const { id: _id, ...contenu } = p;
  void _id;
  await fs.writeFile(path.join(dir, `${id}.json`), JSON.stringify(contenu, null, 2) + "\n", "utf8");
  return p;
}

export async function removeMotif(id: string, dir = MOTIFS_DIR): Promise<void> {
  if (!isValidId(id)) throw new Error("Identifiant de motif invalide.");
  await fs.rm(path.join(dir, `${id}.json`), { force: true });
}
