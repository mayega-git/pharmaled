"use client";
/** Onglet « Export EPROM » : configuration, vérification, téléchargement. */
import { useMemo, useState } from "react";
import EncoderSettings from "./EncoderSettings";
import CapacityBar from "./CapacityBar";
import HexViewer from "./HexViewer";
import MatrixCanvas from "./MatrixCanvas";
import { binFileName, buildReadme, decodeSlice, encodeFrames, QUADRANT_LABELS } from "@/lib/encoder";
import { buildZip, downloadBlob, downloadBytes } from "@/lib/exporter";
import { serializeProject } from "@/lib/project";
import type { ProjectAction, ProjectState } from "@/hooks/useProject";

interface Props {
  state: ProjectState;
  dispatch: (a: ProjectAction) => void;
  resetEncoder: () => void;
}

export default function ExportView({ state, dispatch, resetEncoder }: Props) {
  const cfg = state.encoder;
  const frames = state.frames;
  const result = useMemo(() => encodeFrames(frames, cfg), [frames, cfg]);
  const [slice, setSlice] = useState(0);
  const [busy, setBusy] = useState(false);
  const names = [0, 1, 2, 3].map((e) => binFileName(e, cfg));

  const decoded = useMemo(
    () => (result.ok ? decodeSlice(result.images, Math.min(slice, result.sliceCapacity - 1), cfg) : null),
    [result, slice, cfg],
  );
  const sliceOwner = result.placements.find((p) => slice >= p.firstSlice && slice < p.firstSlice + p.sliceCount);

  const exportZip = async () => {
    setBusy(true);
    try {
      const blob = await buildZip(frames, result, cfg, serializeProject(frames, cfg, state.clockHz));
      downloadBlob(blob, "pharmaled_eprom.zip");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="export-layout">
      <div className="export-col">
        <div className="assumption-banner" role="note">
          <b>⚠ Format à vérifier sur votre montage.</b> Le format par défaut est déduit du schéma Proteus du rapport :
          compteur 74HC4040 Q0–Q2 → 74HC138 et A0–A2, Q3–Q11 → A3–A11, A12 non reliée, D0–D7 → colonnes,
          U3/U4/U5/U6 → quadrants haut-gauche / haut-droite / bas-gauche / bas-droite. La polarité, le sens des colonnes
          et l’ordre des lignes n’ont pas pu être confirmés : testez d’abord en simulation et ajustez ci-dessous.
        </div>
        <EncoderSettings cfg={cfg} onChange={(patch) => dispatch({ type: "encoder", patch })} onReset={resetEncoder} />
        <section className="panel">
          <h3>Horloge (prévisualisation uniquement)</h3>
          <label className="field">
            Fréquence de l’horloge du montage (Hz)
            <input type="number" min={1} value={state.clockHz} onChange={(e) => dispatch({ type: "clock", hz: Number(e.target.value) })} />
          </label>
          <p className="muted small">
            Sert à calculer la durée réelle des frames dans les aperçus (durée = répétitions × 8 / fréquence). N’influence
            pas les fichiers générés.
          </p>
        </section>
      </div>

      <div className="export-col">
        <section className="panel">
          <h3>Génération</h3>
          <CapacityBar used={result.bytesUsed} capacity={result.bytesAddressable} />
          <p className="muted small">
            {frames.length} frame(s) · {result.slicesUsed} / {result.sliceCapacity} tranches · taille de chaque fichier :{" "}
            {cfg.epromSize} octets (27C64)
            {result.ok && cfg.fillMode === "REPETER" && <> · {result.copies} copie(s) de l’animation en mémoire</>}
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
              ⬇ Télécharger le ZIP (4 .bin + README)
            </button>
          </div>
          <div className="file-list">
            {result.ok &&
              result.images.map((img, e) => (
                <button key={e} className="btn small" onClick={() => downloadBytes(img, names[e])}>
                  {names[e]} <span className="muted">· {QUADRANT_LABELS[cfg.quadrantOrder[e]]}</span>
                </button>
              ))}
            {result.ok && (
              <button
                className="btn small"
                onClick={() => downloadBlob(new Blob([buildReadme(frames, result, cfg)], { type: "text/plain;charset=utf-8" }), "README.txt")}
              >
                README.txt
              </button>
            )}
          </div>
        </section>

        {result.ok && decoded && (
          <section className="panel">
            <h3>Relecture des binaires</h3>
            <p className="muted small">
              Image reconstruite à partir des 4 fichiers générés (décodage inverse), tranche par tranche, comme le verrait le
              montage avec cette configuration.
            </p>
            <div className="readback">
              <MatrixCanvas rows={decoded} size={160} showQuadrants />
              <div>
                <label className="field">
                  Tranche {slice} / {result.sliceCapacity - 1}
                  <input type="range" min={0} max={result.sliceCapacity - 1} value={slice} onChange={(e) => setSlice(Number(e.target.value))} />
                </label>
                <p className="mono small">
                  Compteur {slice * 8}–{slice * 8 + 7}
                  <br />
                  {sliceOwner ? `Frame ${sliceOwner.frameIndex + 1}` : slice < result.slicesUsed ? "" : cfg.fillMode === "REPETER" ? "Copie / remplissage" : "Remplissage"}
                </p>
              </div>
            </div>
          </section>
        )}

        {result.ok && (
          <section className="panel">
            <h3>Contenu hexadécimal</h3>
            <HexViewer images={result.images} names={names} />
          </section>
        )}
      </div>
    </div>
  );
}
