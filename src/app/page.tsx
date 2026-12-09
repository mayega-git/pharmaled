"use client";
import { useRef, useState } from "react";
import EditorView from "@/components/EditorView";
import PatternsView from "@/components/PatternsView";
import ExportView from "@/components/ExportView";
import { useProject } from "@/hooks/useProject";
import { parseProject, serializeProject } from "@/lib/project";
import { downloadBlob } from "@/lib/exporter";
import { encodeFrames } from "@/lib/encoder";

type Tab = "dessin" | "motifs" | "export";

export default function Home() {
  const { state, dispatch, resetEncoder } = useProject();
  const [tab, setTab] = useState<Tab>("dessin");
  const [message, setMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const used = state.frames.reduce((s, f) => s + f.repeat, 0) * 8;
  const capacity = 2 ** state.encoder.addressBits;
  const ok = encodeFrames(state.frames, state.encoder).ok;

  const save = () =>
    downloadBlob(
      new Blob([serializeProject(state.frames, state.encoder, state.clockHz)], { type: "application/json" }),
      "projet_pharmaled.json",
    );

  const open = async (file: File) => {
    try {
      const p = parseProject(await file.text());
      dispatch({ type: "load", ...p });
      setMessage(`Projet « ${file.name} » chargé (${p.frames.length} frames).`);
    } catch (e) {
      setMessage(`Impossible d’ouvrir le fichier : ${(e as Error).message}`);
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            ✚
          </span>
          <div>
            <h1>PharmaLED</h1>
            <p>Studio 16×16 · 4 × EPROM 27C64</p>
          </div>
        </div>
        <nav className="tabs" role="tablist">
          {(
            [
              ["dessin", "✎ Dessin & animation"],
              ["motifs", "✚ Motifs prédéfinis"],
              ["export", "⬇ Export EPROM"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={`tab${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <span className={`pill ${ok ? "ok" : "over"}`} title="Octets utilisés par EPROM / octets parcourus par le compteur">
            {used} / {capacity} o
          </span>
          <button className="btn small" onClick={() => dispatch({ type: "replaceAll", frames: [{ rows: new Array(16).fill(0), repeat: 32 }] })} title="Nouveau projet (annulable avec Ctrl+Z)">
            Nouveau
          </button>
          <button className="btn small" onClick={() => fileInput.current?.click()}>
            Ouvrir…
          </button>
          <button className="btn small" onClick={save}>
            Enregistrer
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) open(f);
              e.target.value = "";
            }}
          />
        </div>
      </header>

      {message && (
        <div className="toast" role="status" onClick={() => setMessage(null)}>
          {message} <span className="muted">(cliquer pour fermer)</span>
        </div>
      )}

      <main className="content">
        {tab === "dessin" && <EditorView state={state} dispatch={dispatch} />}
        {tab === "motifs" && <PatternsView state={state} dispatch={dispatch} onDone={() => setTab("dessin")} />}
        {tab === "export" && <ExportView state={state} dispatch={dispatch} resetEncoder={resetEncoder} />}
      </main>

      <footer className="footer muted small">
        Tout fonctionne localement dans le navigateur · projet sauvegardé automatiquement dans ce navigateur ·
        format binaire documenté dans le README du ZIP.
      </footer>
    </div>
  );
}
