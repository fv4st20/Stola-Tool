import type {
  CountertopCncCutout,
  CutlistPart,
  DecorId,
  EdgeThicknessMm,
  FrontMillingProfile,
  MaterialDecorSpec,
  ProjectCalculationResult,
  StolarzProject,
  ViyarMaterialCategory,
} from '../types/domain';
import { formatBevelSummaryPl, roundMm, sanitizeFileNameSlug } from './supplierProfiles';

export interface ViyarExportOptions {
  dimensionMode: 'CUT' | 'FINISHED';
  includeDrilling35: boolean;
  includeGrooves: boolean;
  includeBevels: boolean;
  clientName?: string;
}

export const DEFAULT_VIYAR_EXPORT_OPTIONS: ViyarExportOptions = {
  dimensionMode: 'CUT',
  includeDrilling35: true,
  includeGrooves: true,
  includeBevels: true,
};

export const VIYAR_CSV_HEADERS: readonly string[] = [
  'Długość',
  'Szerokość',
  'Ilość',
  'Obrzeże Góra (D1)',
  'Obrzeże Dół (D2)',
  'Obrzeże Lewo (S1)',
  'Obrzeże Prawo (S2)',
  'Tekstura/Słój',
  'Nazwa detalu',
  'Kod Viyar',
  'Frezowanie/Uwagi',
];

const UTF8_BOM = '\uFEFF';

interface FallbackViyarSpec {
  articleCode: string;
  edgeArticleCode: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  category?: ViyarMaterialCategory;
  recommendedEdgeMm?: EdgeThicknessMm;
  milling?: FrontMillingProfile;
}

const FALLBACK_VIYAR_SPECS: Record<string, FallbackViyarSpec> = {
  WHITE_ALPINE: {
    articleCode: '81102',
    edgeArticleCode: '91102',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  CASHMERE_MAT: {
    articleCode: '84219',
    edgeArticleCode: '94219',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  ANTHRACITE_MAT: {
    articleCode: '81540',
    edgeArticleCode: '91540',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  BLACK_MAT: {
    articleCode: '81905',
    edgeArticleCode: '91905',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  OAK_ARTISAN: {
    articleCode: '85527',
    edgeArticleCode: '95527',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  OAK_HALIFAX: {
    articleCode: '81180',
    edgeArticleCode: '91180',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  WALNUT_WARM: {
    articleCode: '83709',
    edgeArticleCode: '93709',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  HDF_RAW: {
    articleCode: '70301',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'HDF_BOARD',
  },
  MIRROR_SILVER: {
    articleCode: '60401',
    edgeArticleCode: '0',
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
    category: 'GLASS_MIRROR',
  },
  LACOBEL_WHITE: {
    articleCode: '60415',
    edgeArticleCode: '0',
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
    category: 'GLASS_MIRROR',
  },
  VIYAR_EGGER_W1000_ST9: {
    articleCode: '84100',
    edgeArticleCode: '94100',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  VIYAR_EGGER_U702_ST9: {
    articleCode: '84702',
    edgeArticleCode: '94702',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  VIYAR_EGGER_H1180_ST37: {
    articleCode: '84180',
    edgeArticleCode: '94180',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  VIYAR_EGGER_H3303_ST10: {
    articleCode: '84303',
    edgeArticleCode: '94303',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  VIYAR_KRONO_5527_SN: {
    articleCode: '85527',
    edgeArticleCode: '95527',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  VIYAR_KRONO_K003_PW: {
    articleCode: '85003',
    edgeArticleCode: '95003',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
  },
  VIYAR_AGT_SUPRAMAT_CASHMERE: {
    articleCode: '87301',
    edgeArticleCode: '97301',
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    category: 'ACRYLIC_AGT_FRONT',
    recommendedEdgeMm: 1,
  },
  VIYAR_AGT_SUPRAMAT_WHITE: {
    articleCode: '87302',
    edgeArticleCode: '97302',
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    category: 'ACRYLIC_AGT_FRONT',
    recommendedEdgeMm: 1,
  },
  VIYAR_BELVISO_MDF_MAT_WHITE: {
    articleCode: 'BV-MDF19-WHT',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'MDF_PAINTED_FRONT',
    recommendedEdgeMm: 0,
    milling: 'FLAT',
  },
  VIYAR_BELVISO_JPULL_CASHMERE: {
    articleCode: 'BV-JPULL19-CSH',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'MDF_MILLED_FRONT',
    recommendedEdgeMm: 0,
    milling: 'BELVISO_JPULL',
  },
  VIYAR_BELVISO_FRAME_ANTHRACITE: {
    articleCode: 'BV-SHAKER19-ANT',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'MDF_MILLED_FRONT',
    recommendedEdgeMm: 0,
    milling: 'BELVISO_SHAKER_FRAME',
  },
  VIYAR_FENIX_NTM_BLACK: {
    articleCode: '89720',
    edgeArticleCode: '99720',
    sheetLengthMm: 3050,
    sheetWidthMm: 1300,
    category: 'COMPACT_FENIX',
    recommendedEdgeMm: 1,
  },
  // V3: Fronty BelViso Folia PVC (Alfatherm Serica, drewno, ryflowane lamelowe — na gotowo bez odejmowania obrzeży)
  VIYAR_BELVISO_PVC_SERICA_CASHMERE: {
    articleCode: 'BV-PVC-SERICA-CSH',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'PVC_FOIL_BELVISO',
    recommendedEdgeMm: 0,
    milling: 'FLAT',
  },
  VIYAR_BELVISO_PVC_SERICA_SAGE: {
    articleCode: 'BV-PVC-SERICA-SAG',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'PVC_FOIL_BELVISO',
    recommendedEdgeMm: 0,
    milling: 'FLAT',
  },
  VIYAR_BELVISO_PVC_OAK_CRAFT: {
    articleCode: 'BV-PVC-OAK-CRF',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'PVC_FOIL_BELVISO',
    recommendedEdgeMm: 0,
    milling: 'FLAT',
  },
  VIYAR_BELVISO_PVC_FLUTED_OAK: {
    articleCode: 'BV-PVC-FLUTED-OAK',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'PVC_FOIL_BELVISO',
    recommendedEdgeMm: 0,
    milling: 'BELVISO_FLUTED_LAMELLA',
  },
  VIYAR_BELVISO_PVC_FLUTED_CASHMERE: {
    articleCode: 'BV-PVC-FLUTED-CSH',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'PVC_FOIL_BELVISO',
    recommendedEdgeMm: 0,
    milling: 'BELVISO_FLUTED_LAMELLA',
  },
  // V3: Fronty BelViso Fornir naturalny i modyfikowany ALPI (z obrzeżem fornirowym 1 mm i słojem)
  VIYAR_BELVISO_VENEER_OAK_NAT: {
    articleCode: 'BV-VEN-OAK-19',
    edgeArticleCode: 'VEN-EDGE-OAK22',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'NATURAL_VENEER_BELVISO',
    recommendedEdgeMm: 1,
    milling: 'BELVISO_VENETO_VENEER',
  },
  VIYAR_BELVISO_VENEER_WALNUT_AMER: {
    articleCode: 'BV-VEN-WAL-19',
    edgeArticleCode: 'VEN-EDGE-WAL22',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'NATURAL_VENEER_BELVISO',
    recommendedEdgeMm: 1,
    milling: 'BELVISO_VENETO_VENEER',
  },
  VIYAR_BELVISO_VENEER_ALPI_SMOKED: {
    articleCode: 'BV-VEN-ALPI-19',
    edgeArticleCode: 'VEN-EDGE-ALPI22',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'NATURAL_VENEER_BELVISO',
    recommendedEdgeMm: 1,
    milling: 'BELVISO_VENETO_VENEER',
  },
  // V3: Płyty strukturalne Cleaf (PUR 1 mm) oraz witryny BelViso Glass
  VIYAR_CLEAF_SHERWOOD_OAK: {
    articleCode: '96410',
    edgeArticleCode: '97410',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
    recommendedEdgeMm: 1,
  },
  VIYAR_CLEAF_PENELOPE_LINEN: {
    articleCode: '96425',
    edgeArticleCode: '97425',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    category: 'LAMINATED_BOARD',
    recommendedEdgeMm: 1,
  },
  VIYAR_BELVISO_GLASS_GRAPHITE: {
    articleCode: 'BV-GLASS-ALU-GRF',
    edgeArticleCode: '0',
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
    category: 'BELVISO_ALU_GLASS',
    recommendedEdgeMm: 0,
    milling: 'BELVISO_ALU_GLASS_FRAME',
  },
  // V3: Blaty kuchenne HPL 38 mm i Kompakt HPL 12 mm
  EGGER_HPL_38_OAK_HALIFAX: {
    articleCode: 'BLAT-EGG-H1180-38',
    edgeArticleCode: 'ABS-H1180-42x2',
    sheetLengthMm: 4100,
    sheetWidthMm: 600,
    category: 'HPL_COUNTERTOP',
  },
  EGGER_HPL_38_CASHMERE: {
    articleCode: 'BLAT-EGG-U702-38',
    edgeArticleCode: 'ABS-U702-42x2',
    sheetLengthMm: 4100,
    sheetWidthMm: 600,
    category: 'HPL_COUNTERTOP',
  },
  EGGER_HPL_38_BLACK_STONE: {
    articleCode: 'BLAT-EGG-F206-38',
    edgeArticleCode: 'ABS-F206-42x2',
    sheetLengthMm: 4100,
    sheetWidthMm: 600,
    category: 'HPL_COUNTERTOP',
  },
  KRONO_HPL_38_OAK_ARTISAN: {
    articleCode: 'BLAT-KRN-5527-38',
    edgeArticleCode: 'ABS-5527-42x2',
    sheetLengthMm: 4100,
    sheetWidthMm: 600,
    category: 'HPL_COUNTERTOP',
  },
  COMPACT_HPL_12_FENIX_BLACK: {
    articleCode: 'BLAT-CMP-FENIX12-BLK',
    edgeArticleCode: '0',
    sheetLengthMm: 4100,
    sheetWidthMm: 650,
    category: 'HPL_COUNTERTOP',
  },
  COMPACT_HPL_12_MARBLE_WHITE: {
    articleCode: 'BLAT-CMP-MARBLE12-WHT',
    edgeArticleCode: '0',
    sheetLengthMm: 4100,
    sheetWidthMm: 650,
    category: 'HPL_COUNTERTOP',
  },
};

export interface ResolvedPartViyarMeta {
  articleCode: string;
  edgeArticleCode: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  sheetSizeLabel: string;
  millingProfile: FrontMillingProfile;
  viyarCategory: ViyarMaterialCategory;
  isPvcFoilFinishedOnly: boolean;
  isNaturalVeneer: boolean;
}

export function normalizeViyarExportOptions(
  options?: Partial<ViyarExportOptions>
): ViyarExportOptions {
  return {
    dimensionMode: options?.dimensionMode ?? DEFAULT_VIYAR_EXPORT_OPTIONS.dimensionMode,
    includeDrilling35:
      options?.includeDrilling35 ?? DEFAULT_VIYAR_EXPORT_OPTIONS.includeDrilling35,
    includeGrooves: options?.includeGrooves ?? DEFAULT_VIYAR_EXPORT_OPTIONS.includeGrooves,
    includeBevels: options?.includeBevels ?? DEFAULT_VIYAR_EXPORT_OPTIONS.includeBevels,
    clientName: options?.clientName,
  };
}

export function escapeXmlAttr(raw: string | number): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolvePartViyarMeta(
  part: CutlistPart,
  project?: StolarzProject,
  calculation?: ProjectCalculationResult
): ResolvedPartViyarMeta {
  const customMap = new Map<DecorId, MaterialDecorSpec>(
    (project?.customDecors ?? []).map((d) => [d.id, d])
  );
  const customSpec = customMap.get(part.decorId);
  const summarySpec = calculation?.materialSummaries.find(
    (s) => s.decorId === part.decorId && s.thicknessMm === part.thicknessMm
  );
  const fallback = FALLBACK_VIYAR_SPECS[part.decorId];

  const articleCode =
    part.viyarArticleCode?.trim() ||
    summarySpec?.viyarArticleCode?.trim() ||
    customSpec?.viyarArticleCode?.trim() ||
    fallback?.articleCode ||
    `VYR-${sanitizeSkuToken(part.decorId)}-${part.thicknessMm}`;

  const rawEdgeCode =
    part.viyarEdgeCode?.trim() ||
    customSpec?.viyarEdgeArticleCode?.trim() ||
    fallback?.edgeArticleCode ||
    `ABS-${articleCode}`;
  const edgeArticleCode = rawEdgeCode.split(/\s*\(/)[0].trim() || rawEdgeCode;

  let sheetLengthMm =
    summarySpec?.sheetLengthMm ??
    customSpec?.sheetLengthMm ??
    fallback?.sheetLengthMm ??
    (part.category === 'COUNTERTOP' ? 4100 : 2800);
  let sheetWidthMm =
    summarySpec?.sheetWidthMm ??
    customSpec?.sheetWidthMm ??
    fallback?.sheetWidthMm ??
    (part.category === 'COUNTERTOP' ? (part.thicknessMm <= 14 ? 650 : 600) : 2070);

  if (part.sheetSizeLabel) {
    const parsedDims = parseSheetSizeLabel(part.sheetSizeLabel);
    if (parsedDims) {
      sheetLengthMm = parsedDims.lengthMm;
      sheetWidthMm = parsedDims.widthMm;
    }
  }

  const sheetSizeLabel = part.sheetSizeLabel || `${sheetLengthMm}×${sheetWidthMm}`;
  const millingProfile: FrontMillingProfile =
    part.frontMillingProfile ??
    customSpec?.frontMillingProfile ??
    fallback?.milling ??
    'FLAT';

  const inferredCategory: ViyarMaterialCategory =
    customSpec?.viyarCategory ??
    fallback?.category ??
    (part.category === 'COUNTERTOP'
      ? 'HPL_COUNTERTOP'
      : part.decorId.includes('_PVC_')
        ? 'PVC_FOIL_BELVISO'
        : part.decorId.includes('_VENEER_')
          ? 'NATURAL_VENEER_BELVISO'
          : part.decorId.includes('_GLASS_')
            ? 'BELVISO_ALU_GLASS'
            : 'LAMINATED_BOARD');

  const recEdge = customSpec?.recommendedEdgeMm ?? fallback?.recommendedEdgeMm;
  const isPvcFoilFinishedOnly =
    inferredCategory === 'PVC_FOIL_BELVISO' && (recEdge === undefined || recEdge === 0);
  const isNaturalVeneer = inferredCategory === 'NATURAL_VENEER_BELVISO';

  return {
    articleCode,
    edgeArticleCode,
    sheetLengthMm,
    sheetWidthMm,
    sheetSizeLabel,
    millingProfile,
    viyarCategory: inferredCategory,
    isPvcFoilFinishedOnly,
    isNaturalVeneer,
  };
}

function parseSheetSizeLabel(label: string): { lengthMm: number; widthMm: number } | null {
  const m = label.match(/(\d{3,5})\s*[x×*]\s*(\d{3,5})/i);
  if (!m) return null;
  const lengthMm = Number(m[1]);
  const widthMm = Number(m[2]);
  if (lengthMm > 0 && widthMm > 0) {
    return { lengthMm, widthMm };
  }
  return null;
}

function sanitizeSkuToken(val: string): string {
  return val.replace(/[^a-zA-Z0-9_-]+/g, '').slice(0, 18) || 'STD';
}

export function formatFrontMillingPl(profile?: FrontMillingProfile): string {
  switch (profile) {
    case 'BELVISO_JPULL':
      return 'BelViso uchwyt frezowany J-Pull';
    case 'BELVISO_SHAKER_FRAME':
      return 'BelViso frez ramiak / Shaker';
    case 'BELVISO_MICRO_FRAME':
      return 'BelViso mikro-ramka obwodowa';
    case 'BELVISO_FLUTED_LAMELLA':
      return 'BelViso ryflowany lamelowy (BELVISO_FLUTED_LAMELLA)';
    case 'BELVISO_VENETO_VENEER':
      return 'BelViso fornir Veneto';
    case 'BELVISO_ALU_GLASS_FRAME':
      return 'BelViso Glass ramka aluminiowa';
    default:
      return '';
  }
}

export function formatCountertopCutoutSummaryPl(cutout: CountertopCncCutout): string {
  if (cutout.kind === 'EUROJOINT') {
    const rolePl =
      cutout.jointRole === 'FEMALE_POCKET'
        ? 'Zamek żeński J-gniazdo'
        : cutout.jointRole === 'MALE_TONGUE'
          ? 'Pióro męskie +naddatek'
          : cutout.jointRole === 'MITER_45_LEFT' || cutout.jointRole === 'MITER_45_RIGHT'
            ? 'Ukos narożny 45° CNC'
            : cutout.jointRole === 'INLINE_SPLICE'
              ? 'Łączenie proste na długość'
              : 'Eurozłącze CNC';
    const boltInfo = cutout.connectorBoltDepthMm
      ? `, gniazda śrub h=${roundMm(cutout.connectorBoltDepthMm)} mm${cutout.connectorBoltDepthMm <= 10 ? ' (K-TOP 12 mm)' : ''}`
      : '';
    return `${rolePl} (${cutout.label}: X=${roundMm(cutout.centerXMm)}, ${roundMm(cutout.cutoutWidthMm)}×${roundMm(cutout.cutoutDepthMm)} mm${boltInfo})`;
  }
  const flushInfo =
    cutout.flushStepMm && cutout.flushStepMm > 0
      ? `, podfrezowanie na równo +${roundMm(cutout.flushStepMm)} mm`
      : '';
  return `${cutout.label} (X=${roundMm(cutout.centerXMm)}, Z=${roundMm(cutout.centerZMm)}, otwór ${roundMm(cutout.cutoutWidthMm)}×${roundMm(cutout.cutoutDepthMm)} mm${flushInfo})`;
}

/* ==========================================================================
   1. GibLab / ViyarPro Native .project XML Generator
   ========================================================================== */

interface SheetMaterialEntry {
  id: number;
  article: string;
  name: string;
  width: number;
  height: number;
  thickness: number;
}

interface BandMaterialEntry {
  id: number;
  article: string;
  name: string;
  thickness: EdgeThicknessMm;
  width: number;
}

export function generateViyarProjectXml(
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options?: Partial<ViyarExportOptions>
): string {
  const effective = normalizeViyarExportOptions(options);
  const hasNonGlass = calculation.parts.some((p) => p.category !== 'GLASS_MIRROR');
  const targetParts = hasNonGlass
    ? calculation.parts.filter((p) => p.category !== 'GLASS_MIRROR')
    : calculation.parts;

  const sheetMap = new Map<string, SheetMaterialEntry>();
  const bandMap = new Map<string, BandMaterialEntry>();

  let nextSheetId = 1;
  let nextBandId = 101;

  const getBandWidthForBoard = (boardThicknessMm: number): number => {
    if (boardThicknessMm <= 16) return 20;
    if (boardThicknessMm <= 19) return 22;
    if (boardThicknessMm <= 28) return 32;
    return 42;
  };

  const ensureSheetMaterial = (part: CutlistPart, meta: ResolvedPartViyarMeta): number => {
    const key = `${meta.articleCode}__${part.thicknessMm}__${meta.sheetLengthMm}x${meta.sheetWidthMm}`;
    const existing = sheetMap.get(key);
    if (existing) return existing.id;

    const entry: SheetMaterialEntry = {
      id: nextSheetId++,
      article: meta.articleCode,
      name: `${part.materialName} ${part.thicknessMm} mm`,
      width: meta.sheetLengthMm,
      height: meta.sheetWidthMm,
      thickness: part.thicknessMm,
    };
    sheetMap.set(key, entry);
    return entry.id;
  };

  const ensureBandMaterial = (
    edgeMm: EdgeThicknessMm,
    part: CutlistPart,
    meta: ResolvedPartViyarMeta
  ): number => {
    if (meta.isPvcFoilFinishedOnly) return 0;
    const effectiveEdgeMm: EdgeThicknessMm =
      meta.isNaturalVeneer && (!edgeMm || edgeMm <= 0)
        ? 1
        : edgeMm;
    if (!effectiveEdgeMm || effectiveEdgeMm <= 0) return 0;

    const bandWidth = getBandWidthForBoard(part.thicknessMm);
    let bandArticle: string;
    let bandName: string;

    if (meta.isNaturalVeneer) {
      bandArticle =
        meta.edgeArticleCode && meta.edgeArticleCode !== '0'
          ? meta.edgeArticleCode
          : `VEN-${meta.articleCode}-${bandWidth}x${effectiveEdgeMm}`;
      bandName = `Obrzeże fornirowe ${part.materialName} ${bandWidth}×${effectiveEdgeMm} mm`;
    } else {
      bandArticle =
        meta.edgeArticleCode && meta.edgeArticleCode !== '0'
          ? `${meta.edgeArticleCode}-${effectiveEdgeMm}`
          : `ABS-${meta.articleCode}-${bandWidth}x${effectiveEdgeMm}`;
      bandName = `ABS ${part.materialName} ${bandWidth}×${effectiveEdgeMm} mm`;
    }

    const key = `${bandArticle}__${effectiveEdgeMm}__${bandWidth}`;
    const existing = bandMap.get(key);
    if (existing) return existing.id;

    const entry: BandMaterialEntry = {
      id: nextBandId++,
      article: bandArticle,
      name: bandName,
      thickness: effectiveEdgeMm,
      width: bandWidth,
    };
    bandMap.set(key, entry);
    return entry.id;
  };

  // Pierwszy przebieg: rejestracja wszystkich unikalnych płyt, blatów i obrzeży
  const resolvedPerPart = targetParts.map((part) => {
    const meta = resolvePartViyarMeta(part, project, calculation);
    const sheetId = ensureSheetMaterial(part, meta);

    // Fronty w folii PVC BelViso zawsze na gotowo z 0 odjęć obrzeża; fornir naturalny zawsze z obrzeżem fornirowym
    const d1Edge = meta.isPvcFoilFinishedOnly
      ? 0
      : meta.isNaturalVeneer && part.category === 'FRONT' && part.edgeD1Mm === 0
        ? (1 as EdgeThicknessMm)
        : part.edgeD1Mm;
    const d2Edge = meta.isPvcFoilFinishedOnly
      ? 0
      : meta.isNaturalVeneer && part.category === 'FRONT' && part.edgeD2Mm === 0
        ? (1 as EdgeThicknessMm)
        : part.edgeD2Mm;
    const s1Edge = meta.isPvcFoilFinishedOnly
      ? 0
      : meta.isNaturalVeneer && part.category === 'FRONT' && part.edgeS1Mm === 0
        ? (1 as EdgeThicknessMm)
        : part.edgeS1Mm;
    const s2Edge = meta.isPvcFoilFinishedOnly
      ? 0
      : meta.isNaturalVeneer && part.category === 'FRONT' && part.edgeS2Mm === 0
        ? (1 as EdgeThicknessMm)
        : part.edgeS2Mm;

    const topBandId = ensureBandMaterial(d1Edge, part, meta);
    const bottomBandId = ensureBandMaterial(d2Edge, part, meta);
    const leftBandId = ensureBandMaterial(s1Edge, part, meta);
    const rightBandId = ensureBandMaterial(s2Edge, part, meta);

    return {
      part,
      meta,
      sheetId,
      topBandId,
      bottomBandId,
      leftBandId,
      rightBandId,
    };
  });

  const userName = effective.clientName ?? (project.clientName || project.name || 'StolarzCAD');

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<project>',
    '  <viyar version="26">',
    `    <user name="${escapeXmlAttr(userName)}" />`,
    `    <order delivery="c" project="${escapeXmlAttr(project.name)}" dimensionMode="${effective.dimensionMode}" />`,
    '    <constructor id="board" site="viyar.pl" />',
    '    <materials>',
  ];

  for (const sheet of sheetMap.values()) {
    lines.push(
      `      <material id="${sheet.id}" type="sheet" article="${escapeXmlAttr(sheet.article)}" name="${escapeXmlAttr(sheet.name)}" width="${roundMm(sheet.width)}" height="${roundMm(sheet.height)}" thickness="${roundMm(sheet.thickness)}" />`
    );
  }

  for (const band of bandMap.values()) {
    lines.push(
      `      <material id="${band.id}" type="band" article="${escapeXmlAttr(band.article)}" name="${escapeXmlAttr(band.name)}" thickness="${roundMm(band.thickness)}" width="${roundMm(band.width)}" />`
    );
  }

  lines.push('    </materials>');
  lines.push('    <details>');

  resolvedPerPart.forEach((item, idx) => {
    const { part, meta, sheetId, topBandId, bottomBandId, leftBandId, rightBandId } = item;
    const detailId = idx + 1;

    // Dla BelViso PVC Folia (recommendedEdgeMm === 0) zawsze wymiar gotowy bez odejmowania obrzeży
    const useFinished = meta.isPvcFoilFinishedOnly || effective.dimensionMode === 'FINISHED';
    const detailLength = useFinished
      ? roundMm(part.lengthFinishedMm)
      : roundMm(part.lengthCutMm);
    const detailWidth = useFinished
      ? roundMm(part.widthFinishedMm)
      : roundMm(part.widthCutMm);

    // Dla forniru naturalnego BelViso zawsze wymuszamy ciągłość usłojenia grain="1"
    const grainFlag = meta.isNaturalVeneer || part.grainMode !== 'NONE' ? '1' : '0';

    const labelExtras: string[] = [];
    if (meta.isPvcFoilFinishedOnly) {
      labelExtras.push('BelViso PVC Folia (na gotowo)');
    }
    const millingNote = formatFrontMillingPl(meta.millingProfile);
    if (millingNote) {
      labelExtras.push(millingNote);
    }
    if (meta.millingProfile && meta.millingProfile !== 'FLAT' && !millingNote.includes(meta.millingProfile)) {
      labelExtras.push(meta.millingProfile);
    }

    const detailLabel =
      labelExtras.length > 0
        ? `${part.symbol} - ${part.partName} [${labelExtras.join(' | ')}]`
        : `${part.symbol} - ${part.partName}`;

    lines.push(
      `      <detail id="${detailId}" material="${sheetId}" barcode="${escapeXmlAttr(part.symbol)}" amount="${part.quantity}" width="${detailLength}" height="${detailWidth}" multiplicity="1" grain="${grainFlag}" name="${escapeXmlAttr(detailLabel)}">`
    );
    lines.push(
      `        <edges left="${leftBandId}" top="${topBandId}" right="${rightBandId}" bottom="${bottomBandId}" />`
    );

    const opLines = buildViyarDetailOperationXmlLines(
      part,
      detailLength,
      detailWidth,
      effective
    );
    if (opLines.length > 0) {
      lines.push('        <operations>');
      lines.push(...opLines);
      lines.push('        </operations>');
    } else {
      lines.push('        <operations />');
    }

    lines.push('      </detail>');
  });

  lines.push('    </details>');
  lines.push('  </viyar>');
  lines.push('</project>');

  return lines.join('\n') + '\n';
}

function buildViyarDetailOperationXmlLines(
  part: CutlistPart,
  detailLength: number,
  detailWidth: number,
  options: ViyarExportOptions
): string[] {
  const ops: string[] = [];
  let opId = 1;

  // 1. Wiercenia pod puszki zawiasów Ø35 x 13 mm (strona wewnętrzna side="6")
  if (options.includeDrilling35 && part.hingeDrilling && part.hingeDrilling.cupCount > 0) {
    const edgeOffset = roundMm(part.hingeDrilling.edgeOffsetMm || 22.5);
    const side = part.hingeDrilling.mountingSide;

    for (const rawOffset of part.hingeDrilling.cupOffsetsFromBottomMm) {
      let x = roundMm(rawOffset);
      let y = edgeOffset;

      if (side === 'RIGHT') {
        x = roundMm(rawOffset);
        y = roundMm(Math.max(edgeOffset, detailWidth - edgeOffset));
      } else if (side === 'TOP') {
        x = roundMm(Math.max(edgeOffset, detailLength - edgeOffset));
        y = roundMm(Math.min(Math.max(edgeOffset, rawOffset), detailWidth - edgeOffset));
      }

      ops.push(
        `          <operation id="${opId++}" type="drilling" side="6" x="${x}" y="${y}" xo="0" yo="0" xl="${x}" yl="${y}" d="35" depth="13" />`
      );
    }
  }

  // 2. Nut pod plecy HDF (type="groove")
  if (options.includeGrooves && part.groove) {
    const gSide = part.groove.face === 'FRONT' ? '1' : '6';
    const offset = roundMm(part.groove.offsetFromEdgeMm);
    const gWidth = roundMm(part.groove.widthMm);
    const gDepth = roundMm(part.groove.depthMm);

    if (part.groove.axis === 'LENGTH') {
      ops.push(
        `          <operation id="${opId++}" type="groove" side="${gSide}" axis="X" x="0" y="${offset}" length="${detailLength}" width="${gWidth}" depth="${gDepth}" />`
      );
    } else {
      ops.push(
        `          <operation id="${opId++}" type="groove" side="${gSide}" axis="Y" x="${offset}" y="0" length="${detailWidth}" width="${gWidth}" depth="${gDepth}" />`
      );
    }
  }

  // 3. Ścięcie skośne naroża poddasza lub ukosu 45° blatu (type="cornerOperation" subtype="cut")
  if (options.includeBevels && part.bevel) {
    const bevel = part.bevel;
    let corner = 1;
    let cutX = 0;
    let cutY = 0;

    if (bevel.shape === 'BACK_SLOPE_TRAPEZOID') {
      const dBot = bevel.depthBottomMm ?? detailWidth;
      const dTop = bevel.depthTopMm ?? detailWidth;
      const rearKneeRaw = Math.min(bevel.heightLeftMm, bevel.heightRightMm);
      corner = 2;
      cutX = roundMm(Math.max(1, detailLength - rearKneeRaw));
      cutY = roundMm(Math.max(1, dBot - dTop));
    } else {
      const rise = Math.abs(bevel.heightRightMm - bevel.heightLeftMm);
      const inferredRun =
        bevel.slopedEdgeLengthMm > rise
          ? Math.sqrt(Math.max(0, bevel.slopedEdgeLengthMm ** 2 - rise ** 2))
          : detailWidth;
      corner = bevel.heightLeftMm <= bevel.heightRightMm ? 1 : 2;
      cutX = roundMm(Math.max(1, rise || detailLength));
      cutY = roundMm(Math.min(detailWidth, Math.max(1, inferredRun || detailWidth)));
    }

    ops.push(
      `          <operation id="${opId++}" type="cornerOperation" subtype="cut" corner="${corner}" x="${cutX}" y="${cutY}" angle="${roundMm(bevel.bevelAngleDeg)}" />`
    );
  }

  // 4. Obróbki CNC blatów HPL i Kompakt HPL (wycięcia pod indukcję/zlew oraz zamki Eurojoint / Miter 45°)
  if (part.countertopCutouts && part.countertopCutouts.length > 0) {
    for (const cutout of part.countertopCutouts) {
      if (cutout.kind === 'EUROJOINT') {
        const role = cutout.jointRole ?? 'FEMALE_POCKET';
        const boltDepth = roundMm(
          cutout.connectorBoltDepthMm ?? (part.thicknessMm <= 14 ? 8 : 22)
        );
        const connectorKind =
          boltDepth <= 10 ? 'ITALIANA_FERRAMENTA_K_TOP_12MM' : 'EURO_BOLT_L150_22MM';

        ops.push(
          `          <operation id="${opId++}" type="eurojoint" subtype="${escapeXmlAttr(role.toLowerCase())}" role="${escapeXmlAttr(role)}" x="${roundMm(cutout.centerXMm)}" y="${roundMm(cutout.centerZMm)}" width="${roundMm(cutout.cutoutWidthMm)}" height="${roundMm(cutout.cutoutDepthMm)}" boltDepth="${boltDepth}" connector="${connectorKind}" label="${escapeXmlAttr(cutout.label)}" />`
        );

        // Jeśli złącze narożne to ukos 45° CNC ( a part.bevel nie dodał już cornerOperation), emitujemy również cornerOperation 45°
        if (
          !part.bevel &&
          (role === 'MITER_45_LEFT' || role === 'MITER_45_RIGHT')
        ) {
          const miterCorner = role === 'MITER_45_LEFT' ? 1 : 2;
          ops.push(
            `          <operation id="${opId++}" type="cornerOperation" subtype="cut" corner="${miterCorner}" x="${detailWidth}" y="${detailWidth}" angle="45" />`
          );
        }
      } else {
        ops.push(
          `          <operation id="${opId++}" type="cutout" subtype="${escapeXmlAttr(cutout.kind.toLowerCase())}" x="${roundMm(cutout.centerXMm)}" y="${roundMm(cutout.centerZMm)}" width="${roundMm(cutout.cutoutWidthMm)}" height="${roundMm(cutout.cutoutDepthMm)}" flushStep="${roundMm(cutout.flushStepMm ?? 0)}" module="${escapeXmlAttr(cutout.moduleCode)}" label="${escapeXmlAttr(cutout.label)}" />`
        );
      }
    }
  }

  return ops;
}

/* ==========================================================================
   2. ViyarPro Per-Material Semicolon CSV Generator
   ========================================================================== */

export interface ViyarMaterialCsvEntry {
  fileName: string;
  materialName: string;
  viyarCode: string;
  csvContent: string;
  partCount: number;
}

export interface ViyarMaterialReadinessRow extends ViyarMaterialCsvEntry {
  thicknessMm: number;
  sheetSizeLabel: string;
  edgeArticleCode: string;
  rowCount: number;
}

export function buildViyarMaterialReadinessRows(
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options?: Partial<ViyarExportOptions>
): ViyarMaterialReadinessRow[] {
  const effective = normalizeViyarExportOptions(options);
  const projectSlug = sanitizeFileNameSlug(project.name || 'Projekt');

  interface Bucket {
    materialName: string;
    viyarCode: string;
    edgeArticleCode: string;
    thicknessMm: number;
    sheetSizeLabel: string;
    parts: { part: CutlistPart; meta: ResolvedPartViyarMeta }[];
  }

  const buckets = new Map<string, Bucket>();

  for (const part of calculation.parts) {
    const meta = resolvePartViyarMeta(part, project, calculation);
    const key = `${meta.articleCode}__${part.materialName}__${part.thicknessMm}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        materialName: part.materialName,
        viyarCode: meta.articleCode,
        edgeArticleCode: meta.edgeArticleCode,
        thicknessMm: part.thicknessMm,
        sheetSizeLabel: meta.sheetSizeLabel,
        parts: [],
      };
      buckets.set(key, bucket);
    }
    bucket.parts.push({ part, meta });
  }

  const results: ViyarMaterialReadinessRow[] = [];

  for (const bucket of buckets.values()) {
    const csvLines: string[] = [VIYAR_CSV_HEADERS.join(';')];
    let totalPieces = 0;

    for (const { part, meta } of bucket.parts) {
      totalPieces += part.quantity;
      const useFinished = meta.isPvcFoilFinishedOnly || effective.dimensionMode === 'FINISHED';
      const lenMm = useFinished
        ? roundMm(part.lengthFinishedMm)
        : roundMm(part.lengthCutMm);
      const widMm = useFinished
        ? roundMm(part.widthFinishedMm)
        : roundMm(part.widthCutMm);

      const grainLabel =
        meta.isNaturalVeneer || part.grainMode === 'LENGTH'
          ? 'TAK'
          : part.grainMode === 'WIDTH'
            ? 'POPRZECZNIE'
            : 'NIE';

      const notesSegments: string[] = [];
      if (meta.isPvcFoilFinishedOnly) {
        notesSegments.push('BelViso PVC Folia (na gotowo)');
      } else if (meta.isNaturalVeneer) {
        notesSegments.push(`Fornir naturalny (obrzeże ${meta.edgeArticleCode})`);
      }

      const millingPl = formatFrontMillingPl(meta.millingProfile);
      if (millingPl) notesSegments.push(millingPl);
      if (part.bevel && effective.includeBevels) {
        notesSegments.push(formatBevelSummaryPl(part.bevel));
      }
      if (part.groove && effective.includeGrooves) {
        notesSegments.push(
          `Nut HDF ${part.groove.widthMm}×${part.groove.depthMm} mm (ods. ${part.groove.offsetFromEdgeMm} mm)`
        );
      }
      if (part.hingeDrilling && part.hingeDrilling.cupCount > 0 && effective.includeDrilling35) {
        notesSegments.push(
          `${part.hingeDrilling.cupCount}× Ø35×13 (${part.hingeDrilling.cupOffsetsFromBottomMm.map(roundMm).join(', ')} mm)`
        );
      }
      if (part.countertopCutouts && part.countertopCutouts.length > 0) {
        for (const c of part.countertopCutouts) {
          notesSegments.push(formatCountertopCutoutSummaryPl(c));
        }
      }
      if (part.notes?.trim()) notesSegments.push(part.notes.trim());

      const eD1 = meta.isPvcFoilFinishedOnly ? 0 : part.edgeD1Mm > 0 ? part.edgeD1Mm : 0;
      const eD2 = meta.isPvcFoilFinishedOnly ? 0 : part.edgeD2Mm > 0 ? part.edgeD2Mm : 0;
      const eS1 = meta.isPvcFoilFinishedOnly ? 0 : part.edgeS1Mm > 0 ? part.edgeS1Mm : 0;
      const eS2 = meta.isPvcFoilFinishedOnly ? 0 : part.edgeS2Mm > 0 ? part.edgeS2Mm : 0;

      const rowCells: (string | number)[] = [
        lenMm,
        widMm,
        part.quantity,
        eD1,
        eD2,
        eS1,
        eS2,
        grainLabel,
        `${part.symbol} (${part.partName})`,
        meta.articleCode,
        notesSegments.join(' | '),
      ];

      csvLines.push(rowCells.map(escapeViyarCsvField).join(';'));
    }

    const matSlug = sanitizeFileNameSlug(
      `${bucket.viyarCode}_${bucket.materialName}_${bucket.thicknessMm}mm`
    );
    const dimTag = effective.dimensionMode === 'FINISHED' ? 'gotowy' : 'pilowy';

    results.push({
      fileName: `${projectSlug}_ViyarPro_${matSlug}_${dimTag}.csv`,
      materialName: `${bucket.materialName} (${bucket.thicknessMm} mm)`,
      viyarCode: bucket.viyarCode,
      edgeArticleCode: bucket.edgeArticleCode,
      thicknessMm: bucket.thicknessMm,
      sheetSizeLabel: bucket.sheetSizeLabel,
      csvContent: UTF8_BOM + csvLines.join('\r\n') + '\r\n',
      partCount: totalPieces,
      rowCount: bucket.parts.length,
    });
  }

  return results;
}

export function generateViyarMaterialCsvFiles(
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  options?: Partial<ViyarExportOptions>
): ViyarMaterialCsvEntry[] {
  return buildViyarMaterialReadinessRows(project, calculation, options).map(
    ({ fileName, materialName, viyarCode, csvContent, partCount }) => ({
      fileName,
      materialName,
      viyarCode,
      csvContent,
      partCount,
    })
  );
}

function escapeViyarCsvField(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(roundMm(value)) : '0';
  }
  const clean = String(value).replace(/\r?\n+/g, ' ').trim();
  if (clean.includes(';') || clean.includes('"')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

/* ==========================================================================
   3. Zero-Dependency AutoCAD R12 (AC1009) 2D CNC .dxf Generator & Blueprint
   ========================================================================== */

export interface Point2DMm {
  x: number;
  y: number;
}

export interface LineSegment2DMm {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DrillCircle2DMm {
  cx: number;
  cy: number;
  radiusMm: number;
  depthMm: number;
}

export interface AgdCutoutLoop2DMm {
  id: string;
  kind: 'COOKTOP' | 'SINK';
  label: string;
  centerXMm: number;
  centerYMm: number;
  cutoutWidthMm: number;
  cutoutDepthMm: number;
  vertices: Point2DMm[];          // Zamknięty wielokąt z zaokrąglonymi narożami CNC
  flushStepVertices?: Point2DMm[]; // Zewnętrzna półka podfrezowania dla płyt zlicowanych w kompakcie 12 mm
  flushStepMm?: number;
}

export interface EurojointFeature2DMm {
  id: string;
  label: string;
  jointRole: NonNullable<CountertopCncCutout['jointRole']> | 'EUROJOINT_POCKET';
  connectorBoltDepthMm: number;
  pocketLines: LineSegment2DMm[]; // Krawędzie zamka J / linii styku i kieszeni ściągaczy
  boltCircles: DrillCircle2DMm[]; // Gniazda łbów/nakrętek ściągaczy (Ø35 / K-TOP)
}

export interface Part2DCncBlueprint {
  isHorizontalSlab: boolean;
  widthMm: number;   // Oś pozioma X [mm]
  heightMm: number;  // Oś pionowa Y [mm]
  contourVertices: Point2DMm[];
  drillings35: DrillCircle2DMm[];
  grooveLines: LineSegment2DMm[];
  millingLines: LineSegment2DMm[];
  agdCutouts: AgdCutoutLoop2DMm[];
  eurojointFeatures: EurojointFeature2DMm[];
}

export function isPartCncContourCandidate(part: CutlistPart): boolean {
  if (part.category === 'COUNTERTOP') {
    return Boolean(
      (part.countertopCutouts && part.countertopCutouts.length > 0) || part.bevel
    );
  }
  return (
    Boolean(part.bevel) ||
    (Boolean(part.frontMillingProfile) && part.frontMillingProfile !== 'FLAT')
  );
}

export function computePart2DCncBlueprint(
  part: CutlistPart,
  dimensionMode: 'CUT' | 'FINISHED' = 'CUT'
): Part2DCncBlueprint {
  if (part.category === 'COUNTERTOP') {
    return computeCountertop2DBlueprint(part, dimensionMode);
  }

  const heightMm = Math.max(
    10,
    roundMm(dimensionMode === 'FINISHED' ? part.lengthFinishedMm : part.lengthCutMm)
  );
  const widthMm = Math.max(
    10,
    roundMm(dimensionMode === 'FINISHED' ? part.widthFinishedMm : part.widthCutMm)
  );

  // Wyznaczenie wierzchołków konturu zewnętrznego w układzie CAD (0,0 = lewy dolny róg)
  let contourVertices: Point2DMm[] = [
    { x: 0, y: 0 },
    { x: widthMm, y: 0 },
    { x: widthMm, y: heightMm },
    { x: 0, y: heightMm },
  ];

  if (part.bevel) {
    const bevel = part.bevel;
    const finishH = Math.max(1, part.lengthFinishedMm);
    const finishW = Math.max(1, part.widthFinishedMm);
    const scaleY = heightMm / finishH;
    const scaleX = widthMm / finishW;

    if (bevel.shape === 'BACK_SLOPE_TRAPEZOID') {
      const rearKneeRaw = Math.min(bevel.heightLeftMm, bevel.heightRightMm);
      const hKnee = clampMm(roundMm(rearKneeRaw * scaleY), 0, heightMm);
      const dTopRaw = bevel.depthTopMm ?? widthMm * 0.5;
      const dTop = clampMm(roundMm(dTopRaw * scaleX), 1, widthMm);

      contourVertices = dedupeConsecutivePoints([
        { x: 0, y: 0 },
        { x: widthMm, y: 0 },
        ...(hKnee > 0.5 ? [{ x: widthMm, y: hKnee }] : []),
        { x: dTop, y: heightMm },
        ...(dTop > 0.5 ? [{ x: 0, y: heightMm }] : []),
      ]);
    } else {
      const hLeft = clampMm(roundMm(bevel.heightLeftMm * scaleY), 0, heightMm);
      const hRight = clampMm(roundMm(bevel.heightRightMm * scaleY), 0, heightMm);
      const riseRaw = Math.abs(bevel.heightRightMm - bevel.heightLeftMm);
      const runRaw =
        bevel.slopedEdgeLengthMm > riseRaw
          ? Math.sqrt(Math.max(0, bevel.slopedEdgeLengthMm ** 2 - riseRaw ** 2))
          : finishW;
      const slopeRunX = clampMm(roundMm(runRaw * scaleX), 1, widthMm);

      if (hLeft <= hRight) {
        const hasFlatRightTop = slopeRunX < widthMm - 1;
        const pts: Point2DMm[] = [
          { x: 0, y: 0 },
          { x: widthMm, y: 0 },
          { x: widthMm, y: hRight },
        ];
        if (hasFlatRightTop) {
          pts.push({ x: slopeRunX, y: hRight });
        }
        if (hLeft > 0.5) {
          pts.push({ x: 0, y: hLeft });
        }
        contourVertices = dedupeConsecutivePoints(pts);
      } else {
        const hasFlatLeftTop = slopeRunX < widthMm - 1;
        const pts: Point2DMm[] = [
          { x: 0, y: 0 },
          { x: widthMm, y: 0 },
        ];
        if (hRight > 0.5) {
          pts.push({ x: widthMm, y: hRight });
        }
        if (hasFlatLeftTop) {
          pts.push({ x: roundMm(widthMm - slopeRunX), y: hLeft });
        }
        pts.push({ x: 0, y: hLeft });
        contourVertices = dedupeConsecutivePoints(pts);
      }
    }
  }

  // Otwory pod puszki zawiasów Ø35 x 13 mm (promień 17.5 mm)
  const drillings35: DrillCircle2DMm[] = [];
  if (part.hingeDrilling && part.hingeDrilling.cupCount > 0) {
    const edgeOff = roundMm(part.hingeDrilling.edgeOffsetMm || 22.5);
    const side = part.hingeDrilling.mountingSide;

    for (const offset of part.hingeDrilling.cupOffsetsFromBottomMm) {
      let cx = edgeOff;
      let cy = clampMm(roundMm(offset), 18, heightMm - 18);

      if (side === 'RIGHT') {
        cx = roundMm(Math.max(18, widthMm - edgeOff));
      } else if (side === 'TOP') {
        cx = clampMm(roundMm(offset), 18, widthMm - 18);
        cy = roundMm(Math.max(18, heightMm - edgeOff));
      }

      drillings35.push({
        cx,
        cy,
        radiusMm: 17.5,
        depthMm: 13,
      });
    }
  }

  // Nut pod plecy HDF
  const grooveLines: LineSegment2DMm[] = [];
  if (part.groove) {
    const off = roundMm(part.groove.offsetFromEdgeMm);
    if (part.groove.axis === 'LENGTH') {
      const gx = clampMm(roundMm(widthMm - off), 2, widthMm - 2);
      grooveLines.push({ x1: gx, y1: 0, x2: gx, y2: heightMm });
    } else {
      const gy = clampMm(off, 2, heightMm - 2);
      grooveLines.push({ x1: 0, y1: gy, x2: widthMm, y2: gy });
    }
  }

  // Wewnętrzne frezowania frontów BelViso (J-Pull, Shaker, Mikro-ramka, Ryflowane lamelowe, Ramka Alu Glass)
  const millingLines: LineSegment2DMm[] = [];
  if (part.frontMillingProfile === 'BELVISO_JPULL' && heightMm > 60) {
    const yLower = roundMm(heightMm - 38);
    const yLip = roundMm(heightMm - 14);
    millingLines.push(
      { x1: 0, y1: yLower, x2: widthMm, y2: yLower },
      { x1: 0, y1: yLip, x2: widthMm, y2: yLip }
    );
  } else if (
    (part.frontMillingProfile === 'BELVISO_SHAKER_FRAME' ||
      part.frontMillingProfile === 'BELVISO_MICRO_FRAME' ||
      part.frontMillingProfile === 'BELVISO_ALU_GLASS_FRAME') &&
    widthMm > 120 &&
    heightMm > 120
  ) {
    const frameInset =
      part.frontMillingProfile === 'BELVISO_SHAKER_FRAME'
        ? 65
        : part.frontMillingProfile === 'BELVISO_ALU_GLASS_FRAME'
          ? 45
          : 18;
    if (widthMm > frameInset * 2 + 20 && heightMm > frameInset * 2 + 20) {
      const xMin = frameInset;
      const xMax = roundMm(widthMm - frameInset);
      const yMin = frameInset;
      const yMaxLeft = clampMm(
        roundMm((part.bevel ? part.bevel.heightLeftMm : heightMm) - frameInset),
        yMin + 15,
        heightMm - frameInset
      );
      const yMaxRight = clampMm(
        roundMm((part.bevel ? part.bevel.heightRightMm : heightMm) - frameInset),
        yMin + 15,
        heightMm - frameInset
      );

      millingLines.push(
        { x1: xMin, y1: yMin, x2: xMax, y2: yMin },
        { x1: xMax, y1: yMin, x2: xMax, y2: yMaxRight },
        { x1: xMax, y1: yMaxRight, x2: xMin, y2: yMaxLeft },
        { x1: xMin, y1: yMaxLeft, x2: xMin, y2: yMin }
      );
    }
  } else if (part.frontMillingProfile === 'BELVISO_FLUTED_LAMELLA' && widthMm > 60) {
    // Pionowe ryflowanie lamelowe co 28 mm
    const pitch = 28;
    for (let fx = pitch; fx < widthMm - 10; fx += pitch) {
      millingLines.push({ x1: roundMm(fx), y1: 6, x2: roundMm(fx), y2: roundMm(heightMm - 6) });
    }
  }

  return {
    isHorizontalSlab: false,
    widthMm,
    heightMm,
    contourVertices,
    drillings35,
    grooveLines,
    millingLines,
    agdCutouts: [],
    eurojointFeatures: [],
  };
}

function computeCountertop2DBlueprint(
  part: CutlistPart,
  dimensionMode: 'CUT' | 'FINISHED'
): Part2DCncBlueprint {
  // W rzucie górnym blatu: X = długość blatu (0..slabLen), Y = głębokość blatu (0 = krawędź przednia postforming, slabDepth = ściana tylna)
  const slabLen = Math.max(
    100,
    roundMm(dimensionMode === 'FINISHED' ? part.lengthFinishedMm : part.lengthCutMm)
  );
  const slabDepth = Math.max(
    100,
    roundMm(dimensionMode === 'FINISHED' ? part.widthFinishedMm : part.widthCutMm)
  );

  const cutouts = part.countertopCutouts ?? [];
  const defaultBoltDepth = part.thicknessMm <= 14 ? 8 : 22;

  // Sprawdzamy modyfikatory obrysu zewnętrznego blatu: ukosy narożne 45° oraz gniazda żeńskie J-notch Eurozłącza
  const hasMiterLeft = cutouts.some(
    (c) => c.kind === 'EUROJOINT' && c.jointRole === 'MITER_45_LEFT'
  );
  const hasMiterRight = cutouts.some(
    (c) => c.kind === 'EUROJOINT' && c.jointRole === 'MITER_45_RIGHT'
  );
  const femaleNotches = cutouts
    .filter((c) => c.kind === 'EUROJOINT' && c.jointRole === 'FEMALE_POCKET')
    .sort((a, b) => a.centerXMm - b.centerXMm);

  const frontEdgePts: Point2DMm[] = [];
  const startXFront = hasMiterLeft ? Math.min(slabLen - 20, slabDepth) : 0;
  const endXFront = hasMiterRight ? Math.max(startXFront + 20, slabLen - slabDepth) : slabLen;

  frontEdgePts.push({ x: roundMm(startXFront), y: 0 });

  for (const notch of femaleNotches) {
    const notchInset = clampMm(roundMm(notch.cutoutDepthMm || 10), 4, 45);
    const halfW = Math.max(20, (notch.cutoutWidthMm || slabDepth) / 2);
    const nx0 = clampMm(roundMm(notch.centerXMm - halfW), startXFront, endXFront);
    const nx1 = clampMm(roundMm(notch.centerXMm + halfW), startXFront, endXFront);
    if (nx1 - nx0 >= 10) {
      frontEdgePts.push(
        { x: nx0, y: 0 },
        { x: nx0, y: notchInset },
        { x: nx1, y: notchInset },
        { x: nx1, y: 0 }
      );
    }
  }

  frontEdgePts.push({ x: roundMm(endXFront), y: 0 });

  const contourVertices = dedupeConsecutivePoints([
    ...frontEdgePts,
    { x: slabLen, y: slabDepth },
    { x: 0, y: slabDepth },
  ]);

  const agdCutouts: AgdCutoutLoop2DMm[] = [];
  const eurojointFeatures: EurojointFeature2DMm[] = [];

  for (const c of cutouts) {
    if (c.kind === 'COOKTOP' || c.kind === 'SINK') {
      const cx = clampMm(roundMm(c.centerXMm), 30, slabLen - 30);
      // centerZMm od ściany tylnej (0) do przodu (slabDepth) -> cadY = slabDepth - centerZMm
      const cy = clampMm(roundMm(slabDepth - c.centerZMm), 30, slabDepth - 30);
      const w = Math.max(40, roundMm(c.cutoutWidthMm));
      const d = Math.max(40, roundMm(c.cutoutDepthMm));
      const cornerR = Math.min(10, Math.round(Math.min(w, d) * 0.04));

      const vertices = buildRoundedRectPolygon(cx, cy, w, d, cornerR);
      let flushStepVertices: Point2DMm[] | undefined;
      if (c.flushStepMm && c.flushStepMm > 0) {
        const step = roundMm(c.flushStepMm);
        flushStepVertices = buildRoundedRectPolygon(
          cx,
          cy,
          roundMm(w + step * 2),
          roundMm(d + step * 2),
          roundMm(cornerR + 2)
        );
      }

      agdCutouts.push({
        id: c.id,
        kind: c.kind,
        label: c.label,
        centerXMm: cx,
        centerYMm: cy,
        cutoutWidthMm: w,
        cutoutDepthMm: d,
        vertices,
        flushStepVertices,
        flushStepMm: c.flushStepMm,
      });
    } else if (c.kind === 'EUROJOINT') {
      const role = c.jointRole ?? 'FEMALE_POCKET';
      const boltDepth = roundMm(c.connectorBoltDepthMm ?? defaultBoltDepth);
      const pocketLines: LineSegment2DMm[] = [];
      const boltCircles: DrillCircle2DMm[] = [];
      const boltR = boltDepth <= 10 ? 12.5 : 17.5; // K-TOP Ø25 vs Quick/Euro Ø35

      if (role === 'MITER_45_LEFT') {
        // 3 kieszenie ściągaczy prostopadłe do przekątnej 45° (od (slabDepth,0) do (0,slabDepth))
        for (const t of [0.24, 0.52, 0.8]) {
          const mx = slabDepth * (1 - t);
          const my = slabDepth * t;
          const dx = 34;
          const dy = 34;
          pocketLines.push({
            x1: roundMm(mx),
            y1: roundMm(my),
            x2: roundMm(mx + dx),
            y2: roundMm(my + dy),
          });
          boltCircles.push({
            cx: roundMm(mx + dx),
            cy: roundMm(my + dy),
            radiusMm: boltR,
            depthMm: boltDepth,
          });
        }
      } else if (role === 'MITER_45_RIGHT') {
        for (const t of [0.24, 0.52, 0.8]) {
          const mx = slabLen - slabDepth * (1 - t);
          const my = slabDepth * t;
          const dx = -34;
          const dy = 34;
          pocketLines.push({
            x1: roundMm(mx),
            y1: roundMm(my),
            x2: roundMm(mx + dx),
            y2: roundMm(my + dy),
          });
          boltCircles.push({
            cx: roundMm(mx + dx),
            cy: roundMm(my + dy),
            radiusMm: boltR,
            depthMm: boltDepth,
          });
        }
      } else if (role === 'FEMALE_POCKET') {
        // Zamek żeński J-gniazdo na krawędzi przedniej + 3 pionowe kieszenie śrub od gniazda w głąb blatu
        const inset = clampMm(roundMm(c.cutoutDepthMm || 10), 4, 45);
        const halfW = Math.max(30, (c.cutoutWidthMm || slabDepth) / 2);
        const nx0 = clampMm(roundMm(c.centerXMm - halfW), 0, slabLen);
        const nx1 = clampMm(roundMm(c.centerXMm + halfW), 0, slabLen);
        pocketLines.push(
          { x1: nx0, y1: 0, x2: nx0, y2: inset },
          { x1: nx0, y1: inset, x2: nx1, y2: inset },
          { x1: nx1, y1: inset, x2: nx1, y2: 0 }
        );
        for (const frac of [0.22, 0.5, 0.78]) {
          const bx = roundMm(nx0 + (nx1 - nx0) * frac);
          const byEnd = clampMm(roundMm(inset + 68), 25, slabDepth - 25);
          pocketLines.push({ x1: bx, y1: inset, x2: bx, y2: byEnd });
          boltCircles.push({
            cx: bx,
            cy: byEnd,
            radiusMm: boltR,
            depthMm: boltDepth,
          });
        }
      } else {
        // MALE_TONGUE lub INLINE_SPLICE — czoło styku (lewe lub prawe / środek) + 3 poziome kieszenie śrub ściągających
        const isLeftEnd = c.centerXMm <= slabLen * 0.5;
        const seamX =
          role === 'INLINE_SPLICE'
            ? clampMm(roundMm(c.centerXMm), 10, slabLen - 10)
            : isLeftEnd
              ? 0
              : slabLen;
        const dir = seamX <= slabLen * 0.5 ? 1 : -1;
        const tongueStep = clampMm(roundMm(c.cutoutWidthMm || 10), 4, 30);

        if (role === 'MALE_TONGUE') {
          // Podcięcie kontrbiegu J pod promień postformingu (na przednich 25 mm głębokości)
          pocketLines.push(
            { x1: seamX, y1: 24, x2: roundMm(seamX + dir * tongueStep), y2: 24 },
            { x1: roundMm(seamX + dir * tongueStep), y1: 0, x2: roundMm(seamX + dir * tongueStep), y2: 24 }
          );
        } else {
          pocketLines.push({ x1: seamX, y1: 0, x2: seamX, y2: slabDepth });
        }

        for (const yFrac of [0.2, 0.5, 0.8]) {
          const by = roundMm(slabDepth * yFrac);
          const bxEnd = clampMm(roundMm(seamX + dir * 72), 20, slabLen - 20);
          pocketLines.push({ x1: seamX, y1: by, x2: bxEnd, y2: by });
          boltCircles.push({
            cx: bxEnd,
            cy: by,
            radiusMm: boltR,
            depthMm: boltDepth,
          });
        }
      }

      eurojointFeatures.push({
        id: c.id,
        label: c.label,
        jointRole: role,
        connectorBoltDepthMm: boltDepth,
        pocketLines,
        boltCircles,
      });
    }
  }

  return {
    isHorizontalSlab: true,
    widthMm: slabLen,
    heightMm: slabDepth,
    contourVertices,
    drillings35: [],
    grooveLines: [],
    millingLines: [],
    agdCutouts,
    eurojointFeatures,
  };
}

function buildRoundedRectPolygon(
  cx: number,
  cy: number,
  widthMm: number,
  depthMm: number,
  radiusMm: number
): Point2DMm[] {
  const hw = widthMm / 2;
  const hd = depthMm / 2;
  const r = Math.max(0, Math.min(radiusMm, hw * 0.4, hd * 0.4));
  const x0 = cx - hw;
  const x1 = cx + hw;
  const y0 = cy - hd;
  const y1 = cy + hd;

  if (r < 1) {
    return [
      { x: roundMm(x0), y: roundMm(y0) },
      { x: roundMm(x1), y: roundMm(y0) },
      { x: roundMm(x1), y: roundMm(y1) },
      { x: roundMm(x0), y: roundMm(y1) },
    ];
  }

  // 8-wierzchołkowy zamknięty wielokąt CNC z fazowanymi/zaokrąglonymi narożami freza
  return [
    { x: roundMm(x0 + r), y: roundMm(y0) },
    { x: roundMm(x1 - r), y: roundMm(y0) },
    { x: roundMm(x1), y: roundMm(y0 + r) },
    { x: roundMm(x1), y: roundMm(y1 - r) },
    { x: roundMm(x1 - r), y: roundMm(y1) },
    { x: roundMm(x0 + r), y: roundMm(y1) },
    { x: roundMm(x0), y: roundMm(y1 - r) },
    { x: roundMm(x0), y: roundMm(y0 + r) },
  ];
}

export function generatePartDxfR12(part: CutlistPart): string {
  const bp = computePart2DCncBlueprint(part, 'CUT');
  const out: string[] = [];

  const pushPair = (code: number, value: string | number) => {
    out.push(String(code), String(value));
  };

  // HEADER (AutoCAD R12 AC1009, jednostki mm = 4)
  pushPair(0, 'SECTION');
  pushPair(2, 'HEADER');
  pushPair(9, '$ACADVER');
  pushPair(1, 'AC1009');
  pushPair(9, '$INSUNITS');
  pushPair(70, 4);
  pushPair(9, '$EXTMIN');
  pushPair(10, fmtDxfCoord(0));
  pushPair(20, fmtDxfCoord(0));
  pushPair(30, fmtDxfCoord(0));
  pushPair(9, '$EXTMAX');
  pushPair(10, fmtDxfCoord(bp.widthMm));
  pushPair(20, fmtDxfCoord(bp.heightMm));
  pushPair(30, fmtDxfCoord(0));
  pushPair(0, 'ENDSEC');

  // TABLES -> LAYER
  const layers: { name: string; color: number }[] = [
    { name: '0', color: 7 },
    { name: 'CONTOUR', color: 7 },
    { name: 'DRILL_D35_H13', color: 1 },
    { name: 'GROOVE_HDF', color: 3 },
    { name: 'MILLING_FRONT', color: 5 },
    { name: 'CUTOUT_AGD', color: 6 },
    { name: 'EUROJOINT_CNC', color: 4 },
    { name: 'ANNOTATIONS', color: 2 },
  ];

  pushPair(0, 'SECTION');
  pushPair(2, 'TABLES');
  pushPair(0, 'TABLE');
  pushPair(2, 'LAYER');
  pushPair(70, layers.length);

  for (const layer of layers) {
    pushPair(0, 'LAYER');
    pushPair(2, layer.name);
    pushPair(70, 0);
    pushPair(62, layer.color);
    pushPair(6, 'CONTINUOUS');
  }

  pushPair(0, 'ENDTAB');
  pushPair(0, 'ENDSEC');

  // ENTITIES
  pushPair(0, 'SECTION');
  pushPair(2, 'ENTITIES');

  const emitLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    pushPair(0, 'LINE');
    pushPair(8, layer);
    pushPair(10, fmtDxfCoord(x1));
    pushPair(20, fmtDxfCoord(y1));
    pushPair(30, fmtDxfCoord(0));
    pushPair(11, fmtDxfCoord(x2));
    pushPair(21, fmtDxfCoord(y2));
    pushPair(31, fmtDxfCoord(0));
  };

  const emitClosedLoop = (layer: string, pts: Point2DMm[]) => {
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      emitLine(layer, p1.x, p1.y, p2.x, p2.y);
    }
  };

  // 1. Zamknięty wielokąt konturu zewnętrznego na warstwie CONTOUR
  emitClosedLoop('CONTOUR', bp.contourVertices);

  // 2. Otwory puszkowe Ø35 x 13 mm (CIRCLE R=17.5) na warstwie DRILL_D35_H13
  for (const hole of bp.drillings35) {
    pushPair(0, 'CIRCLE');
    pushPair(8, 'DRILL_D35_H13');
    pushPair(10, fmtDxfCoord(hole.cx));
    pushPair(20, fmtDxfCoord(hole.cy));
    pushPair(30, fmtDxfCoord(0));
    pushPair(40, fmtDxfCoord(hole.radiusMm));
  }

  // 3. Nut pod plecy HDF na warstwie GROOVE_HDF
  for (const seg of bp.grooveLines) {
    emitLine('GROOVE_HDF', seg.x1, seg.y1, seg.x2, seg.y2);
  }

  // 4. Frezowanie frontu BelViso na warstwie MILLING_FRONT
  for (const seg of bp.millingLines) {
    emitLine('MILLING_FRONT', seg.x1, seg.y1, seg.x2, seg.y2);
  }

  // 5. Wycięcia CNC w blacie pod płytę indukcyjną i zlew na warstwie CUTOUT_AGD
  for (const cutout of bp.agdCutouts) {
    emitClosedLoop('CUTOUT_AGD', cutout.vertices);
    if (cutout.flushStepVertices && cutout.flushStepVertices.length >= 3) {
      emitClosedLoop('CUTOUT_AGD', cutout.flushStepVertices);
    }
  }

  // 6. Zamki Eurozłącza CNC / Miter 45° oraz gniazda śrub ściągających (22 mm vs K-TOP 8 mm) na warstwie EUROJOINT_CNC
  for (const ej of bp.eurojointFeatures) {
    for (const seg of ej.pocketLines) {
      emitLine('EUROJOINT_CNC', seg.x1, seg.y1, seg.x2, seg.y2);
    }
    for (const pocket of ej.boltCircles) {
      pushPair(0, 'CIRCLE');
      pushPair(8, 'EUROJOINT_CNC');
      pushPair(10, fmtDxfCoord(pocket.cx));
      pushPair(20, fmtDxfCoord(pocket.cy));
      pushPair(30, fmtDxfCoord(0));
      pushPair(40, fmtDxfCoord(pocket.radiusMm));
    }
    pushPair(0, 'TEXT');
    pushPair(8, 'EUROJOINT_CNC');
    pushPair(10, fmtDxfCoord(ej.boltCircles[0]?.cx ?? 20));
    pushPair(20, fmtDxfCoord(ej.boltCircles[0]?.cy ?? 20));
    pushPair(30, fmtDxfCoord(0));
    pushPair(40, fmtDxfCoord(10));
    pushPair(
      1,
      sanitizeAsciiDxfText(
        `${ej.jointRole} H=${ej.connectorBoltDepthMm}mm ${ej.connectorBoltDepthMm <= 10 ? 'K-TOP' : 'L150'}`
      )
    );
  }

  // 7. Etykieta identyfikacyjna na warstwie ANNOTATIONS
  pushPair(0, 'TEXT');
  pushPair(8, 'ANNOTATIONS');
  pushPair(10, fmtDxfCoord(Math.min(20, bp.widthMm * 0.1)));
  pushPair(20, fmtDxfCoord(Math.min(20, bp.heightMm * 0.1)));
  pushPair(30, fmtDxfCoord(0));
  pushPair(40, fmtDxfCoord(12));
  pushPair(
    1,
    sanitizeAsciiDxfText(
      `${part.symbol} ${bp.isHorizontalSlab ? `${bp.widthMm}x${bp.heightMm}` : `${bp.heightMm}x${bp.widthMm}`}x${part.thicknessMm}mm`
    )
  );

  pushPair(0, 'ENDSEC');
  pushPair(0, 'EOF');

  return out.join('\r\n') + '\r\n';
}

export interface GeneratedPartDxfEntry {
  fileName: string;
  partId: string;
  symbol: string;
  partName: string;
  materialName: string;
  dxfContent: string;
  hasBevel: boolean;
  hasMilling: boolean;
  hasDrilling: boolean;
  hasGroove: boolean;
  hasCountertopCnc: boolean;
}

export function generateAllNonRectAndMilledDxfs(
  calculation: ProjectCalculationResult
): GeneratedPartDxfEntry[] {
  const candidates = calculation.parts.filter(isPartCncContourCandidate);
  return candidates.map((part) => {
    const slug = sanitizeFileNameSlug(`${part.symbol}_${part.partName}`);
    return {
      fileName: `${slug}_CNC_R12.dxf`,
      partId: part.id,
      symbol: part.symbol,
      partName: part.partName,
      materialName: part.materialName,
      dxfContent: generatePartDxfR12(part),
      hasBevel: Boolean(part.bevel),
      hasMilling: Boolean(part.frontMillingProfile && part.frontMillingProfile !== 'FLAT'),
      hasDrilling: Boolean(part.hingeDrilling && part.hingeDrilling.cupCount > 0),
      hasGroove: Boolean(part.groove),
      hasCountertopCnc:
        part.category === 'COUNTERTOP' &&
        Boolean(part.countertopCutouts && part.countertopCutouts.length > 0),
    };
  });
}

function fmtDxfCoord(val: number): string {
  if (!Number.isFinite(val)) return '0.0';
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}.0` : String(rounded);
}

function clampMm(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, val));
}

function dedupeConsecutivePoints(pts: Point2DMm[]): Point2DMm[] {
  const res: Point2DMm[] = [];
  for (const pt of pts) {
    const prev = res[res.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.2) {
      res.push(pt);
    }
  }
  if (res.length > 1) {
    const first = res[0];
    const last = res[res.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 0.2) {
      res.pop();
    }
  }
  return res;
}

function sanitizeAsciiDxfText(input: string): string {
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
  return input
    .replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => plMap[ch] ?? ch)
    .replace(/[^\x20-\x7E]+/g, ' ')
    .trim();
}
