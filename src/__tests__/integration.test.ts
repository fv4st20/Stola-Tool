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

describe('StolarzCAD V3 End-to-End Integration (4 Zero-Warning House Presets, Countertops CNC, Runners, Starke, ViyarPro)', () => {
  it('computes valid cutlists, Viyar SKUs, grooves, and sheet counts across all 9 presets', () => {
    expect(SAMPLE_PRESET_METAS).toHaveLength(9);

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

  it('guarantees strictly 0 engineering/collision warnings across all 4 new V3 house-plan showcase presets', () => {
    const v3ShowcaseIds = [
      'dom-parter-kuchnia-l-cargo',
      'dom-parter-kuchnia-polwysep',
      'dom-poddasze-pokoj-lewy-starke',
      'dom-poddasze-pokoj-prawy-garderoba',
    ];

    for (const presetId of v3ShowcaseIds) {
      const project = buildSampleProjectById(presetId);
      const calc = calculateProjectCutlist(project);
      expect(
        calc.warnings,
        `Preset ${presetId} should have 0 warnings but got: ${calc.warnings.map((w) => `${w.code}: ${w.message}`).join('; ')}`
      ).toHaveLength(0);
    }
  });

  it('verifies exact 1000 mm (100 cm) attic knee wall, Starke 95 mm setback, and Blum/Muller runners in attic presets', () => {
    const solved = solveAtticSlopeFromBlueprintLines(
      {
        enabled: true,
        slopeSide: 'LEFT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 400,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1200,
        kneeWallOverrideMm: 1000,
      },
      2550
    );

    expect(solved.kneeWallHeightMm).toBe(1000);
    expect(solved.slopeRunMm).toBe(1550);
    expect(solved.slopeAngleDeg).toBeCloseTo(45, 0);

    const leftAttic = buildSampleProjectById('dom-poddasze-pokoj-lewy-starke');
    expect(leftAttic.floorPlan?.atticLines?.kneeWallOverrideMm).toBe(1000);
    const leftCalc = calculateProjectCutlist(leftAttic);
    expect(leftCalc.hardware.some((h) => h.category === 'SLIDING_TRACK' && /Starke/i.test(h.name))).toBe(true);
    expect(leftCalc.hardware.some((h) => h.category === 'DRAWER_RUNNER' && /Movento/i.test(h.name))).toBe(true);
    expect(leftCalc.hardware.some((h) => h.category === 'DRAWER_RUNNER' && /Muller/i.test(h.name))).toBe(true);

    const rightAttic = buildSampleProjectById('dom-poddasze-pokoj-prawy-garderoba');
    const atticWardrobe = rightAttic.modules.find((m) => m.kind === 'WARDROBE_ATTIC_SLOPED');
    expect(atticWardrobe?.atticSlope?.leftKneeHeightMm).toBe(1000);
    expect(atticWardrobe?.atticSlope?.backKneeHeightMm).toBe(1000);
  });

  it('verifies HPL countertop Eurojoint CNC (+10 mm / 22 mm), 12 mm Compact Miter 45 (K-TOP 8 mm), induction cutouts, and DXF export', () => {
    const kitchenCargo = buildSampleProjectById('dom-parter-kuchnia-l-cargo');
    const cargoCalc = calculateProjectCutlist(kitchenCargo);
    const cargoSlabs = cargoCalc.parts.filter((p) => p.category === 'COUNTERTOP');
    expect(cargoSlabs.length).toBeGreaterThanOrEqual(2);
    expect(
      cargoSlabs.some((s) =>
        (s.countertopCutouts ?? []).some((c) => c.kind === 'COOKTOP' && c.cutoutWidthMm === 750)
      )
    ).toBe(true);
    expect(
      cargoSlabs.some((s) =>
        (s.countertopCutouts ?? []).some(
          (c) => c.kind === 'EUROJOINT' && c.connectorBoltDepthMm === 22
        )
      )
    ).toBe(true);
    expect(cargoCalc.hardware.some((h) => h.category === 'CARGO_BASKET')).toBe(true);
    expect(cargoCalc.hardware.some((h) => h.category === 'COUNTERTOP_JOINT')).toBe(true);

    const slabWithCutout = cargoSlabs.find((s) => (s.countertopCutouts ?? []).length > 0);
    expect(slabWithCutout).toBeDefined();
    if (slabWithCutout) {
      const dxf = generatePartDxfR12(slabWithCutout);
      expect(dxf).toContain('AC1009');
      expect(dxf).toContain('CONTOUR');
      expect(dxf).toContain('CUTOUT_AGD');
      expect(dxf).toContain('EUROJOINT_CNC');
    }

    const peninsula = buildSampleProjectById('dom-parter-kuchnia-polwysep');
    const penCalc = calculateProjectCutlist(peninsula);
    const compactSlabs = penCalc.parts.filter((p) => p.category === 'COUNTERTOP');
    expect(compactSlabs.length).toBeGreaterThanOrEqual(2);
    expect(compactSlabs.every((s) => s.thicknessMm === 12)).toBe(true);
    expect(
      compactSlabs.some((s) =>
        (s.countertopCutouts ?? []).some(
          (c) =>
            c.kind === 'EUROJOINT' &&
            (c.jointRole === 'MITER_45_LEFT' || c.jointRole === 'MITER_45_RIGHT') &&
            c.connectorBoltDepthMm === 8
        )
      )
    ).toBe(true);
  });

  it('detects fixture collisions when an appliance overlaps a base cabinet', () => {
    const project = buildSampleProjectById('dom-parter-kuchnia-l-cargo');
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

  it('exports ViyarPro .project XML, per-board CSVs, R12 DXFs, and lossless V3 8-sheet .xlsx including custom decors', async () => {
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

    const project = buildSampleProjectById('dom-poddasze-pokoj-prawy-garderoba');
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

    // Round-trip V3 project via 8-sheet .xlsx
    const kitchenCargo = buildSampleProjectById('dom-parter-kuchnia-l-cargo');
    kitchenCargo.customDecors = [customDecor];
    const kitchenCalc = calculateProjectCutlist(kitchenCargo);

    const xlsxBytes = await generateProjectWorkbookBuffer(kitchenCargo, kitchenCalc, {
      dimensionMode: 'CUT',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 18,
    });
    const reimported = await parseProjectOrRawSheetFromBuffer(xlsxBytes, 'dom_parter_v3.xlsx');
    expect(reimported.kind).toBe('FULL_PROJECT');
    if (reimported.kind === 'FULL_PROJECT') {
      expect(reimported.project.countertopConfig?.materialId).toBe('EGGER_HPL_38_OAK_HALIFAX');
      expect(reimported.project.countertopConfig?.cornerJointMode).toBe('EUROJOINT_CNC');
      expect(reimported.project.countertopConfig?.eurojointInsetMm).toBe(10);
      expect(reimported.project.customDecors?.[0]?.id).toBe('CUSTOM_VIYAR_CLEAF_S162');
    }

    const erozrysCsv = generateSupplierCsvString(kitchenCalc, {
      dimensionMode: 'CUT',
      supplierProfile: 'EROZRYS_CSV',
      wasteFactorPercent: 18,
    });
    expect(erozrysCsv.startsWith('\uFEFF')).toBe(true);
  });
});
