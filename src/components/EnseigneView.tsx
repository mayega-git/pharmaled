"use client";
/**
 * Onglet « Enseigne » : équivalent de outils/enseigne.py dans le navigateur.
 * Une configuration matérielle, 8 banques (une par EPROM), chacune animation
 * prédéfinie ou GIF/PNG importé, encodée en couleurs 3 bits puis vérifiée par simulation.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { BANQUES, Banque, CONFIG_NAMES, ConfigName, Remplacement, genererBanque, makeConfig } from "@/lib/enseigne";
import { dessinerGrille, importerFichier, makeCtx } from "@/lib/enseigne/navigateur";
import { downloadBlob, downloadBytes } from "@/lib/exporter";

const LIBELLES: Record<ConfigName, string> = {
  maquette: "Maquette 16×16 (74HC595, EPROM 2764)",
  maquette32: "Maquette 32×16 (8 matrices 8×8, EPROM 2764)",
  reel: "Enseigne réelle 96×112 (3×7 modules P10 RGB, EPROM 27C040)",
};

const FPS = 7;

function Apercu({ banque, w, h }: { banque: Banque; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const t = w <= 32 ? 10 : 3;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    let k = 0;
    dessinerGrille(ctx, banque.vues[0], w, h, t);
    const id = setInterval(() => {
      k = (k + 1) % banque.vues.length;
      dessinerGrille(ctx, banque.vues[k], w, h, t);
    }, 1000 / FPS);
    return () => clearInterval(id);
  }, [banque, w, h, t]);
  return <canvas ref={ref} width={w * t} height={h * t} style={{ maxWidth: "100%", imageRendering: "pixelated" }} />;
}

export default function EnseigneView() {
  const [nom, setNom] = useState<ConfigName>("maquette32");
  const cfg = useMemo(() => makeConfig(nom), [nom]);
  const [remplacements, setRemplacements] = useState<Record<number, Remplacement>>({});
  const [banques, setBanques] = useState<(Banque | null)[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fichierRef = useRef<HTMLInputElement>(null);
  const [cible, setCible] = useState(0);

  // Les images importées dépendent de la taille du panneau : on les oublie si la configuration change.
  useEffect(() => {
    setRemplacements({});
    setBanques([]);
  }, [nom]);

  const generer = async (indices: number[] = BANQUES.map((_, i) => i)) => {
    setBusy(true);
    setErreur(null);
    await new Promise((r) => setTimeout(r, 0)); // laisse l'interface afficher « Génération… »
    try {
      const next = [...banques];
      for (const b of indices) next[b] = genererBanque(cfg, b, { remplacement: remplacements[b], makeCtx });
      setBanques(next);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const importer = async (file: File) => {
    try {
      const images = await importerFichier(file, cfg.w, cfg.h, cfg.nframes);
      setRemplacements((r) => ({ ...r, [cible]: { nom: file.name.replace(/\.[^.]+$/, ""), images } }));
      setBanques((bs) => { const n = [...bs]; n[cible] = null; return n; });
    } catch (e) {
      setErreur(`Import impossible : ${(e as Error).message}`);
    }
  };

  const zip = async () => {
    const z = new JSZip();
    for (const b of banques) if (b) z.file(b.fichier, b.mem, { binary: true });
    downloadBlob(await z.generateAsync({ type: "blob", compression: "DEFLATE" }), `enseigne_${cfg.nom}.zip`);
  };

  const pretes = banques.filter(Boolean).length;

  return (
    <div className="export-layout">
      <div className="export-col">
        <section className="panel">
          <header className="panel-head"><h3>Configuration matérielle</h3></header>
          <select value={nom} onChange={(e) => setNom(e.target.value as ConfigName)} disabled={busy}>
            {CONFIG_NAMES.map((n) => <option key={n} value={n}>{LIBELLES[n]}</option>)}
          </select>
          <p className="muted small">
            {cfg.w}×{cfg.h} px · chaîne {cfg.chain}/{cfg.nshift} · {cfg.nframes} images de {cfg.frameBytes} octets →
            EPROM {cfg.eprom} ({cfg.epromSize} octets) par banque.
          </p>
          <p className="muted small">
            Octet : D0 = R1, D1 = G1, D2 = B1 (moitié haute) · D3 = R2, D4 = G2, D5 = B2 (moitié basse) · D6, D7 = 0.
            Adresse = [image] [ligne de balayage] [colonne]. Chaque canal est allumé si sa valeur ≥ 128 (8 couleurs).
          </p>
          <div className="btn-row">
            <button className="btn primary" onClick={() => generer()} disabled={busy}>
              {busy ? "Génération…" : "Générer les 8 EPROM"}
            </button>
            <button className="btn" onClick={zip} disabled={busy || pretes === 0}>
              Télécharger le ZIP ({pretes} .bin)
            </button>
          </div>
          {erreur && <p className="error-text">{erreur}</p>}
        </section>

        <section className="panel">
          <header className="panel-head"><h3>Remplacer une banque par un GIF / PNG</h3></header>
          <p className="muted small">
            L’image est redimensionnée à {cfg.w}×{cfg.h} ; un GIF animé fournit jusqu’à {cfg.nframes} images, rejouées en boucle.
          </p>
          <div className="btn-row">
            <select value={cible} onChange={(e) => setCible(Number(e.target.value))}>
              {BANQUES.map((b, i) => <option key={b} value={i}>EPROM {i} : {remplacements[i]?.nom ?? b}</option>)}
            </select>
            <button className="btn" onClick={() => fichierRef.current?.click()}>Choisir une image…</button>
            {remplacements[cible] && (
              <button className="btn small" onClick={() => {
                setRemplacements((r) => { const n = { ...r }; delete n[cible]; return n; });
                setBanques((bs) => { const n = [...bs]; n[cible] = null; return n; });
              }}>Revenir à « {BANQUES[cible]} »</button>
            )}
            <input ref={fichierRef} type="file" accept="image/gif,image/png,image/jpeg" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importer(f); e.target.value = ""; }} />
          </div>
        </section>
      </div>

      <div className="export-col">
        {BANQUES.map((nomBanque, i) => {
          const b = banques[i];
          return (
            <section className="panel" key={nomBanque}>
              <header className="panel-head">
                <h3>EPROM {i} : {remplacements[i]?.nom ?? nomBanque}</h3>
                {b && (
                  <span className={`pill ${b.erreurs === 0 ? "ok" : "over"}`}>
                    simulation {b.erreurs === 0 ? "OK" : `ÉCHEC (${b.erreurs})`}
                  </span>
                )}
              </header>
              {b ? (
                <>
                  <Apercu banque={b} w={cfg.w} h={cfg.h} />
                  <div className="btn-row">
                    <button className="btn small" onClick={() => downloadBytes(b.mem, b.fichier)}>⬇ {b.fichier}</button>
                    <button className="btn small" onClick={() => generer([i])} disabled={busy}>Régénérer</button>
                  </div>
                </>
              ) : (
                <div className="btn-row">
                  <button className="btn small" onClick={() => generer([i])} disabled={busy}>Générer cette EPROM</button>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
