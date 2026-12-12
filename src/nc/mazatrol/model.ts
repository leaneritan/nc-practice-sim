import type { CuttingTool, ToolKind } from "../stock";
import { stockBox } from "../stock";
import { defaultWorkOrigin } from "../coordinates";
export type Material = "A5052" | "S45C" | "SUS304" | "SS400";
export type PointKind = "DRILLING" | "RGH CBOR" | "TAPPING" | "REAMING";
export interface XY {
  x: number;
  y: number;
}
export type Shape =
  | ({ kind: "PT" } & XY)
  | ({ kind: "LIN"; count: number; dx: number; dy: number } & XY)
  | ({ kind: "SQR"; width: number; height: number } & XY)
  | ({ kind: "GRD"; nx: number; ny: number; dx: number; dy: number } & XY)
  | ({ kind: "CIR"; count: number; radius: number; angle: number } & XY);
export type Edge =
  | ({ kind: "LINE" } & XY)
  | ({ kind: "ARC"; cx: number; cy: number; clockwise: boolean } & XY);
export interface ToolRow {
  kind: ToolKind;
  pocket: number;
  diameter: number;
  depthPass: number;
  /** C-SP: cutting speed at the tool edge, m/min. */
  speed: number;
  /** FR: feed per spindle revolution, mm/rev (as on the Mazatrol tool sequence). */
  feed: number;
  /** Optional total depth override for point machining; otherwise derived from the feature. */
  depth?: number;
}
interface Base {
  id: string;
  extensions?: Record<string, unknown>;
}
interface Cut extends Base {
  top: number;
  depth: number;
  tools: ToolRow[];
}
export type Unit =
  | (Base & { kind: "COMMON"; material: Material; initialZ: number })
  | (Base & { kind: "WPC"; x: number; y: number; z: number; theta: number })
  | (Cut & {
      kind: PointKind;
      diameter: number;
      pitch: number;
      shapes: Shape[];
    })
  | (Cut & {
      kind: "FACE MILL" | "POCKET";
      x: number;
      y: number;
      width: number;
      height: number;
      entry?: "ramp" | "plunge";
    })
  | (Cut & { kind: "LINE OUT"; start: XY; edges: Edge[] })
  | (Base & { kind: "END" });
export type CuttingUnit = Extract<Unit, { tools: ToolRow[] }>;
/**
 * Data version. 1: WPC relative to G54. 2: WPC in machine coordinates, FR in mm/min.
 * 3: FR in mm/rev, like the real Mazatrol tool sequence.
 */
export interface MazatrolProgram {
  version: 3;
  units: Unit[];
  extensions?: Record<string, unknown>;
}
export const unitKinds = [
  "DRILLING",
  "RGH CBOR",
  "TAPPING",
  "REAMING",
  "FACE MILL",
  "POCKET",
  "LINE OUT",
] as const;
export const shapeKinds = ["PT", "LIN", "SQR", "GRD", "CIR"] as const;
export function newShape(kind: Shape["kind"]): Shape {
  const p = { x: 20, y: 20 };
  switch (kind) {
    case "PT":
      return { kind, ...p };
    case "LIN":
      return { kind, ...p, count: 4, dx: 15, dy: 0 };
    case "SQR":
      return { kind, ...p, width: 60, height: 20 };
    case "GRD":
      return { kind, ...p, nx: 3, ny: 2, dx: 20, dy: 20 };
    case "CIR":
      return { kind, x: 50, y: 30, count: 4, radius: 15, angle: 0 };
  }
}
export function newUnit(kind: CuttingUnit["kind"], id: string): CuttingUnit {
  const cut = { id, top: 0, depth: kind === "FACE MILL" ? 1 : 5, tools: [] };
  if (kind === "LINE OUT")
    return {
      ...cut,
      kind,
      start: { x: 20, y: 15 },
      edges: [
        { kind: "LINE", x: 80, y: 15 },
        { kind: "LINE", x: 80, y: 45 },
        { kind: "LINE", x: 20, y: 45 },
        { kind: "LINE", x: 20, y: 15 },
      ],
    };
  if (kind === "FACE MILL" || kind === "POCKET")
    return {
      ...cut,
      kind,
      x: kind === "POCKET" ? 30 : 0,
      y: kind === "POCKET" ? 20 : 0,
      width: kind === "POCKET" ? 40 : 100,
      height: kind === "POCKET" ? 20 : 60,
    };
  return { ...cut, kind, diameter: 8, pitch: 1.25, shapes: [newShape("PT")] };
}
export function blankMazatrol(): MazatrolProgram {
  return {
    version: 3,
    units: [
      { id: "common", kind: "COMMON", material: "A5052", initialZ: 15 },
      { id: "wpc", kind: "WPC", ...defaultWorkOrigin(), theta: 0 },
      { id: "end", kind: "END" },
    ],
  };
}
/** 90° spotting: radius / tan(45°) gives a hole diameter + 0.5 mm chamfer. */
export function pointDepth(
  unit: Extract<CuttingUnit, { shapes: Shape[] }>,
  row: ToolRow,
): number {
  if (row.depth !== undefined) return row.depth;
  if (row.kind === "centerDrill") return (unit.diameter + 0.5) / 2;
  if (
    row.kind === "drill" &&
    (unit.kind === "TAPPING" || unit.kind === "REAMING") &&
    unit.depth < stockBox.max.z - stockBox.min.z
  ) {
    // Match generated coordinate precision and avoid floating-point tails in the editor.
    return Number((unit.depth + 0.3 * unit.diameter + 0.3 * row.diameter).toFixed(4));
  }
  return unit.depth;
}
/** Spindle speed the control would use for a row: rpm = 1000 × C-SP / (π × D), capped at 12 000. */
export function rowRpm(row: Pick<ToolRow, "speed" | "diameter">): number {
  return Math.min(12000, Math.round((row.speed * 1000) / (Math.PI * row.diameter)));
}
/**
 * Practice starting values for A5052 with carbide cutters and HSS spiral taps.
 * They sit in the middle-to-low part of typical tool-maker catalogue ranges for aluminium
 * (e.g. carbide drills in wrought aluminium are listed around 0.17–0.25 mm/rev), so a
 * beginner's program is believable but not aggressive. Real values come from the tool
 * maker's catalogue and the shop. C-SP is m/min; FR is mm/rev (feed per revolution).
 */
export const cuttingData: Record<ToolKind, { speed: number; fr: number }> = {
  centerDrill: { speed: 80, fr: 0.1 },
  drill: { speed: 100, fr: 0.15 },
  tap: { speed: 15, fr: 0 }, // a tap's FR is always its pitch
  reamer: { speed: 40, fr: 0.2 },
  faceMill: { speed: 500, fr: 0.4 },
  endMill: { speed: 220, fr: 0.12 },
  ballMill: { speed: 200, fr: 0.08 },
  chamfer: { speed: 150, fr: 0.1 },
};
/** Harder materials need lower cutting speed and a lighter feed per revolution. */
export const materialFactors: Record<Material, { speed: number; feed: number }> = {
  A5052: { speed: 1, feed: 1 },
  S45C: { speed: 0.4, feed: 0.7 },
  SUS304: { speed: 0.25, feed: 0.6 },
  SS400: { speed: 0.45, feed: 0.75 },
};
/** Starting values for practice, not validated machining recommendations. FR is mm/rev. */
export function autoTools(
  unit: CuttingUnit,
  material: Material,
  tools: CuttingTool[],
): ToolRow[] {
  const factor = materialFactors[material];
  // The tool body must be large enough to produce the requested 90° chamfer.
  const spotDiameter = "diameter" in unit ? unit.diameter + 0.5 : 0;
  const spotTool = tools
    .filter((t) => t.kind === "centerDrill" && t.actual >= spotDiameter)
    .sort((a, b) => a.actual - b.actual)[0];
  const spot: [ToolKind, number] = [
    "centerDrill",
    spotTool?.actual ?? spotDiameter,
  ];
  const specs: [ToolKind, number][] =
    unit.kind === "TAPPING"
      ? [
          spot,
          [
            "drill",
            unit.diameter === 8 && unit.pitch === 1.25
              ? 6.8
              : Math.round((unit.diameter - unit.pitch) * 10) / 10,
          ],
          ["tap", unit.diameter],
        ]
      : unit.kind === "DRILLING"
        ? [spot, ["drill", unit.diameter]]
        : unit.kind === "REAMING"
          ? [spot, ["drill", unit.diameter - 0.2], ["reamer", unit.diameter]]
          : unit.kind === "FACE MILL"
            ? [["faceMill", 50]]
            : [["endMill", 6]];
  return specs.map(([kind, diameter]) => {
    const data = cuttingData[kind];
    const speed = Math.max(1, Math.round(data.speed * factor.speed));
    return {
      kind,
      diameter,
      pocket:
        tools.find(
          (t) => t.kind === kind && Math.abs(t.actual - diameter) < 0.01,
        )?.pocket ?? 0,
      depthPass: kind === "centerDrill" ? 1 : kind === "drill" ? 3 : 1,
      speed,
      // A tap must advance exactly one pitch per turn, whatever the material.
      feed:
        unit.kind === "TAPPING" && kind === "tap"
          ? unit.pitch
          : Math.max(0.01, Math.round(data.fr * factor.feed * 100) / 100),
    };
  });
}
/**
 * Version 2 stored FR in mm/min. Convert each row to mm/rev with the row's own rpm,
 * so the machine moves exactly as before. Taps become their pitch.
 */
export function migrateFeedPerRev(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const p = value as { version?: unknown; units?: unknown };
  if (p.version !== 2 || !Array.isArray(p.units)) return value;
  return {
    ...p,
    version: 3,
    units: p.units.map((u) => {
      if (!u || typeof u !== "object" || !Array.isArray((u as { tools?: unknown }).tools)) return u;
      const unit = u as { kind?: unknown; pitch?: unknown; tools: unknown[] };
      return {
        ...unit,
        tools: unit.tools.map((r) => {
          if (!r || typeof r !== "object") return r;
          const row = r as Record<string, unknown>;
          const { speed, diameter, feed } = row;
          if (typeof speed !== "number" || typeof diameter !== "number" || typeof feed !== "number" || !(speed > 0) || !(diameter > 0)) return r;
          if (unit.kind === "TAPPING" && row.kind === "tap" && typeof unit.pitch === "number") return { ...row, feed: unit.pitch };
          const rpm = rowRpm({ speed, diameter });
          return { ...row, feed: rpm > 0 ? Math.max(0.001, Number((feed / rpm).toFixed(4))) : feed };
        }),
      };
    }),
  };
}
export function sampleMazatrol(tools: CuttingTool[]): MazatrolProgram {
  const p = blankMazatrol();
  const face = newUnit("FACE MILL", "face");
  const holes: CuttingUnit = {
    id: "holes",
    kind: "TAPPING",
    top: -1,
    depth: 10,
    diameter: 8,
    pitch: 1.25,
    shapes: [{ kind: "SQR", x: 15, y: 15, width: 70, height: 30 }],
    tools: [],
  };
  const pocket = { ...newUnit("POCKET", "pocket"), top: -1, depth: 4 };
  const cuts = [face, holes, pocket].map((u) => ({
    ...u,
    tools: autoTools(u, "A5052", tools),
  }));
  p.units.splice(2, 0, ...cuts);
  return p;
}
