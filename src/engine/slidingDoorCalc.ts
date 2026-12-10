import {
  CabinetModule,
  SlidingDoorFieldSpec,
  SlidingSystemSpec,
  SlidingTrackBrand,
} from '../types/domain';
import {
  addHardware,
  addPart,
  ModuleCalcAccumulator,
  round1,
} from './partBuilder';

export const SLIDING_TRACK_DEPTH_RESERVE_MM = 95;
export const MIN_SLIDING_WARDROBE_DEPTH_MM = 450;

export interface SlidingTrackPreset {
  brand: SlidingTrackBrand;
  name: string;
  defaultTrackZoneDepthMm: number;
  defaultHandleOverlapMm: number;
  defaultTrackHeightDeductionMm: number;
  defaultStileWidthDeductionMm: number;
  upperRailSku: string;
  lowerRailSku: string;
  carriageKitSku: string;
  damperSku: string;
  handleProfileLabel: string;
}

export const SLIDING_TRACK_CATALOG: Record<
  SlidingTrackBrand,
  SlidingTrackPreset
> = {
  STARKE_SLIM: {
    brand: 'STARKE_SLIM',
    name: 'Starke Slim (Viyar.pl — profil aluminiowy A-Slim)',
    defaultTrackZoneDepthMm: 95,
    defaultHandleOverlapMm: 26,
    defaultTrackHeightDeductionMm: 40,
    defaultStileWidthDeductionMm: 34,
    upperRailSku: 'ST-SLIM-TG2',
    lowerRailSku: 'ST-SLIM-TD2',
    carriageKitSku: 'ST-SLIM-WOZ',
    damperSku: 'ST-SLIM-DOM',
    handleProfileLabel: 'Profil rączki pionowej Starke Slim aluminiowy',
  },
  STARKE_CLASSIC: {
    brand: 'STARKE_CLASSIC',
    name: 'Starke Classic (Viyar.pl — profil aluminiowy C / Quadro)',
    defaultTrackZoneDepthMm: 95,
    defaultHandleOverlapMm: 28,
    defaultTrackHeightDeductionMm: 42,
    defaultStileWidthDeductionMm: 36,
    upperRailSku: 'ST-CLS-TG2',
    lowerRailSku: 'ST-CLS-TD2',
    carriageKitSku: 'ST-CLS-WOZ',
    damperSku: 'ST-CLS-DOM',
    handleProfileLabel: 'Profil rączki pionowej Starke Classic aluminiowy',
  },
  SEVROLL_CONCORDIA: {
    brand: 'SEVROLL_CONCORDIA',
    name: 'Sevroll Concordia / Gemini (dwutorowy system aluminiowy)',
    defaultTrackZoneDepthMm: 95,
    defaultHandleOverlapMm: 28,
    defaultTrackHeightDeductionMm: 40,
    defaultStileWidthDeductionMm: 36,
    upperRailSku: 'SV-CON-TG2',
    lowerRailSku: 'SV-CON-TD2',
    carriageKitSku: 'SV-CON-WOZ',
    damperSku: 'SV-CON-DOM',
    handleProfileLabel: 'Profil rączki pionowej Sevroll Concordia aluminiowy',
  },
  HETTICH_TOPLINE_L: {
    brand: 'HETTICH_TOPLINE_L',
    name: 'Hettich TopLine L (system górnojezdny nakładany przed korpusem)',
    defaultTrackZoneDepthMm: 18,
    defaultHandleOverlapMm: 32,
    defaultTrackHeightDeductionMm: 15,
    defaultStileWidthDeductionMm: 0,
    upperRailSku: 'HT-TPL-TG',
    lowerRailSku: 'HT-TPL-TD',
    carriageKitSku: 'HT-TPL-WOZ',
    damperSku: 'HT-TPL-SIL',
    handleProfileLabel: 'Profil nakładany / uchwyt krawędziowy Hettich TopLine L',
  },
};

export function getSlidingTrackPreset(
  brand: SlidingTrackBrand = 'STARKE_SLIM'
): SlidingTrackPreset {
  return SLIDING_TRACK_CATALOG[brand] ?? SLIDING_TRACK_CATALOG.STARKE_SLIM;
}

/**
 * Returns required internal front depth recess (`mm`) for sliding door tracks:
 * - 95 mm for dual-track inset systems (Starke Slim/Classic, Sevroll Concordia)
 * - 18 mm for front-hung Hettich TopLine L
 */
export function computeSlidingTrackZoneDepthMm(
  slidingSystem?: SlidingSystemSpec
): number {
  if (
    typeof slidingSystem?.trackZoneDepthMm === 'number' &&
    Number.isFinite(slidingSystem.trackZoneDepthMm) &&
    slidingSystem.trackZoneDepthMm >= 0
  ) {
    return slidingSystem.trackZoneDepthMm;
  }
  return getSlidingTrackPreset(slidingSystem?.systemBrand ?? 'STARKE_SLIM')
    .defaultTrackZoneDepthMm;
}

export interface ComputedSlidingField {
  fieldSpec: SlidingDoorFieldSpec;
  fillHeightMm: number;
  fillWidthMm: number;
}

export interface ComputedSlidingGeometry {
  doorCount: number;
  systemBrand: SlidingTrackBrand;
  trackZoneDepthMm: number;
  openingWidthMm: number;
  openingHeightMm: number;
  leafOuterWidthMm: number;
  leafOuterHeightMm: number;
  fillWidthMm: number;
  muntinCountPerLeaf: number;
  fields: ComputedSlidingField[];
}

export const DEFAULT_SLIDING_SYSTEM: SlidingSystemSpec = {
  doorCount: 2,
  handleOverlapWidthMm: 26,
  trackHeightDeductionMm: 40,
  stileWidthDeductionMm: 34,
  muntinGapMm: 8,
  systemBrand: 'STARKE_SLIM',
  trackZoneDepthMm: 95,
  softCloseDampers: true,
  fields: [
    {
      id: 'field-1',
      heightRatio: 0.25,
      materialType: 'BOARD_18',
      decorId: 'CASHMERE_MAT',
    },
    {
      id: 'field-2',
      heightRatio: 0.5,
      materialType: 'MIRROR_4',
      decorId: 'MIRROR_SILVER',
    },
    {
      id: 'field-3',
      heightRatio: 0.25,
      materialType: 'BOARD_18',
      decorId: 'CASHMERE_MAT',
    },
  ],
};

/**
 * Pure geometry calculator for aluminium sliding doors:
 * - Overlap formula: `(W_opening + (doorCount - 1) * handleOverlapWidthMm) / doorCount`
 * - Track height deduction & vertical stile fill deduction
 * - Horizontal muntin splits (`muntinGapMm` per muntin)
 */
export function calculateSlidingSystemGeometry(
  openingWidthMm: number,
  openingHeightMm: number,
  spec: SlidingSystemSpec,
  fallbackDecorId: CabinetModule['frontDecorId'] = 'WHITE_ALPINE'
): ComputedSlidingGeometry {
  const brand = spec.systemBrand ?? 'STARKE_SLIM';
  const trackZoneDepthMm = computeSlidingTrackZoneDepthMm(spec);
  const doorCount = Math.max(2, Math.min(5, Math.round(spec.doorCount || 2)));
  const safeOpenW = Math.max(400, openingWidthMm);
  const safeOpenH = Math.max(300, openingHeightMm);

  const leafOuterWidthMm = round1(
    (safeOpenW + (doorCount - 1) * spec.handleOverlapWidthMm) / doorCount
  );
  const leafOuterHeightMm = round1(
    Math.max(150, safeOpenH - spec.trackHeightDeductionMm)
  );
  const fillWidthMm = round1(
    Math.max(80, leafOuterWidthMm - spec.stileWidthDeductionMm)
  );

  const rawFields: SlidingDoorFieldSpec[] =
    spec.fields && spec.fields.length > 0
      ? spec.fields
      : [
          {
            id: 'field-full',
            heightRatio: 1,
            materialType: 'BOARD_18',
            decorId: fallbackDecorId,
          },
        ];

  const muntinCountPerLeaf = Math.max(0, rawFields.length - 1);
  const netFillHeightSum = Math.max(
    rawFields.length * 60,
    leafOuterHeightMm - muntinCountPerLeaf * spec.muntinGapMm
  );

  const ratioTotal =
    rawFields.reduce(
      (sum, f) => sum + (f.heightRatio > 0 ? f.heightRatio : 1),
      0
    ) || 1;

  const computedFields: ComputedSlidingField[] = [];
  let runningH = 0;

  for (let i = 0; i < rawFields.length; i += 1) {
    const f = rawFields[i];
    const weight = f.heightRatio > 0 ? f.heightRatio : 1;
    let fieldH: number;

    if (i === rawFields.length - 1) {
      fieldH = round1(Math.max(50, netFillHeightSum - runningH));
    } else {
      fieldH = round1(Math.max(50, (netFillHeightSum * weight) / ratioTotal));
      runningH += fieldH;
    }

    computedFields.push({
      fieldSpec: f,
      fillHeightMm: fieldH,
      fillWidthMm,
    });
  }

  return {
    doorCount,
    systemBrand: brand,
    trackZoneDepthMm,
    openingWidthMm: round1(safeOpenW),
    openingHeightMm: round1(safeOpenH),
    leafOuterWidthMm,
    leafOuterHeightMm,
    fillWidthMm,
    muntinCountPerLeaf,
    fields: computedFields,
  };
}

export interface SlidingDeadZoneCheckResult {
  isBlocked: boolean;
  drawerSpanStartMm: number;
  drawerSpanEndMm: number;
  maxClearWindowWidthMm: number;
  requiredClearanceDeltaMm: number;
}

/**
 * Exact 2-track kinematic dead-zone solver for internal drawers inside `WARDROBE_SLIDING`:
 * On a 2-track rail with `N` leaves of width `L = leafOuterWidthMm`, Track A holds `ceil(N/2)` leaves
 * and Track B holds `floor(N/2)` leaves.
 * A pull-out drawer interval `[a, b]` inside `[0, W_open]` can open 100% unobstructed IF AND ONLY IF
 * BOTH Track A and Track B admit an integer split `j` leaves left of `a` and `k - j` leaves right of `b`:
 *   `j * L <= a + tol` AND `(k - j) * L <= (W_open - b) + tol`.
 */
export function checkSlidingDrawerDeadZone(params: {
  openingWidthMm: number;
  doorCount: number;
  leafOuterWidthMm: number;
  sectionStartMm: number;
  sectionEndMm: number;
  spacerWidthMm: number;
  sectionIndex: number;
  totalSections: number;
}): SlidingDeadZoneCheckResult {
  const {
    openingWidthMm,
    doorCount,
    leafOuterWidthMm,
    sectionStartMm,
    sectionEndMm,
    spacerWidthMm,
    sectionIndex,
    totalSections,
  } = params;

  const secWidth = Math.max(80, sectionEndMm - sectionStartMm);
  const netPulloutWidth = Math.max(
    80,
    secWidth - Math.max(0, spacerWidthMm) - 8
  );

  // Align drawer pull-out towards outer wall when in outermost bay so spacer shields the inner track overlap
  let a: number;
  let b: number;
  if (totalSections > 1 && sectionIndex === 0) {
    a = sectionStartMm + 4;
    b = a + netPulloutWidth;
  } else if (totalSections > 1 && sectionIndex === totalSections - 1) {
    b = sectionEndMm - 4;
    a = b - netPulloutWidth;
  } else {
    const center = (sectionStartMm + sectionEndMm) / 2;
    a = center - netPulloutWidth / 2;
    b = center + netPulloutWidth / 2;
  }

  const tol = 2; // 2 mm assembly clearance tolerance
  const trackACount = Math.ceil(doorCount / 2);
  const trackBCount = Math.floor(doorCount / 2);

  const trackCanUncover = (k: number): boolean => {
    for (let j = 0; j <= k; j += 1) {
      const leftNeeded = j * leafOuterWidthMm;
      const rightNeeded = (k - j) * leafOuterWidthMm;
      if (leftNeeded <= a + tol && rightNeeded <= openingWidthMm - b + tol) {
        return true;
      }
    }
    return false;
  };

  const trackAOks = trackCanUncover(trackACount);
  const trackBOks = trackCanUncover(trackBCount);
  const isBlocked = !(trackAOks && trackBOks);

  const maxClearWindowWidthMm = round1(
    Math.max(0, openingWidthMm - trackACount * leafOuterWidthMm)
  );

  // Compute smallest overlap deficit across all splits on Track A for helpful user diagnostics
  let minDeficit = Infinity;
  for (let j = 0; j <= trackACount; j += 1) {
    const leftDeficit = Math.max(0, j * leafOuterWidthMm - a);
    const rightDeficit = Math.max(
      0,
      (trackACount - j) * leafOuterWidthMm - (openingWidthMm - b)
    );
    minDeficit = Math.min(minDeficit, Math.max(leftDeficit, rightDeficit));
  }

  return {
    isBlocked,
    drawerSpanStartMm: round1(a),
    drawerSpanEndMm: round1(b),
    maxClearWindowWidthMm,
    requiredClearanceDeltaMm: round1(Number.isFinite(minDeficit) ? minDeficit : 0),
  };
}

/**
 * Generates fill panels (`SLIDING_FILL` & `GLASS_MIRROR`) and complete brand-named Viyar.pl
 * sliding door mechanism hardware (rails, carriages, soft-close dampers, handles, muntins, brushes, gaskets).
 */
export function generateSlidingDoorsPartsAndHardware(params: {
  acc: ModuleCalcAccumulator;
  module: CabinetModule;
  openingWidthMm: number;
  openingHeightMm: number;
  slidingSpec?: SlidingSystemSpec;
}): ComputedSlidingGeometry {
  const { acc, module, openingWidthMm, openingHeightMm } = params;
  const spec = params.slidingSpec ?? module.slidingSystem ?? DEFAULT_SLIDING_SYSTEM;
  const geom = calculateSlidingSystemGeometry(
    openingWidthMm,
    openingHeightMm,
    spec,
    module.frontDecorId
  );
  const preset = getSlidingTrackPreset(geom.systemBrand);
  const hasSoftClose = spec.softCloseDampers !== false;

  geom.fields.forEach((cf, idx) => {
    const { fieldSpec, fillHeightMm, fillWidthMm } = cf;
    const isGlassOrMirror =
      fieldSpec.materialType === 'MIRROR_4' ||
      fieldSpec.materialType === 'LACOBEL_4';

    const thicknessMm =
      fieldSpec.materialType === 'BOARD_18'
        ? 18
        : fieldSpec.materialType === 'BOARD_10'
          ? 10
          : 4;

    const materialLabel =
      fieldSpec.materialType === 'MIRROR_4'
        ? 'Tafla lustra 4 mm z folią bezpieczną'
        : fieldSpec.materialType === 'LACOBEL_4'
          ? 'Tafla szkła Lacobel 4 mm z folią bezpieczną'
          : `Wypełnienie z płyty ${thicknessMm} mm`;

    addPart(acc, {
      module,
      symbolSuffix: `PRZ-P${idx + 1}`,
      partName: `${materialLabel} — pole ${idx + 1}/${geom.fields.length} (${geom.doorCount} skrz.)`,
      category: isGlassOrMirror ? 'GLASS_MIRROR' : 'SLIDING_FILL',
      decorId: fieldSpec.decorId,
      thicknessMm,
      lengthFinishedMm: fillHeightMm,
      widthFinishedMm: fillWidthMm,
      quantity: geom.doorCount,
      grainMode: isGlassOrMirror ? 'NONE' : undefined,
      edgeD1Mm: 0,
      edgeD2Mm: 0,
      edgeS1Mm: 0,
      edgeS2Mm: 0,
      notes: `System ${preset.name}; skrzydło zewn. ${geom.leafOuterHeightMm}×${geom.leafOuterWidthMm} mm (zakładka ${spec.handleOverlapWidthMm} mm, odjęcie torów -${spec.trackHeightDeductionMm} mm, rączek -${spec.stileWidthDeductionMm} mm)`,
    });

    if (isGlassOrMirror) {
      addHardware(acc, module, {
        name: 'Uszczelka silikonowa pod szkło / lustro 4 mm do profilu aluminiowego',
        category: 'SLIDING_TRACK',
        unit: 'mb',
        quantity:
          ((2 * (fillHeightMm + fillWidthMm)) / 1000) * geom.doorCount,
        notes: module.code,
      });
    }
  });

  // Complete brand-named Viyar.pl sliding mechanism hardware
  addHardware(acc, module, {
    name: `Szyna górna dwutorowa ${preset.name} [${preset.upperRailSku}]`,
    category: 'SLIDING_TRACK',
    unit: 'mb',
    quantity: geom.openingWidthMm / 1000,
    notes: `${module.code} (światło otworu ${geom.openingWidthMm} mm, strefa toru ${geom.trackZoneDepthMm} mm)`,
  });

  addHardware(acc, module, {
    name: `Szyna dolna dwutorowa ${preset.name} [${preset.lowerRailSku}]`,
    category: 'SLIDING_TRACK',
    unit: 'mb',
    quantity: geom.openingWidthMm / 1000,
    notes: `${module.code} (światło otworu ${geom.openingWidthMm} mm)`,
  });

  addHardware(acc, module, {
    name: `Komplet wózków jezdnych łożyskowanych i prowadników górnych ${preset.name} [${preset.carriageKitSku}]`,
    category: 'SLIDING_TRACK',
    unit: 'kpl.',
    quantity: geom.doorCount,
    notes: module.code,
  });

  if (hasSoftClose) {
    addHardware(acc, module, {
      name: `Amortyzator cichego domyku drzwi przesuwnych ${preset.name} [${preset.damperSku}]`,
      category: 'SLIDING_TRACK',
      unit: 'kpl.',
      quantity: geom.doorCount,
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: `${preset.handleProfileLabel} H=${Math.ceil(geom.leafOuterHeightMm)} mm`,
    category: 'SLIDING_TRACK',
    unit: 'szt.',
    quantity: geom.doorCount * 2,
    notes: module.code,
  });

  addHardware(acc, module, {
    name: `Listwy poziome ramy (górna + dolna) ${preset.name} L=${Math.ceil(geom.fillWidthMm)} mm`,
    category: 'SLIDING_TRACK',
    unit: 'kpl.',
    quantity: geom.doorCount,
    notes: module.code,
  });

  if (geom.muntinCountPerLeaf > 0) {
    addHardware(acc, module, {
      name: `Szpros poziomy aluminiowy łączący wypełnienia ${preset.name}`,
      category: 'SLIDING_TRACK',
      unit: 'szt.',
      quantity: geom.doorCount * geom.muntinCountPerLeaf,
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: 'Szczotka odbojowa i przeciwkurzowa wsuwana do rączek',
    category: 'ACCESSORY',
    unit: 'mb',
    quantity: (geom.doorCount * 2 * geom.leafOuterHeightMm) / 1000,
    notes: module.code,
  });

  return geom;
}
