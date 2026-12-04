import {
  CabinetModule,
  SlidingDoorFieldSpec,
  SlidingSystemSpec,
} from '../types/domain';
import {
  addHardware,
  addPart,
  ModuleCalcAccumulator,
  round1,
} from './partBuilder';

export const SLIDING_TRACK_DEPTH_RESERVE_MM = 100;

export interface ComputedSlidingField {
  fieldSpec: SlidingDoorFieldSpec;
  fillHeightMm: number;
  fillWidthMm: number;
}

export interface ComputedSlidingGeometry {
  doorCount: number;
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
  handleOverlapWidthMm: 28,
  trackHeightDeductionMm: 40,
  stileWidthDeductionMm: 36,
  muntinGapMm: 8,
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
    openingWidthMm: round1(safeOpenW),
    openingHeightMm: round1(safeOpenH),
    leafOuterWidthMm,
    leafOuterHeightMm,
    fillWidthMm,
    muntinCountPerLeaf,
    fields: computedFields,
  };
}

/**
 * Generates fill panels (`SLIDING_FILL` & `GLASS_MIRROR`) and aluminium sliding hardware.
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
      notes: `Skrzydło zewn. ${geom.leafOuterHeightMm}×${geom.leafOuterWidthMm} mm (zakładka ${spec.handleOverlapWidthMm} mm, odjęcie torów -${spec.trackHeightDeductionMm} mm, rączek -${spec.stileWidthDeductionMm} mm)`,
    });

    if (isGlassOrMirror) {
      addHardware(acc, module, {
        name: 'Uszczelka gumowa pod szkło / lustro 4 mm do profilu aluminiowego',
        category: 'SLIDING_TRACK',
        unit: 'mb',
        quantity:
          ((2 * (fillHeightMm + fillWidthMm)) / 1000) * geom.doorCount,
        notes: module.code,
      });
    }
  });

  // Aluminium tracks, vertical stiles, rollers, muntins, dust brushes
  addHardware(acc, module, {
    name: 'Tor aluminiowy górny + dolny dwutorowy do drzwi przesuwnych',
    category: 'SLIDING_TRACK',
    unit: 'mb',
    quantity: geom.openingWidthMm / 1000,
    notes: `${module.code} (światło otworu ${geom.openingWidthMm} mm)`,
  });

  addHardware(acc, module, {
    name: `Rączka pionowa aluminiowa drzwi przesuwnych H=${Math.ceil(geom.leafOuterHeightMm)} mm`,
    category: 'SLIDING_TRACK',
    unit: 'szt.',
    quantity: geom.doorCount * 2,
    notes: module.code,
  });

  addHardware(acc, module, {
    name: 'Zestaw wózków dolnych łożyskowanych i prowadników górnych z dociągiem',
    category: 'SLIDING_TRACK',
    unit: 'kpl.',
    quantity: geom.doorCount,
    notes: module.code,
  });

  if (geom.muntinCountPerLeaf > 0) {
    addHardware(acc, module, {
      name: 'Szpros poziomy aluminiowy łączący pola drzwi przesuwnych',
      category: 'SLIDING_TRACK',
      unit: 'szt.',
      quantity: geom.doorCount * geom.muntinCountPerLeaf,
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: 'Szczotka odbojowa i przeciwkurzowa wsuwana',
    category: 'ACCESSORY',
    unit: 'mb',
    quantity: (geom.doorCount * 2 * geom.leafOuterHeightMm) / 1000,
    notes: module.code,
  });

  return geom;
}
