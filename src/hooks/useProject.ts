"use client";
/**
 * État global de l'application : liste ordonnée des frames, frame courante,
 * configuration d'encodage et fréquence d'horloge (pour la prévisualisation).
 * Persisté dans le localStorage du navigateur.
 */
import { useCallback, useEffect, useReducer } from "react";
import { Frame, cloneFrame, createFrame, clampRepeat } from "@/lib/matrix";
import { DEFAULT_ENCODER_CONFIG, EncoderConfig } from "@/lib/encoder";
import type { PatternFrame } from "@/lib/patterns";
import { DEFAULT_CLOCK_HZ } from "@/lib/project";

export interface ProjectState {
  frames: Frame[];
  current: number;
  encoder: EncoderConfig;
  clockHz: number;
  past: Frame[][];
  future: Frame[][];
}

export type ProjectAction =
  | { type: "select"; index: number }
  | { type: "add" }
  | { type: "duplicate"; index?: number }
  | { type: "remove"; index?: number }
  | { type: "move"; from: number; to: number }
  | { type: "setRows"; rows: number[]; index?: number }
  | { type: "setRepeat"; repeat: number; index?: number }
  | { type: "setAllRepeat"; repeat: number }
  | { type: "replaceAll"; frames: PatternFrame[] }
  | { type: "append"; frames: PatternFrame[] }
  | { type: "load"; frames: Frame[]; encoder: EncoderConfig; clockHz: number }
  | { type: "encoder"; patch: Partial<EncoderConfig> }
  | { type: "clock"; hz: number }
  | { type: "undo" }
  | { type: "redo" };

const STORAGE_KEY = "pharmaled:projet:v1";
const HISTORY = 60;

function initial(): ProjectState {
  return {
    frames: [createFrame()],
    current: 0,
    encoder: DEFAULT_ENCODER_CONFIG,
    clockHz: DEFAULT_CLOCK_HZ,
    past: [],
    future: [],
  };
}

function withFrames(s: ProjectState, frames: Frame[], current = s.current): ProjectState {
  if (frames.length === 0) frames = [createFrame()];
  return {
    ...s,
    frames,
    current: Math.max(0, Math.min(frames.length - 1, current)),
    past: [...s.past.slice(-HISTORY + 1), s.frames],
    future: [],
  };
}

function reducer(s: ProjectState, a: ProjectAction): ProjectState {
  const idx = (i?: number) => (i === undefined ? s.current : i);
  switch (a.type) {
    case "select":
      return { ...s, current: Math.max(0, Math.min(s.frames.length - 1, a.index)) };
    case "add": {
      const f = [...s.frames];
      const repeat = s.frames[s.current]?.repeat ?? 32;
      f.splice(s.current + 1, 0, createFrame(undefined, repeat));
      return withFrames(s, f, s.current + 1);
    }
    case "duplicate": {
      const i = idx(a.index);
      const f = [...s.frames];
      f.splice(i + 1, 0, cloneFrame(s.frames[i]));
      return withFrames(s, f, i + 1);
    }
    case "remove": {
      const i = idx(a.index);
      const f = s.frames.filter((_, k) => k !== i);
      return withFrames(s, f, i >= f.length ? f.length - 1 : i);
    }
    case "move": {
      if (a.to < 0 || a.to >= s.frames.length || a.from === a.to) return s;
      const f = [...s.frames];
      const [m] = f.splice(a.from, 1);
      f.splice(a.to, 0, m);
      return withFrames(s, f, a.to);
    }
    case "setRows": {
      const i = idx(a.index);
      const f = s.frames.map((fr, k) => (k === i ? { ...fr, rows: a.rows } : fr));
      return withFrames(s, f, s.current);
    }
    case "setRepeat": {
      const i = idx(a.index);
      const f = s.frames.map((fr, k) => (k === i ? { ...fr, repeat: clampRepeat(a.repeat) } : fr));
      return withFrames(s, f, s.current);
    }
    case "setAllRepeat":
      return withFrames(s, s.frames.map((fr) => ({ ...fr, repeat: clampRepeat(a.repeat) })));
    case "replaceAll":
      return withFrames(s, a.frames.map((p) => createFrame(p.rows, p.repeat)), 0);
    case "append": {
      const f = [...s.frames, ...a.frames.map((p) => createFrame(p.rows, p.repeat))];
      return withFrames(s, f, s.frames.length);
    }
    case "load":
      return { ...withFrames(s, a.frames, 0), past: [], future: [], encoder: a.encoder, clockHz: a.clockHz };
    case "encoder":
      return { ...s, encoder: { ...s.encoder, ...a.patch } };
    case "clock":
      return { ...s, clockHz: Math.max(1, Math.min(1_000_000, a.hz || 1)) };
    case "undo": {
      if (s.past.length === 0) return s;
      const prev = s.past[s.past.length - 1];
      return {
        ...s,
        frames: prev,
        current: Math.min(s.current, prev.length - 1),
        past: s.past.slice(0, -1),
        future: [s.frames, ...s.future],
      };
    }
    case "redo": {
      if (s.future.length === 0) return s;
      const next = s.future[0];
      return {
        ...s,
        frames: next,
        current: Math.min(s.current, next.length - 1),
        past: [...s.past, s.frames],
        future: s.future.slice(1),
      };
    }
  }
}

export function useProject() {
  const [state, dispatch] = useReducer(reducer, undefined, initial);

  // Chargement depuis le localStorage (après montage, pour éviter les écarts d'hydratation).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.frames) && d.frames.length > 0)
        dispatch({
          type: "load",
          frames: d.frames.map((f: { rows: number[]; repeat: number }) => createFrame(f.rows, f.repeat)),
          encoder: { ...DEFAULT_ENCODER_CONFIG, ...(d.encoder ?? {}) },
          clockHz: typeof d.clockHz === "number" ? d.clockHz : DEFAULT_CLOCK_HZ,
        });
    } catch {
      /* données corrompues : on ignore */
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            frames: state.frames.map((f) => ({ rows: f.rows, repeat: f.repeat })),
            encoder: state.encoder,
            clockHz: state.clockHz,
          }),
        );
      } catch {
        /* quota dépassé : on ignore */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [state.frames, state.encoder, state.clockHz]);

  const resetEncoder = useCallback(() => dispatch({ type: "encoder", patch: DEFAULT_ENCODER_CONFIG }), []);

  return { state, dispatch, resetEncoder };
}
