"use client";
/** Affiche, en temps réel, les 16 octets EPROM de la ligne mémoire qui contient la ligne active. */
import { hex, memRowBytes, memRowOf, MEMORY_ROWS, COLUMNS } from "@/lib/encoder";

interface Props {
  rows: number[];
  row: number;
}

export default function RowBytes({ rows, row }: Props) {
  const m = memRowOf(row);
  const y = row % MEMORY_ROWS;
  const bytes = memRowBytes(rows, m);
  return (
    <div className="row-bytes">
      <p className="mono small">
        j = 0…15 : {bytes.map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" ")}
      </p>
      <p className="muted small">
        Ligne mémoire m = {m} (lignes L{y + 1} en haut et L{y + 9} en bas) · adresses de l’image F : F × 128 +{" "}
        {hex(m * COLUMNS, 2)} à F × 128 + {hex(m * COLUMNS + COLUMNS - 1, 2)} · octet j = colonne {COLUMNS - 1} − j
      </p>
    </div>
  );
}
