/**
 * Export navigateur : ZIP (4 .bin + README + projet JSON) et fichiers isolés.
 */
import JSZip from "jszip";
import { EncoderConfig, EncodeResult, binFileName, buildReadme, EncodableFrame } from "./encoder";

export async function buildZip(
  frames: EncodableFrame[],
  result: EncodeResult,
  cfg: EncoderConfig,
  projectJson: string,
): Promise<Blob> {
  if (!result.ok) throw new Error(result.errors.join("\n"));
  const zip = new JSZip();
  result.images.forEach((img, e) => zip.file(binFileName(e, cfg), img, { binary: true }));
  zip.file("README.txt", buildReadme(frames, result, cfg));
  zip.file("projet_pharmaled.json", projectJson);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBytes(bytes: Uint8Array, filename: string): void {
  downloadBlob(new Blob([bytes as BlobPart], { type: "application/octet-stream" }), filename);
}
