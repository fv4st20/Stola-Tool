import {
  CabinetModule,
  CorpusJoineryRules,
  DrawerLayoutSpec,
  GapRules,
} from '../types/domain';
import {
  generateKitchenCarcassAndTrims,
  getInternalBackDeductionMm,
} from './carcassCalc';
import {
  getDrawerRunnerPreset,
  resolveFittedRunnerLengthMm,
} from './drawerRunnerCatalog';
import { calculateDoorHingeDrilling } from './hardwareHingesCalc';
import {
  addHardware,
  addPart,
  addWarning,
  ModuleCalcAccumulator,
  round1,
} from './partBuilder';

export const GOLA_L_DEDUCTION_MM = 26;
export const GOLA_C_GAP_MM = 26;
export const GOLA_VERTICAL_DEDUCTION_MM = 26;
export const DEFAULT_DROP_FRONT_WALL_MM = 18;

export const DEFAULT_DRAWER_SPEC: DrawerLayoutSpec = {
  count: 3,
  construction: 'SYSTEM_16MM',
  nominalRunnerLengthMm: 500,
  systemBottomDeductionMm: 75,
  systemBackDeductionMm: 87,
  continuousGrain: true,
  runnerBrand: 'BLUM_MERIVOBOX',
  autoFitRunnerLength: true,
};

/**
 * Distributes `netSumMm` across `count` drawers (either equal or proportional to `customHeightsRatioOrMm`),
 * ensuring exact total sum with zero cumulative rounding drift.
 */
export function computeDrawerFrontHeights(
  netSumMm: number,
  count: number,
  customHeightsRatioOrMm?: number[]
): number[] {
  const safeCount = Math.max(1, Math.round(count));
  const clampedSum = Math.max(safeCount * 40, netSumMm);

  let weights: number[];
  if (
    customHeightsRatioOrMm &&
    customHeightsRatioOrMm.length === safeCount &&
    customHeightsRatioOrMm.every((v) => Number.isFinite(v) && v > 0)
  ) {
    weights = customHeightsRatioOrMm;
  } else {
    weights = Array.from({ length: safeCount }, () => 1);
  }

  const weightTotal = weights.reduce((acc, w) => acc + w, 0);
  const heights: number[] = [];
  let running = 0;

  for (let i = 0; i < safeCount; i += 1) {
    if (i === safeCount - 1) {
      heights.push(round1(Math.max(40, clampedSum - running)));
    } else {
      const h = round1(Math.max(40, (clampedSum * weights[i]) / weightTotal));
      heights.push(h);
      running += h;
    }
  }

  return heights;
}

/**
 * Generates internal box parts + brand-exact Viyar.pl runners/couplings for a single drawer.
 * Automatically clamps runner NL to `maxClearDepthMm - 10` when `autoFitRunnerLength !== false`,
 * and emits `DRAWER_RUNNER_TOO_DEEP` if manually forced deeper than `maxClearDepthMm - 5`.
 */
export function generateSingleDrawerBox(params: {
  acc: ModuleCalcAccumulator;
  module: CabinetModule;
  joinery: CorpusJoineryRules;
  drawerSpec: DrawerLayoutSpec;
  clearOpeningWidthMm: number;
  maxClearDepthMm: number;
  slotHeightMm: number;
  drawerIndex1Based: number;
  symbolPrefix?: string;
  labelPrefix?: string;
  forceLowTopProfile?: boolean;
}): void {
  const {
    acc,
    module,
    joinery,
    drawerSpec,
    clearOpeningWidthMm,
    maxClearDepthMm,
    slotHeightMm,
    drawerIndex1Based,
    symbolPrefix = 'SZ',
    labelPrefix = 'szuflady',
    forceLowTopProfile = false,
  } = params;

  const hasExplicitBrand = Boolean(drawerSpec.runnerBrand);
  const preset = getDrawerRunnerPreset(drawerSpec.runnerBrand);
  const autoFit = drawerSpec.autoFitRunnerLength !== false;

  const runnerMm = resolveFittedRunnerLengthMm(
    drawerSpec.nominalRunnerLengthMm,
    maxClearDepthMm,
    autoFit
  );

  // Depth safety guard (`DRAWER_RUNNER_TOO_DEEP`)
  if (runnerMm > maxClearDepthMm - 5) {
    addWarning(acc, module, {
      severity: 'ERROR',
      code: 'DRAWER_RUNNER_TOO_DEEP',
      title: `Prowadnica szuflady L=${runnerMm} mm za głęboka do korpusu ${module.code}`,
      message: `Szuflada ${drawerIndex1Based} ma wybraną prowadnicę NL=${runnerMm} mm, ale użyteczna głębokość wewnętrzna wynosi tylko ${round1(maxClearDepthMm)} mm (wymagane min. ${runnerMm + 5} mm).`,
      recommendation: `Włącz automatyczny dobór długości prowadnicy NL lub wybierz krótszą prowadnicę (maks. ${Math.max(270, Math.floor((maxClearDepthMm - 10) / 50) * 50)} mm).`,
    });
  }

  // Effective box construction: if a wooden-only brand (Movento/Quadro) is explicitly chosen, use WOODEN_BOX;
  // if a steel-side brand (Merivobox/Antaro/AvanTech/Muller) is explicitly chosen while construction wasn't forced to WOODEN_BOX, use SYSTEM_16MM.
  const effectiveConstruction =
    hasExplicitBrand &&
    (preset.brand === 'BLUM_MOVENTO_WOOD' || preset.brand === 'HETTICH_QUADRO_V6')
      ? 'WOODEN_BOX'
      : drawerSpec.construction;

  if (effectiveConstruction === 'SYSTEM_16MM') {
    const bottomDeduction =
      hasExplicitBrand &&
      preset.brand === 'HETTICH_AVANTECH_YOU' &&
      drawerSpec.systemBottomDeductionMm === 75
        ? preset.systemBottomDeductionMm
        : drawerSpec.systemBottomDeductionMm;

    const backDeduction =
      hasExplicitBrand &&
      preset.brand === 'HETTICH_AVANTECH_YOU' &&
      drawerSpec.systemBackDeductionMm === 87
        ? preset.systemBackDeductionMm
        : drawerSpec.systemBackDeductionMm;

    const bottomWidth = Math.max(
      80,
      round1(clearOpeningWidthMm - bottomDeduction)
    );
    const bottomLength = Math.max(
      150,
      round1(runnerMm + preset.bottomLengthOffsetMm)
    );

    const backWidth = Math.max(
      80,
      round1(clearOpeningWidthMm - backDeduction)
    );
    const backHeight = forceLowTopProfile
      ? 84
      : slotHeightMm < 160
        ? 84
        : slotHeightMm < 230
          ? 135
          : 199;

    const brandLabel = hasExplicitBrand ? preset.name : 'system 16 mm';

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${drawerIndex1Based}-DNO`,
      partName: `Dno ${labelPrefix} ${drawerIndex1Based} (system 16 mm)`,
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: 16,
      lengthFinishedMm: bottomWidth,
      widthFinishedMm: bottomLength,
      edgeD1Mm: 0,
      edgeD2Mm: 0,
      edgeS1Mm: 0,
      edgeS2Mm: 0,
      notes: `${brandLabel} L=${runnerMm} mm (odjęcie dna -${bottomDeduction} mm)`,
    });

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${drawerIndex1Based}-TYL`,
      partName: `Tył ${labelPrefix} ${drawerIndex1Based} (system 16 mm)`,
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: 16,
      lengthFinishedMm: backWidth,
      widthFinishedMm: backHeight,
      edgeD1Mm: joinery.corpusEdgeMm,
      notes: `Tył z płyty 16 mm (odjęcie -${backDeduction} mm, wys. H=${backHeight} mm)`,
    });

    addHardware(acc, module, {
      name: hasExplicitBrand
        ? `${preset.name} L=${runnerMm} mm [${preset.viyarSkuPrefix}-${runnerMm}]`
        : `Komplet szuflady systemowej cichy domyk L=${runnerMm} mm`,
      category: 'DRAWER_RUNNER',
      unit: 'kpl.',
      quantity: 1,
      notes: module.code,
    });
  } else {
    // Full wooden drawer box (`WOODEN_BOX` — supports Blum Movento / Hettich Quadro LW - 42 mm formula!)
    const isUndermountMoventoOrQuadro =
      preset.brand === 'BLUM_MOVENTO_WOOD' ||
      preset.brand === 'HETTICH_QUADRO_V6';
    const boxT = isUndermountMoventoOrQuadro ? 16 : joinery.drawerBoxThicknessMm;
    const edge = joinery.corpusEdgeMm;

    const outerClearance = isUndermountMoventoOrQuadro
      ? preset.woodenOuterClearanceMm // 10 mm => innerSpanWidth = clearOpeningWidthMm - 10 - 32 = clearOpeningWidthMm - 42 mm!
      : 26;
    const outerBoxWidth = Math.max(100, clearOpeningWidthMm - outerClearance);
    const innerSpanWidth = Math.max(60, outerBoxWidth - 2 * boxT);
    const sideDepth = Math.max(180, runnerMm - 10);
    const maxAllowedSideH = forceLowTopProfile ? 95 : 220;
    const sideHeight = Math.max(
      70,
      Math.min(maxAllowedSideH, Math.round(slotHeightMm - 45))
    );
    const frontBackHeight = Math.max(55, sideHeight - 12);

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${drawerIndex1Based}-BOK`,
      partName: `Bok skrzynki ${labelPrefix} ${drawerIndex1Based}`,
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: boxT,
      lengthFinishedMm: sideDepth,
      widthFinishedMm: sideHeight,
      quantity: 2,
      edgeD1Mm: edge,
      notes: `Skrzynka z płyty ${boxT} mm pod prowadnicę L=${runnerMm} mm`,
    });

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${drawerIndex1Based}-PRZ`,
      partName: `Przód wewnętrzny skrzynki ${labelPrefix} ${drawerIndex1Based}`,
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: boxT,
      lengthFinishedMm: innerSpanWidth,
      widthFinishedMm: frontBackHeight,
      edgeD1Mm: edge,
      notes: isUndermountMoventoOrQuadro
        ? `Szerokość wewnętrzna LW - 42 mm (${innerSpanWidth} mm)`
        : undefined,
    });

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${drawerIndex1Based}-TYL`,
      partName: `Tył skrzynki ${labelPrefix} ${drawerIndex1Based}`,
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: boxT,
      lengthFinishedMm: innerSpanWidth,
      widthFinishedMm: frontBackHeight,
      edgeD1Mm: edge,
      notes: isUndermountMoventoOrQuadro
        ? `Szerokość wewnętrzna LW - 42 mm + podcięcie pod zaczepy prowadnic krytych`
        : undefined,
    });

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${drawerIndex1Based}-HDF`,
      partName: `Dno HDF skrzynki ${labelPrefix} ${drawerIndex1Based}`,
      category: 'HDF',
      decorId: 'HDF_RAW',
      thicknessMm: joinery.hdfThicknessMm,
      lengthFinishedMm: round1(outerBoxWidth - 2),
      widthFinishedMm: round1(sideDepth - 2),
      grainMode: 'NONE',
      notes: 'Dno szuflady skrzynkowej z HDF',
    });

    addHardware(acc, module, {
      name: isUndermountMoventoOrQuadro
        ? `${preset.name} L=${runnerMm} mm [${preset.viyarSkuPrefix}-${runnerMm}]`
        : `Prowadnica szuflady pełny wysuw cichy domyk L=${runnerMm} mm`,
      category: 'DRAWER_RUNNER',
      unit: 'kpl.',
      quantity: 1,
      notes: module.code,
    });

    if (isUndermountMoventoOrQuadro && preset.couplingHardwareName) {
      addHardware(acc, module, {
        name: preset.couplingHardwareName,
        category: 'DRAWER_RUNNER',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
    }
  }
}

function addHandleOrTipOnHardware(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  frontCount: number
): void {
  if (frontCount <= 0) return;
  if (module.handleSystem === 'STANDARD_HANDLE') {
    addHardware(acc, module, {
      name: 'Uchwyt meblowy nawierzchniowy / krawędziowy',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: frontCount,
      notes: module.code,
    });
  } else if (module.handleSystem === 'TIP_ON') {
    addHardware(acc, module, {
      name: 'Odbojnik Tip-On / Push-to-Open z adapterem',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: frontCount,
      notes: module.code,
    });
  }
}

function addRectangularHingedDoors(params: {
  acc: ModuleCalcAccumulator;
  module: CabinetModule;
  joinery: CorpusJoineryRules;
  gaps: GapRules;
  availWidthMm: number;
  doorHeightMm: number;
  doorCount: number;
  symbolPrefix?: string;
  partLabelPrefix?: string;
  hingeTypeLabel?: string;
}): void {
  const {
    acc,
    module,
    joinery,
    gaps,
    availWidthMm,
    doorHeightMm,
    doorCount,
    symbolPrefix = 'F',
    partLabelPrefix = 'Front drzwi',
    hingeTypeLabel = 'Zawias puszkowy Ø35 cichy domyk 110°',
  } = params;

  const count = Math.max(1, Math.round(doorCount));
  const singleDoorWidth = round1(
    Math.max(80, (availWidthMm - (count - 1) * gaps.gapVerticalMm) / count)
  );
  const frontEdge = joinery.frontEdgeMm;

  for (let i = 0; i < count; i += 1) {
    const mountingSide: 'LEFT' | 'RIGHT' =
      count === 1
        ? module.hingeSide === 'RIGHT'
          ? 'RIGHT'
          : 'LEFT'
        : i % 2 === 0
          ? 'LEFT'
          : 'RIGHT';

    const sideLabel = mountingSide === 'LEFT' ? 'lewy' : 'prawy';

    const { drilling, slopeWarning } = calculateDoorHingeDrilling({
      doorHeightMm,
      doorWidthMm: singleDoorWidth,
      mountingSide,
      frontLabel: `${partLabelPrefix} (${module.code})`,
    });

    if (slopeWarning) {
      addWarning(acc, module, slopeWarning);
    }

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${i + 1}`,
      partName:
        count === 1
          ? `${partLabelPrefix} (${sideLabel})`
          : `${partLabelPrefix} ${i + 1} (${sideLabel})`,
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: joinery.frontThicknessMm,
      lengthFinishedMm: doorHeightMm,
      widthFinishedMm: singleDoorWidth,
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      hingeDrilling: drilling,
      notes: `Zawiasy Ø35 (${drilling.cupCount} szt. na krawędzi ${mountingSide === 'LEFT' ? 'lewej' : 'prawej'})`,
    });

    addHardware(acc, module, {
      name: hingeTypeLabel,
      category: 'HINGE',
      unit: 'szt.',
      quantity: drilling.cupCount,
      notes: module.code,
    });
  }

  addHandleOrTipOnHardware(acc, module, count);
}

/**
 * Generates an external drawer stack (fronts + boxes) within a specified zone height.
 */
export function generateExternalDrawerStack(params: {
  acc: ModuleCalcAccumulator;
  module: CabinetModule;
  joinery: CorpusJoineryRules;
  gaps: GapRules;
  drawerSpec: DrawerLayoutSpec;
  zoneWidthMm: number;
  clearInnerWidthMm: number;
  maxClearDepthMm: number;
  zoneHeightMm: number;
  topDeductionMm: number;
  bottomDeductionMm: number;
  interDrawerGapMm: number;
  symbolPrefix?: string;
  forceLowTopDrawerBox?: boolean;
}): void {
  const {
    acc,
    module,
    joinery,
    gaps,
    drawerSpec,
    zoneWidthMm,
    clearInnerWidthMm,
    maxClearDepthMm,
    zoneHeightMm,
    topDeductionMm,
    bottomDeductionMm,
    interDrawerGapMm,
    symbolPrefix = 'FSZ',
    forceLowTopDrawerBox = false,
  } = params;

  const count = Math.max(1, Math.min(6, Math.round(drawerSpec.count)));
  const frontWidth = round1(
    Math.max(80, zoneWidthMm - gaps.marginLeftMm - gaps.marginRightMm)
  );
  const netSumHeight =
    zoneHeightMm - topDeductionMm - bottomDeductionMm - (count - 1) * interDrawerGapMm;

  const frontHeights = computeDrawerFrontHeights(
    netSumHeight,
    count,
    drawerSpec.customHeightsRatioOrMm
  );

  const frontEdge = joinery.frontEdgeMm;
  const totalSheetSpan = round1(zoneHeightMm - topDeductionMm - bottomDeductionMm);

  for (let i = 0; i < count; i += 1) {
    const fHeight = frontHeights[i];
    const grainContinuityNote = drawerSpec.continuousGrain
      ? `Ciągłość słoja z jednej formatki (poz. ${i + 1}/${count}, wys. kolumny ${totalSheetSpan} mm)`
      : `Front szuflady ${i + 1}/${count}`;

    addPart(acc, {
      module,
      symbolSuffix: `${symbolPrefix}${i + 1}`,
      partName: `Front szuflady ${i + 1}`,
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: joinery.frontThicknessMm,
      lengthFinishedMm: fHeight,
      widthFinishedMm: frontWidth,
      grainMode: drawerSpec.continuousGrain
        ? module.grainMode === 'NONE'
          ? 'LENGTH'
          : module.grainMode
        : undefined,
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes: grainContinuityNote,
    });

    generateSingleDrawerBox({
      acc,
      module,
      joinery,
      drawerSpec,
      clearOpeningWidthMm: clearInnerWidthMm,
      maxClearDepthMm,
      slotHeightMm: fHeight,
      drawerIndex1Based: i + 1,
      forceLowTopProfile: forceLowTopDrawerBox && i === 0,
    });
  }

  addHandleOrTipOnHardware(acc, module, count);
}

/**
 * Full calculator for all 26 Kitchen module kinds (13 V1 + 13 V3 specialized modules).
 */
export function calculateKitchenModule(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  gaps: GapRules,
  joinery: CorpusJoineryRules
): void {
  // 1. Carcass + HDF/Visible Back + Trims/Plinth (zero carcass/HDF for BASE_DISHWASHER)
  generateKitchenCarcassAndTrims(acc, module, joinery);

  const T = joinery.corpusThicknessMm;
  const W = module.widthMm;
  const H = module.heightMm;
  const D = module.depthMm;
  const innerW = Math.max(80, W - 2 * T);
  const clearDepth = Math.max(150, D - getInternalBackDeductionMm(joinery));
  const frontEdge = joinery.frontEdgeMm;

  const isGolaLC = module.handleSystem === 'GOLA_L_C';
  const isGolaVertical = module.handleSystem === 'GOLA_VERTICAL';
  const isDropWall = module.handleSystem === 'DROP_FRONT_WALL';

  const baseTopDed = isGolaLC ? GOLA_L_DEDUCTION_MM : gaps.marginTopMm;
  const availWidthStandard = Math.max(
    80,
    W -
      gaps.marginLeftMm -
      gaps.marginRightMm -
      (isGolaVertical ? GOLA_VERTICAL_DEDUCTION_MM : 0)
  );

  const isBaseGolaEligible =
    module.kind.startsWith('BASE_') && module.kind !== 'BASE_OPEN_WINE';

  if (isGolaLC && isBaseGolaEligible) {
    addHardware(acc, module, {
      name: 'Profil uchwytowy aluminiowy Gola L (podblatowy)',
      category: 'PROFILE_GOLA',
      unit: 'mb',
      quantity: W / 1000,
      notes: module.code,
    });
  }

  if (
    isGolaVertical &&
    (module.kind === 'TALL_FRIDGE' ||
      module.kind === 'TALL_OVEN_MICRO' ||
      module.kind === 'TALL_PANTRY')
  ) {
    addHardware(acc, module, {
      name: 'Profil uchwytowy aluminiowy Gola pionowy',
      category: 'PROFILE_GOLA',
      unit: 'mb',
      quantity: H / 1000,
      notes: module.code,
    });
  }

  switch (module.kind) {
    case 'BASE_DOORS':
    case 'BASE_SINK': {
      const doorHeight = round1(
        Math.max(100, H - baseTopDed - gaps.marginBottomMm)
      );
      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: availWidthStandard,
        doorHeightMm: doorHeight,
        doorCount: Math.max(1, Math.min(4, module.doorCount || 1)),
      });
      break;
    }

    case 'BASE_CARGO': {
      const frontH = round1(Math.max(100, H - baseTopDed - gaps.marginBottomMm));
      const frontW = round1(Math.max(80, W - gaps.marginLeftMm - gaps.marginRightMm));

      addPart(acc, {
        module,
        symbolSuffix: 'F-CRG',
        partName: 'Front wysuwny kosza Cargo dolnego',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: frontH,
        widthFinishedMm: frontW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: `Front mocowany bezpośrednio do stelaża Cargo ${W} mm (bez puszek Ø35)`,
      });

      addHardware(acc, module, {
        name: `Kosz Cargo dolne 2-poziomowe pełny wysuw cichy domyk do szafki ${W} mm (Viyar)`,
        category: 'CARGO_BASKET',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
      addHandleOrTipOnHardware(acc, module, 1);
      break;
    }

    case 'WALL_CARGO': {
      const dropAdd = isDropWall
        ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
        : 0;
      const frontH = round1(
        Math.max(
          100,
          H - gaps.marginTopMm - (isDropWall ? 0 : gaps.marginBottomMm) + dropAdd
        )
      );
      const frontW = round1(Math.max(80, W - gaps.marginLeftMm - gaps.marginRightMm));

      addPart(acc, {
        module,
        symbolSuffix: 'F-GCRG',
        partName: 'Front wysuwny Cargo górnego',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: frontH,
        widthFinishedMm: frontW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: `Cargo górne na przyprawy do szafki ${W} mm`,
      });

      addHardware(acc, module, {
        name: `Kosz Cargo górne wąskie 2-półkowe L=290 mm cichy domyk do szafki ${W} mm (Viyar)`,
        category: 'CARGO_BASKET',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
      if (!isDropWall) {
        addHandleOrTipOnHardware(acc, module, 1);
      }
      break;
    }

    case 'BASE_WASTE_SORTER': {
      const frontH = round1(Math.max(100, H - baseTopDed - gaps.marginBottomMm));
      const frontW = round1(Math.max(80, W - gaps.marginLeftMm - gaps.marginRightMm));

      addPart(acc, {
        module,
        symbolSuffix: 'F-SRT',
        partName: 'Front wysuwny sortownika odpadów',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: frontH,
        widthFinishedMm: frontW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: 'Front mocowany do ramy wysuwnego systemu selekcji odpadów',
      });

      addHardware(acc, module, {
        name: `System sortownika na śmieci wysuwny z prowadnicami cichy domyk do szafki ${W} mm`,
        category: 'CARGO_BASKET',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
      addHandleOrTipOnHardware(acc, module, 1);
      break;
    }

    case 'BASE_OPEN_WINE': {
      // Open decorative bookcase / wine rack — zero doors, zero hinges!
      break;
    }

    case 'BASE_ISLAND': {
      const hasIslandDrawers = Boolean(
        module.drawers && module.drawers.count >= 1
      );
      if (hasIslandDrawers && module.drawers) {
        const count = Math.max(1, Math.min(5, Math.round(module.drawers.count)));
        const interGap = isGolaLC ? GOLA_C_GAP_MM : gaps.gapHorizontalMm;
        if (isGolaLC && count > 1) {
          addHardware(acc, module, {
            name: 'Profil uchwytowy aluminiowy Gola C (międzyszufladowy)',
            category: 'PROFILE_GOLA',
            unit: 'mb',
            quantity: ((count - 1) * W) / 1000,
            notes: module.code,
          });
        }
        generateExternalDrawerStack({
          acc,
          module,
          joinery,
          gaps,
          drawerSpec: { ...module.drawers, count },
          zoneWidthMm: W,
          clearInnerWidthMm: innerW,
          maxClearDepthMm: Math.max(150, D - joinery.frontThicknessMm),
          zoneHeightMm: H,
          topDeductionMm: baseTopDed,
          bottomDeductionMm: gaps.marginBottomMm,
          interDrawerGapMm: interGap,
          forceLowTopDrawerBox: Boolean(
            module.cooktop && module.cooktop.kind !== 'NONE'
          ),
        });
      } else {
        const doorHeight = round1(
          Math.max(100, H - baseTopDed - gaps.marginBottomMm)
        );
        addRectangularHingedDoors({
          acc,
          module,
          joinery,
          gaps,
          availWidthMm: availWidthStandard,
          doorHeightMm: doorHeight,
          doorCount: Math.max(1, Math.min(4, module.doorCount || 2)),
          symbolPrefix: 'FW',
          partLabelPrefix: 'Front szafki wyspowej',
        });
      }
      break;
    }

    case 'BASE_DRAWERS':
    case 'BASE_INDUCTION_DRAWERS': {
      const drawerSpec = module.drawers ?? DEFAULT_DRAWER_SPEC;
      const count = Math.max(1, Math.min(5, Math.round(drawerSpec.count)));
      const interGap = isGolaLC ? GOLA_C_GAP_MM : gaps.gapHorizontalMm;

      if (isGolaLC && count > 1) {
        addHardware(acc, module, {
          name: 'Profil uchwytowy aluminiowy Gola C (międzyszufladowy)',
          category: 'PROFILE_GOLA',
          unit: 'mb',
          quantity: ((count - 1) * W) / 1000,
          notes: module.code,
        });
      }

      generateExternalDrawerStack({
        acc,
        module,
        joinery,
        gaps,
        drawerSpec: { ...drawerSpec, count },
        zoneWidthMm: W,
        clearInnerWidthMm: innerW,
        maxClearDepthMm: clearDepth,
        zoneHeightMm: H,
        topDeductionMm: baseTopDed,
        bottomDeductionMm: gaps.marginBottomMm,
        interDrawerGapMm: interGap,
        forceLowTopDrawerBox: module.kind === 'BASE_INDUCTION_DRAWERS',
      });
      break;
    }

    case 'BASE_DISHWASHER': {
      const frontH = round1(
        Math.max(100, H - baseTopDed - gaps.marginBottomMm)
      );
      const frontW = round1(
        Math.max(80, W - gaps.marginLeftMm - gaps.marginRightMm)
      );

      addPart(acc, {
        module,
        symbolSuffix: 'F-ZM',
        partName: 'Front zmywarki w zabudowie',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: frontH,
        widthFinishedMm: frontW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: 'Pełny front zmywarki (bez nawiertów puszek Ø35, bez korpusu)',
      });

      addHardware(acc, module, {
        name: 'Zestaw montażowy frontu zmywarki + blacha paroszczelna pod blat',
        category: 'ACCESSORY',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
      addHandleOrTipOnHardware(acc, module, 1);
      break;
    }

    case 'BASE_OVEN': {
      const ovenH = module.ovenHeightMm ?? 595;
      const bottomFrontH = round1(
        Math.max(60, H - ovenH - gaps.marginBottomMm - gaps.gapHorizontalMm)
      );
      const frontW = round1(
        Math.max(80, W - gaps.marginLeftMm - gaps.marginRightMm)
      );

      if (H - ovenH >= 85) {
        addPart(acc, {
          module,
          symbolSuffix: 'FSZ-PK',
          partName: 'Front szuflady dolnej pod piekarnikiem',
          category: 'FRONT',
          decorId: module.frontDecorId,
          thicknessMm: joinery.frontThicknessMm,
          lengthFinishedMm: bottomFrontH,
          widthFinishedMm: frontW,
          edgeD1Mm: frontEdge,
          edgeD2Mm: frontEdge,
          edgeS1Mm: frontEdge,
          edgeS2Mm: frontEdge,
          notes: `Szuflada niska na blachy pod niszą piekarnika (${ovenH} mm)`,
        });

        const drawerSpec = module.drawers ?? {
          ...DEFAULT_DRAWER_SPEC,
          count: 1,
        };
        generateSingleDrawerBox({
          acc,
          module,
          joinery,
          drawerSpec,
          clearOpeningWidthMm: innerW,
          maxClearDepthMm: clearDepth,
          slotHeightMm: bottomFrontH,
          drawerIndex1Based: 1,
        });
        addHandleOrTipOnHardware(acc, module, 1);
      }
      break;
    }

    case 'BASE_CORNER_BLIND':
    case 'BASE_CORNER_MAGIC': {
      const isMagic = module.kind === 'BASE_CORNER_MAGIC';
      const blindW = Math.min(
        W - 250,
        Math.max(500, module.secondaryWidthMm ?? Math.round(W * 0.55))
      );
      const openZoneW = Math.max(200, W - blindW);
      const frontH = round1(
        Math.max(100, H - baseTopDed - gaps.marginBottomMm)
      );
      const cornerFillerW = Math.max(55, blindW - D + 50);

      addPart(acc, {
        module,
        symbolSuffix: 'BL-NAR',
        partName: 'Blenda narożna dystansowa (część ślepa)',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: frontH,
        widthFinishedMm: round1(cornerFillerW),
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: 'Blenda kątowa zapewniająca dystans na uchwyty szafki prostopadłej',
      });

      const doorW = round1(
        Math.max(120, openZoneW - gaps.marginLeftMm - gaps.gapVerticalMm)
      );
      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: doorW,
        doorHeightMm: frontH,
        doorCount: 1,
        symbolPrefix: isMagic ? 'F-MGC' : 'F-NAR',
        partLabelPrefix: isMagic
          ? 'Front systemu narożnego Magic Corner / LeMans'
          : 'Front szafki narożnej ślepej',
        hingeTypeLabel: 'Zawias puszkowy równoległy (ślepy narożnik) 95° Ø35',
      });

      if (isMagic) {
        addHardware(acc, module, {
          name: 'System narożny wysuwny Magic Corner / LeMans II cichy domyk (4 półki Viyar)',
          category: 'CARGO_BASKET',
          unit: 'kpl.',
          quantity: 1,
          notes: module.code,
        });
      }
      break;
    }

    case 'BASE_CORNER_L':
    case 'WALL_CORNER_L': {
      const isWallL = module.kind === 'WALL_CORNER_L';
      const W1 = W;
      const W2 = Math.max(
        D + 180,
        module.secondaryWidthMm ?? (isWallL ? 600 : 900)
      );
      const frontT = joinery.frontThicknessMm;
      const dropAdd =
        isWallL && isDropWall
          ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
          : 0;
      const frontH = round1(
        Math.max(
          100,
          isWallL
            ? H - gaps.marginTopMm - (isDropWall ? 0 : gaps.marginBottomMm) + dropAdd
            : H - baseTopDed - gaps.marginBottomMm
        )
      );

      const leaf1W = round1(
        Math.max(100, W1 - D - frontT - gaps.marginLeftMm - gaps.gapVerticalMm)
      );
      const leaf2W = round1(
        Math.max(100, W2 - D - frontT - gaps.marginRightMm - gaps.gapVerticalMm)
      );

      const drill1 = calculateDoorHingeDrilling({
        doorHeightMm: frontH,
        doorWidthMm: leaf1W,
        mountingSide: 'LEFT',
        frontLabel: `Front narożny łamany L1 (${module.code})`,
      });
      const drill2 = calculateDoorHingeDrilling({
        doorHeightMm: frontH,
        doorWidthMm: leaf2W,
        mountingSide: 'LEFT',
        frontLabel: `Front narożny łamany L2 (${module.code})`,
      });

      addPart(acc, {
        module,
        symbolSuffix: 'FL-1',
        partName: 'Front narożny łamany — skrzydło 1 (zawias 170°)',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: frontT,
        lengthFinishedMm: frontH,
        widthFinishedMm: leaf1W,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        hingeDrilling: drill1.drilling,
        notes: 'Skrzydło zawieszone do boku korpusu na zawiasach szerokokątnych 155°/170°',
      });

      addPart(acc, {
        module,
        symbolSuffix: 'FL-2',
        partName: 'Front narożny łamany — skrzydło 2 (łącznik 135°)',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: frontT,
        lengthFinishedMm: frontH,
        widthFinishedMm: leaf2W,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        hingeDrilling: drill2.drilling,
        notes: 'Skrzydło drugie spięte zawiasami 135° do drzwi łamanych',
      });

      addHardware(acc, module, {
        name: 'Zawias szerokokątny 170° Ø35 do szafki narożnej L',
        category: 'HINGE',
        unit: 'szt.',
        quantity: drill1.drilling.cupCount,
        notes: module.code,
      });
      addHardware(acc, module, {
        name: 'Zawias łączący 135° Ø35 do frontów łamanych narożnych',
        category: 'HINGE',
        unit: 'szt.',
        quantity: drill2.drilling.cupCount,
        notes: module.code,
      });
      if (!(isWallL && isDropWall)) {
        addHandleOrTipOnHardware(acc, module, 1);
      }
      break;
    }

    case 'WALL_CORNER_DIAG45': {
      const W1 = W;
      const W2 = module.secondaryWidthMm ?? W;
      const dropAdd = isDropWall
        ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
        : 0;
      const frontH = round1(
        Math.max(
          100,
          H - gaps.marginTopMm - (isDropWall ? 0 : gaps.marginBottomMm) + dropAdd
        )
      );
      // Exact 45° diagonal opening formula: Math.hypot(W1 - D, W2 - D) - 4
      const diagOpeningMm = Math.hypot(
        Math.max(100, W1 - D),
        Math.max(100, W2 - D)
      );
      const diagFrontW = round1(Math.max(140, diagOpeningMm - 4));

      const mountingSide: 'LEFT' | 'RIGHT' =
        module.hingeSide === 'RIGHT' ? 'RIGHT' : 'LEFT';
      const drill = calculateDoorHingeDrilling({
        doorHeightMm: frontH,
        doorWidthMm: diagFrontW,
        mountingSide,
        frontLabel: `Front diagonalny 45° (${module.code})`,
      });

      addPart(acc, {
        module,
        symbolSuffix: 'F-D45',
        partName: 'Front szafki górnej narożnej diagonalnej 45°',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: frontH,
        widthFinishedMm: diagFrontW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        hingeDrilling: drill.drilling,
        notes: `Front pod kątem 45° (zawiasy kątowe +45° Ø35: ${drill.drilling.cupCount} szt.)`,
      });

      addHardware(acc, module, {
        name: 'Zawias kątowy +45° Ø35 cichy domyk do szafki diagonalnej',
        category: 'HINGE',
        unit: 'szt.',
        quantity: drill.drilling.cupCount,
        notes: module.code,
      });
      if (!isDropWall) {
        addHandleOrTipOnHardware(acc, module, 1);
      }
      break;
    }

    case 'WALL_VITRINE_GLASS': {
      const count = Math.max(1, Math.min(2, module.doorCount || 1));
      const dropAdd = isDropWall
        ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
        : 0;
      const doorH = round1(
        Math.max(
          100,
          H - gaps.marginTopMm - (isDropWall ? 0 : gaps.marginBottomMm) + dropAdd
        )
      );
      const availW = W - gaps.marginLeftMm - gaps.marginRightMm;
      const singleDoorW = round1(
        Math.max(120, (availW - (count - 1) * gaps.gapVerticalMm) / count)
      );
      const frameColorLabel =
        module.vitrineFrameColor === 'CHAMPAGNE'
          ? 'Szampan anodowany'
          : module.vitrineFrameColor === 'ALUMINIUM'
            ? 'Srebrny anodowany'
            : 'Czarny anodowany';

      addPart(acc, {
        module,
        symbolSuffix: 'F-WIT',
        partName: `Tafla szkła frontu witryny BelViso Glass 4 mm (${frameColorLabel})`,
        category: 'GLASS_MIRROR',
        decorId: 'VIYAR_BELVISO_GLASS_GRAPHITE',
        thicknessMm: 4,
        lengthFinishedMm: round1(Math.max(80, doorH - 8)),
        widthFinishedMm: round1(Math.max(80, singleDoorW - 8)),
        quantity: count,
        grainMode: 'NONE',
        frontMillingProfile: 'BELVISO_ALU_GLASS_FRAME',
        notes: `Front witrynowy BelViso Glass ${doorH}×${singleDoorW} mm w ramce alu (${frameColorLabel})`,
      });

      const hingeQtyPerDoor = doorH > 1100 ? 3 : 2;
      addHardware(acc, module, {
        name: `Ramka aluminiowa frontu BelViso Glass (${frameColorLabel}) + komplet narożników`,
        category: 'ACCESSORY',
        unit: 'kpl.',
        quantity: count,
        notes: `${module.code} (${doorH}×${singleDoorW} mm)`,
      });
      addHardware(acc, module, {
        name: `Zawias dedykowany do wąskich ramek aluminiowych BelViso cichy domyk (${frameColorLabel})`,
        category: 'HINGE',
        unit: 'szt.',
        quantity: count * hingeQtyPerDoor,
        notes: module.code,
      });
      if (!isDropWall) {
        addHandleOrTipOnHardware(acc, module, count);
      }
      break;
    }

    case 'WALL_DOORS':
    case 'WALL_HOOD_INSERT':
    case 'WALL_DISH_DRYER': {
      const dropAdd = isDropWall
        ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
        : 0;
      const doorH = round1(
        Math.max(
          100,
          H - gaps.marginTopMm - (isDropWall ? 0 : gaps.marginBottomMm) + dropAdd
        )
      );

      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: W - gaps.marginLeftMm - gaps.marginRightMm,
        doorHeightMm: doorH,
        doorCount: Math.max(1, Math.min(4, module.doorCount || 1)),
        partLabelPrefix:
          module.kind === 'WALL_HOOD_INSERT'
            ? 'Front szafki okapowej'
            : module.kind === 'WALL_DISH_DRYER'
              ? 'Front szafki z ociekarką'
              : 'Front drzwi górnych',
      });

      if (module.kind === 'WALL_DISH_DRYER') {
        addHardware(acc, module, {
          name: `Ociekarka do naczyń 2-poziomowa stal nierdzewna INOX z tacką do szafki ${W} mm (Viyar)`,
          category: 'ACCESSORY',
          unit: 'kpl.',
          quantity: 1,
          notes: module.code,
        });
      } else if (module.kind === 'WALL_HOOD_INSERT') {
        addHardware(acc, module, {
          name: 'Przepust kołnierzowy Ø150 mm pod rurę okapu podszafkowego',
          category: 'ACCESSORY',
          unit: 'szt.',
          quantity: 1,
          notes: module.code,
        });
      }
      break;
    }

    case 'WALL_FLAP_SINGLE':
    case 'WALL_MEZZANINE': {
      const isMezz = module.kind === 'WALL_MEZZANINE';
      const dropAdd = isDropWall
        ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
        : 0;
      const flapH = round1(
        Math.max(
          100,
          H - gaps.marginTopMm - (isDropWall ? 0 : gaps.marginBottomMm) + dropAdd
        )
      );
      const flapW = round1(
        Math.max(100, W - gaps.marginLeftMm - gaps.marginRightMm)
      );

      addPart(acc, {
        module,
        symbolSuffix: isMezz ? 'F-ANT' : 'F-KL',
        partName: isMezz
          ? 'Front klapy antresoli podsufitowej'
          : 'Front klapy pojedynczej górnej (HK)',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: flapH,
        widthFinishedMm: flapW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: isMezz
          ? 'Klapa antresoli głębokiej otwierana do góry (Aventos HK-S / HK-Top Tip-On)'
          : isDropWall
            ? `Klapa uchylna do góry + opuszczany front dolny +${dropAdd} mm`
            : 'Klapa uchylna pod podnośnik Aventos HK-Top / HK-S',
      });

      addHardware(acc, module, {
        name: isMezz
          ? 'Podnośnik klapy antresoli Blum Aventos HK-S / siłowniki gazowe kpl.'
          : 'Podnośnik klapy pojedynczej (np. Blum Aventos HK-Top / HK-S)',
        category: 'FLAP_LIFT',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
      if (!isDropWall) {
        addHandleOrTipOnHardware(acc, module, 1);
      }
      break;
    }

    case 'WALL_FLAP_BIFOLD': {
      const dropAdd = isDropWall
        ? Math.max(0, module.dropFrontWallMm ?? DEFAULT_DROP_FRONT_WALL_MM)
        : 0;
      const flapW = round1(
        Math.max(100, W - gaps.marginLeftMm - gaps.marginRightMm)
      );
      const basePairH =
        H -
        gaps.marginTopMm -
        (isDropWall ? 0 : gaps.marginBottomMm) -
        gaps.gapHorizontalMm;
      const upperFlapH = round1(Math.max(100, basePairH / 2));
      const lowerFlapH = round1(
        Math.max(100, basePairH - upperFlapH + dropAdd)
      );

      const topDrilling = calculateDoorHingeDrilling({
        doorHeightMm: upperFlapH,
        doorWidthMm: flapW,
        mountingSide: 'TOP',
        frontLabel: `Klapa górna HF (${module.code})`,
      });

      addPart(acc, {
        module,
        symbolSuffix: 'F-HF1',
        partName: 'Front klapy łamanej górny (Aventos HF)',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: upperFlapH,
        widthFinishedMm: flapW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        hingeDrilling: topDrilling.drilling,
        notes: 'Górna tafla klapy łamanej dwudzielnej (Aventos HF)',
      });

      addPart(acc, {
        module,
        symbolSuffix: 'F-HF2',
        partName: 'Front klapy łamanej dolny (Aventos HF)',
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: lowerFlapH,
        widthFinishedMm: flapW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        notes: isDropWall
          ? `Dolna tafla Aventos HF przedłużona w dół o +${dropAdd} mm (bezuchwytowa)`
          : 'Dolna tafla klapy łamanej dwudzielnej (Aventos HF)',
      });

      addHardware(acc, module, {
        name: 'Podnośnik klapy dwudzielnej łamanej Blum Aventos HF',
        category: 'FLAP_LIFT',
        unit: 'kpl.',
        quantity: 1,
        notes: module.code,
      });
      addHardware(acc, module, {
        name: 'Zawias górny + środkowy bezpieczny Aventos HF Ø35',
        category: 'HINGE',
        unit: 'szt.',
        quantity: topDrilling.drilling.cupCount * 2,
        notes: module.code,
      });
      if (!isDropWall) {
        addHandleOrTipOnHardware(acc, module, 1);
      }
      break;
    }

    case 'TALL_FRIDGE': {
      const bottomFrontH = round1(
        Math.min(
          H - 300,
          Math.max(400, module.fridgeBottomFrontHeightMm ?? 716)
        )
      );
      const topFrontH = round1(
        Math.max(
          200,
          H -
            gaps.marginTopMm -
            gaps.marginBottomMm -
            gaps.gapHorizontalMm -
            bottomFrontH
        )
      );

      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: availWidthStandard,
        doorHeightMm: bottomFrontH,
        doorCount: 1,
        symbolPrefix: 'F-ZAM',
        partLabelPrefix: 'Front dolny zamrażarki',
      });

      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: availWidthStandard,
        doorHeightMm: topFrontH,
        doorCount: 1,
        symbolPrefix: 'F-CHL',
        partLabelPrefix: 'Front górny chłodziarki',
      });
      break;
    }

    case 'TALL_OVEN_MICRO': {
      const ovenH = module.ovenHeightMm ?? 595;
      const microH = module.microwaveHeightMm ?? 380;
      const bottomZoneH = Math.min(
        760,
        Math.max(350, Math.round((H - ovenH - microH) * 0.52))
      );
      const upperZoneH = Math.max(180, H - bottomZoneH - ovenH - microH);

      const drawerSpec = module.drawers ?? {
        ...DEFAULT_DRAWER_SPEC,
        count: 2,
      };

      generateExternalDrawerStack({
        acc,
        module,
        joinery,
        gaps,
        drawerSpec,
        zoneWidthMm: availWidthStandard + gaps.marginLeftMm + gaps.marginRightMm,
        clearInnerWidthMm: innerW,
        maxClearDepthMm: clearDepth,
        zoneHeightMm: bottomZoneH,
        topDeductionMm: gaps.gapHorizontalMm,
        bottomDeductionMm: gaps.marginBottomMm,
        interDrawerGapMm: gaps.gapHorizontalMm,
        symbolPrefix: 'FSZ-D',
      });

      const upperDoorH = round1(
        Math.max(150, upperZoneH - gaps.marginTopMm - gaps.gapHorizontalMm)
      );
      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: availWidthStandard,
        doorHeightMm: upperDoorH,
        doorCount: Math.max(1, Math.min(2, module.doorCount || 1)),
        symbolPrefix: 'F-GOR',
        partLabelPrefix: 'Front szafki górnej słupka AGD',
      });
      break;
    }

    case 'TALL_PANTRY': {
      const tallDoorH = round1(
        Math.max(300, H - gaps.marginTopMm - gaps.marginBottomMm)
      );
      addRectangularHingedDoors({
        acc,
        module,
        joinery,
        gaps,
        availWidthMm: availWidthStandard,
        doorHeightMm: tallDoorH,
        doorCount: Math.max(1, Math.min(2, module.doorCount || 1)),
        symbolPrefix: 'F-SP',
        partLabelPrefix: 'Front słupka spiżarnianego',
      });

      if (W <= 450) {
        addHardware(acc, module, {
          name: `System Cargo wysokie Maxi 5-poziomowe cichy domyk do słupka ${W} mm (Viyar)`,
          category: 'CARGO_BASKET',
          unit: 'kpl.',
          quantity: 1,
          notes: `${module.code} (opcjonalnie zamiast półek)`,
        });
      }
      break;
    }

    default:
      break;
  }
}
