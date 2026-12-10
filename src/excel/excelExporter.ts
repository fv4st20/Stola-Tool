import * as ExcelJSNamespace from 'exceljs';
import type ExcelJSTypes from 'exceljs';
import type {
  CabinetModule,
  CountertopCncCutout,
  CutlistPart,
  EngineeringWarning,
  HardwareItem,
  MaterialGroupSummary,
  ProjectCalculationResult,
  StolarzProject,
} from '../types/domain';
import {
  buildSupplierPartNotes,
  buildWorkshopNotes,
  DEFAULT_EXCEL_EXPORT_OPTIONS,
  estimateSheets2800x2070WithWaste,
  type ExcelExportOptions,
  formatBevelShapePl,
  formatEdgeForSupplier,
  formatGrainForSupplier,
  formatGrainHumanPl,
  formatHardwareCategoryPl,
  formatHingeDrillingPl,
  formatPartCategoryPl,
  normalizeExportOptions,
  ORDERED_WORKBOOK_SHEETS,
  PROJECT_JSON_CHUNK_SIZE,
  PROJECT_JSON_MARKER,
  resolveSupplierPrimaryDimensions,
  roundMm,
  sanitizeFileNameSlug,
  SUPPLIER_CSV_HEADERS,
  SUPPLIER_PROFILES,
  WORKBOOK_SHEET_NAMES,
} from './supplierProfiles';
import { resolvePartViyarMeta } from './viyarExporter';

export {
  DEFAULT_EXCEL_EXPORT_OPTIONS,
  ORDERED_WORKBOOK_SHEETS,
  PROJECT_JSON_MARKER,
  sanitizeFileNameSlug,
  SUPPLIER_CSV_HEADERS,
  SUPPLIER_PROFILES,
  WORKBOOK_SHEET_NAMES,
};
export type { ExcelExportOptions };

const ExcelJSRuntime: typeof ExcelJSTypes =
  (ExcelJSNamespace as unknown as { default?: typeof ExcelJSTypes }).default ??
  (ExcelJSNamespace as unknown as typeof ExcelJSTypes);

const UTF8_BOM = '\uFEFF';

const COLORS = {
  headerBg: 'FF181B22',
  headerText: 'FFF3F4F6',
  bannerBg: 'FF111318',
  bannerAccentText: 'FFE59934',
  subHeaderBg: 'FFE5E7EB',
  subHeaderText: 'FF111318',
  zebraBg: 'FFF9FAFB',
  whiteBg: 'FFFFFFFF',
  totalsBg: 'FFFEF3C7',
  edgeHighlightBg: 'FFFFFBEB',
  edgeHighlightText: 'FFB45309',
  warnBg: 'FFFEF3C7',
  warnText: 'FF92400E',
  errorBg: 'FFFEE2E2',
  errorText: 'FF991B1B',
  okBg: 'FFD1FAE5',
  okText: 'FF065F46',
  borderThin: 'FFD1D5DB',
  borderStrong: 'FF6B7280',
  amberBorder: 'FFE59934',
} as const;

export interface ExcelSheetPreviewStat {
  sheetName: string;
  rowCount: number;
  purpose: string;
}

export interface ExcelExportPreview {
  effectiveOptions: ExcelExportOptions;
  suggestedFileName: string;
  sheets: ExcelSheetPreviewStat[];
  csvRowCount: number;
  estimatedBoardsTotal: number;
  totalPartsQty: number;
}

export function getExcelExportPreview(
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options?: Partial<ExcelExportOptions>
): ExcelExportPreview {
  const effective = normalizeExportOptions(options);
  const slug = sanitizeFileNameSlug(project.name || 'Projekt_StolarzCAD');
  const dimSuffix = effective.dimensionMode === 'FINISHED' ? 'wym-gotowy' : 'wym-ciecia';

  let suggestedFileName = `${slug}_zamowienie.xlsx`;
  if (effective.supplierProfile === 'EROZRYS_CSV') {
    suggestedFileName = `${slug}_e-rozrys_${dimSuffix}.csv`;
  } else if (effective.supplierProfile === 'CUTRITE_CSV') {
    suggestedFileName = `${slug}_cutrite_${dimSuffix}.csv`;
  }

  const frontParts = calculation.parts.filter((p) => p.category === 'FRONT');
  const corpusParts = calculation.parts.filter((p) => p.category === 'CORPUS');
  const hdfParts = calculation.parts.filter((p) => p.category === 'HDF');
  const slopeAndSlidingParts = calculation.parts.filter(
    (p) =>
      Boolean(p.bevel) || p.category === 'SLIDING_FILL' || p.category === 'GLASS_MIRROR'
  );
  const countertopParts = calculation.parts.filter((p) => p.category === 'COUNTERTOP');

  const estimatedBoardsTotal = calculation.materialSummaries.reduce(
    (acc, item) =>
      acc +
      estimateSheets2800x2070WithWaste(
        item.netAreaM2,
        item.category,
        effective.wasteFactorPercent,
        item.sheetLengthMm,
        item.sheetWidthMm
      ),
    0
  );

  const sheets: ExcelSheetPreviewStat[] = [
    {
      sheetName: WORKBOOK_SHEET_NAMES.SUMMARY_HARDWARE,
      rowCount:
        calculation.materialSummaries.length +
        calculation.hardware.length +
        calculation.warnings.length,
      purpose: 'Płyty 2800×2070, obrzeża mb, okucia i ostrzeżenia',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.FRONTS_VISIBLE,
      rowCount: frontParts.length,
      purpose: 'Fronty drzwi/szuflad/klap, blendy, cokoły i boki widoczne',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.CORPUS_DRAWERS,
      rowCount: corpusParts.length,
      purpose: 'Boki, wieńce, trawersy, półki, przegrody i szuflady',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.BACKS_HDF,
      rowCount: hdfParts.length,
      purpose: 'Plecy szafek i dna szuflad z płyty HDF',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.SLOPES_SLIDING,
      rowCount: slopeAndSlidingParts.length,
      purpose: 'Kąty cięcia skosów poddasza oraz skrzydła/lustra przesuwne',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.COUNTERTOPS_CNC,
      rowCount: countertopParts.length,
      purpose: 'Odcinki blatów HPL (12/38 mm), wycięcia pod indukcję/zlew i Eurozłącza CNC',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.SUPPLIER_EROZRYS,
      rowCount: calculation.parts.length,
      purpose:
        effective.dimensionMode === 'FINISHED'
          ? 'Tabela hurtowni (wymiar główny: GOTOWY z okleiną)'
          : 'Tabela hurtowni (wymiar główny: CIĘCIE bez okleiny)',
    },
    {
      sheetName: WORKBOOK_SHEET_NAMES.PROJECT_DATA,
      rowCount: project.modules.length,
      purpose: 'Tabela modułów + bezstratny zapis projektu 3D (JSON)',
    },
  ];

  return {
    effectiveOptions: effective,
    suggestedFileName,
    sheets,
    csvRowCount: calculation.parts.length,
    estimatedBoardsTotal,
    totalPartsQty: calculation.totals.totalPartsQty,
  };
}

export async function generateProjectWorkbookBuffer(
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options?: Partial<ExcelExportOptions>
): Promise<Uint8Array> {
  const effectiveOptions = normalizeExportOptions(options);
  const workbook = new ExcelJSRuntime.Workbook();
  workbook.creator = 'StolarzCAD 3D';
  workbook.lastModifiedBy = 'StolarzCAD 3D';
  workbook.created = new Date();
  workbook.modified = new Date();

  buildSummaryAndHardwareSheet(workbook, project, calculation, effectiveOptions);

  const frontAndVisibleParts = calculation.parts.filter((p) => p.category === 'FRONT');
  buildDetailedCutlistSheet(
    workbook,
    WORKBOOK_SHEET_NAMES.FRONTS_VISIBLE,
    `ZESTAWIENIE FRONTÓW I ELEMENTÓW WIDOCZNYCH — ${project.name}`,
    frontAndVisibleParts,
    project,
    calculation
  );

  const corpusAndDrawerParts = calculation.parts.filter((p) => p.category === 'CORPUS');
  buildDetailedCutlistSheet(
    workbook,
    WORKBOOK_SHEET_NAMES.CORPUS_DRAWERS,
    `ZESTAWIENIE KORPUSÓW I SZUFLAD — ${project.name}`,
    corpusAndDrawerParts,
    project,
    calculation
  );

  const hdfParts = calculation.parts.filter((p) => p.category === 'HDF');
  buildHdfSheet(workbook, project, calculation, hdfParts);

  buildSlopesAndSlidingSheet(workbook, project, calculation);

  buildCountertopsAndCncSheet(workbook, project, calculation);

  buildSupplierErozrysSheet(workbook, project, calculation, effectiveOptions);

  buildProjectDataSheet(workbook, project);

  const rawBuffer = await workbook.xlsx.writeBuffer();
  if (ArrayBuffer.isView(rawBuffer)) {
    const out = new Uint8Array(rawBuffer.byteLength);
    out.set(new Uint8Array(rawBuffer.buffer, rawBuffer.byteOffset, rawBuffer.byteLength));
    return out;
  }
  return new Uint8Array(rawBuffer as ArrayBuffer);
}

export function generateSupplierCsvString(
  calculation: ProjectCalculationResult,
  options: ExcelExportOptions
): string {
  const effective = normalizeExportOptions(options);
  const lines: string[] = [SUPPLIER_CSV_HEADERS.join(';')];

  for (const part of calculation.parts) {
    const primaryDims = resolveSupplierPrimaryDimensions(part, effective.dimensionMode);
    const grainCode = formatGrainForSupplier(part.grainMode, effective.supplierProfile);
    const notes = buildSupplierPartNotes(part, effective.dimensionMode);

    const rowValues: (string | number)[] = [
      part.materialName,
      part.thicknessMm,
      primaryDims.lengthMm,
      primaryDims.widthMm,
      part.quantity,
      grainCode,
      formatEdgeForSupplier(part.edgeD1Mm),
      formatEdgeForSupplier(part.edgeD2Mm),
      formatEdgeForSupplier(part.edgeS1Mm),
      formatEdgeForSupplier(part.edgeS2Mm),
      part.symbol,
      notes,
    ];

    lines.push(rowValues.map(escapeCsvCell).join(';'));
  }

  return UTF8_BOM + lines.join('\r\n') + '\r\n';
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(roundMm(value)) : '0';
  }
  const normalized = String(value).replace(/\r?\n+/g, ' ').trim();
  if (normalized.includes(';') || normalized.includes('"')) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

/* ==========================================================================
   Sheet 1: Podsumowanie i Okucia
   ========================================================================== */

function buildSummaryAndHardwareSheet(
  workbook: ExcelJSTypes.Workbook,
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options: ExcelExportOptions
): void {
  const sheet = workbook.addWorksheet(WORKBOOK_SHEET_NAMES.SUMMARY_HARDWARE, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  addBannerRow(
    sheet,
    1,
    11,
    `STOLARZCAD 3D — KARTA ZAMÓWIENIA I ZESTAWIENIE MATERIAŁOWE: ${project.name.toUpperCase()}`
  );

  // Metadane projektu w czytelnym układzie 2 kolumn par klucz-wartość
  const assemblyLabel =
    project.globalJoinery.assemblyMode === 'SIDES_THROUGH'
      ? 'Boki przelotowe (wieńce wpuszczane)'
      : 'Boki stojące na wieńcu dolnym';
  const backLabel =
    project.globalJoinery.backMountMode === 'GROOVED'
      ? `Wpuszczane w nut (${project.globalJoinery.backGrooveDepthMm} mm)`
      : 'Nakładane z tyłu (-2 mm)';
  const dimModeLabel =
    options.dimensionMode === 'FINISHED'
      ? 'Wymiar gotowy (z okleiną)'
      : 'Wymiar cięcia (bez okleiny)';

  const metaPairs: [string, string, string, string][] = [
    [
      'Projekt:',
      project.name || 'Bez nazwy',
      'Klient / Inwestycja:',
      project.clientName || '—',
    ],
    [
      'Wymiary pomieszczenia:',
      `${project.roomWidthMm} × ${project.roomHeightMm} × ${project.roomDepthMm} mm`,
      'Liczba modułów / formatek:',
      `${project.modules.length} mod. / ${calculation.totals.totalPartsQty} szt.`,
    ],
    [
      'Konstrukcja korpusów:',
      `${assemblyLabel} | Korpus ${project.globalJoinery.corpusThicknessMm} mm, Front ${project.globalJoinery.frontThicknessMm} mm`,
      'Montaż pleców HDF:',
      `${backLabel} | HDF ${project.globalJoinery.hdfThicknessMm} mm`,
    ],
    [
      'Tryb główny hurtowni:',
      dimModeLabel,
      'Założony naddatek odpadu:',
      `${options.wasteFactorPercent}% (arkusz bazowy 2800 × 2070 mm = 5.80 m²)`,
    ],
  ];

  let currentRow = 3;
  for (const [k1, v1, k2, v2] of metaPairs) {
    const row = sheet.getRow(currentRow);
    row.getCell(1).value = k1;
    row.getCell(1).font = { bold: true, size: 10, color: { argb: 'FF374151' } };
    sheet.mergeCells(currentRow, 2, currentRow, 5);
    row.getCell(2).value = v1;
    row.getCell(2).font = { size: 10, color: { argb: 'FF111827' } };

    row.getCell(6).value = k2;
    row.getCell(6).font = { bold: true, size: 10, color: { argb: 'FF374151' } };
    sheet.mergeCells(currentRow, 7, currentRow, 11);
    row.getCell(7).value = v2;
    row.getCell(7).font = { size: 10, color: { argb: 'FF111827' } };
    row.height = 19;
    currentRow++;
  }

  currentRow++;

  // Sekcja 1: Podsumowanie płyt i obrzeży
  addSectionTitleRow(
    sheet,
    currentRow,
    13,
    `1. ZESTAWIENIE PŁYT MEBLOWYCH, TAFLI VIYAR I OBRZEŻY (ODPAD +${options.wasteFactorPercent}%)`
  );
  currentRow++;

  const matHeaders = [
    'Lp.',
    'Grupa elementów',
    'Materiał / Dekor',
    'Kod Viyar',
    'Format arkusza',
    'Grubość [mm]',
    'Sztuk',
    'Pow. netto [m²]',
    'Płyty [szt.]',
    'Obrzeże 0.8 mm [mb]',
    'Obrzeże 1.0 mm [mb]',
    'Obrzeże 2.0 mm [mb]',
    'Obrzeża razem [mb]',
  ];
  styleTableHeaderRow(sheet, currentRow, matHeaders);
  currentRow++;

  let sumParts = 0;
  let sumArea = 0;
  let sumSheets = 0;
  let sumEdge08 = 0;
  let sumEdge10 = 0;
  let sumEdge20 = 0;
  let sumEdgeAll = 0;

  calculation.materialSummaries.forEach((mat: MaterialGroupSummary, idx: number) => {
    const sLen = mat.sheetLengthMm ?? 2800;
    const sWid = mat.sheetWidthMm ?? 2070;
    const samplePart = calculation.parts.find(
      (p) => p.decorId === mat.decorId && p.thicknessMm === mat.thicknessMm
    );
    const resolvedViyarCode =
      mat.viyarArticleCode ||
      (samplePart ? resolvePartViyarMeta(samplePart, project, calculation).articleCode : '—');

    const sheetsEst = estimateSheets2800x2070WithWaste(
      mat.netAreaM2,
      mat.category,
      options.wasteFactorPercent,
      sLen,
      sWid
    );
    const e08 = readEdgeMetersForThickness(mat.edgeMetersByThickness, 0.8);
    const e10 = readEdgeMetersForThickness(mat.edgeMetersByThickness, 1);
    const e20 = readEdgeMetersForThickness(mat.edgeMetersByThickness, 2);
    const eTotal = Object.values(mat.edgeMetersByThickness).reduce((a, b) => a + b, 0);

    sumParts += mat.totalPartsCount;
    sumArea += mat.netAreaM2;
    sumSheets += sheetsEst;
    sumEdge08 += e08;
    sumEdge10 += e10;
    sumEdge20 += e20;
    sumEdgeAll += eTotal;

    const row = sheet.getRow(currentRow);
    const values = [
      idx + 1,
      formatPartCategoryPl(mat.category),
      mat.materialName,
      resolvedViyarCode,
      `${sLen}×${sWid}`,
      mat.thicknessMm,
      mat.totalPartsCount,
      round2(mat.netAreaM2),
      sheetsEst,
      round2(e08),
      round2(e10),
      round2(e20),
      round2(eTotal),
    ];
    populateDataRow(row, values, idx % 2 === 1, [1, 6, 7, 8, 9, 10, 11, 12, 13]);
    row.getCell(8).numFmt = '0.00';
    row.getCell(10).numFmt = '0.00';
    row.getCell(11).numFmt = '0.00';
    row.getCell(12).numFmt = '0.00';
    row.getCell(13).numFmt = '0.00';
    currentRow++;
  });

  const matTotalRow = sheet.getRow(currentRow);
  populateTotalsRow(
    matTotalRow,
    [
      '',
      'RAZEM MATERIAŁY',
      '',
      '',
      '',
      '',
      sumParts,
      round2(sumArea),
      sumSheets,
      round2(sumEdge08),
      round2(sumEdge10),
      round2(sumEdge20),
      round2(sumEdgeAll),
    ],
    [7, 8, 9, 10, 11, 12, 13]
  );
  matTotalRow.getCell(8).numFmt = '0.00';
  matTotalRow.getCell(10).numFmt = '0.00';
  matTotalRow.getCell(11).numFmt = '0.00';
  matTotalRow.getCell(12).numFmt = '0.00';
  matTotalRow.getCell(13).numFmt = '0.00';
  currentRow += 2;

  // Sekcja 2: Zestawienie okuć
  addSectionTitleRow(sheet, currentRow, 8, '2. ZESTAWIENIE OKUĆ, PROWADNIC I PROFILI MEBLOWYCH');
  currentRow++;

  const hwHeaders = [
    'Lp.',
    'Kategoria',
    'Nazwa okucia / systemu',
    'Ilość',
    'Jedn.',
    'Uwagi i specyfikacja montażowa',
  ];
  styleTableHeaderRow(sheet, currentRow, hwHeaders);
  currentRow++;

  if (calculation.hardware.length === 0) {
    const emptyRow = sheet.getRow(currentRow);
    populateDataRow(emptyRow, [1, '—', 'Brak wyliczonych okuć w projekcie', 0, 'szt.', '—'], false, [1, 4]);
    currentRow++;
  } else {
    calculation.hardware.forEach((hw: HardwareItem, idx: number) => {
      const row = sheet.getRow(currentRow);
      populateDataRow(
        row,
        [
          idx + 1,
          formatHardwareCategoryPl(hw.category),
          hw.name,
          round2(hw.quantity),
          hw.unit,
          hw.notes || '—',
        ],
        idx % 2 === 1,
        [1, 4]
      );
      currentRow++;
    });
  }

  currentRow++;

  // Sekcja 3: Aktywne ostrzeżenia technologiczne
  addSectionTitleRow(
    sheet,
    currentRow,
    8,
    '3. KONTROLA TECHNOLOGICZNA I KOLIZJE ZE SKOSEM PODDASZA'
  );
  currentRow++;

  const warnHeaders = [
    'Poziom',
    'Moduł',
    'Kod kontroli',
    'Opis problemu',
    'Szczegóły geometryczne',
    'Zalecenie stolarskie',
  ];
  styleTableHeaderRow(sheet, currentRow, warnHeaders);
  currentRow++;

  if (calculation.warnings.length === 0) {
    const okRow = sheet.getRow(currentRow);
    populateDataRow(
      okRow,
      [
        'OK',
        'Wszystkie',
        'BRAK_KOLIZJI',
        'Brak ostrzeżeń technologicznych',
        'Wszystkie fronty, zawiasy Ø35 i skosy mieszczą się w światłach otwarcia.',
        'Gotowe do przekazania na produkcję.',
      ],
      false,
      []
    );
    applyRowStatusFill(okRow, 6, COLORS.okBg, COLORS.okText);
    currentRow++;
  } else {
    calculation.warnings.forEach((warn: EngineeringWarning, idx: number) => {
      const row = sheet.getRow(currentRow);
      const sevPl =
        warn.severity === 'ERROR'
          ? 'BŁĄD / KOLIZJA'
          : warn.severity === 'WARNING'
            ? 'OSTRZEŻENIE'
            : 'INFO';
      populateDataRow(
        row,
        [
          sevPl,
          warn.moduleCode || warn.fixtureCode || 'Projekt',
          warn.code,
          warn.title,
          warn.message,
          warn.recommendation,
        ],
        idx % 2 === 1,
        []
      );
      if (warn.severity === 'ERROR') {
        applyRowStatusFill(row, 6, COLORS.errorBg, COLORS.errorText);
      } else if (warn.severity === 'WARNING') {
        applyRowStatusFill(row, 6, COLORS.warnBg, COLORS.warnText);
      }
      currentRow++;
    });
  }

  autoFitWorksheetColumns(sheet, 13, { minWidth: 10, maxWidth: 48, skipRows: [1] });
}

function readEdgeMetersForThickness(
  record: Record<string, number>,
  targetMm: number
): number {
  let sum = 0;
  for (const [key, val] of Object.entries(record)) {
    const parsed = parseFloat(key.replace(',', '.'));
    if (Number.isFinite(parsed) && Math.abs(parsed - targetMm) < 0.05) {
      sum += val;
    }
  }
  return sum;
}

/* ==========================================================================
   Sheets 2 & 3: Fronty i Widoczne / Korpusy i Szuflady
   ========================================================================== */

const DETAILED_CUTLIST_HEADERS = [
  'Lp.',
  'Symbol',
  'Szafka',
  'Nazwa elementu',
  'Materiał/Dekor',
  'Kod Viyar',
  'Grubość [mm]',
  'Dł. gotowa [mm]',
  'Szer. gotowa [mm]',
  'Dł. cięcia [mm]',
  'Szer. cięcia [mm]',
  'Szt.',
  'Słój',
  'Obrzeże D1',
  'Obrzeże D2',
  'Obrzeże S1',
  'Obrzeże S2',
  'Nawierty Ø35',
  'Skos / Uwagi',
];

function buildDetailedCutlistSheet(
  workbook: ExcelJSTypes.Workbook,
  sheetName: string,
  bannerTitle: string,
  parts: CutlistPart[],
  project: StolarzProject,
  calculation: ProjectCalculationResult
): void {
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  const colCount = DETAILED_CUTLIST_HEADERS.length;
  addBannerRow(sheet, 1, colCount, bannerTitle);

  const subRow = sheet.getRow(2);
  sheet.mergeCells(2, 1, 2, colCount);
  subRow.getCell(1).value =
    'Zasada odejmowania okleiny: krawędzie D1, D2 biegną wzdłuż długości (odejmowane od szerokości); krawędzie S1, S2 biegną wzdłuż szerokości (odejmowane od długości).';
  subRow.getCell(1).font = { italic: true, size: 9.5, color: { argb: 'FF4B5563' } };
  subRow.height = 18;

  styleTableHeaderRow(sheet, 3, DETAILED_CUTLIST_HEADERS);

  let rowIdx = 4;
  let totalQty = 0;
  let totalAreaM2 = 0;

  parts.forEach((part, idx) => {
    totalQty += part.quantity;
    totalAreaM2 += part.areaFinishedM2;
    const viyarMeta = resolvePartViyarMeta(part, project, calculation);

    const row = sheet.getRow(rowIdx);
    const values = [
      idx + 1,
      part.symbol,
      `${part.moduleCode} (${part.moduleName})`,
      part.partName,
      part.materialName,
      viyarMeta.articleCode,
      part.thicknessMm,
      roundMm(part.lengthFinishedMm),
      roundMm(part.widthFinishedMm),
      roundMm(part.lengthCutMm),
      roundMm(part.widthCutMm),
      part.quantity,
      formatGrainHumanPl(part.grainMode),
      formatEdgeCellLabel(part.edgeD1Mm),
      formatEdgeCellLabel(part.edgeD2Mm),
      formatEdgeCellLabel(part.edgeS1Mm),
      formatEdgeCellLabel(part.edgeS2Mm),
      formatHingeDrillingPl(part.hingeDrilling),
      buildWorkshopNotes(part) || '—',
    ];

    populateDataRow(row, values, idx % 2 === 1, [1, 7, 8, 9, 10, 11, 12]);

    // Wyróżnienie aktywnych obrzeży (np. 2.0 mm / 0.8 mm)
    [14, 15, 16, 17].forEach((colIndex, edgePos) => {
      const edgeVal = [part.edgeD1Mm, part.edgeD2Mm, part.edgeS1Mm, part.edgeS2Mm][edgePos];
      const cell = row.getCell(colIndex);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      if (edgeVal > 0) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: COLORS.edgeHighlightBg },
        };
        cell.font = { bold: true, size: 10, color: { argb: COLORS.edgeHighlightText } };
      }
    });

    rowIdx++;
  });

  const totalRow = sheet.getRow(rowIdx);
  populateTotalsRow(
    totalRow,
    [
      '',
      'SUMA',
      `${parts.length} pozycji`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalQty,
      `Pow. łącznie: ${round2(totalAreaM2)} m²`,
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [12]
  );

  autoFitWorksheetColumns(sheet, colCount, { minWidth: 9, maxWidth: 46, skipRows: [1, 2] });
}

function formatEdgeCellLabel(edgeMm: number): string {
  if (!edgeMm || edgeMm <= 0) return '—';
  return `${edgeMm} mm`;
}

/* ==========================================================================
   Sheet 4: Plecy HDF
   ========================================================================== */

function buildHdfSheet(
  workbook: ExcelJSTypes.Workbook,
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  hdfParts: CutlistPart[]
): void {
  const sheet = workbook.addWorksheet(WORKBOOK_SHEET_NAMES.BACKS_HDF, {
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  const headers = [
    'Lp.',
    'Symbol',
    'Szafka',
    'Nazwa elementu',
    'Materiał',
    'Kod Viyar',
    'Grubość [mm]',
    'Dł. gotowa [mm]',
    'Szer. gotowa [mm]',
    'Dł. cięcia [mm]',
    'Szer. cięcia [mm]',
    'Szt.',
    'Pow. [m²]',
    'Skos / Uwagi montażowe',
  ];

  addBannerRow(sheet, 1, headers.length, `PLECY SZAFEK I DNA SZUFLAD HDF — ${project.name}`);
  const subRow = sheet.getRow(2);
  sheet.mergeCells(2, 1, 2, headers.length);
  subRow.getCell(1).value =
    project.globalJoinery.backMountMode === 'GROOVED'
      ? `Tryb domyślny: plecy wpuszczane w nut (głębokość nutu ${project.globalJoinery.backGrooveDepthMm} mm, odsunięcie ${project.globalJoinery.backGrooveSetbackMm} mm).`
      : 'Tryb domyślny: plecy nakładane na tył korpusu (-2 mm od obrysu zewnętrznego).';
  subRow.getCell(1).font = { italic: true, size: 9.5, color: { argb: 'FF4B5563' } };
  subRow.height = 18;

  styleTableHeaderRow(sheet, 3, headers);

  let rowIdx = 4;
  let totalQty = 0;
  let totalArea = 0;

  hdfParts.forEach((part, idx) => {
    totalQty += part.quantity;
    totalArea += part.areaFinishedM2;
    const viyarMeta = resolvePartViyarMeta(part, project, calculation);

    const row = sheet.getRow(rowIdx);
    populateDataRow(
      row,
      [
        idx + 1,
        part.symbol,
        `${part.moduleCode} (${part.moduleName})`,
        part.partName,
        part.materialName,
        viyarMeta.articleCode,
        part.thicknessMm,
        roundMm(part.lengthFinishedMm),
        roundMm(part.widthFinishedMm),
        roundMm(part.lengthCutMm),
        roundMm(part.widthCutMm),
        part.quantity,
        round2(part.areaFinishedM2),
        buildWorkshopNotes(part) || 'Bez okleiny',
      ],
      idx % 2 === 1,
      [1, 7, 8, 9, 10, 11, 12, 13]
    );
    row.getCell(13).numFmt = '0.00';
    rowIdx++;
  });

  const totalRow = sheet.getRow(rowIdx);
  populateTotalsRow(
    totalRow,
    [
      '',
      'SUMA HDF',
      `${hdfParts.length} pozycji`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalQty,
      round2(totalArea),
      '',
    ],
    [12, 13]
  );
  totalRow.getCell(13).numFmt = '0.00';

  autoFitWorksheetColumns(sheet, headers.length, { minWidth: 9, maxWidth: 46, skipRows: [1, 2] });
}

/* ==========================================================================
   Sheet 5: Skosy i Przesuwne
   ========================================================================== */

function buildSlopesAndSlidingSheet(
  workbook: ExcelJSTypes.Workbook,
  project: StolarzProject,
  calculation: ProjectCalculationResult
): void {
  const sheet = workbook.addWorksheet(WORKBOOK_SHEET_NAMES.SLOPES_SLIDING, {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const colCount = 15;
  addBannerRow(
    sheet,
    1,
    colCount,
    `KARTA TECHNOLOGICZNA: SKOSY NA PODDASZU ORAZ SYSTEMY DRZWI PRZESUWNYCH — ${project.name}`
  );

  addSectionTitleRow(
    sheet,
    3,
    colCount,
    'A. TABELA CIĘĆ KĄTOWYCH PODDASZA (TRAPEZY, TRÓJKĄTY, BOKI ZE SKOSEM TYLNYM)'
  );

  const bevelHeaders = [
    'Lp.',
    'Symbol',
    'Szafka',
    'Nazwa elementu',
    'Materiał/Dekor',
    'Grubość [mm]',
    'Formatka bazowa [mm]',
    'Geometria skosu',
    'Wys. lewa [mm]',
    'Wys. prawa [mm]',
    'Głęb. dół [mm]',
    'Głęb. góra [mm]',
    'Kąt °',
    'Dł. skosu [mm]',
    'Szt. / Uwagi',
  ];
  styleTableHeaderRow(sheet, 4, bevelHeaders);

  const slopedParts = calculation.parts.filter((p) => Boolean(p.bevel));
  let currentRow = 5;

  if (slopedParts.length === 0) {
    const emptyRow = sheet.getRow(currentRow);
    populateDataRow(
      emptyRow,
      [
        '—',
        '—',
        '—',
        'Brak elementów trapezowych lub trójkątnych w bieżącym projekcie',
        '—',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ],
      false,
      []
    );
    currentRow++;
  } else {
    slopedParts.forEach((part, idx) => {
      const bevel = part.bevel!;
      const row = sheet.getRow(currentRow);
      populateDataRow(
        row,
        [
          idx + 1,
          part.symbol,
          part.moduleCode,
          part.partName,
          part.materialName,
          part.thicknessMm,
          `${roundMm(part.lengthCutMm)} × ${roundMm(part.widthCutMm)}`,
          formatBevelShapePl(bevel.shape),
          roundMm(bevel.heightLeftMm),
          roundMm(bevel.heightRightMm),
          bevel.depthBottomMm !== undefined ? roundMm(bevel.depthBottomMm) : '—',
          bevel.depthTopMm !== undefined ? roundMm(bevel.depthTopMm) : '—',
          roundMm(bevel.bevelAngleDeg),
          roundMm(bevel.slopedEdgeLengthMm),
          `${part.quantity} szt.${bevel.notes ? ` | ${bevel.notes}` : ''}`,
        ],
        idx % 2 === 1,
        [1, 6, 9, 10, 13, 14]
      );
      currentRow++;
    });
  }

  currentRow += 2;
  addSectionTitleRow(
    sheet,
    currentRow,
    12,
    'B. SYSTEMY DRZWI PRZESUWNYCH — SKRZYDŁA, SZPROSY POZIOME I WYPEŁNIENIA (PŁYTA / LUSTRO / LACOBEL)'
  );
  currentRow++;

  const slidingHeaders = [
    'Lp.',
    'Symbol / Moduł',
    'Szafka',
    'Element / Wypełnienie',
    'Materiał / Tafla',
    'Grubość [mm]',
    'Wys. cięcia [mm]',
    'Szer. cięcia [mm]',
    'Szt.',
    'Słój',
    'Parametry torów i rączek',
    'Uwagi montażowe',
  ];
  styleTableHeaderRow(sheet, currentRow, slidingHeaders);
  currentRow++;

  const slidingModules = project.modules.filter((m) => Boolean(m.slidingSystem));
  const slidingParts = calculation.parts.filter(
    (p) => p.category === 'SLIDING_FILL' || p.category === 'GLASS_MIRROR'
  );

  if (slidingParts.length === 0 && slidingModules.length === 0) {
    const emptyRow = sheet.getRow(currentRow);
    populateDataRow(
      emptyRow,
      [
        '—',
        '—',
        '—',
        'Brak systemów drzwi przesuwnych w bieżącym projekcie',
        '—',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ],
      false,
      []
    );
    currentRow++;
  } else {
    const modLookup = new Map<string, CabinetModule>(
      project.modules.map((m) => [m.id, m])
    );
    slidingParts.forEach((part, idx) => {
      const parentMod = modLookup.get(part.moduleId);
      const sys = parentMod?.slidingSystem;
      const sysSummary = sys
        ? `${sys.doorCount} skrz. | zakładka ${sys.handleOverlapWidthMm} mm | odjęcie torów ${sys.trackHeightDeductionMm} mm | rączki -${sys.stileWidthDeductionMm} mm | szpros ${sys.muntinGapMm} mm`
        : 'System przesuwny';

      const row = sheet.getRow(currentRow);
      populateDataRow(
        row,
        [
          idx + 1,
          part.symbol,
          part.moduleCode,
          part.partName,
          part.materialName,
          part.thicknessMm,
          roundMm(part.lengthCutMm),
          roundMm(part.widthCutMm),
          part.quantity,
          formatGrainHumanPl(part.grainMode),
          sysSummary,
          part.notes || '—',
        ],
        idx % 2 === 1,
        [1, 6, 7, 8, 9]
      );
      currentRow++;
    });
  }

  autoFitWorksheetColumns(sheet, colCount, { minWidth: 10, maxWidth: 46, skipRows: [1, 3] });
}

/* ==========================================================================
   Sheet 6: Blaty i Wycięcia CNC (Odcinki HPL 12/38 mm, Indukcja, Zlew, Eurozłącze / 45°)
   ========================================================================== */

function buildCountertopsAndCncSheet(
  workbook: ExcelJSTypes.Workbook,
  project: StolarzProject,
  calculation: ProjectCalculationResult
): void {
  const sheet = workbook.addWorksheet(WORKBOOK_SHEET_NAMES.COUNTERTOPS_CNC, {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const colCount = 15;
  addBannerRow(
    sheet,
    1,
    colCount,
    `BLATY KUCHENNE HPL / KOMPAKT 12 MM ORAZ WYCIĘCIA I ŁĄCZENIA CNC — ${project.name}`
  );

  const jointModePl =
    project.countertopConfig?.cornerJointMode === 'MITER_45_CNC'
      ? 'Zacięcie narożne 45° CNC'
      : project.countertopConfig?.cornerJointMode === 'STRAIGHT_PROFILE'
        ? 'Cięcie proste + listwa łącząca'
        : `Zamek Eurozłącze CNC (+${project.countertopConfig?.eurojointInsetMm ?? 10} mm)`;

  const subRow = sheet.getRow(2);
  sheet.mergeCells(2, 1, 2, colCount);
  subRow.getCell(1).value = `Ustawienie blatu projektu: grubość ${project.kitchenCountertopThicknessMm} mm | Łączenie narożne: ${jointModePl} | Nawis przedni: ${project.countertopConfig?.frontOverhangMm ?? 20} mm`;
  subRow.getCell(1).font = { italic: true, size: 9.5, color: { argb: 'FF4B5563' } };
  subRow.height = 18;

  addSectionTitleRow(
    sheet,
    3,
    colCount,
    'A. ZESTAWIENIE ODCINKÓW BLATÓW KUCHENNYCH I PÓŁWYSPOWYCH (VIYARPRO HPL)'
  );

  const slabHeaders = [
    'Lp.',
    'Symbol',
    'Moduł / Ciąg',
    'Nazwa odcinka blatu',
    'Materiał HPL',
    'Kod Viyar',
    'Grubość [mm]',
    'Dł. gotowa [mm]',
    'Głęb. gotowa [mm]',
    'Dł. cięcia [mm]',
    'Głęb. cięcia [mm]',
    'Szt.',
    'Obrzeża D1/D2/S1/S2',
    'Wycięcia CNC',
    'Uwagi / Łączenie',
  ];
  styleTableHeaderRow(sheet, 4, slabHeaders);

  const countertopParts = calculation.parts.filter((p) => p.category === 'COUNTERTOP');
  let currentRow = 5;

  if (countertopParts.length === 0) {
    const emptyRow = sheet.getRow(currentRow);
    populateDataRow(
      emptyRow,
      [
        '—',
        '—',
        '—',
        'Brak odcinków blatów kuchennych w bieżącym projekcie',
        '—',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ],
      false,
      []
    );
    currentRow++;
  } else {
    countertopParts.forEach((part, idx) => {
      const viyarMeta = resolvePartViyarMeta(part, project, calculation);
      const cutoutsCount = part.countertopCutouts?.length ?? 0;
      const edgeSummary = `${formatEdgeForSupplier(part.edgeD1Mm)}/${formatEdgeForSupplier(part.edgeD2Mm)}/${formatEdgeForSupplier(part.edgeS1Mm)}/${formatEdgeForSupplier(part.edgeS2Mm)}`;

      const row = sheet.getRow(currentRow);
      populateDataRow(
        row,
        [
          idx + 1,
          part.symbol,
          part.moduleCode,
          part.partName,
          part.materialName,
          viyarMeta.articleCode,
          part.thicknessMm,
          roundMm(part.lengthFinishedMm),
          roundMm(part.widthFinishedMm),
          roundMm(part.lengthCutMm),
          roundMm(part.widthCutMm),
          part.quantity,
          edgeSummary,
          cutoutsCount,
          buildWorkshopNotes(part) || '—',
        ],
        idx % 2 === 1,
        [1, 7, 8, 9, 10, 11, 12, 14]
      );
      currentRow++;
    });
  }

  currentRow += 2;
  addSectionTitleRow(
    sheet,
    currentRow,
    12,
    'B. WSPÓŁRZĘDNE WYCIĘĆ CNC (INDUKCJA / GAZ / ZLEW / EUROZŁĄCZE / UKOS 45°)'
  );
  currentRow++;

  const cutoutHeaders = [
    'Lp.',
    'Odcinek blatu',
    'Szafka',
    'Rodzaj CNC',
    'Opis / Urządzenie',
    'Rola złącza',
    'Środek X [mm]',
    'Środek Z [mm]',
    'Szer. wycięcia [mm]',
    'Głęb. wycięcia [mm]',
    'Podfrezowanie Flush [mm]',
    'Gniazdo śruby [mm]',
  ];
  styleTableHeaderRow(sheet, currentRow, cutoutHeaders);
  currentRow++;

  const allCutouts: { part: CutlistPart; cutout: CountertopCncCutout }[] = [];
  for (const part of countertopParts) {
    for (const cutout of part.countertopCutouts ?? []) {
      allCutouts.push({ part, cutout });
    }
  }

  if (allCutouts.length === 0) {
    const emptyRow = sheet.getRow(currentRow);
    populateDataRow(
      emptyRow,
      [
        '—',
        '—',
        '—',
        'Brak wycięć CNC lub łączeń kątowych w blatach',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ],
      false,
      []
    );
    currentRow++;
  } else {
    allCutouts.forEach(({ part, cutout }, idx) => {
      const kindPl =
        cutout.kind === 'COOKTOP'
          ? 'Płyta grzewcza'
          : cutout.kind === 'SINK'
            ? 'Zlewozmywak'
            : 'Łączenie / Eurozłącze CNC';
      const rolePl =
        cutout.jointRole === 'FEMALE_POCKET'
          ? 'Zamek żeński J-gniazdo'
          : cutout.jointRole === 'MALE_TONGUE'
            ? 'Pióro męskie (+naddatek)'
            : cutout.jointRole === 'MITER_45_LEFT'
              ? 'Ukos 45° lewy'
              : cutout.jointRole === 'MITER_45_RIGHT'
                ? 'Ukos 45° prawy'
                : cutout.jointRole === 'INLINE_SPLICE'
                  ? 'Łączenie proste na długość'
                  : '—';

      const boltLabel =
        cutout.connectorBoltDepthMm !== undefined
          ? `${roundMm(cutout.connectorBoltDepthMm)} mm${cutout.connectorBoltDepthMm <= 10 ? ' (K-TOP)' : ''}`
          : '—';

      const row = sheet.getRow(currentRow);
      populateDataRow(
        row,
        [
          idx + 1,
          part.symbol,
          cutout.moduleCode || part.moduleCode,
          kindPl,
          cutout.label,
          rolePl,
          roundMm(cutout.centerXMm),
          roundMm(cutout.centerZMm),
          roundMm(cutout.cutoutWidthMm),
          roundMm(cutout.cutoutDepthMm),
          cutout.flushStepMm && cutout.flushStepMm > 0 ? roundMm(cutout.flushStepMm) : '—',
          boltLabel,
        ],
        idx % 2 === 1,
        [1, 7, 8, 9, 10]
      );
      currentRow++;
    });
  }

  autoFitWorksheetColumns(sheet, colCount, { minWidth: 10, maxWidth: 46, skipRows: [1, 2, 3] });
}

/* ==========================================================================
   Sheet 7: Hurtownia e-Rozrys (Wiersz 1 = nagłówki hurtowni!)
   ========================================================================== */

function buildSupplierErozrysSheet(
  workbook: ExcelJSTypes.Workbook,
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options: ExcelExportOptions
): void {
  const sheet = workbook.addWorksheet(WORKBOOK_SHEET_NAMES.SUPPLIER_EROZRYS, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const headersWithViyar = [...SUPPLIER_CSV_HEADERS, 'Kod Viyar'];
  styleTableHeaderRow(sheet, 1, headersWithViyar);

  calculation.parts.forEach((part, idx) => {
    const dims = resolveSupplierPrimaryDimensions(part, options.dimensionMode);
    const grainCode = formatGrainForSupplier(part.grainMode, options.supplierProfile);
    const notes = buildSupplierPartNotes(part, options.dimensionMode);
    const viyarMeta = resolvePartViyarMeta(part, project, calculation);

    const row = sheet.getRow(idx + 2);
    populateDataRow(
      row,
      [
        part.materialName,
        part.thicknessMm,
        dims.lengthMm,
        dims.widthMm,
        part.quantity,
        grainCode,
        formatEdgeForSupplier(part.edgeD1Mm),
        formatEdgeForSupplier(part.edgeD2Mm),
        formatEdgeForSupplier(part.edgeS1Mm),
        formatEdgeForSupplier(part.edgeS2Mm),
        part.symbol,
        notes,
        viyarMeta.articleCode,
      ],
      idx % 2 === 1,
      [2, 3, 4, 5]
    );
    [6, 7, 8, 9, 10].forEach((colIdx) => {
      row.getCell(colIdx).alignment = { horizontal: 'center', vertical: 'middle' };
    });
  });

  autoFitWorksheetColumns(sheet, headersWithViyar.length, { minWidth: 11, maxWidth: 52 });
}

/* ==========================================================================
   Sheet 7: Dane Projektu (Tabela szafek + Bezstratny ładunek JSON projektu 3D)
   ========================================================================== */

function buildProjectDataSheet(
  workbook: ExcelJSTypes.Workbook,
  project: StolarzProject
): void {
  const sheet = workbook.addWorksheet(WORKBOOK_SHEET_NAMES.PROJECT_DATA, {
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  const modHeaders = [
    'Lp.',
    'Kod',
    'Nazwa modułu',
    'Strefa',
    'Typ modułu',
    'Szerokość [mm]',
    'Wysokość [mm]',
    'Głębokość [mm]',
    'X [mm]',
    'Y [mm]',
    'Z [mm]',
    'Obrót [°]',
    'Dekor frontu',
    'Dekor korpusu',
    'System uchwytów',
    'Drzwi [szt.]',
    'Szuflady [szt.]',
    'Półki [szt.]',
    'Skos poddasza',
  ];

  addBannerRow(
    sheet,
    1,
    modHeaders.length,
    `DANE PROJEKTU STOLARZCAD 3D (TABELA MODUŁÓW + ZAPIS BEZSTRATNY DO PONOWNEGO WCZYTANIA)`
  );

  const infoRow = sheet.getRow(2);
  sheet.mergeCells(2, 1, 2, modHeaders.length);
  infoRow.getCell(1).value =
    'Wczytanie tego pliku .xlsx w oknie „Import z Excela” w StolarzCAD odtwarza cały projekt 3D, skosy, szuflady, luzy i ustawienia 1:1.';
  infoRow.getCell(1).font = { italic: true, size: 9.5, color: { argb: 'FF4B5563' } };
  infoRow.height = 18;

  styleTableHeaderRow(sheet, 3, modHeaders);

  let currentRow = 4;
  project.modules.forEach((mod, idx) => {
    const slopeInfo = mod.atticSlope
      ? `${mod.atticSlope.sideSlopeMode}${mod.atticSlope.hasBackSlope ? ' + TYLNY' : ''}`
      : 'BRAK';
    const drawerCount = mod.drawers ? mod.drawers.count : 0;

    const row = sheet.getRow(currentRow);
    populateDataRow(
      row,
      [
        idx + 1,
        mod.code,
        mod.name,
        mod.zone,
        mod.kind,
        mod.widthMm,
        mod.heightMm,
        mod.depthMm,
        mod.xMm,
        mod.yMm,
        mod.zMm,
        mod.rotationDeg,
        mod.frontDecorId,
        mod.corpusDecorId,
        mod.handleSystem,
        mod.doorCount,
        drawerCount,
        mod.shelfCount,
        slopeInfo,
      ],
      idx % 2 === 1,
      [1, 6, 7, 8, 9, 10, 11, 12, 16, 17, 18]
    );
    currentRow++;
  });

  if (project.fixtures && project.fixtures.length > 0) {
    currentRow += 2;
    addSectionTitleRow(
      sheet,
      currentRow,
      11,
      'WYPOSAŻENIE AGD / RTV ORAZ PRZESZKODY ARCHITEKTONICZNE W POMIESZCZENIU'
    );
    currentRow++;

    const fixtureHeaders = [
      'Lp.',
      'Kod',
      'Nazwa elementu',
      'Kategoria',
      'Szerokość [mm]',
      'Wysokość [mm]',
      'Głębokość [mm]',
      'X [mm]',
      'Y [mm]',
      'Z [mm]',
      'Luz [mm]',
    ];
    styleTableHeaderRow(sheet, currentRow, fixtureHeaders);
    currentRow++;

    project.fixtures.forEach((fx, fxIdx) => {
      const fxRow = sheet.getRow(currentRow);
      populateDataRow(
        fxRow,
        [
          fxIdx + 1,
          fx.code,
          fx.name,
          fx.kind,
          fx.widthMm,
          fx.heightMm,
          fx.depthMm,
          fx.xMm,
          fx.yMm,
          fx.zMm,
          fx.clearanceMm,
        ],
        fxIdx % 2 === 1,
        [1, 5, 6, 7, 8, 9, 10, 11]
      );
      currentRow++;
    });
  }

  currentRow += 2;
  addSectionTitleRow(
    sheet,
    currentRow,
    4,
    'ŁADUNEK SYSTEMOWY STOLARZCAD (NIE EDYTOWAĆ RĘCZNIE — UŻYWANY DO IMPORTU 1:1)'
  );
  currentRow++;

  const serializedJson = JSON.stringify(project);
  const chunks: string[] = [];
  for (let offset = 0; offset < serializedJson.length; offset += PROJECT_JSON_CHUNK_SIZE) {
    chunks.push(serializedJson.slice(offset, offset + PROJECT_JSON_CHUNK_SIZE));
  }
  if (chunks.length === 0) {
    chunks.push('{}');
  }

  const jsonPayloadRows: number[] = [currentRow - 1];
  chunks.forEach((chunk, chunkIdx) => {
    const row = sheet.getRow(currentRow);
    row.getCell(1).value = PROJECT_JSON_MARKER;
    row.getCell(2).value = chunkIdx;
    row.getCell(3).value = chunks.length;
    row.getCell(4).value = chunk;
    row.font = { name: 'Consolas', size: 8.5, color: { argb: 'FF6B7280' } };
    jsonPayloadRows.push(currentRow);
    currentRow++;
  });

  autoFitWorksheetColumns(sheet, modHeaders.length, {
    minWidth: 10,
    maxWidth: 36,
    skipRows: [1, 2, ...jsonPayloadRows],
  });
}

/* ==========================================================================
   Shared ExcelJS Styling Helpers
   ========================================================================== */

function addBannerRow(
  sheet: ExcelJSTypes.Worksheet,
  rowNumber: number,
  colSpan: number,
  title: string
): void {
  sheet.mergeCells(rowNumber, 1, rowNumber, colSpan);
  const row = sheet.getRow(rowNumber);
  row.height = 26;
  const cell = row.getCell(1);
  cell.value = title;
  cell.font = { bold: true, size: 11.5, color: { argb: COLORS.bannerAccentText } };
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: COLORS.bannerBg },
  };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
}

function addSectionTitleRow(
  sheet: ExcelJSTypes.Worksheet,
  rowNumber: number,
  colSpan: number,
  title: string
): void {
  sheet.mergeCells(rowNumber, 1, rowNumber, colSpan);
  const row = sheet.getRow(rowNumber);
  row.height = 22;
  const cell = row.getCell(1);
  cell.value = title;
  cell.font = { bold: true, size: 10, color: { argb: COLORS.subHeaderText } };
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: COLORS.subHeaderBg },
  };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
}

function styleTableHeaderRow(
  sheet: ExcelJSTypes.Worksheet,
  rowNumber: number,
  headers: string[]
): void {
  const row = sheet.getRow(rowNumber);
  row.height = 24;
  headers.forEach((headerText, i) => {
    const cell = row.getCell(i + 1);
    cell.value = headerText;
    cell.font = { bold: true, size: 10, color: { argb: COLORS.headerText } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: COLORS.headerBg },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.borderStrong } },
      left: { style: 'thin', color: { argb: COLORS.borderStrong } },
      right: { style: 'thin', color: { argb: COLORS.borderStrong } },
      bottom: { style: 'medium', color: { argb: COLORS.amberBorder } },
    };
  });
}

function populateDataRow(
  row: ExcelJSTypes.Row,
  values: (string | number)[],
  isZebra: boolean,
  rightAlignedCols1Based: number[]
): void {
  row.height = 19;
  const rightSet = new Set(rightAlignedCols1Based);
  const bgArgb = isZebra ? COLORS.zebraBg : COLORS.whiteBg;

  values.forEach((val, idx) => {
    const col1 = idx + 1;
    const cell = row.getCell(col1);
    cell.value = val;
    cell.font = { size: 10, color: { argb: 'FF111827' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgArgb },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: rightSet.has(col1) ? 'right' : 'left',
    };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.borderThin } },
      bottom: { style: 'thin', color: { argb: COLORS.borderThin } },
      left: { style: 'thin', color: { argb: COLORS.borderThin } },
      right: { style: 'thin', color: { argb: COLORS.borderThin } },
    };
  });
}

function populateTotalsRow(
  row: ExcelJSTypes.Row,
  values: (string | number)[],
  rightAlignedCols1Based: number[]
): void {
  row.height = 21;
  const rightSet = new Set(rightAlignedCols1Based);

  values.forEach((val, idx) => {
    const col1 = idx + 1;
    const cell = row.getCell(col1);
    cell.value = val;
    cell.font = { bold: true, size: 10, color: { argb: 'FF111827' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: COLORS.totalsBg },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: rightSet.has(col1) ? 'right' : 'left',
    };
    cell.border = {
      top: { style: 'medium', color: { argb: COLORS.borderStrong } },
      bottom: { style: 'double', color: { argb: COLORS.borderStrong } },
      left: { style: 'thin', color: { argb: COLORS.borderThin } },
      right: { style: 'thin', color: { argb: COLORS.borderThin } },
    };
  });
}

function applyRowStatusFill(
  row: ExcelJSTypes.Row,
  colCount: number,
  bgArgb: string,
  textArgb: string
): void {
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgArgb },
    };
    cell.font = {
      bold: c <= 3,
      size: 10,
      color: { argb: textArgb },
    };
  }
}

function autoFitWorksheetColumns(
  sheet: ExcelJSTypes.Worksheet,
  colCount: number,
  opts: { minWidth: number; maxWidth: number; skipRows?: number[] }
): void {
  const skipSet = new Set(opts.skipRows ?? []);

  for (let colIdx = 1; colIdx <= colCount; colIdx++) {
    let maxChars = opts.minWidth;
    const column = sheet.getColumn(colIdx);
    column.eachCell({ includeEmpty: false }, (cell, rowNumber) => {
      if (skipSet.has(rowNumber)) return;
      if (cell.isMerged && cell.address !== cell.master.address) return;
      const raw = cell.value;
      if (raw === null || raw === undefined) return;
      const text = String(raw);
      if (text.length > maxChars) {
        maxChars = text.length;
      }
    });
    column.width = Math.min(opts.maxWidth, Math.max(opts.minWidth, maxChars + 3));
  }
}

function round2(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}
