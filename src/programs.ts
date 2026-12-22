import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage, useAppStore } from "./store";
import type { Vec3 } from "./nc";
import {
  blankMazatrol,
  migrateFeedPerRev,
  newShape,
  newUnit,
  unitKinds,
} from "./nc/mazatrol/model";
import type { MazatrolProgram, Shape, Unit } from "./nc/mazatrol/model";
export type ProgramDocument = { id: string; name: string } & (
  | { kind: "eia"; source: string }
  | { kind: "mazatrol"; data: MazatrolProgram }
);
export function validMazatrol(value: unknown): value is MazatrolProgram {
  if (!value || typeof value !== "object") return false;
  const p = value as MazatrolProgram;
  const matches = (value: object, template: object) =>
    Object.entries(template).every(
      ([k, v]) =>
        typeof (value as Record<string, unknown>)[k] === typeof v &&
        (typeof v !== "number" ||
          Number.isFinite((value as Record<string, unknown>)[k])),
    );
  if (
    p.version !== 3 ||
    !Array.isArray(p.units) ||
    p.units.length < 3 ||
    p.units.length > 100
  )
    return false;
  if (new Set(p.units.map((u) => u?.id)).size !== p.units.length) return false;
  if (
    p.units[0]?.kind !== "COMMON" ||
    p.units[1]?.kind !== "WPC" ||
    p.units.at(-1)?.kind !== "END"
  )
    return false;
  return p.units.every((u: Unit, i) => {
    if (!u || typeof u.id !== "string" || !u.id || u.id.length > 80)
      return false;
    const fixed = blankMazatrol().units;
    if (i < 2 || i === p.units.length - 1)
      return matches(u, fixed[i < 2 ? i : 2]!);
    if (
      !unitKinds.includes(u.kind as (typeof unitKinds)[number]) ||
      !("tools" in u)
    )
      return false;
    if (
      !matches(u, newUnit(u.kind, u.id)) ||
      !Array.isArray(u.tools) ||
      u.tools.length > 10 ||
      !u.tools.every(
        (r) =>
          r &&
          (r.depth === undefined ||
            (typeof r.depth === "number" && Number.isFinite(r.depth))) &&
          matches(r, {
            kind: "",
            pocket: 0,
            diameter: 0,
            depthPass: 0,
            speed: 0,
            feed: 0,
          }),
      )
    )
      return false;
    if (
      u.kind === "POCKET" &&
      u.entry !== undefined &&
      !["ramp", "plunge"].includes(u.entry)
    )
      return false;
    if ("shapes" in u)
      return (
        Array.isArray(u.shapes) &&
        u.shapes.length <= 100 &&
        u.shapes.every(
          (s: Shape) =>
            s &&
            ["PT", "LIN", "SQR", "GRD", "CIR"].includes(s.kind) &&
            matches(s, newShape(s.kind)),
        )
      );
    if (u.kind === "LINE OUT")
      return (
        !!u.start &&
        matches(u.start, { x: 0, y: 0 }) &&
        Array.isArray(u.edges) &&
        u.edges.length <= 200 &&
        u.edges.every(
          (e) =>
            e &&
            ["LINE", "ARC"].includes(e.kind) &&
            matches(
              e,
              e.kind === "LINE"
                ? { kind: "", x: 0, y: 0 }
                : { kind: "", x: 0, y: 0, cx: 0, cy: 0, clockwise: false },
            ),
        )
      );
    return true;
  });
}
/** Version 1 stored WPC relative to G54. Copy, translate once, and mark the new semantics. */
function migrateWpc(value: unknown, g54: Vec3): unknown {
  if (!value || typeof value !== "object") return value;
  const p = value as { version?: number; units?: Unit[] };
  if (p.version !== 1 || !Array.isArray(p.units)) return value;
  // Validate the old numeric fields before arithmetic (e.g. null must not become zero).
  if (!validMazatrol({ ...p, version: 3 })) return value;
  return { ...p, version: 2, units: p.units.map(u => u?.kind === "WPC" ? {
    ...u, x: u.x + g54.x, y: u.y + g54.y, z: u.z + g54.z,
  } : u) };
}
/** Bring any saved Mazatrol data up to version 3 (v1 → v2 WPC, then v2 → v3 FR mm/rev). */
export function migrateMazatrol(value: unknown, g54: Vec3): unknown {
  return migrateFeedPerRev(migrateWpc(value, g54));
}
export function restorePrograms(value: unknown, g54 = useAppStore.getState().workOffsets[54]): {
  documents: ProgramDocument[];
  activeId: string | null;
} {
  const v = value as { documents?: unknown; activeId?: unknown } | null;
  const documents: ProgramDocument[] = Array.isArray(v?.documents)
    ? v.documents
        .slice(0, 100)
        .map(d => d?.kind === "mazatrol" ? { ...d, data: migrateMazatrol(d.data, g54) } : d)
        .filter(
          (d): d is ProgramDocument =>
            !!d &&
            typeof d.id === "string" &&
            d.id.length <= 80 &&
            typeof d.name === "string" &&
            d.name.length <= 80 &&
            (d.kind === "eia"
              ? typeof d.source === "string" && d.source.length <= 200000
              : d.kind === "mazatrol" && validMazatrol(d.data)),
        )
    : [];
  const unique = documents.filter(
    (d, i) => documents.findIndex((other) => other.id === d.id) === i,
  );
  return {
    documents: unique,
    activeId: unique.some((d) => d.id === v?.activeId)
      ? (v!.activeId as string)
      : null,
  };
}
interface Library {
  documents: ProgramDocument[];
  activeId: string | null;
  select: (id: string | null) => void;
  add: (
    name: string,
    kind: ProgramDocument["kind"],
    data?: MazatrolProgram,
    /** Starting G-code for an EIA document, for example from an opened file. */
    source?: string,
  ) => void;
  update: (document: ProgramDocument) => void;
}
export const usePrograms = create<Library>()(
  persist(
    (set) => ({
      documents: [],
      activeId: null,
      select: (activeId) => set({ activeId }),
      add: (name, kind, data, source) =>
        set((state) => {
          if (state.documents.length >= 100) return state;
          const id = crypto.randomUUID();
          const document: ProgramDocument =
            kind === "eia"
              ? { id, name: name.trim().slice(0, 80), kind, source: (source ?? "").slice(0, 200000) }
              : {
                  id,
                  name: name.trim().slice(0, 80),
                  kind,
                  data: data ?? blankMazatrol(),
                };
          return { documents: [...state.documents, document], activeId: id };
        }),
      update: (document) =>
        set((state) => ({
          documents: state.documents.map((d) =>
            d.id === document.id ? document : d,
          ),
        })),
    }),
    {
      name: "nc-practice-programs-v1",
      // Persist the migrated data immediately; later G54 edits must never translate WPC again.
      // 3: Mazatrol FR converted from mm/min to mm/rev.
      version: 3,
      migrate: saved => restorePrograms(saved),
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ documents, activeId }) => ({ documents, activeId }),
      merge: (saved, current) => ({ ...current, ...restorePrograms(saved) }),
    },
  ),
);
