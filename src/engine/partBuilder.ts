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
  CountertopCncCutout,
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
  countertopCutouts?: CountertopCncCutout[];
  viyarArticleCodeOverride?: string;
  viyarEdgeCodeOverride?: string;
  materialNameOverride?: string;
  sheetSizeLabelOverride?: string;
  notes?: string;
}

export interface ModuleCalcAccumulator {
  parts: CutlistPart[];
  hardware: HardwareItem[];
  warnings: EngineeringWarning[];
  customDecors?: MaterialDecorSpec[];
  idNamespace: string;
  partSeq: number;
  hwSeq: number;
  warnSeq: number;
}

export function createModuleAccumulator(
  customDecors?: MaterialDecorSpec[],
  idNamespace = ''
): ModuleCalcAccumulator {
  return {
    parts: [],
    hardware: [],
    warnings: [],
    customDecors,
    idNamespace,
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

  const decorSpec = getDecorSpec(input.decorId, acc.customDecors);

  // ViyarPro BelViso foil / glass / veneer edge rules:
  // - PVC_FOIL_BELVISO & BELVISO_ALU_GLASS are vacuum-wrapped / alu-framed -> 0 mm edge subtraction (finished size!)
  // - NATURAL_VENEER_BELVISO defaults to 1.0 mm natural veneer edge band unless explicitly overridden on the module
  const isPvcFoilOrAluGlassFront =
    input.category === 'FRONT' &&
    (decorSpec.viyarCategory === 'PVC_FOIL_BELVISO' ||
      decorSpec.viyarCategory === 'BELVISO_ALU_GLASS');
  const isNaturalVeneerFrontAuto =
    input.category === 'FRONT' &&
    decorSpec.viyarCategory === 'NATURAL_VENEER_BELVISO' &&
    input.module.joineryOverrides?.frontEdgeMm === undefined;

  const resolveFrontEdge = (rawEdge: EdgeThicknessMm | undefined): EdgeThicknessMm => {
    const base = rawEdge ?? 0;
    if (isPvcFoilOrAluGlassFront) return 0;
    if (isNaturalVeneerFrontAuto && base > 0) {
      return decorSpec.recommendedEdgeMm ?? 1;
    }
    return base;
  };

  const edgeD1: EdgeThicknessMm = resolveFrontEdge(input.edgeD1Mm);
  const edgeD2: EdgeThicknessMm = resolveFrontEdge(input.edgeD2Mm);
  const edgeS1: EdgeThicknessMm = resolveFrontEdge(input.edgeS1Mm);
  const edgeS2: EdgeThicknessMm = resolveFrontEdge(input.edgeS2Mm);

  // Exact Edge Subtraction Law
  const lengthCutMm = round1(Math.max(0, lengthFin - edgeS1 - edgeS2));
  const widthCutMm = round1(Math.max(0, widthFin - edgeD1 - edgeD2));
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
  const isPaintedOrMilledOrWrappedFront =
    decorSpec.viyarCategory === 'MDF_PAINTED_FRONT' ||
    decorSpec.viyarCategory === 'MDF_MILLED_FRONT' ||
    decorSpec.viyarCategory === 'PVC_FOIL_BELVISO' ||
    decorSpec.viyarCategory === 'BELVISO_ALU_GLASS';

  const viyarEdgeCode =
    input.viyarEdgeCodeOverride ??
    (hasActiveEdgeTape ||
    (input.category === 'FRONT' && isPaintedOrMilledOrWrappedFront)
      ? decorSpec.viyarEdgeArticleCode
      : undefined);

  const frontMillingProfile: FrontMillingProfile | undefined =
    input.category === 'FRONT'
      ? input.frontMillingProfile ?? decorSpec.frontMillingProfile ?? 'FLAT'
      : input.frontMillingProfile;

  const sheetL = decorSpec.sheetLengthMm ?? 2800;
  const sheetW = decorSpec.sheetWidthMm ?? 2070;
  const sheetSizeLabel = input.sheetSizeLabelOverride ?? `${sheetL}×${sheetW}`;

  const nsPrefix = acc.idNamespace ? `-${acc.idNamespace}` : '';

  const part: CutlistPart = {
    id: `${input.module.id}${nsPrefix}-part-${acc.partSeq}`,
    symbol: `${input.module.code}-${input.symbolSuffix}`,
    moduleId: input.module.id,
    moduleCode: input.module.code,
    moduleName: input.module.name,
    partName: input.partName,
    category: input.category,
    decorId: input.decorId,
    materialName: input.materialNameOverride ?? decorSpec.name,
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
    countertopCutouts: input.countertopCutouts,
    viyarArticleCode: input.viyarArticleCodeOverride ?? decorSpec.viyarArticleCode,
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
  const nsPrefix = acc.idNamespace ? `-${acc.idNamespace}` : '';
  acc.hardware.push({
    ...item,
    id: `${module.id}${nsPrefix}-hw-${acc.hwSeq}`,
    quantity: item.unit === 'mb' ? round2(item.quantity) : Math.ceil(item.quantity),
  });
}

export function addWarning(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  warning: Omit<EngineeringWarning, 'id' | 'moduleId' | 'moduleCode'>
): void {
  acc.warnSeq += 1;
  const nsPrefix = acc.idNamespace ? `-${acc.idNamespace}` : '';
  acc.warnings.push({
    ...warning,
    id: `${module.id}${nsPrefix}-warn-${acc.warnSeq}`,
    moduleId: module.id,
    moduleCode: module.code,
  });
}
