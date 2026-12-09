"use client";
/** Formulaire de la configuration d'encodage (adaptation au câblage réel). */
import {
  ALL_QUADRANTS,
  EncoderConfig,
  QUADRANT_LABELS,
  QuadrantId,
} from "@/lib/encoder";

interface Props {
  cfg: EncoderConfig;
  onChange: (patch: Partial<EncoderConfig>) => void;
  onReset: () => void;
}

export default function EncoderSettings({ cfg, onChange, onReset }: Props) {
  const setQuadrant = (e: number, q: QuadrantId) => {
    const order = [...cfg.quadrantOrder] as EncoderConfig["quadrantOrder"];
    const other = order.indexOf(q);
    if (other >= 0) order[other] = order[e]; // échange pour garder une affectation 1-pour-1
    order[e] = q;
    onChange({ quadrantOrder: order });
  };
  const setName = (e: number, name: string) => {
    const names = [...cfg.epromNames] as EncoderConfig["epromNames"];
    names[e] = name;
    onChange({ epromNames: names });
  };

  return (
    <section className="panel">
      <header className="panel-head">
        <h3>Configuration d’encodage</h3>
        <button className="btn small" onClick={onReset} title="Revenir au format déduit du schéma">
          Valeurs par défaut
        </button>
      </header>

      <fieldset>
        <legend>EPROM ↔ quadrant</legend>
        <div className="eprom-grid">
          {[0, 1, 2, 3].map((e) => (
            <div key={e} className="eprom-row">
              <span className="mono">EPROM {e + 1}</span>
              <input
                type="text"
                value={cfg.epromNames[e]}
                maxLength={12}
                onChange={(ev) => setName(e, ev.target.value)}
                aria-label={`Repère de l'EPROM ${e + 1}`}
              />
              <select value={cfg.quadrantOrder[e]} onChange={(ev) => setQuadrant(e, ev.target.value as QuadrantId)}>
                {ALL_QUADRANTS.map((q) => (
                  <option key={q} value={q}>
                    {QUADRANT_LABELS[q]}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Octet de données</legend>
        <label className="field">
          Ordre des bits
          <select value={cfg.bitOrder} onChange={(e) => onChange({ bitOrder: e.target.value as EncoderConfig["bitOrder"] })}>
            <option value="D0_GAUCHE">D0 = colonne de gauche (LSB à gauche)</option>
            <option value="D7_GAUCHE">D7 = colonne de gauche (MSB à gauche)</option>
          </select>
        </label>
        <label className="field">
          Polarité des sorties
          <select value={cfg.activeLow ? "bas" : "haut"} onChange={(e) => onChange({ activeLow: e.target.value === "bas" })}>
            <option value="haut">Active haute : 1 = LED allumée</option>
            <option value="bas">Active basse : 0 = LED allumée</option>
          </select>
        </label>
        <label className="field">
          Ordre des lignes
          <select value={cfg.rowOrder} onChange={(e) => onChange({ rowOrder: e.target.value as EncoderConfig["rowOrder"] })}>
            <option value="HAUT_EN_PREMIER">Y0 du 74HC138 = ligne du haut</option>
            <option value="BAS_EN_PREMIER">Y0 du 74HC138 = ligne du bas</option>
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>Adresses mémoire</legend>
        <label className="field">
          Organisation frames / lignes / octets
          <select value={cfg.addressLayout} onChange={(e) => onChange({ addressLayout: e.target.value as EncoderConfig["addressLayout"] })}>
            <option value="LIGNE_BITS_BAS">adresse = tranche × 8 + ligne (ligne sur A0–A2)</option>
            <option value="LIGNE_BITS_HAUTS">adresse = ligne × N + tranche (ligne sur bits hauts)</option>
          </select>
        </label>
        <label className="field">
          Bits d’adresse pilotés par le compteur
          <select value={cfg.addressBits} onChange={(e) => onChange({ addressBits: Number(e.target.value) })}>
            <option value={12}>12 (A0–A11, A12 non reliée) → 4096 octets</option>
            <option value={13}>13 (A0–A12) → 8192 octets</option>
            <option value={11}>11 (A0–A10) → 2048 octets</option>
            <option value={10}>10 (A0–A9) → 1024 octets</option>
          </select>
        </label>
        <label className="inline">
          <input
            type="checkbox"
            checked={cfg.mirrorUnusedAddresses}
            onChange={(e) => onChange({ mirrorUnusedAddresses: e.target.checked })}
            disabled={cfg.addressBits >= 13}
          />
          Recopier le contenu dans les adresses hautes non pilotées (sécurité si A12 est flottante)
        </label>
        <label className="field">
          Fin de mémoire (tranches non utilisées)
          <select value={cfg.fillMode} onChange={(e) => onChange({ fillMode: e.target.value as EncoderConfig["fillMode"] })}>
            <option value="REPETER">Répéter l’animation (copies entières)</option>
            <option value="ETEINT">Laisser éteint</option>
            <option value="DERNIERE_FRAME">Prolonger la dernière frame</option>
          </select>
        </label>
      </fieldset>
    </section>
  );
}
