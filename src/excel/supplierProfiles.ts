import type {
  BevelCutSpec,
  CutlistPart,
  EdgeThicknessMm,
  GrainMode,
  HardwareItem,
  HingeDrillingSpec,
  PartCategory,
} from '../types/domain';

export interface ExcelExportOptions {
  dimensionMode: 'CUT' | 'FINISHED' | 'BOTH';
  supplierProfile: 'FULL_WORKBOOK' | 'EROZRYS_CSV' | 'CUTRITE_CSV';
  wasteFactorPercent: number; // domyślnie 18%
}

export const DEFAULT_EXCEL_EXPORT_OPTIONS: ExcelExportOptions = {
  dimensionMode: 'CUT',
  supplierProfile: 'FULL_WORKBOOK',
  wasteFactorPercent: 18,
};

export const WORKBOOK_SHEET_NAMES = {
  SUMMARY_HARDWARE: 'Podsumowanie i Okucia',
  FRONTS_VISIBLE: 'Fronty i Widoczne',
  CORPUS_DRAWERS: 'Korpusy i Szuflady',
  BACKS_HDF: 'Plecy HDF',
  SLOPES_SLIDING: 'Skosy i Przesuwne',
  COUNTERTOPS_CNC: 'Blaty i Wycięcia CNC',
  SUPPLIER_EROZRYS: 'Hurtownia e-Rozrys',
  PROJECT_DATA: 'Dane Projektu',
} as const;

export const ORDERED_WORKBOOK_SHEETS: readonly string[] = [
  WORKBOOK_SHEET_NAMES.SUMMARY_HARDWARE,
  WORKBOOK_SHEET_NAMES.FRONTS_VISIBLE,
  WORKBOOK_SHEET_NAMES.CORPUS_DRAWERS,
  WORKBOOK_SHEET_NAMES.BACKS_HDF,
  WORKBOOK_SHEET_NAMES.SLOPES_SLIDING,
  WORKBOOK_SHEET_NAMES.COUNTERTOPS_CNC,
  WORKBOOK_SHEET_NAMES.SUPPLIER_EROZRYS,
  WORKBOOK_SHEET_NAMES.PROJECT_DATA,
];

export const PROJECT_JSON_MARKER = '__STOLARZ_CAD_PROJECT_JSON_V1__';
export const PROJECT_JSON_CHUNK_SIZE = 24000;

export interface SupplierProfileMeta {
  id: ExcelExportOptions['supplierProfile'];
  label: string;
  shortLabel: string;
  extension: '.xlsx' | '.csv';
  mimeType: string;
  description: string;
}

export const SUPPLIER_PROFILES: readonly SupplierProfileMeta[] = [
  {
    id: 'FULL_WORKBOOK',
    label: 'Pełny skoroszyt zamówienia (.xlsx)',
    shortLabel: 'Skoroszyt 8-arkuszowy (.xlsx)',
    extension: '.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    description:
      'Kompletne zestawienie warsztatowe i hurtowniane (8 arkuszy: podsumowanie płyt i okuć, fronty, korpusy, HDF, skosy i przesuwne, blaty HPL i wycięcia CNC, e-Rozrys oraz pełny zapis projektu 3D).',
  },
  {
    id: 'EROZRYS_CSV',
    label: 'Arkusz hurtowni e-Rozrys (.csv)',
    shortLabel: 'Hurtownia e-Rozrys (.csv)',
    extension: '.csv',
    mimeType: 'text/csv;charset=utf-8',
    description:
      'Płaski plik CSV rozdzielany średnikiem (UTF-8 z BOM) gotowy do bezpośredniego wczytania w systemach zamówień polskich hurtowni płyt (e-Rozrys, Kronospan, Egger).',
  },
  {
    id: 'CUTRITE_CSV',
    label: 'Optymalizator pilarki CutRite (.csv)',
    shortLabel: 'CutRite / Homag (.csv)',
    extension: '.csv',
    mimeType: 'text/csv;charset=utf-8',
    description:
      'Format produkcyjny CSV (UTF-8 z BOM, średnik, kody usłojenia 0/1/2) przeznaczony dla pilarek panelowych i optymalizatorów rozkroju CutRite.',
  },
];

export const SUPPLIER_CSV_HEADERS: readonly string[] = [
  'Nazwa materiału',
  'Grubość',
  'Długość',
  'Szerokość',
  'Ilość',
  'Struktura/Słój',
  'Obrzeże D1',
  'Obrzeże D2',
  'Obrzeże S1',
  'Obrzeże S2',
  'Symbol',
  'Uwagi',
];

export function normalizeExportOptions(
  options?: Partial<ExcelExportOptions>
): ExcelExportOptions {
  const rawWaste = options?.wasteFactorPercent ?? DEFAULT_EXCEL_EXPORT_OPTIONS.wasteFactorPercent;
  const clampedWaste = Number.isFinite(rawWaste)
    ? Math.min(100, Math.max(0, Math.round(rawWaste * 10) / 10))
    : DEFAULT_EXCEL_EXPORT_OPTIONS.wasteFactorPercent;

  return {
    dimensionMode: options?.dimensionMode ?? DEFAULT_EXCEL_EXPORT_OPTIONS.dimensionMode,
    supplierProfile: options?.supplierProfile ?? DEFAULT_EXCEL_EXPORT_OPTIONS.supplierProfile,
    wasteFactorPercent: clampedWaste,
  };
}

export function resolveSupplierPrimaryDimensions(
  part: CutlistPart,
  dimensionMode: ExcelExportOptions['dimensionMode']
): { lengthMm: number; widthMm: number; modeUsed: 'CUT' | 'FINISHED' } {
  if (dimensionMode === 'FINISHED') {
    return {
      lengthMm: roundMm(part.lengthFinishedMm),
      widthMm: roundMm(part.widthFinishedMm),
      modeUsed: 'FINISHED',
    };
  }
  if (dimensionMode === 'CUT') {
    return {
      lengthMm: roundMm(part.lengthCutMm),
      widthMm: roundMm(part.widthCutMm),
      modeUsed: 'CUT',
    };
  }
  // Dla trybu BOTH w płaskiej tabeli hurtowni używamy wymiaru cięcia jako bezpiecznego wymiaru piły,
  // dopisując wymiar gotowy w kolumnie Uwagi.
  return {
    lengthMm: roundMm(part.lengthCutMm),
    widthMm: roundMm(part.widthCutMm),
    modeUsed: 'CUT',
  };
}

export function roundMm(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10) / 10;
}

export function formatGrainHumanPl(grain: GrainMode): string {
  switch (grain) {
    case 'LENGTH':
      return 'Wzdłuż dł.';
    case 'WIDTH':
      return 'Wzdłuż szer.';
    case 'NONE':
      return 'Bez słoja';
  }
}

export function formatGrainForSupplier(
  grain: GrainMode,
  profile: ExcelExportOptions['supplierProfile']
): string {
  if (profile === 'CUTRITE_CSV') {
    switch (grain) {
      case 'LENGTH':
        return '1';
      case 'WIDTH':
        return '2';
      case 'NONE':
        return '0';
    }
  }
  switch (grain) {
    case 'LENGTH':
      return 'TAK';
    case 'WIDTH':
      return 'POPRZECZNIE';
    case 'NONE':
      return 'NIE';
  }
}

export function formatEdgeForSupplier(edgeMm: EdgeThicknessMm): string {
  if (!edgeMm || edgeMm <= 0) return '0';
  return String(edgeMm);
}

export function formatPartCategoryPl(category: PartCategory): string {
  switch (category) {
    case 'FRONT':
      return 'Fronty i widoczne';
    case 'CORPUS':
      return 'Korpusy i szuflady';
    case 'HDF':
      return 'Plecy HDF';
    case 'SLIDING_FILL':
      return 'Wypełnienia przesuwne';
    case 'GLASS_MIRROR':
      return 'Lustro / szkło';
    case 'COUNTERTOP':
      return 'Blaty kuchenne HPL';
  }
}

export function formatHardwareCategoryPl(category: HardwareItem['category']): string {
  switch (category) {
    case 'HINGE':
      return 'Zawiasy Ø35';
    case 'DRAWER_RUNNER':
      return 'Prowadnice i szuflady';
    case 'FLAP_LIFT':
      return 'Podnośniki klap';
    case 'SLIDING_TRACK':
      return 'Systemy przesuwne';
    case 'PROFILE_GOLA':
      return 'Profile bezuchwytowe Gola';
    case 'CARGO_BASKET':
      return 'Kosze Cargo i sortowniki';
    case 'COUNTERTOP_JOINT':
      return 'Złącza blatów i obróbka CNC';
    case 'ACCESSORY':
      return 'Akcesoria montażowe';
  }
}

export function formatHingeDrillingPl(hinge?: HingeDrillingSpec): string {
  if (!hinge || hinge.cupCount <= 0) return '—';
  const sideLabel =
    hinge.mountingSide === 'LEFT'
      ? 'L'
      : hinge.mountingSide === 'RIGHT'
        ? 'P'
        : 'Góra';
  const offsets = hinge.cupOffsetsFromBottomMm.map((v) => roundMm(v)).join(', ');
  return `${hinge.cupCount}× Ø35 (${sideLabel}): ${offsets} mm [ods. ${roundMm(hinge.edgeOffsetMm)}]`;
}

export function formatBevelShapePl(shape: BevelCutSpec['shape']): string {
  switch (shape) {
    case 'TRAPEZOID_TOP':
      return 'Trapez górny (skos boczny)';
    case 'TRIANGLE':
      return 'Trójkąt pod skos';
    case 'BACK_SLOPE_TRAPEZOID':
      return 'Trapez boczny (skos tylny)';
  }
}

export function formatBevelSummaryPl(bevel?: BevelCutSpec): string {
  if (!bevel) return '';
  if (bevel.shape === 'BACK_SLOPE_TRAPEZOID') {
    const dBot = bevel.depthBottomMm !== undefined ? roundMm(bevel.depthBottomMm) : '—';
    const dTop = bevel.depthTopMm !== undefined ? roundMm(bevel.depthTopMm) : '—';
    const rearKnee = Math.min(bevel.heightLeftMm, bevel.heightRightMm);
    return `Skos tylny ∠${roundMm(bevel.bevelAngleDeg)}° (gł. dół ${dBot} / góra ${dTop} mm, H_tył=${roundMm(rearKnee)} mm, skos ${roundMm(bevel.slopedEdgeLengthMm)} mm)`;
  }
  return `Skos ∠${roundMm(bevel.bevelAngleDeg)}° (wys. L=${roundMm(bevel.heightLeftMm)} / P=${roundMm(bevel.heightRightMm)} mm, krawędź skośna ${roundMm(bevel.slopedEdgeLengthMm)} mm)`;
}

export function buildWorkshopNotes(part: CutlistPart): string {
  const segments: string[] = [];
  if (part.frontMillingProfile && part.frontMillingProfile !== 'FLAT') {
    const millingName =
      part.frontMillingProfile === 'BELVISO_JPULL'
        ? 'Frez BelViso J-Pull'
        : part.frontMillingProfile === 'BELVISO_SHAKER_FRAME'
          ? 'Frez BelViso Ramiak/Shaker'
          : part.frontMillingProfile === 'BELVISO_FLUTED_LAMELLA'
            ? 'Frez BelViso Ryflowany lamelowy'
            : part.frontMillingProfile === 'BELVISO_VENETO_VENEER'
              ? 'BelViso Fornir Veneto'
              : part.frontMillingProfile === 'BELVISO_ALU_GLASS_FRAME'
                ? 'BelViso Glass ramka aluminiowa'
                : 'Frez BelViso Mikro-ramka';
    segments.push(millingName);
  }
  if (part.countertopCutouts && part.countertopCutouts.length > 0) {
    const cutoutNames = part.countertopCutouts
      .map((c) => `${c.label} (${roundMm(c.cutoutWidthMm)}×${roundMm(c.cutoutDepthMm)} mm)`)
      .join(', ');
    segments.push(`Wycięcia CNC: ${cutoutNames}`);
  }
  if (part.groove) {
    segments.push(
      `Nut HDF ${roundMm(part.groove.widthMm)}×${roundMm(part.groove.depthMm)} mm (ods. ${roundMm(part.groove.offsetFromEdgeMm)} mm)`
    );
  }
  if (part.bevel) {
    segments.push(formatBevelSummaryPl(part.bevel));
    if (part.bevel.notes && !segments[segments.length - 1].includes(part.bevel.notes)) {
      segments.push(part.bevel.notes);
    }
  }
  if (part.notes && part.notes.trim().length > 0) {
    segments.push(part.notes.trim());
  }
  return segments.join(' | ');
}

export function buildSupplierPartNotes(
  part: CutlistPart,
  dimensionMode: ExcelExportOptions['dimensionMode']
): string {
  const segments: string[] = [`${part.moduleCode}: ${part.partName}`];
  if (part.viyarArticleCode) {
    segments.push(`Viyar art. ${part.viyarArticleCode}`);
  }
  const hasEdges =
    part.edgeD1Mm > 0 || part.edgeD2Mm > 0 || part.edgeS1Mm > 0 || part.edgeS2Mm > 0;

  if (hasEdges) {
    if (dimensionMode === 'FINISHED') {
      segments.push(`Wym. gotowy (cięcie: ${roundMm(part.lengthCutMm)}x${roundMm(part.widthCutMm)})`);
    } else {
      segments.push(
        `Wym. cięcia (gotowy: ${roundMm(part.lengthFinishedMm)}x${roundMm(part.widthFinishedMm)})`
      );
    }
  }
  if (part.frontMillingProfile && part.frontMillingProfile !== 'FLAT') {
    segments.push(`Frez: ${part.frontMillingProfile}`);
  }
  if (part.groove) {
    segments.push(`Nut ${roundMm(part.groove.widthMm)}x${roundMm(part.groove.depthMm)}mm`);
  }
  if (part.bevel) {
    segments.push(formatBevelSummaryPl(part.bevel));
  }
  if (part.hingeDrilling && part.hingeDrilling.cupCount > 0) {
    segments.push(formatHingeDrillingPl(part.hingeDrilling));
  }
  if (part.notes && part.notes.trim().length > 0) {
    segments.push(part.notes.trim());
  }
  return segments.join(' | ');
}

export function estimateSheets2800x2070WithWaste(
  netAreaM2: number,
  category: PartCategory,
  wasteFactorPercent: number,
  sheetLengthMm: number = 2800,
  sheetWidthMm: number = 2070
): number {
  if (netAreaM2 <= 0 || category === 'GLASS_MIRROR') {
    return 0;
  }
  const safeL = sheetLengthMm > 0 ? sheetLengthMm : 2800;
  const safeW = sheetWidthMm > 0 ? sheetWidthMm : 2070;
  const sheetAreaM2 = (safeL * safeW) / 1_000_000;
  const grossAreaM2 = netAreaM2 * (1 + Math.max(0, wasteFactorPercent) / 100);
  return Math.max(1, Math.ceil(grossAreaM2 / sheetAreaM2));
}

export function sanitizeFileNameSlug(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/-+/g, '-')
    .replace(/^[_.-]+|[_.-]+$/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 72) : 'Projekt_StolarzCAD';
}
