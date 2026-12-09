"use client";
/** Onglet « Motifs prédéfinis » : croix, mot PHARMACIE, message défilant, et motifs enregistrés. */
import { useEffect, useMemo, useState } from "react";
import AnimationPlayer from "./AnimationPlayer";
import MatrixCanvas from "./MatrixCanvas";
import CapacityBar from "./CapacityBar";
import {
  CrossOptions,
  DEFAULT_CROSS,
  DEFAULT_SCROLL,
  DEFAULT_WORD,
  PatternFrame,
  ScrollOptions,
  WordOptions,
  crossFrames,
  scrollFrames,
  wordFrames,
} from "@/lib/patterns";
import { normalizeText, hasGlyph } from "@/lib/font";
import { clampRepeat, MAX_REPEAT } from "@/lib/matrix";
import { IMAGE_COUNT } from "@/lib/encoder";
import { SavedPattern, deletePattern, loadLibrary, savePattern, slugify } from "@/lib/library";
import type { ProjectAction, ProjectState } from "@/hooks/useProject";

type Kind = "croix" | "mot" | "defilant" | "perso";

interface Props {
  state: ProjectState;
  dispatch: (a: ProjectAction) => void;
  onDone: () => void;
}

export default function PatternsView({ state, dispatch, onDone }: Props) {
  const [kind, setKind] = useState<Kind>("croix");
  const [cross, setCross] = useState<CrossOptions>(DEFAULT_CROSS);
  const [word, setWord] = useState<WordOptions>(DEFAULT_WORD);
  const [scroll, setScroll] = useState<ScrollOptions>(DEFAULT_SCROLL);
  const [library, setLibrary] = useState<SavedPattern[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [libError, setLibError] = useState<string | null>(null);
  const [saveName, setSaveName] = useState("");
  const [saveInfo, setSaveInfo] = useState<string | null>(null);
  const run = async (op: () => Promise<SavedPattern[]>) => {
    try {
      setLibrary(await op());
      setLibError(null);
      return true;
    } catch (e) {
      setLibError((e as Error).message);
      return false;
    }
  };
  useEffect(() => {
    run(loadLibrary);
  }, []);
  const saved = library.find((p) => p.id === savedId) ?? library[library.length - 1];

  const frames: PatternFrame[] = useMemo(() => {
    if (kind === "croix") return crossFrames(cross);
    if (kind === "mot") return wordFrames(word);
    if (kind === "perso") return saved?.frames ?? [];
    return scrollFrames(scroll);
  }, [kind, cross, word, scroll, saved]);

  const slices = frames.reduce((s, f) => s + f.repeat, 0);
  const bytes = slices;
  const capacity = IMAGE_COUNT;
  const existing = state.frames.reduce((s, f) => s + f.repeat, 0);

  /** Réduit la durée (et si besoin augmente le pas) pour que le motif tienne dans la mémoire. */
  const autoFit = () => {
    const maxSlices = capacity;
    const fit = (n: number) => Math.max(1, Math.floor(maxSlices / Math.max(1, n)));
    if (kind === "croix") setCross({ ...cross, repeat: Math.min(cross.repeat, fit(crossFrames({ ...cross, repeat: 1 }).length)) });
    else if (kind === "mot") {
      const n = wordFrames({ ...word, repeat: 1 }).reduce((s, f) => s + f.repeat, 0);
      let repeat = Math.min(word.repeat, fit(n));
      while (repeat > 1 && wordFrames({ ...word, repeat }).reduce((s, f) => s + f.repeat, 0) > maxSlices) repeat--;
      setWord({ ...word, repeat });
    } else {
      let step = scroll.step;
      let repeat = scroll.repeat;
      for (; step <= 8; step++) {
        const n = scrollFrames({ ...scroll, step, repeat: 1 }).length;
        repeat = Math.min(scroll.repeat, fit(n));
        if (n * repeat <= maxSlices) break;
      }
      setScroll({ ...scroll, step: Math.min(step, 8), repeat });
    }
  };

  const apply = (mode: "replaceAll" | "append") => {
    dispatch({ type: mode, frames });
    onDone();
  };

  const unknownChars = (text: string) =>
    Array.from(new Set(text.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().split("")))
      .filter((c) => c.trim() !== "" && !hasGlyph(c))
      .join(" ");

  return (
    <div className="patterns-layout">
      <nav className="pattern-cards" aria-label="Motifs prédéfinis">
        {(
          [
            ["croix", "✚", "Croix de pharmacie", "Croix générée automatiquement, fixe ou animée"],
            ["mot", "P", "Mot PHARMACIE", "Une lettre par frame, apparition successive"],
            ["defilant", "⇠", "Message défilant", "Texte libre défilant horizontalement"],
            ["perso", "★", `Mes motifs (${library.length})`, "Motifs enregistrés depuis l’onglet Dessin"],
          ] as const
        ).map(([k, icon, title, desc]) => (
          <button key={k} className={`pattern-card${kind === k ? " selected" : ""}`} onClick={() => setKind(k)}>
            <span className="pattern-icon">{icon}</span>
            <span>
              <b>{title}</b>
              <small>{desc}</small>
            </span>
          </button>
        ))}
      </nav>

      <section className="panel pattern-options">
        {kind === "perso" && (
          <>
            <h3>Mes motifs</h3>
            {library.length === 0 ? (
              <p className="muted small">
                Aucun motif enregistré. Dans l’onglet <b>Dessin &amp; animation</b>, dessinez vos frames puis utilisez le
                panneau <b>Enregistrer comme motif</b> (à droite).
              </p>
            ) : (
              <ul className="saved-list">
                {[...library].reverse().map((p) => (
                  <li key={p.id} className={p.id === saved?.id ? "selected" : ""}>
                    <button className="pattern-card" onClick={() => setSavedId(p.id)}>
                      <MatrixCanvas rows={p.frames[0].rows} size={40} />
                      <span>
                        <b>{p.name}</b>
                        <small>
                          {p.frames.length} frame(s) · {p.frames.reduce((s, f) => s + f.repeat, 0)} image(s) ·{" "}
                          {new Date(p.savedAt).toLocaleString()}
                        </small>
                      </span>
                    </button>
                    <button
                      className="btn small"
                      title="Supprimer ce motif"
                      onClick={async () => {
                        if (await run(() => deletePattern(p.id)) && p.id === savedId) setSavedId(null);
                      }}
                    >
                      Supprimer
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {kind === "croix" && (
          <>
            <h3>Croix de pharmacie</h3>
            <label className="field">
              <span>Épaisseur des bras : <b>{cross.thickness}</b></span>
              <input type="range" min={2} max={12} value={cross.thickness} onChange={(e) => setCross({ ...cross, thickness: +e.target.value })} />
            </label>
            <label className="field">
              <span>Marge au bord : <b>{cross.margin}</b></span>
              <input type="range" min={0} max={6} value={cross.margin} onChange={(e) => setCross({ ...cross, margin: +e.target.value })} />
            </label>
            <label className="field">
              Style
              <select value={cross.style} onChange={(e) => setCross({ ...cross, style: e.target.value as CrossOptions["style"] })}>
                <option value="plein">Pleine</option>
                <option value="contour">Contour</option>
              </select>
            </label>
            <label className="field">
              Animation
              <select value={cross.animation} onChange={(e) => setCross({ ...cross, animation: e.target.value as CrossOptions["animation"] })}>
                <option value="statique">Statique (1 frame)</option>
                <option value="clignotant">Clignotante (croix / noir)</option>
                <option value="battement">Battement (pleine / contour)</option>
                <option value="croissance">Croissance depuis le centre</option>
              </select>
            </label>
            <RepeatField value={cross.repeat} onChange={(repeat) => setCross({ ...cross, repeat })} />
          </>
        )}

        {kind === "mot" && (
          <>
            <h3>Mot lettre par lettre</h3>
            <label className="field">
              Mot
              <input type="text" value={word.word} maxLength={40} onChange={(e) => setWord({ ...word, word: e.target.value })} />
            </label>
            {unknownChars(word.word) && <p className="warn-text">Caractères non pris en charge (remplacés par « ? ») : {unknownChars(word.word)}</p>}
            <label className="field">
              Taille des lettres
              <select value={word.scale} onChange={(e) => setWord({ ...word, scale: Number(e.target.value) as 1 | 2 })}>
                <option value={2}>Grande (10×14)</option>
                <option value={1}>Petite (5×7)</option>
              </select>
            </label>
            <label className="inline">
              <input type="checkbox" checked={word.blankBetween} onChange={(e) => setWord({ ...word, blankBetween: e.target.checked })} />
              Courte frame noire entre les lettres
            </label>
            <label className="inline">
              <input type="checkbox" checked={word.endWithCross} onChange={(e) => setWord({ ...word, endWithCross: e.target.checked })} />
              Terminer par une croix
            </label>
            <RepeatField value={word.repeat} onChange={(repeat) => setWord({ ...word, repeat })} />
          </>
        )}

        {kind === "defilant" && (
          <>
            <h3>Message défilant</h3>
            <label className="field">
              Message
              <input type="text" value={scroll.text} maxLength={80} onChange={(e) => setScroll({ ...scroll, text: e.target.value })} />
            </label>
            {unknownChars(scroll.text) && <p className="warn-text">Caractères non pris en charge (remplacés par « ? ») : {unknownChars(scroll.text)}</p>}
            <p className="muted small">Texte affiché : « {normalizeText(scroll.text)} »</p>
            <label className="field">
              Taille du texte
              <select value={scroll.scale} onChange={(e) => setScroll({ ...scroll, scale: Number(e.target.value) as 1 | 2 })}>
                <option value={2}>Grande (hauteur 14)</option>
                <option value={1}>Petite (hauteur 7)</option>
              </select>
            </label>
            <label className="field">
              Sens
              <select value={scroll.direction} onChange={(e) => setScroll({ ...scroll, direction: e.target.value as ScrollOptions["direction"] })}>
                <option value="gauche">Vers la gauche (lecture normale)</option>
                <option value="droite">Vers la droite</option>
              </select>
            </label>
            <label className="field">
              <span>Pas de défilement : <b>{scroll.step}</b> colonne(s) par frame</span>
              <input type="range" min={1} max={8} value={scroll.step} onChange={(e) => setScroll({ ...scroll, step: +e.target.value })} />
            </label>
            {scroll.scale === 1 && (
              <label className="field">
                <span>Position verticale : <b>{scroll.yOffset ?? "centrée"}</b></span>
                <input
                  type="range"
                  min={-1}
                  max={9}
                  value={scroll.yOffset ?? -1}
                  onChange={(e) => setScroll({ ...scroll, yOffset: +e.target.value < 0 ? null : +e.target.value })}
                />
              </label>
            )}
            <label className="inline">
              <input type="checkbox" checked={scroll.fullPass} onChange={(e) => setScroll({ ...scroll, fullPass: e.target.checked })} />
              Entrée et sortie complètes (écran vide au début et à la fin)
            </label>
            <RepeatField value={scroll.repeat} onChange={(repeat) => setScroll({ ...scroll, repeat })} />
          </>
        )}
      </section>

      <section className="panel pattern-preview">
        <h3>Prévisualisation</h3>
        <AnimationPlayer key={kind === "perso" ? `perso-${saved?.id}` : kind} frames={frames} clockHz={state.clockHz} size={224} autoPlay />
        <p className="muted small">
          {frames.length} frame(s) · {slices} image(s) de 128 octets
        </p>
        <CapacityBar used={bytes} capacity={capacity} label="Ce motif seul" />
        <CapacityBar used={bytes + existing} capacity={capacity} label="Si ajouté à l’animation actuelle" />
        {bytes > capacity && kind !== "perso" && (
          <button className="btn" onClick={autoFit} title="Réduit les répétitions (puis augmente le pas de défilement) pour tenir dans une EPROM">
            Ajuster automatiquement pour tenir en mémoire
          </button>
        )}
        {bytes > capacity && (
          <p className="error-text">
            Trop long pour une EPROM : réduisez les répétitions, augmentez le pas de défilement, raccourcissez le texte
            ou utilisez la petite police.
          </p>
        )}
        <div className="btn-row">
          <button className="btn primary" onClick={() => apply("replaceAll")} disabled={frames.length === 0}>
            Remplacer l’animation
          </button>
          <button className="btn" onClick={() => apply("append")} disabled={frames.length === 0}>
            Ajouter à la fin
          </button>
        </div>
        <p className="muted small">Les frames générées restent modifiables dans l’onglet Dessin.</p>
        {kind !== "perso" && (
          <div className="btn-row">
            <input type="text" value={saveName} maxLength={40} placeholder="Nom du motif" onChange={(e) => setSaveName(e.target.value)} />
            <button
              className="btn"
              disabled={!saveName.trim() || frames.length === 0}
              onClick={async () => {
                if (await run(() => savePattern(saveName, frames))) {
                  setSaveInfo(`Enregistré dans motifs/${slugify(saveName)}.json`);
                  setSaveName("");
                }
              }}
            >
              Enregistrer dans Mes motifs
            </button>
          </div>
        )}
        {saveInfo && <p className="muted small">{saveInfo}</p>}
        {libError && <p className="error-text">{libError}</p>}
        {frames.length > 1 && frames.length <= 40 && (
          <div className="mini-strip">
            {frames.map((f, i) => (
              <MatrixCanvas key={i} rows={f.rows} size={40} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function RepeatField({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      Répétitions par frame (durée)
      <input type="number" min={1} max={MAX_REPEAT} value={value} onChange={(e) => onChange(clampRepeat(Number(e.target.value)))} />
    </label>
  );
}
