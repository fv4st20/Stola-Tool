import {
  BevelCutSpec,
  BoardThicknessMm,
  CabinetModule,
  CooktopKind,
  CountertopCncCutout,
  CountertopMaterialId,
  CutlistPart,
  EngineeringWarning,
  HardwareItem,
  KitchenCountertopConfig,
  ModuleKind,
  StolarzProject,
} from '../types/domain';
import {
  DEFAULT_COUNTERTOP_CONFIG,
  getCountertopMaterialSpec,
} from './countertopCatalog';
import {
  addHardware,
  addPart,
  addWarning,
  createModuleAccumulator,
  round1,
} from './partBuilder';

const COUNTERTOP_BEARING_KINDS = new Set<ModuleKind>([
  'BASE_DOORS',
  'BASE_DRAWERS',
  'BASE_SINK',
  'BASE_DISHWASHER',
  'BASE_OVEN',
  'BASE_CORNER_BLIND',
  'BASE_CORNER_L',
  'BASE_CARGO',
  'BASE_INDUCTION_DRAWERS',
  'BASE_CORNER_MAGIC',
  'BASE_WASTE_SORTER',
  'BASE_OPEN_WINE',
  'BASE_ISLAND',
]);

export const COOKTOP_CUTOUT_SPECS: Record<
  Exclude<CooktopKind, 'NONE'>,
  { label: string; widthMm: number; depthMm: number }
> = {
  INDUCTION_60: {
    label: 'Płyta indukcyjna 60 cm',
    widthMm: 560,
    depthMm: 490,
  },
  INDUCTION_80: {
    label: 'Płyta indukcyjna 80 cm',
    widthMm: 750,
    depthMm: 490,
  },
  INDUCTION_90_EXTRACTOR: {
    label: 'Płyta indukcyjna 90 cm z wyciągiem blatowym',
    widthMm: 860,
    depthMm: 490,
  },
  GAS_60_GLASS: {
    label: 'Płyta gazowa na szkle 60 cm',
    widthMm: 560,
    depthMm: 480,
  },
};

export const MIN_CUTOUT_EDGE_MARGIN_MM = 50;

export interface CountertopSegmentComputation {
  id: string;
  symbolSuffix: string;
  partName: string;
  rotationDeg: 0 | 90 | -90;
  originXMm: number;
  originZMm: number;
  lengthMm: number;
  depthMm: number;
  thicknessMm: 12 | 38;
  materialId: CountertopMaterialId;
  viyarArticleCode: string;
  isIslandSlab: boolean;
  moduleIds: string[];
  moduleCodes: string[];
  cutouts: CountertopCncCutout[];
  bevel?: BevelCutSpec;
  notes: string;
}

export interface CountertopCalculationOutput {
  segments: CountertopSegmentComputation[];
  parts: CutlistPart[];
  hardware: HardwareItem[];
  warnings: EngineeringWarning[];
}

interface RawRunGroup {
  id: string;
  rotationDeg: 0 | 90 | -90;
  modules: CabinetModule[];
  // World bounding box of the base cabinets in this run
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  runStartMm: number; // along X for 0°, along Z for ±90°
  runEndMm: number;
  maxCabinetDepthMm: number;
  slabDepthMm: number;
  isIslandSlab: boolean;
  // Mutable final slab span along the run axis
  slabStartMm: number;
  slabEndMm: number;
  jointCutouts: CountertopCncCutout[];
  bevel?: BevelCutSpec;
  jointNotes: string[];
}

function getCabinetRunInterval(mod: CabinetModule): {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  runStart: number;
  runEnd: number;
  lineCoord: number;
} {
  if (mod.rotationDeg === 0) {
    return {
      xMin: mod.xMm,
      xMax: mod.xMm + mod.widthMm,
      zMin: mod.zMm,
      zMax: mod.zMm + mod.depthMm,
      runStart: mod.xMm,
      runEnd: mod.xMm + mod.widthMm,
      lineCoord: mod.zMm,
    };
  }
  // rotationDeg === 90 or -90: spans X in [xMm, xMm + depthMm], Z in [zMm, zMm + widthMm]
  return {
    xMin: mod.xMm,
    xMax: mod.xMm + mod.depthMm,
    zMin: mod.zMm,
    zMax: mod.zMm + mod.widthMm,
    runStart: mod.zMm,
    runEnd: mod.zMm + mod.widthMm,
    lineCoord: mod.xMm,
  };
}

function addConnectorBoltHardware(
  acc: ReturnType<typeof createModuleAccumulator>,
  anchorModule: CabinetModule,
  isCompactHpl: boolean,
  jointCount: number,
  reasonLabel: string
): void {
  if (jointCount <= 0) return;
  if (isCompactHpl) {
    addHardware(acc, anchorModule, {
      name: 'Złącze do cienkich blatów kompaktowych 12 mm Italiana Ferramenta K-TOP (gniazdo gł. 8 mm)',
      category: 'COUNTERTOP_JOINT',
      unit: 'szt.',
      quantity: jointCount * 3,
      notes: reasonLabel,
    });
  } else {
    addHardware(acc, anchorModule, {
      name: 'Śruba ściągająca do blatów L=150 mm / Quick Ø35 (gniazdo gł. 22 mm) + uszczelniacz',
      category: 'COUNTERTOP_JOINT',
      unit: 'szt.',
      quantity: jointCount * 3,
      notes: reasonLabel,
    });
  }
}

/**
 * Deterministic kitchen countertop segmenter & ViyarPro CNC joint/cutout calculator:
 * - Groups contiguous base/island cabinets into worktop slabs
 * - Resolves L-corner ViyarPro joints (`EUROJOINT_CNC` with `+eurojointInsetMm` male tongue allowance,
 *   `MITER_45_CNC` 45° diagonal miter bevel, or `STRAIGHT_PROFILE`)
 * - Auto-splits straight slabs > 4100 mm with `INLINE_SPLICE`
 * - Emits exact induction/gas cooktop & sink CNC cutouts and validates `< 50 mm` bridge & Compact HPL flush rules
 */
export function computeCountertopSegments(
  project: StolarzProject
): CountertopCalculationOutput {
  const cfg: KitchenCountertopConfig = {
    ...DEFAULT_COUNTERTOP_CONFIG,
    ...(project.countertopConfig ?? {}),
  };

  if (!cfg.enabled) {
    return { segments: [], parts: [], hardware: [], warnings: [] };
  }

  const eligible = project.modules.filter(
    (m) =>
      m.zone === 'KITCHEN' &&
      COUNTERTOP_BEARING_KINDS.has(m.kind) &&
      (m.yMm || 0) <= 10 &&
      m.heightMm >= 550
  );

  if (eligible.length === 0) {
    return { segments: [], parts: [], hardware: [], warnings: [] };
  }

  const mat = getCountertopMaterialSpec(cfg.materialId);
  const boltDepthMm = mat.isCompactHpl ? 8 : 22;
  const insetMm = Math.max(0, cfg.eurojointInsetMm ?? 10);
  const jointDirection = cfg.jointDirection ?? 'MAIN_THROUGH';

  const acc = createModuleAccumulator(project.customDecors, 'ct');

  // 1. Group contiguous runs by wall orientation (`0`, `90`, `-90`)
  const runs: RawRunGroup[] = [];
  const orientations: Array<0 | 90 | -90> = [0, 90, -90];
  let runSeq = 0;

  for (const rot of orientations) {
    const orientMods = eligible
      .filter((m) => m.rotationDeg === rot)
      .sort((a, b) => {
        const ia = getCabinetRunInterval(a);
        const ib = getCabinetRunInterval(b);
        if (Math.abs(ia.lineCoord - ib.lineCoord) > 65) {
          return ia.lineCoord - ib.lineCoord;
        }
        return ia.runStart - ib.runStart;
      });

    for (const mod of orientMods) {
      const iv = getCabinetRunInterval(mod);
      const isModIsland = mod.kind === 'BASE_ISLAND';

      // Find an existing run in the same orientation & wall line that touches this cabinet
      const matchingRun = runs.find((r) => {
        if (r.rotationDeg !== rot) return false;
        const rLine = rot === 0 ? r.zMin : r.xMin;
        if (Math.abs(rLine - iv.lineCoord) > 65) return false;
        // Separate free-standing island bar depth from regular wall depth if far apart, otherwise merge if contiguous
        return iv.runStart <= r.runEndMm + 45 && iv.runEnd >= r.runStartMm - 45;
      });

      if (matchingRun) {
        matchingRun.modules.push(mod);
        matchingRun.xMin = Math.min(matchingRun.xMin, iv.xMin);
        matchingRun.xMax = Math.max(matchingRun.xMax, iv.xMax);
        matchingRun.zMin = Math.min(matchingRun.zMin, iv.zMin);
        matchingRun.zMax = Math.max(matchingRun.zMax, iv.zMax);
        matchingRun.runStartMm = Math.min(matchingRun.runStartMm, iv.runStart);
        matchingRun.runEndMm = Math.max(matchingRun.runEndMm, iv.runEnd);
        matchingRun.maxCabinetDepthMm = Math.max(
          matchingRun.maxCabinetDepthMm,
          mod.depthMm
        );
        if (isModIsland) matchingRun.isIslandSlab = true;
      } else {
        runSeq += 1;
        runs.push({
          id: `ct-run-${runSeq}`,
          rotationDeg: rot,
          modules: [mod],
          xMin: iv.xMin,
          xMax: iv.xMax,
          zMin: iv.zMin,
          zMax: iv.zMax,
          runStartMm: iv.runStart,
          runEndMm: iv.runEnd,
          maxCabinetDepthMm: mod.depthMm,
          slabDepthMm: mat.slabDepthMm,
          isIslandSlab: isModIsland,
          slabStartMm: iv.runStart,
          slabEndMm: iv.runEnd,
          jointCutouts: [],
          jointNotes: [],
        });
      }
    }
  }

  // Compute target slab depth for each run
  for (const r of runs) {
    const rawDepth = r.isIslandSlab
      ? r.maxCabinetDepthMm + cfg.frontOverhangMm + cfg.islandBarOverhangMm
      : r.maxCabinetDepthMm + cfg.frontOverhangMm;
    r.slabDepthMm = round1(Math.max(mat.slabDepthMm, rawDepth));
    r.slabStartMm = r.runStartMm;
    r.slabEndMm = r.runEndMm;
  }

  // Handle standalone BASE_CORNER_L return leg if no ±90° run exists along that return arm
  const mainRuns = runs.filter((r) => r.rotationDeg === 0);
  const sideRuns = runs.filter((r) => r.rotationDeg !== 0);

  for (const mainRun of mainRuns) {
    const cornerLMod = mainRun.modules.find((m) => m.kind === 'BASE_CORNER_L');
    if (cornerLMod) {
      const returnZEnd =
        cornerLMod.zMm +
        Math.max(cornerLMod.depthMm + 200, cornerLMod.secondaryWidthMm ?? 900);
      const returnXStart = cornerLMod.xMm + cornerLMod.widthMm - cornerLMod.depthMm;
      const returnXEnd = cornerLMod.xMm + cornerLMod.widthMm;

      const hasAttachedSide = sideRuns.some(
        (sr) =>
          sr.xMin <= returnXEnd + 60 &&
          sr.xMax >= returnXStart - 60 &&
          sr.zMin <= returnZEnd + 60
      );

      if (!hasAttachedSide && returnZEnd > mainRun.zMin + mainRun.slabDepthMm + 60) {
        runSeq += 1;
        const syntheticSide: RawRunGroup = {
          id: `ct-run-${runSeq}`,
          rotationDeg: -90,
          modules: [cornerLMod],
          xMin: returnXStart,
          xMax: returnXEnd,
          zMin: cornerLMod.zMm + mainRun.slabDepthMm,
          zMax: returnZEnd,
          runStartMm: cornerLMod.zMm + mainRun.slabDepthMm,
          runEndMm: returnZEnd,
          maxCabinetDepthMm: cornerLMod.depthMm,
          slabDepthMm: round1(
            Math.max(mat.slabDepthMm, cornerLMod.depthMm + cfg.frontOverhangMm)
          ),
          isIslandSlab: false,
          slabStartMm: cornerLMod.zMm + mainRun.slabDepthMm,
          slabEndMm: returnZEnd,
          jointCutouts: [],
          jointNotes: [],
        };
        runs.push(syntheticSide);
        sideRuns.push(syntheticSide);
      }
    }
  }

  // 2. Detect & resolve L-corner joints between `0°` main runs and `±90°` side/peninsula runs
  let cornerJointSeq = 0;
  for (const mainRun of mainRuns) {
    for (const sideRun of sideRuns) {
      const touchesX =
        sideRun.xMin <= mainRun.xMax + 80 && sideRun.xMax >= mainRun.xMin - 80;
      const touchesZ =
        sideRun.zMin <= mainRun.zMin + mainRun.slabDepthMm + 400 &&
        sideRun.zMax >= mainRun.zMin - 40;

      if (!touchesX || !touchesZ) continue;

      cornerJointSeq += 1;
      const isRightCorner =
        (sideRun.xMin + sideRun.xMax) / 2 >= (mainRun.xMin + mainRun.xMax) / 2;

      const cornerOuterZ = mainRun.zMin;
      const sideOuterEndZ = Math.max(sideRun.slabEndMm, sideRun.zMax);
      const mainOuterStartX = Math.min(mainRun.slabStartMm, isRightCorner ? mainRun.xMin : sideRun.xMin);
      const mainOuterEndX = Math.max(mainRun.slabEndMm, isRightCorner ? sideRun.xMax : mainRun.xMax);

      const anchorMod = mainRun.modules[0];

      if (cfg.cornerJointMode === 'EUROJOINT_CNC') {
        if (jointDirection === 'MAIN_THROUGH') {
          // Female through-slab = Main (0°); Male docking slab = Side (±90°) with `+insetMm` allowance!
          mainRun.slabStartMm = mainOuterStartX;
          mainRun.slabEndMm = mainOuterEndX;
          sideRun.slabStartMm = round1(
            cornerOuterZ + mainRun.slabDepthMm - insetMm
          );
          sideRun.slabEndMm = sideOuterEndZ;

          const pocketCenterX = isRightCorner
            ? round1(mainRun.slabEndMm - mainRun.slabStartMm - sideRun.slabDepthMm / 2)
            : round1(sideRun.slabDepthMm / 2);

          mainRun.jointCutouts.push({
            id: `euro-fem-${cornerJointSeq}`,
            kind: 'EUROJOINT',
            label: `Zamek Eurozłącze CNC żeński (wcięcie ${insetMm} mm, gniazda gł. ${boltDepthMm} mm)`,
            moduleCode: anchorMod.code,
            centerXMm: pocketCenterX,
            centerZMm: round1(mainRun.slabDepthMm - insetMm / 2),
            cutoutWidthMm: sideRun.slabDepthMm,
            cutoutDepthMm: insetMm,
            jointRole: 'FEMALE_POCKET',
            connectorBoltDepthMm: boltDepthMm,
          });
          mainRun.jointNotes.push(
            `Blat przelotowy — gniazdo żeńskie Eurozłącze CNC (wcięcie ${insetMm} mm)`
          );

          sideRun.jointCutouts.push({
            id: `euro-male-${cornerJointSeq}`,
            kind: 'EUROJOINT',
            label: `Zamek Eurozłącze CNC męski (+${insetMm} mm naddatku, gniazda gł. ${boltDepthMm} mm)`,
            moduleCode: sideRun.modules[0].code,
            centerXMm: round1(insetMm / 2),
            centerZMm: round1(sideRun.slabDepthMm / 2),
            cutoutWidthMm: insetMm,
            cutoutDepthMm: sideRun.slabDepthMm,
            jointRole: 'MALE_TONGUE',
            connectorBoltDepthMm: boltDepthMm,
          });
          sideRun.jointNotes.push(
            `Blat dostawiany męski: automatyczny naddatek +${insetMm} mm na wsunięcie w zamek postformingu`
          );
        } else {
          // SIDE_THROUGH: Female through-slab = Side (±90°); Male docking slab = Main (0°) with `+insetMm` allowance!
          sideRun.slabStartMm = cornerOuterZ;
          sideRun.slabEndMm = sideOuterEndZ;

          if (isRightCorner) {
            mainRun.slabStartMm = mainOuterStartX;
            mainRun.slabEndMm = round1(
              mainOuterEndX - sideRun.slabDepthMm + insetMm
            );
          } else {
            mainRun.slabStartMm = round1(
              mainOuterStartX + sideRun.slabDepthMm - insetMm
            );
            mainRun.slabEndMm = mainOuterEndX;
          }

          sideRun.jointCutouts.push({
            id: `euro-fem-${cornerJointSeq}`,
            kind: 'EUROJOINT',
            label: `Zamek Eurozłącze CNC żeński na ramieniu bocznym (wcięcie ${insetMm} mm, gł. ${boltDepthMm} mm)`,
            moduleCode: sideRun.modules[0].code,
            centerXMm: round1(mainRun.slabDepthMm / 2),
            centerZMm: round1(sideRun.slabDepthMm - insetMm / 2),
            cutoutWidthMm: mainRun.slabDepthMm,
            cutoutDepthMm: insetMm,
            jointRole: 'FEMALE_POCKET',
            connectorBoltDepthMm: boltDepthMm,
          });
          sideRun.jointNotes.push(
            `Blat boczny przelotowy — gniazdo żeńskie Eurozłącze CNC (wcięcie ${insetMm} mm)`
          );

          const mainLengthNow = mainRun.slabEndMm - mainRun.slabStartMm;
          mainRun.jointCutouts.push({
            id: `euro-male-${cornerJointSeq}`,
            kind: 'EUROJOINT',
            label: `Zamek Eurozłącze CNC męski (+${insetMm} mm naddatku, gł. ${boltDepthMm} mm)`,
            moduleCode: anchorMod.code,
            centerXMm: isRightCorner
              ? round1(mainLengthNow - insetMm / 2)
              : round1(insetMm / 2),
            centerZMm: round1(mainRun.slabDepthMm / 2),
            cutoutWidthMm: insetMm,
            cutoutDepthMm: mainRun.slabDepthMm,
            jointRole: 'MALE_TONGUE',
            connectorBoltDepthMm: boltDepthMm,
          });
          mainRun.jointNotes.push(
            `Blat główny męski: automatyczny naddatek +${insetMm} mm w zamek ramienia bocznego`
          );
        }

        addHardware(acc, anchorMod, {
          name: `Usługa docięcia zamka blatu Eurozłącze CNC ViyarPro (wcięcie ${insetMm} mm)`,
          category: 'COUNTERTOP_JOINT',
          unit: 'szt.',
          quantity: 1,
          notes: `${anchorMod.code} / ${sideRun.modules[0].code}`,
        });
        addConnectorBoltHardware(
          acc,
          anchorMod,
          mat.isCompactHpl,
          1,
          `Narożnik Eurozłącze (${anchorMod.code} + ${sideRun.modules[0].code})`
        );
      } else if (cfg.cornerJointMode === 'MITER_45_CNC') {
        // Both corner slabs run all the way to the outer corner (`L_outer`) with 45° diagonal miter bevel!
        mainRun.slabStartMm = mainOuterStartX;
        mainRun.slabEndMm = mainOuterEndX;
        sideRun.slabStartMm = cornerOuterZ;
        sideRun.slabEndMm = sideOuterEndZ;

        const mainLen = round1(mainRun.slabEndMm - mainRun.slabStartMm);
        const sideLen = round1(sideRun.slabEndMm - sideRun.slabStartMm);
        const mainDiagLen = round1(mainRun.slabDepthMm * Math.SQRT2);
        const sideDiagLen = round1(sideRun.slabDepthMm * Math.SQRT2);

        mainRun.bevel = {
          shape: 'TRAPEZOID_TOP',
          heightLeftMm: isRightCorner ? mainLen : round1(Math.max(100, mainLen - mainRun.slabDepthMm)),
          heightRightMm: isRightCorner ? round1(Math.max(100, mainLen - mainRun.slabDepthMm)) : mainLen,
          depthBottomMm: mainRun.slabDepthMm,
          depthTopMm: mainRun.slabDepthMm,
          bevelAngleDeg: 45,
          slopedEdgeLengthMm: mainDiagLen,
          notes: `Zacięcie narożne blatu 45° CNC (krawędź skośna ${mainDiagLen} mm, gniazda łączników gł. ${boltDepthMm} mm)`,
        };

        sideRun.bevel = {
          shape: 'TRAPEZOID_TOP',
          heightLeftMm: round1(Math.max(100, sideLen - sideRun.slabDepthMm)),
          heightRightMm: sideLen,
          depthBottomMm: sideRun.slabDepthMm,
          depthTopMm: sideRun.slabDepthMm,
          bevelAngleDeg: 45,
          slopedEdgeLengthMm: sideDiagLen,
          notes: `Zacięcie narożne blatu 45° CNC (krawędź skośna ${sideDiagLen} mm, gniazda łączników gł. ${boltDepthMm} mm)`,
        };

        mainRun.jointCutouts.push({
          id: `miter45-main-${cornerJointSeq}`,
          kind: 'EUROJOINT',
          label: `Zacięcie narożne 45° CNC (skosem ${mainDiagLen} mm, gniazda gł. ${boltDepthMm} mm)`,
          moduleCode: anchorMod.code,
          centerXMm: isRightCorner
            ? round1(mainLen - mainRun.slabDepthMm / 2)
            : round1(mainRun.slabDepthMm / 2),
          centerZMm: round1(mainRun.slabDepthMm / 2),
          cutoutWidthMm: mainRun.slabDepthMm,
          cutoutDepthMm: mainRun.slabDepthMm,
          jointRole: isRightCorner ? 'MITER_45_RIGHT' : 'MITER_45_LEFT',
          connectorBoltDepthMm: boltDepthMm,
        });
        mainRun.jointNotes.push('Zacięcie narożne 45° CNC (oba blaty do narożnika)');

        sideRun.jointCutouts.push({
          id: `miter45-side-${cornerJointSeq}`,
          kind: 'EUROJOINT',
          label: `Zacięcie narożne 45° CNC (skosem ${sideDiagLen} mm, gniazda gł. ${boltDepthMm} mm)`,
          moduleCode: sideRun.modules[0].code,
          centerXMm: round1(sideRun.slabDepthMm / 2),
          centerZMm: round1(sideRun.slabDepthMm / 2),
          cutoutWidthMm: sideRun.slabDepthMm,
          cutoutDepthMm: sideRun.slabDepthMm,
          jointRole: isRightCorner ? 'MITER_45_LEFT' : 'MITER_45_RIGHT',
          connectorBoltDepthMm: boltDepthMm,
        });
        sideRun.jointNotes.push('Zacięcie narożne 45° CNC (oba blaty do narożnika)');

        addHardware(acc, anchorMod, {
          name: 'Usługa zacięcia narożnego blatu 45° CNC + gniazda śrub ViyarPro',
          category: 'COUNTERTOP_JOINT',
          unit: 'szt.',
          quantity: 1,
          notes: `${anchorMod.code} / ${sideRun.modules[0].code}`,
        });
        addConnectorBoltHardware(
          acc,
          anchorMod,
          mat.isCompactHpl,
          1,
          `Narożnik 45° CNC (${anchorMod.code} + ${sideRun.modules[0].code})`
        );
      } else {
        // STRAIGHT_PROFILE: straight butt cut with aluminium T/L strip (0 mm male allowance)
        if (jointDirection === 'MAIN_THROUGH') {
          mainRun.slabStartMm = mainOuterStartX;
          mainRun.slabEndMm = mainOuterEndX;
          sideRun.slabStartMm = round1(cornerOuterZ + mainRun.slabDepthMm);
          sideRun.slabEndMm = sideOuterEndZ;
        } else {
          sideRun.slabStartMm = cornerOuterZ;
          sideRun.slabEndMm = sideOuterEndZ;
          if (isRightCorner) {
            mainRun.slabStartMm = mainOuterStartX;
            mainRun.slabEndMm = round1(mainOuterEndX - sideRun.slabDepthMm);
          } else {
            mainRun.slabStartMm = round1(mainOuterStartX + sideRun.slabDepthMm);
            mainRun.slabEndMm = mainOuterEndX;
          }
        }
        mainRun.jointNotes.push('Łączenie narożne proste na listwę aluminiową');
        sideRun.jointNotes.push('Łączenie narożne proste na listwę aluminiową');

        addHardware(acc, anchorMod, {
          name: `Listwa aluminiowa łącząca narożna do blatów ${mat.thicknessMm} mm (L=${Math.ceil(Math.max(mainRun.slabDepthMm, sideRun.slabDepthMm))} mm)`,
          category: 'COUNTERTOP_JOINT',
          unit: 'szt.',
          quantity: 1,
          notes: `${anchorMod.code} / ${sideRun.modules[0].code}`,
        });
      }
    }
  }

  // 3. Auto-split any straight run exceeding `mat.slabLengthMm` (`4100 mm`) into `INLINE_SPLICE` slabs
  const finalRawSlabs: RawRunGroup[] = [];
  let spliceSeq = 0;

  for (const r of runs) {
    const totalLen = round1(Math.max(100, r.slabEndMm - r.slabStartMm));
    if (totalLen <= mat.slabLengthMm) {
      finalRawSlabs.push(r);
      continue;
    }

    const pieceCount = Math.ceil(totalLen / mat.slabLengthMm);
    const pieceLen = round1(totalLen / pieceCount);

    for (let p = 0; p < pieceCount; p += 1) {
      const pStart = round1(r.slabStartMm + p * pieceLen);
      const pEnd =
        p === pieceCount - 1 ? r.slabEndMm : round1(r.slabStartMm + (p + 1) * pieceLen);
      const pLength = round1(pEnd - pStart);
      const pCutouts: CountertopCncCutout[] = [];

      // Keep any corner cutouts falling inside this split segment
      for (const jc of r.jointCutouts) {
        const absX = r.slabStartMm + jc.centerXMm;
        if (absX >= pStart - 1 && absX <= pEnd + 1) {
          pCutouts.push({
            ...jc,
            centerXMm: round1(absX - pStart),
          });
        }
      }

      if (p < pieceCount - 1) {
        spliceSeq += 1;
        pCutouts.push({
          id: `splice-r-${spliceSeq}`,
          kind: 'EUROJOINT',
          label: `Łączenie proste blatu CNC (> ${mat.slabLengthMm} mm, gniazda gł. ${boltDepthMm} mm)`,
          moduleCode: r.modules[0].code,
          centerXMm: round1(pLength - 40),
          centerZMm: round1(r.slabDepthMm / 2),
          cutoutWidthMm: 80,
          cutoutDepthMm: r.slabDepthMm,
          jointRole: 'INLINE_SPLICE',
          connectorBoltDepthMm: boltDepthMm,
        });
        addConnectorBoltHardware(
          acc,
          r.modules[0],
          mat.isCompactHpl,
          1,
          `Łączenie proste blatu > ${mat.slabLengthMm} mm`
        );
      }

      if (p > 0) {
        pCutouts.push({
          id: `splice-l-${spliceSeq}`,
          kind: 'EUROJOINT',
          label: `Łączenie proste blatu CNC (strona dostawiana, gniazda gł. ${boltDepthMm} mm)`,
          moduleCode: r.modules[0].code,
          centerXMm: 40,
          centerZMm: round1(r.slabDepthMm / 2),
          cutoutWidthMm: 80,
          cutoutDepthMm: r.slabDepthMm,
          jointRole: 'INLINE_SPLICE',
          connectorBoltDepthMm: boltDepthMm,
        });
      }

      const subMods = r.modules.filter((m) => {
        const iv = getCabinetRunInterval(m);
        const mid = (iv.runStart + iv.runEnd) / 2;
        return mid >= pStart - 5 && mid <= pEnd + 5;
      });

      finalRawSlabs.push({
        ...r,
        id: `${r.id}-s${p + 1}`,
        modules: subMods.length > 0 ? subMods : [r.modules[0]],
        slabStartMm: pStart,
        slabEndMm: pEnd,
        jointCutouts: pCutouts,
        jointNotes: [
          ...r.jointNotes,
          `Automatyczny podział handlowy arkusza ${mat.slabLengthMm} mm (cz. ${p + 1}/${pieceCount})`,
        ],
      });
    }
  }

  // 4. Populate cooktop & sink CNC cutouts + safety checks, emit `COUNTERTOP` CutlistParts
  const segments: CountertopSegmentComputation[] = [];
  let cutoutSeq = 0;

  finalRawSlabs.forEach((slab, idx) => {
    const slabLen = round1(Math.max(100, slab.slabEndMm - slab.slabStartMm));
    const slabDepth = slab.slabDepthMm;
    const anchorMod = slab.modules[0];
    const allCutouts: CountertopCncCutout[] = [...slab.jointCutouts];
    const applianceCutouts: Array<{
      cutout: CountertopCncCutout;
      module: CabinetModule;
    }> = [];

    for (const mod of slab.modules) {
      const iv = getCabinetRunInterval(mod);
      const modCenterAxis = (iv.runStart + iv.runEnd) / 2;
      const localCenterX = round1(modCenterAxis - slab.slabStartMm);
      const localCenterZ = slab.isIslandSlab
        ? round1(Math.min(slabDepth - 270, Math.max(270, mod.depthMm / 2 + cfg.frontOverhangMm / 2)))
        : round1(slabDepth / 2);

      // Cooktop CNC cutout
      const hasCooktop =
        (mod.cooktop && mod.cooktop.kind !== 'NONE') ||
        mod.kind === 'BASE_INDUCTION_DRAWERS';

      if (hasCooktop) {
        const cooktopKind: Exclude<CooktopKind, 'NONE'> =
          mod.cooktop && mod.cooktop.kind !== 'NONE'
            ? mod.cooktop.kind
            : mod.widthMm >= 800
              ? 'INDUCTION_80'
              : 'INDUCTION_60';
        const mountMode = mod.cooktop?.mountMode ?? 'SURFACE_OVERLAY';
        const spec = COOKTOP_CUTOUT_SPECS[cooktopKind];

        cutoutSeq += 1;
        const cutout: CountertopCncCutout = {
          id: `cut-cook-${cutoutSeq}`,
          kind: 'COOKTOP',
          label: `${spec.label} (${mountMode === 'FLUSH_RECESSED' ? 'na równo z blatem' : 'nakładana'})`,
          moduleCode: mod.code,
          centerXMm: localCenterX,
          centerZMm: localCenterZ,
          cutoutWidthMm: spec.widthMm,
          cutoutDepthMm: spec.depthMm,
          flushStepMm: mountMode === 'FLUSH_RECESSED' ? 4.5 : undefined,
        };
        allCutouts.push(cutout);
        applianceCutouts.push({ cutout, module: mod });

        // Guard: FLUSH_RECESSED requires 12 mm waterproof Compact HPL!
        if (mountMode === 'FLUSH_RECESSED' && !mat.isCompactHpl) {
          addWarning(acc, mod, {
            severity: 'ERROR',
            code: 'FLUSH_COOKTOP_NEEDS_COMPACT_HPL',
            title: `Montaż zlicowany płyty wymaga blatu Kompakt HPL 12 mm (${mod.code})`,
            message: `Wybrano montaż zlicowany (FLUSH) płyty "${spec.label}" w zwykłym blacie laminowanym 38 mm (${mat.name}). Podfrezowanie obwodowe odsłoni płytę wiórową narażoną na pęcznienie od wody i pary.`,
            recommendation:
              'Zmień materiał blatu na Kompakt HPL 12 mm (np. Fenix Black lub Marmur 12 mm) albo przełącz montaż płyty na Nakładany (SURFACE_OVERLAY).',
          });
        }
      }

      // Sink CNC cutout
      if (mod.kind === 'BASE_SINK' || mod.sinkCutout) {
        const cutW =
          mod.sinkCutout?.widthMm ??
          Math.min(680, Math.max(360, mod.widthMm - 120));
        const cutD = mod.sinkCutout?.depthMm ?? 430;
        const sinkMount = mod.sinkCutout?.mountMode ?? 'TOP_MOUNT';

        cutoutSeq += 1;
        const cutout: CountertopCncCutout = {
          id: `cut-sink-${cutoutSeq}`,
          kind: 'SINK',
          label: `Zlewozmywak ${cutW}×${cutD} mm (${sinkMount === 'UNDERMOUNT' ? 'podwieszany' : 'wpuszczany'})`,
          moduleCode: mod.code,
          centerXMm: localCenterX,
          centerZMm: localCenterZ,
          cutoutWidthMm: cutW,
          cutoutDepthMm: cutD,
          flushStepMm: sinkMount === 'UNDERMOUNT' ? 3 : undefined,
        };
        allCutouts.push(cutout);
        applianceCutouts.push({ cutout, module: mod });
      }
    }

    // Guard: COUNTERTOP_CUTOUT_TOO_CLOSE (< 50 mm from slab edges, corner joints, or neighboring cutout)
    for (const { cutout, module: mod } of applianceCutouts) {
      const leftMargin = round1(cutout.centerXMm - cutout.cutoutWidthMm / 2);
      const rightMargin = round1(
        slabLen - (cutout.centerXMm + cutout.cutoutWidthMm / 2)
      );
      const frontMargin = round1(cutout.centerZMm - cutout.cutoutDepthMm / 2);
      const backMargin = round1(
        slabDepth - (cutout.centerZMm + cutout.cutoutDepthMm / 2)
      );
      const minEdgeMargin = Math.min(
        leftMargin,
        rightMargin,
        frontMargin,
        backMargin
      );

      if (minEdgeMargin < MIN_CUTOUT_EDGE_MARGIN_MM) {
        addWarning(acc, mod, {
          severity: 'ERROR',
          code: 'COUNTERTOP_CUTOUT_TOO_CLOSE',
          title: `Wycięcie CNC w blacie zbyt blisko krawędzi (${mod.code})`,
          message: `Wycięcie "${cutout.label}" (${cutout.cutoutWidthMm}×${cutout.cutoutDepthMm} mm) pozostawia tylko ${minEdgeMargin} mm mostka do krawędzi blatu (wymagane min. ${MIN_CUTOUT_EDGE_MARGIN_MM} mm — ryzyko pęknięcia blatu).`,
          recommendation:
            'Zastosuj szerszą szafkę, dodaj szafkę Cargo/dystans obok płyty lub wybierz mniejszy rozmiar płyty / zlewu.',
        });
      }
    }

    // Check bridge distance between two cutouts on the same slab
    for (let i = 0; i < applianceCutouts.length; i += 1) {
      for (let j = i + 1; j < applianceCutouts.length; j += 1) {
        const a = applianceCutouts[i];
        const b = applianceCutouts[j];
        const aLeft = a.cutout.centerXMm - a.cutout.cutoutWidthMm / 2;
        const aRight = a.cutout.centerXMm + a.cutout.cutoutWidthMm / 2;
        const bLeft = b.cutout.centerXMm - b.cutout.cutoutWidthMm / 2;
        const bRight = b.cutout.centerXMm + b.cutout.cutoutWidthMm / 2;
        const bridgeGap = round1(Math.max(bLeft - aRight, aLeft - bRight));
        if (bridgeGap < MIN_CUTOUT_EDGE_MARGIN_MM) {
          addWarning(acc, a.module, {
            severity: 'ERROR',
            code: 'COUNTERTOP_CUTOUT_TOO_CLOSE',
            title: `Zbyt wąski mostek w blacie między ${a.module.code} i ${b.module.code}`,
            message: `Odległość między wycięciami "${a.cutout.label}" a "${b.cutout.label}" wynosi tylko ${bridgeGap} mm (minimum technologiczne ${MIN_CUTOUT_EDGE_MARGIN_MM} mm).`,
            recommendation:
              'Rozsuń szafkę ze zlewem i szafkę z płytą grzewczą dodatkowym modułem dystansowym lub Cargo.',
          });
        }
      }
    }

    const originXMm =
      slab.rotationDeg === 0 ? slab.slabStartMm : slab.xMin;
    const originZMm =
      slab.rotationDeg === 0 ? slab.zMin : slab.slabStartMm;

    const suffix = `BLAT-${idx + 1}`;
    const roleDesc = slab.isIslandSlab
      ? 'Blat wyspowy / półwyspowy'
      : slab.rotationDeg === 0
        ? 'Blat roboczy główny'
        : 'Blat roboczy boczny (ramię L)';

    const noteParts = [
      `${mat.brand} (${mat.thicknessMm} mm)`,
      `Moduły: ${slab.modules.map((m) => m.code).join(', ')}`,
      ...slab.jointNotes,
      ...applianceCutouts.map(
        ({ cutout }) =>
          `Wycięcie ${cutout.kind === 'COOKTOP' ? 'płyty' : 'zlewu'} ${cutout.cutoutWidthMm}×${cutout.cutoutDepthMm} mm (X=${cutout.centerXMm}, Z=${cutout.centerZMm})`
      ),
    ].filter(Boolean);

    const seg: CountertopSegmentComputation = {
      id: slab.id,
      symbolSuffix: suffix,
      partName: `${roleDesc} #${idx + 1}`,
      rotationDeg: slab.rotationDeg,
      originXMm: round1(originXMm),
      originZMm: round1(originZMm),
      lengthMm: slabLen,
      depthMm: slabDepth,
      thicknessMm: mat.thicknessMm,
      materialId: mat.id,
      viyarArticleCode: mat.viyarArticleCode,
      isIslandSlab: slab.isIslandSlab,
      moduleIds: slab.modules.map((m) => m.id),
      moduleCodes: slab.modules.map((m) => m.code),
      cutouts: allCutouts,
      bevel: slab.bevel,
      notes: noteParts.join('; '),
    };
    segments.push(seg);

    // Emit `COUNTERTOP` CutlistPart (note: Compact HPL 12 mm has black/white solid core = 0 mm edge band;
    // 38 mm postforming HPL has factory rounded front edge + 1 mm / 2 mm side ABS edge caps!)
    const sideEdgeMm = mat.isCompactHpl ? 0 : 1;
    addPart(acc, {
      module: anchorMod,
      symbolSuffix: suffix,
      partName: `${roleDesc} #${idx + 1} (${mat.thicknessMm} mm)`,
      category: 'COUNTERTOP',
      decorId: mat.id,
      materialNameOverride: mat.name,
      viyarArticleCodeOverride: mat.viyarArticleCode,
      viyarEdgeCodeOverride: mat.isCompactHpl
        ? 'RDZEŃ-KOMPAKT-12 (Krawędź fazowana CNC bez okleiny)'
        : `BLAT-ABS-42x1.0 (${mat.viyarArticleCode})`,
      sheetSizeLabelOverride: `${mat.slabLengthMm}×${Math.max(mat.slabDepthMm, slabDepth)}`,
      thicknessMm: mat.thicknessMm as unknown as BoardThicknessMm,
      lengthFinishedMm: slabLen,
      widthFinishedMm: slabDepth,
      grainMode: mat.hasWoodGrain ? 'LENGTH' : 'NONE',
      edgeD1Mm: 0,
      edgeD2Mm: 0,
      edgeS1Mm: sideEdgeMm,
      edgeS2Mm: sideEdgeMm,
      bevel: slab.bevel,
      countertopCutouts: allCutouts.length > 0 ? allCutouts : undefined,
      notes: seg.notes,
    });
  });

  return {
    segments,
    parts: acc.parts,
    hardware: acc.hardware,
    warnings: acc.warnings,
  };
}
