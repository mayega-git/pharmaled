"use client";
/** Onglet « Dessin & animation ». */
import { useEffect, useState } from "react";
import LedMatrixEditor from "./LedMatrixEditor";
import FrameTimeline from "./FrameTimeline";
import AnimationPlayer from "./AnimationPlayer";
import RowBytes from "./RowBytes";
import SavePatternPanel from "./SavePatternPanel";
import { IMAGE_BYTES } from "@/lib/encoder";
import { MAX_REPEAT, ROW_MASK, MATRIX_SIZE, invertRows, mirrorHorizontal, mirrorVertical, shiftRows, emptyRows, countOn } from "@/lib/matrix";
import type { ProjectAction, ProjectState } from "@/hooks/useProject";

interface Props {
  state: ProjectState;
  dispatch: (a: ProjectAction) => void;
}

export default function EditorView({ state, dispatch }: Props) {
  const [activeRow, setActiveRow] = useState<number | null>(0);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const frame = state.frames[state.current];
  const rows = frame.rows;

  const setRows = (next: number[]) => dispatch({ type: "setRows", rows: next });
  const setRow = (value: number) => {
    if (activeRow === null) return;
    const next = [...rows];
    next[activeRow] = value & ROW_MASK;
    setRows(next);
  };

  // Raccourcis clavier : ↑/↓ changent de ligne, Ctrl+Z / Ctrl+Y annuler / rétablir, ←/→ changent de frame.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? "redo" : "undo" });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        dispatch({ type: "redo" });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveRow((r) => (r === null ? 0 : Math.min(MATRIX_SIZE - 1, r + 1)));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveRow((r) => (r === null ? 0 : Math.max(0, r - 1)));
      } else if (e.key === "Escape") {
        setActiveRow(null);
      } else if (e.key === "PageDown" || (e.altKey && e.key === "ArrowRight")) {
        dispatch({ type: "select", index: state.current + 1 });
      } else if (e.key === "PageUp" || (e.altKey && e.key === "ArrowLeft")) {
        dispatch({ type: "select", index: state.current - 1 });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, state.current]);

  const durationMs = ((frame.repeat * IMAGE_BYTES) / state.clockHz) * 1000;

  return (
    <div className="editor-layout">
      <section className="panel editor-main">
        <header className="panel-head">
          <h2>
            Frame {state.current + 1} / {state.frames.length}
          </h2>
          <div className="btn-row">
            <button className="btn" onClick={() => dispatch({ type: "undo" })} disabled={state.past.length === 0} title="Annuler (Ctrl+Z)">
              ↶ Annuler
            </button>
            <button className="btn" onClick={() => dispatch({ type: "redo" })} disabled={state.future.length === 0} title="Rétablir (Ctrl+Y)">
              ↷ Rétablir
            </button>
          </div>
        </header>

        <p className="hint">
          {activeRow === null ? (
            <>Sélectionnez une ligne (bouton <b>L1…L16</b> ou flèches ↑/↓) pour la modifier.</>
          ) : (
            <>
              Ligne <b>L{activeRow + 1}</b> en édition : cliquez (ou glissez) sur les LED pour les allumer / éteindre.
              Les autres lignes sont verrouillées.
            </>
          )}
        </p>

        <LedMatrixEditor rows={rows} activeRow={activeRow} onSelectRow={setActiveRow} onChange={setRows} />

        <div className="tool-groups">
          <div className="tool-group">
            <span className="tool-title">Ligne {activeRow === null ? "—" : `L${activeRow + 1}`}</span>
            <div className="btn-row">
              <button className="btn" disabled={activeRow === null || activeRow === 0} onClick={() => setActiveRow((r) => (r ?? 1) - 1)}>
                ↑ Précédente
              </button>
              <button
                className="btn"
                disabled={activeRow === null || activeRow === MATRIX_SIZE - 1}
                onClick={() => setActiveRow((r) => (r ?? -1) + 1)}
              >
                ↓ Suivante
              </button>
              <button className="btn" disabled={activeRow === null} onClick={() => setRow(ROW_MASK)}>
                Tout allumer
              </button>
              <button className="btn" disabled={activeRow === null} onClick={() => setRow(0)}>
                Tout éteindre
              </button>
              <button className="btn" disabled={activeRow === null} onClick={() => setRow(~rows[activeRow ?? 0])}>
                Inverser
              </button>
              <button
                className="btn"
                disabled={activeRow === null || activeRow === 0}
                onClick={() => activeRow !== null && setRow(rows[activeRow - 1])}
                title="Recopie la ligne du dessus"
              >
                Copier ligne du dessus
              </button>
            </div>
          </div>
          <div className="tool-group">
            <span className="tool-title">Frame entière</span>
            <div className="btn-row">
              <button className="btn" onClick={() => setRows(emptyRows())}>Effacer</button>
              <button className="btn" onClick={() => setRows(invertRows(rows))}>Négatif</button>
              <button className="btn" onClick={() => setRows(mirrorHorizontal(rows))} title="Miroir gauche/droite">⇋ Miroir H</button>
              <button className="btn" onClick={() => setRows(mirrorVertical(rows))} title="Miroir haut/bas">⇵ Miroir V</button>
              <button className="btn" onClick={() => setRows(shiftRows(rows, -1, 0))} title="Décaler à gauche">←</button>
              <button className="btn" onClick={() => setRows(shiftRows(rows, 1, 0))} title="Décaler à droite">→</button>
              <button className="btn" onClick={() => setRows(shiftRows(rows, 0, -1))} title="Décaler vers le haut">↑</button>
              <button className="btn" onClick={() => setRows(shiftRows(rows, 0, 1))} title="Décaler vers le bas">↓</button>
            </div>
          </div>
        </div>
      </section>

      <aside className="editor-side">
        <section className="panel">
          <h3>Durée de la frame</h3>
          <label className="field">
            Répétitions (balayages de 8 lignes)
            <input
              type="number"
              min={1}
              max={MAX_REPEAT}
              value={frame.repeat}
              onChange={(e) => dispatch({ type: "setRepeat", repeat: Number(e.target.value) })}
            />
          </label>
          <p className="muted small">
            Occupe {frame.repeat} image(s) de 128 octets · ≈ {durationMs < 1000 ? `${durationMs.toFixed(0)} ms` : `${(durationMs / 1000).toFixed(2)} s`} à{" "}
            {state.clockHz} Hz
          </p>
          <button className="btn small" onClick={() => dispatch({ type: "setAllRepeat", repeat: frame.repeat })}>
            Appliquer à toutes les frames
          </button>
          <p className="muted small">{countOn(rows)} LED allumées sur cette frame.</p>
        </section>

        <SavePatternPanel frames={state.frames} current={state.current} />

        {activeRow !== null && (
          <section className="panel">
            <h3>Octets générés (ligne L{activeRow + 1})</h3>
            <RowBytes rows={rows} row={activeRow} />
          </section>
        )}

        <section className="panel">
          <h3>Visualiser l’animation</h3>
          <AnimationPlayer frames={state.frames} clockHz={state.clockHz} size={208} onFrame={setPlayingIndex} />
        </section>
      </aside>

      <div className="editor-timeline">
        <FrameTimeline frames={state.frames} current={state.current} dispatch={dispatch} playingIndex={playingIndex} />
      </div>
    </div>
  );
}
