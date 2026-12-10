import {
  AtticSlopeSpec,
  BevelCutSpec,
  CabinetModule,
  CorpusJoineryRules,
  GapRules,
  WardrobeSectionSpec,
} from '../types/domain';
import {
  addRectangularHdfBack,
  buildBackHdfGrooveSpec,
  generateTrimsAndPlinthParts,
  getInternalBackDeductionMm,
  SHELF_FRONT_SETBACK_MM,
} from './carcassCalc';
import {
  DEFAULT_DRAWER_SPEC,
  generateExternalDrawerStack,
  generateSingleDrawerBox,
} from './frontAndKitchenCalc';
import { calculateDoorHingeDrilling } from './hardwareHingesCalc';
import {
  addHardware,
  addPart,
  addWarning,
  ModuleCalcAccumulator,
  round1,
} from './partBuilder';
import {
  calculateSlidingSystemGeometry,
  checkSlidingDrawerDeadZone,
  computeSlidingTrackZoneDepthMm,
  DEFAULT_SLIDING_SYSTEM,
  generateSlidingDoorsPartsAndHardware,
  MIN_SLIDING_WARDROBE_DEPTH_MM,
} from './slidingDoorCalc';

export const DEFAULT_ATTIC_SLOPE: AtticSlopeSpec = {
  sideSlopeMode: 'LEFT',
  leftKneeHeightMm: 1000,
  leftSlopeRunMm: 1480,
  rightKneeHeightMm: 1000,
  rightSlopeRunMm: 1480,
  corpusUnderSlopeMode: 'SLOPED_TOP',
  kneeZoneLowDrawersCount: 0,
  kneeZoneHeightMm: 880,
  hasBackSlope: false,
  backKneeHeightMm: 1000,
  topDepthMm: 260,
};

/**
 * Evaluates floor-to-ceiling roof height `roofY(x)` (in mm from floor) at horizontal position `xMm`.
 * Supports LEFT, RIGHT, and BOTH side slopes (and extrapolates sloped ceiling plane continuously).
 */
export function evaluateAtticRoofHeightAtX(
  xMm: number,
  totalWidthMm: number,
  totalHeightMm: number,
  slope: AtticSlopeSpec
): number {
  let y = totalHeightMm;

  const hasLeft =
    (slope.sideSlopeMode === 'LEFT' || slope.sideSlopeMode === 'BOTH') &&
    slope.leftSlopeRunMm > 0 &&
    slope.leftKneeHeightMm < totalHeightMm;

  if (hasLeft) {
    const riseL = totalHeightMm - slope.leftKneeHeightMm;
    const yLeft = slope.leftKneeHeightMm + (riseL / slope.leftSlopeRunMm) * xMm;
    y = Math.min(y, yLeft);
  }

  const hasRight =
    (slope.sideSlopeMode === 'RIGHT' || slope.sideSlopeMode === 'BOTH') &&
    slope.rightSlopeRunMm > 0 &&
    slope.rightKneeHeightMm < totalHeightMm;

  if (hasRight) {
    const riseR = totalHeightMm - slope.rightKneeHeightMm;
    const distFromRight = totalWidthMm - xMm;
    const yRight =
      slope.rightKneeHeightMm + (riseR / slope.rightSlopeRunMm) * distFromRight;
    y = Math.min(y, yRight);
  }

  return Math.max(0, y);
}

/**
 * Evaluates available outer carcass depth `depthAtY(yFromFloorMm)` when back roof slope is enabled.
 */
export function evaluateAtticDepthAtY(
  yFromFloorMm: number,
  totalHeightMm: number,
  maxDepthMm: number,
  slope?: AtticSlopeSpec
): number {
  if (
    !slope ||
    !slope.hasBackSlope ||
    slope.topDepthMm >= maxDepthMm ||
    slope.backKneeHeightMm >= totalHeightMm
  ) {
    return maxDepthMm;
  }

  if (yFromFloorMm <= slope.backKneeHeightMm) {
    return maxDepthMm;
  }

  const clampedY = Math.min(totalHeightMm, yFromFloorMm);
  const ratio =
    (clampedY - slope.backKneeHeightMm) /
    (totalHeightMm - slope.backKneeHeightMm);
  return round1(
    Math.max(80, maxDepthMm - (maxDepthMm - slope.topDepthMm) * ratio)
  );
}

/**
 * Builds BACK_SLOPE_TRAPEZOID bevel metadata for a vertical side or divider reaching `yTopFromFloorMm`.
 */
function buildBackSlopeBevelIfApplicable(params: {
  yBottomFromFloorMm: number;
  yTopFromFloorMm: number;
  totalHeightMm: number;
  maxDepthMm: number;
  slope?: AtticSlopeSpec;
}): BevelCutSpec | undefined {
  const {
    yBottomFromFloorMm,
    yTopFromFloorMm,
    totalHeightMm,
    maxDepthMm,
    slope,
  } = params;

  if (
    !slope ||
    !slope.hasBackSlope ||
    slope.topDepthMm >= maxDepthMm ||
    slope.backKneeHeightMm >= totalHeightMm ||
    yTopFromFloorMm <= slope.backKneeHeightMm + 1
  ) {
    return undefined;
  }

  const frontHeight = round1(Math.max(20, yTopFromFloorMm - yBottomFromFloorMm));
  const rearVerticalHeight = round1(
    Math.max(0, slope.backKneeHeightMm - yBottomFromFloorMm)
  );
  const depthBottom = round1(
    evaluateAtticDepthAtY(yBottomFromFloorMm, totalHeightMm, maxDepthMm, slope)
  );
  const depthTop = round1(
    evaluateAtticDepthAtY(yTopFromFloorMm, totalHeightMm, maxDepthMm, slope)
  );

  const deltaH = Math.max(1, frontHeight - rearVerticalHeight);
  const deltaD = Math.max(1, depthBottom - depthTop);
  const bevelAngleDeg = round1((Math.atan2(deltaH, deltaD) * 180) / Math.PI);
  const slopedEdgeLengthMm = round1(Math.hypot(deltaD, deltaH));

  return {
    shape: 'BACK_SLOPE_TRAPEZOID',
    heightLeftMm: frontHeight,
    heightRightMm: rearVerticalHeight,
    depthBottomMm: depthBottom,
    depthTopMm: depthTop,
    bevelAngleDeg,
    slopedEdgeLengthMm,
    notes: `Trapez pod skos tylny: przód H=${frontHeight} mm, tył H=${rearVerticalHeight} mm, gł. dół=${depthBottom} mm -> góra=${depthTop} mm (kąt połaci ${bevelAngleDeg}°)`,
  };
}

export interface DoorSlopeCollisionReport {
  collides: boolean;
  firstCollisionAngleDeg: number;
  maxPenetrationMm: number;
}

/**
 * Exact 3D swing kinematic check (`spec_contract.md` Section 3):
 * As a hinged door opens by angle `theta ∈ (0°, maxOpenAngleDeg]`, any point at radial
 * distance `u ∈ [0, doorWidth]` from `xHinge` moves to `x_tip = xHinge + dir * u * cos(theta)`.
 * If `doorTopAt(u) > roofY(x_tip)`, the swinging door strikes the sloped attic ceiling!
 */
export function checkHingedDoorSlopeCollision(params: {
  xLeftMm: number;
  xRightMm: number;
  doorBottomFromFloorMm: number;
  heightLeftMm: number;
  heightRightMm: number;
  mountingSide: 'LEFT' | 'RIGHT';
  totalWidthMm: number;
  totalHeightMm: number;
  slope: AtticSlopeSpec;
  maxOpenAngleDeg?: number;
}): DoorSlopeCollisionReport {
  const {
    xLeftMm,
    xRightMm,
    doorBottomFromFloorMm,
    heightLeftMm,
    heightRightMm,
    mountingSide,
    totalWidthMm,
    totalHeightMm,
    slope,
    maxOpenAngleDeg = 105,
  } = params;

  if (slope.sideSlopeMode === 'NONE') {
    return { collides: false, firstCollisionAngleDeg: 0, maxPenetrationMm: 0 };
  }

  const doorWidth = Math.max(10, xRightMm - xLeftMm);
  const xHinge = mountingSide === 'LEFT' ? xLeftMm : xRightMm;
  const dir = mountingSide === 'LEFT' ? 1 : -1;

  const sampleFractions = [0.25, 0.5, 0.75, 1.0];
  let collides = false;
  let firstCollisionAngleDeg = 0;
  let maxPenetrationMm = 0;

  for (let angleDeg = 10; angleDeg <= maxOpenAngleDeg; angleDeg += 5) {
    const cosTheta = Math.cos((angleDeg * Math.PI) / 180);

    for (const frac of sampleFractions) {
      const u = doorWidth * frac;
      const doorHeightAtU =
        mountingSide === 'LEFT'
          ? heightLeftMm + (heightRightMm - heightLeftMm) * frac
          : heightRightMm + (heightLeftMm - heightRightMm) * frac;

      const doorTopY = doorBottomFromFloorMm + doorHeightAtU;
      const xTip = xHinge + dir * u * cosTheta;
      const ceilingY = evaluateAtticRoofHeightAtX(
        xTip,
        totalWidthMm,
        totalHeightMm,
        slope
      );

      // 2mm safety tolerance above closed clearance
      const penetration = doorTopY - (ceilingY + 2);
      if (penetration > 0) {
        if (!collides) {
          collides = true;
          firstCollisionAngleDeg = angleDeg;
        }
        if (penetration > maxPenetrationMm) {
          maxPenetrationMm = round1(penetration);
        }
      }
    }
  }

  return {
    collides,
    firstCollisionAngleDeg,
    maxPenetrationMm,
  };
}

/**
 * Resolves wardrobe section widths so they sum cleanly to `netClearWidthMm`.
 */
function resolveWardrobeSections(
  module: CabinetModule,
  netClearWidthMm: number
): { spec: WardrobeSectionSpec; widthMm: number }[] {
  const fallbackCount = Math.max(1, Math.round(module.widthMm / 850));
  const rawSections: WardrobeSectionSpec[] =
    module.wardrobeSections && module.wardrobeSections.length > 0
      ? module.wardrobeSections
      : Array.from({ length: fallbackCount }, (_, idx) => ({
          id: `${module.id}-sec-${idx + 1}`,
          shelfCount: module.shelfCount,
          hasHangingRod: idx === 0,
          internalDrawersCount: 0,
          hingeSpacerWidthMm: 30,
        }));

  const count = rawSections.length;
  let explicitSum = 0;
  let autoCount = 0;

  for (const s of rawSections) {
    if (s.widthMm && s.widthMm > 80) {
      explicitSum += s.widthMm;
    } else {
      autoCount += 1;
    }
  }

  const results: { spec: WardrobeSectionSpec; widthMm: number }[] = [];

  if (autoCount === 0 || explicitSum >= netClearWidthMm - autoCount * 100) {
    // Normalize proportionally
    const rawWeights = rawSections.map((s) =>
      s.widthMm && s.widthMm > 80 ? s.widthMm : netClearWidthMm / count
    );
    const weightSum = rawWeights.reduce((a, b) => a + b, 0) || 1;
    let used = 0;
    for (let i = 0; i < count; i += 1) {
      const w =
        i === count - 1
          ? round1(Math.max(80, netClearWidthMm - used))
          : round1(Math.max(80, (netClearWidthMm * rawWeights[i]) / weightSum));
      used += w;
      results.push({ spec: rawSections[i], widthMm: w });
    }
  } else {
    const remPerAuto = (netClearWidthMm - explicitSum) / autoCount;
    let used = 0;
    for (let i = 0; i < count; i += 1) {
      const rawW =
        rawSections[i].widthMm && rawSections[i].widthMm! > 80
          ? rawSections[i].widthMm!
          : remPerAuto;
      const w =
        i === count - 1
          ? round1(Math.max(80, netClearWidthMm - used))
          : round1(Math.max(80, rawW));
      used += w;
      results.push({ spec: rawSections[i], widthMm: w });
    }
  }

  return results;
}

/**
 * Generates section interior equipment: shelves (auto-shortened under back slope!),
 * hanging rods, and internal drawers WITH hinge-clearance spacer strips (`Listwa dystansowa pod zawiasy`).
 */
function populateSectionInterior(params: {
  acc: ModuleCalcAccumulator;
  module: CabinetModule;
  joinery: CorpusJoineryRules;
  sectionSpec: WardrobeSectionSpec;
  sectionIndex1Based: number;
  sectionClearWidthMm: number;
  sectionBottomFromFloorMm: number;
  sectionClearHeightMm: number;
  frontSetbackMm: number;
  isHingedDoorZone: boolean;
  hingesOnBothSidesOfSection: boolean;
  atticSlope?: AtticSlopeSpec;
}): void {
  const {
    acc,
    module,
    joinery,
    sectionSpec,
    sectionIndex1Based,
    sectionClearWidthMm,
    sectionBottomFromFloorMm,
    sectionClearHeightMm,
    frontSetbackMm,
    isHingedDoorZone,
    hingesOnBothSidesOfSection,
    atticSlope,
  } = params;

  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const backDed = getInternalBackDeductionMm(joinery);

  // 1. Internal Drawers + Hinge-Clearance Spacer Strips (`Listwa dystansowa pod zawiasy`)
  const intDrawersCount = Math.max(
    0,
    Math.min(6, Math.round(sectionSpec.internalDrawersCount || 0))
  );
  let internalDrawerZoneHeight = 0;

  if (intDrawersCount > 0) {
    const singleSlotH = 185;
    internalDrawerZoneHeight = Math.min(
      Math.round(sectionClearHeightMm * 0.65),
      intDrawersCount * singleSlotH + T
    );

    const spacerWidth = Math.max(0, sectionSpec.hingeSpacerWidthMm ?? 30);
    const spacerSidesCount = isHingedDoorZone
      ? hingesOnBothSidesOfSection
        ? 2
        : 1
      : spacerWidth > 0
        ? 1
        : 0;

    if (isHingedDoorZone && spacerWidth < 25) {
      addWarning(acc, module, {
        severity: 'WARNING',
        code: 'DRAWER_HINGE_CONFLICT',
        title: `Kolizja szuflad wewnętrznych z zawiasami Ø35 (sekcja ${sectionIndex1Based})`,
        message: `W sekcji ${sectionIndex1Based} zaplanowano ${intDrawersCount} szuflad wewnętrznych, ale szerokość listwy dystansowej wynosi tylko ${spacerWidth} mm (< 25 mm). Wysuwane szuflady uderzą w puszki/ramiona zawiasów.`,
        recommendation:
          'Ustaw szerokość listwy dystansowej pod zawiasy na min. 30 mm (25–50 mm) lub zastosuj zawiasy zero-uskokowe 155°.',
      });
    }

    const bottomDrawerDepth = Math.max(
      260,
      evaluateAtticDepthAtY(
        sectionBottomFromFloorMm + internalDrawerZoneHeight,
        module.heightMm,
        module.depthMm,
        atticSlope
      ) -
        frontSetbackMm -
        backDed -
        10
    );

    if (spacerSidesCount > 0 && spacerWidth > 0) {
      addPart(acc, {
        module,
        symbolSuffix: `S${sectionIndex1Based}-LDZ`,
        partName: `Listwa dystansowa pod zawiasy (sekcja ${sectionIndex1Based})`,
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: round1(internalDrawerZoneHeight - T),
        widthFinishedMm: round1(Math.max(spacerWidth, bottomDrawerDepth)),
        quantity: spacerSidesCount,
        edgeD1Mm: edge,
        edgeS1Mm: edge,
        notes: `Odsunięcie prowadnic o ${spacerWidth} mm od boku dla ominięcia zawiasów Ø35`,
      });
    }

    // Cover shelf directly above the internal drawer unit (`Półka nakrywająca kontenerek`)
    addPart(acc, {
      module,
      symbolSuffix: `S${sectionIndex1Based}-PKON`,
      partName: `Półka nad szufladami wewnętrznymi (sekcja ${sectionIndex1Based})`,
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: round1(sectionClearWidthMm - 1),
      widthFinishedMm: round1(bottomDrawerDepth + 10),
      edgeD1Mm: edge,
      notes: 'Wieniec nakrywający kontenerek wewnętrzny',
    });

    const netDrawerClearWidth = Math.max(
      140,
      sectionClearWidthMm - spacerSidesCount * spacerWidth
    );
    const internalFrontWidth = round1(Math.max(120, netDrawerClearWidth - 8));
    const internalFrontHeight = round1(
      Math.max(
        90,
        (internalDrawerZoneHeight - T - (intDrawersCount + 1) * 18) /
          intDrawersCount
      )
    );

    const drawerSpec = module.drawers ?? DEFAULT_DRAWER_SPEC;

    for (let d = 1; d <= intDrawersCount; d += 1) {
      addPart(acc, {
        module,
        symbolSuffix: `S${sectionIndex1Based}-FSZW${d}`,
        partName: `Czoło szuflady wewnętrznej ${d} (sekcja ${sectionIndex1Based})`,
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: internalFrontHeight,
        widthFinishedMm: internalFrontWidth,
        edgeD1Mm: edge,
        edgeD2Mm: edge,
        edgeS1Mm: edge,
        edgeS2Mm: edge,
        notes: 'Front wewnętrzny kontenerka z podcięciem / pochwytem',
      });

      generateSingleDrawerBox({
        acc,
        module,
        joinery,
        drawerSpec,
        clearOpeningWidthMm: netDrawerClearWidth,
        maxClearDepthMm: bottomDrawerDepth,
        slotHeightMm: internalFrontHeight + 18,
        drawerIndex1Based: d,
        symbolPrefix: `S${sectionIndex1Based}-SZW`,
        labelPrefix: `szuflady wewn. S${sectionIndex1Based}`,
      });
    }
  }

  // 2. Adjustable Shelves (individually height-checked for Back Slope shortening!)
  const shelfCount = Math.max(0, Math.round(sectionSpec.shelfCount || 0));
  if (shelfCount > 0) {
    const availAboveDrawers = Math.max(
      200,
      sectionClearHeightMm - internalDrawerZoneHeight
    );
    const shelfWidth = round1(Math.max(80, sectionClearWidthMm - 2));

    const hasActiveBackSlope = Boolean(
      atticSlope &&
        atticSlope.hasBackSlope &&
        atticSlope.topDepthMm < module.depthMm &&
        atticSlope.backKneeHeightMm < module.heightMm
    );

    if (!hasActiveBackSlope) {
      const uniformShelfDepth = round1(
        Math.max(100, module.depthMm - frontSetbackMm - backDed)
      );
      addPart(acc, {
        module,
        symbolSuffix: `S${sectionIndex1Based}-POL`,
        partName: `Półka sekcji ${sectionIndex1Based}`,
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: shelfWidth,
        widthFinishedMm: uniformShelfDepth,
        quantity: shelfCount,
        edgeD1Mm: edge,
        notes:
          frontSetbackMm > SHELF_FRONT_SETBACK_MM
            ? `Cofnięcie -${frontSetbackMm} mm pod tor jezdny drzwi przesuwnych`
            : `Cofnięcie od frontu -${frontSetbackMm} mm`,
      });
    } else {
      for (let k = 1; k <= shelfCount; k += 1) {
        const yShelfFromFloor =
          sectionBottomFromFloorMm +
          internalDrawerZoneHeight +
          (availAboveDrawers * k) / (shelfCount + 1);
        const outerDepthAtShelf = evaluateAtticDepthAtY(
          yShelfFromFloor,
          module.heightMm,
          module.depthMm,
          atticSlope
        );
        const shortened = outerDepthAtShelf < module.depthMm - 0.5;
        const shelfDepth = round1(
          Math.max(80, outerDepthAtShelf - frontSetbackMm - backDed)
        );

        addPart(acc, {
          module,
          symbolSuffix: `S${sectionIndex1Based}-POL${k}`,
          partName: shortened
            ? `Półka ${k} sekcji ${sectionIndex1Based} (skrócona pod skos tylny)`
            : `Półka ${k} sekcji ${sectionIndex1Based}`,
          category: 'CORPUS',
          decorId: module.corpusDecorId,
          thicknessMm: T,
          lengthFinishedMm: shelfWidth,
          widthFinishedMm: shelfDepth,
          edgeD1Mm: edge,
          notes: shortened
            ? `Na wys. H=${Math.round(yShelfFromFloor)} mm skrócona automatycznie pod połać tylną (gł. korpusu ${outerDepthAtShelf} mm)`
            : `Na wys. H=${Math.round(yShelfFromFloor)} mm (pełna głębokość przed skosem)`,
        });
      }
    }

    addHardware(acc, module, {
      name: 'Podpórka półki Ø5 mm z bolcem zabezpieczającym',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: shelfCount * 4,
      notes: module.code,
    });
  }

  // 3. Hanging Rod (`Drążek ubraniowy`)
  if (sectionSpec.hasHangingRod) {
    addHardware(acc, module, {
      name: `Drążek ubraniowy owalny chrom + 2 rozetki (L=${Math.round(sectionClearWidthMm - 6)} mm)`,
      category: 'ACCESSORY',
      unit: 'kpl.',
      quantity: 1,
      notes: `${module.code} sekcja ${sectionIndex1Based}`,
    });
  }
}

/**
 * Generates standard rectangular Hinged or Sliding Wardrobe (`WARDROBE_HINGED` | `WARDROBE_SLIDING`).
 */
function calculateStandardWardrobe(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  gaps: GapRules,
  joinery: CorpusJoineryRules
): void {
  const isSliding = module.kind === 'WARDROBE_SLIDING';
  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const W = module.widthMm;
  const plinthH = Math.max(0, module.trims.plinthHeightMm || 0);
  const topFillerH = Math.max(0, module.trims.topFillerHeightMm || 0);
  const bodyH = Math.max(400, module.heightMm - plinthH - topFillerH);
  const D = module.depthMm;
  const innerW = Math.max(120, W - 2 * T);
  const backDed = getInternalBackDeductionMm(joinery);

  const isBottomThrough = joinery.assemblyMode === 'BOTTOM_THROUGH';
  const sideH = isBottomThrough ? bodyH - T : bodyH;
  const hdfGroove = buildBackHdfGrooveSpec(joinery);

  // V3 Sliding wardrobe depth safety check (`SLIDING_DEPTH_TOO_SHALLOW`)
  const slidingTrackZoneMm = isSliding
    ? computeSlidingTrackZoneDepthMm(module.slidingSystem)
    : 0;
  if (isSliding && D < MIN_SLIDING_WARDROBE_DEPTH_MM) {
    addWarning(acc, module, {
      severity: 'ERROR',
      code: 'SLIDING_DEPTH_TOO_SHALLOW',
      title: `Za płytka szafa przesuwna ${module.code} (${D} mm < 450 mm)`,
      message: `Szafa przesuwna ma głębokość całkowitą ${D} mm. Po odjęciu strefy toru (${slidingTrackZoneMm} mm) głębokość użytkowa wnętrza wynosi zaledwie ${Math.max(0, D - slidingTrackZoneMm)} mm.`,
      recommendation:
        'Zwiększ głębokość szafy do min. 600–650 mm (lub zastosuj nakładany system Hettich TopLine L zajmujący 18 mm).',
    });
  }

  // 1. Outer Sides, Bottom, Top
  addPart(acc, {
    module,
    symbolSuffix: 'BOK-L',
    partName: 'Bok szafy lewy',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: isBottomThrough ? 0 : edge,
    groove: hdfGroove,
  });

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-P',
    partName: 'Bok szafy prawy',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: isBottomThrough ? 0 : edge,
    groove: hdfGroove,
  });

  addPart(acc, {
    module,
    symbolSuffix: 'WD',
    partName: 'Wieniec dolny szafy',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: isBottomThrough ? W : innerW,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: isBottomThrough ? edge : 0,
    edgeS2Mm: isBottomThrough ? edge : 0,
    groove: hdfGroove,
  });

  addPart(acc, {
    module,
    symbolSuffix: 'WG',
    partName: 'Wieniec górny szafy',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: innerW,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    groove: hdfGroove,
  });

  // 2. Optional Top Loft (`Pawlacz górny` on WARDROBE_HINGED)
  const hasTopLoft =
    !isSliding &&
    Boolean(module.topLoftHeightMm && module.topLoftHeightMm >= 200) &&
    module.topLoftHeightMm! < bodyH - 500;

  const loftH = hasTopLoft ? module.topLoftHeightMm! : 0;
  const mainBodyH = bodyH - loftH;

  if (hasTopLoft) {
    addPart(acc, {
      module,
      symbolSuffix: 'WS-PAW',
      partName: 'Wieniec działowy pawlacza górnego',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: Math.max(100, D - backDed),
      edgeD1Mm: edge,
      notes: `Oddziela szafę główną (${mainBodyH} mm) od pawlacza górnego (${loftH} mm)`,
    });
  }

  // 3. Internal Sections & Vertical Dividers
  const rawCount =
    module.wardrobeSections && module.wardrobeSections.length > 0
      ? module.wardrobeSections.length
      : Math.max(1, Math.round(W / 850));
  const dividerCount = Math.max(0, rawCount - 1);
  const netSectionsW = Math.max(
    rawCount * 100,
    innerW - dividerCount * T
  );
  const resolvedSections = resolveWardrobeSections(module, netSectionsW);

  const frontSetback = isSliding
    ? slidingTrackZoneMm
    : SHELF_FRONT_SETBACK_MM;
  const dividerHeight = Math.max(200, mainBodyH - 2 * T + (hasTopLoft ? T : 0));
  const dividerDepth = Math.max(
    120,
    D - (isSliding ? slidingTrackZoneMm : 10) - backDed
  );

  if (dividerCount > 0) {
    addPart(acc, {
      module,
      symbolSuffix: 'PRZEG',
      partName: 'Przegroda pionowa wewnętrzna',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: dividerHeight,
      widthFinishedMm: dividerDepth,
      quantity: dividerCount,
      edgeD1Mm: edge,
      notes: isSliding
        ? `Cofnięcie -${slidingTrackZoneMm} mm od czoła pod tor jezdny drzwi przesuwnych`
        : 'Przegroda pionowa między sekcjami szafy',
    });

    if (hasTopLoft) {
      addPart(acc, {
        module,
        symbolSuffix: 'PRZEG-PAW',
        partName: 'Przegroda pionowa pawlacza górnego',
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: Math.max(100, loftH - T),
        widthFinishedMm: dividerDepth,
        quantity: dividerCount,
        edgeD1Mm: edge,
      });
    }
  }

  const doorCount = Math.max(1, Math.min(6, module.doorCount || 2));
  const slidingGeomForDeadZone = isSliding
    ? calculateSlidingSystemGeometry(
        innerW,
        Math.max(300, bodyH - 2 * T),
        module.slidingSystem ?? DEFAULT_SLIDING_SYSTEM,
        module.frontDecorId
      )
    : null;

  let sectionCursorMm = 0;
  resolvedSections.forEach((sec, idx) => {
    const secStartMm = sectionCursorMm;
    const secEndMm = secStartMm + sec.widthMm;
    sectionCursorMm = secEndMm + T;

    // Mathematical 2-track dead-zone check for internal drawers in WARDROBE_SLIDING
    if (
      isSliding &&
      slidingGeomForDeadZone &&
      sec.spec.internalDrawersCount > 0
    ) {
      const deadZone = checkSlidingDrawerDeadZone({
        openingWidthMm: slidingGeomForDeadZone.openingWidthMm,
        doorCount: slidingGeomForDeadZone.doorCount,
        leafOuterWidthMm: slidingGeomForDeadZone.leafOuterWidthMm,
        sectionStartMm: secStartMm,
        sectionEndMm: secEndMm,
        spacerWidthMm: Math.max(0, sec.spec.hingeSpacerWidthMm ?? 0),
        sectionIndex: idx,
        totalSections: resolvedSections.length,
      });

      if (deadZone.isBlocked) {
        addWarning(acc, module, {
          severity: 'ERROR',
          code: 'SLIDING_DRAWER_DEAD_ZONE',
          title: `Strefa martwa drzwi przesuwnych blokuje szuflady w sekcji ${idx + 1} (${module.code})`,
          message: `Szuflady wewnętrzne w sekcji ${idx + 1} (${deadZone.drawerSpanStartMm}..${deadZone.drawerSpanEndMm} mm) nie mogą się wysunąć przy ${slidingGeomForDeadZone.doorCount} skrzydłach o szer. ${slidingGeomForDeadZone.leafOuterWidthMm} mm (brakuje ${deadZone.requiredClearanceDeltaMm} mm prześwitu; maks. czyste okno otwarcia: ${deadZone.maxClearWindowWidthMm} mm).`,
          recommendation:
            resolvedSections.length >= 3 && slidingGeomForDeadZone.doorCount === 2
              ? 'Przenieś szuflady ze strefy środkowej do sekcji skrajnej albo zmień liczbę skrzydeł przesuwnych na 3.'
              : 'Dodaj/poszerz listwę dystansową boczną (min. 25–30 mm), zmniejsz szerokość sekcji lub dopasuj podział sekcji do liczby skrzydeł.',
        });
      }
    }

    const hingesOnBothSides =
      !isSliding &&
      doorCount >= 2 &&
      (resolvedSections.length === 1 || doorCount >= resolvedSections.length * 2);

    populateSectionInterior({
      acc,
      module,
      joinery,
      sectionSpec: sec.spec,
      sectionIndex1Based: idx + 1,
      sectionClearWidthMm: sec.widthMm,
      sectionBottomFromFloorMm: plinthH + T,
      sectionClearHeightMm: dividerHeight,
      frontSetbackMm: frontSetback,
      isHingedDoorZone: !isSliding,
      hingesOnBothSidesOfSection: hingesOnBothSides,
    });
  });

  // 4. HDF Back (split vertically into 2 boards if W > 2050 mm so each fits a 2800x2070 sheet!)
  if (W > 2050) {
    const halfW = round1(W / 2);
    addRectangularHdfBack({
      acc,
      module,
      joinery,
      widthMm: halfW,
      heightMm: bodyH,
      hasFullTopPanel: true,
      symbolSuffix: 'HDF-1',
      partName: 'Plecy HDF lewe (łączone na przegrodzie / listwie H)',
    });
    addRectangularHdfBack({
      acc,
      module,
      joinery,
      widthMm: round1(W - halfW + 2),
      heightMm: bodyH,
      hasFullTopPanel: true,
      symbolSuffix: 'HDF-2',
      partName: 'Plecy HDF prawe (łączone na przegrodzie / listwie H)',
    });
  } else {
    addRectangularHdfBack({
      acc,
      module,
      joinery,
      widthMm: W,
      heightMm: bodyH,
      hasFullTopPanel: true,
    });
  }

  // 5. Doors (Sliding vs Hinged + Loft)
  if (isSliding) {
    const clearOpeningH = Math.max(300, bodyH - 2 * T);
    generateSlidingDoorsPartsAndHardware({
      acc,
      module,
      openingWidthMm: innerW,
      openingHeightMm: clearOpeningH,
    });
  } else {
    const frontEdge = joinery.frontEdgeMm;
    const availW = Math.max(120, W - gaps.marginLeftMm - gaps.marginRightMm);
    const singleDoorW = round1(
      Math.max(100, (availW - (doorCount - 1) * gaps.gapVerticalMm) / doorCount)
    );
    const mainDoorH = round1(
      Math.max(
        200,
        mainBodyH -
          gaps.marginBottomMm -
          (hasTopLoft ? gaps.gapHorizontalMm / 2 : gaps.marginTopMm)
      )
    );

    for (let i = 0; i < doorCount; i += 1) {
      const mountingSide: 'LEFT' | 'RIGHT' =
        doorCount === 1
          ? module.hingeSide === 'RIGHT'
            ? 'RIGHT'
            : 'LEFT'
          : i % 2 === 0
            ? 'LEFT'
            : 'RIGHT';

      const mainDrill = calculateDoorHingeDrilling({
        doorHeightMm: mainDoorH,
        doorWidthMm: singleDoorW,
        mountingSide,
        frontLabel: `Front szafy ${i + 1} (${module.code})`,
      });

      addPart(acc, {
        module,
        symbolSuffix: `F${i + 1}`,
        partName: `Front drzwi szafy ${i + 1} (${mountingSide === 'LEFT' ? 'lewy' : 'prawy'})`,
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: mainDoorH,
        widthFinishedMm: singleDoorW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        hingeDrilling: mainDrill.drilling,
        notes: `Zawiasy Ø35: ${mainDrill.drilling.cupCount} szt.`,
      });

      addHardware(acc, module, {
        name: 'Zawias puszkowy Ø35 cichy domyk 110°',
        category: 'HINGE',
        unit: 'szt.',
        quantity: mainDrill.drilling.cupCount,
        notes: module.code,
      });

      if (hasTopLoft) {
        const loftDoorH = round1(
          Math.max(120, loftH - gaps.marginTopMm - gaps.gapHorizontalMm / 2)
        );
        const loftDrill = calculateDoorHingeDrilling({
          doorHeightMm: loftDoorH,
          doorWidthMm: singleDoorW,
          mountingSide,
          frontLabel: `Front pawlacza ${i + 1} (${module.code})`,
        });

        addPart(acc, {
          module,
          symbolSuffix: `FP${i + 1}`,
          partName: `Front pawlacza górnego ${i + 1}`,
          category: 'FRONT',
          decorId: module.frontDecorId,
          thicknessMm: joinery.frontThicknessMm,
          lengthFinishedMm: loftDoorH,
          widthFinishedMm: singleDoorW,
          edgeD1Mm: frontEdge,
          edgeD2Mm: frontEdge,
          edgeS1Mm: frontEdge,
          edgeS2Mm: frontEdge,
          hingeDrilling: loftDrill.drilling,
          notes: `Skrzydło pawlacza górnego (${loftDrill.drilling.cupCount} zawiasy Ø35)`,
        });

        addHardware(acc, module, {
          name: 'Zawias puszkowy Ø35 cichy domyk 110°',
          category: 'HINGE',
          unit: 'szt.',
          quantity: loftDrill.drilling.cupCount,
          notes: `${module.code} pawlacz`,
        });
      }
    }

    const totalLeafHandles = doorCount * (hasTopLoft ? 2 : 1);
    if (module.handleSystem === 'TIP_ON') {
      addHardware(acc, module, {
        name: 'Odbojnik Tip-On / Push-to-Open z adapterem',
        category: 'ACCESSORY',
        unit: 'szt.',
        quantity: totalLeafHandles,
        notes: module.code,
      });
    } else {
      addHardware(acc, module, {
        name: 'Uchwyt meblowy do szafy',
        category: 'ACCESSORY',
        unit: 'szt.',
        quantity: totalLeafHandles,
        notes: module.code,
      });
    }
  }

  if (plinthH > 0) {
    addHardware(acc, module, {
      name: `Stopka regulowana do szafy H=${plinthH} mm`,
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: Math.max(4, resolvedSections.length * 2 + 2),
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: 'Złącze mimośrodowe / Konfirmat 7×50 mm',
    category: 'ACCESSORY',
    unit: 'szt.',
    quantity: 16 + dividerCount * 8,
    notes: module.code,
  });

  generateTrimsAndPlinthParts(acc, module, joinery, {
    leftBodyHeightMm: bodyH,
    rightBodyHeightMm: bodyH,
    totalWidthMm: W,
    isFloorStanding: true,
  });
}

/**
 * Generates Attic Sloped Wardrobe (`WARDROBE_ATTIC_SLOPED`) supporting:
 * - Side slopes (`LEFT`, `RIGHT`, `BOTH`), `SLOPED_TOP` vs `STEPPED_MODULES`
 * - Optional low external drawers in knee zone (`kneeZoneLowDrawersCount`)
 * - Back roof slope (`hasBackSlope`, trapezoidal sides/dividers, shortened upper shelves, 2-piece HDF)
 * - Optional sliding doors in flat tall zone OR hinged doors (trapezoidal/triangular + rectangular)
 * - Exact 3D door-vs-slope swing collision check (`SLOPE_DOOR_COLLISION`) & Ø35 bevel safety (`HINGE_ON_SLOPE`)
 */
function calculateAtticSlopedWardrobe(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  gaps: GapRules,
  joinery: CorpusJoineryRules
): void {
  const slope = module.atticSlope ?? DEFAULT_ATTIC_SLOPE;
  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const frontEdge = joinery.frontEdgeMm;
  const W = module.widthMm;
  const H = module.heightMm;
  const D = module.depthMm;
  const plinthH = Math.max(0, module.trims.plinthHeightMm || 0);
  const backDed = getInternalBackDeductionMm(joinery);

  const yFloorTopOfPlinth = plinthH;
  const leftRoofY = evaluateAtticRoofHeightAtX(0, W, H, slope);
  const rightRoofY = evaluateAtticRoofHeightAtX(W, W, H, slope);

  const leftSideH = round1(Math.max(120, leftRoofY - yFloorTopOfPlinth));
  const rightSideH = round1(Math.max(120, rightRoofY - yFloorTopOfPlinth));

  const hasLeftSlope =
    (slope.sideSlopeMode === 'LEFT' || slope.sideSlopeMode === 'BOTH') &&
    slope.leftSlopeRunMm > 0 &&
    slope.leftKneeHeightMm < H;
  const hasRightSlope =
    (slope.sideSlopeMode === 'RIGHT' || slope.sideSlopeMode === 'BOTH') &&
    slope.rightSlopeRunMm > 0 &&
    slope.rightKneeHeightMm < H;

  const hasBackSlope =
    slope.hasBackSlope &&
    slope.topDepthMm < D &&
    slope.backKneeHeightMm < H;

  const hdfGroove = !hasBackSlope ? buildBackHdfGrooveSpec(joinery) : undefined;

  // 1. Left & Right Outer Carcass Sides (with Back-Slope Trapezoid Bevel if applicable!)
  const leftBackBevel = buildBackSlopeBevelIfApplicable({
    yBottomFromFloorMm: yFloorTopOfPlinth,
    yTopFromFloorMm: leftRoofY,
    totalHeightMm: H,
    maxDepthMm: D,
    slope,
  });

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-L',
    partName: leftBackBevel
      ? 'Bok lewy (trapez pod skos tylny)'
      : hasLeftSlope
        ? 'Bok lewy niski (ścianka kolankowa)'
        : 'Bok lewy pełny',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: leftSideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeD2Mm: leftBackBevel ? edge : 0,
    edgeS1Mm: edge,
    edgeS2Mm: edge,
    bevel: leftBackBevel,
    groove: hdfGroove,
    notes: leftBackBevel
      ? leftBackBevel.notes
      : hasLeftSlope
        ? `Ścianka kolankowa lewa H=${slope.leftKneeHeightMm} mm`
        : 'Bok lewy pełnej wysokości',
  });

  const rightBackBevel = buildBackSlopeBevelIfApplicable({
    yBottomFromFloorMm: yFloorTopOfPlinth,
    yTopFromFloorMm: rightRoofY,
    totalHeightMm: H,
    maxDepthMm: D,
    slope,
  });

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-P',
    partName: rightBackBevel
      ? 'Bok prawy (trapez pod skos tylny)'
      : hasRightSlope
        ? 'Bok prawy niski (ścianka kolankowa)'
        : 'Bok prawy pełny',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: rightSideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeD2Mm: rightBackBevel ? edge : 0,
    edgeS1Mm: edge,
    edgeS2Mm: edge,
    bevel: rightBackBevel,
    groove: hdfGroove,
    notes: rightBackBevel
      ? rightBackBevel.notes
      : hasRightSlope
        ? `Ścianka kolankowa prawa H=${slope.rightKneeHeightMm} mm`
        : 'Bok prawy pełnej wysokości',
  });

  // 2. Bottom Panel (`Wieniec dolny`)
  const innerW = Math.max(120, W - 2 * T);
  const isBottomThrough = joinery.assemblyMode === 'BOTTOM_THROUGH';
  addPart(acc, {
    module,
    symbolSuffix: 'WD',
    partName: 'Wieniec dolny szafy poddaszowej',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: isBottomThrough ? W : innerW,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: isBottomThrough ? edge : 0,
    edgeS2Mm: isBottomThrough ? edge : 0,
    groove: hdfGroove,
  });

  // 3. Top Panels (`SLOPED_TOP` vs `STEPPED_MODULES`)
  const topDepthAtPeak = evaluateAtticDepthAtY(H, H, D, slope);
  const leftRun = hasLeftSlope ? Math.min(W, slope.leftSlopeRunMm) : 0;
  const rightRun = hasRightSlope ? Math.min(W - leftRun, slope.rightSlopeRunMm) : 0;
  const flatPeakW = Math.max(0, W - leftRun - rightRun);

  const rawSecCount =
    module.wardrobeSections && module.wardrobeSections.length > 0
      ? module.wardrobeSections.length
      : Math.max(2, Math.round(W / 750));
  const divCount = Math.max(0, rawSecCount - 1);
  const netSectionsW = Math.max(rawSecCount * 100, innerW - divCount * T);
  const resolvedSections = resolveWardrobeSections(module, netSectionsW);

  if (slope.corpusUnderSlopeMode === 'SLOPED_TOP') {
    if (hasLeftSlope && leftRun > 20) {
      const riseL = H - slope.leftKneeHeightMm;
      const angleL = round1((Math.atan2(riseL, leftRun) * 180) / Math.PI);
      const slopedTopLenL = round1(Math.hypot(leftRun, riseL));
      addPart(acc, {
        module,
        symbolSuffix: 'WG-SKL',
        partName: 'Wieniec górny skośny lewy',
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: slopedTopLenL,
        widthFinishedMm: topDepthAtPeak,
        edgeD1Mm: edge,
        notes: `Zacięcie kątowe na końcach ${round1(angleL / 2)}° (kąt skosu dachu α=${angleL}°)`,
      });
    }

    if (flatPeakW > 30) {
      addPart(acc, {
        module,
        symbolSuffix: 'WG-POZ',
        partName: 'Wieniec górny poziomy (strefa wysoka)',
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: round1(Math.max(60, flatPeakW - (hasLeftSlope ? 0 : T) - (hasRightSlope ? 0 : T))),
        widthFinishedMm: topDepthAtPeak,
        edgeD1Mm: edge,
        notes: hasBackSlope
          ? `Zredukowana głębokość górna ${topDepthAtPeak} mm pod skos tylny`
          : 'Płaski odcinek sufitu',
      });
    }

    if (hasRightSlope && rightRun > 20) {
      const riseR = H - slope.rightKneeHeightMm;
      const angleR = round1((Math.atan2(riseR, rightRun) * 180) / Math.PI);
      const slopedTopLenR = round1(Math.hypot(rightRun, riseR));
      addPart(acc, {
        module,
        symbolSuffix: 'WG-SKP',
        partName: 'Wieniec górny skośny prawy',
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: slopedTopLenR,
        widthFinishedMm: topDepthAtPeak,
        edgeD1Mm: edge,
        notes: `Zacięcie kątowe na końcach ${round1(angleR / 2)}° (kąt skosu dachu α=${angleR}°)`,
      });
    }
  } else {
    // STEPPED_MODULES: horizontal top cap per section + triangular ceiling filler (`Blenda trójkątna pod skos`)
    let cursorX = T;
    resolvedSections.forEach((sec, idx) => {
      const x0 = cursorX;
      const x1 = cursorX + sec.widthMm;
      const stepRoofMin = Math.min(
        evaluateAtticRoofHeightAtX(x0, W, H, slope),
        evaluateAtticRoofHeightAtX(x1, W, H, slope)
      );
      const stepRoofMax = Math.max(
        evaluateAtticRoofHeightAtX(x0, W, H, slope),
        evaluateAtticRoofHeightAtX(x1, W, H, slope)
      );
      const stepDepth = evaluateAtticDepthAtY(stepRoofMin, H, D, slope);

      addPart(acc, {
        module,
        symbolSuffix: `WG-SCH${idx + 1}`,
        partName: `Wieniec górny schodkowy sekcji ${idx + 1}`,
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: sec.widthMm,
        widthFinishedMm: stepDepth,
        edgeD1Mm: edge,
        notes: `Moduł schodkowy na wys. H=${Math.round(stepRoofMin)} mm`,
      });

      const triRise = round1(stepRoofMax - stepRoofMin);
      if (triRise > 15) {
        const angleDeg = round1((Math.atan2(triRise, sec.widthMm) * 180) / Math.PI);
        const hyp = round1(Math.hypot(sec.widthMm, triRise));
        const y0 = evaluateAtticRoofHeightAtX(x0, W, H, slope);
        const y1 = evaluateAtticRoofHeightAtX(x1, W, H, slope);

        addPart(acc, {
          module,
          symbolSuffix: `BL-TR${idx + 1}`,
          partName: `Blenda trójkątna maskująca skos (sekcja ${idx + 1})`,
          category: 'FRONT',
          decorId: module.frontDecorId,
          thicknessMm: joinery.frontThicknessMm,
          lengthFinishedMm: triRise,
          widthFinishedMm: sec.widthMm,
          edgeD1Mm: frontEdge,
          edgeD2Mm: frontEdge,
          edgeS1Mm: frontEdge,
          edgeS2Mm: frontEdge,
          bevel: {
            shape: 'TRIANGLE',
            heightLeftMm: y0 > y1 ? triRise : 0,
            heightRightMm: y1 >= y0 ? triRise : 0,
            bevelAngleDeg: angleDeg,
            slopedEdgeLengthMm: hyp,
            notes: `Maskownica schodka pod skosem (${angleDeg}°)`,
          },
          notes: 'Blenda z płyty frontowej zamykająca trójkąt nad modułem schodkowym',
        });
      }

      cursorX = x1 + T;
    });
  }

  // 4. Internal Vertical Dividers & Section Interiors
  const useSlidingInTallZone =
    Boolean(module.slidingSystem) && flatPeakW >= 800;
  const tallSlidingZoneDepth = useSlidingInTallZone
    ? computeSlidingTrackZoneDepthMm(module.slidingSystem)
    : 0;
  const frontSetback = useSlidingInTallZone
    ? tallSlidingZoneDepth
    : SHELF_FRONT_SETBACK_MM;

  let secStartX = T;
  resolvedSections.forEach((sec, idx) => {
    const secEndX = secStartX + sec.widthMm;
    const secMinRoofY = Math.min(
      evaluateAtticRoofHeightAtX(secStartX, W, H, slope),
      evaluateAtticRoofHeightAtX(secEndX, W, H, slope)
    );
    const secClearH = Math.max(180, secMinRoofY - yFloorTopOfPlinth - 2 * T);

    populateSectionInterior({
      acc,
      module,
      joinery,
      sectionSpec: sec.spec,
      sectionIndex1Based: idx + 1,
      sectionClearWidthMm: sec.widthMm,
      sectionBottomFromFloorMm: yFloorTopOfPlinth + T,
      sectionClearHeightMm: secClearH,
      frontSetbackMm: frontSetback,
      isHingedDoorZone: !useSlidingInTallZone,
      hingesOnBothSidesOfSection: false,
      atticSlope: slope,
    });

    // Emit vertical divider to the right of section `idx` (except after last section)
    if (idx < resolvedSections.length - 1) {
      const divCenterX = secEndX + T / 2;
      const divRoofY = evaluateAtticRoofHeightAtX(divCenterX, W, H, slope);
      const divHeight = round1(Math.max(160, divRoofY - yFloorTopOfPlinth - 2 * T));

      const divBackBevel = buildBackSlopeBevelIfApplicable({
        yBottomFromFloorMm: yFloorTopOfPlinth + T,
        yTopFromFloorMm: divRoofY - T,
        totalHeightMm: H,
        maxDepthMm: D - (useSlidingInTallZone ? tallSlidingZoneDepth : 10),
        slope,
      });

      const divDepth = round1(
        Math.max(
          120,
          D - (useSlidingInTallZone ? tallSlidingZoneDepth : 10) - backDed
        )
      );

      addPart(acc, {
        module,
        symbolSuffix: `PRZEG-${idx + 1}`,
        partName: divBackBevel
          ? `Przegroda pionowa ${idx + 1} (trapez pod skos tylny)`
          : `Przegroda pionowa ${idx + 1}`,
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: divHeight,
        widthFinishedMm: divDepth,
        edgeD1Mm: edge,
        bevel: divBackBevel,
        notes: `Pozycja X=${Math.round(divCenterX)} mm, wys. ${divHeight} mm`,
      });
    }

    secStartX = secEndX + T;
  });

  // 5. HDF Back Panels: 2-piece Back HDF when `hasBackSlope` is active!
  if (hasBackSlope) {
    const lowerVerticalHdfH = round1(
      Math.max(80, slope.backKneeHeightMm - yFloorTopOfPlinth - 4)
    );
    const slopedRoofBackSpan = round1(
      Math.hypot(H - slope.backKneeHeightMm, D - slope.topDepthMm) - 4
    );
    const hdfW = round1(Math.max(100, W - 4));

    addPart(acc, {
      module,
      symbolSuffix: 'HDF-DOL',
      partName: 'Plecy HDF dolne (pionowa ścianka kolankowa)',
      category: 'HDF',
      decorId: 'HDF_RAW',
      thicknessMm: joinery.hdfThicknessMm,
      lengthFinishedMm: lowerVerticalHdfH,
      widthFinishedMm: hdfW,
      grainMode: 'NONE',
      notes: `Część 1/2 pleców pod skosem tylnym (do wysokości ${slope.backKneeHeightMm} mm)`,
    });

    addPart(acc, {
      module,
      symbolSuffix: 'HDF-SKOS',
      partName: 'Plecy HDF górne (połać skośna dachu)',
      category: 'HDF',
      decorId: 'HDF_RAW',
      thicknessMm: joinery.hdfThicknessMm,
      lengthFinishedMm: Math.max(80, slopedRoofBackSpan),
      widthFinishedMm: hdfW,
      grainMode: 'NONE',
      notes: 'Część 2/2 pleców nabijana wzdłuż ukośnej krawędzi boków i przegród',
    });
  } else {
    const maxBodyH = round1(Math.max(200, H - yFloorTopOfPlinth));
    if (W > 2050 && maxBodyH > 2050) {
      const halfW = round1(W / 2);
      addPart(acc, {
        module,
        symbolSuffix: 'HDF-POD1',
        partName: 'Plecy HDF lewe (pod skos boczny)',
        category: 'HDF',
        decorId: 'HDF_RAW',
        thicknessMm: joinery.hdfThicknessMm,
        lengthFinishedMm: round1(maxBodyH - 4),
        widthFinishedMm: round1(halfW - 2),
        grainMode: 'NONE',
        notes: 'Część lewa pleców z docięciem skosu bocznego',
      });
      addPart(acc, {
        module,
        symbolSuffix: 'HDF-POD2',
        partName: 'Plecy HDF prawe (pod skos boczny)',
        category: 'HDF',
        decorId: 'HDF_RAW',
        thicknessMm: joinery.hdfThicknessMm,
        lengthFinishedMm: round1(maxBodyH - 4),
        widthFinishedMm: round1(W - halfW - 2),
        grainMode: 'NONE',
        notes: 'Część prawa pleców (łączenie na przegrodzie)',
      });
    } else {
      addPart(acc, {
        module,
        symbolSuffix: 'HDF-POD',
        partName:
          slope.sideSlopeMode !== 'NONE'
            ? 'Plecy HDF (formatka bazowa do docięcia pod skos boczny)'
            : 'Plecy HDF',
        category: 'HDF',
        decorId: 'HDF_RAW',
        thicknessMm: joinery.hdfThicknessMm,
        lengthFinishedMm: round1(maxBodyH - 4),
        widthFinishedMm: round1(W - 4),
        grainMode: 'NONE',
        notes:
          slope.sideSlopeMode !== 'NONE'
            ? 'Prostokąt bazowy z docięciem skosu bocznego wg profilu sufitu'
            : 'Plecy nakładane (-2 mm od krawędzi)',
      });
    }
  }

  // 6. Column-aligned External Low Drawers in Knee Zone + Tall/Sloped Doors
  const doorCount = Math.max(1, Math.min(6, module.doorCount || 2));
  const colSpanW = W / doorCount;
  const hasLowKneeDrawers =
    slope.kneeZoneLowDrawersCount > 0 &&
    (hasLeftSlope || hasRightSlope) &&
    slope.kneeZoneHeightMm > yFloorTopOfPlinth + 160;

  const leftColHasKneeDrawers = hasLowKneeDrawers && hasLeftSlope;
  const rightColHasKneeDrawers =
    hasLowKneeDrawers && hasRightSlope && (!leftColHasKneeDrawers || doorCount >= 2);

  let kneeZoneTopFromFloor = yFloorTopOfPlinth;
  if (hasLowKneeDrawers) {
    const refKneeWall = hasLeftSlope
      ? slope.leftKneeHeightMm
      : slope.rightKneeHeightMm;
    kneeZoneTopFromFloor = Math.min(slope.kneeZoneHeightMm, refKneeWall);
    const kneeZoneBodyH = Math.max(
      160,
      kneeZoneTopFromFloor - yFloorTopOfPlinth
    );
    const drawerColW = round1(colSpanW);
    const drawerClearW = Math.max(120, drawerColW - 2 * T);
    const kneeDepth = Math.max(
      220,
      evaluateAtticDepthAtY(kneeZoneTopFromFloor, H, D, slope) - backDed
    );

    if (leftColHasKneeDrawers) {
      addPart(acc, {
        module,
        symbolSuffix: 'WS-KOL-L',
        partName: 'Wieniec nad niską strefą szuflad pod skosem lewym',
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: round1(drawerClearW),
        widthFinishedMm: round1(kneeDepth),
        edgeD1Mm: edge,
      });

      generateExternalDrawerStack({
        acc,
        module,
        joinery,
        gaps,
        drawerSpec: {
          ...(module.drawers ?? DEFAULT_DRAWER_SPEC),
          count: slope.kneeZoneLowDrawersCount,
        },
        zoneWidthMm: drawerColW,
        clearInnerWidthMm: drawerClearW,
        maxClearDepthMm: kneeDepth,
        zoneHeightMm: kneeZoneBodyH,
        topDeductionMm: gaps.gapHorizontalMm / 2,
        bottomDeductionMm: gaps.marginBottomMm,
        interDrawerGapMm: gaps.gapHorizontalMm,
        symbolPrefix: 'FSZ-KL',
      });
    }

    if (rightColHasKneeDrawers) {
      addPart(acc, {
        module,
        symbolSuffix: 'WS-KOL-P',
        partName: 'Wieniec nad niską strefą szuflad pod skosem prawym',
        category: 'CORPUS',
        decorId: module.corpusDecorId,
        thicknessMm: T,
        lengthFinishedMm: round1(drawerClearW),
        widthFinishedMm: round1(kneeDepth),
        edgeD1Mm: edge,
      });

      generateExternalDrawerStack({
        acc,
        module,
        joinery,
        gaps,
        drawerSpec: {
          ...(module.drawers ?? DEFAULT_DRAWER_SPEC),
          count: slope.kneeZoneLowDrawersCount,
        },
        zoneWidthMm: drawerColW,
        clearInnerWidthMm: drawerClearW,
        maxClearDepthMm: kneeDepth,
        zoneHeightMm: kneeZoneBodyH,
        topDeductionMm: gaps.gapHorizontalMm / 2,
        bottomDeductionMm: gaps.marginBottomMm,
        interDrawerGapMm: gaps.gapHorizontalMm,
        symbolPrefix: 'FSZ-KP',
      });
    }
  }

  // 7. Tall / Sloped Doors (Sliding in flat zone OR Hinged trapezoidal/rectangular doors)
  if (useSlidingInTallZone && module.slidingSystem) {
    const flatClearW = Math.max(600, flatPeakW - 2 * T);
    const flatClearH = Math.max(400, H - yFloorTopOfPlinth - 2 * T);
    generateSlidingDoorsPartsAndHardware({
      acc,
      module,
      openingWidthMm: flatClearW,
      openingHeightMm: flatClearH,
      slidingSpec: module.slidingSystem,
    });
  } else {
    const singleDoorW = round1(
      Math.max(
        100,
        (W -
          gaps.marginLeftMm -
          gaps.marginRightMm -
          (doorCount - 1) * gaps.gapVerticalMm) /
          doorCount
      )
    );

    let activeHingedLeaves = 0;

    for (let i = 0; i < doorCount; i += 1) {
      const xLeft =
        gaps.marginLeftMm + i * (singleDoorW + gaps.gapVerticalMm);
      const xRight = xLeft + singleDoorW;

      const roofLeft = evaluateAtticRoofHeightAtX(xLeft, W, H, slope);
      const roofRight = evaluateAtticRoofHeightAtX(xRight, W, H, slope);

      const isAboveKneeDrawers =
        (i === 0 && leftColHasKneeDrawers) ||
        (i === doorCount - 1 && rightColHasKneeDrawers);

      const doorBottomFromFloor = isAboveKneeDrawers
        ? kneeZoneTopFromFloor + gaps.gapHorizontalMm / 2
        : yFloorTopOfPlinth + gaps.marginBottomMm;

      const hLeft = round1(
        Math.max(0, roofLeft - doorBottomFromFloor - gaps.marginTopMm)
      );
      const hRight = round1(
        Math.max(0, roofRight - doorBottomFromFloor - gaps.marginTopMm)
      );
      const maxFrontH = Math.max(hLeft, hRight);
      const minFrontH = Math.min(hLeft, hRight);

      // If space above knee-zone drawers is too shallow (< 180 mm), emit fixed triangular filler instead of hinged leaf
      if (maxFrontH < 180) {
        if (maxFrontH >= 25) {
          const rise = Math.abs(hRight - hLeft);
          const angleDeg = round1(
            (Math.atan2(rise, singleDoorW) * 180) / Math.PI
          );
          const hyp = round1(Math.hypot(singleDoorW, rise));
          addPart(acc, {
            module,
            symbolSuffix: `BL-SK${i + 1}`,
            partName: `Blenda stała skośna nad szufladami (${i + 1})`,
            category: 'FRONT',
            decorId: module.frontDecorId,
            thicknessMm: joinery.frontThicknessMm,
            lengthFinishedMm: maxFrontH,
            widthFinishedMm: singleDoorW,
            edgeD1Mm: frontEdge,
            edgeD2Mm: frontEdge,
            edgeS1Mm: frontEdge,
            edgeS2Mm: frontEdge,
            bevel:
              rise > 1.5
                ? {
                    shape: minFrontH <= 45 ? 'TRIANGLE' : 'TRAPEZOID_TOP',
                    heightLeftMm: hLeft,
                    heightRightMm: hRight,
                    bevelAngleDeg: angleDeg,
                    slopedEdgeLengthMm: hyp,
                    notes: 'Blenda stała nad strefą szuflad kolankowych',
                  }
                : undefined,
            notes: 'Zbyt niski prześwit nad szufladami na skrzydło uchylne — zamocowano blendę stałą',
          });
        }
        continue;
      }

      activeHingedLeaves += 1;

      let frontBevel: BevelCutSpec | undefined;
      if (Math.abs(hRight - hLeft) > 1.5) {
        const rise = Math.abs(hRight - hLeft);
        const bevelAngleDeg = round1(
          (Math.atan2(rise, singleDoorW) * 180) / Math.PI
        );
        const slopedEdgeLengthMm = round1(Math.hypot(singleDoorW, rise));

        frontBevel = {
          shape: minFrontH <= 45 ? 'TRIANGLE' : 'TRAPEZOID_TOP',
          heightLeftMm: hLeft,
          heightRightMm: hRight,
          bevelAngleDeg,
          slopedEdgeLengthMm,
          notes: `Ścięcie górne pod skosem: H_lewa=${hLeft} mm, H_prawa=${hRight} mm, kąt=${bevelAngleDeg}°, dł. skosu=${slopedEdgeLengthMm} mm`,
        };
      }

      // Determine mountingSide for leaf `i` from `module.hingeSide`
      const mountingSide: 'LEFT' | 'RIGHT' =
        module.hingeSide === 'LEFT'
          ? 'LEFT'
          : module.hingeSide === 'RIGHT'
            ? 'RIGHT'
            : doorCount === 1
              ? 'LEFT'
              : i % 2 === 0
                ? 'LEFT'
                : 'RIGHT';

      // Ø35mm Hinge Drilling + Slope Bevel Cup Check (`HINGE_ON_SLOPE`)
      const { drilling, slopeWarning } = calculateDoorHingeDrilling({
        doorHeightMm: maxFrontH,
        doorWidthMm: singleDoorW,
        mountingSide,
        bevel: frontBevel,
        frontLabel: `Front ${i + 1} (${module.code})`,
      });

      if (slopeWarning) {
        addWarning(acc, module, slopeWarning);
      }

      // 3D Door-vs-Slope Swing Collision Check (`SLOPE_DOOR_COLLISION`)
      const collision = checkHingedDoorSlopeCollision({
        xLeftMm: xLeft,
        xRightMm: xRight,
        doorBottomFromFloorMm: doorBottomFromFloor,
        heightLeftMm: hLeft,
        heightRightMm: hRight,
        mountingSide,
        totalWidthMm: W,
        totalHeightMm: H,
        slope,
      });

      if (collision.collides) {
        const oppositeSide: 'LEFT' | 'RIGHT' =
          mountingSide === 'LEFT' ? 'RIGHT' : 'LEFT';
        const oppositeCheck = checkHingedDoorSlopeCollision({
          xLeftMm: xLeft,
          xRightMm: xRight,
          doorBottomFromFloorMm: doorBottomFromFloor,
          heightLeftMm: hLeft,
          heightRightMm: hRight,
          mountingSide: oppositeSide,
          totalWidthMm: W,
          totalHeightMm: H,
          slope,
        });

        const flipSidePolish = oppositeSide === 'LEFT' ? 'LEWĄ' : 'PRAWĄ';
        const recommendation = !oppositeCheck.collides
          ? `Przełóż zawiasy na stronę ${flipSidePolish} (otwieranie w stronę wyższej części pomieszczenia) lub zastosuj drzwi przesuwne / szuflady w strefie kolankowej.`
          : collision.firstCollisionAngleDeg >= 85
            ? 'Zastosuj ogranicznik kąta otwarcia zawiasu 86° lub przejdź na system drzwi przesuwnych.'
            : 'Zastosuj system drzwi przesuwnych, szuflady zewnętrzne w strefie kolankowej lub przełóż stronę zawiasów.';

        addWarning(acc, module, {
          severity: 'ERROR',
          code: 'SLOPE_DOOR_COLLISION',
          title: `Kolizja otwieranego frontu ${i + 1} z pochyłym sufitem poddasza!`,
          message: `Skrzydło ${i + 1} (zawiasy: ${mountingSide === 'LEFT' ? 'LEWE' : 'PRAWE'}, wys. L=${hLeft} / P=${hRight} mm) uderza górnym narożnikiem w połać skosu już przy kącie otwarcia ${collision.firstCollisionAngleDeg}° (kolizja ${collision.maxPenetrationMm} mm).`,
          recommendation,
        });
      }

      addPart(acc, {
        module,
        symbolSuffix: `F${i + 1}`,
        partName: frontBevel
          ? `Front skośny ${i + 1} (${frontBevel.shape === 'TRIANGLE' ? 'trójkąt' : 'trapez'})`
          : `Front prostokątny ${i + 1} (strefa wysoka)`,
        category: 'FRONT',
        decorId: module.frontDecorId,
        thicknessMm: joinery.frontThicknessMm,
        lengthFinishedMm: maxFrontH,
        widthFinishedMm: singleDoorW,
        edgeD1Mm: frontEdge,
        edgeD2Mm: frontEdge,
        edgeS1Mm: frontEdge,
        edgeS2Mm: frontEdge,
        bevel: frontBevel,
        hingeDrilling: drilling,
        notes: frontBevel
          ? `Prostokąt bazowy ${maxFrontH}×${singleDoorW} mm; ${frontBevel.notes}`
          : `Zawiasy Ø35 na krawędzi ${mountingSide === 'LEFT' ? 'lewej' : 'prawej'} (${drilling.cupCount} szt.)`,
      });

      addHardware(acc, module, {
        name: 'Zawias puszkowy Ø35 cichy domyk 110°',
        category: 'HINGE',
        unit: 'szt.',
        quantity: drilling.cupCount,
        notes: module.code,
      });
    }

    if (activeHingedLeaves > 0) {
      addHardware(acc, module, {
        name:
          module.handleSystem === 'TIP_ON'
            ? 'Odbojnik Tip-On / Push-to-Open z adapterem'
            : 'Uchwyt meblowy do szafy poddaszowej',
        category: 'ACCESSORY',
        unit: 'szt.',
        quantity: activeHingedLeaves,
        notes: module.code,
      });
    }
  }

  if (plinthH > 0) {
    addHardware(acc, module, {
      name: `Stopka regulowana do szafy H=${plinthH} mm`,
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: Math.max(4, resolvedSections.length * 2 + 2),
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: 'Złącze mimośrodowe / Konfirmat 7×50 mm + kątowniki pod skos',
    category: 'ACCESSORY',
    unit: 'szt.',
    quantity: 20 + divCount * 8,
    notes: module.code,
  });

  generateTrimsAndPlinthParts(acc, module, joinery, {
    leftBodyHeightMm: leftSideH,
    rightBodyHeightMm: rightSideH,
    totalWidthMm: W,
    isFloorStanding: true,
  });
}

/**
 * Dispatcher for all 3 Wardrobe module kinds (`WARDROBE_HINGED`, `WARDROBE_SLIDING`, `WARDROBE_ATTIC_SLOPED`).
 */
export function calculateWardrobeModule(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  gaps: GapRules,
  joinery: CorpusJoineryRules
): void {
  if (module.kind === 'WARDROBE_ATTIC_SLOPED') {
    calculateAtticSlopedWardrobe(acc, module, gaps, joinery);
  } else {
    calculateStandardWardrobe(acc, module, gaps, joinery);
  }
}
