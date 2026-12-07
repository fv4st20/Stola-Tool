import {
  CabinetModule,
  CorpusJoineryRules,
  PartGrooveSpec,
} from '../types/domain';
import {
  addHardware,
  addPart,
  ModuleCalcAccumulator,
  round1,
} from './partBuilder';

export const SHELF_FRONT_SETBACK_MM = 20;

/**
 * Returns internal depth lost at the back of the carcass when HDF is grooved vs applied.
 * APPLIED: 0 mm (HDF nailed behind carcass depth D)
 * GROOVED: backGrooveSetbackMm + hdfThicknessMm
 */
export function getInternalBackDeductionMm(
  joinery: CorpusJoineryRules
): number {
  if (joinery.backMountMode === 'GROOVED') {
    return joinery.backGrooveSetbackMm + joinery.hdfThicknessMm;
  }
  return 0;
}

/**
 * Builds CNC back-HDF groove descriptor (`PartGrooveSpec`) on inner faces of sides and top/bottom panels
 * whenever `joinery.backMountMode === 'GROOVED'`.
 */
export function buildBackHdfGrooveSpec(
  joinery: CorpusJoineryRules
): PartGrooveSpec | undefined {
  if (joinery.backMountMode !== 'GROOVED') {
    return undefined;
  }
  return {
    face: 'FRONT',
    axis: 'LENGTH',
    offsetFromEdgeMm: joinery.backGrooveSetbackMm,
    widthMm: joinery.hdfThicknessMm + 1,
    depthMm: joinery.backGrooveDepthMm,
  };
}

export interface TrimGenerationOptions {
  leftBodyHeightMm: number;
  rightBodyHeightMm: number;
  totalWidthMm: number;
  isFloorStanding: boolean;
}

/**
 * Generates visible side panels (`Bok widoczny`), wall/ceiling fillers (`Blenda`),
 * and plinth boards (`Cokół`) in `FRONT` category from `module.trims`.
 */
export function generateTrimsAndPlinthParts(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  joinery: CorpusJoineryRules,
  options: TrimGenerationOptions
): void {
  const { trims } = module;
  const frontT = joinery.frontThicknessMm;
  const frontEdge = joinery.frontEdgeMm;

  // Visible side panels (flush with fronts -> depth + frontThicknessMm)
  const visiblePanelDepth = round1(module.depthMm + frontT);
  const kitchenPlinthAdd =
    module.zone === 'KITCHEN' && options.isFloorStanding
      ? Math.max(0, trims.plinthHeightMm)
      : 0;

  if (trims.leftVisiblePanel) {
    const panelH = round1(options.leftBodyHeightMm + kitchenPlinthAdd);
    addPart(acc, {
      module,
      symbolSuffix: 'BW-L',
      partName: 'Bok widoczny lewy (nakładany)',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: frontT,
      lengthFinishedMm: panelH,
      widthFinishedMm: visiblePanelDepth,
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes: 'Płyta frontowa zlicowana z licem frontów',
    });
  }

  if (trims.rightVisiblePanel) {
    const panelH = round1(options.rightBodyHeightMm + kitchenPlinthAdd);
    addPart(acc, {
      module,
      symbolSuffix: 'BW-P',
      partName: 'Bok widoczny prawy (nakładany)',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: frontT,
      lengthFinishedMm: panelH,
      widthFinishedMm: visiblePanelDepth,
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes: 'Płyta frontowa zlicowana z licem frontów',
    });
  }

  // Left / Right / Top Fillers (Blendy przyścienne i podsufitowe)
  if (trims.leftFillerWidthMm > 0) {
    addPart(acc, {
      module,
      symbolSuffix: 'BL-L',
      partName: 'Blenda regulacyjna lewa',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: frontT,
      lengthFinishedMm: round1(options.leftBodyHeightMm),
      widthFinishedMm: round1(trims.leftFillerWidthMm),
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes: 'Blenda przyścienna lewa do docięcia na montażu',
    });
  }

  if (trims.rightFillerWidthMm > 0) {
    addPart(acc, {
      module,
      symbolSuffix: 'BL-P',
      partName: 'Blenda regulacyjna prawa',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: frontT,
      lengthFinishedMm: round1(options.rightBodyHeightMm),
      widthFinishedMm: round1(trims.rightFillerWidthMm),
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes: 'Blenda przyścienna prawa do docięcia na montażu',
    });
  }

  if (trims.topFillerHeightMm > 0) {
    addPart(acc, {
      module,
      symbolSuffix: 'BL-G',
      partName: 'Blenda podsufitowa górna',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: frontT,
      lengthFinishedMm: round1(options.totalWidthMm),
      widthFinishedMm: round1(trims.topFillerHeightMm),
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes: 'Blenda górna maskująca szczelinę pod sufitem',
    });
  }

  // Plinth board (`Cokół`)
  if (
    options.isFloorStanding &&
    trims.includePlinthBoard &&
    trims.plinthHeightMm > 0
  ) {
    addPart(acc, {
      module,
      symbolSuffix: 'COK',
      partName: 'Cokół dolny',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: frontT,
      lengthFinishedMm: round1(options.totalWidthMm),
      widthFinishedMm: round1(trims.plinthHeightMm),
      edgeD1Mm: frontEdge,
      edgeD2Mm: frontEdge,
      edgeS1Mm: frontEdge,
      edgeS2Mm: frontEdge,
      notes:
        module.zone === 'KITCHEN'
          ? 'Cokół podszafkowy + uszczelka dolna przeciwwilgociowa'
          : 'Cokół pod szafę wnękową',
    });

    if (module.zone === 'KITCHEN') {
      addHardware(acc, module, {
        name: 'Uszczelka cokołowa silikonowa bezbarwna',
        category: 'ACCESSORY',
        unit: 'mb',
        quantity: options.totalWidthMm / 1000,
        notes: module.code,
      });
    }
  }
}

/**
 * Generates HDF back panel (APPLIED -2mm per edge => (H-4)x(W-4), or GROOVED into nut).
 */
export function addRectangularHdfBack(params: {
  acc: ModuleCalcAccumulator;
  module: CabinetModule;
  joinery: CorpusJoineryRules;
  widthMm: number;
  heightMm: number;
  hasFullTopPanel: boolean;
  symbolSuffix?: string;
  partName?: string;
  extraNotes?: string;
}): void {
  const {
    acc,
    module,
    joinery,
    widthMm,
    heightMm,
    hasFullTopPanel,
    symbolSuffix = 'HDF',
    partName = 'Plecy HDF',
    extraNotes = '',
  } = params;

  const T = joinery.corpusThicknessMm;
  let hdfLength: number;
  let hdfWidth: number;
  let modeNote: string;

  if (joinery.backMountMode === 'APPLIED') {
    // -2 mm per edge => (H - 4) x (W - 4)
    hdfLength = Math.max(20, heightMm - 4);
    hdfWidth = Math.max(20, widthMm - 4);
    modeNote = 'Plecy nakładane (-2 mm od krawędzi zewnętrznych)';
  } else {
    const g = joinery.backGrooveDepthMm;
    hdfWidth = Math.max(20, widthMm - 2 * T + 2 * g - 2);
    hdfLength = hasFullTopPanel
      ? Math.max(20, heightMm - 2 * T + 2 * g - 2)
      : Math.max(20, heightMm - T + g - 2);
    modeNote = `Plecy wpuszczane w nut (gł. nutu ${g} mm, odsadzenie ${joinery.backGrooveSetbackMm} mm)`;
  }

  const combinedNote = extraNotes ? `${modeNote}; ${extraNotes}` : modeNote;

  addPart(acc, {
    module,
    symbolSuffix,
    partName,
    category: 'HDF',
    decorId: 'HDF_RAW',
    thicknessMm: joinery.hdfThicknessMm,
    lengthFinishedMm: hdfLength,
    widthFinishedMm: hdfWidth,
    grainMode: 'NONE',
    edgeD1Mm: 0,
    edgeD2Mm: 0,
    edgeS1Mm: 0,
    edgeS2Mm: 0,
    notes: combinedNote,
  });
}

/**
 * Generates L-shaped corner base cabinet carcass (`BASE_CORNER_L`).
 */
function generateCornerLCarcass(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  joinery: CorpusJoineryRules
): void {
  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const W1 = module.widthMm;
  const W2 = Math.max(module.depthMm + 200, module.secondaryWidthMm ?? 900);
  const H = module.heightMm;
  const D = module.depthMm;
  const backDed = getInternalBackDeductionMm(joinery);

  const isBottomThrough = joinery.assemblyMode === 'BOTTOM_THROUGH';
  const sideH = isBottomThrough ? H - T : H;
  const hdfGroove = buildBackHdfGrooveSpec(joinery);

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-L',
    partName: 'Bok skrajny lewy (ramię A)',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: edge,
    groove: hdfGroove,
    notes: isBottomThrough ? 'Bok stojący na wieńcu dolnym' : 'Bok przelotowy',
  });

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-P',
    partName: 'Bok skrajny prawy (ramię B)',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: edge,
    groove: hdfGroove,
    notes: isBottomThrough ? 'Bok stojący na wieńcu dolnym' : 'Bok przelotowy',
  });

  // Rear corner vertical support stile
  addPart(acc, {
    module,
    symbolSuffix: 'SLUP-TYL',
    partName: 'Słupek narożny tylny spinający L',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: H - 2 * T,
    widthFinishedMm: 100,
    edgeD1Mm: edge,
    notes: 'Spinanie pleców w narożniku wewnętrznym',
  });

  // L-Bottom split into Main Arm A + Extension Arm B
  const bottomMainW = isBottomThrough ? W1 : W1 - T;
  const bottomExtW = Math.max(120, isBottomThrough ? W2 - D : W2 - D - T);

  addPart(acc, {
    module,
    symbolSuffix: 'WD-A',
    partName: 'Wieniec dolny (ramię główne A)',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: bottomMainW,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: isBottomThrough ? edge : 0,
    groove: hdfGroove,
    notes: ' Część A wieńca dolnego szafki L',
  });

  addPart(acc, {
    module,
    symbolSuffix: 'WD-B',
    partName: 'Wieniec dolny (dostawka L ramię B)',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: bottomExtW,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS2Mm: isBottomThrough ? edge : 0,
    groove: hdfGroove,
    notes: 'Łączony mimośrodowo z wieńcem A',
  });

  // Top of L-corner cabinet (full top or stretchers)
  const topMainW = W1 - T;
  const topExtW = Math.max(120, W2 - D - T);

  if (joinery.baseTopMode === 'FULL_TOP') {
    addPart(acc, {
      module,
      symbolSuffix: 'WG-A',
      partName: 'Wieniec górny (ramię główne A)',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: topMainW,
      widthFinishedMm: D - backDed,
      edgeD1Mm: edge,
    });
    addPart(acc, {
      module,
      symbolSuffix: 'WG-B',
      partName: 'Wieniec górny (dostawka L ramię B)',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: topExtW,
      widthFinishedMm: D - backDed,
      edgeD1Mm: edge,
    });
  } else {
    addPart(acc, {
      module,
      symbolSuffix: 'TR-A',
      partName: 'Trawers górny ramienia A',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: topMainW,
      widthFinishedMm: 100,
      quantity: 2,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
    });
    addPart(acc, {
      module,
      symbolSuffix: 'TR-B',
      partName: 'Trawers górny ramienia B',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: topExtW,
      widthFinishedMm: 100,
      quantity: 2,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
    });
  }

  // Adjustable L-shelves
  if (module.shelfCount > 0) {
    const shelfDepth = Math.max(100, D - SHELF_FRONT_SETBACK_MM - backDed);
    addPart(acc, {
      module,
      symbolSuffix: 'POL-A',
      partName: 'Półka narożna (ramię A)',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: topMainW - 2,
      widthFinishedMm: shelfDepth,
      quantity: module.shelfCount,
      edgeD1Mm: edge,
      notes:
        backDed > 0
          ? `Skrócona o ${backDed} mm pod plecy w nucie`
          : 'Półka nastawna L',
    });
    addPart(acc, {
      module,
      symbolSuffix: 'POL-B',
      partName: 'Półka narożna (dostawka B)',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: Math.max(100, W2 - shelfDepth - T - 2),
      widthFinishedMm: shelfDepth,
      quantity: module.shelfCount,
      edgeD1Mm: edge,
    });

    addHardware(acc, module, {
      name: 'Podpórka półki Ø5 mm niklowana',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: module.shelfCount * 8,
      notes: module.code,
    });
  }

  // Two HDF backs for arms A & B
  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: W1,
    heightMm: H,
    hasFullTopPanel: joinery.baseTopMode === 'FULL_TOP',
    symbolSuffix: 'HDF-A',
    partName: 'Plecy HDF (ramię A)',
  });
  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: Math.max(200, W2 - D + T),
    heightMm: H,
    hasFullTopPanel: joinery.baseTopMode === 'FULL_TOP',
    symbolSuffix: 'HDF-B',
    partName: 'Plecy HDF (ramię B)',
  });

  // Corner legs (6 pcs for L-corner stability)
  if (module.trims.plinthHeightMm > 0) {
    addHardware(acc, module, {
      name: `Nóżka kuchenna regulowana H=${module.trims.plinthHeightMm} mm`,
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: 6,
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: 'Złącze mimośrodowe / Konfirmat 7×50 mm',
    category: 'ACCESSORY',
    unit: 'szt.',
    quantity: 20,
    notes: module.code,
  });

  generateTrimsAndPlinthParts(acc, module, joinery, {
    leftBodyHeightMm: H,
    rightBodyHeightMm: H,
    totalWidthMm: W1 + Math.max(0, W2 - D),
    isFloorStanding: true,
  });
}

/**
 * Generates standard kitchen carcass (BASE_*, WALL_*, TALL_*) + HDF back + trims/plinth.
 * Explicitly skips carcass & HDF when `module.kind === 'BASE_DISHWASHER'`.
 */
export function generateKitchenCarcassAndTrims(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  joinery: CorpusJoineryRules
): void {
  const isWall =
    module.kind === 'WALL_DOORS' ||
    module.kind === 'WALL_FLAP_SINGLE' ||
    module.kind === 'WALL_FLAP_BIFOLD';

  // STRICT INVARIANT: Built-in dishwasher has ZERO carcass and ZERO HDF!
  if (module.kind === 'BASE_DISHWASHER') {
    generateTrimsAndPlinthParts(acc, module, joinery, {
      leftBodyHeightMm: module.heightMm,
      rightBodyHeightMm: module.heightMm,
      totalWidthMm: module.widthMm,
      isFloorStanding: true,
    });
    return;
  }

  if (module.kind === 'BASE_CORNER_L') {
    generateCornerLCarcass(acc, module, joinery);
    return;
  }

  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const W = module.widthMm;
  const H = module.heightMm;
  const D = module.depthMm;
  const innerW = Math.max(60, W - 2 * T);
  const backDed = getInternalBackDeductionMm(joinery);
  const grooveNote =
    joinery.backMountMode === 'GROOVED'
      ? `Nut pod HDF: gł. ${joinery.backGrooveDepthMm} mm, odsadzenie ${joinery.backGrooveSetbackMm} mm`
      : '';

  const isBase =
    module.kind === 'BASE_DOORS' ||
    module.kind === 'BASE_DRAWERS' ||
    module.kind === 'BASE_SINK' ||
    module.kind === 'BASE_OVEN' ||
    module.kind === 'BASE_CORNER_BLIND';

  const isBottomThrough = joinery.assemblyMode === 'BOTTOM_THROUGH';
  const sideHeight = isBottomThrough ? H - T : H;
  const hdfGroove = buildBackHdfGrooveSpec(joinery);

  // 1. Left & Right Carcass Sides
  addPart(acc, {
    module,
    symbolSuffix: 'BOK-L',
    partName: 'Bok korpusu lewy',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideHeight,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: isBottomThrough ? 0 : edge,
    groove: hdfGroove,
    notes: [
      isBottomThrough ? 'Bok stojący na wieńcu dolnym' : 'Bok przelotowy',
      grooveNote,
    ]
      .filter(Boolean)
      .join('; '),
  });

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-P',
    partName: 'Bok korpusu prawy',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideHeight,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: isBottomThrough ? 0 : edge,
    groove: hdfGroove,
    notes: [
      isBottomThrough ? 'Bok stojący na wieńcu dolnym' : 'Bok przelotowy',
      grooveNote,
    ]
      .filter(Boolean)
      .join('; '),
  });

  // 2. Bottom Panel (`Wieniec dolny`)
  const bottomWidth = isBottomThrough ? W : innerW;
  addPart(acc, {
    module,
    symbolSuffix: 'WD',
    partName: 'Wieniec dolny',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: bottomWidth,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: isBottomThrough ? edge : 0,
    edgeS2Mm: isBottomThrough ? edge : 0,
    groove: hdfGroove,
    notes: [
      isBottomThrough ? 'Wieniec dolny przelotowy pod bokami' : 'Wieniec wpuszczany między boki',
      grooveNote,
    ]
      .filter(Boolean)
      .join('; '),
  });

  // 3. Top Construction: `STRETCHERS_100MM` vs `FULL_TOP`
  const useStretchers =
    module.kind === 'BASE_SINK' ||
    (isBase && joinery.baseTopMode === 'STRETCHERS_100MM');

  if (useStretchers) {
    const isSink = module.kind === 'BASE_SINK';
    const isGolaL = module.handleSystem === 'GOLA_L_C';

    addPart(acc, {
      module,
      symbolSuffix: 'TR-P',
      partName: isSink
        ? 'Trawers przedni pionowy (pod zlew)'
        : 'Trawers górny przedni',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: 100,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes: isSink
        ? 'Montowany pionowo pod komorą zlewozmywaka'
        : isGolaL
          ? 'Cofnięty / pionowy pod profil Gola L'
          : 'Trawers poziomy pod blat',
    });

    addPart(acc, {
      module,
      symbolSuffix: 'TR-T',
      partName: isSink ? 'Trawers tylny (pod zlew)' : 'Trawers górny tylny',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: 100,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes:
        backDed > 0
          ? `Montowany przed nutem HDF (odsadzenie ${backDed} mm od tyłu)`
          : 'Trawers górny tylny',
    });
  } else {
    // Full Top Panel (`Wieniec górny`)
    addPart(acc, {
      module,
      symbolSuffix: 'WG',
      partName: 'Wieniec górny',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: D,
      edgeD1Mm: edge,
      groove: hdfGroove,
      notes: grooveNote || 'Wieniec górny pełny',
    });
  }

  // 4. Module-specific Structural Shelves / Posts
  const structuralDepth = Math.max(100, D - backDed);

  if (module.kind === 'BASE_OVEN') {
    addPart(acc, {
      module,
      symbolSuffix: 'WS-PK',
      partName: 'Wieniec konstrukcyjny pod piekarnik',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: structuralDepth,
      edgeD1Mm: edge,
      notes: `Pod piekarnik do zabudowy (nisza ${module.ovenHeightMm ?? 595} mm)`,
    });
  } else if (module.kind === 'BASE_CORNER_BLIND') {
    addPart(acc, {
      module,
      symbolSuffix: 'SLUP-SL',
      partName: 'Listwa pionowa korpusu części ślepej',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: H - 2 * T,
      widthFinishedMm: 100,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes: 'Słupek środkowy pod blendę narożną i odbojnik frontu',
    });
  } else if (module.kind === 'TALL_FRIDGE') {
    const ventDepth = Math.max(100, structuralDepth - 50); // 50mm rear ventilation channel
    addPart(acc, {
      module,
      symbolSuffix: 'WS-LOD',
      partName: 'Wieniec konstrukcyjny nad chłodziarką (wentylacyjny)',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: ventDepth,
      edgeD1Mm: edge,
      notes: 'Podcięcie tylne 50 mm na ciąg wentylacyjny lodówki',
    });
    addHardware(acc, module, {
      name: 'Kratka wentylacyjna aluminiowa w cokół pod lodówkę',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: 1,
      notes: module.code,
    });
  } else if (module.kind === 'TALL_OVEN_MICRO') {
    const applianceShelfDepth = Math.max(100, structuralDepth - 35); // rear air channel
    addPart(acc, {
      module,
      symbolSuffix: 'WS-AGD',
      partName: 'Wieniec konstrukcyjny pod piekarnik i mikrofalę',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: applianceShelfDepth,
      quantity: 3,
      edgeD1Mm: edge,
      notes: '3 wieńce stałe: pod piekarnik, pod mikrofalę oraz nad mikrofalą (kanał wentylacyjny 35 mm)',
    });
  } else if (module.kind === 'TALL_PANTRY') {
    addPart(acc, {
      module,
      symbolSuffix: 'WS-SR',
      partName: 'Wieniec środkowy usztywniający słupka',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: structuralDepth,
      edgeD1Mm: edge,
      notes: 'Wieniec stały w połowie wysokości słupka',
    });
  }

  // 5. Adjustable Internal Shelves (`Półka nastawna`)
  const supportsShelves =
    module.kind !== 'BASE_SINK' &&
    module.kind !== 'BASE_DRAWERS' &&
    module.kind !== 'BASE_OVEN';

  if (supportsShelves && module.shelfCount > 0) {
    const shelfWidth = Math.max(60, innerW - 2);
    const shelfDepth = Math.max(
      80,
      D - SHELF_FRONT_SETBACK_MM - backDed
    );

    addPart(acc, {
      module,
      symbolSuffix: 'POL',
      partName: 'Półka nastawna',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: shelfWidth,
      widthFinishedMm: shelfDepth,
      quantity: module.shelfCount,
      edgeD1Mm: edge,
      notes:
        backDed > 0
          ? `Cofnięcie przód ${SHELF_FRONT_SETBACK_MM} mm + skrócenie tył ${backDed} mm pod nut HDF`
          : `Cofnięcie od frontu ${SHELF_FRONT_SETBACK_MM} mm`,
    });

    addHardware(acc, module, {
      name: 'Podpórka półki Ø5 mm niklowana',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: module.shelfCount * 4,
      notes: module.code,
    });
  }

  // 6. HDF Back Panel
  const extraBackNote =
    module.kind === 'BASE_SINK'
      ? 'Wycięcie otworów pod syfon i przyłącza wod.-kan.'
      : module.kind === 'BASE_OVEN' ||
          module.kind === 'TALL_OVEN_MICRO' ||
          module.kind === 'TALL_FRIDGE'
        ? 'Strefa za sprzętem AGD wycięta pod wentylację'
        : '';

  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: W,
    heightMm: H,
    hasFullTopPanel: !useStretchers,
    extraNotes: extraBackNote,
  });

  // 7. Standard Carcass Hardware (legs / wall hangers / connectors)
  if (isWall) {
    addHardware(acc, module, {
      name: 'Zawieszka szafki górnej regulowana + listwa montażowa',
      category: 'ACCESSORY',
      unit: 'kpl.',
      quantity: 1,
      notes: module.code,
    });
  } else if (module.trims.plinthHeightMm > 0) {
    const legQty = W > 850 ? 6 : 4;
    addHardware(acc, module, {
      name: `Nóżka kuchenna regulowana H=${module.trims.plinthHeightMm} mm`,
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: legQty,
      notes: module.code,
    });
  }

  addHardware(acc, module, {
    name: 'Złącze mimośrodowe / Konfirmat 7×50 mm',
    category: 'ACCESSORY',
    unit: 'szt.',
    quantity: isWall ? 8 : 12,
    notes: module.code,
  });

  // 8. Visible Panels, Fillers, and Plinth
  const dropExtension =
    isWall && module.handleSystem === 'DROP_FRONT_WALL'
      ? Math.max(0, module.dropFrontWallMm ?? 18)
      : 0;

  generateTrimsAndPlinthParts(acc, module, joinery, {
    leftBodyHeightMm: H + dropExtension,
    rightBodyHeightMm: H + dropExtension,
    totalWidthMm: W,
    isFloorStanding: !isWall,
  });
}
