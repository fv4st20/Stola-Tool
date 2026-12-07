import { describe, expect, it } from 'vitest';
import * as ExcelJSNamespace from 'exceljs';
import type ExcelJSTypes from 'exceljs';
import type {
  CutlistPart,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  computePart2DCncBlueprint,
  generateAllNonRectAndMilledDxfs,
  generatePartDxfR12,
  generateProjectWorkbookBuffer,
  generateViyarMaterialCsvFiles,
  generateViyarProjectXml,
  parseProjectOrRawSheetFromBuffer,
  VIYAR_CSV_HEADERS,
  WORKBOOK_SHEET_NAMES,
} from '../index';

const ExcelJSRuntime: typeof ExcelJSTypes =
  (ExcelJSNamespace as unknown as { default?: typeof ExcelJSTypes }).default ??
  (ExcelJSNamespace as unknown as typeof ExcelJSTypes);

function createV2ViyarFixture(): {
  project: StolarzProject;
  calculation: ProjectCalculationResult;
} {
  const project: StolarzProject = {
    id: 'proj-v2-viyar-001',
    name: 'Kuchnia & Poddasze "Viyar <Test>"',
    clientName: 'Pracownia A&B \'Stolarz\'',
    createdAtIso: '2026-12-07T09:00:00.000Z',
    updatedAtIso: '2026-12-07T10:15:00.000Z',
    activeZoneFilter: 'ALL',
    dimensionDisplayMode: 'BOTH',
    roomWidthMm: 2730,
    roomHeightMm: 2600,
    roomDepthMm: 4210,
    kitchenCountertopThicknessMm: 38,
    globalGaps: {
      marginLeftMm: 2,
      marginRightMm: 2,
      marginTopMm: 2,
      marginBottomMm: 2,
      gapHorizontalMm: 4,
      gapVerticalMm: 4,
    },
    globalJoinery: {
      assemblyMode: 'SIDES_THROUGH',
      baseTopMode: 'STRETCHERS_100MM',
      backMountMode: 'GROOVED',
      backGrooveDepthMm: 8,
      backGrooveSetbackMm: 16,
      corpusThicknessMm: 18,
      frontThicknessMm: 19,
      hdfThicknessMm: 3,
      drawerBoxThicknessMm: 16,
      corpusEdgeMm: 0.8,
      frontEdgeMm: 0,
    },
    customDecors: [
      {
        id: 'CUSTOM_VIYAR_CLEAF_SABBIA',
        name: 'Cleaf Sabbia Piasek',
        hexColor: '#D6CFC7',
        hasWoodGrain: false,
        brand: 'Cleaf (Viyar.pl)',
        viyarArticleCode: '98451',
        viyarEdgeArticleCode: '99451',
        viyarCategory: 'LAMINATED_BOARD',
        defaultThicknessMm: 18,
        sheetLengthMm: 2800,
        sheetWidthMm: 2070,
        recommendedEdgeMm: 1,
        frontMillingProfile: 'FLAT',
        isCustom: true,
      },
    ],
    floorPlan: {
      imageDataUrl: '/presets/projekt-domu-parter-poddasze.jpg',
      fileName: 'projekt-domu-parter-poddasze.jpg',
      imageNaturalWidthPx: 1600,
      imageNaturalHeightPx: 1120,
      floorLevel: 'ATTIC',
      cropNorm: [0.12, 0.18, 0.35, 0.42],
      calibration: {
        p1Norm: [0.12, 0.18],
        p2Norm: [0.47, 0.18],
        realLengthMm: 3190,
      },
      mmPerPixel: 5.69,
      offsetXMm: 0,
      offsetZMm: 0,
      opacity: 0.72,
      visibleIn3D: true,
      atticLines: {
        enabled: true,
        slopeSide: 'LEFT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 520,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1440,
      },
    },
    fixtures: [
      {
        id: 'fx-washer-1',
        code: 'AGD-PR1',
        name: 'Pralka Bosch 60',
        kind: 'WASHING_MACHINE',
        xMm: 200,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
        widthMm: 600,
        heightMm: 850,
        depthMm: 600,
        clearanceMm: 15,
        doorSwingMm: 600,
      },
      {
        id: 'fx-stack-1',
        code: 'PION-1',
        name: 'Pion kanalizacyjny 20×20',
        kind: 'PLUMBING_STACK',
        xMm: 0,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
        widthMm: 200,
        heightMm: 2600,
        depthMm: 200,
        clearanceMm: 0,
      },
    ],
    modules: [
      {
        id: 'mod-v2-1',
        code: 'K-D1',
        name: 'Szafka dolna BelViso J-Pull',
        zone: 'KITCHEN',
        kind: 'BASE_DOORS',
        xMm: 820,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
        widthMm: 600,
        heightMm: 720,
        depthMm: 560,
        doorCount: 1,
        hingeSide: 'LEFT',
        shelfCount: 1,
        handleSystem: 'STANDARD_HANDLE',
        frontDecorId: 'VIYAR_BELVISO_JPULL_CASHMERE',
        corpusDecorId: 'CUSTOM_VIYAR_CLEAF_SABBIA',
        grainMode: 'NONE',
        trims: {
          leftFillerWidthMm: 0,
          rightFillerWidthMm: 0,
          topFillerHeightMm: 0,
          leftVisiblePanel: false,
          rightVisiblePanel: false,
          plinthHeightMm: 100,
          includePlinthBoard: true,
        },
      },
    ],
  };

  const parts: CutlistPart[] = [
    {
      id: 'part-belviso-front',
      symbol: 'K-D1-F1',
      moduleId: 'mod-v2-1',
      moduleCode: 'K-D1',
      moduleName: 'Szafka dolna BelViso J-Pull',
      partName: 'Front frezowany <J-Pull> & Mat',
      category: 'FRONT',
      decorId: 'VIYAR_BELVISO_JPULL_CASHMERE',
      materialName: 'BelViso MDF Kaszmir J-Pull',
      thicknessMm: 19,
      lengthFinishedMm: 716,
      widthFinishedMm: 596,
      lengthCutMm: 716,
      widthCutMm: 596,
      quantity: 1,
      grainMode: 'NONE',
      edgeD1Mm: 0,
      edgeD2Mm: 0,
      edgeS1Mm: 0,
      edgeS2Mm: 0,
      areaFinishedM2: (716 * 596) / 1e6,
      edgeTapeLinearMeters: 0,
      viyarArticleCode: 'BV-JPULL19-CSH',
      frontMillingProfile: 'BELVISO_JPULL',
      sheetSizeLabel: '2800×2070',
      hingeDrilling: {
        cupCount: 2,
        cupOffsetsFromBottomMm: [100, 616],
        edgeOffsetMm: 22.5,
        mountingSide: 'LEFT',
      },
      notes: 'Uchwyt J-Pull u góry',
    },
    {
      id: 'part-corpus-side',
      symbol: 'K-D1-BOK-L',
      moduleId: 'mod-v2-1',
      moduleCode: 'K-D1',
      moduleName: 'Szafka dolna BelViso J-Pull',
      partName: 'Bok korpusu z nutem HDF',
      category: 'CORPUS',
      decorId: 'CUSTOM_VIYAR_CLEAF_SABBIA',
      materialName: 'Cleaf Sabbia Piasek',
      thicknessMm: 18,
      lengthFinishedMm: 720,
      widthFinishedMm: 560,
      lengthCutMm: 718,
      widthCutMm: 559,
      quantity: 2,
      grainMode: 'LENGTH',
      edgeD1Mm: 1,
      edgeD2Mm: 0,
      edgeS1Mm: 1,
      edgeS2Mm: 1,
      areaFinishedM2: (720 * 560 * 2) / 1e6,
      edgeTapeLinearMeters: 3.9,
      viyarArticleCode: '98451',
      viyarEdgeCode: '99451',
      sheetSizeLabel: '2800×2070',
      groove: {
        face: 'BACK',
        axis: 'LENGTH',
        offsetFromEdgeMm: 16,
        widthMm: 4,
        depthMm: 8,
      },
      notes: '',
    },
    {
      id: 'part-attic-agt',
      symbol: 'S-POD1-F1',
      moduleId: 'mod-v2-1',
      moduleCode: 'S-POD1',
      moduleName: 'Szafa poddaszowa AGT',
      partName: 'Front trapezowy AGT ramiak',
      category: 'FRONT',
      decorId: 'VIYAR_AGT_SUPRAMAT_CASHMERE',
      materialName: 'AGT Supramat Kaszmir',
      thicknessMm: 18,
      lengthFinishedMm: 1800,
      widthFinishedMm: 600,
      lengthCutMm: 1798,
      widthCutMm: 598,
      quantity: 1,
      grainMode: 'LENGTH',
      edgeD1Mm: 1,
      edgeD2Mm: 1,
      edgeS1Mm: 1,
      edgeS2Mm: 1,
      areaFinishedM2: (1800 * 600) / 1e6,
      edgeTapeLinearMeters: 4.9,
      viyarArticleCode: '87301',
      viyarEdgeCode: '97301',
      frontMillingProfile: 'BELVISO_SHAKER_FRAME',
      sheetSizeLabel: '2750×1220',
      bevel: {
        shape: 'TRAPEZOID_TOP',
        heightLeftMm: 1100,
        heightRightMm: 1800,
        bevelAngleDeg: 49.4,
        slopedEdgeLengthMm: 922,
        notes: 'Skos lewy z linii H=140/H=220',
      },
      notes: '',
    },
  ];

  const calculation: ProjectCalculationResult = {
    parts,
    hardware: [],
    materialSummaries: [
      {
        key: 'BV_19',
        category: 'FRONT',
        decorId: 'VIYAR_BELVISO_JPULL_CASHMERE',
        materialName: 'BelViso MDF Kaszmir J-Pull',
        thicknessMm: 19,
        totalPartsCount: 1,
        netAreaM2: 0.43,
        estimatedSheets2800x2070: 1,
        edgeMetersByThickness: {},
        viyarArticleCode: 'BV-JPULL19-CSH',
        sheetLengthMm: 2800,
        sheetWidthMm: 2070,
      },
      {
        key: 'CLEAF_18',
        category: 'CORPUS',
        decorId: 'CUSTOM_VIYAR_CLEAF_SABBIA',
        materialName: 'Cleaf Sabbia Piasek',
        thicknessMm: 18,
        totalPartsCount: 2,
        netAreaM2: 0.81,
        estimatedSheets2800x2070: 1,
        edgeMetersByThickness: { '1': 3.9 },
        viyarArticleCode: '98451',
        sheetLengthMm: 2800,
        sheetWidthMm: 2070,
      },
      {
        key: 'AGT_18',
        category: 'FRONT',
        decorId: 'VIYAR_AGT_SUPRAMAT_CASHMERE',
        materialName: 'AGT Supramat Kaszmir',
        thicknessMm: 18,
        totalPartsCount: 1,
        netAreaM2: 1.08,
        estimatedSheets2800x2070: 1,
        edgeMetersByThickness: { '1': 4.9 },
        viyarArticleCode: '87301',
        sheetLengthMm: 2750,
        sheetWidthMm: 1220,
      },
    ],
    warnings: [
      {
        id: 'w-washer',
        severity: 'WARNING',
        fixtureId: 'fx-washer-1',
        fixtureCode: 'AGD-PR1',
        code: 'WASHER_CLEARANCE_LOW',
        title: 'Zbyt mały luz wibracyjny wokół pralki',
        message: 'Wymagany odstęp min. 15 mm od korpusu szafki.',
        recommendation: 'Odsuń sąsiedni moduł o 15 mm.',
      },
    ],
    totals: {
      totalPartsQty: 4,
      frontAreaM2: 1.51,
      corpusAreaM2: 0.81,
      hdfAreaM2: 0,
      totalEdgeMeters: 8.8,
    },
  };

  return { project, calculation };
}

describe('V2 ViyarPro (.project XML / CSV / R12 DXF) & V2 XLSX Round-Trip Suite', () => {
  it('generates valid GibLab / ViyarPro .project XML with escaped attributes, SKUs, edges, Ø35 drillings, HDF grooves, and bevels', () => {
    const { project, calculation } = createV2ViyarFixture();

    const xmlCut = generateViyarProjectXml(project, calculation, {
      dimensionMode: 'CUT',
      includeDrilling35: true,
      includeGrooves: true,
      includeBevels: true,
    });

    expect(xmlCut.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xmlCut).toContain('<viyar version="26">');
    expect(xmlCut).toContain('<constructor id="board" site="viyar.pl" />');

    // Weryfikacja ucieczki znaków specjalnych XML (&, <, >, ", ')
    expect(xmlCut).toContain('Pracownia A&amp;B &apos;Stolarz&apos;');
    expect(xmlCut).toContain('Kuchnia &amp; Poddasze &quot;Viyar &lt;Test&gt;&quot;');
    expect(xmlCut).toContain('&lt;J-Pull&gt; &amp; Mat');

    // Weryfikacja materiałów płytowych i niestandardowego formatu AGT 2750x1220
    expect(xmlCut).toContain('type="sheet" article="BV-JPULL19-CSH"');
    expect(xmlCut).toContain('type="sheet" article="98451"');
    expect(xmlCut).toContain('type="sheet" article="87301"');
    expect(xmlCut).toContain('width="2750" height="1220" thickness="18"');

    // Weryfikacja wymiaru piłowego CUT (718 x 559 dla boku z obrzeżem 1mm)
    expect(xmlCut).toContain('barcode="K-D1-BOK-L" amount="2" width="718" height="559"');

    // Weryfikacja operacji CNC: wiercenie Ø35x13, nut HDF 4x8 oraz ścięcie skosu naroża
    expect(xmlCut).toContain('type="drilling" side="6" x="100" y="22.5"');
    expect(xmlCut).toContain('d="35" depth="13"');
    expect(xmlCut).toContain('type="groove" side="6" axis="X" x="0" y="16" length="718" width="4" depth="8"');
    expect(xmlCut).toContain('type="cornerOperation" subtype="cut" corner="1"');

    // Wyłączenie wierceń i nutów + przełączenie na FINISHED (720 x 560)
    const xmlFinishedNoOps = generateViyarProjectXml(project, calculation, {
      dimensionMode: 'FINISHED',
      includeDrilling35: false,
      includeGrooves: false,
      includeBevels: false,
    });
    expect(xmlFinishedNoOps).toContain('barcode="K-D1-BOK-L" amount="2" width="720" height="560"');
    expect(xmlFinishedNoOps).not.toContain('type="drilling"');
    expect(xmlFinishedNoOps).not.toContain('type="groove"');
    expect(xmlFinishedNoOps).not.toContain('type="cornerOperation"');
  });

  it('generates per-material ViyarPro UTF-8 BOM semicolon CSV files honoring CUT vs FINISHED', () => {
    const { project, calculation } = createV2ViyarFixture();

    const csvFilesCut = generateViyarMaterialCsvFiles(project, calculation, {
      dimensionMode: 'CUT',
    });

    expect(csvFilesCut).toHaveLength(3);
    const cleafCsv = csvFilesCut.find((f) => f.viyarCode === '98451')!;
    expect(cleafCsv).toBeDefined();
    expect(cleafCsv.partCount).toBe(2);
    expect(cleafCsv.csvContent.charCodeAt(0)).toBe(0xfeff);

    const lines = cleafCsv.csvContent.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe(VIYAR_CSV_HEADERS.join(';'));
    const cols = lines[1].split(';');
    expect(cols[0]).toBe('718'); // Długość piłowa
    expect(cols[1]).toBe('559'); // Szerokość piłowa
    expect(cols[2]).toBe('2');   // Ilość
    expect(cols[3]).toBe('1');   // Obrzeże Góra (D1)
    expect(cols[4]).toBe('0');   // Obrzeże Dół (D2)
    expect(cols[5]).toBe('1');   // Obrzeże Lewo (S1)
    expect(cols[6]).toBe('1');   // Obrzeże Prawo (S2)
    expect(cols[7]).toBe('TAK'); // Słój
    expect(cols[9]).toBe('98451');

    const csvFilesFinished = generateViyarMaterialCsvFiles(project, calculation, {
      dimensionMode: 'FINISHED',
    });
    const cleafFinCols = csvFilesFinished
      .find((f) => f.viyarCode === '98451')!
      .csvContent.slice(1)
      .trim()
      .split('\r\n')[1]
      .split(';');
    expect(cleafFinCols[0]).toBe('720');
    expect(cleafFinCols[1]).toBe('560');
  });

  it('generates closed AutoCAD R12 (AC1009) .dxf contours in mm with CONTOUR, DRILL_D35_H13, GROOVE_HDF, and MILLING_FRONT layers', () => {
    const { calculation } = createV2ViyarFixture();

    // 1. Sprawdzenie automatycznego wykrywania detali wymagających DXF (skos + frezowania BelViso)
    const dxfBatch = generateAllNonRectAndMilledDxfs(calculation);
    expect(dxfBatch).toHaveLength(2); // BelViso J-Pull + Trapez AGT Shaker

    // 2. Weryfikacja frontu BelViso J-Pull z 2 puszkami Ø35 (R=17.5)
    const jpullDxf = generatePartDxfR12(calculation.parts[0]);
    expect(jpullDxf).toContain('AC1009');
    expect(jpullDxf).toContain('$INSUNITS\r\n70\r\n4');
    expect(jpullDxf).toContain('8\r\nCONTOUR');
    expect(jpullDxf).toContain('0\r\nCIRCLE\r\n8\r\nDRILL_D35_H13');
    expect(jpullDxf).toContain('40\r\n17.5');
    expect(jpullDxf).toContain('8\r\nMILLING_FRONT');
    expect(jpullDxf.trim().endsWith('EOF')).toBe(true);

    // 3. Weryfikacja domknięcia wielokąta CONTOUR dla frontu trapezowego ze skosem poddasza
    const slopedDxf = generatePartDxfR12(calculation.parts[2]);
    const tokens = slopedDxf.trim().split('\r\n');
    const contourSegments: { x1: number; y1: number; x2: number; y2: number }[] = [];

    for (let i = 0; i < tokens.length - 1; i += 2) {
      if (tokens[i] === '0' && tokens[i + 1] === 'LINE' && tokens[i + 3] === 'CONTOUR') {
        const seg = { x1: 0, y1: 0, x2: 0, y2: 0 };
        for (let j = i + 2; j < Math.min(tokens.length - 1, i + 20); j += 2) {
          const code = Number(tokens[j]);
          const val = Number(tokens[j + 1]);
          if (code === 0) break;
          if (code === 10) seg.x1 = val;
          if (code === 20) seg.y1 = val;
          if (code === 11) seg.x2 = val;
          if (code === 21) seg.y2 = val;
        }
        contourSegments.push(seg);
      }
    }

    expect(contourSegments.length).toBeGreaterThanOrEqual(4);
    const firstSeg = contourSegments[0];
    const lastSeg = contourSegments[contourSegments.length - 1];
    expect(lastSeg.x2).toBeCloseTo(firstSeg.x1, 3);
    expect(lastSeg.y2).toBeCloseTo(firstSeg.y1, 3);

    // 4. Weryfikacja nutu HDF na boku korpusu
    const sideDxf = generatePartDxfR12(calculation.parts[1]);
    expect(sideDxf).toContain('8\r\nGROOVE_HDF');

    // 5. Regresja BACK_SLOPE_TRAPEZOID (heightLeftMm = pełna wysokość przodu 2420, heightRightMm = ścianka kolankowa tyłu 1320)
    const backSlopedSide: CutlistPart = {
      ...calculation.parts[1],
      id: 'part-back-slope-side',
      symbol: 'S-POD1-BOK-P',
      partName: 'Bok prawy (trapez pod skos tylny)',
      lengthFinishedMm: 2420,
      widthFinishedMm: 620,
      lengthCutMm: 2418.4,
      widthCutMm: 618.4,
      bevel: {
        shape: 'BACK_SLOPE_TRAPEZOID',
        heightLeftMm: 2420,
        heightRightMm: 1320,
        depthBottomMm: 620,
        depthTopMm: 280,
        bevelAngleDeg: 72.8,
        slopedEdgeLengthMm: 1151.3,
        notes: 'Skos dachu na plecach',
      },
    };

    const bpBackSlope = computePart2DCncBlueprint(backSlopedSide, 'CUT');
    expect(bpBackSlope.contourVertices).toHaveLength(5);
    expect(bpBackSlope.contourVertices[2].y).toBeLessThan(1400); // ścianka kolankowa tyłu (~1319.1 mm), nie pełna wysokość!

    const backSlopeDxf = generatePartDxfR12(backSlopedSide);
    const backSlopeLines = backSlopeDxf
      .trim()
      .split('\r\n')
      .filter((tok, idx, arr) => tok === 'LINE' && arr[idx - 1] === '0' && arr[idx + 2] === 'CONTOUR');
    expect(backSlopeLines).toHaveLength(5);

    const { project } = createV2ViyarFixture();
    const xmlWithBackSlope = generateViyarProjectXml(
      project,
      { ...calculation, parts: [backSlopedSide] },
      { dimensionMode: 'CUT', includeBevels: true }
    );
    expect(xmlWithBackSlope).toContain('type="cornerOperation" subtype="cut" corner="2" x="1098.4"');
  });

  it('includes Kod Viyar columns in .xlsx sheets and losslessly round-trips V2 fixtures, floorPlan, and customDecors', async () => {
    const { project, calculation } = createV2ViyarFixture();

    const xlsxBytes = await generateProjectWorkbookBuffer(project, calculation, {
      dimensionMode: 'CUT',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 18,
    });

    const wb = new ExcelJSRuntime.Workbook();
    await wb.xlsx.load(
      xlsxBytes.buffer.slice(
        xlsxBytes.byteOffset,
        xlsxBytes.byteOffset + xlsxBytes.byteLength
      ) as unknown as ExcelJSTypes.Buffer
    );

    // Sprawdzenie kolumny Kod Viyar w Fronty i Widoczne oraz Hurtownia e-Rozrys
    const frontsSheet = wb.getWorksheet(WORKBOOK_SHEET_NAMES.FRONTS_VISIBLE)!;
    expect(frontsSheet.getRow(3).getCell(6).value).toBe('Kod Viyar');
    expect(frontsSheet.getRow(4).getCell(6).value).toBe('BV-JPULL19-CSH');

    const supplierSheet = wb.getWorksheet(WORKBOOK_SHEET_NAMES.SUPPLIER_EROZRYS)!;
    expect(supplierSheet.getRow(1).getCell(13).value).toBe('Kod Viyar');
    expect(supplierSheet.getRow(2).getCell(13).value).toBe('BV-JPULL19-CSH');

    // Bezstratny re-import pełnego projektu V2 (fixtures + floorPlan + customDecors)
    const reimported = await parseProjectOrRawSheetFromBuffer(
      xlsxBytes,
      'Viyar_V2_RoundTrip.xlsx'
    );
    expect(reimported.kind).toBe('FULL_PROJECT');
    if (reimported.kind === 'FULL_PROJECT') {
      expect(reimported.project).toEqual(project);
      expect(reimported.project.fixtures).toHaveLength(2);
      expect(reimported.project.customDecors?.[0].viyarArticleCode).toBe('98451');
      expect(reimported.project.floorPlan?.atticLines?.line1HeightMm).toBe(1400);
    }
  });
});
