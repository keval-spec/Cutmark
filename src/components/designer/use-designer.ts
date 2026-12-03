"use client";

import { useCallback, useMemo, useReducer } from "react";
import type { DesignDocument, DesignElement } from "@/lib/catalog/types";
import { constrainToArea } from "@/lib/design/geometry";
import { fitDocument } from "@/lib/text/fit-document";
import { measureClient } from "@/lib/fonts/measure-client";

interface State {
  doc: DesignDocument;
  selectedId: string | null;
  past: DesignDocument[];
  future: DesignDocument[];
  /** Snapshot taken at the start of a drag gesture (committed on end). */
  gestureStart: DesignDocument | null;
}

type Action =
  | { type: "set"; doc: DesignDocument; commit: boolean }
  | { type: "select"; id: string | null }
  | { type: "begin" }
  | { type: "end" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; doc: DesignDocument };

const LIMIT = 60;

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "set":
      if (!a.commit) return { ...s, doc: a.doc };
      return { ...s, doc: a.doc, past: [...s.past, s.doc].slice(-LIMIT), future: [] };
    case "select":
      return { ...s, selectedId: a.id };
    case "begin":
      return { ...s, gestureStart: s.doc };
    case "end":
      if (!s.gestureStart || s.gestureStart === s.doc) return { ...s, gestureStart: null };
      return { ...s, past: [...s.past, s.gestureStart].slice(-LIMIT), future: [], gestureStart: null };
    case "undo": {
      const prev = s.past.at(-1);
      if (!prev) return s;
      return { ...s, doc: prev, past: s.past.slice(0, -1), future: [s.doc, ...s.future] };
    }
    case "redo": {
      const next = s.future[0];
      if (!next) return s;
      return { ...s, doc: next, past: [...s.past, s.doc], future: s.future.slice(1) };
    }
    case "reset":
      return { doc: a.doc, selectedId: null, past: [...s.past, s.doc].slice(-LIMIT), future: [], gestureStart: null };
  }
}

/** Re-fit text and clamp every element to its print area. */
export function normalise(doc: DesignDocument, fontsReady: boolean): DesignDocument {
  const areas = new Map(doc.printAreas.map((a) => [a.id, a]));
  const clamped = {
    ...doc,
    elements: doc.elements.map((el) => {
      const area = areas.get(el.areaId) ?? doc.printAreas[0];
      return area ? { ...constrainToArea(el, area), areaId: area.id } : el;
    }),
  };
  return fontsReady ? fitDocument(clamped, measureClient).doc : clamped;
}

export function useDesigner(initial: DesignDocument, fontsReady: boolean) {
  const [state, dispatch] = useReducer(reducer, {
    doc: initial,
    selectedId: null,
    past: [],
    future: [],
    gestureStart: null,
  });

  const set = useCallback(
    (doc: DesignDocument, commit = true) => dispatch({ type: "set", doc: normalise(doc, fontsReady), commit }),
    [fontsReady],
  );

  const updateElement = useCallback(
    (id: string, patch: Partial<DesignElement>, commit = true) => {
      const doc = state.doc;
      set(
        { ...doc, elements: doc.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as DesignElement) : e)) },
        commit,
      );
    },
    [state.doc, set],
  );

  const selected = useMemo(
    () => state.doc.elements.find((e) => e.id === state.selectedId) ?? null,
    [state.doc, state.selectedId],
  );

  return {
    doc: state.doc,
    selected,
    selectedId: state.selectedId,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    set,
    updateElement,
    select: (id: string | null) => dispatch({ type: "select", id }),
    beginGesture: () => dispatch({ type: "begin" }),
    endGesture: () => dispatch({ type: "end" }),
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
    reset: (doc: DesignDocument) => dispatch({ type: "reset", doc: normalise(doc, fontsReady) }),
  };
}

export type Designer = ReturnType<typeof useDesigner>;
