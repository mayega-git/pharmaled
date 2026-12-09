/** Sauvegarde / chargement du projet (frames + horloge) au format JSON. */
import { Frame, createFrame, clampRepeat } from "./matrix";

/** Fréquence d'horloge par défaut (Hz) utilisée pour la prévisualisation des durées. */
export const DEFAULT_CLOCK_HZ = 512;

export interface ProjectFile {
  format: "pharmaled-projet";
  version: 2;
  /** repeat = nombre d'images de 128 octets dans l'EPROM 2764. */
  frames: { rows: number[]; repeat: number }[];
  clockHz: number;
}

export function serializeProject(frames: Frame[], clockHz: number): string {
  const data: ProjectFile = {
    format: "pharmaled-projet",
    version: 2,
    frames: frames.map((f) => ({ rows: f.rows, repeat: f.repeat })),
    clockHz,
  };
  return JSON.stringify(data, null, 2);
}

/** Les anciens fichiers (version 1, avec champ `encoder`) restent lisibles : ce champ est ignoré. */
export function parseProject(text: string): { frames: Frame[]; clockHz: number } {
  const data = JSON.parse(text) as Partial<ProjectFile>;
  if (
    data.format !== "pharmaled-projet" ||
    !Array.isArray(data.frames) ||
    data.frames.some((f) => typeof f !== "object" || f === null)
  )
    throw new Error("Fichier de projet PharmaLED invalide.");
  const frames = data.frames.map((f) => createFrame(f.rows, clampRepeat(f.repeat)));
  if (frames.length === 0) frames.push(createFrame());
  return {
    frames,
    clockHz: typeof data.clockHz === "number" && data.clockHz > 0 ? data.clockHz : DEFAULT_CLOCK_HZ,
  };
}
