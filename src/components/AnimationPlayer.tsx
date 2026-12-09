"use client";
/**
 * Lecteur d'animation : affiche les frames avec leur durée réelle
 * (répétitions × 128 coups d'horloge / fréquence d'horloge).
 */
import { useEffect, useRef, useState } from "react";
import MatrixCanvas from "./MatrixCanvas";
import { IMAGE_BYTES } from "@/lib/encoder";

export interface PlayableFrame {
  rows: number[];
  repeat: number;
}

interface Props {
  frames: PlayableFrame[];
  clockHz: number;
  size?: number;
  autoPlay?: boolean;
  onFrame?: (index: number | null) => void;
  compact?: boolean;
}

export function frameDurationMs(repeat: number, clockHz: number, speed = 1): number {
  return ((repeat * IMAGE_BYTES) / clockHz) * 1000 / speed;
}

export default function AnimationPlayer({ frames, clockHz, size = 200, autoPlay = false, onFrame, compact }: Props) {
  const [playing, setPlaying] = useState(autoPlay);
  const [index, setIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const raf = useRef<number | null>(null);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  useEffect(() => {
    if (index >= frames.length) setIndex(0);
  }, [frames.length, index]);

  useEffect(() => {
    if (!playing || frames.length === 0) {
      onFrameRef.current?.(null);
      return;
    }
    let i = index < frames.length ? index : 0;
    let start = performance.now();
    const tick = (now: number) => {
      let elapsed = now - start;
      let d = frameDurationMs(frames[i].repeat, clockHz, speed);
      while (elapsed >= d) {
        elapsed -= d;
        start += d;
        i += 1;
        if (i >= frames.length) {
          if (!loop) {
            setPlaying(false);
            setIndex(frames.length - 1);
            return;
          }
          i = 0;
        }
        d = frameDurationMs(frames[i].repeat, clockHz, speed);
      }
      setIndex(i);
      onFrameRef.current?.(i);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, frames, clockHz, speed, loop]);

  const total = frames.reduce((s, f) => s + frameDurationMs(f.repeat, clockHz), 0);
  const cur = frames[Math.min(index, frames.length - 1)];

  return (
    <div className={`player${compact ? " compact" : ""}`}>
      <div className="player-screen">
        {cur ? <MatrixCanvas rows={cur.rows} size={size} showQuadrants /> : <div className="empty">Aucune frame</div>}
      </div>
      <div className="player-controls">
        <button className="btn primary" onClick={() => setPlaying((p) => !p)} disabled={frames.length === 0}>
          {playing ? "⏸ Pause" : "▶ Lire"}
        </button>
        <button className="btn" onClick={() => { setPlaying(false); setIndex(0); }} title="Revenir au début">
          ⏮
        </button>
        <button
          className="btn"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={playing}
          title="Frame précédente"
        >
          ◀
        </button>
        <button
          className="btn"
          onClick={() => setIndex((i) => Math.min(frames.length - 1, i + 1))}
          disabled={playing}
          title="Frame suivante"
        >
          ▶
        </button>
        <span className="muted mono">
          {frames.length ? Math.min(index, frames.length - 1) + 1 : 0}/{frames.length}
        </span>
      </div>
      {!compact && (
        <div className="player-controls">
          <label className="inline">
            Vitesse
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
              {[0.25, 0.5, 1, 2, 4].map((s) => (
                <option key={s} value={s}>
                  ×{s}
                </option>
              ))}
            </select>
          </label>
          <label className="inline">
            <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> Boucle
          </label>
          <span className="muted">Durée d’un cycle : {(total / 1000).toFixed(2)} s</span>
        </div>
      )}
    </div>
  );
}
