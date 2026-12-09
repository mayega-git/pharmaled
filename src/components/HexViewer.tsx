"use client";
/** Visualiseur hexadécimal d'une image EPROM (16 octets par ligne). */
import { useState } from "react";
import { hex } from "@/lib/encoder";

interface Props {
  images: Uint8Array[];
  names: string[];
}

const PAGE = 256;

export default function HexViewer({ images, names }: Props) {
  const [eprom, setEprom] = useState(0);
  const [page, setPage] = useState(0);
  const img = images[eprom];
  if (!img) return null;
  const pages = Math.ceil(img.length / PAGE);
  const start = page * PAGE;
  const lines = [];
  for (let a = start; a < Math.min(start + PAGE, img.length); a += 16) {
    const bytes = Array.from(img.slice(a, a + 16));
    lines.push(
      <div key={a} className="hex-line">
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
        <select value={eprom} onChange={(e) => setEprom(Number(e.target.value))}>
          {names.map((n, i) => (
            <option key={i} value={i}>
              {n}
            </option>
          ))}
        </select>
        <button className="btn small" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
          ◀
        </button>
        <span className="mono small">
          {hex(start, 4)}–{hex(Math.min(start + PAGE, img.length) - 1, 4)}
        </span>
        <button className="btn small" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1}>
          ▶
        </button>
      </div>
      <div className="hex-body mono">{lines}</div>
    </div>
  );
}
