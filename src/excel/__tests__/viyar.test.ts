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
  getExcelExportPreview,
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

  it('generates V3 countertop CNC .dxf R12 (CUTOUT_AGD + flush step + stepped Eurojoint J-notch + 45° miter + K-TOP 8 mm vs L150 22 mm) and XML operations', () => {
    const { project, calculation } = createV2ViyarFixture();

    const hpl38ThroughSlab: CutlistPart = {
      id: 'part-blat-38-main',
      symbol: 'BLAT-1',
      moduleId: 'mod-v2-1',
      moduleCode: 'BLAT-GŁ',
      moduleName: 'Blat kuchenny ciąg główny',
      partName: 'Blat HPL 38 mm Egger Dąb Halifax',
      category: 'COUNTERTOP',
      decorId: 'EGGER_HPL_38_OAK_HALIFAX',
      materialName: 'Egger HPL 38 mm Dąb Halifax',
      thicknessMm: 36,
      lengthFinishedMm: 2730,
      widthFinishedMm: 600,
      lengthCutMm: 2730,
      widthCutMm: 600,
      quantity: 1,
      grainMode: 'LENGTH',
      edgeD1Mm: 0,
      edgeD2Mm: 0,
      edgeS1Mm: 2,
      edgeS2Mm: 0,
      areaFinishedM2: (2730 * 600) / 1e6,
      edgeTapeLinearMeters: 0.65,
      viyarArticleCode: 'BLAT-EGG-H1180-38',
      sheetSizeLabel: '4100×600',
      countertopCutouts: [
        {
          id: 'cut-ind-80',
          kind: 'COOKTOP',
          label: 'Indukcja 80 (nakładana)',
          moduleCode: 'K-IND1',
          centerXMm: 1200,
          centerZMm: 300,
          cutoutWidthMm: 750,
          cutoutDepthMm: 490,
        },
        {
          id: 'ej-female-1',
          kind: 'EUROJOINT',
          label: 'Zamek Eurozłącze narożnik L',
          moduleCode: 'BLAT-GŁ',
          centerXMm: 2430,
          centerZMm: 300,
          cutoutWidthMm: 600,
          cutoutDepthMm: 10,
          jointRole: 'FEMALE_POCKET',
          connectorBoltDepthMm: 22,
        },
      ],
      notes: 'Eurozłącze CNC +10 mm',
    };

    const compact12MiterSlab: CutlistPart = {
      ...hpl38ThroughSlab,
      id: 'part-blat-12-miter',
      symbol: 'BLAT-2',
      partName: 'Blat Kompakt HPL 12 mm Fenix Czarny (półwysep 45°)',
      decorId: 'COMPACT_HPL_12_FENIX_BLACK',
      materialName: 'Kompakt HPL 12 mm Fenix Czarny',
      thicknessMm: 12,
      lengthFinishedMm: 2200,
      widthFinishedMm: 650,
      lengthCutMm: 2200,
      widthCutMm: 650,
      viyarArticleCode: 'BLAT-CMP-FENIX12-BLK',
      sheetSizeLabel: '4100×650',
      countertopCutouts: [
        {
          id: 'cut-ind-90-flush',
          kind: 'COOKTOP',
          label: 'Indukcja 90 z wyciągiem (zlicowana)',
          moduleCode: 'K-WYS1',
          centerXMm: 1000,
          centerZMm: 325,
          cutoutWidthMm: 860,
          cutoutDepthMm: 490,
          flushStepMm: 2,
        },
        {
          id: 'ej-miter-45-r',
          kind: 'EUROJOINT',
          label: 'Zacięcie 45° CNC narożne',
          moduleCode: 'BLAT-2',
          centerXMm: 1875,
          centerZMm: 325,
          cutoutWidthMm: 650,
          cutoutDepthMm: 650,
          jointRole: 'MITER_45_RIGHT',
          connectorBoltDepthMm: 8,
        },
      ],
      notes: 'Złącza K-TOP 12 mm',
    };

    // 1. Weryfikacja 2D blueprintu oraz .dxf dla blatu 38 mm z zamkiem J-notch (FEMALE_POCKET) + indukcja
    const bp38 = computePart2DCncBlueprint(hpl38ThroughSlab, 'CUT');
    expect(bp38.isHorizontalSlab).toBe(true);
    expect(bp38.agdCutouts).toHaveLength(1);
    expect(bp38.eurojointFeatures).toHaveLength(1);
    expect(bp38.eurojointFeatures[0].connectorBoltDepthMm).toBe(22);
    // Kontur ma wcięcie J-notch na przedniej krawędzi (więcej niż 4 wierzchołki prostokąta)
    expect(bp38.contourVertices.length).toBeGreaterThan(4);

    const dxf38 = generatePartDxfR12(hpl38ThroughSlab);
    expect(dxf38).toContain('AC1009');
    expect(dxf38).toContain('8\r\nCUTOUT_AGD');
    expect(dxf38).toContain('8\r\nEUROJOINT_CNC');
    expect(dxf38).toContain('FEMALE_POCKET H=22mm L150');

    // 2. Weryfikacja blatu Kompakt HPL 12 mm: zlicowana indukcja (flushStepMm=2) + prawdziwy ukos 45° + gniazda K-TOP h=8 mm
    const bp12 = computePart2DCncBlueprint(compact12MiterSlab, 'CUT');
    expect(bp12.contourVertices).toHaveLength(4);
    // Prawy dolny róg skrócony o głębokość 650 mm -> 2200 - 650 = 1550 mm (dokładnie 45°)
    expect(bp12.contourVertices[1]).toEqual({ x: 1550, y: 0 });
    expect(bp12.agdCutouts[0].flushStepVertices).toBeDefined();
    expect(bp12.eurojointFeatures[0].boltCircles[0].depthMm).toBe(8);
    expect(bp12.eurojointFeatures[0].boltCircles[0].radiusMm).toBe(12.5);

    const dxf12 = generatePartDxfR12(compact12MiterSlab);
    expect(dxf12).toContain('MITER_45_RIGHT H=8mm K-TOP');

    // 3. Sprawdzenie że generateAllNonRectAndMilledDxfs uwzględnia oba blaty CNC
    const allDxfs = generateAllNonRectAndMilledDxfs({
      ...calculation,
      parts: [hpl38ThroughSlab, compact12MiterSlab],
    });
    expect(allDxfs).toHaveLength(2);
    expect(allDxfs[0].hasCountertopCnc).toBe(true);
    expect(allDxfs[1].hasCountertopCnc).toBe(true);

    // 4. Sprawdzenie .project XML dla wycięć i Eurozłącza / Miter 45° / K-TOP 8 mm
    const xml = generateViyarProjectXml(
      project,
      { ...calculation, parts: [hpl38ThroughSlab, compact12MiterSlab] },
      { dimensionMode: 'CUT' }
    );
    expect(xml).toContain('type="cutout" subtype="cooktop"');
    expect(xml).toContain('flushStep="2"');
    expect(xml).toContain('type="eurojoint" subtype="female_pocket"');
    expect(xml).toContain('boltDepth="22"');
    expect(xml).toContain('type="eurojoint" subtype="miter_45_right"');
    expect(xml).toContain('boltDepth="8" connector="ITALIANA_FERRAMENTA_K_TOP_12MM"');
    expect(xml).toContain('type="cornerOperation" subtype="cut" corner="2" x="650" y="650" angle="45"');
  });

  it('applies BelViso PVC Foil (0 mm edge deduction, finished size) vs Natural Veneer (veneer band + grain=1) rules in ViyarPro XML and CSV', () => {
    const { project, calculation } = createV2ViyarFixture();

    const pvcFlutedFront: CutlistPart = {
      id: 'p-pvc-fluted',
      symbol: 'K-FL1-F1',
      moduleId: 'mod-v2-1',
      moduleCode: 'K-FL1',
      moduleName: 'Szafka z frontem ryflowanym BelViso',
      partName: 'Front ryflowany BelViso PVC Dąb',
      category: 'FRONT',
      decorId: 'VIYAR_BELVISO_PVC_FLUTED_OAK',
      materialName: 'BelViso PVC Folia Ryflowany Dąb',
      thicknessMm: 19,
      lengthFinishedMm: 716,
      widthFinishedMm: 596,
      lengthCutMm: 712, // celowo różne, aby sprawdzić że PVC zawsze wymusza wymiar gotowy!
      widthCutMm: 592,
      quantity: 1,
      grainMode: 'LENGTH',
      edgeD1Mm: 2,
      edgeD2Mm: 2,
      edgeS1Mm: 2,
      edgeS2Mm: 2,
      areaFinishedM2: (716 * 596) / 1e6,
      edgeTapeLinearMeters: 0,
      frontMillingProfile: 'BELVISO_FLUTED_LAMELLA',
      notes: '',
    };

    const veneerFront: CutlistPart = {
      id: 'p-veneer-oak',
      symbol: 'K-VN1-F1',
      moduleId: 'mod-v2-1',
      moduleCode: 'K-VN1',
      moduleName: 'Szafka w fornirze naturalnym',
      partName: 'Front fornirowany Dąb Naturalny',
      category: 'FRONT',
      decorId: 'VIYAR_BELVISO_VENEER_OAK_NAT',
      materialName: 'BelViso Fornir Dąb Naturalny',
      thicknessMm: 19,
      lengthFinishedMm: 716,
      widthFinishedMm: 596,
      lengthCutMm: 714,
      widthCutMm: 594,
      quantity: 1,
      grainMode: 'NONE', // nawet przy NONE fornir wymusza grain="1"
      edgeD1Mm: 1,
      edgeD2Mm: 1,
      edgeS1Mm: 1,
      edgeS2Mm: 1,
      areaFinishedM2: (716 * 596) / 1e6,
      edgeTapeLinearMeters: 2.65,
      viyarEdgeCode: 'VEN-EDGE-OAK22',
      frontMillingProfile: 'BELVISO_VENETO_VENEER',
      notes: '',
    };

    const xml = generateViyarProjectXml(
      project,
      { ...calculation, parts: [pvcFlutedFront, veneerFront] },
      { dimensionMode: 'CUT' }
    );

    // PVC Folia: wymiar gotowy (716 x 596), zero obrzeży, notatka BelViso PVC Folia (na gotowo) + BELVISO_FLUTED_LAMELLA
    expect(xml).toContain('barcode="K-FL1-F1" amount="1" width="716" height="596"');
    expect(xml).toContain('BelViso PVC Folia (na gotowo)');
    expect(xml).toContain('BELVISO_FLUTED_LAMELLA');
    expect(xml).toContain('<edges left="0" top="0" right="0" bottom="0" />');

    // Fornir naturalny: obrzeże fornirowe VEN-EDGE-OAK22 i wymuszone grain="1"
    expect(xml).toContain('type="band" article="VEN-EDGE-OAK22" name="Obrzeże fornirowe');
    expect(xml).toContain('barcode="K-VN1-F1" amount="1" width="714" height="594" multiplicity="1" grain="1"');

    // DXF ryflowanego frontu zawiera linie na warstwie MILLING_FRONT
    const flutedDxf = generatePartDxfR12(pvcFlutedFront);
    expect(flutedDxf).toContain('8\r\nMILLING_FRONT');

    // CSV ViyarPro zawiera oba materiały i poprawne wymiary gotowe dla PVC
    const csvs = generateViyarMaterialCsvFiles(
      project,
      { ...calculation, parts: [pvcFlutedFront, veneerFront] },
      { dimensionMode: 'CUT' }
    );
    expect(csvs).toHaveLength(2);
    const pvcCsv = csvs.find((c) => c.viyarCode === 'BV-PVC-FLUTED-OAK')!;
    expect(pvcCsv.csvContent).toContain('716;596;1;0;0;0;0;TAK');
  });

  it('exports 8-sheet V3 .xlsx with Blaty i Wycięcia CNC sheet and losslessly round-trips V3 countertopConfig, cooktops, runnerBrand, systemBrand, and 100 cm kneeWallOverrideMm', async () => {
    const { project, calculation } = createV2ViyarFixture();

    const v3Project: StolarzProject = {
      ...project,
      kitchenCountertopThicknessMm: 12,
      countertopConfig: {
        enabled: true,
        materialId: 'COMPACT_HPL_12_FENIX_BLACK',
        frontOverhangMm: 20,
        islandBarOverhangMm: 250,
        cornerJointMode: 'EUROJOINT_CNC',
        eurojointInsetMm: 10,
        jointDirection: 'MAIN_THROUGH',
      },
      floorPlan: project.floorPlan
        ? {
            ...project.floorPlan,
            atticLines: {
              ...project.floorPlan.atticLines!,
              line1DistanceFromWallMm: 400,
              line2DistanceFromWallMm: 1200,
              kneeWallOverrideMm: 1000,
            },
          }
        : null,
      modules: [
        {
          ...project.modules[0],
          kind: 'BASE_INDUCTION_DRAWERS',
          cooktop: { kind: 'INDUCTION_80', mountMode: 'FLUSH_RECESSED' },
          drawers: {
            count: 3,
            construction: 'SYSTEM_16MM',
            nominalRunnerLengthMm: 500,
            systemBottomDeductionMm: 75,
            systemBackDeductionMm: 87,
            continuousGrain: true,
            runnerBrand: 'BLUM_MERIVOBOX',
            autoFitRunnerLength: true,
          },
        },
        {
          ...project.modules[0],
          id: 'mod-v3-slide',
          code: 'S-STK1',
          name: 'Szafa Starke Slim',
          zone: 'WARDROBE',
          kind: 'WARDROBE_SLIDING',
          widthMm: 2000,
          heightMm: 2500,
          depthMm: 650,
          slidingSystem: {
            doorCount: 3,
            handleOverlapWidthMm: 28,
            trackHeightDeductionMm: 40,
            stileWidthDeductionMm: 36,
            muntinGapMm: 8,
            systemBrand: 'STARKE_SLIM',
            trackZoneDepthMm: 95,
            softCloseDampers: true,
            fields: [
              { id: 'sf1', heightRatio: 1, materialType: 'BOARD_18', decorId: 'VIYAR_BELVISO_VENEER_OAK_NAT' },
            ],
          },
        },
      ],
    };

    const countertopPart: CutlistPart = {
      id: 'p-ct-1',
      symbol: 'BLAT-V3-1',
      moduleId: 'mod-v2-1',
      moduleCode: 'BLAT-1',
      moduleName: 'Blat kompaktowy Fenix',
      partName: 'Blat Kompakt HPL 12 mm',
      category: 'COUNTERTOP',
      decorId: 'COMPACT_HPL_12_FENIX_BLACK',
      materialName: 'Kompakt HPL 12 mm Fenix Czarny',
      thicknessMm: 12,
      lengthFinishedMm: 2400,
      widthFinishedMm: 650,
      lengthCutMm: 2400,
      widthCutMm: 650,
      quantity: 1,
      grainMode: 'NONE',
      edgeD1Mm: 0,
      edgeD2Mm: 0,
      edgeS1Mm: 0,
      edgeS2Mm: 0,
      areaFinishedM2: (2400 * 650) / 1e6,
      edgeTapeLinearMeters: 0,
      viyarArticleCode: 'BLAT-CMP-FENIX12-BLK',
      countertopCutouts: [
        {
          id: 'c-ind-1',
          kind: 'COOKTOP',
          label: 'Indukcja 80 zlicowana',
          moduleCode: 'K-D1',
          centerXMm: 1100,
          centerZMm: 325,
          cutoutWidthMm: 750,
          cutoutDepthMm: 490,
          flushStepMm: 2,
        },
      ],
      notes: '',
    };

    const v3Calc: ProjectCalculationResult = {
      ...calculation,
      parts: [...calculation.parts, countertopPart],
    };

    const preview = getExcelExportPreview(v3Project, v3Calc);
    expect(preview.sheets).toHaveLength(8);
    expect(preview.sheets[5].sheetName).toBe(WORKBOOK_SHEET_NAMES.COUNTERTOPS_CNC);
    expect(preview.sheets[5].rowCount).toBe(1);

    const xlsxBytes = await generateProjectWorkbookBuffer(v3Project, v3Calc);
    const wb = new ExcelJSRuntime.Workbook();
    await wb.xlsx.load(
      xlsxBytes.buffer.slice(
        xlsxBytes.byteOffset,
        xlsxBytes.byteOffset + xlsxBytes.byteLength
      ) as unknown as ExcelJSTypes.Buffer
    );

    const ctSheet = wb.getWorksheet(WORKBOOK_SHEET_NAMES.COUNTERTOPS_CNC)!;
    expect(ctSheet).toBeDefined();
    expect(ctSheet.getRow(5).getCell(2).value).toBe('BLAT-V3-1');
    expect(ctSheet.getRow(5).getCell(6).value).toBe('BLAT-CMP-FENIX12-BLK');
    expect(ctSheet.getRow(9).getCell(5).value).toBe('Opis / Urządzenie');
    expect(ctSheet.getRow(10).getCell(5).value).toBe('Indukcja 80 zlicowana');
    expect(ctSheet.getRow(10).getCell(9).value).toBe(750);

    const reimported = await parseProjectOrRawSheetFromBuffer(xlsxBytes, 'Projekt_V3_RoundTrip.xlsx');
    expect(reimported.kind).toBe('FULL_PROJECT');
    if (reimported.kind === 'FULL_PROJECT') {
      expect(reimported.project).toEqual(v3Project);
      expect(reimported.project.countertopConfig?.materialId).toBe('COMPACT_HPL_12_FENIX_BLACK');
      expect(reimported.project.countertopConfig?.eurojointInsetMm).toBe(10);
      expect(reimported.project.modules[0].cooktop?.mountMode).toBe('FLUSH_RECESSED');
      expect(reimported.project.modules[0].drawers?.runnerBrand).toBe('BLUM_MERIVOBOX');
      expect(reimported.project.modules[1].slidingSystem?.systemBrand).toBe('STARKE_SLIM');
      expect(reimported.project.modules[1].slidingSystem?.trackZoneDepthMm).toBe(95);
      expect(reimported.project.floorPlan?.atticLines?.kneeWallOverrideMm).toBe(1000);
    }
  });
});
