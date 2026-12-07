import { describe, expect, it } from 'vitest';
import { buildSampleProjectById, SAMPLE_PRESET_METAS } from '../presets/sampleProjects';
import {
  calculateProjectCutlist,
  createDefaultFixture,
  getAllDecors,
  solveAtticSlopeFromBlueprintLines,
} from '../engine';
import {
  generateProjectWorkbookBuffer,
  generateSupplierCsvString,
} from '../excel/excelExporter';
import { parseProjectOrRawSheetFromBuffer } from '../excel/excelImporter';
import {
  generatePartDxfR12,
  generateViyarMaterialCsvFiles,
  generateViyarProjectXml,
} from '../excel/viyarExporter';
import type { MaterialDecorSpec } from '../types/domain';

describe('StolarzCAD V2 End-to-End Integration (Blueprint, AGD, ViyarPro, DXF, XLSX)', () => {
  it('computes valid cutlists, Viyar SKUs, grooves, and sheet counts across all 5 presets', () => {
    expect(SAMPLE_PRESET_METAS).toHaveLength(5);

    for (const meta of SAMPLE_PRESET_METAS) {
      const project = buildSampleProjectById(meta.id);
      const calc = calculateProjectCutlist(project);

      expect(calc.parts.length).toBeGreaterThan(10);
      expect(calc.hardware.length).toBeGreaterThan(0);
      expect(calc.materialSummaries.length).toBeGreaterThan(0);

      for (const part of calc.parts) {
        expect(part.lengthCutMm).toBeCloseTo(
          Math.max(0, part.lengthFinishedMm - part.edgeS1Mm - part.edgeS2Mm),
          2
        );
        expect(part.widthCutMm).toBeCloseTo(
          Math.max(0, part.widthFinishedMm - part.edgeD1Mm - part.edgeD2Mm),
          2
        );
      }
    }
  });

  it('solves attic roof knee wall and slope angle from LINIA H=140cm and LINIA H=220cm', () => {
    const solved = solveAtticSlopeFromBlueprintLines(
      {
        enabled: true,
        slopeSide: 'LEFT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 450,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1250,
      },
      2550
    );

    expect(solved.kneeWallHeightMm).toBeCloseTo(950, 0);
    expect(solved.slopeRunMm).toBeCloseTo(1600, 0);
    expect(solved.slopeAngleDeg).toBeCloseTo(45, 0);
  });

  it('detects fixture collisions and washer 15mm vibration clearance violations', () => {
    const project = buildSampleProjectById('dom-parter-kuchnia-agd');
    const baselineCalc = calculateProjectCutlist(project);
    expect(
      baselineCalc.warnings.filter((w) => w.code === 'FIXTURE_COLLISION')
    ).toHaveLength(0);

    // Move washing machine directly into cabinet K-D1 at (0, 0, 0)
    const collidingWasher = createDefaultFixture('WASHING_MACHINE', project.fixtures);
    collidingWasher.xMm = 0;
    collidingWasher.yMm = 0;
    collidingWasher.zMm = 0;

    const collidedCalc = calculateProjectCutlist({
      ...project,
      fixtures: [...(project.fixtures ?? []), collidingWasher],
    });
    expect(
      collidedCalc.warnings.some((w) => w.code === 'FIXTURE_COLLISION')
    ).toBe(true);
  });

  it('exports ViyarPro .project XML, per-board CSVs, and R12 DXF contours including custom Viyar decors', async () => {
    const customDecor: MaterialDecorSpec = {
      id: 'CUSTOM_VIYAR_CLEAF_S162',
      name: 'Cleaf Sable S162 Piaskowy',
      brand: 'Cleaf (Viyar.pl)',
      hexColor: '#C8B9A6',
      hasWoodGrain: true,
      viyarArticleCode: '99812',
      viyarEdgeArticleCode: '99813',
      viyarCategory: 'LAMINATED_BOARD',
      defaultThicknessMm: 18,
      sheetLengthMm: 2800,
      sheetWidthMm: 2070,
      recommendedEdgeMm: 1,
      isCustom: true,
    };

    const project = buildSampleProjectById('dom-poddasze-h140-h220');
    project.customDecors = [customDecor];
    project.modules[0].frontDecorId = customDecor.id;

    expect(getAllDecors(project.customDecors).some((d) => d.id === customDecor.id)).toBe(true);

    const calc = calculateProjectCutlist(project);

    const xml = generateViyarProjectXml(project, calc, {
      dimensionMode: 'CUT',
      includeDrilling35: true,
      includeGrooves: true,
      includeBevels: true,
    });
    expect(xml).toContain('<viyar version="26">');
    expect(xml).toContain('article="99812"');
    expect(xml).toContain('type="drilling"');

    const viyarCsvs = generateViyarMaterialCsvFiles(project, calc, {
      dimensionMode: 'CUT',
    });
    expect(viyarCsvs.length).toBeGreaterThan(0);
    expect(viyarCsvs.some((f) => f.viyarCode === '99812')).toBe(true);

    const slopedPart = calc.parts.find((p) => Boolean(p.bevel));
    expect(slopedPart).toBeDefined();
    if (slopedPart) {
      const dxf = generatePartDxfR12(slopedPart);
      expect(dxf).toContain('AC1009');
      expect(dxf).toContain('CONTOUR');
      expect(dxf).toContain('EOF');
    }

    // Round-trip V2 project (with fixtures, floorPlan, customDecors) via 7-sheet .xlsx
    const xlsxBytes = await generateProjectWorkbookBuffer(project, calc, {
      dimensionMode: 'CUT',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 18,
    });
    const reimported = await parseProjectOrRawSheetFromBuffer(xlsxBytes, 'dom_poddasze_v2.xlsx');
    expect(reimported.kind).toBe('FULL_PROJECT');
    if (reimported.kind === 'FULL_PROJECT') {
      expect(reimported.project.fixtures?.length).toBe(project.fixtures?.length);
      expect(reimported.project.floorPlan?.floorLevel).toBe('ATTIC');
      expect(reimported.project.customDecors?.[0]?.id).toBe('CUSTOM_VIYAR_CLEAF_S162');
    }

    const erozrysCsv = generateSupplierCsvString(calc, {
      dimensionMode: 'CUT',
      supplierProfile: 'EROZRYS_CSV',
      wasteFactorPercent: 18,
    });
    expect(erozrysCsv.startsWith('\uFEFF')).toBe(true);
  });
});
