"use client";
/** Affiche, en temps réel, les octets EPROM produits pour la ligne active. */
import { EncoderConfig, columnsToByte, hex, QuadrantId, QUADRANT_LABELS } from "@/lib/encoder";

interface Props {
  rows: number[];
  row: number;
  cfg: EncoderConfig;
}

export default function RowBytes({ rows, row, cfg }: Props) {
  const top = row < 8;
  const local = row % 8;
  const hwRow = cfg.rowOrder === "HAUT_EN_PREMIER" ? local : 7 - local;
  const quads: QuadrantId[] = top ? ["HG", "HD"] : ["BG", "BD"];
  return (
    <div className="row-bytes">
      {quads.map((q) => {
        const e = cfg.quadrantOrder.indexOf(q);
        const logical = ((rows[row] ?? 0) >> (q === "HG" || q === "BG" ? 0 : 8)) & 0xff;
        const b = columnsToByte(logical, cfg);
        return (
          <div key={q} className="row-byte">
            <span className="muted">
              EPROM {e + 1} ({cfg.epromNames[e]}) · {QUADRANT_LABELS[q]}
            </span>
            <span className="mono big">{hex(b)}</span>
            <span className="mono muted">
              {b.toString(2).padStart(8, "0")} <small>(D7…D0)</small>
            </span>
          </div>
        );
      })}
      <p className="muted small">
        Ligne matérielle Y{hwRow} du 74HC138 · adresse dans la 1re tranche de la frame : base + {hwRow}
      </p>
    </div>
  );
}
