"use client";
/** Jauge d'occupation mémoire par EPROM. */
interface Props {
  used: number;
  capacity: number;
  label?: string;
}

export default function CapacityBar({ used, capacity, label = "Occupation par EPROM" }: Props) {
  const pct = capacity > 0 ? (used / capacity) * 100 : 0;
  const level = pct > 100 ? "over" : pct > 85 ? "warn" : "ok";
  return (
    <div className={`capacity ${level}`}>
      <div className="capacity-head">
        <span>{label}</span>
        <span className="mono">
          {used} / {capacity} octets ({pct.toFixed(1)} %)
        </span>
      </div>
      <div className="capacity-track" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="capacity-fill" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      {pct > 100 && <p className="error-text">Capacité dépassée : l’export est bloqué.</p>}
    </div>
  );
}
