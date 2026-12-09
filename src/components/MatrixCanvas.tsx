"use client";
/** Rendu léger (canvas) d'une frame 16×16 : vignettes et prévisualisations. */
import { useEffect, useRef } from "react";
import { MATRIX_SIZE } from "@/lib/matrix";

interface Props {
  rows: number[];
  size?: number;
  className?: string;
  showQuadrants?: boolean;
  title?: string;
}

export default function MatrixCanvas({ rows, size = 96, className, showQuadrants = false, title }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    cv.width = size * dpr;
    cv.height = size * dpr;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const cell = size / MATRIX_SIZE;
    ctx.fillStyle = "#050806";
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < MATRIX_SIZE; r++)
      for (let c = 0; c < MATRIX_SIZE; c++) {
        const on = ((rows[r] ?? 0) >> c) & 1;
        ctx.fillStyle = on ? "#2bff7a" : "#123220";
        ctx.beginPath();
        ctx.arc(c * cell + cell / 2, r * cell + cell / 2, cell * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    if (showQuadrants) {
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
    }
  }, [rows, size, showQuadrants]);
  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: size, height: size }}
      role="img"
      aria-label={title ?? "Aperçu de la matrice 16×16"}
    />
  );
}
