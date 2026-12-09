/** Sauvegarde / chargement du projet (frames + configuration) au format JSON. */
import { Frame, createFrame, clampRepeat } from "./matrix";
import { DEFAULT_ENCODER_CONFIG, EncoderConfig } from "./encoder";

/** Fréquence d'horloge par défaut (Hz) utilisée pour la prévisualisation des durées. */
export const DEFAULT_CLOCK_HZ = 512;

export interface ProjectFile {
  format: "pharmaled-projet";
  version: 1;
  frames: { rows: number[]; repeat: number }[];
  encoder: EncoderConfig;
  clockHz: number;
}

export function serializeProject(frames: Frame[], encoder: EncoderConfig, clockHz: number): string {
  const data: ProjectFile = {
    format: "pharmaled-projet",
    version: 1,
    frames: frames.map((f) => ({ rows: f.rows, repeat: f.repeat })),
    encoder,
    clockHz,
  };
  return JSON.stringify(data, null, 2);
}

export function parseProject(text: string): { frames: Frame[]; encoder: EncoderConfig; clockHz: number } {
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
    encoder: { ...DEFAULT_ENCODER_CONFIG, ...(data.encoder ?? {}) },
    clockHz: typeof data.clockHz === "number" && data.clockHz > 0 ? data.clockHz : DEFAULT_CLOCK_HZ,
  };
}
