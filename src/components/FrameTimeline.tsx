"use client";
/** Bande des frames : sélection, ajout, duplication, suppression, réordonnancement. */
import MatrixCanvas from "./MatrixCanvas";
import type { Frame } from "@/lib/matrix";
import type { ProjectAction } from "@/hooks/useProject";

interface Props {
  frames: Frame[];
  current: number;
  dispatch: (a: ProjectAction) => void;
  playingIndex?: number | null;
}

export default function FrameTimeline({ frames, current, dispatch, playingIndex }: Props) {
  return (
    <section className="panel timeline">
      <header className="panel-head">
        <h3>
          Frames <span className="muted">({frames.length})</span>
        </h3>
        <div className="btn-row">
          <button className="btn" onClick={() => dispatch({ type: "add" })} title="Ajoute une frame vide après la frame courante">
            ＋ Nouvelle
          </button>
          <button className="btn" onClick={() => dispatch({ type: "duplicate" })} title="Duplique la frame courante">
            ⧉ Dupliquer
          </button>
          <button
            className="btn"
            onClick={() => dispatch({ type: "move", from: current, to: current - 1 })}
            disabled={current === 0}
            title="Déplacer vers la gauche"
          >
            ◀
          </button>
          <button
            className="btn"
            onClick={() => dispatch({ type: "move", from: current, to: current + 1 })}
            disabled={current === frames.length - 1}
            title="Déplacer vers la droite"
          >
            ▶
          </button>
          <button
            className="btn danger"
            onClick={() => dispatch({ type: "remove" })}
            disabled={frames.length <= 1}
            title="Supprimer la frame courante"
          >
            🗑 Supprimer
          </button>
        </div>
      </header>
      <ol className="frame-strip">
        {frames.map((f, i) => (
          <li key={f.id}>
            <button
              className={`frame-thumb${i === current ? " selected" : ""}${i === playingIndex ? " playing" : ""}`}
              onClick={() => dispatch({ type: "select", index: i })}
              aria-current={i === current}
            >
              <MatrixCanvas rows={f.rows} size={56} />
              <span className="frame-num">#{i + 1}</span>
              <span className="frame-rep">×{f.repeat}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
