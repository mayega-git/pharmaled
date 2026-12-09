"use client";
/** Panneau « Enregistrer comme motif » de l'onglet Dessin. */
import { useState } from "react";
import type { Frame } from "@/lib/matrix";
import { savePattern, slugify } from "@/lib/library";

interface Props {
  frames: Frame[];
  current: number;
}

export default function SavePatternPanel({ frames, current }: Props) {
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"animation" | "frame">("animation");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy || !name.trim()) return;
    const chosen = scope === "animation" ? frames : [frames[current]];
    setBusy(true);
    try {
      await savePattern(name, chosen.map((f) => ({ rows: f.rows, repeat: f.repeat })));
      setMessage({ ok: true, text: `« ${name.trim()} » enregistré dans motifs/${slugify(name)}.json (${chosen.length} frame(s)). Retrouvez-le dans Motifs prédéfinis → Mes motifs.` });
      setName("");
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <h3>Enregistrer comme motif</h3>
      <label className="field">
        Nom du motif
        <input
          type="text"
          value={name}
          maxLength={40}
          placeholder="ex. Croix clignotante"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />
      </label>
      <label className="inline">
        <input type="radio" checked={scope === "animation"} onChange={() => setScope("animation")} />
        Toute l’animation ({frames.length} frame(s))
      </label>
      <label className="inline">
        <input type="radio" checked={scope === "frame"} onChange={() => setScope("frame")} />
        Frame courante seulement
      </label>
      <div className="btn-row">
        <button className="btn primary" onClick={save} disabled={busy || !name.trim()}>
          Enregistrer dans Mes motifs
        </button>
      </div>
      {message && <p className={message.ok ? "muted small" : "error-text"}>{message.text}</p>}
      <p className="muted small">Chaque motif est un fichier JSON du dossier motifs/ de l’application. Un motif de même nom est remplacé.</p>
    </section>
  );
}
