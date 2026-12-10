import { describe, expect, it } from 'vitest';
import * as ExcelJSNamespace from 'exceljs';
import type ExcelJSTypes from 'exceljs';
import type {
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  generateProjectWorkbookBuffer,
  generateSupplierCsvString,
  getExcelExportPreview,
  ORDERED_WORKBOOK_SHEETS,
  SUPPLIER_CSV_HEADERS,
  WORKBOOK_SHEET_NAMES,
} from '../excelExporter';
import {
  autoGuessColumnMapping,
  mapRawRowsToCabinetModules,
  parseProjectOrRawSheetFromBuffer,
} from '../excelImporter';

const ExcelJSRuntime: typeof ExcelJSTypes =
  (ExcelJSNamespace as unknown as { default?: typeof ExcelJSTypes }).default ??
  (ExcelJSNamespace as unknown as typeof ExcelJSTypes);

function createFixtureProjectAndCalculation(): {
  project: StolarzProject;
  calculation: ProjectCalculationResult;
} {
  const project: StolarzProject = {
    id: 'proj-test-001',
    name: 'Kuchnia i Poddasze Kowalski',
    clientName: 'Jan Kowalski',
    createdAtIso: '2026-12-01T10:00:00.000Z',
    updatedAtIso: '2026-12-01T12:30:00.000Z',
    activeZoneFilter: 'ALL',
    dimensionDisplayMode: 'BOTH',
    roomWidthMm: 3800,
    roomHeightMm: 2600,
    roomDepthMm: 2400,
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
      frontThicknessMm: 18,
      hdfThicknessMm: 3,
      drawerBoxThicknessMm: 16,
      corpusEdgeMm: 0.8,
      frontEdgeMm: 2,
    },
    modules: [
      {
        id: 'mod-k1',
        code: 'K-D1',
        name: 'Szafka dolna 1 drzwi',
        zone: 'KITCHEN',
        kind: 'BASE_DOORS',
        xMm: 0,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
        widthMm: 600,
        heightMm: 720,
        depthMm: 560,
        doorCount: 1,
        hingeSide: 'LEFT',
        shelfCount: 1,
        handleSystem: 'GOLA_L_C',
        frontDecorId: 'OAK_ARTISAN',
        corpusDecorId: 'ANTHRACITE_MAT',
        grainMode: 'LENGTH',
        trims: {
          leftFillerWidthMm: 50,
          rightFillerWidthMm: 0,
          topFillerHeightMm: 0,
          leftVisiblePanel: true,
          rightVisiblePanel: false,
          plinthHeightMm: 100,
          includePlinthBoard: true,
        },
      },
      {
        id: 'mod-s-attic',
        code: 'S-POD1',
        name: 'Szafa pod skosem poddasza',
        zone: 'WARDROBE',
        kind: 'WARDROBE_ATTIC_SLOPED',
        xMm: 650,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
        widthMm: 1800,
        heightMm: 2450,
        depthMm: 620,
        doorCount: 3,
        hingeSide: 'LEFT',
        shelfCount: 4,
        handleSystem: 'TIP_ON',
        frontDecorId: 'CASHMERE_MAT',
        corpusDecorId: 'WHITE_ALPINE',
        grainMode: 'NONE',
        atticSlope: {
          sideSlopeMode: 'LEFT',
          leftKneeHeightMm: 950,
          leftSlopeRunMm: 1100,
          rightKneeHeightMm: 2450,
          rightSlopeRunMm: 0,
          corpusUnderSlopeMode: 'SLOPED_TOP',
          kneeZoneLowDrawersCount: 2,
          kneeZoneHeightMm: 850,
          hasBackSlope: true,
          backKneeHeightMm: 1200,
          topDepthMm: 280,
        },
        trims: {
          leftFillerWidthMm: 30,
          rightFillerWidthMm: 30,
          topFillerHeightMm: 0,
          leftVisiblePanel: false,
          rightVisiblePanel: false,
          plinthHeightMm: 80,
          includePlinthBoard: true,
        },
      },
      {
        id: 'mod-s-slide',
        code: 'S-PRZ1',
        name: 'Szafa przesuwna z lustrem',
        zone: 'WARDROBE',
        kind: 'WARDROBE_SLIDING',
        xMm: 2450,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
        widthMm: 1800,
        heightMm: 2500,
        depthMm: 650,
        doorCount: 2,
        hingeSide: 'SPLIT',
        shelfCount: 4,
        handleSystem: 'STANDARD_HANDLE',
        frontDecorId: 'OAK_HALIFAX',
        corpusDecorId: 'WHITE_ALPINE',
        grainMode: 'LENGTH',
        slidingSystem: {
          doorCount: 2,
          handleOverlapWidthMm: 28,
          trackHeightDeductionMm: 40,
          stileWidthDeductionMm: 36,
          muntinGapMm: 8,
          fields: [
            { id: 'f1', heightRatio: 0.5, materialType: 'BOARD_18', decorId: 'OAK_HALIFAX' },
            { id: 'f2', heightRatio: 0.5, materialType: 'MIRROR_4', decorId: 'MIRROR_SILVER' },
          ],
        },
        trims: {
          leftFillerWidthMm: 0,
          rightFillerWidthMm: 0,
          topFillerHeightMm: 0,
          leftVisiblePanel: false,
          rightVisiblePanel: false,
          plinthHeightMm: 0,
          includePlinthBoard: false,
        },
      },
    ],
  };

  const calculation: ProjectCalculationResult = {
    parts: [
      {
        id: 'p-front-1',
        symbol: 'K-D1-F1',
        moduleId: 'mod-k1',
        moduleCode: 'K-D1',
        moduleName: 'Szafka dolna 1 drzwi',
        partName: 'Front drzwi lewy',
        category: 'FRONT',
        decorId: 'OAK_ARTISAN',
        materialName: 'Dąb Artisan',
        thicknessMm: 18,
        lengthFinishedMm: 716,
        widthFinishedMm: 596,
        lengthCutMm: 712, // -2 S1 -2 S2
        widthCutMm: 592, // -2 D1 -2 D2
        quantity: 1,
        grainMode: 'LENGTH',
        edgeD1Mm: 2,
        edgeD2Mm: 2,
        edgeS1Mm: 2,
        edgeS2Mm: 2,
        areaFinishedM2: (716 * 596) / 1e6,
        edgeTapeLinearMeters: 2.75,
        hingeDrilling: {
          cupCount: 2,
          cupOffsetsFromBottomMm: [100, 616],
          edgeOffsetMm: 22.5,
          mountingSide: 'LEFT',
        },
        notes: 'Podchwyt pod profil Gola L',
      },
      {
        id: 'p-front-trapez',
        symbol: 'S-POD1-F1',
        moduleId: 'mod-s-attic',
        moduleCode: 'S-POD1',
        moduleName: 'Szafa pod skosem poddasza',
        partName: 'Front trapezowy lewy pod skos',
        category: 'FRONT',
        decorId: 'CASHMERE_MAT',
        materialName: 'Kaszmir Mat',
        thicknessMm: 18,
        lengthFinishedMm: 1765,
        widthFinishedMm: 596,
        lengthCutMm: 1761,
        widthCutMm: 592,
        quantity: 1,
        grainMode: 'NONE',
        edgeD1Mm: 2,
        edgeD2Mm: 2,
        edgeS1Mm: 2,
        edgeS2Mm: 2,
        areaFinishedM2: (1765 * 596) / 1e6,
        edgeTapeLinearMeters: 5.1,
        bevel: {
          shape: 'TRAPEZOID_TOP',
          heightLeftMm: 946,
          heightRightMm: 1765,
          bevelAngleDeg: 53.7,
          slopedEdgeLengthMm: 1011.2,
          notes: 'Okleina 2mm na krawędzi skośnej',
        },
        notes: 'Sprawdzić kierunek otwarcia pod skosem',
      },
      {
        id: 'p-corpus-side',
        symbol: 'K-D1-BOK-L',
        moduleId: 'mod-k1',
        moduleCode: 'K-D1',
        moduleName: 'Szafka dolna 1 drzwi',
        partName: 'Bok korpusu lewy',
        category: 'CORPUS',
        decorId: 'ANTHRACITE_MAT',
        materialName: 'Antracyt Mat',
        thicknessMm: 18,
        lengthFinishedMm: 720,
        widthFinishedMm: 560,
        lengthCutMm: 718.4,
        widthCutMm: 559.2,
        quantity: 2,
        grainMode: 'NONE',
        edgeD1Mm: 0.8,
        edgeD2Mm: 0,
        edgeS1Mm: 0.8,
        edgeS2Mm: 0.8,
        areaFinishedM2: (720 * 560 * 2) / 1e6,
        edgeTapeLinearMeters: 3.8,
        notes: 'Nut pod plecy HDF 8mm',
      },
      {
        id: 'p-hdf-back',
        symbol: 'K-D1-HDF',
        moduleId: 'mod-k1',
        moduleCode: 'K-D1',
        moduleName: 'Szafka dolna 1 drzwi',
        partName: 'Plecy HDF w nut',
        category: 'HDF',
        decorId: 'HDF_RAW',
        materialName: 'HDF Biały / Surowy',
        thicknessMm: 3,
        lengthFinishedMm: 700,
        widthFinishedMm: 579,
        lengthCutMm: 700,
        widthCutMm: 579,
        quantity: 1,
        grainMode: 'NONE',
        edgeD1Mm: 0,
        edgeD2Mm: 0,
        edgeS1Mm: 0,
        edgeS2Mm: 0,
        areaFinishedM2: (700 * 579) / 1e6,
        edgeTapeLinearMeters: 0,
        notes: '',
      },
      {
        id: 'p-sliding-mirror',
        symbol: 'S-PRZ1-LUSTRO',
        moduleId: 'mod-s-slide',
        moduleCode: 'S-PRZ1',
        moduleName: 'Szafa przesuwna z lustrem',
        partName: 'Tafla lustra pole dolne',
        category: 'GLASS_MIRROR',
        decorId: 'MIRROR_SILVER',
        materialName: 'Lustro Srebrne',
        thicknessMm: 4,
        lengthFinishedMm: 1226,
        widthFinishedMm: 878,
        lengthCutMm: 1226,
        widthCutMm: 878,
        quantity: 2,
        grainMode: 'NONE',
        edgeD1Mm: 0,
        edgeD2Mm: 0,
        edgeS1Mm: 0,
        edgeS2Mm: 0,
        areaFinishedM2: (1226 * 878 * 2) / 1e6,
        edgeTapeLinearMeters: 0,
        notes: 'Folia bezpieczna z tyłu lustra',
      },
    ],
    hardware: [
      {
        id: 'hw-1',
        name: 'Zawias puszkowy Ø35 cichy domyk 110°',
        category: 'HINGE',
        unit: 'szt.',
        quantity: 8,
        notes: 'Prowadniki H=0 w komplecie',
      },
      {
        id: 'hw-2',
        name: 'Tor górny i dolny systemu przesuwnego L=1800',
        category: 'SLIDING_TRACK',
        unit: 'kpl.',
        quantity: 1,
        notes: 'Aluminium anodowane czarne',
      },
    ],
    materialSummaries: [
      {
        key: 'FRONT_OAK_ARTISAN_18',
        category: 'FRONT',
        decorId: 'OAK_ARTISAN',
        materialName: 'Dąb Artisan',
        thicknessMm: 18,
        totalPartsCount: 1,
        netAreaM2: 0.43,
        estimatedSheets2800x2070: 1,
        edgeMetersByThickness: { '2': 2.75 },
      },
      {
        key: 'CORPUS_ANTHRACITE_18',
        category: 'CORPUS',
        decorId: 'ANTHRACITE_MAT',
        materialName: 'Antracyt Mat',
        thicknessMm: 18,
        totalPartsCount: 2,
        netAreaM2: 0.81,
        estimatedSheets2800x2070: 1,
        edgeMetersByThickness: { '0.8': 3.8 },
      },
    ],
    warnings: [
      {
        id: 'warn-1',
        severity: 'ERROR',
        moduleId: 'mod-s-attic',
        moduleCode: 'S-POD1',
        code: 'SLOPE_DOOR_COLLISION',
        title: 'Kolizja otwieranego frontu ze skosem dachu',
        message: 'Prawy górny narożnik frontu uderza w pochyły sufit przy kącie otwarcia 42°.',
        recommendation: 'Zmień stronę zawiasów na wyższy bok lub zastosuj system przesuwny.',
      },
    ],
    totals: {
      totalPartsQty: 7,
      frontAreaM2: 1.48,
      corpusAreaM2: 0.81,
      hdfAreaM2: 0.41,
      totalEdgeMeters: 11.65,
    },
  };

  return { project, calculation };
}

describe('Excel Exporter & Importer Round-Trip Suite', () => {
  it('generates a valid 7-sheet .xlsx workbook with frozen headers, bevel table, and CUT vs FINISHED supplier values', async () => {
    const { project, calculation } = createFixtureProjectAndCalculation();

    const cutBuffer = await generateProjectWorkbookBuffer(project, calculation, {
      dimensionMode: 'CUT',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 18,
    });

    expect(cutBuffer).toBeInstanceOf(Uint8Array);
    expect(cutBuffer.byteLength).toBeGreaterThan(3000);
    // Sygnatura ZIP (PK\x03\x04)
    expect(cutBuffer[0]).toBe(0x50);
    expect(cutBuffer[1]).toBe(0x4b);

    const wbCut = new ExcelJSRuntime.Workbook();
    await wbCut.xlsx.load(
      cutBuffer.buffer.slice(
        cutBuffer.byteOffset,
        cutBuffer.byteOffset + cutBuffer.byteLength
      ) as unknown as ExcelJSTypes.Buffer
    );

    const sheetNames = wbCut.worksheets.map((ws) => ws.name);
    expect(sheetNames).toEqual([...ORDERED_WORKBOOK_SHEETS]);
    expect(sheetNames).toHaveLength(8);

    // Weryfikacja zamrożonych nagłówków we wszystkich 8 arkuszach
    for (const ws of wbCut.worksheets) {
      expect(ws.views[0]?.state).toBe('frozen');
    }

    // Sprawdzenie arkusza Skosy i Przesuwne (kąt skosu 53.7° i długość 1011.2 mm)
    const slopesSheet = wbCut.getWorksheet(WORKBOOK_SHEET_NAMES.SLOPES_SLIDING)!;
    expect(slopesSheet.getRow(5).getCell(2).value).toBe('S-POD1-F1');
    expect(slopesSheet.getRow(5).getCell(13).value).toBe(53.7);
    expect(slopesSheet.getRow(5).getCell(14).value).toBe(1011.2);

    // Sprawdzenie arkusza Hurtownia e-Rozrys dla trybu CUT (712 x 592 mm)
    const supplierCutSheet = wbCut.getWorksheet(WORKBOOK_SHEET_NAMES.SUPPLIER_EROZRYS)!;
    expect(supplierCutSheet.getRow(1).getCell(3).value).toBe('Długość');
    expect(supplierCutSheet.getRow(1).getCell(4).value).toBe('Szerokość');
    expect(supplierCutSheet.getRow(2).getCell(3).value).toBe(712);
    expect(supplierCutSheet.getRow(2).getCell(4).value).toBe(592);

    // Porównanie z trybem FINISHED (716 x 596 mm)
    const finishedBuffer = await generateProjectWorkbookBuffer(project, calculation, {
      dimensionMode: 'FINISHED',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 25,
    });
    const wbFinished = new ExcelJSRuntime.Workbook();
    await wbFinished.xlsx.load(
      finishedBuffer.buffer.slice(
        finishedBuffer.byteOffset,
        finishedBuffer.byteOffset + finishedBuffer.byteLength
      ) as unknown as ExcelJSTypes.Buffer
    );
    const supplierFinishedSheet = wbFinished.getWorksheet(
      WORKBOOK_SHEET_NAMES.SUPPLIER_EROZRYS
    )!;
    expect(supplierFinishedSheet.getRow(2).getCell(3).value).toBe(716);
    expect(supplierFinishedSheet.getRow(2).getCell(4).value).toBe(596);
  });

  it('generates semicolon-delimited UTF-8 BOM CSV strings honoring CUT vs FINISHED and e-Rozrys vs CutRite profiles', () => {
    const { calculation } = createFixtureProjectAndCalculation();

    const csvCutErozrys = generateSupplierCsvString(calculation, {
      dimensionMode: 'CUT',
      supplierProfile: 'EROZRYS_CSV',
      wasteFactorPercent: 18,
    });

    expect(csvCutErozrys.charCodeAt(0)).toBe(0xfeff);
    const cutLines = csvCutErozrys.slice(1).trim().split('\r\n');
    expect(cutLines[0]).toBe(SUPPLIER_CSV_HEADERS.join(';'));
    expect(cutLines).toHaveLength(calculation.parts.length + 1);

    const firstCutCols = cutLines[1].split(';');
    expect(firstCutCols[0]).toBe('Dąb Artisan');
    expect(firstCutCols[1]).toBe('18');
    expect(firstCutCols[2]).toBe('712');
    expect(firstCutCols[3]).toBe('592');
    expect(firstCutCols[5]).toBe('TAK');
    expect(firstCutCols[6]).toBe('2');

    const csvFinishedCutrite = generateSupplierCsvString(calculation, {
      dimensionMode: 'FINISHED',
      supplierProfile: 'CUTRITE_CSV',
      wasteFactorPercent: 18,
    });
    const finLines = csvFinishedCutrite.slice(1).trim().split('\r\n');
    const firstFinCols = finLines[1].split(';');
    expect(firstFinCols[2]).toBe('716');
    expect(firstFinCols[3]).toBe('596');
    expect(firstFinCols[5]).toBe('1'); // CutRite kod słoja wzdłuż długości = 1
  });

  it('re-imports the full 3D StolarzProject losslessly 1:1 from exported .xlsx (including multi-chunk large projects)', async () => {
    const { project, calculation } = createFixtureProjectAndCalculation();

    const xlsxBytes = await generateProjectWorkbookBuffer(project, calculation);
    const reimportedFromUint8 = await parseProjectOrRawSheetFromBuffer(
      xlsxBytes,
      'Kuchnia_i_Poddasze_Kowalski.xlsx'
    );

    expect(reimportedFromUint8.kind).toBe('FULL_PROJECT');
    if (reimportedFromUint8.kind === 'FULL_PROJECT') {
      expect(reimportedFromUint8.project).toEqual(project);
    }

    // Test przekroczenia limitu 32 767 znaków pojedynczej komórki Excela (np. 45 modułów)
    const largeProject: StolarzProject = {
      ...project,
      id: 'proj-large-chunks',
      modules: Array.from({ length: 45 }, (_, idx) => ({
        ...project.modules[1],
        id: `mod-attic-${idx}`,
        code: `S-POD-${idx + 1}`,
        name: `Szafa poddaszowa segment nr ${idx + 1} z pełną konfiguracją skosów i okuć`,
        xMm: idx * 600,
      })),
    };

    const largeBuffer = await generateProjectWorkbookBuffer(largeProject, calculation);
    const reimportedLarge = await parseProjectOrRawSheetFromBuffer(
      largeBuffer.buffer as ArrayBuffer,
      'Duzy_Projekt_Poddasze.xlsx'
    );

    expect(reimportedLarge.kind).toBe('FULL_PROJECT');
    if (reimportedLarge.kind === 'FULL_PROJECT') {
      expect(reimportedLarge.project.modules).toHaveLength(45);
      expect(reimportedLarge.project).toEqual(largeProject);
    }
  });

  it('parses external architect .xlsx and .csv files into RAW_TABLE and maps columns to valid CabinetModule[] with diagnostics', async () => {
    // 1. Test zewnętrznego pliku CSV z polskimi nagłówkami
    const externalCsv =
      '\uFEFFSymbol;Nazwa szafki;Typ modułu;Szerokość;Wysokość;Głębokość;Ilość;Dekor frontu\r\n' +
      'KD-SZ;Szafka dolna 3 szuflady;Szafka z szufladami;800;720;560;2;Dąb Artisan\r\n' +
      'SP-1;Szafa na poddaszu;Poddasze skos;1600;2450;620;1;Kaszmir Mat\r\n' +
      'ERR-1;Błędny wiersz testowy;Szafka dolna;40;720;560;1;Biel Alpejska\r\n' +
      'SUMA;;;;;;3;\r\n';

    const csvBytes = new TextEncoder().encode(externalCsv);
    const parsedCsv = await parseProjectOrRawSheetFromBuffer(
      csvBytes,
      'zestawienie_architekta.csv'
    );

    expect(parsedCsv.kind).toBe('RAW_TABLE');
    if (parsedCsv.kind !== 'RAW_TABLE') return;

    expect(parsedCsv.headers).toEqual([
      'Symbol',
      'Nazwa szafki',
      'Typ modułu',
      'Szerokość',
      'Wysokość',
      'Głębokość',
      'Ilość',
      'Dekor frontu',
    ]);

    const guessedMapping = autoGuessColumnMapping(parsedCsv.headers);
    expect(guessedMapping.widthMmCol).toBe('Szerokość');
    expect(guessedMapping.heightMmCol).toBe('Wysokość');
    expect(guessedMapping.depthMmCol).toBe('Głębokość');
    expect(guessedMapping.quantityCol).toBe('Ilość');

    const mapped = mapRawRowsToCabinetModules(parsedCsv.rows, guessedMapping);
    // Pierwszy wiersz ma Ilość=2 -> 2 moduły, drugi wiersz Ilość=1 -> 1 moduł, trzeci błędny (szer. 40mm), czwarty SUMA pominięty
    expect(mapped.modules).toHaveLength(3);
    expect(mapped.modules[0].kind).toBe('BASE_DRAWERS');
    expect(mapped.modules[0].frontDecorId).toBe('OAK_ARTISAN');
    expect(mapped.modules[0].drawers?.count).toBe(3);
    expect(mapped.modules[1].xMm).toBe(800);
    expect(mapped.modules[2].kind).toBe('WARDROBE_ATTIC_SLOPED');
    expect(mapped.modules[2].atticSlope).toBeDefined();

    // Weryfikacja czytelnej diagnostyki dla błędnego wiersza nr 3
    expect(mapped.diagnostics).toHaveLength(1);
    expect(mapped.diagnostics[0].rowNumber).toBe(3);
    expect(mapped.diagnostics[0].field).toBe('widthMm');

    // 2. Test zewnętrznego pliku .xlsx (z wierszem tytułowym scalonym w wierszu 1 i tabelą od wiersza 2)
    const extWb = new ExcelJSRuntime.Workbook();
    const extSheet = extWb.addWorksheet('Zestawienie Kuchni');
    extSheet.mergeCells(1, 1, 1, 5);
    extSheet.getCell(1, 1).value = 'ZESTAWIENIE SZAFEK DLA WYKONAWCY';
    extSheet.getRow(2).values = ['Kod', 'Opis', 'Szer', 'Wys', 'Gł'];
    extSheet.getRow(3).values = ['W-1', 'Szafka wisząca klapa HF', 900, 720, 320];
    extSheet.getRow(4).values = ['SL-1', 'Słupek pod lodówkę', 600, 2120, 560];

    const rawXlsx = await extWb.xlsx.writeBuffer();
    const extBytes = new Uint8Array(rawXlsx as ArrayBuffer);
    const parsedXlsx = await parseProjectOrRawSheetFromBuffer(extBytes, 'klient_kuchnia.xlsx');

    expect(parsedXlsx.kind).toBe('RAW_TABLE');
    if (parsedXlsx.kind === 'RAW_TABLE') {
      const mappingXlsx = autoGuessColumnMapping(parsedXlsx.headers);
      const mappedXlsx = mapRawRowsToCabinetModules(parsedXlsx.rows, mappingXlsx);
      expect(mappedXlsx.diagnostics).toHaveLength(0);
      expect(mappedXlsx.modules).toHaveLength(2);
      expect(mappedXlsx.modules[0].kind).toBe('WALL_FLAP_BIFOLD');
      expect(mappedXlsx.modules[0].yMm).toBe(1420);
      expect(mappedXlsx.modules[1].kind).toBe('TALL_FRIDGE');
    }

    // Weryfikacja zgodności 1:1 liczby wierszy podglądu z arkuszami .xlsx (w tym przy obecności SLIDING_FILL)
    const { project, calculation } = createFixtureProjectAndCalculation();
    const calcWithSlidingFill: ProjectCalculationResult = {
      ...calculation,
      parts: [
        ...calculation.parts,
        {
          id: 'p-sliding-board',
          symbol: 'S-PRZ1-PLYTA',
          moduleId: 'mod-s-slide',
          moduleCode: 'S-PRZ1',
          moduleName: 'Szafa przesuwna z lustrem',
          partName: 'Wypełnienie skrzydła płyta górna',
          category: 'SLIDING_FILL',
          decorId: 'OAK_HALIFAX',
          materialName: 'Dąb Halifax',
          thicknessMm: 18,
          lengthFinishedMm: 1226,
          widthFinishedMm: 878,
          lengthCutMm: 1226,
          widthCutMm: 878,
          quantity: 2,
          grainMode: 'LENGTH',
          edgeD1Mm: 0,
          edgeD2Mm: 0,
          edgeS1Mm: 0,
          edgeS2Mm: 0,
          areaFinishedM2: (1226 * 878 * 2) / 1e6,
          edgeTapeLinearMeters: 0,
          notes: '',
        },
      ],
    };
    const preview = getExcelExportPreview(project, calcWithSlidingFill, {
      dimensionMode: 'CUT',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 18,
    });
    expect(preview.sheets).toHaveLength(8);
    expect(preview.sheets[1].sheetName).toBe(WORKBOOK_SHEET_NAMES.FRONTS_VISIBLE);
    expect(preview.sheets[1].rowCount).toBe(2); // wyłącznie category === 'FRONT' (1:1 z arkuszem 2)
    expect(preview.sheets[4].sheetName).toBe(WORKBOOK_SHEET_NAMES.SLOPES_SLIDING);
    expect(preview.sheets[4].rowCount).toBe(3); // 1 skos + 1 lustro + 1 SLIDING_FILL
    expect(preview.sheets[5].sheetName).toBe(WORKBOOK_SHEET_NAMES.COUNTERTOPS_CNC);
    expect(preview.sheets[5].rowCount).toBe(0);
    expect(preview.estimatedBoardsTotal).toBe(2);
  });
});
