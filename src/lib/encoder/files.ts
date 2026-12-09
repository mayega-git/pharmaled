import { EncoderConfig } from "./config";

/** Nom du fichier binaire de l'EPROM d'index e (0..3). */
export function binFileName(e: number, cfg: EncoderConfig): string {
  const name = (cfg.epromNames[e] || `EPROM${e + 1}`).replace(/[^A-Za-z0-9_-]/g, "_");
  return `eprom${e + 1}_${name}_${cfg.quadrantOrder[e]}.bin`;
}
