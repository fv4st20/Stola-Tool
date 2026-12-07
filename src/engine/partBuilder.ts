import {
  BevelCutSpec,
  BoardThicknessMm,
  CabinetModule,
  CorpusJoineryRules,
  CutlistPart,
  DecorId,
  EdgeThicknessMm,
  EngineeringWarning,
  FrontMillingProfile,
  GapRules,
  GrainMode,
  HardwareItem,
  HingeDrillingSpec,
  MaterialDecorSpec,
  PartCategory,
  PartGrooveSpec,
  StolarzProject,
} from '../types/domain';
import { getDecorSpec } from './decorCatalog';

/** Round to 0.1 mm for manufacturing precision */
export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/** Round to 0.01 (e.g. linear meters) */
export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/** Round to 0.001 (e.g. m² area) */
export function round3(val: number): number {
  return Math.round(val * 1000) / 1000;
}

/** Round to 0.0001 for part-level m² precision */
export function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

/** Technological overhang per taped edge on edgebander (20mm lead + 20mm tail = 40mm) */
export const EDGE_OVERHANG_PER_SIDE_MM = 40;

export interface ResolvedModuleRules {
  gaps: GapRules;
  joinery: CorpusJoineryRules;
}

export function resolveModuleRules(
  project: StolarzProject,
  module: CabinetModule
): ResolvedModuleRules {
  return {
    gaps: {
      ...project.globalGaps,
      ...(module.gapOverrides ?? {}),
    },
    joinery: {
      ...project.globalJoinery,
      ...(module.joineryOverrides ?? {}),
    },
  };
}

export interface CreatePartInput {
  module: CabinetModule;
  symbolSuffix: string;
  partName: string;
  category: PartCategory;
  decorId: DecorId;
  thicknessMm: BoardThicknessMm;
  lengthFinishedMm: number;
  widthFinishedMm: number;
  quantity?: number;
  grainMode?: GrainMode;
  edgeD1Mm?: EdgeThicknessMm;
  edgeD2Mm?: EdgeThicknessMm;
  edgeS1Mm?: EdgeThicknessMm;
  edgeS2Mm?: EdgeThicknessMm;
  bevel?: BevelCutSpec;
  hingeDrilling?: HingeDrillingSpec;
  groove?: PartGrooveSpec;
  frontMillingProfile?: FrontMillingProfile;
  notes?: string;
}

export interface ModuleCalcAccumulator {
  parts: CutlistPart[];
  hardware: HardwareItem[];
  warnings: EngineeringWarning[];
  customDecors?: MaterialDecorSpec[];
  partSeq: number;
  hwSeq: number;
  warnSeq: number;
}

export function createModuleAccumulator(
  customDecors?: MaterialDecorSpec[]
): ModuleCalcAccumulator {
  return {
    parts: [],
    hardware: [],
    warnings: [],
    customDecors,
    partSeq: 0,
    hwSeq: 0,
    warnSeq: 0,
  };
}

/**
 * Computes exact edge tape meters per EdgeThicknessMm for a single CutlistPart.
 * Accounts for sloped edge length when top/back bevel is taped.
 */
export function computePartEdgeMetersByThickness(
  part: Pick<
    CutlistPart,
    | 'lengthFinishedMm'
    | 'widthFinishedMm'
    | 'quantity'
    | 'edgeD1Mm'
    | 'edgeD2Mm'
    | 'edgeS1Mm'
    | 'edgeS2Mm'
    | 'bevel'
  >
): Record<string, number> {
  const result: Record<string, number> = {};
  const addEdge = (thickness: EdgeThicknessMm, edgeLengthMm: number) => {
    if (thickness <= 0 || edgeLengthMm <= 0 || part.quantity <= 0) return;
    const key = String(thickness);
    const meters = ((edgeLengthMm + EDGE_OVERHANG_PER_SIDE_MM) / 1000) * part.quantity;
    result[key] = (result[key] ?? 0) + meters;
  };

  const s1Len =
    part.bevel &&
    (part.bevel.shape === 'TRAPEZOID_TOP' || part.bevel.shape === 'TRIANGLE')
      ? part.bevel.slopedEdgeLengthMm
      : part.widthFinishedMm;

  const d2Len =
    part.bevel && part.bevel.shape === 'BACK_SLOPE_TRAPEZOID'
      ? part.bevel.slopedEdgeLengthMm
      : part.lengthFinishedMm;

  addEdge(part.edgeD1Mm, part.lengthFinishedMm);
  addEdge(part.edgeD2Mm, d2Len);
  addEdge(part.edgeS1Mm, s1Len);
  addEdge(part.edgeS2Mm, part.widthFinishedMm);

  return result;
}

/**
 * Builds a CutlistPart strictly obeying the Edge Subtraction Law:
 * - D1, D2 run along lengthFinishedMm -> subtract from widthFinishedMm!
 * - S1, S2 run along widthFinishedMm  -> subtract from lengthFinishedMm!
 * Also attaches Viyar article SKU, edge SKU, sheet format label, milling profile, and CNC groove.
 */
export function addPart(
  acc: ModuleCalcAccumulator,
  input: CreatePartInput
): CutlistPart {
  acc.partSeq += 1;
  const qty = Math.max(1, Math.round(input.quantity ?? 1));
  const lengthFin = round1(Math.max(1, input.lengthFinishedMm));
  const widthFin = round1(Math.max(1, input.widthFinishedMm));

  const edgeD1: EdgeThicknessMm = input.edgeD1Mm ?? 0;
  const edgeD2: EdgeThicknessMm = input.edgeD2Mm ?? 0;
  const edgeS1: EdgeThicknessMm = input.edgeS1Mm ?? 0;
  const edgeS2: EdgeThicknessMm = input.edgeS2Mm ?? 0;

  // Exact Edge Subtraction Law
  const lengthCutMm = round1(Math.max(0, lengthFin - edgeS1 - edgeS2));
  const widthCutMm = round1(Math.max(0, widthFin - edgeD1 - edgeD2));

  const decorSpec = getDecorSpec(input.decorId, acc.customDecors);
  let resolvedGrain: GrainMode = input.grainMode ?? 'NONE';
  if (input.grainMode === undefined) {
    if (
      input.category === 'HDF' ||
      input.category === 'GLASS_MIRROR' ||
      decorSpec.isGlass
    ) {
      resolvedGrain = 'NONE';
    } else if (input.category === 'FRONT') {
      resolvedGrain =
        input.module.grainMode !== 'NONE'
          ? input.module.grainMode
          : decorSpec.hasWoodGrain
            ? 'LENGTH'
            : 'NONE';
    } else {
      resolvedGrain = decorSpec.hasWoodGrain ? 'LENGTH' : 'NONE';
    }
  }

  const edgeByThickness = computePartEdgeMetersByThickness({
    lengthFinishedMm: lengthFin,
    widthFinishedMm: widthFin,
    quantity: qty,
    edgeD1Mm: edgeD1,
    edgeD2Mm: edgeD2,
    edgeS1Mm: edgeS1,
    edgeS2Mm: edgeS2,
    bevel: input.bevel,
  });

  const totalEdgeMeters = round2(
    Object.values(edgeByThickness).reduce((s, v) => s + v, 0)
  );

  const areaFinishedM2 = round4((lengthFin * widthFin * qty) / 1_000_000);

  const hasActiveEdgeTape =
    edgeD1 > 0 || edgeD2 > 0 || edgeS1 > 0 || edgeS2 > 0;
  const isPaintedOrMilledMdf =
    decorSpec.viyarCategory === 'MDF_PAINTED_FRONT' ||
    decorSpec.viyarCategory === 'MDF_MILLED_FRONT';

  const viyarEdgeCode =
    hasActiveEdgeTape || (input.category === 'FRONT' && isPaintedOrMilledMdf)
      ? decorSpec.viyarEdgeArticleCode
      : undefined;

  const frontMillingProfile: FrontMillingProfile | undefined =
    input.category === 'FRONT'
      ? input.frontMillingProfile ?? decorSpec.frontMillingProfile ?? 'FLAT'
      : input.frontMillingProfile;

  const sheetL = decorSpec.sheetLengthMm ?? 2800;
  const sheetW = decorSpec.sheetWidthMm ?? 2070;
  const sheetSizeLabel = `${sheetL}×${sheetW}`;

  const part: CutlistPart = {
    id: `${input.module.id}-part-${acc.partSeq}`,
    symbol: `${input.module.code}-${input.symbolSuffix}`,
    moduleId: input.module.id,
    moduleCode: input.module.code,
    moduleName: input.module.name,
    partName: input.partName,
    category: input.category,
    decorId: input.decorId,
    materialName: decorSpec.name,
    thicknessMm: input.thicknessMm,
    lengthFinishedMm: lengthFin,
    widthFinishedMm: widthFin,
    lengthCutMm,
    widthCutMm,
    quantity: qty,
    grainMode: resolvedGrain,
    edgeD1Mm: edgeD1,
    edgeD2Mm: edgeD2,
    edgeS1Mm: edgeS1,
    edgeS2Mm: edgeS2,
    areaFinishedM2,
    edgeTapeLinearMeters: totalEdgeMeters,
    bevel: input.bevel,
    hingeDrilling: input.hingeDrilling,
    groove: input.groove,
    viyarArticleCode: decorSpec.viyarArticleCode,
    viyarEdgeCode,
    frontMillingProfile,
    sheetSizeLabel,
    notes: input.notes ?? '',
  };

  acc.parts.push(part);
  return part;
}

export function addHardware(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  item: Omit<HardwareItem, 'id'>
): void {
  if (item.quantity <= 0) return;
  acc.hwSeq += 1;
  acc.hardware.push({
    ...item,
    id: `${module.id}-hw-${acc.hwSeq}`,
    quantity: item.unit === 'mb' ? round2(item.quantity) : Math.ceil(item.quantity),
  });
}

export function addWarning(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  warning: Omit<EngineeringWarning, 'id' | 'moduleId' | 'moduleCode'>
): void {
  acc.warnSeq += 1;
  acc.warnings.push({
    ...warning,
    id: `${module.id}-warn-${acc.warnSeq}`,
    moduleId: module.id,
    moduleCode: module.code,
  });
}
