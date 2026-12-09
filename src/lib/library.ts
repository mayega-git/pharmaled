/**
 * Bibliothèque « Mes motifs » : un fichier JSON par motif dans le dossier
 * `motifs/` de l'application. Ce module est partagé :
 * - validation (client et serveur) ;
 * - appels à la route /api/motifs (client).
 * L'accès disque est dans src/lib/motifsStore.ts (serveur uniquement).
 */
import { clampRepeat, normalizeRows } from "./matrix";
import type { PatternFrame } from "./patterns";

export interface SavedPattern {
  /** Nom du fichier sans extension (motifs/<id>.json). */
  id: string;
  name: string;
  frames: PatternFrame[];
  savedAt: number;
}

/** Nom de fichier sûr dérivé du nom du motif (pas de « / », « .. », etc.). */
export function slugify(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "motif"
  );
}

export const isValidId = (id: string) => /^[a-z0-9_]{1,60}$/.test(id);

/** Valide et normalise un motif ; retourne null s'il est inutilisable. */
export function parsePattern(data: unknown, id: string): SavedPattern | null {
  const p = data as { name?: unknown; frames?: unknown; savedAt?: unknown } | null;
  if (!p || typeof p.name !== "string" || !p.name.trim() || !Array.isArray(p.frames)) return null;
  const frames: PatternFrame[] = p.frames
    .filter((f: unknown) => !!f && Array.isArray((f as { rows?: unknown }).rows))
    .map((f: { rows: number[]; repeat: number }) => ({ rows: normalizeRows(f.rows), repeat: clampRepeat(f.repeat) }));
  if (frames.length === 0) return null;
  return { id, name: p.name.trim(), frames, savedAt: Number(p.savedAt) || 0 };
}

async function call<T>(init: RequestInit & { query?: string } = {}): Promise<T> {
  const res = await fetch(`/api/motifs${init.query ?? ""}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Erreur ${res.status}`);
  return body as T;
}

export const loadLibrary = () => call<SavedPattern[]>();

/** Enregistre (ou remplace, si même nom) un motif. Retourne la liste à jour. */
export const savePattern = (name: string, frames: PatternFrame[]) =>
  call<SavedPattern[]>({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, frames }),
  });

export const deletePattern = (id: string) =>
  call<SavedPattern[]>({ method: "DELETE", query: `?id=${encodeURIComponent(id)}` });
