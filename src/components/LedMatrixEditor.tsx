"use client";
/**
 * Éditeur 16×16 avec sélection de ligne.
 *  - L'ordre des lignes est fixé par l'application (L1 en haut … L16 en bas).
 *  - Seule la ligne sélectionnée est modifiable ; les autres sont grisées.
 *  - Clic (ou glisser) sur une LED de la ligne active pour l'allumer / l'éteindre.
 */
import { useRef } from "react";
import { MATRIX_SIZE, getPixel, setPixel } from "@/lib/matrix";

interface Props {
  rows: number[];
  activeRow: number | null;
  onSelectRow: (r: number | null) => void;
  onChange: (rows: number[]) => void;
}

export default function LedMatrixEditor({ rows, activeRow, onSelectRow, onChange }: Props) {
  const paint = useRef<boolean | null>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const apply = (r: number, c: number) => {
    if (r !== activeRow || paint.current === null) return;
    if (getPixel(rowsRef.current, r, c) === paint.current) return;
    const next = setPixel(rowsRef.current, r, c, paint.current);
    rowsRef.current = next;
    onChange(next);
  };

  return (
    <div
      className="matrix-editor"
      onPointerUp={() => (paint.current = null)}
      onPointerLeave={() => (paint.current = null)}
    >
      <div className="matrix-colheads" aria-hidden>
        <span />
        {Array.from({ length: MATRIX_SIZE }, (_, c) => (
          <span key={c} className={c === 8 ? "qsep" : undefined}>
            {c + 1}
          </span>
        ))}
      </div>
      {Array.from({ length: MATRIX_SIZE }, (_, r) => {
        const active = activeRow === r;
        const inactive = activeRow !== null && !active;
        return (
          <div
            key={r}
            className={`matrix-row${active ? " active" : ""}${inactive ? " inactive" : ""}${r === 8 ? " qsep" : ""}`}
          >
            <button
              type="button"
              className="row-label"
              onClick={() => onSelectRow(active ? null : r)}
              aria-pressed={active}
              title={`Ligne ${r + 1} — sortie Y${r % 8} du 74HC138, quadrants ${r < 8 ? "haut" : "bas"}`}
            >
              L{r + 1}
            </button>
            {Array.from({ length: MATRIX_SIZE }, (_, c) => {
              const on = getPixel(rows, r, c);
              return (
                <button
                  key={c}
                  type="button"
                  className={`led${on ? " on" : ""}${c === 8 ? " qsep" : ""}`}
                  disabled={!active}
                  aria-label={`Ligne ${r + 1}, colonne ${c + 1} : ${on ? "allumée" : "éteinte"}`}
                  onPointerDown={(e) => {
                    if (!active) return;
                    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
                    paint.current = !on;
                    apply(r, c);
                  }}
                  onPointerEnter={() => apply(r, c)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onChange(setPixel(rows, r, c, !on));
                    }
                  }}
                  onClick={(e) => e.preventDefault()}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
