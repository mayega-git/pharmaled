"use client";
/** Visualiseur hexadécimal du fichier EPROM, une image (128 octets) par page, une ligne mémoire par ligne. */
import { useState } from "react";
import { hex, IMAGE_BYTES, IMAGE_COUNT, COLUMNS, displayRowOf } from "@/lib/encoder";

interface Props {
  bin: Uint8Array;
}

export default function HexViewer({ bin }: Props) {
  const [image, setImage] = useState(0);
  const start = image * IMAGE_BYTES;
  const lines = [];
  for (let m = 0; m * COLUMNS < IMAGE_BYTES; m++) {
    const a = start + m * COLUMNS;
    const bytes = Array.from(bin.slice(a, a + COLUMNS));
    const y = displayRowOf(m);
    lines.push(
      <div key={a} className="hex-line" title={`Ligne mémoire ${m} : lignes ${y + 1} et ${y + 9} du panneau`}>
        <span className="hex-addr">{hex(a, 4).slice(2)}</span>
        <span className="hex-bytes">
          {bytes.map((b, i) => (
            <span key={i} className={`${b ? "nz" : ""}${i === 8 ? " gap" : ""}`}>
              {b.toString(16).toUpperCase().padStart(2, "0")}
            </span>
          ))}
        </span>
      </div>,
    );
  }
  return (
    <div className="hex-viewer">
      <div className="btn-row">
        <button className="btn small" onClick={() => setImage((p) => Math.max(0, p - 1))} disabled={image === 0}>
          ◀
        </button>
        <span className="mono small">
          Image {image} · {hex(start, 4)}–{hex(start + IMAGE_BYTES - 1, 4)}
        </span>
        <button
          className="btn small"
          onClick={() => setImage((p) => Math.min(IMAGE_COUNT - 1, p + 1))}
          disabled={image >= IMAGE_COUNT - 1}
        >
          ▶
        </button>
      </div>
      <div className="hex-body mono">{lines}</div>
    </div>
  );
}
