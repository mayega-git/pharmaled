/**
 * Export navigateur : ZIP (1 .bin + README + projet JSON) et fichiers isolés.
 */
import JSZip from "jszip";
import { BIN_FILE_NAME, EncodeResult, buildReadme, EncodableFrame } from "./encoder";

export async function buildZip(frames: EncodableFrame[], result: EncodeResult, projectJson: string): Promise<Blob> {
  if (!result.ok) throw new Error(result.errors.join("\n"));
  const zip = new JSZip();
  zip.file(BIN_FILE_NAME, result.bin, { binary: true });
  zip.file("README.txt", buildReadme(frames, result));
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
