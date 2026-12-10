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
 * Generates L-shaped corner carcass (`BASE_CORNER_L` or `WALL_CORNER_L`).
 */
function generateCornerLCarcass(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  joinery: CorpusJoineryRules,
  isWallCorner: boolean
): void {
  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const W1 = module.widthMm;
  const W2 = Math.max(
    module.depthMm + 180,
    module.secondaryWidthMm ?? (isWallCorner ? 600 : 900)
  );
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

  const bottomMainW = isBottomThrough ? W1 : W1 - T;
  const bottomExtW = Math.max(100, isBottomThrough ? W2 - D : W2 - D - T);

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
    notes: 'Część A wieńca dolnego szafki L',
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

  const topMainW = W1 - T;
  const topExtW = Math.max(100, W2 - D - T);
  const useFullTop = isWallCorner || joinery.baseTopMode === 'FULL_TOP';

  if (useFullTop) {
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
      groove: hdfGroove,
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
      groove: hdfGroove,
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
      lengthFinishedMm: Math.max(80, W2 - shelfDepth - T - 2),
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

  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: W1,
    heightMm: H,
    hasFullTopPanel: useFullTop,
    symbolSuffix: 'HDF-A',
    partName: 'Plecy HDF (ramię A)',
  });
  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: Math.max(160, W2 - D + T),
    heightMm: H,
    hasFullTopPanel: useFullTop,
    symbolSuffix: 'HDF-B',
    partName: 'Plecy HDF (ramię B)',
  });

  if (isWallCorner) {
    addHardware(acc, module, {
      name: 'Zawieszka szafki górnej regulowana + listwa montażowa',
      category: 'ACCESSORY',
      unit: 'kpl.',
      quantity: 2,
      notes: module.code,
    });
  } else if (module.trims.plinthHeightMm > 0) {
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

  const dropExt =
    isWallCorner && module.handleSystem === 'DROP_FRONT_WALL'
      ? Math.max(0, module.dropFrontWallMm ?? 18)
      : 0;

  generateTrimsAndPlinthParts(acc, module, joinery, {
    leftBodyHeightMm: H + dropExt,
    rightBodyHeightMm: H + dropExt,
    totalWidthMm: W1 + Math.max(0, W2 - D),
    isFloorStanding: !isWallCorner,
  });
}

/**
 * Generates pentagonal 45° diagonal upper corner carcass (`WALL_CORNER_DIAG45`).
 */
function generateWallCornerDiag45Carcass(
  acc: ModuleCalcAccumulator,
  module: CabinetModule,
  joinery: CorpusJoineryRules
): void {
  const T = joinery.corpusThicknessMm;
  const edge = joinery.corpusEdgeMm;
  const W1 = module.widthMm;
  const W2 = module.secondaryWidthMm ?? module.widthMm;
  const H = module.heightMm;
  const D = module.depthMm;
  const isBottomThrough = joinery.assemblyMode === 'BOTTOM_THROUGH';
  const sideH = isBottomThrough ? H - T : H;

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-L',
    partName: 'Bok lewy narożnika 45°',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: edge,
    notes: 'Krawędź przednia ukosowana pod front diagonalny 45°',
  });

  addPart(acc, {
    module,
    symbolSuffix: 'BOK-P',
    partName: 'Bok prawy narożnika 45°',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideH,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeS1Mm: edge,
    edgeS2Mm: edge,
    notes: 'Krawędź przednia ukosowana pod front diagonalny 45°',
  });

  const diagEdgeLen = round1(Math.hypot(Math.max(80, W1 - D), Math.max(80, W2 - D)));
  const topBottomSpan1 = isBottomThrough ? W1 : W1 - T;
  const topBottomSpan2 = isBottomThrough ? W2 : W2 - T;

  addPart(acc, {
    module,
    symbolSuffix: 'WD-45',
    partName: 'Wieniec dolny pięciokątny (ścięty 45°)',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: topBottomSpan1,
    widthFinishedMm: topBottomSpan2,
    edgeD1Mm: edge,
    notes: `Formatka bazowa ścięta w narożu o 45° (dł. krawędzi frontowej ${diagEdgeLen} mm)`,
  });

  addPart(acc, {
    module,
    symbolSuffix: 'WG-45',
    partName: 'Wieniec górny pięciokątny (ścięty 45°)',
    category: 'CORPUS',
    decorId: module.corpusDecorId,
    thicknessMm: T,
    lengthFinishedMm: W1 - T,
    widthFinishedMm: W2 - T,
    edgeD1Mm: edge,
    notes: `Formatka bazowa ścięta w narożu o 45° (dł. krawędzi frontowej ${diagEdgeLen} mm)`,
  });

  if (module.shelfCount > 0) {
    addPart(acc, {
      module,
      symbolSuffix: 'POL-45',
      partName: 'Półka narożna pięciokątna 45°',
      category: 'CORPUS',
      decorId: module.corpusDecorId,
      thicknessMm: T,
      lengthFinishedMm: Math.max(120, W1 - T - 15),
      widthFinishedMm: Math.max(120, W2 - T - 15),
      quantity: module.shelfCount,
      edgeD1Mm: edge,
      notes: 'Półka pięciokątna z cofnięciem frontowym 20 mm od linii 45°',
    });

    addHardware(acc, module, {
      name: 'Podpórka półki Ø5 mm niklowana',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: module.shelfCount * 5,
      notes: module.code,
    });
  }

  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: W1,
    heightMm: H,
    hasFullTopPanel: true,
    symbolSuffix: 'HDF-L',
    partName: 'Plecy HDF lewe narożnika 45°',
  });

  addRectangularHdfBack({
    acc,
    module,
    joinery,
    widthMm: Math.max(100, W2 - T),
    heightMm: H,
    hasFullTopPanel: true,
    symbolSuffix: 'HDF-P',
    partName: 'Plecy HDF prawe narożnika 45°',
  });

  addHardware(acc, module, {
    name: 'Zawieszka szafki górnej regulowana + listwa montażowa',
    category: 'ACCESSORY',
    unit: 'kpl.',
    quantity: 2,
    notes: module.code,
  });

  addHardware(acc, module, {
    name: 'Złącze mimośrodowe / Konfirmat 7×50 mm',
    category: 'ACCESSORY',
    unit: 'szt.',
    quantity: 16,
    notes: module.code,
  });
}

/**
 * Generates standard & V3 specialized kitchen carcasses (`BASE_*`, `WALL_*`, `TALL_*`) + HDF/visible backs + trims/plinth.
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
    module.kind === 'WALL_FLAP_BIFOLD' ||
    module.kind === 'WALL_CARGO' ||
    module.kind === 'WALL_HOOD_INSERT' ||
    module.kind === 'WALL_DISH_DRYER' ||
    module.kind === 'WALL_CORNER_L' ||
    module.kind === 'WALL_CORNER_DIAG45' ||
    module.kind === 'WALL_VITRINE_GLASS' ||
    module.kind === 'WALL_MEZZANINE';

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
    generateCornerLCarcass(acc, module, joinery, false);
    return;
  }

  if (module.kind === 'WALL_CORNER_L') {
    generateCornerLCarcass(acc, module, joinery, true);
    return;
  }

  if (module.kind === 'WALL_CORNER_DIAG45') {
    generateWallCornerDiag45Carcass(acc, module, joinery);
    return;
  }

  // Open decorative wine/bookcase cabinet (`BASE_OPEN_WINE`) uses `frontDecorId` on exposed boards
  const isOpenDecorative = module.kind === 'BASE_OPEN_WINE';
  const carcassDecorId = isOpenDecorative
    ? module.frontDecorId
    : module.corpusDecorId;

  const T = isOpenDecorative ? joinery.frontThicknessMm : joinery.corpusThicknessMm;
  const edge = isOpenDecorative ? joinery.frontEdgeMm : joinery.corpusEdgeMm;
  const W = module.widthMm;
  const H = module.heightMm;
  const D = module.depthMm;
  const innerW = Math.max(60, W - 2 * T);
  const isIsland = module.kind === 'BASE_ISLAND';
  const backDed =
    isIsland || isOpenDecorative ? 0 : getInternalBackDeductionMm(joinery);
  const grooveNote =
    !isIsland && !isOpenDecorative && joinery.backMountMode === 'GROOVED'
      ? `Nut pod HDF: gł. ${joinery.backGrooveDepthMm} mm, odsadzenie ${joinery.backGrooveSetbackMm} mm`
      : '';

  const isBase =
    module.kind === 'BASE_DOORS' ||
    module.kind === 'BASE_DRAWERS' ||
    module.kind === 'BASE_SINK' ||
    module.kind === 'BASE_OVEN' ||
    module.kind === 'BASE_CORNER_BLIND' ||
    module.kind === 'BASE_CARGO' ||
    module.kind === 'BASE_INDUCTION_DRAWERS' ||
    module.kind === 'BASE_CORNER_MAGIC' ||
    module.kind === 'BASE_WASTE_SORTER' ||
    module.kind === 'BASE_OPEN_WINE' ||
    module.kind === 'BASE_ISLAND';

  const isBottomThrough = joinery.assemblyMode === 'BOTTOM_THROUGH';
  const sideHeight = isBottomThrough ? H - T : H;
  const hdfGroove =
    isIsland || isOpenDecorative ? undefined : buildBackHdfGrooveSpec(joinery);

  // 1. Left & Right Carcass Sides
  addPart(acc, {
    module,
    symbolSuffix: 'BOK-L',
    partName: isOpenDecorative
      ? 'Bok widoczny regału otwartego lewy'
      : 'Bok korpusu lewy',
    category: 'CORPUS',
    decorId: carcassDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideHeight,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeD2Mm: isIsland ? edge : 0,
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
    partName: isOpenDecorative
      ? 'Bok widoczny regału otwartego prawy'
      : 'Bok korpusu prawy',
    category: 'CORPUS',
    decorId: carcassDecorId,
    thicknessMm: T,
    lengthFinishedMm: sideHeight,
    widthFinishedMm: D,
    edgeD1Mm: edge,
    edgeD2Mm: isIsland ? edge : 0,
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

  // 2. Bottom Construction (`WALL_DISH_DRYER` uses open vented rails; `WALL_HOOD_INSERT` uses elevated hood panel)
  const bottomWidth = isBottomThrough ? W : innerW;
  if (module.kind === 'WALL_DISH_DRYER') {
    addPart(acc, {
      module,
      symbolSuffix: 'LD-OC',
      partName: 'Listwa dolna pod ociekarkę (otwarte dno wentylacyjne)',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: 65,
      quantity: 2,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes: 'Brak pełnego dna — 2 listwy spinające pod tackę ociekarki INOX (swobodna wentylacja)',
    });
  } else if (module.kind === 'WALL_HOOD_INSERT') {
    const hoodElev = Math.max(0, module.hoodElevationMm ?? 60);
    addPart(acc, {
      module,
      symbolSuffix: 'WD-OKAP',
      partName: 'Wieniec dolny pod wkład okapu (z wycięciem CNC)',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: Math.max(100, D - backDed),
      edgeD1Mm: edge,
      groove: hdfGroove,
      notes: `Podniesiony o +${hoodElev} mm od dołu boków + wycięcie pod wkład okapu podszafkowego`,
    });
  } else {
    addPart(acc, {
      module,
      symbolSuffix: 'WD',
      partName: 'Wieniec dolny',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: bottomWidth,
      widthFinishedMm: D,
      edgeD1Mm: edge,
      edgeS1Mm: isBottomThrough ? edge : 0,
      edgeS2Mm: isBottomThrough ? edge : 0,
      groove: hdfGroove,
      notes: [
        isBottomThrough
          ? 'Wieniec dolny przelotowy pod bokami'
          : 'Wieniec wpuszczany między boki',
        grooveNote,
      ]
        .filter(Boolean)
        .join('; '),
    });
  }

  // 3. Top Construction: `STRETCHERS_100MM` vs `FULL_TOP`
  const useStretchers =
    module.kind === 'BASE_SINK' ||
    module.kind === 'BASE_INDUCTION_DRAWERS' ||
    (isBase &&
      !isOpenDecorative &&
      joinery.baseTopMode === 'STRETCHERS_100MM');

  if (useStretchers) {
    const isSink = module.kind === 'BASE_SINK';
    const isInduction = module.kind === 'BASE_INDUCTION_DRAWERS';
    const isGolaL = module.handleSystem === 'GOLA_L_C';

    addPart(acc, {
      module,
      symbolSuffix: 'TR-P',
      partName: isSink
        ? 'Trawers przedni pionowy (pod zlew)'
        : isInduction
          ? 'Trawers przedni wentylacyjny (pod płytę indukcyjną)'
          : 'Trawers górny przedni',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: isInduction ? 70 : 100,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes: isSink
        ? 'Montowany pionowo pod komorą zlewozmywaka'
        : isInduction
          ? 'Pionowa blenda wentylacyjna 70 mm zapewniająca szczelinę chłodzenia indukcji'
          : isGolaL
            ? 'Cofnięty / pionowy pod profil Gola L'
            : 'Trawers poziomy pod blat',
    });

    addPart(acc, {
      module,
      symbolSuffix: 'TR-T',
      partName: isSink
        ? 'Trawers tylny (pod zlew)'
        : isInduction
          ? 'Trawers tylny pod płytę indukcyjną'
          : 'Trawers górny tylny',
      category: 'CORPUS',
      decorId: carcassDecorId,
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
    addPart(acc, {
      module,
      symbolSuffix: 'WG',
      partName: 'Wieniec górny',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: D,
      edgeD1Mm: edge,
      groove: hdfGroove,
      notes:
        module.kind === 'WALL_HOOD_INSERT'
          ? 'Wycięcie Ø160 mm pod rurę wyrzutową okapu'
          : grooveNote || 'Wieniec górny pełny',
    });
  }

  // 4. Module-specific Structural Shelves / Thermal Shields / Posts / Glass Shelves
  const structuralDepth = Math.max(100, D - backDed);

  if (module.kind === 'BASE_INDUCTION_DRAWERS') {
    addPart(acc, {
      module,
      symbolSuffix: 'OSL-IND',
      partName: 'Półka osłonowa termiczna pod płytę indukcyjną',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: Math.max(120, structuralDepth - 45),
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes: 'Przegroda separująca elektronikę indukcji od górnej szuflady (szczelina kablowa 45 mm z tyłu)',
    });
  } else if (module.kind === 'BASE_OVEN') {
    addPart(acc, {
      module,
      symbolSuffix: 'WS-PK',
      partName: 'Wieniec konstrukcyjny pod piekarnik',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: structuralDepth,
      edgeD1Mm: edge,
      notes: `Pod piekarnik do zabudowy (nisza ${module.ovenHeightMm ?? 595} mm)`,
    });
  } else if (
    module.kind === 'BASE_CORNER_BLIND' ||
    module.kind === 'BASE_CORNER_MAGIC'
  ) {
    addPart(acc, {
      module,
      symbolSuffix: 'SLUP-SL',
      partName:
        module.kind === 'BASE_CORNER_MAGIC'
          ? 'Listwa pionowa korpusu pod system Magic Corner'
          : 'Listwa pionowa korpusu części ślepej',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: H - 2 * T,
      widthFinishedMm: 100,
      edgeD1Mm: edge,
      edgeD2Mm: edge,
      notes: 'Słupek środkowy pod blendę narożną i odbojnik frontu',
    });
  } else if (module.kind === 'TALL_FRIDGE') {
    const ventDepth = Math.max(100, structuralDepth - 50);
    addPart(acc, {
      module,
      symbolSuffix: 'WS-LOD',
      partName: 'Wieniec konstrukcyjny nad chłodziarką (wentylacyjny)',
      category: 'CORPUS',
      decorId: carcassDecorId,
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
    const applianceShelfDepth = Math.max(100, structuralDepth - 35);
    addPart(acc, {
      module,
      symbolSuffix: 'WS-AGD',
      partName: 'Wieniec konstrukcyjny pod piekarnik i mikrofalę',
      category: 'CORPUS',
      decorId: carcassDecorId,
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
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: innerW,
      widthFinishedMm: structuralDepth,
      edgeD1Mm: edge,
      notes: 'Wieniec stały w połowie wysokości słupka',
    });
  } else if (module.kind === 'WALL_VITRINE_GLASS') {
    const glassShelvesQty = Math.max(1, module.shelfCount || 2);
    addPart(acc, {
      module,
      symbolSuffix: 'POL-SZK',
      partName: 'Półka szklana hartowana witryny (szlif polerowany)',
      category: 'GLASS_MIRROR',
      decorId: 'VIYAR_BELVISO_GLASS_GRAPHITE',
      thicknessMm: 4,
      lengthFinishedMm: Math.max(80, innerW - 4),
      widthFinishedMm: Math.max(80, D - SHELF_FRONT_SETBACK_MM - backDed),
      quantity: glassShelvesQty,
      grainMode: 'NONE',
      notes: 'Półka ze szkła hartowanego pod podświetlenie LED witryny',
    });
    addHardware(acc, module, {
      name: 'Podpórka półki szklanej z przyssawką silikonową',
      category: 'ACCESSORY',
      unit: 'szt.',
      quantity: glassShelvesQty * 4,
      notes: module.code,
    });
  }

  // 5. Adjustable Internal Board Shelves (`Półka nastawna` / wine rack shelves)
  const supportsShelves =
    module.kind !== 'BASE_SINK' &&
    module.kind !== 'BASE_DRAWERS' &&
    module.kind !== 'BASE_INDUCTION_DRAWERS' &&
    module.kind !== 'BASE_OVEN' &&
    module.kind !== 'BASE_CARGO' &&
    module.kind !== 'WALL_CARGO' &&
    module.kind !== 'BASE_CORNER_MAGIC' &&
    module.kind !== 'BASE_WASTE_SORTER' &&
    module.kind !== 'WALL_DISH_DRYER' &&
    module.kind !== 'WALL_VITRINE_GLASS' &&
    !(isIsland && module.drawers && module.drawers.count > 0);

  if (supportsShelves && module.shelfCount > 0) {
    const shelfWidth = Math.max(60, isOpenDecorative ? innerW : innerW - 2);
    const shelfDepth = Math.max(
      80,
      isOpenDecorative
        ? D - T - 2
        : D - SHELF_FRONT_SETBACK_MM - backDed
    );

    addPart(acc, {
      module,
      symbolSuffix: 'POL',
      partName: isOpenDecorative
        ? 'Półka stała regału otwartego / butelczarki'
        : module.kind === 'WALL_HOOD_INSERT'
          ? 'Półka nastawna z wycięciem Ø160 mm pod kanał okapu'
          : 'Półka nastawna',
      category: 'CORPUS',
      decorId: carcassDecorId,
      thicknessMm: T,
      lengthFinishedMm: shelfWidth,
      widthFinishedMm: shelfDepth,
      quantity: module.shelfCount,
      edgeD1Mm: edge,
      notes:
        module.kind === 'WALL_HOOD_INSERT'
          ? 'Wycięcie środkowe Ø160 mm na rurę okapu podszafkowego'
          : backDed > 0
            ? `Cofnięcie przód ${SHELF_FRONT_SETBACK_MM} mm + skrócenie tył ${backDed} mm pod nut HDF`
            : `Cofnięcie od frontu ${isOpenDecorative ? 0 : SHELF_FRONT_SETBACK_MM} mm`,
    });

    if (!isOpenDecorative) {
      addHardware(acc, module, {
        name: 'Podpórka półki Ø5 mm niklowana',
        category: 'ACCESSORY',
        unit: 'szt.',
        quantity: module.shelfCount * 4,
        notes: module.code,
      });
    }
  }

  // 6. Back Panel: Full 18/19 mm visible furniture board on `BASE_ISLAND` & `BASE_OPEN_WINE`, HDF on wall-backed units
  if (isIsland) {
    const plinthAdd = Math.max(0, module.trims.plinthHeightMm || 0);
    addPart(acc, {
      module,
      symbolSuffix: 'PL-WYS',
      partName: 'Plecy meblowe widoczne wyspy / półwyspu',
      category: 'FRONT',
      decorId: module.frontDecorId,
      thicknessMm: joinery.frontThicknessMm,
      lengthFinishedMm: round1(H + plinthAdd),
      widthFinishedMm: round1(W),
      edgeD1Mm: joinery.frontEdgeMm,
      edgeD2Mm: joinery.frontEdgeMm,
      edgeS1Mm: joinery.frontEdgeMm,
      edgeS2Mm: joinery.frontEdgeMm,
      notes: 'Pełna płyta frontowa od strony salonu (zamiast surowego HDF)',
    });
  } else if (isOpenDecorative) {
    addPart(acc, {
      module,
      symbolSuffix: 'PL-OTW',
      partName: 'Plecy widoczne regału otwartego z płyty frontowej',
      category: 'CORPUS',
      decorId: module.frontDecorId,
      thicknessMm: T,
      lengthFinishedMm: Math.max(60, H - 2 * T),
      widthFinishedMm: innerW,
      notes: 'Plecy wpuszczane w kolorze frontu widoczne wewnątrz otwartych półek',
    });
  } else {
    const extraBackNote =
      module.kind === 'BASE_SINK'
        ? 'Wycięcie otworów pod syfon i przyłącza wod.-kan.'
        : module.kind === 'BASE_OVEN' ||
            module.kind === 'BASE_INDUCTION_DRAWERS' ||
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
  }

  // 7. Standard Carcass Hardware (legs / wall hangers / connectors)
  if (isWall) {
    addHardware(acc, module, {
      name:
        module.kind === 'WALL_MEZZANINE'
          ? 'Zawieszka antresoli wzmocniona CAMAR + kołki rozporowe'
          : 'Zawieszka szafki górnej regulowana + listwa montażowa',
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
