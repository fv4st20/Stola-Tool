import {
  BevelCutSpec,
  CabinetModule,
  CountertopMaterialId,
  CutlistPart,
  EngineeringWarning,
  HardwareItem,
  HingeDrillingSpec,
  MaterialDecorSpec,
  MaterialGroupSummary,
  ProjectCalculationResult,
} from '../types/domain';
import { getCountertopMaterialSpec } from './countertopCatalog';
import { getDecorSpec } from './decorCatalog';
import {
  computePartEdgeMetersByThickness,
  round1,
  round2,
  round3,
} from './partBuilder';

export const STANDARD_SHEET_LENGTH_MM = 2800;
export const STANDARD_SHEET_WIDTH_MM = 2070;
export const STANDARD_SHEET_AREA_M2 =
  (STANDARD_SHEET_LENGTH_MM * STANDARD_SHEET_WIDTH_MM) / 1_000_000; // 5.796 m²
export const DEFAULT_SHEET_WASTE_FACTOR = 1.18; // +18% waste

/**
 * Standard carpentry rule for Ø35mm cup hinge count by vertical door height:
 * - <= 900 mm: 2 hinges
 * - 901..1600 mm: 3 hinges
 * - 1601..2000 mm: 4 hinges
 * - > 2000 mm: 5 hinges
 */
export function getStandardHingeCupCount(heightMm: number): number {
  if (heightMm <= 900) return 2;
  if (heightMm <= 1600) return 3;
  if (heightMm <= 2000) return 4;
  return 5;
}

function distributeOffsetsEvenly(
  bottomOffsetMm: number,
  topOffsetMm: number,
  count: number
): number[] {
  if (count <= 1) {
    return [round1((bottomOffsetMm + topOffsetMm) / 2)];
  }
  const span = topOffsetMm - bottomOffsetMm;
  const offsets: number[] = [];
  for (let i = 0; i < count; i += 1) {
    offsets.push(round1(bottomOffsetMm + (span * i) / (count - 1)));
  }
  return offsets;
}

export interface HingeCalcOutcome {
  drilling: HingeDrillingSpec;
  slopeWarning?: Omit<EngineeringWarning, 'id' | 'moduleId' | 'moduleCode'>;
}

/**
 * Computes Ø35mm cup count & offsets from bottom edge (or left edge when TOP-mounted),
 * ensuring the top cup NEVER lands on a sloped bevel edge (`HINGE_ON_SLOPE`).
 */
export function calculateDoorHingeDrilling(params: {
  doorHeightMm: number;
  doorWidthMm: number;
  mountingSide: 'LEFT' | 'RIGHT' | 'TOP';
  bevel?: BevelCutSpec;
  edgeOffsetMm?: number;
  frontLabel?: string;
}): HingeCalcOutcome {
  const {
    doorHeightMm,
    doorWidthMm,
    mountingSide,
    bevel,
    edgeOffsetMm = 22.5,
    frontLabel = 'Front',
  } = params;

  if (mountingSide === 'TOP') {
    const cupCount = doorWidthMm > 1000 ? 3 : 2;
    const endMargin = doorWidthMm < 280 ? Math.max(50, round1(doorWidthMm * 0.2)) : 100;
    return {
      drilling: {
        cupCount,
        cupOffsetsFromBottomMm: distributeOffsetsEvenly(
          endMargin,
          Math.max(endMargin + 40, doorWidthMm - endMargin),
          cupCount
        ),
        edgeOffsetMm,
        mountingSide: 'TOP',
      },
    };
  }

  const nominalEndMargin =
    doorHeightMm < 280 ? Math.max(45, round1(doorHeightMm * 0.2)) : 100;
  const nominalCount = getStandardHingeCupCount(doorHeightMm);
  const nominalTopCup = doorHeightMm - nominalEndMargin;

  // Check if top bevel slopes down onto the hinge mounting edge
  if (
    bevel &&
    (bevel.shape === 'TRAPEZOID_TOP' || bevel.shape === 'TRIANGLE')
  ) {
    const hingeEdgeHeightMm =
      mountingSide === 'LEFT' ? bevel.heightLeftMm : bevel.heightRightMm;
    const oppositeEdgeHeightMm =
      mountingSide === 'LEFT' ? bevel.heightRightMm : bevel.heightLeftMm;
    const minClearanceBelowBevelMm = 80;
    const maxSafeTopCupMm = hingeEdgeHeightMm - minClearanceBelowBevelMm;

    if (nominalTopCup > maxSafeTopCupMm) {
      const altSideLabel = mountingSide === 'LEFT' ? 'prawą (wyższą)' : 'lewą (wyższą)';

      if (hingeEdgeHeightMm < 220) {
        const safeBottom = round1(Math.max(35, hingeEdgeHeightMm * 0.25));
        const safeTop = round1(Math.max(safeBottom + 40, hingeEdgeHeightMm - 45));
        return {
          drilling: {
            cupCount: 2,
            cupOffsetsFromBottomMm: [safeBottom, safeTop],
            edgeOffsetMm,
            mountingSide,
          },
          slopeWarning: {
            severity: 'ERROR',
            code: 'HINGE_ON_SLOPE',
            title: 'Zbyt krótka krawędź pionowa pod zawiasy Ø35 na skosie',
            message: `${frontLabel}: pionowa krawędź zawiasowa ma tylko ${round1(hingeEdgeHeightMm)} mm wysokości — górna puszka Ø35 wypadłaby bezpośrednio na krawędzi skośnej.`,
            recommendation:
              oppositeEdgeHeightMm >= 250
                ? `Przenieś zawiasy na ${altSideLabel} krawędź (${round1(oppositeEdgeHeightMm)} mm) lub zamień niski trójkąt na szuflady / blendę stałą.`
                : 'Zwiększ wysokość ścianki kolankowej lub zastosuj szuflady / klapę dolną zamiast drzwi uchylnych.',
          },
        };
      }

      const adjustedCount = getStandardHingeCupCount(hingeEdgeHeightMm);
      const safeBottom =
        hingeEdgeHeightMm < 320
          ? Math.max(50, round1(hingeEdgeHeightMm * 0.2))
          : 100;
      const safeTop = round1(Math.max(safeBottom + 60, maxSafeTopCupMm));

      return {
        drilling: {
          cupCount: adjustedCount,
          cupOffsetsFromBottomMm: distributeOffsetsEvenly(
            safeBottom,
            safeTop,
            adjustedCount
          ),
          edgeOffsetMm,
          mountingSide,
        },
        slopeWarning: {
          severity: 'WARNING',
          code: 'HINGE_ON_SLOPE',
          title: 'Automatyczne obniżenie górnego zawiasu Ø35 pod skosem',
          message: `${frontLabel}: standardowa górna puszka (${round1(nominalTopCup)} mm) wypadłaby na skosie (wys. krawędzi zawiasowej ${round1(hingeEdgeHeightMm)} mm). Obniżono górny zawias do ${safeTop} mm od dołu.`,
          recommendation: `Sprawdź stabilność wyższego narożnika frontu (${round1(oppositeEdgeHeightMm)} mm) lub przełóż zawiasy na ${altSideLabel} stronę.`,
        },
      };
    }
  }

  return {
    drilling: {
      cupCount: nominalCount,
      cupOffsetsFromBottomMm: distributeOffsetsEvenly(
        nominalEndMargin,
        Math.max(nominalEndMargin + 40, nominalTopCup),
        nominalCount
      ),
      edgeOffsetMm,
      mountingSide,
    },
  };
}

/**
 * Consolidates identical hardware rows across modules into clean project-level totals.
 */
export function consolidateHardware(rawHardware: HardwareItem[]): HardwareItem[] {
  const grouped = new Map<
    string,
    {
      item: HardwareItem;
      notesSet: Set<string>;
      rawQty: number;
    }
  >();

  let index = 0;
  for (const hw of rawHardware) {
    if (hw.quantity <= 0) continue;
    const key = `${hw.category}__${hw.name}__${hw.unit}`;
    const existing = grouped.get(key);
    if (!existing) {
      index += 1;
      const notesSet = new Set<string>();
      if (hw.notes.trim()) notesSet.add(hw.notes.trim());
      grouped.set(key, {
        item: {
          ...hw,
          id: `hw-summary-${index}`,
        },
        notesSet,
        rawQty: hw.quantity,
      });
    } else {
      existing.rawQty += hw.quantity;
      if (hw.notes.trim()) existing.notesSet.add(hw.notes.trim());
    }
  }

  return Array.from(grouped.values()).map(({ item, notesSet, rawQty }) => ({
    ...item,
    quantity: item.unit === 'mb' ? round2(rawQty) : Math.ceil(rawQty),
    notes: Array.from(notesSet).join('; '),
  }));
}

/**
 * Validates that no board exceeds its material's commercial sheet format (default 2800×2070 mm).
 */
export function collectBoardSizeWarnings(
  parts: CutlistPart[],
  customDecors?: MaterialDecorSpec[]
): EngineeringWarning[] {
  const warnings: EngineeringWarning[] = [];
  let seq = 0;

  for (const part of parts) {
    let sheetLengthMm: number;
    let sheetWidthMm: number;
    let isDirectionalGrain: boolean;
    let materialLabel: string;

    if (part.category === 'COUNTERTOP') {
      const ctSpec = getCountertopMaterialSpec(
        part.decorId as CountertopMaterialId
      );
      sheetLengthMm = ctSpec.slabLengthMm; // 4100 mm
      sheetWidthMm = Math.max(ctSpec.slabDepthMm, 1200); // double-postforming island blanks up to 1200 mm
      isDirectionalGrain = ctSpec.hasWoodGrain;
      materialLabel = ctSpec.name;
    } else {
      const decor = getDecorSpec(part.decorId, customDecors);
      sheetLengthMm = decor.sheetLengthMm ?? STANDARD_SHEET_LENGTH_MM;
      sheetWidthMm = decor.sheetWidthMm ?? STANDARD_SHEET_WIDTH_MM;
      isDirectionalGrain = decor.hasWoodGrain;
      materialLabel = decor.name;
    }

    const maxDim = Math.max(part.lengthCutMm, part.widthCutMm);
    const minDim = Math.min(part.lengthCutMm, part.widthCutMm);

    // Grain-locked orientation applies ONLY when the material actually has directional wood grain
    const exceedsGrainOriented =
      isDirectionalGrain &&
      part.grainMode === 'LENGTH' &&
      (part.lengthCutMm > sheetLengthMm || part.widthCutMm > sheetWidthMm);
    const exceedsWidthGrain =
      isDirectionalGrain &&
      part.grainMode === 'WIDTH' &&
      (part.widthCutMm > sheetLengthMm || part.lengthCutMm > sheetWidthMm);
    const exceedsAnyRotation =
      maxDim > Math.max(sheetLengthMm, sheetWidthMm) ||
      minDim > Math.min(sheetLengthMm, sheetWidthMm);

    if (exceedsAnyRotation || exceedsGrainOriented || exceedsWidthGrain) {
      seq += 1;
      warnings.push({
        id: `board-size-warn-${seq}`,
        severity: 'WARNING',
        moduleId: part.moduleId,
        moduleCode: part.moduleCode,
        code: 'BOARD_SIZE_EXCEEDED',
        title: `Przekroczony format arkusza ${sheetLengthMm}×${sheetWidthMm} mm (${part.symbol})`,
        message: `Formatka "${part.partName}" (${part.lengthCutMm}×${part.widthCutMm} mm, słój: ${part.grainMode}) przekracza wymiar handlowy płyty ${materialLabel} (${sheetLengthMm}×${sheetWidthMm} mm).`,
        recommendation:
          'Podziel element na dwie części (np. dodaj pawlacz górny, podziel cokół/blendę lub zmień kierunek usłojenia).',
      });
    }
  }

  return warnings;
}

/**
 * Validates basic geometric sanity of a module before part generation.
 */
export function validateModuleDimensions(
  module: CabinetModule
): EngineeringWarning[] {
  const warnings: EngineeringWarning[] = [];
  let seq = 0;

  if (module.widthMm < 150 || module.heightMm < 150 || module.depthMm < 100) {
    seq += 1;
    warnings.push({
      id: `${module.id}-dim-warn-${seq}`,
      severity: 'ERROR',
      moduleId: module.id,
      moduleCode: module.code,
      code: 'DIMENSION_INVALID',
      title: `Nieprawidłowe wymiary gabarytowe modułu ${module.code}`,
      message: `Wymiary ${module.widthMm}×${module.heightMm}×${module.depthMm} mm są poniżej minimalnych progów technologicznych (min. 150×150×100 mm).`,
      recommendation: 'Skoryguj szerokość, wysokość oraz głębokość modułu w inspektorze.',
    });
  }

  if (module.kind === 'WARDROBE_ATTIC_SLOPED' && module.atticSlope) {
    const s = module.atticSlope;
    if (s.hasBackSlope && s.topDepthMm >= module.depthMm) {
      seq += 1;
      warnings.push({
        id: `${module.id}-dim-warn-${seq}`,
        severity: 'WARNING',
        moduleId: module.id,
        moduleCode: module.code,
        code: 'DIMENSION_INVALID',
        title: `Głębokość górna skosu tylnego >= głębokości szafy (${module.code})`,
        message: `Głębokość górna (${s.topDepthMm} mm) nie jest mniejsza od głębokości całkowitej (${module.depthMm} mm).`,
        recommendation: `Zmniejsz parametr głębokości górnej poniżej ${module.depthMm} mm lub wyłącz skos tylny.`,
      });
    }
    if (
      (s.sideSlopeMode === 'LEFT' || s.sideSlopeMode === 'BOTH') &&
      s.leftKneeHeightMm >= module.heightMm
    ) {
      seq += 1;
      warnings.push({
        id: `${module.id}-dim-warn-${seq}`,
        severity: 'WARNING',
        moduleId: module.id,
        moduleCode: module.code,
        code: 'DIMENSION_INVALID',
        title: `Ścianka kolankowa lewa >= wysokości szafy (${module.code})`,
        message: `Wysokość lewej ścianki kolankowej (${s.leftKneeHeightMm} mm) nie jest mniejsza od wysokości szafy (${module.heightMm} mm).`,
        recommendation: 'Obniż wysokość ścianki kolankowej lub wyłącz skos lewy.',
      });
    }
    if (
      (s.sideSlopeMode === 'RIGHT' || s.sideSlopeMode === 'BOTH') &&
      s.rightKneeHeightMm >= module.heightMm
    ) {
      seq += 1;
      warnings.push({
        id: `${module.id}-dim-warn-${seq}`,
        severity: 'WARNING',
        moduleId: module.id,
        moduleCode: module.code,
        code: 'DIMENSION_INVALID',
        title: `Ścianka kolankowa prawa >= wysokości szafy (${module.code})`,
        message: `Wysokość prawej ścianki kolankowej (${s.rightKneeHeightMm} mm) nie jest mniejsza od wysokości szafy (${module.heightMm} mm).`,
        recommendation: 'Obniż wysokość ścianki kolankowej lub wyłącz skos prawy.',
      });
    }
  }

  return warnings;
}

/**
 * Aggregates CutlistPart[] into MaterialGroupSummary[] (using each material's actual Viyar sheet size!)
 * and project-level totals.
 */
export function buildMaterialSummariesAndTotals(
  parts: CutlistPart[],
  customDecors?: MaterialDecorSpec[]
): {
  materialSummaries: MaterialGroupSummary[];
  totals: ProjectCalculationResult['totals'];
} {
  const groupMap = new Map<
    string,
    {
      summary: MaterialGroupSummary;
      rawAreaM2: number;
      rawEdges: Record<string, number>;
    }
  >();

  let totalPartsQty = 0;
  let frontAreaM2 = 0;
  let corpusAreaM2 = 0;
  let hdfAreaM2 = 0;
  let totalEdgeMeters = 0;

  for (const part of parts) {
    totalPartsQty += part.quantity;
    totalEdgeMeters += part.edgeTapeLinearMeters;

    if (
      part.category === 'FRONT' ||
      part.category === 'SLIDING_FILL' ||
      part.category === 'GLASS_MIRROR'
    ) {
      frontAreaM2 += part.areaFinishedM2;
    } else if (part.category === 'CORPUS') {
      corpusAreaM2 += part.areaFinishedM2;
    } else if (part.category === 'HDF') {
      hdfAreaM2 += part.areaFinishedM2;
    }

    const key = `${part.category}__${part.decorId}__${part.thicknessMm}`;
    const partEdges = computePartEdgeMetersByThickness(part);

    const existing = groupMap.get(key);
    if (!existing) {
      groupMap.set(key, {
        summary: {
          key,
          category: part.category,
          decorId: part.decorId,
          materialName: part.materialName,
          thicknessMm: part.thicknessMm,
          totalPartsCount: part.quantity,
          netAreaM2: 0,
          estimatedSheets2800x2070: 0,
          edgeMetersByThickness: {},
        },
        rawAreaM2: part.areaFinishedM2,
        rawEdges: { ...partEdges },
      });
    } else {
      existing.summary.totalPartsCount += part.quantity;
      existing.rawAreaM2 += part.areaFinishedM2;
      for (const [edgeThk, meters] of Object.entries(partEdges)) {
        existing.rawEdges[edgeThk] = (existing.rawEdges[edgeThk] ?? 0) + meters;
      }
    }
  }

  const materialSummaries: MaterialGroupSummary[] = Array.from(
    groupMap.values()
  ).map(({ summary, rawAreaM2, rawEdges }) => {
    const netAreaM2 = round3(rawAreaM2);
    const roundedEdges: Record<string, number> = {};
    for (const [thk, meters] of Object.entries(rawEdges)) {
      roundedEdges[thk] = round2(meters);
    }

    let sheetLengthMm: number;
    let sheetWidthMm: number;
    let viyarArticleCode: string | undefined;

    if (summary.category === 'COUNTERTOP') {
      const ctSpec = getCountertopMaterialSpec(
        summary.decorId as CountertopMaterialId
      );
      sheetLengthMm = ctSpec.slabLengthMm;
      sheetWidthMm = ctSpec.slabDepthMm;
      viyarArticleCode = ctSpec.viyarArticleCode;
    } else {
      const decor = getDecorSpec(summary.decorId, customDecors);
      sheetLengthMm = decor.sheetLengthMm ?? STANDARD_SHEET_LENGTH_MM;
      sheetWidthMm = decor.sheetWidthMm ?? STANDARD_SHEET_WIDTH_MM;
      viyarArticleCode = decor.viyarArticleCode;
    }

    const sheetAreaM2 =
      (sheetLengthMm * sheetWidthMm) / 1_000_000 || STANDARD_SHEET_AREA_M2;

    const estimatedSheets2800x2070 =
      summary.category === 'GLASS_MIRROR' || netAreaM2 <= 0
        ? 0
        : Math.ceil((netAreaM2 * DEFAULT_SHEET_WASTE_FACTOR) / sheetAreaM2);

    return {
      ...summary,
      netAreaM2,
      estimatedSheets2800x2070,
      edgeMetersByThickness: roundedEdges,
      viyarArticleCode,
      sheetLengthMm,
      sheetWidthMm,
    };
  });

  return {
    materialSummaries,
    totals: {
      totalPartsQty,
      frontAreaM2: round3(frontAreaM2),
      corpusAreaM2: round3(corpusAreaM2),
      hdfAreaM2: round3(hdfAreaM2),
      totalEdgeMeters: round2(totalEdgeMeters),
    },
  };
}
