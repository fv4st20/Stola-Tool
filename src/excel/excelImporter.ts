import * as ExcelJSNamespace from 'exceljs';
import type ExcelJSTypes from 'exceljs';
import type {
  CabinetModule,
  CorpusJoineryRules,
  DecorId,
  FloorPlanConfig,
  GapRules,
  GrainMode,
  HandleSystem,
  KitchenCountertopConfig,
  MaterialDecorSpec,
  ModuleKind,
  RoomFixture,
  StolarzProject,
  ZoneType,
} from '../types/domain';
import { PROJECT_JSON_MARKER, WORKBOOK_SHEET_NAMES } from './supplierProfiles';

const ExcelJSRuntime: typeof ExcelJSTypes =
  (ExcelJSNamespace as unknown as { default?: typeof ExcelJSTypes }).default ??
  (ExcelJSNamespace as unknown as typeof ExcelJSTypes);

export type ParsedExcelImportPayload =
  | { kind: 'FULL_PROJECT'; project: StolarzProject }
  | { kind: 'RAW_TABLE'; headers: string[]; rows: Record<string, string | number>[] };

export interface ExternalColumnMapping {
  codeOrSymbolCol?: string;
  nameCol?: string;
  kindCol?: string;
  widthMmCol: string;
  heightMmCol: string;
  depthMmCol?: string;
  quantityCol?: string;
  decorCol?: string;
  corpusDecorCol?: string;
}

export interface RowImportDiagnostic {
  rowNumber: number; // 1-indeksowany numer wiersza danych
  severity: 'ERROR' | 'WARNING';
  field: 'widthMm' | 'heightMm' | 'depthMm' | 'quantity' | 'kind' | 'decor' | 'row';
  message: string;
  recoveryHint: string;
}

export interface MapModulesOptions {
  startingXBaseMm?: number;
  startingXWallMm?: number;
  existingModuleCount?: number;
  defaultFrontDecorId?: DecorId;
  defaultCorpusDecorId?: DecorId;
}

export interface MappedModulesImportResult {
  modules: CabinetModule[];
  diagnostics: RowImportDiagnostic[];
  validRowCount: number;
  skippedRowCount: number;
}

export interface ModuleKindOptionMeta {
  kind: ModuleKind;
  zone: ZoneType;
  labelPl: string;
}

export const MODULE_KIND_LABELS_PL: readonly ModuleKindOptionMeta[] = [
  { kind: 'BASE_DOORS', zone: 'KITCHEN', labelPl: 'Szafka dolna drzwiowa' },
  { kind: 'BASE_DRAWERS', zone: 'KITCHEN', labelPl: 'Szafka dolna z szufladami' },
  { kind: 'BASE_INDUCTION_DRAWERS', zone: 'KITCHEN', labelPl: 'Szafka dolna pod płytę indukcyjną' },
  { kind: 'BASE_SINK', zone: 'KITCHEN', labelPl: 'Szafka dolna pod zlew' },
  { kind: 'BASE_DISHWASHER', zone: 'KITCHEN', labelPl: 'Front zmywarki w zabudowie' },
  { kind: 'BASE_OVEN', zone: 'KITCHEN', labelPl: 'Szafka dolna pod piekarnik' },
  { kind: 'BASE_CARGO', zone: 'KITCHEN', labelPl: 'Szafka dolna Cargo wysuwne' },
  { kind: 'BASE_CORNER_BLIND', zone: 'KITCHEN', labelPl: 'Szafka dolna narożna prosta (ślepa)' },
  { kind: 'BASE_CORNER_L', zone: 'KITCHEN', labelPl: 'Szafka dolna narożna L' },
  { kind: 'BASE_CORNER_MAGIC', zone: 'KITCHEN', labelPl: 'Szafka dolna narożna Magic Corner' },
  { kind: 'BASE_WASTE_SORTER', zone: 'KITCHEN', labelPl: 'Szafka dolna z sortownikiem śmieci' },
  { kind: 'BASE_OPEN_WINE', zone: 'KITCHEN', labelPl: 'Regał dolny otwarty / butelczarka' },
  { kind: 'BASE_ISLAND', zone: 'KITCHEN', labelPl: 'Moduł wyspowy / półwyspowy' },
  { kind: 'WALL_DOORS', zone: 'KITCHEN', labelPl: 'Szafka górna wisząca drzwiowa' },
  { kind: 'WALL_FLAP_SINGLE', zone: 'KITCHEN', labelPl: 'Szafka górna z klapą pojedynczą (HK)' },
  { kind: 'WALL_FLAP_BIFOLD', zone: 'KITCHEN', labelPl: 'Szafka górna z klapą łamaną (HF)' },
  { kind: 'WALL_CARGO', zone: 'KITCHEN', labelPl: 'Szafka górna Cargo' },
  { kind: 'WALL_HOOD_INSERT', zone: 'KITCHEN', labelPl: 'Szafka górna pod okap (wkład)' },
  { kind: 'WALL_DISH_DRYER', zone: 'KITCHEN', labelPl: 'Szafka górna z ociekarką do naczyń' },
  { kind: 'WALL_CORNER_L', zone: 'KITCHEN', labelPl: 'Szafka górna narożna L' },
  { kind: 'WALL_CORNER_DIAG45', zone: 'KITCHEN', labelPl: 'Szafka górna narożna ukośna 45°' },
  { kind: 'WALL_VITRINE_GLASS', zone: 'KITCHEN', labelPl: 'Witryna górna przeszklona BelViso Glass' },
  { kind: 'WALL_MEZZANINE', zone: 'KITCHEN', labelPl: 'Antresola górna głęboka pod sufit' },
  { kind: 'TALL_FRIDGE', zone: 'KITCHEN', labelPl: 'Słupek wysoki pod lodówkę' },
  { kind: 'TALL_OVEN_MICRO', zone: 'KITCHEN', labelPl: 'Słupek wysoki piekarnik + mikrofala' },
  { kind: 'TALL_PANTRY', zone: 'KITCHEN', labelPl: 'Słupek wysoki spiżarniany / cargo' },
  { kind: 'WARDROBE_HINGED', zone: 'WARDROBE', labelPl: 'Szafa wnękowa z drzwiami uchylnymi' },
  { kind: 'WARDROBE_SLIDING', zone: 'WARDROBE', labelPl: 'Szafa wnękowa przesuwna' },
  { kind: 'WARDROBE_ATTIC_SLOPED', zone: 'WARDROBE', labelPl: 'Szafa pod skosem na poddaszu' },
];

const VALID_MODULE_KINDS = new Set<ModuleKind>(MODULE_KIND_LABELS_PL.map((m) => m.kind));

const VALID_DECORS = new Set<DecorId>([
  'WHITE_ALPINE',
  'CASHMERE_MAT',
  'ANTHRACITE_MAT',
  'BLACK_MAT',
  'OAK_ARTISAN',
  'OAK_HALIFAX',
  'WALNUT_WARM',
  'MIRROR_SILVER',
  'LACOBEL_WHITE',
  'HDF_RAW',
  'VIYAR_EGGER_W1000_ST9',
  'VIYAR_EGGER_U702_ST9',
  'VIYAR_EGGER_H1180_ST37',
  'VIYAR_EGGER_H3303_ST10',
  'VIYAR_KRONO_5527_SN',
  'VIYAR_KRONO_K003_PW',
  'VIYAR_AGT_SUPRAMAT_CASHMERE',
  'VIYAR_AGT_SUPRAMAT_WHITE',
  'VIYAR_BELVISO_MDF_MAT_WHITE',
  'VIYAR_BELVISO_JPULL_CASHMERE',
  'VIYAR_BELVISO_FRAME_ANTHRACITE',
  'VIYAR_FENIX_NTM_BLACK',
  'VIYAR_BELVISO_PVC_SERICA_CASHMERE',
  'VIYAR_BELVISO_PVC_SERICA_SAGE',
  'VIYAR_BELVISO_PVC_OAK_CRAFT',
  'VIYAR_BELVISO_PVC_FLUTED_OAK',
  'VIYAR_BELVISO_PVC_FLUTED_CASHMERE',
  'VIYAR_BELVISO_VENEER_OAK_NAT',
  'VIYAR_BELVISO_VENEER_WALNUT_AMER',
  'VIYAR_BELVISO_VENEER_ALPI_SMOKED',
  'VIYAR_CLEAF_SHERWOOD_OAK',
  'VIYAR_CLEAF_PENELOPE_LINEN',
  'VIYAR_BELVISO_GLASS_GRAPHITE',
]);

const WOOD_GRAIN_DECORS = new Set<DecorId>([
  'OAK_ARTISAN',
  'OAK_HALIFAX',
  'WALNUT_WARM',
  'VIYAR_EGGER_H1180_ST37',
  'VIYAR_EGGER_H3303_ST10',
  'VIYAR_KRONO_5527_SN',
  'VIYAR_KRONO_K003_PW',
  'VIYAR_BELVISO_PVC_OAK_CRAFT',
  'VIYAR_BELVISO_PVC_FLUTED_OAK',
  'VIYAR_BELVISO_VENEER_OAK_NAT',
  'VIYAR_BELVISO_VENEER_WALNUT_AMER',
  'VIYAR_BELVISO_VENEER_ALPI_SMOKED',
  'VIYAR_CLEAF_SHERWOOD_OAK',
]);

export async function parseProjectOrRawSheetFromBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): Promise<ParsedExcelImportPayload> {
  const bytes = toUint8Array(buffer);
  const lowerName = (fileName || '').trim().toLowerCase();

  const isCsvOrText =
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.tsv') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.json') ||
    (!lowerName.endsWith('.xlsx') && !hasZipSignature(bytes));

  if (isCsvOrText) {
    const text = decodeUtf8WithFallback(bytes);
    const trimmed = text.trim();

    if (lowerName.endsWith('.json') || trimmed.startsWith('{')) {
      try {
        const parsedJson: unknown = JSON.parse(trimmed);
        const validated = validateStolarzProjectPayload(parsedJson);
        if (validated) {
          return { kind: 'FULL_PROJECT', project: validated };
        }
      } catch {
        // Nie jest poprawnym plikiem JSON projektu — przechodzimy do odczytu tabeli CSV/TSV
      }
    }

    const { headers, rows } = parseDelimitedTextToTable(text, lowerName.endsWith('.tsv') ? '\t' : undefined);
    return { kind: 'RAW_TABLE', headers, rows };
  }

  // Odczyt pliku .xlsx przez exceljs
  const workbook = new ExcelJSRuntime.Workbook();
  const cleanArrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  await workbook.xlsx.load(cleanArrayBuffer as unknown as ExcelJSTypes.Buffer);

  // 1. Sprawdzenie czy skoroszyt zawiera bezstratny ładunek projektu 3D w arkuszu "Dane Projektu"
  const recoveredProject = tryExtractLosslessProjectFromWorkbook(workbook);
  if (recoveredProject) {
    return { kind: 'FULL_PROJECT', project: recoveredProject };
  }

  // 2. W przeciwnym razie wyciągamy nagłówki i wiersze z pierwszego niepustego arkusza
  const { headers, rows } = extractRawTableFromWorkbook(workbook);
  return { kind: 'RAW_TABLE', headers, rows };
}

/* ==========================================================================
   Lossless StolarzProject Extraction & Boundary Validation
   ========================================================================== */

function tryExtractLosslessProjectFromWorkbook(
  workbook: ExcelJSTypes.Workbook
): StolarzProject | null {
  const candidateSheets: ExcelJSTypes.Worksheet[] = [];
  const namedSheet = workbook.getWorksheet(WORKBOOK_SHEET_NAMES.PROJECT_DATA);
  if (namedSheet) {
    candidateSheets.push(namedSheet);
  }
  workbook.eachSheet((ws) => {
    if (ws !== namedSheet) {
      candidateSheets.push(ws);
    }
  });

  for (const sheet of candidateSheets) {
    const chunks: { index: number; payload: string }[] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const marker = extractCellPrimitive(row.getCell(1).value);
      if (marker === PROJECT_JSON_MARKER) {
        const idxRaw = extractCellPrimitive(row.getCell(2).value);
        const chunkText = extractCellPrimitive(row.getCell(4).value);
        const chunkIndex = typeof idxRaw === 'number' ? idxRaw : Number(idxRaw ?? 0);
        if (typeof chunkText === 'string' && Number.isFinite(chunkIndex)) {
          chunks.push({ index: chunkIndex, payload: chunkText });
        }
      }
    });

    if (chunks.length > 0) {
      chunks.sort((a, b) => a.index - b.index);
      const fullJson = chunks.map((c) => c.payload).join('');
      try {
        const parsed: unknown = JSON.parse(fullJson);
        const validated = validateStolarzProjectPayload(parsed);
        if (validated) {
          return validated;
        }
      } catch {
        // Uszkodzony ładunek JSON — przejdź do odczytu zwykłej tabeli
      }
    }
  }

  return null;
}

export function validateStolarzProjectPayload(raw: unknown): StolarzProject | null {
  if (!isPlainObject(raw)) return null;

  if (
    typeof raw.id !== 'string' ||
    typeof raw.name !== 'string' ||
    !Array.isArray(raw.modules) ||
    !isPlainObject(raw.globalGaps) ||
    !isPlainObject(raw.globalJoinery)
  ) {
    return null;
  }

  const roomWidthMm = toPositiveNumber(raw.roomWidthMm, 3600);
  const roomHeightMm = toPositiveNumber(raw.roomHeightMm, 2600);
  const roomDepthMm = toPositiveNumber(raw.roomDepthMm, 2400);
  const kitchenCountertopThicknessMm = toNonNegativeNumber(raw.kitchenCountertopThicknessMm, 38);

  const validatedModules: CabinetModule[] = [];
  for (let i = 0; i < raw.modules.length; i++) {
    const modRaw = raw.modules[i];
    if (!isPlainObject(modRaw)) return null;
    if (
      typeof modRaw.id !== 'string' ||
      typeof modRaw.code !== 'string' ||
      typeof modRaw.name !== 'string' ||
      typeof modRaw.kind !== 'string' ||
      !VALID_MODULE_KINDS.has(modRaw.kind as ModuleKind)
    ) {
      return null;
    }
    const widthMm = Number(modRaw.widthMm);
    const heightMm = Number(modRaw.heightMm);
    const depthMm = Number(modRaw.depthMm);
    if (
      !Number.isFinite(widthMm) ||
      widthMm <= 0 ||
      !Number.isFinite(heightMm) ||
      heightMm <= 0 ||
      !Number.isFinite(depthMm) ||
      depthMm <= 0
    ) {
      return null;
    }
    validatedModules.push(modRaw as unknown as CabinetModule);
  }

  const activeZoneFilter =
    raw.activeZoneFilter === 'KITCHEN' || raw.activeZoneFilter === 'WARDROBE'
      ? raw.activeZoneFilter
      : 'ALL';

  const dimensionDisplayMode =
    raw.dimensionDisplayMode === 'FINISHED' || raw.dimensionDisplayMode === 'CUT'
      ? raw.dimensionDisplayMode
      : 'BOTH';

  const resultProject: StolarzProject = {
    id: raw.id,
    name: raw.name,
    clientName: typeof raw.clientName === 'string' ? raw.clientName : '',
    createdAtIso:
      typeof raw.createdAtIso === 'string' ? raw.createdAtIso : new Date().toISOString(),
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' ? raw.updatedAtIso : new Date().toISOString(),
    activeZoneFilter,
    dimensionDisplayMode,
    roomWidthMm,
    roomHeightMm,
    roomDepthMm,
    kitchenCountertopThicknessMm,
    globalGaps: raw.globalGaps as unknown as GapRules,
    globalJoinery: raw.globalJoinery as unknown as CorpusJoineryRules,
    modules: validatedModules,
  };

  if (
    'countertopConfig' in raw &&
    raw.countertopConfig !== undefined &&
    isPlainObject(raw.countertopConfig) &&
    typeof raw.countertopConfig.enabled === 'boolean' &&
    typeof raw.countertopConfig.materialId === 'string'
  ) {
    resultProject.countertopConfig =
      raw.countertopConfig as unknown as KitchenCountertopConfig;
  }

  if (Array.isArray(raw.fixtures)) {
    const validatedFixtures: RoomFixture[] = [];
    for (const fxRaw of raw.fixtures) {
      if (!isPlainObject(fxRaw)) return null;
      if (
        typeof fxRaw.id !== 'string' ||
        typeof fxRaw.code !== 'string' ||
        typeof fxRaw.name !== 'string' ||
        typeof fxRaw.kind !== 'string' ||
        !Number.isFinite(Number(fxRaw.widthMm)) ||
        Number(fxRaw.widthMm) <= 0 ||
        !Number.isFinite(Number(fxRaw.heightMm)) ||
        Number(fxRaw.heightMm) <= 0 ||
        !Number.isFinite(Number(fxRaw.depthMm)) ||
        Number(fxRaw.depthMm) <= 0
      ) {
        return null;
      }
      validatedFixtures.push(fxRaw as unknown as RoomFixture);
    }
    resultProject.fixtures = validatedFixtures;
  }

  if ('floorPlan' in raw && raw.floorPlan !== undefined) {
    if (raw.floorPlan === null) {
      resultProject.floorPlan = null;
    } else if (
      isPlainObject(raw.floorPlan) &&
      typeof raw.floorPlan.imageDataUrl === 'string' &&
      Array.isArray(raw.floorPlan.cropNorm)
    ) {
      resultProject.floorPlan = raw.floorPlan as unknown as FloorPlanConfig;
    }
  }

  if (Array.isArray(raw.customDecors)) {
    const validatedDecors: MaterialDecorSpec[] = [];
    for (const decRaw of raw.customDecors) {
      if (!isPlainObject(decRaw)) return null;
      if (
        typeof decRaw.id !== 'string' ||
        typeof decRaw.name !== 'string' ||
        typeof decRaw.hexColor !== 'string'
      ) {
        return null;
      }
      validatedDecors.push(decRaw as unknown as MaterialDecorSpec);
    }
    resultProject.customDecors = validatedDecors;
  }

  return resultProject;
}

/* ==========================================================================
   Raw Worksheet & CSV Table Extraction
   ========================================================================== */

function extractRawTableFromWorkbook(workbook: ExcelJSTypes.Workbook): {
  headers: string[];
  rows: Record<string, string | number>[];
} {
  let targetSheet: ExcelJSTypes.Worksheet | undefined;
  workbook.eachSheet((ws) => {
    if (!targetSheet && ws.actualRowCount > 0) {
      targetSheet = ws;
    }
  });

  if (!targetSheet) {
    return { headers: [], rows: [] };
  }

  // Szukamy pierwszego wiersza nagłówkowego (co najmniej 2 niepuste, niescalone komórki)
  let headerRowNumber = 1;
  const scanLimit = Math.min(12, targetSheet.rowCount);
  for (let r = 1; r <= scanLimit; r++) {
    const row = targetSheet.getRow(r);
    const distinctNonEmpty = countDistinctRowCells(row);
    if (distinctNonEmpty >= 2) {
      headerRowNumber = r;
      break;
    }
  }

  const headerRow = targetSheet.getRow(headerRowNumber);
  const maxCol = Math.max(headerRow.cellCount, targetSheet.columnCount);
  const headers: string[] = [];
  const colIndexMap: { col1: number; headerName: string }[] = [];
  const usedHeaders = new Set<string>();

  for (let c = 1; c <= maxCol; c++) {
    const rawVal = extractCellPrimitive(headerRow.getCell(c).value);
    const baseHeader = String(rawVal ?? '').trim();
    if (!baseHeader) continue;

    let uniqueHeader = baseHeader;
    let dupSuffix = 2;
    while (usedHeaders.has(uniqueHeader)) {
      uniqueHeader = `${baseHeader} (${dupSuffix++})`;
    }
    usedHeaders.add(uniqueHeader);
    headers.push(uniqueHeader);
    colIndexMap.push({ col1: c, headerName: uniqueHeader });
  }

  if (headers.length === 0) {
    return { headers: [], rows: [] };
  }

  const rows: Record<string, string | number>[] = [];
  for (let r = headerRowNumber + 1; r <= targetSheet.rowCount; r++) {
    const row = targetSheet.getRow(r);
    const record: Record<string, string | number> = {};
    let nonEmptyCount = 0;

    for (const { col1, headerName } of colIndexMap) {
      const cell = row.getCell(col1);
      if (cell.isMerged && cell.address !== cell.master.address) {
        record[headerName] = '';
        continue;
      }
      const val = extractCellPrimitive(cell.value);
      if (val !== '' && val !== null && val !== undefined) {
        record[headerName] = coerceScalarCell(val);
        nonEmptyCount++;
      } else {
        record[headerName] = '';
      }
    }

    if (nonEmptyCount > 0) {
      rows.push(record);
    }
  }

  return { headers, rows };
}

function countDistinctRowCells(row: ExcelJSTypes.Row): number {
  let count = 0;
  row.eachCell({ includeEmpty: false }, (cell) => {
    if (cell.isMerged && cell.address !== cell.master.address) return;
    const val = extractCellPrimitive(cell.value);
    if (val !== '' && val !== null && val !== undefined) {
      count++;
    }
  });
  return count;
}

function extractCellPrimitive(val: ExcelJSTypes.CellValue): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') return val;
  if (typeof val === 'boolean') return val ? 'TAK' : 'NIE';
  if (val instanceof Date) return val.toISOString().slice(0, 10);

  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text ?? '').join('');
    }
    if ('result' in val && val.result !== undefined && val.result !== null) {
      if (typeof val.result === 'number' || typeof val.result === 'string') {
        return val.result;
      }
      if (typeof val.result === 'boolean') {
        return val.result ? 'TAK' : 'NIE';
      }
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text;
    }
  }
  return String(val);
}

function parseDelimitedTextToTable(
  rawText: string,
  forcedDelimiter?: string
): { headers: string[]; rows: Record<string, string | number>[] } {
  const cleanText = rawText.replace(/^\uFEFF/, '');
  if (!cleanText.trim()) {
    return { headers: [], rows: [] };
  }

  const delimiter = forcedDelimiter ?? detectCsvDelimiter(cleanText);
  const matrix = splitCsvRecords(cleanText, delimiter);
  const nonEmptyRows = matrix.filter((r) => r.some((cell) => cell.trim().length > 0));
  if (nonEmptyRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = nonEmptyRows[0];
  const headers: string[] = [];
  const used = new Set<string>();
  const colMapping: { index: number; name: string }[] = [];

  rawHeaders.forEach((cell, idx) => {
    const base = cell.trim() || `Kolumna_${idx + 1}`;
    let unique = base;
    let suffix = 2;
    while (used.has(unique)) {
      unique = `${base} (${suffix++})`;
    }
    used.add(unique);
    headers.push(unique);
    colMapping.push({ index: idx, name: unique });
  });

  const rows: Record<string, string | number>[] = [];
  for (let i = 1; i < nonEmptyRows.length; i++) {
    const rawCells = nonEmptyRows[i];
    const rowObj: Record<string, string | number> = {};
    let hasContent = false;

    for (const { index, name } of colMapping) {
      const rawCell = (rawCells[index] ?? '').trim();
      if (rawCell.length > 0) {
        hasContent = true;
        rowObj[name] = coerceScalarCell(rawCell);
      } else {
        rowObj[name] = '';
      }
    }

    if (hasContent) {
      rows.push(rowObj);
    }
  }

  return { headers, rows };
}

function detectCsvDelimiter(text: string): string {
  const firstLineEnd = text.search(/\r?\n/);
  const sampleLine = firstLineEnd >= 0 ? text.slice(0, firstLineEnd) : text;

  const countOutsideQuotes = (char: string): number => {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < sampleLine.length; i++) {
      const ch = sampleLine[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (!inQuotes && ch === char) {
        count++;
      }
    }
    return count;
  };

  const tabs = countOutsideQuotes('\t');
  const semicolons = countOutsideQuotes(';');
  const commas = countOutsideQuotes(',');

  if (tabs > semicolons && tabs > commas) return '\t';
  if (semicolons >= commas && semicolons > 0) return ';';
  if (commas > 0) return ',';
  return ';';
}

function splitCsvRecords(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      currentRow.push(currentCell);
      records.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell);
      records.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    records.push(currentRow);
  }

  return records;
}

function coerceScalarCell(val: string | number): string | number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const trimmed = val.trim();
  if (!trimmed) return '';

  // Konwersja czystych wartości liczbowych (np. "600", "718.4", "718,4")
  if (/^-?\d+([.,]\d+)?$/.test(trimmed)) {
    const normalized = trimmed.replace(',', '.');
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return trimmed;
}

/* ==========================================================================
   External Excel / CSV Column-Mapping -> CabinetModule[] Converter
   ========================================================================== */

export function autoGuessColumnMapping(headers: string[]): ExternalColumnMapping {
  const normalized = headers.map((h) => ({
    raw: h,
    norm: stripDiacritics(h).toLowerCase().trim(),
  }));

  const findFirst = (patterns: RegExp[], excludeCols: Set<string> = new Set()): string | undefined => {
    for (const pat of patterns) {
      const hit = normalized.find((item) => !excludeCols.has(item.raw) && pat.test(item.norm));
      if (hit) return hit.raw;
    }
    return undefined;
  };

  const used = new Set<string>();
  const pick = (patterns: RegExp[]): string | undefined => {
    const col = findFirst(patterns, used);
    if (col) used.add(col);
    return col;
  };

  const widthMmCol =
    pick([/\bszerokosc\b/, /\bszer\b/, /\bwidth\b/, /^w\b/]) ?? headers[0] ?? '';

  const heightMmCol =
    pick([/\bwysokosc\b/, /\bwys\b/, /\bdlugosc\b/, /\bdl\b/, /\bheight\b/, /^h\b/]) ??
    headers[1] ??
    headers[0] ??
    '';

  const depthMmCol = pick([/\bglebokosc\b/, /\bgleb\b/, /\bgl\b/, /\bdepth\b/, /^g\b/]);
  const codeOrSymbolCol = pick([/\bsymbol\b/, /\bkod\b/, /\boznaczenie\b/, /\bcode\b/, /^id$/]);
  const nameCol = pick([/\bnazwa\b/, /\bszafka\b/, /\bmodul\b/, /\belement\b/, /\bopis\b/, /\bname\b/]);
  const kindCol = pick([/\btyp\b/, /\brodzaj\b/, /\bkategoria\b/, /\bkonstrukcja\b/, /\bkind\b/, /\btype\b/]);
  const quantityCol = pick([/\bilosc\b/, /\bszt\b/, /\bsztuk\b/, /\bliczba\b/, /\bqty\b/, /\bquantity\b/]);
  const corpusDecorCol = pick([/\bdekor korpus/, /\bkolor korpus/, /\bkorpus\b/]);
  const decorCol = pick([/\bdekor\b/, /\bmaterial\b/, /\bkolor\b/, /\bfront\b/, /\bplyta\b/]);

  return {
    codeOrSymbolCol,
    nameCol,
    kindCol,
    widthMmCol,
    heightMmCol,
    depthMmCol,
    quantityCol,
    decorCol,
    corpusDecorCol,
  };
}

export function mapRawRowsToCabinetModules(
  rows: Record<string, string | number>[],
  columnMapping: ExternalColumnMapping,
  options?: MapModulesOptions
): MappedModulesImportResult {
  const diagnostics: RowImportDiagnostic[] = [];
  const modules: CabinetModule[] = [];

  let validRowCount = 0;
  let skippedRowCount = 0;

  let cursorBaseX = options?.startingXBaseMm ?? 0;
  let cursorWallX = options?.startingXWallMm ?? 0;
  let seqCounter = (options?.existingModuleCount ?? 0) + 1;

  const fallbackFrontDecor = options?.defaultFrontDecorId ?? 'CASHMERE_MAT';
  const fallbackCorpusDecor = options?.defaultCorpusDecorId ?? 'WHITE_ALPINE';

  if (!columnMapping.widthMmCol || !columnMapping.heightMmCol) {
    diagnostics.push({
      rowNumber: 0,
      severity: 'ERROR',
      field: 'row',
      message: 'Brak wskazanych kolumn dla Szerokości [mm] oraz Wysokości [mm].',
      recoveryHint: 'Wybierz z listy powyżej kolumny odpowiadające szerokości i wysokości szafki.',
    });
    return { modules: [], diagnostics, validRowCount: 0, skippedRowCount: rows.length };
  }

  rows.forEach((row, idx) => {
    const rowNumber = idx + 1;

    // Pomijanie wierszy podsumowań typu "SUMA" / "RAZEM"
    if (isSummaryFooterRow(row)) {
      skippedRowCount++;
      return;
    }

    const rawWidth = readNumericField(row[columnMapping.widthMmCol]);
    const rawHeight = readNumericField(row[columnMapping.heightMmCol]);

    if (rawWidth === null || rawWidth < 120 || rawWidth > 5200) {
      diagnostics.push({
        rowNumber,
        severity: 'ERROR',
        field: 'widthMm',
        message: `Wiersz ${rowNumber}: nieprawidłowa szerokość „${String(row[columnMapping.widthMmCol] ?? '')}”.`,
        recoveryHint: 'Podaj szerokość modułu w milimetrach w zakresie 120–5200 mm.',
      });
      skippedRowCount++;
      return;
    }

    if (rawHeight === null || rawHeight < 120 || rawHeight > 3800) {
      diagnostics.push({
        rowNumber,
        severity: 'ERROR',
        field: 'heightMm',
        message: `Wiersz ${rowNumber}: nieprawidłowa wysokość „${String(row[columnMapping.heightMmCol] ?? '')}”.`,
        recoveryHint: 'Podaj wysokość modułu w milimetrach w zakresie 120–3800 mm.',
      });
      skippedRowCount++;
      return;
    }

    const widthMm = Math.round(rawWidth * 10) / 10;
    const heightMm = Math.round(rawHeight * 10) / 10;

    const rawName = columnMapping.nameCol ? String(row[columnMapping.nameCol] ?? '').trim() : '';
    const rawSymbol = columnMapping.codeOrSymbolCol
      ? String(row[columnMapping.codeOrSymbolCol] ?? '').trim()
      : '';
    const rawKindText = columnMapping.kindCol ? String(row[columnMapping.kindCol] ?? '').trim() : '';

    // Rozpoznanie głębokości (opcjonalnej) przed klasyfikacją rodzaju szafki
    const explicitDepth = columnMapping.depthMmCol
      ? readNumericField(row[columnMapping.depthMmCol])
      : null;

    const resolvedKind = resolveModuleKindFromHints(
      rawKindText,
      rawName,
      rawSymbol,
      widthMm,
      heightMm,
      explicitDepth
    );

    const zone: ZoneType = isWardrobeKind(resolvedKind) ? 'WARDROBE' : 'KITCHEN';

    let depthMm = explicitDepth !== null ? Math.round(explicitDepth * 10) / 10 : defaultDepthForKind(resolvedKind);
    if (explicitDepth !== null && (explicitDepth < 100 || explicitDepth > 1200)) {
      const fallbackDepth = defaultDepthForKind(resolvedKind);
      diagnostics.push({
        rowNumber,
        severity: 'WARNING',
        field: 'depthMm',
        message: `Wiersz ${rowNumber}: głębokość „${explicitDepth} mm” poza zakresem 100–1200 mm — przyjęto ${fallbackDepth} mm.`,
        recoveryHint: 'Sprawdź kolumnę Głębokość lub popraw wymiar w inspektorze po imporcie.',
      });
      depthMm = fallbackDepth;
    }

    // Ilość powtórzeń danego modułu (domyślnie 1)
    let quantity = 1;
    if (columnMapping.quantityCol) {
      const parsedQty = readNumericField(row[columnMapping.quantityCol]);
      if (parsedQty !== null) {
        if (parsedQty < 1 || parsedQty > 50) {
          diagnostics.push({
            rowNumber,
            severity: 'ERROR',
            field: 'quantity',
            message: `Wiersz ${rowNumber}: ilość „${parsedQty}” musi mieścić się w przedziale 1–50 szt.`,
            recoveryHint: 'Wpisz dodatnią liczbę sztuk modułu (maksymalnie 50 w jednym wierszu).',
          });
          skippedRowCount++;
          return;
        }
        quantity = Math.round(parsedQty);
      }
    }

    const rawDecor = columnMapping.decorCol ? String(row[columnMapping.decorCol] ?? '').trim() : '';
    const rawCorpusDecor = columnMapping.corpusDecorCol
      ? String(row[columnMapping.corpusDecorCol] ?? '').trim()
      : '';

    const frontDecorId = rawDecor
      ? resolveDecorIdFromText(rawDecor, fallbackFrontDecor)
      : fallbackFrontDecor;
    const corpusDecorId = rawCorpusDecor
      ? resolveDecorIdFromText(rawCorpusDecor, fallbackCorpusDecor)
      : WOOD_GRAIN_DECORS.has(frontDecorId)
        ? 'ANTHRACITE_MAT'
        : fallbackCorpusDecor;

    const kindMeta = MODULE_KIND_LABELS_PL.find((m) => m.kind === resolvedKind);
    const baseName = rawName || kindMeta?.labelPl || 'Moduł zaimportowany';

    for (let copyIdx = 0; copyIdx < quantity; copyIdx++) {
      const seq = seqCounter++;
      const prefix = zone === 'WARDROBE' ? 'S' : isWallKind(resolvedKind) ? 'K-G' : 'K-D';
      const baseCode = rawSymbol || `${prefix}${seq}`;
      const code = quantity > 1 ? `${baseCode}-${copyIdx + 1}` : baseCode;

      const isWall = isWallKind(resolvedKind);
      const xMm = isWall ? cursorWallX : cursorBaseX;
      const yMm = isWall ? 1420 : 0;

      if (isWall) {
        cursorWallX += widthMm;
      } else {
        cursorBaseX += widthMm;
      }

      modules.push(
        createImportedCabinetModule({
          id: `imp-${Date.now()}-${rowNumber}-${copyIdx}`,
          code,
          name: quantity > 1 ? `${baseName} (#${copyIdx + 1})` : baseName,
          zone,
          kind: resolvedKind,
          xMm,
          yMm,
          widthMm,
          heightMm,
          depthMm,
          frontDecorId,
          corpusDecorId,
        })
      );
    }

    validRowCount++;
  });

  return {
    modules,
    diagnostics,
    validRowCount,
    skippedRowCount,
  };
}

function createImportedCabinetModule(params: {
  id: string;
  code: string;
  name: string;
  zone: ZoneType;
  kind: ModuleKind;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  frontDecorId: DecorId;
  corpusDecorId: DecorId;
}): CabinetModule {
  const {
    id,
    code,
    name,
    zone,
    kind,
    xMm,
    yMm,
    widthMm,
    heightMm,
    depthMm,
    frontDecorId,
    corpusDecorId,
  } = params;

  const grainMode: GrainMode = WOOD_GRAIN_DECORS.has(frontDecorId) ? 'LENGTH' : 'NONE';
  const isNoDoor =
    kind === 'BASE_DRAWERS' || kind === 'WARDROBE_SLIDING';

  const doorCount = isNoDoor
    ? 1
    : kind === 'TALL_FRIDGE' || kind === 'BASE_CORNER_L'
      ? 2
      : zone === 'WARDROBE'
        ? Math.max(2, Math.min(6, Math.round(widthMm / 500)))
        : widthMm >= 750
          ? 2
          : 1;

  const hingeSide: 'LEFT' | 'RIGHT' | 'SPLIT' = doorCount >= 2 ? 'SPLIT' : 'LEFT';
  const handleSystem: HandleSystem = 'STANDARD_HANDLE';

  const shelfCount =
    kind === 'BASE_DRAWERS' || kind === 'BASE_SINK' || kind === 'BASE_DISHWASHER'
      ? 0
      : kind === 'WALL_DOORS' || kind === 'WALL_FLAP_BIFOLD'
        ? 2
        : kind === 'TALL_PANTRY' || zone === 'WARDROBE'
          ? 4
          : 1;

  const mod: CabinetModule = {
    id,
    code,
    name,
    zone,
    kind,
    xMm,
    yMm,
    zMm: 0,
    rotationDeg: 0,
    widthMm,
    heightMm,
    depthMm,
    doorCount,
    hingeSide,
    shelfCount,
    handleSystem,
    frontDecorId,
    corpusDecorId,
    grainMode,
    trims: {
      leftFillerWidthMm: 0,
      rightFillerWidthMm: 0,
      topFillerHeightMm: 0,
      leftVisiblePanel: false,
      rightVisiblePanel: false,
      plinthHeightMm: zone === 'WARDROBE' ? 80 : isWallKind(kind) ? 0 : 100,
      includePlinthBoard: !isWallKind(kind),
    },
  };

  if (kind === 'BASE_CORNER_BLIND' || kind === 'BASE_CORNER_L') {
    mod.secondaryWidthMm = Math.max(800, widthMm);
  }
  if (kind === 'BASE_OVEN') {
    mod.ovenHeightMm = 595;
  }
  if (kind === 'TALL_OVEN_MICRO') {
    mod.ovenHeightMm = 595;
    mod.microwaveHeightMm = 380;
  }
  if (kind === 'TALL_FRIDGE') {
    mod.fridgeBottomFrontHeightMm = 716;
  }

  if (kind === 'BASE_DRAWERS' || kind === 'BASE_INDUCTION_DRAWERS') {
    mod.drawers = {
      count: 3,
      construction: 'SYSTEM_16MM',
      nominalRunnerLengthMm: depthMm >= 530 ? 500 : depthMm >= 480 ? 450 : 400,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: WOOD_GRAIN_DECORS.has(frontDecorId),
      runnerBrand: 'BLUM_MERIVOBOX',
      autoFitRunnerLength: true,
    };
  }
  if (kind === 'BASE_INDUCTION_DRAWERS') {
    mod.cooktop = {
      kind: widthMm >= 800 ? 'INDUCTION_80' : 'INDUCTION_60',
      mountMode: 'SURFACE_OVERLAY',
    };
  }
  if (kind === 'WALL_HOOD_INSERT') {
    mod.hoodElevationMm = 60;
  }
  if (kind === 'WALL_VITRINE_GLASS') {
    mod.vitrineFrameColor = 'BLACK_ANODIZED';
  }
  if (kind === 'WALL_CORNER_L') {
    mod.secondaryWidthMm = Math.max(600, widthMm);
  }

  if (kind === 'WARDROBE_SLIDING') {
    const slidingDoorCount = Math.max(2, Math.min(5, Math.round(widthMm / 850) || 2));
    mod.slidingSystem = {
      doorCount: slidingDoorCount,
      handleOverlapWidthMm: 28,
      trackHeightDeductionMm: 40,
      stileWidthDeductionMm: 36,
      muntinGapMm: 8,
      systemBrand: 'STARKE_SLIM',
      trackZoneDepthMm: 95,
      softCloseDampers: true,
      fields: [
        { id: `${id}-f1`, heightRatio: 0.25, materialType: 'BOARD_18', decorId: frontDecorId },
        { id: `${id}-f2`, heightRatio: 0.5, materialType: 'MIRROR_4', decorId: 'MIRROR_SILVER' },
        { id: `${id}-f3`, heightRatio: 0.25, materialType: 'BOARD_18', decorId: frontDecorId },
      ],
    };
  }

  if (kind === 'WARDROBE_ATTIC_SLOPED') {
    mod.atticSlope = {
      sideSlopeMode: 'LEFT',
      leftKneeHeightMm: 1000,
      leftSlopeRunMm: Math.round(widthMm * 0.45),
      rightKneeHeightMm: heightMm,
      rightSlopeRunMm: 0,
      corpusUnderSlopeMode: 'SLOPED_TOP',
      kneeZoneLowDrawersCount: 0,
      kneeZoneHeightMm: 880,
      hasBackSlope: false,
      backKneeHeightMm: 1000,
      topDepthMm: depthMm,
    };
  }

  if (zone === 'WARDROBE') {
    const sectionCount = Math.max(2, Math.min(4, Math.round(widthMm / 800)));
    mod.wardrobeSections = Array.from({ length: sectionCount }, (_, sIdx) => ({
      id: `${id}-sec-${sIdx + 1}`,
      shelfCount: sIdx === 0 ? 4 : 2,
      hasHangingRod: sIdx > 0,
      internalDrawersCount: sIdx === 0 ? 2 : 0,
      hingeSpacerWidthMm: 30,
    }));
  }

  return mod;
}

/* ==========================================================================
   Fuzzy Polish Carpentry Classifier Helpers
   ========================================================================== */

function resolveModuleKindFromHints(
  rawKind: string,
  rawName: string,
  rawSymbol: string,
  widthMm: number,
  heightMm: number,
  explicitDepthMm: number | null
): ModuleKind {
  const upperKind = rawKind.trim().toUpperCase() as ModuleKind;
  if (VALID_MODULE_KINDS.has(upperKind)) {
    return upperKind;
  }

  const combined = stripDiacritics(`${rawKind} ${rawName} ${rawSymbol}`).toLowerCase();

  if (/skos|poddasz|trapez|kolankow/.test(combined)) return 'WARDROBE_ATTIC_SLOPED';
  if (/przesuw|suwan|tor\b/.test(combined)) return 'WARDROBE_SLIDING';
  if (/szafa|wnek|garderob|pawlacz/.test(combined)) return 'WARDROBE_HINGED';

  if (/zmywar|zw\b/.test(combined)) return 'BASE_DISHWASHER';
  if (/indukc|plyta grzew/.test(combined)) return 'BASE_INDUCTION_DRAWERS';
  if (/sortown|smiec|kosz/.test(combined)) return 'BASE_WASTE_SORTER';
  if (/butel|wino|regal otwar/.test(combined)) return 'BASE_OPEN_WINE';
  if (/wysp|polwysp/.test(combined)) return 'BASE_ISLAND';
  if (/magic|lemans/.test(combined)) return 'BASE_CORNER_MAGIC';
  if (/okap/.test(combined)) return 'WALL_HOOD_INSERT';
  if (/ociekark|suszark.*nacz/.test(combined)) return 'WALL_DISH_DRYER';
  if (/witryn/.test(combined)) return 'WALL_VITRINE_GLASS';
  if (/antresol/.test(combined)) return 'WALL_MEZZANINE';
  if (/cargo/.test(combined)) {
    if (heightMm >= 1600) return 'TALL_PANTRY';
    if (explicitDepthMm !== null && explicitDepthMm <= 380) return 'WALL_CARGO';
    return 'BASE_CARGO';
  }
  if (/zlew|zlewozmyw/.test(combined)) return 'BASE_SINK';
  if (/lodow/.test(combined)) return 'TALL_FRIDGE';
  if (/mikrofal/.test(combined) || (/piekarnik/.test(combined) && heightMm >= 1600)) {
    return 'TALL_OVEN_MICRO';
  }
  if (/piekarnik/.test(combined)) return 'BASE_OVEN';
  if (/spizar|slupek/.test(combined)) return 'TALL_PANTRY';

  if (/naroz.*45|diag/.test(combined)) return 'WALL_CORNER_DIAG45';
  if (/naroz.*gorn|gorn.*naroz/.test(combined)) return 'WALL_CORNER_L';
  if (/naroz.*l\b|\bl\b.*naroz/.test(combined)) return 'BASE_CORNER_L';
  if (/naroz|slepa/.test(combined)) return 'BASE_CORNER_BLIND';

  if (/hf\b|laman|bifold|dwudzieln/.test(combined)) return 'WALL_FLAP_BIFOLD';
  if (/klap|hk\b|aventos/.test(combined)) return 'WALL_FLAP_SINGLE';
  if (/szuflad|tandembox|merivobox|axis/.test(combined)) return 'BASE_DRAWERS';
  if (/wiszac|gorn|^w\d|^kg/.test(combined)) return 'WALL_DOORS';

  // Heurystyka wymiarowa gdy brak opisu słownego
  if (heightMm >= 2100 && widthMm >= 1000) return 'WARDROBE_HINGED';
  if (heightMm >= 1850) return 'TALL_PANTRY';
  if (explicitDepthMm !== null && explicitDepthMm <= 380) return 'WALL_DOORS';
  return 'BASE_DOORS';
}

function resolveDecorIdFromText(rawText: string, fallback: DecorId): DecorId {
  const upper = rawText.trim().toUpperCase() as DecorId;
  if (VALID_DECORS.has(upper)) {
    return upper;
  }

  const norm = stripDiacritics(rawText).toLowerCase();
  if (/ryflow|lamel|fluted/.test(norm)) {
    return /kaszmir|cashmere/.test(norm)
      ? 'VIYAR_BELVISO_PVC_FLUTED_CASHMERE'
      : 'VIYAR_BELVISO_PVC_FLUTED_OAK';
  }
  if (/serica|folia pvc/.test(norm)) {
    return /szalwi|sage|zielon/.test(norm)
      ? 'VIYAR_BELVISO_PVC_SERICA_SAGE'
      : 'VIYAR_BELVISO_PVC_SERICA_CASHMERE';
  }
  if (/fornir|veneer|alpi/.test(norm)) {
    if (/alpi|wedzon|smoked/.test(norm)) return 'VIYAR_BELVISO_VENEER_ALPI_SMOKED';
    if (/orzech|walnut/.test(norm)) return 'VIYAR_BELVISO_VENEER_WALNUT_AMER';
    return 'VIYAR_BELVISO_VENEER_OAK_NAT';
  }
  if (/sherwood/.test(norm)) return 'VIYAR_CLEAF_SHERWOOD_OAK';
  if (/penelope/.test(norm)) return 'VIYAR_CLEAF_PENELOPE_LINEN';
  if (/belviso.*glass|ramka alu/.test(norm)) return 'VIYAR_BELVISO_GLASS_GRAPHITE';
  if (/fenix/.test(norm)) return 'VIYAR_FENIX_NTM_BLACK';
  if (/jpull|j-pull/.test(norm)) return 'VIYAR_BELVISO_JPULL_CASHMERE';
  if (/shaker|ramiak/.test(norm)) return 'VIYAR_BELVISO_FRAME_ANTHRACITE';
  if (/belviso/.test(norm)) return 'VIYAR_BELVISO_MDF_MAT_WHITE';
  if (/agt|supramat/.test(norm)) {
    return /biel|bial|white/.test(norm)
      ? 'VIYAR_AGT_SUPRAMAT_WHITE'
      : 'VIYAR_AGT_SUPRAMAT_CASHMERE';
  }
  if (/h3303|hamilton/.test(norm)) return 'VIYAR_EGGER_H3303_ST10';
  if (/k003|craft/.test(norm)) return 'VIYAR_KRONO_K003_PW';
  if (/w1000/.test(norm)) return 'VIYAR_EGGER_W1000_ST9';
  if (/u702/.test(norm)) return 'VIYAR_EGGER_U702_ST9';
  if (/h1180/.test(norm)) return 'VIYAR_EGGER_H1180_ST37';
  if (/5527/.test(norm)) return 'VIYAR_KRONO_5527_SN';

  if (/halifax/.test(norm)) return 'OAK_HALIFAX';
  if (/artisan|dab/.test(norm)) return 'OAK_ARTISAN';
  if (/orzech|walnut/.test(norm)) return 'WALNUT_WARM';
  if (/kaszmir|cashmere|bezow|piaskow/.test(norm)) return 'CASHMERE_MAT';
  if (/antracyt|grafit|szar/.test(norm)) return 'ANTHRACITE_MAT';
  if (/czarn|black/.test(norm)) return 'BLACK_MAT';
  if (/lustro|mirror/.test(norm)) return 'MIRROR_SILVER';
  if (/lacobel|szkl/.test(norm)) return 'LACOBEL_WHITE';
  if (/hdf/.test(norm)) return 'HDF_RAW';
  if (/biel|bial|white|alpejsk/.test(norm)) return 'WHITE_ALPINE';

  return fallback;
}

function isWardrobeKind(kind: ModuleKind): boolean {
  return (
    kind === 'WARDROBE_HINGED' ||
    kind === 'WARDROBE_SLIDING' ||
    kind === 'WARDROBE_ATTIC_SLOPED'
  );
}

function isWallKind(kind: ModuleKind): boolean {
  return (
    kind === 'WALL_DOORS' ||
    kind === 'WALL_FLAP_SINGLE' ||
    kind === 'WALL_FLAP_BIFOLD' ||
    kind === 'WALL_CARGO' ||
    kind === 'WALL_HOOD_INSERT' ||
    kind === 'WALL_DISH_DRYER' ||
    kind === 'WALL_CORNER_L' ||
    kind === 'WALL_CORNER_DIAG45' ||
    kind === 'WALL_VITRINE_GLASS' ||
    kind === 'WALL_MEZZANINE'
  );
}

function defaultDepthForKind(kind: ModuleKind): number {
  if (isWardrobeKind(kind)) return 620;
  if (kind === 'WALL_MEZZANINE') return 560;
  if (isWallKind(kind)) return 330;
  if (kind === 'BASE_ISLAND') return 600;
  if (kind === 'BASE_DISHWASHER') return 560;
  return 560;
}

function isSummaryFooterRow(row: Record<string, string | number>): boolean {
  const values = Object.values(row)
    .map((v) => String(v ?? '').trim())
    .filter((v) => v.length > 0);
  if (values.length === 0) return true;
  const firstTwo = stripDiacritics(values.slice(0, 2).join(' ')).toLowerCase();
  return /^(suma|razem|podsumowanie|total)\b/.test(firstTwo);
}

function readNumericField(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  // Wyciąga liczbę także z zapisu typu "600 mm" lub "718,4"
  const cleaned = raw
    .trim()
    .replace(/\s*mm$/i, '')
    .replace(/\s*szt\.?$/i, '')
    .replace(',', '.');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function stripDiacritics(input: string): string {
  const plMap: Record<string, string> = {
    ą: 'a',
    ć: 'c',
    ę: 'e',
    ł: 'l',
    ń: 'n',
    ó: 'o',
    ś: 's',
    ź: 'z',
    ż: 'z',
    Ą: 'A',
    Ć: 'C',
    Ę: 'E',
    Ł: 'L',
    Ń: 'N',
    Ó: 'O',
    Ś: 'S',
    Ź: 'Z',
    Ż: 'Z',
  };
  return input.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => plMap[ch] ?? ch);
}

function toUint8Array(buffer: ArrayBuffer | Uint8Array): Uint8Array {
  if (buffer instanceof Uint8Array) {
    return buffer;
  }
  return new Uint8Array(buffer);
}

function hasZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function decodeUtf8WithFallback(bytes: Uint8Array): string {
  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  const text = utf8Decoder.decode(bytes);
  // Jeśli plik z polskiego Windowsa był zapisany w Windows-1250 i zawiera znaki zastępcze U+FFFD,
  // próbujemy odkodować przez windows-1250 jeśli środowisko to wspiera.
  if (text.includes('\uFFFD')) {
    try {
      const win1250 = new TextDecoder('windows-1250');
      return win1250.decode(bytes);
    } catch {
      return text;
    }
  }
  return text;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function toPositiveNumber(val: unknown, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function toNonNegativeNumber(val: unknown, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}
