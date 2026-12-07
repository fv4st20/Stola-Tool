import type {
  CutlistPart,
  DecorId,
  EdgeThicknessMm,
  FrontMillingProfile,
  MaterialDecorSpec,
  ProjectCalculationResult,
  StolarzProject,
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
  milling?: FrontMillingProfile;
}

const FALLBACK_VIYAR_SPECS: Record<string, FallbackViyarSpec> = {
  WHITE_ALPINE: {
    articleCode: '81102',
    edgeArticleCode: '91102',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  CASHMERE_MAT: {
    articleCode: '84219',
    edgeArticleCode: '94219',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  ANTHRACITE_MAT: {
    articleCode: '81540',
    edgeArticleCode: '91540',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  BLACK_MAT: {
    articleCode: '81905',
    edgeArticleCode: '91905',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  OAK_ARTISAN: {
    articleCode: '85527',
    edgeArticleCode: '95527',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  OAK_HALIFAX: {
    articleCode: '81180',
    edgeArticleCode: '91180',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  WALNUT_WARM: {
    articleCode: '83709',
    edgeArticleCode: '93709',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  HDF_RAW: {
    articleCode: '70301',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  MIRROR_SILVER: {
    articleCode: '60401',
    edgeArticleCode: '0',
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
  },
  LACOBEL_WHITE: {
    articleCode: '60415',
    edgeArticleCode: '0',
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
  },
  VIYAR_EGGER_W1000_ST9: {
    articleCode: '84100',
    edgeArticleCode: '94100',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  VIYAR_EGGER_U702_ST9: {
    articleCode: '84702',
    edgeArticleCode: '94702',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  VIYAR_EGGER_H1180_ST37: {
    articleCode: '84180',
    edgeArticleCode: '94180',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  VIYAR_EGGER_H3303_ST10: {
    articleCode: '84303',
    edgeArticleCode: '94303',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  VIYAR_KRONO_5527_SN: {
    articleCode: '85527',
    edgeArticleCode: '95527',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  VIYAR_KRONO_K003_PW: {
    articleCode: '85003',
    edgeArticleCode: '95003',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
  },
  VIYAR_AGT_SUPRAMAT_CASHMERE: {
    articleCode: '87301',
    edgeArticleCode: '97301',
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
  },
  VIYAR_AGT_SUPRAMAT_WHITE: {
    articleCode: '87302',
    edgeArticleCode: '97302',
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
  },
  VIYAR_BELVISO_MDF_MAT_WHITE: {
    articleCode: 'BV-MDF19-WHT',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    milling: 'FLAT',
  },
  VIYAR_BELVISO_JPULL_CASHMERE: {
    articleCode: 'BV-JPULL19-CSH',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    milling: 'BELVISO_JPULL',
  },
  VIYAR_BELVISO_FRAME_ANTHRACITE: {
    articleCode: 'BV-SHAKER19-ANT',
    edgeArticleCode: '0',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    milling: 'BELVISO_SHAKER_FRAME',
  },
  VIYAR_FENIX_NTM_BLACK: {
    articleCode: '89720',
    edgeArticleCode: '99720',
    sheetLengthMm: 3050,
    sheetWidthMm: 1300,
  },
};

export interface ResolvedPartViyarMeta {
  articleCode: string;
  edgeArticleCode: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  sheetSizeLabel: string;
  millingProfile: FrontMillingProfile;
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
  // Wyciągamy czysty kod artykułu obrzeża przed ewentualnym opisem w nawiasie
  const edgeArticleCode = rawEdgeCode.split(/\s*\(/)[0].trim() || rawEdgeCode;

  let sheetLengthMm =
    summarySpec?.sheetLengthMm ?? customSpec?.sheetLengthMm ?? fallback?.sheetLengthMm ?? 2800;
  let sheetWidthMm =
    summarySpec?.sheetWidthMm ?? customSpec?.sheetWidthMm ?? fallback?.sheetWidthMm ?? 2070;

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

  return {
    articleCode,
    edgeArticleCode,
    sheetLengthMm,
    sheetWidthMm,
    sheetSizeLabel,
    millingProfile,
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
    default:
      return '';
  }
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
    if (!edgeMm || edgeMm <= 0) return 0;
    const bandWidth = getBandWidthForBoard(part.thicknessMm);
    const bandArticle =
      meta.edgeArticleCode && meta.edgeArticleCode !== '0'
        ? `${meta.edgeArticleCode}-${edgeMm}`
        : `ABS-${meta.articleCode}-${bandWidth}x${edgeMm}`;
    const key = `${bandArticle}__${edgeMm}__${bandWidth}`;
    const existing = bandMap.get(key);
    if (existing) return existing.id;

    const entry: BandMaterialEntry = {
      id: nextBandId++,
      article: bandArticle,
      name: `ABS ${part.materialName} ${bandWidth}×${edgeMm} mm`,
      thickness: edgeMm,
      width: bandWidth,
    };
    bandMap.set(key, entry);
    return entry.id;
  };

  // Pierwszy przebieg: rejestracja wszystkich unikalnych płyt i obrzeży
  const resolvedPerPart = targetParts.map((part) => {
    const meta = resolvePartViyarMeta(part, project, calculation);
    const sheetId = ensureSheetMaterial(part, meta);
    const topBandId = ensureBandMaterial(part.edgeD1Mm, part, meta);
    const bottomBandId = ensureBandMaterial(part.edgeD2Mm, part, meta);
    const leftBandId = ensureBandMaterial(part.edgeS1Mm, part, meta);
    const rightBandId = ensureBandMaterial(part.edgeS2Mm, part, meta);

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
    const detailLength =
      effective.dimensionMode === 'FINISHED'
        ? roundMm(part.lengthFinishedMm)
        : roundMm(part.lengthCutMm);
    const detailWidth =
      effective.dimensionMode === 'FINISHED'
        ? roundMm(part.widthFinishedMm)
        : roundMm(part.widthCutMm);
    const grainFlag = part.grainMode === 'NONE' ? '0' : '1';
    const millingNote = formatFrontMillingPl(meta.millingProfile);
    const detailLabel = millingNote
      ? `${part.symbol} - ${part.partName} [${millingNote}]`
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

  // 3. Ścięcie skośne naroża poddasza (type="cornerOperation" subtype="cut")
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
      const lenMm =
        effective.dimensionMode === 'FINISHED'
          ? roundMm(part.lengthFinishedMm)
          : roundMm(part.lengthCutMm);
      const widMm =
        effective.dimensionMode === 'FINISHED'
          ? roundMm(part.widthFinishedMm)
          : roundMm(part.widthCutMm);

      const grainLabel =
        part.grainMode === 'LENGTH'
          ? 'TAK'
          : part.grainMode === 'WIDTH'
            ? 'POPRZECZNIE'
            : 'NIE';

      const notesSegments: string[] = [];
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
      if (part.notes?.trim()) notesSegments.push(part.notes.trim());

      const rowCells: (string | number)[] = [
        lenMm,
        widMm,
        part.quantity,
        part.edgeD1Mm > 0 ? part.edgeD1Mm : 0,
        part.edgeD2Mm > 0 ? part.edgeD2Mm : 0,
        part.edgeS1Mm > 0 ? part.edgeS1Mm : 0,
        part.edgeS2Mm > 0 ? part.edgeS2Mm : 0,
        grainLabel,
        `${part.symbol} (${part.partName})`,
        meta.articleCode,
        notesSegments.join(' | '),
      ];

      csvLines.push(rowCells.map(escapeViyarCsvField).join(';'));
    }

    const matSlug = sanitizeFileNameSlug(`${bucket.viyarCode}_${bucket.materialName}_${bucket.thicknessMm}mm`);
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

export interface Part2DCncBlueprint {
  widthMm: number;   // Oś pozioma X [mm]
  heightMm: number;  // Oś pionowa Y [mm]
  contourVertices: Point2DMm[]; // Wielokąt zewnętrzny (zamknięty logicznie: ostatni -> pierwszy)
  drillings35: DrillCircle2DMm[];
  grooveLines: LineSegment2DMm[];
  millingLines: LineSegment2DMm[];
}

export function isPartCncContourCandidate(part: CutlistPart): boolean {
  return (
    Boolean(part.bevel) ||
    (Boolean(part.frontMillingProfile) && part.frontMillingProfile !== 'FLAT')
  );
}

export function computePart2DCncBlueprint(
  part: CutlistPart,
  dimensionMode: 'CUT' | 'FINISHED' = 'CUT'
): Part2DCncBlueprint {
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
        // Skos opada w lewo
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
        // Skos opada w prawo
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

  // Wewnętrzne frezowania frontów BelViso (J-Pull, Shaker, Mikro-ramka)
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
      part.frontMillingProfile === 'BELVISO_MICRO_FRAME') &&
    widthMm > 150 &&
    heightMm > 150
  ) {
    const frameInset = part.frontMillingProfile === 'BELVISO_SHAKER_FRAME' ? 65 : 18;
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
  }

  return {
    widthMm,
    heightMm,
    contourVertices,
    drillings35,
    grooveLines,
    millingLines,
  };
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

  // 1. Zamknięty wielokąt konturu zewnętrznego na warstwie CONTOUR
  const verts = bp.contourVertices;
  for (let i = 0; i < verts.length; i++) {
    const p1 = verts[i];
    const p2 = verts[(i + 1) % verts.length];
    emitLine('CONTOUR', p1.x, p1.y, p2.x, p2.y);
  }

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

  // 5. Etykieta identyfikacyjna na warstwie ANNOTATIONS
  pushPair(0, 'TEXT');
  pushPair(8, 'ANNOTATIONS');
  pushPair(10, fmtDxfCoord(Math.min(20, bp.widthMm * 0.1)));
  pushPair(20, fmtDxfCoord(Math.min(20, bp.heightMm * 0.1)));
  pushPair(30, fmtDxfCoord(0));
  pushPair(40, fmtDxfCoord(12));
  pushPair(1, sanitizeAsciiDxfText(`${part.symbol} ${bp.heightMm}x${bp.widthMm}x${part.thicknessMm}mm`));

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
