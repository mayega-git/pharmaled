"use client";
/** Onglet « Export EPROM » : vérification et téléchargement du fichier unique de l'EPROM 2764. */
import { useMemo, useState } from "react";
import CapacityBar from "./CapacityBar";
import HexViewer from "./HexViewer";
import MatrixCanvas from "./MatrixCanvas";
import { BIN_FILE_NAME, EPROM_SIZE, IMAGE_BYTES, IMAGE_COUNT, buildReadme, decodeImage, encodeFrames } from "@/lib/encoder";
import { buildZip, downloadBlob, downloadBytes } from "@/lib/exporter";
import { serializeProject } from "@/lib/project";
import type { ProjectAction, ProjectState } from "@/hooks/useProject";

interface Props {
  state: ProjectState;
  dispatch: (a: ProjectAction) => void;
}

export default function ExportView({ state, dispatch }: Props) {
  const frames = state.frames;
  const result = useMemo(() => encodeFrames(frames), [frames]);
  const [image, setImage] = useState(0);
  const [busy, setBusy] = useState(false);

  const decoded = useMemo(() => (result.ok ? decodeImage(result.bin, image) : null), [result, image]);
  const pass = result.imagesUsed > 0 ? image % result.imagesUsed : 0;
  const owner = result.placements.find((p) => pass >= p.firstImage && pass < p.firstImage + p.imageCount);

  const exportZip = async () => {
    setBusy(true);
    try {
      const blob = await buildZip(frames, result, serializeProject(frames, state.clockHz));
      downloadBlob(blob, "pharmaled_eprom.zip");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="export-layout">
      <div className="export-col">
        <section className="panel">
          <h3>Format du fichier</h3>
          <p className="small">
            Une seule EPROM 2764 pour tout le panneau : {EPROM_SIZE} octets = {IMAGE_COUNT} images de {IMAGE_BYTES} octets.
          </p>
          <ul className="small">
            <li>adresse = F × 128 + m × 16 + j (F = image sur A7–A12, m = ligne mémoire sur A4–A6, j = octet sur A0–A3)</li>
            <li>colonne affichée = 15 − j (l’octet j = 0 part en premier dans les 74HC595)</li>
            <li>ligne mémoire m → ligne (m + 1) mod 8 en haut et cette ligne + 8 en bas</li>
            <li>octet : bit 1 = vert haut, bit 4 = vert bas (bits 0/2 et 3/5 = rouge/bleu, à 0 ; bits 6 et 7 à 0)</li>
          </ul>
        </section>
        <section className="panel">
          <h3>Horloge (prévisualisation uniquement)</h3>
          <label className="field">
            Fréquence de l’horloge du montage (Hz)
            <input type="number" min={1} value={state.clockHz} onChange={(e) => dispatch({ type: "clock", hz: Number(e.target.value) })} />
          </label>
          <p className="muted small">
            Sert à calculer la durée réelle des frames dans les aperçus (durée = répétitions × {IMAGE_BYTES} / fréquence).
            N’influence pas le fichier généré.
          </p>
        </section>
      </div>

      <div className="export-col">
        <section className="panel">
          <h3>Génération</h3>
          <CapacityBar used={result.imagesUsed} capacity={IMAGE_COUNT} />
          <p className="muted small">
            {frames.length} frame(s) · {result.imagesUsed} / {IMAGE_COUNT} images · taille du fichier : {EPROM_SIZE} octets (2764)
            {result.ok && <> · {result.copies} passe(s) de l’animation en mémoire</>}
          </p>
          {result.errors.map((e, i) => (
            <p key={i} className="error-text">
              {e}
            </p>
          ))}
          {result.warnings.map((w, i) => (
            <p key={i} className="warn-text">
              {w}
            </p>
          ))}
          <div className="btn-row">
            <button className="btn primary big" onClick={exportZip} disabled={!result.ok || busy}>
              ⬇ Télécharger le ZIP (.bin + README)
            </button>
          </div>
          <div className="file-list">
            {result.ok && (
              <button className="btn small" onClick={() => downloadBytes(result.bin, BIN_FILE_NAME)}>
                {BIN_FILE_NAME}
              </button>
            )}
            {result.ok && (
              <button
                className="btn small"
                onClick={() => downloadBlob(new Blob([buildReadme(frames, result)], { type: "text/plain;charset=utf-8" }), "README.txt")}
              >
                README.txt
              </button>
            )}
          </div>
        </section>

        {result.ok && decoded && (
          <section className="panel">
            <h3>Relecture du binaire</h3>
            <p className="muted small">Image reconstruite à partir du fichier généré (décodage inverse), image par image.</p>
            <div className="readback">
              <MatrixCanvas rows={decoded} size={160} showQuadrants />
              <div>
                <label className="field">
                  Image {image} / {IMAGE_COUNT - 1}
                  <input type="range" min={0} max={IMAGE_COUNT - 1} value={image} onChange={(e) => setImage(Number(e.target.value))} />
                </label>
                <p className="mono small">
                  Adresses {image * IMAGE_BYTES}–{image * IMAGE_BYTES + IMAGE_BYTES - 1}
                  <br />
                  {owner ? `Frame ${owner.frameIndex + 1}` : ""}
                </p>
              </div>
            </div>
          </section>
        )}

        {result.ok && (
          <section className="panel">
            <h3>Contenu hexadécimal</h3>
            <HexViewer bin={result.bin} />
          </section>
        )}
      </div>
    </div>
  );
}
