import { describe, expect, it } from 'vitest';
import { buildSampleProjectById, SAMPLE_PRESET_METAS } from '../../presets/sampleProjects';
import { calculateProjectCutlist } from '../../engine';
import { generateProjectWorkbookBuffer, generateSupplierCsvString } from '../../excel/excelExporter';
import { parseProjectOrRawSheetFromBuffer } from '../../excel/excelImporter';

describe('StolarzCAD Full Preset -> Engine -> Excel Integration', () => {
  it('computes non-empty cutlists, hardware, and sheet summaries for all 9 sample presets', () => {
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

  it('round-trips the attic sloped wardrobe preset through 7-sheet .xlsx and supplier CSV', async () => {
    const project = buildSampleProjectById('poddasze-skos');
    const calc = calculateProjectCutlist(project);

    const xlsxBytes = await generateProjectWorkbookBuffer(project, calc, {
      dimensionMode: 'CUT',
      supplierProfile: 'FULL_WORKBOOK',
      wasteFactorPercent: 18,
    });
    expect(xlsxBytes.byteLength).toBeGreaterThan(1000);

    const parsed = await parseProjectOrRawSheetFromBuffer(xlsxBytes, 'poddasze.xlsx');
    expect(parsed.kind).toBe('FULL_PROJECT');
    if (parsed.kind === 'FULL_PROJECT') {
      expect(parsed.project.id).toBe('poddasze-skos');
      expect(parsed.project.modules).toHaveLength(project.modules.length);
    }

    const csv = generateSupplierCsvString(calc, {
      dimensionMode: 'CUT',
      supplierProfile: 'EROZRYS_CSV',
      wasteFactorPercent: 18,
    });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split(/\r?\n/).length).toBeGreaterThan(10);
  });
});
