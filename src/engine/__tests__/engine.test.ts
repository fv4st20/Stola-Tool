import { describe, expect, it } from 'vitest';
import {
  BoardThicknessMm,
  CabinetModule,
  MaterialDecorSpec,
  ModuleKind,
  RoomFixtureKind,
  StolarzProject,
} from '../../types/domain';
import {
  buildSampleProjectById,
  SAMPLE_PRESET_METAS,
} from '../../presets/sampleProjects';
import {
  calculateDoorHingeDrilling,
  calculateProjectCutlist,
  calculateSlidingSystemGeometry,
  computeCountertopSegments,
  computeSlidingTrackZoneDepthMm,
  COUNTERTOP_CATALOG,
  createDefaultFixture,
  createDefaultModule,
  DECOR_CATALOG,
  DEFAULT_COUNTERTOP_CONFIG,
  getAllDecors,
  getCountertopMaterialSpec,
  getDecorSpec,
  getDrawerRunnerPreset,
  getSlidingTrackPreset,
  getStandardHingeCupCount,
  resolveFittedRunnerLengthMm,
  solveAtticSlopeFromBlueprintLines,
} from '../index';

function makeTestProject(modules: CabinetModule[]): StolarzProject {
  return {
    id: 'test-proj',
    name: 'Projekt testowy',
    clientName: 'Test Klient',
    createdAtIso: '2026-03-20T12:00:00.000Z',
    updatedAtIso: '2026-03-20T12:00:00.000Z',
    activeZoneFilter: 'ALL',
    dimensionDisplayMode: 'BOTH',
    roomWidthMm: 3600,
    roomHeightMm: 2600,
    roomDepthMm: 2400,
    kitchenCountertopThicknessMm: 38,
    globalGaps: {
      marginLeftMm: 2,
      marginRightMm: 2,
      marginTopMm: 2,
      marginBottomMm: 0,
      gapHorizontalMm: 4,
      gapVerticalMm: 4,
    },
    globalJoinery: {
      assemblyMode: 'SIDES_THROUGH',
      baseTopMode: 'STRETCHERS_100MM',
      backMountMode: 'APPLIED',
      backGrooveDepthMm: 8,
      backGrooveSetbackMm: 16,
      corpusThicknessMm: 18,
      frontThicknessMm: 18,
      hdfThicknessMm: 3,
      drawerBoxThicknessMm: 16,
      corpusEdgeMm: 0.8,
      frontEdgeMm: 2,
    },
    modules,
  };
}

describe('StolarzCAD Calculation Engine (V1 + V2 + V3)', () => {
  it('exposes complete 33-decor Polish carpentry + ViyarPro DECOR_CATALOG, getAllDecors, and custom decor resolution', () => {
    expect(DECOR_CATALOG).toHaveLength(33);
    expect(getDecorSpec('OAK_ARTISAN').name).toBe('Dąb Artisan');
    expect(getDecorSpec('OAK_ARTISAN').hasWoodGrain).toBe(true);
    expect(getDecorSpec('CASHMERE_MAT').name).toBe('Kaszmir Mat');
    expect(getDecorSpec('MIRROR_SILVER').isReflective).toBe(true);
    expect(getDecorSpec('LACOBEL_WHITE').isGlass).toBe(true);
    expect(getDecorSpec('HDF_RAW').name).toBe('HDF Surowy');

    // V2 Viyar Poland decors
    const agt = getDecorSpec('VIYAR_AGT_SUPRAMAT_CASHMERE');
    expect(agt.sheetLengthMm).toBe(2750);
    expect(agt.sheetWidthMm).toBe(1220);
    expect(agt.recommendedEdgeMm).toBe(1);
    expect(agt.viyarArticleCode).toBeTruthy();

    const jpull = getDecorSpec('VIYAR_BELVISO_JPULL_CASHMERE');
    expect(jpull.defaultThicknessMm).toBe(19);
    expect(jpull.recommendedEdgeMm).toBe(0);
    expect(jpull.frontMillingProfile).toBe('BELVISO_JPULL');

    const fenix = getDecorSpec('VIYAR_FENIX_NTM_BLACK');
    expect(fenix.sheetLengthMm).toBe(3050);
    expect(fenix.sheetWidthMm).toBe(1300);

    // V3 ViyarPro PVC Foil / Fluted / Natural Veneer / Cleaf / BelViso Glass decors
    const pvcFluted = getDecorSpec('VIYAR_BELVISO_PVC_FLUTED_OAK');
    expect(pvcFluted.viyarCategory).toBe('PVC_FOIL_BELVISO');
    expect(pvcFluted.frontMillingProfile).toBe('BELVISO_FLUTED_LAMELLA');
    expect(pvcFluted.recommendedEdgeMm).toBe(0);

    const veneerOak = getDecorSpec('VIYAR_BELVISO_VENEER_OAK_NAT');
    expect(veneerOak.viyarCategory).toBe('NATURAL_VENEER_BELVISO');
    expect(veneerOak.frontMillingProfile).toBe('BELVISO_VENETO_VENEER');
    expect(veneerOak.recommendedEdgeMm).toBe(1);

    const belvisoGlass = getDecorSpec('VIYAR_BELVISO_GLASS_GRAPHITE');
    expect(belvisoGlass.viyarCategory).toBe('BELVISO_ALU_GLASS');
    expect(belvisoGlass.frontMillingProfile).toBe('BELVISO_ALU_GLASS_FRAME');

    // Custom user-added Viyar decor
    const customDecor: MaterialDecorSpec = {
      id: 'CUSTOM_VIYAR_CLEAF_SABLE',
      name: 'Cleaf Sherwood Custom',
      hexColor: '#8B6A4E',
      hasWoodGrain: true,
      brand: 'Cleaf (Viyar.pl)',
      viyarArticleCode: 'CL-99412',
      viyarEdgeArticleCode: 'CL-EDGE-99412',
      viyarCategory: 'LAMINATED_BOARD',
      defaultThicknessMm: 18,
      sheetLengthMm: 2800,
      sheetWidthMm: 2070,
      recommendedEdgeMm: 1,
      isCustom: true,
    };

    const all = getAllDecors([customDecor]);
    expect(all).toHaveLength(34);
    expect(getDecorSpec('CUSTOM_VIYAR_CLEAF_SABLE', [customDecor]).viyarArticleCode).toBe(
      'CL-99412'
    );
  });

  it('enforces ViyarPro BelViso PVC foil (0 mm edge subtraction) vs Natural Veneer (1 mm edge band) rules', () => {
    const modPvc = createDefaultModule('BASE_DOORS', []);
    modPvc.widthMm = 600;
    modPvc.heightMm = 760;
    modPvc.frontDecorId = 'VIYAR_BELVISO_PVC_SERICA_CASHMERE';

    const modVeneer = createDefaultModule('BASE_DOORS', []);
    modVeneer.widthMm = 600;
    modVeneer.heightMm = 760;
    modVeneer.xMm = 600;
    modVeneer.frontDecorId = 'VIYAR_BELVISO_VENEER_OAK_NAT';

    const proj = makeTestProject([modPvc, modVeneer]);
    proj.globalJoinery.frontEdgeMm = 2; // global default 2 mm

    const res = calculateProjectCutlist(proj);
    const pvcFront = res.parts.find(
      (p) => p.moduleId === modPvc.id && p.symbol.endsWith('-F1')
    )!;
    // PVC vacuum-wrapped front MUST have 0 mm edge subtraction (cut === finished)!
    expect(pvcFront.edgeD1Mm).toBe(0);
    expect(pvcFront.edgeS1Mm).toBe(0);
    expect(pvcFront.lengthCutMm).toBe(pvcFront.lengthFinishedMm);
    expect(pvcFront.widthCutMm).toBe(pvcFront.widthFinishedMm);
    expect(pvcFront.viyarEdgeCode).toContain('FOLIA-PVC');

    const veneerFront = res.parts.find(
      (p) => p.moduleId === modVeneer.id && p.symbol.endsWith('-F1')
    )!;
    // Natural veneer front automatically receives 1 mm veneer edge band (cut = finished - 2)
    expect(veneerFront.edgeD1Mm).toBe(1);
    expect(veneerFront.edgeS1Mm).toBe(1);
    expect(veneerFront.lengthCutMm).toBe(veneerFront.lengthFinishedMm - 2);
    expect(veneerFront.widthCutMm).toBe(veneerFront.widthFinishedMm - 2);
    expect(veneerFront.frontMillingProfile).toBe('BELVISO_VENETO_VENEER');
  });

  it('strictly enforces the Exact Edge Subtraction Law on all parts', () => {
    const mod = createDefaultModule('BASE_DOORS', []);
    mod.widthMm = 600;
    mod.heightMm = 720;
    mod.depthMm = 560;
    mod.doorCount = 1;
    mod.trims.includePlinthBoard = false;

    const proj = makeTestProject([mod]);
    proj.globalJoinery.frontEdgeMm = 2;
    proj.globalJoinery.corpusEdgeMm = 0.8;

    const res = calculateProjectCutlist(proj);
    expect(res.parts.length).toBeGreaterThan(0);

    for (const part of res.parts) {
      const expectedLengthCut =
        Math.round((part.lengthFinishedMm - part.edgeS1Mm - part.edgeS2Mm) * 10) /
        10;
      const expectedWidthCut =
        Math.round((part.widthFinishedMm - part.edgeD1Mm - part.edgeD2Mm) * 10) /
        10;
      expect(part.lengthCutMm).toBe(expectedLengthCut);
      expect(part.widthCutMm).toBe(expectedWidthCut);
    }

    const door = res.parts.find((p) => p.category === 'FRONT');
    expect(door).toBeDefined();
    expect(door!.lengthFinishedMm).toBe(718);
    expect(door!.widthFinishedMm).toBe(596);
    expect(door!.lengthCutMm).toBe(714);
    expect(door!.widthCutMm).toBe(592);

    const shelf = res.parts.find((p) => p.symbol.endsWith('-POL'));
    expect(shelf).toBeDefined();
    expect(shelf!.lengthFinishedMm).toBe(562);
    expect(shelf!.lengthCutMm).toBe(562);
    expect(shelf!.widthFinishedMm).toBe(540);
    expect(shelf!.widthCutMm).toBe(539.2);
  });

  it('supports SIDES_THROUGH vs BOTTOM_THROUGH, STRETCHERS_100MM vs FULL_TOP, APPLIED vs GROOVED HDF (with PartGrooveSpec), and all board thicknesses', () => {
    const thicknesses: BoardThicknessMm[] = [16, 18, 19, 22, 28, 36];
    for (const thk of thicknesses) {
      const mod = createDefaultModule('BASE_DOORS', []);
      mod.widthMm = 600;
      mod.heightMm = 720;
      mod.depthMm = 560;
      const proj = makeTestProject([mod]);
      proj.globalJoinery.corpusThicknessMm = thk;
      const calc = calculateProjectCutlist(proj);
      const bottom = calc.parts.find((p) => p.symbol.endsWith('-WD'))!;
      expect(bottom.lengthFinishedMm).toBe(600 - 2 * thk);
      expect(bottom.thicknessMm).toBe(thk);
    }

    const modBottomThrough = createDefaultModule('BASE_DOORS', []);
    modBottomThrough.widthMm = 600;
    modBottomThrough.heightMm = 720;
    modBottomThrough.depthMm = 560;
    modBottomThrough.trims = {
      leftFillerWidthMm: 50,
      rightFillerWidthMm: 40,
      topFillerHeightMm: 30,
      leftVisiblePanel: true,
      rightVisiblePanel: true,
      plinthHeightMm: 100,
      includePlinthBoard: true,
    };

    const projBT = makeTestProject([modBottomThrough]);
    projBT.globalJoinery.assemblyMode = 'BOTTOM_THROUGH';
    projBT.globalJoinery.baseTopMode = 'FULL_TOP';
    const resBT = calculateProjectCutlist(projBT);

    const sideL = resBT.parts.find((p) => p.symbol.endsWith('-BOK-L'))!;
    const wd = resBT.parts.find((p) => p.symbol.endsWith('-WD'))!;
    const wg = resBT.parts.find((p) => p.symbol.endsWith('-WG'))!;
    const hdfApplied = resBT.parts.find((p) => p.category === 'HDF')!;
    const shelfApplied = resBT.parts.find((p) => p.symbol.endsWith('-POL'))!;

    expect(sideL.lengthFinishedMm).toBe(720 - 18);
    expect(sideL.groove).toBeUndefined();
    expect(wd.lengthFinishedMm).toBe(600);
    expect(wg.widthFinishedMm).toBe(560);
    expect(hdfApplied.lengthFinishedMm).toBe(716);
    expect(hdfApplied.widthFinishedMm).toBe(596);

    expect(resBT.parts.some((p) => p.symbol.endsWith('-BW-L'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BW-P'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BL-L'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BL-P'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BL-G'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-COK'))).toBe(true);

    const projGrooved = makeTestProject([createDefaultModule('BASE_DOORS', [])]);
    projGrooved.modules[0].depthMm = 560;
    projGrooved.globalJoinery.baseTopMode = 'FULL_TOP';
    projGrooved.globalJoinery.backMountMode = 'GROOVED';
    projGrooved.globalJoinery.backGrooveSetbackMm = 16;
    projGrooved.globalJoinery.backGrooveDepthMm = 8;
    projGrooved.globalJoinery.hdfThicknessMm = 4;

    const resGrooved = calculateProjectCutlist(projGrooved);
    const shelfGrooved = resGrooved.parts.find((p) => p.symbol.endsWith('-POL'))!;
    expect(shelfApplied.widthFinishedMm - shelfGrooved.widthFinishedMm).toBe(
      16 + 4
    );

    const sideGrooved = resGrooved.parts.find((p) => p.symbol.endsWith('-BOK-L'))!;
    const wdGrooved = resGrooved.parts.find((p) => p.symbol.endsWith('-WD'))!;
    const wgGrooved = resGrooved.parts.find((p) => p.symbol.endsWith('-WG'))!;
    expect(sideGrooved.groove).toEqual({
      face: 'FRONT',
      axis: 'LENGTH',
      offsetFromEdgeMm: 16,
      widthMm: 5,
      depthMm: 8,
    });
    expect(wdGrooved.groove?.depthMm).toBe(8);
    expect(wgGrooved.groove?.offsetFromEdgeMm).toBe(16);
  });

  it('populates Viyar SKUs, BelViso milling profiles, custom decors, and actual sheet estimates', () => {
    const customViyar: MaterialDecorSpec = {
      id: 'CUSTOM_VIYAR_SMALL_SHEET',
      name: 'Płyta testowa Viyar 2000×1000',
      hexColor: '#CCCCCC',
      hasWoodGrain: false,
      brand: 'Viyar Custom',
      viyarArticleCode: 'VY-TEST-2000',
      viyarEdgeArticleCode: 'VY-EDGE-2000',
      sheetLengthMm: 2000,
      sheetWidthMm: 1000,
      isCustom: true,
    };

    const mod = createDefaultModule('BASE_DOORS', []);
    mod.widthMm = 600;
    mod.heightMm = 760;
    mod.frontDecorId = 'VIYAR_BELVISO_JPULL_CASHMERE';
    mod.corpusDecorId = 'CUSTOM_VIYAR_SMALL_SHEET';

    const proj = makeTestProject([mod]);
    proj.customDecors = [customViyar];
    proj.globalJoinery.frontThicknessMm = 19;
    proj.globalJoinery.frontEdgeMm = 0;

    const res = calculateProjectCutlist(proj);
    const front = res.parts.find((p) => p.symbol.endsWith('-F1'))!;
    expect(front.viyarArticleCode).toBe('BV-JPULL-U702-19');
    expect(front.frontMillingProfile).toBe('BELVISO_JPULL');
    expect(front.sheetSizeLabel).toBe('2750×1830');

    const corpusSummary = res.materialSummaries.find(
      (s) => s.decorId === 'CUSTOM_VIYAR_SMALL_SHEET'
    )!;
    expect(corpusSummary).toBeDefined();
    expect(corpusSummary.viyarArticleCode).toBe('VY-TEST-2000');
    expect(corpusSummary.sheetLengthMm).toBe(2000);
    expect(corpusSummary.sheetWidthMm).toBe(1000);
    expect(corpusSummary.estimatedSheets2800x2070).toBe(
      Math.ceil((corpusSummary.netAreaM2 * 1.18) / 2.0)
    );
  });

  it('enforces zero-carcass invariant on built-in dishwasher (BASE_DISHWASHER)', () => {
    const dw = createDefaultModule('BASE_DISHWASHER', []);
    dw.widthMm = 600;
    dw.heightMm = 760;
    dw.trims.includePlinthBoard = true;
    dw.trims.plinthHeightMm = 100;

    const res = calculateProjectCutlist(makeTestProject([dw]));
    const corpusParts = res.parts.filter((p) => p.category === 'CORPUS');
    const hdfParts = res.parts.filter((p) => p.category === 'HDF');
    const frontParts = res.parts.filter((p) => p.category === 'FRONT');

    expect(corpusParts).toHaveLength(0);
    expect(hdfParts).toHaveLength(0);
    expect(frontParts).toHaveLength(2);
    expect(frontParts.some((p) => p.symbol.endsWith('-F-ZM'))).toBe(true);
    expect(frontParts.some((p) => p.symbol.endsWith('-COK'))).toBe(true);
    expect(frontParts[0].hingeDrilling).toBeUndefined();
  });

  it('computes SYSTEM_16MM (Tandembox) vs WOODEN_BOX drawers, Gola L/C, and DROP_FRONT_WALL', () => {
    const modSys = createDefaultModule('BASE_DRAWERS', []);
    modSys.widthMm = 800;
    modSys.heightMm = 760;
    modSys.handleSystem = 'GOLA_L_C';
    modSys.drawers = {
      count: 3,
      customHeightsRatioOrMm: [1, 2, 2],
      construction: 'SYSTEM_16MM',
      nominalRunnerLengthMm: 500,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: true,
    };

    const resSys = calculateProjectCutlist(makeTestProject([modSys]));
    const sysBottom = resSys.parts.find((p) => p.symbol.endsWith('-SZ1-DNO'))!;
    const sysBack = resSys.parts.find((p) => p.symbol.endsWith('-SZ1-TYL'))!;
    expect(sysBottom.thicknessMm).toBe(16);
    expect(sysBottom.lengthFinishedMm).toBe(764 - 75);
    expect(sysBottom.widthFinishedMm).toBe(500 - 24);
    expect(sysBack.thicknessMm).toBe(16);
    expect(sysBack.lengthFinishedMm).toBe(764 - 87);

    const drawerFronts = resSys.parts.filter((p) => p.symbol.includes('-FSZ'));
    expect(drawerFronts).toHaveLength(3);
    const frontHeightSum = drawerFronts.reduce(
      (s, p) => s + p.lengthFinishedMm,
      0
    );
    expect(Math.round(frontHeightSum * 10) / 10).toBe(682);
    expect(drawerFronts[0].notes).toContain('Ciągłość słoja');
    expect(
      resSys.hardware.some((h) => h.category === 'PROFILE_GOLA' && h.name.includes('Gola L'))
    ).toBe(true);
    expect(
      resSys.hardware.some((h) => h.category === 'PROFILE_GOLA' && h.name.includes('Gola C'))
    ).toBe(true);

    const modWood = createDefaultModule('BASE_DRAWERS', []);
    modWood.drawers = {
      count: 2,
      construction: 'WOODEN_BOX',
      nominalRunnerLengthMm: 450,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: false,
    };
    const resWood = calculateProjectCutlist(makeTestProject([modWood]));
    expect(resWood.parts.some((p) => p.symbol.endsWith('-SZ1-BOK') && p.quantity === 2)).toBe(
      true
    );
    expect(resWood.parts.some((p) => p.symbol.endsWith('-SZ1-PRZ'))).toBe(true);
    expect(resWood.parts.some((p) => p.symbol.endsWith('-SZ1-TYL'))).toBe(true);
    expect(
      resWood.parts.some((p) => p.symbol.endsWith('-SZ1-HDF') && p.category === 'HDF')
    ).toBe(true);

    const modHf = createDefaultModule('WALL_FLAP_BIFOLD', []);
    modHf.heightMm = 760;
    modHf.handleSystem = 'DROP_FRONT_WALL';
    modHf.dropFrontWallMm = 18;
    const resHf = calculateProjectCutlist(makeTestProject([modHf]));
    const hf1 = resHf.parts.find((p) => p.symbol.endsWith('-F-HF1'))!;
    const hf2 = resHf.parts.find((p) => p.symbol.endsWith('-F-HF2'))!;
    expect(hf1.hingeDrilling?.mountingSide).toBe('TOP');
    expect(hf2.lengthFinishedMm - hf1.lengthFinishedMm).toBe(18);
  });

  it('supports all 6 Viyar.pl drawer runner brands, automatic NL clamping, and DRAWER_RUNNER_TOO_DEEP error', () => {
    expect(getDrawerRunnerPreset('HETTICH_AVANTECH_YOU').systemBottomDeductionMm).toBe(51);
    expect(getDrawerRunnerPreset('HETTICH_AVANTECH_YOU').systemBackDeductionMm).toBe(63);
    expect(resolveFittedRunnerLengthMm(500, 465, true)).toBe(450);
    expect(resolveFittedRunnerLengthMm(500, 430, true)).toBe(400);
    expect(resolveFittedRunnerLengthMm(500, 430, false)).toBe(500);

    // 1. Hettich AvanTech YOU (-51/-63)
    const modHettich = createDefaultModule('BASE_DRAWERS', []);
    modHettich.widthMm = 800; // innerW = 764
    modHettich.drawers = {
      count: 2,
      construction: 'SYSTEM_16MM',
      runnerBrand: 'HETTICH_AVANTECH_YOU',
      nominalRunnerLengthMm: 500,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: false,
      autoFitRunnerLength: true,
    };
    const resHet = calculateProjectCutlist(makeTestProject([modHettich]));
    const hetBottom = resHet.parts.find((p) => p.symbol.endsWith('-SZ1-DNO'))!;
    const hetBack = resHet.parts.find((p) => p.symbol.endsWith('-SZ1-TYL'))!;
    expect(hetBottom.lengthFinishedMm).toBe(764 - 51);
    expect(hetBack.lengthFinishedMm).toBe(764 - 63);
    expect(
      resHet.hardware.some((h) => h.name.includes('Hettich AvanTech YOU'))
    ).toBe(true);

    // 2. Blum MOVENTO wooden box (LW - 42 mm inner span + T51.1700 couplings)
    const modMov = createDefaultModule('BASE_DRAWERS', []);
    modMov.widthMm = 800; // innerW = 764 -> inner front/back = 764 - 42 = 722
    modMov.depthMm = 430; // shallow! autoFit clamps NL=500 -> 400
    modMov.drawers = {
      count: 2,
      construction: 'WOODEN_BOX',
      runnerBrand: 'BLUM_MOVENTO_WOOD',
      nominalRunnerLengthMm: 500,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: false,
      autoFitRunnerLength: true,
    };
    const resMov = calculateProjectCutlist(makeTestProject([modMov]));
    const movBack = resMov.parts.find((p) => p.symbol.endsWith('-SZ1-TYL'))!;
    const movSide = resMov.parts.find((p) => p.symbol.endsWith('-SZ1-BOK'))!;
    expect(movBack.lengthFinishedMm).toBe(764 - 42);
    expect(movSide.lengthFinishedMm).toBe(400 - 10); // auto-clamped to NL=400!
    expect(resMov.hardware.some((h) => h.name.includes('T51.1700'))).toBe(true);
    expect(
      resMov.warnings.filter((w) => w.code === 'DRAWER_RUNNER_TOO_DEEP')
    ).toHaveLength(0);

    // 3. Disabling autoFit with NL=500 in 430 mm shallow cabinet triggers DRAWER_RUNNER_TOO_DEEP!
    modMov.drawers.autoFitRunnerLength = false;
    const resTooDeep = calculateProjectCutlist(makeTestProject([modMov]));
    expect(
      resTooDeep.warnings.some((w) => w.code === 'DRAWER_RUNNER_TOO_DEEP')
    ).toBe(true);
  });

  it('implements all 13 new V3 KitchenModuleKinds with specialized boards and Viyar hardware', () => {
    const ind = createDefaultModule('BASE_INDUCTION_DRAWERS', []);
    ind.xMm = 200;
    const cargoBase = createDefaultModule('BASE_CARGO', [ind]);
    cargoBase.xMm = 0;
    const magic = createDefaultModule('BASE_CORNER_MAGIC', [cargoBase, ind]);
    magic.xMm = 1000;
    const waste = createDefaultModule('BASE_WASTE_SORTER', [cargoBase, ind, magic]);
    waste.xMm = 2050;
    const wine = createDefaultModule('BASE_OPEN_WINE', [cargoBase, ind, magic, waste]);
    wine.xMm = 2650;
    const island = createDefaultModule('BASE_ISLAND', [cargoBase, ind, magic, waste, wine]);
    island.xMm = 0;
    island.zMm = 1400;

    const wallCargo = createDefaultModule('WALL_CARGO', []);
    wallCargo.xMm = 0;
    const hood = createDefaultModule('WALL_HOOD_INSERT', [wallCargo]);
    hood.xMm = 200;
    const dryer = createDefaultModule('WALL_DISH_DRYER', [wallCargo, hood]);
    dryer.xMm = 1000;
    const wallL = createDefaultModule('WALL_CORNER_L', [wallCargo, hood, dryer]);
    wallL.xMm = 1800;
    const diag45 = createDefaultModule('WALL_CORNER_DIAG45', []);
    diag45.xMm = 2400;
    const vitrine = createDefaultModule('WALL_VITRINE_GLASS', []);
    vitrine.xMm = 3000;
    const mezz = createDefaultModule('WALL_MEZZANINE', []);
    mezz.xMm = 200;

    const res = calculateProjectCutlist(
      makeTestProject([
        cargoBase,
        ind,
        magic,
        waste,
        wine,
        island,
        wallCargo,
        hood,
        dryer,
        wallL,
        diag45,
        vitrine,
        mezz,
      ])
    );

    // Thermal shield shelf on BASE_INDUCTION_DRAWERS
    expect(res.parts.some((p) => p.symbol.endsWith('-OSL-IND'))).toBe(true);
    // Visible furniture back panel on BASE_ISLAND (no HDF)
    expect(
      res.parts.some((p) => p.moduleId === island.id && p.symbol.endsWith('-PL-WYS'))
    ).toBe(true);
    expect(
      res.parts.filter((p) => p.moduleId === island.id && p.category === 'HDF')
    ).toHaveLength(0);
    // Open wine rack has 0 doors
    expect(
      res.parts.filter((p) => p.moduleId === wine.id && p.category === 'FRONT' && !p.symbol.endsWith('-COK'))
    ).toHaveLength(0);
    // Raised hood shelf on WALL_HOOD_INSERT
    expect(res.parts.some((p) => p.symbol.endsWith('-WD-OKAP'))).toBe(true);
    // Open vented bottom rails on WALL_DISH_DRYER (no solid WD!)
    expect(res.parts.some((p) => p.symbol.endsWith('-LD-OC'))).toBe(true);
    expect(
      res.parts.some((p) => p.moduleId === dryer.id && p.symbol.endsWith('-WD'))
    ).toBe(false);
    // Exact 45° diagonal front width Math.hypot(600-330, 600-330) - 4 = 377.8 mm + +45° hinges
    const diagFront = res.parts.find((p) => p.symbol.endsWith('-F-D45'))!;
    expect(diagFront.widthFinishedMm).toBe(
      Math.round((Math.hypot(600 - 330, 600 - 330) - 4) * 10) / 10
    );
    expect(res.hardware.some((h) => h.name.includes('+45°'))).toBe(true);
    // Vitrine glass door + glass shelves
    expect(res.parts.some((p) => p.symbol.endsWith('-F-WIT') && p.category === 'GLASS_MIRROR')).toBe(true);
    expect(res.parts.some((p) => p.symbol.endsWith('-POL-SZK') && p.category === 'GLASS_MIRROR')).toBe(true);
    // Cargo hardware generated across BASE_CARGO, WALL_CARGO, BASE_CORNER_MAGIC, BASE_WASTE_SORTER
    expect(res.hardware.filter((h) => h.category === 'CARGO_BASKET').length).toBeGreaterThanOrEqual(4);
    // Mezzanine flap lift
    expect(res.parts.some((p) => p.symbol.endsWith('-F-ANT'))).toBe(true);
  });

  it('computes HPL Countertops with ViyarPro EUROJOINT_CNC (+10 mm male allowance), MITER_45_CNC, K-TOP 8 mm, and INLINE_SPLICE > 4100 mm', () => {
    expect(COUNTERTOP_CATALOG).toHaveLength(6);
    expect(getCountertopMaterialSpec('COMPACT_HPL_12_FENIX_BLACK').thicknessMm).toBe(12);
    expect(DEFAULT_COUNTERTOP_CONFIG.eurojointInsetMm).toBe(10);

    // L-kitchen: Main run (0°) 0..2400 mm + Side run (-90°) at x=1840, z=600..1800 mm (outer Z = 1800)
    const cab1 = createDefaultModule('BASE_DOORS', []);
    cab1.xMm = 0;
    cab1.widthMm = 1500;
    const cabL = createDefaultModule('BASE_CORNER_L', [cab1]);
    cabL.xMm = 1500;
    cabL.widthMm = 900;
    cabL.secondaryWidthMm = 900;
    const cabSide = createDefaultModule('BASE_DOORS', [cab1, cabL]);
    cabSide.xMm = 1840;
    cabSide.zMm = 900;
    cabSide.rotationDeg = -90;
    cabSide.widthMm = 900; // ends at z = 1800

    const projEuro = makeTestProject([cab1, cabL, cabSide]);
    projEuro.countertopConfig = {
      enabled: true,
      materialId: 'EGGER_HPL_38_OAK_HALIFAX',
      frontOverhangMm: 35,
      islandBarOverhangMm: 280,
      cornerJointMode: 'EUROJOINT_CNC',
      eurojointInsetMm: 10,
      jointDirection: 'MAIN_THROUGH',
    };

    const resEuro = computeCountertopSegments(projEuro);
    expect(resEuro.segments).toHaveLength(2);
    const mainSeg = resEuro.segments.find((s) => s.rotationDeg === 0)!;
    const sideSeg = resEuro.segments.find((s) => s.rotationDeg === -90)!;
    // Main female through-slab = 2400 mm; Side male docking slab = (1800 - 600) + 10 = 1210 mm!
    expect(mainSeg.lengthMm).toBe(2400);
    expect(sideSeg.lengthMm).toBe(1210);
    expect(mainSeg.cutouts.some((c) => c.jointRole === 'FEMALE_POCKET' && c.connectorBoltDepthMm === 22)).toBe(true);
    expect(sideSeg.cutouts.some((c) => c.jointRole === 'MALE_TONGUE' && c.connectorBoltDepthMm === 22)).toBe(true);
    expect(resEuro.hardware.some((h) => h.category === 'COUNTERTOP_JOINT' && h.name.includes('L=150 mm'))).toBe(true);

    // Compact HPL 12 mm switches connector bolts to Italiana Ferramenta K-TOP (8 mm depth, NEVER 22 mm!)
    projEuro.countertopConfig.materialId = 'COMPACT_HPL_12_FENIX_BLACK';
    const resCompact = computeCountertopSegments(projEuro);
    const sideCompact = resCompact.segments.find((s) => s.rotationDeg === -90)!;
    // Compact HPL slabDepth = 650 mm -> side male length = (1800 - 650) + 10 = 1160 mm!
    expect(sideCompact.lengthMm).toBe(1160);
    expect(sideCompact.cutouts.some((c) => c.connectorBoltDepthMm === 8)).toBe(true);
    expect(resCompact.hardware.some((h) => h.name.includes('K-TOP'))).toBe(true);

    // MITER_45_CNC: both corner slabs run all the way to the outer corner with 45° bevel (`depth * sqrt(2)`)!
    projEuro.countertopConfig.materialId = 'EGGER_HPL_38_OAK_HALIFAX';
    projEuro.countertopConfig.cornerJointMode = 'MITER_45_CNC';
    const resMiter = computeCountertopSegments(projEuro);
    const mainMiter = resMiter.segments.find((s) => s.rotationDeg === 0)!;
    const sideMiter = resMiter.segments.find((s) => s.rotationDeg === -90)!;
    expect(mainMiter.lengthMm).toBe(2400);
    expect(sideMiter.lengthMm).toBe(1800);
    expect(mainMiter.bevel?.bevelAngleDeg).toBe(45);
    expect(sideMiter.bevel?.slopedEdgeLengthMm).toBe(
      Math.round(sideMiter.depthMm * Math.SQRT2 * 10) / 10
    );
    expect(mainMiter.cutouts.some((c) => c.jointRole === 'MITER_45_RIGHT')).toBe(true);

    // Auto-split straight run > 4100 mm into 2 slabs with INLINE_SPLICE
    const longA = createDefaultModule('BASE_DOORS', []);
    longA.xMm = 0;
    longA.widthMm = 2400;
    const longB = createDefaultModule('BASE_DOORS', [longA]);
    longB.xMm = 2400;
    longB.widthMm = 2200; // total 4600 mm > 4100 mm
    const resLong = computeCountertopSegments(makeTestProject([longA, longB]));
    expect(resLong.segments).toHaveLength(2);
    expect(resLong.segments.every((s) => s.lengthMm <= 4100)).toBe(true);
    expect(resLong.segments[0].cutouts.some((c) => c.jointRole === 'INLINE_SPLICE')).toBe(true);
  });

  it('validates cooktop CNC cutouts, FLUSH_COOKTOP_NEEDS_COMPACT_HPL, and COUNTERTOP_CUTOUT_TOO_CLOSE', () => {
    const indOnly = createDefaultModule('BASE_INDUCTION_DRAWERS', []);
    indOnly.widthMm = 800; // standalone 800 mm slab with 750 mm cutout -> 25 mm < 50 mm edge bridge!
    indOnly.cooktop = { kind: 'INDUCTION_80', mountMode: 'FLUSH_RECESSED' };

    const proj38 = makeTestProject([indOnly]);
    proj38.countertopConfig = {
      ...DEFAULT_COUNTERTOP_CONFIG,
      materialId: 'EGGER_HPL_38_OAK_HALIFAX',
    };
    const resWarn = calculateProjectCutlist(proj38);
    expect(
      resWarn.warnings.some((w) => w.code === 'FLUSH_COOKTOP_NEEDS_COMPACT_HPL')
    ).toBe(true);
    expect(
      resWarn.warnings.some((w) => w.code === 'COUNTERTOP_CUTOUT_TOO_CLOSE')
    ).toBe(true);

    // Add flanking cabinets + switch to 12 mm Compact HPL -> BOTH warnings clear!
    const leftCargo = createDefaultModule('BASE_CARGO', [indOnly]);
    leftCargo.xMm = 0;
    indOnly.xMm = 200;
    const rightCab = createDefaultModule('BASE_DOORS', [leftCargo, indOnly]);
    rightCab.xMm = 1000;

    const proj12 = makeTestProject([leftCargo, indOnly, rightCab]);
    proj12.countertopConfig = {
      ...DEFAULT_COUNTERTOP_CONFIG,
      materialId: 'COMPACT_HPL_12_FENIX_BLACK',
    };
    const resClean = calculateProjectCutlist(proj12);
    expect(
      resClean.warnings.filter(
        (w) =>
          w.code === 'FLUSH_COOKTOP_NEEDS_COMPACT_HPL' ||
          w.code === 'COUNTERTOP_CUTOUT_TOO_CLOSE'
      )
    ).toHaveLength(0);
  });

  it('computes attic side & back slope trigonometry, 1000 mm default knee wall, shortened shelves, and 2-piece HDF back', () => {
    const atticDefault = createDefaultModule('WARDROBE_ATTIC_SLOPED', []);
    // R24: Default attic knee wall MUST be 1000 mm (100 cm)
    expect(atticDefault.atticSlope?.leftKneeHeightMm).toBe(1000);
    expect(atticDefault.atticSlope?.rightKneeHeightMm).toBe(1000);
    expect(atticDefault.atticSlope?.backKneeHeightMm).toBe(1000);

    const attic = createDefaultModule('WARDROBE_ATTIC_SLOPED', []);
    attic.widthMm = 1800;
    attic.heightMm = 2480;
    attic.depthMm = 620;
    attic.doorCount = 2;
    attic.hingeSide = 'RIGHT';
    attic.trims.plinthHeightMm = 80;
    attic.atticSlope = {
      sideSlopeMode: 'LEFT',
      leftKneeHeightMm: 1000,
      leftSlopeRunMm: 900,
      rightKneeHeightMm: 1000,
      rightSlopeRunMm: 0,
      corpusUnderSlopeMode: 'SLOPED_TOP',
      kneeZoneLowDrawersCount: 0,
      kneeZoneHeightMm: 850,
      hasBackSlope: true,
      backKneeHeightMm: 1280,
      topDepthMm: 300,
    };

    const res = calculateProjectCutlist(makeTestProject([attic]));

    const front1 = res.parts.find((p) => p.symbol.endsWith('-F1'))!;
    expect(front1.bevel).toBeDefined();
    expect(front1.bevel!.shape).toBe('TRAPEZOID_TOP');
    expect(front1.bevel!.heightRightMm).toBeGreaterThan(front1.bevel!.heightLeftMm);
    const rise = front1.bevel!.heightRightMm - front1.bevel!.heightLeftMm;
    const expectedAngle =
      Math.round((Math.atan2(rise, front1.widthFinishedMm) * 1800) / Math.PI) / 10;
    const expectedHyp =
      Math.round(Math.hypot(front1.widthFinishedMm, rise) * 10) / 10;
    expect(front1.bevel!.bevelAngleDeg).toBe(expectedAngle);
    expect(front1.bevel!.slopedEdgeLengthMm).toBe(expectedHyp);
    expect(front1.lengthFinishedMm).toBe(front1.bevel!.heightRightMm);

    const rightSide = res.parts.find((p) => p.symbol.endsWith('-BOK-P'))!;
    expect(rightSide.bevel).toBeDefined();
    expect(rightSide.bevel!.shape).toBe('BACK_SLOPE_TRAPEZOID');
    expect(rightSide.bevel!.depthBottomMm).toBe(620);
    expect(rightSide.bevel!.depthTopMm).toBe(300);

    const sec3Shelves = res.parts.filter((p) => p.symbol.includes('-S3-POL'));
    expect(sec3Shelves.length).toBeGreaterThan(1);
    const deepestShelf = Math.max(...sec3Shelves.map((s) => s.widthFinishedMm));
    const shallowestShelf = Math.min(...sec3Shelves.map((s) => s.widthFinishedMm));
    expect(shallowestShelf).toBeLessThan(deepestShelf);

    const hdfParts = res.parts.filter((p) => p.category === 'HDF');
    expect(hdfParts.some((p) => p.symbol.endsWith('-HDF-DOL'))).toBe(true);
    expect(hdfParts.some((p) => p.symbol.endsWith('-HDF-SKOS'))).toBe(true);
  });

  it('detects 3D SLOPE_DOOR_COLLISION and clears warning when hingeSide is flipped', () => {
    const attic = createDefaultModule('WARDROBE_ATTIC_SLOPED', []);
    attic.widthMm = 1800;
    attic.heightMm = 2480;
    attic.doorCount = 2;
    attic.atticSlope = {
      sideSlopeMode: 'LEFT',
      leftKneeHeightMm: 1000,
      leftSlopeRunMm: 1000,
      rightKneeHeightMm: 1000,
      rightSlopeRunMm: 0,
      corpusUnderSlopeMode: 'SLOPED_TOP',
      kneeZoneLowDrawersCount: 0,
      kneeZoneHeightMm: 800,
      hasBackSlope: false,
      backKneeHeightMm: 1400,
      topDepthMm: 350,
    };

    attic.hingeSide = 'LEFT';
    const resCollide = calculateProjectCutlist(makeTestProject([attic]));
    const collisionWarnings = resCollide.warnings.filter(
      (w) => w.code === 'SLOPE_DOOR_COLLISION'
    );
    expect(collisionWarnings.length).toBeGreaterThan(0);
    expect(collisionWarnings[0].recommendation).toContain('PRAWĄ');

    const f1Collide = resCollide.parts.find((p) => p.symbol.endsWith('-F1'))!;
    const maxCupOffset = Math.max(
      ...f1Collide.hingeDrilling!.cupOffsetsFromBottomMm
    );
    expect(maxCupOffset).toBeLessThan(f1Collide.bevel!.heightLeftMm);
    expect(
      resCollide.warnings.some((w) => w.code === 'HINGE_ON_SLOPE')
    ).toBe(true);

    attic.hingeSide = 'RIGHT';
    const resSafe = calculateProjectCutlist(makeTestProject([attic]));
    expect(
      resSafe.warnings.filter((w) => w.code === 'SLOPE_DOOR_COLLISION')
    ).toHaveLength(0);
    expect(
      resSafe.warnings.filter((w) => w.code === 'HINGE_ON_SLOPE')
    ).toHaveLength(0);
  });

  it('computes Starke 95 mm vs Hettich TopLine L 18 mm sliding setback, SLIDING_DEPTH_TOO_SHALLOW, and SLIDING_DRAWER_DEAD_ZONE', () => {
    expect(getSlidingTrackPreset('STARKE_SLIM').defaultTrackZoneDepthMm).toBe(95);
    expect(getSlidingTrackPreset('HETTICH_TOPLINE_L').defaultTrackZoneDepthMm).toBe(18);
    expect(computeSlidingTrackZoneDepthMm({ ...createDefaultModule('WARDROBE_SLIDING').slidingSystem!, trackZoneDepthMm: undefined, systemBrand: 'STARKE_SLIM' })).toBe(95);
    expect(computeSlidingTrackZoneDepthMm({ ...createDefaultModule('WARDROBE_SLIDING').slidingSystem!, trackZoneDepthMm: undefined, systemBrand: 'HETTICH_TOPLINE_L' })).toBe(18);

    // Pure overlap formula check
    const geom = calculateSlidingSystemGeometry(2000, 2400, {
      doorCount: 3,
      handleOverlapWidthMm: 28,
      trackHeightDeductionMm: 40,
      stileWidthDeductionMm: 36,
      muntinGapMm: 8,
      fields: [
        { id: 'f1', heightRatio: 0.25, materialType: 'BOARD_18', decorId: 'OAK_HALIFAX' },
        { id: 'f2', heightRatio: 0.5, materialType: 'MIRROR_4', decorId: 'MIRROR_SILVER' },
        { id: 'f3', heightRatio: 0.25, materialType: 'LACOBEL_4', decorId: 'LACOBEL_WHITE' },
      ],
    });
    expect(geom.leafOuterWidthMm).toBe(685.3);
    expect(geom.leafOuterHeightMm).toBe(2360);
    expect(geom.fillWidthMm).toBe(649.3);

    // 1. Starke Slim 95 mm setback + complete Viyar hardware
    const slidingMod = createDefaultModule('WARDROBE_SLIDING', []);
    slidingMod.depthMm = 650;
    const resStarke = calculateProjectCutlist(makeTestProject([slidingMod]));
    const dividerStarke = resStarke.parts.find((p) => p.symbol.endsWith('-PRZEG'))!;
    expect(dividerStarke.widthFinishedMm).toBe(650 - 95); // exact 95 mm Starke setback!
    expect(resStarke.hardware.some((h) => h.name.includes('Szyna górna dwutorowa'))).toBe(true);
    expect(resStarke.hardware.some((h) => h.name.includes('Amortyzator cichego domyku'))).toBe(true);
    expect(
      resStarke.warnings.filter(
        (w) => w.code === 'SLIDING_DRAWER_DEAD_ZONE' || w.code === 'SLIDING_DEPTH_TOO_SHALLOW'
      )
    ).toHaveLength(0);

    // 2. Shallow wardrobe < 450 mm triggers SLIDING_DEPTH_TOO_SHALLOW
    slidingMod.depthMm = 420;
    const resShallow = calculateProjectCutlist(makeTestProject([slidingMod]));
    expect(
      resShallow.warnings.some((w) => w.code === 'SLIDING_DEPTH_TOO_SHALLOW')
    ).toBe(true);

    // 3. 2-door wardrobe with internal drawers in the CENTER of 3 sections triggers SLIDING_DRAWER_DEAD_ZONE!
    const deadZoneMod = createDefaultModule('WARDROBE_SLIDING', []);
    deadZoneMod.widthMm = 2100;
    deadZoneMod.depthMm = 650;
    deadZoneMod.slidingSystem!.doorCount = 2;
    deadZoneMod.wardrobeSections = [
      { id: 's1', shelfCount: 4, hasHangingRod: false, internalDrawersCount: 0, hingeSpacerWidthMm: 0 },
      { id: 's2', shelfCount: 1, hasHangingRod: false, internalDrawersCount: 3, hingeSpacerWidthMm: 25 },
      { id: 's3', shelfCount: 4, hasHangingRod: false, internalDrawersCount: 0, hingeSpacerWidthMm: 0 },
    ];
    const resDead = calculateProjectCutlist(makeTestProject([deadZoneMod]));
    expect(
      resDead.warnings.some((w) => w.code === 'SLIDING_DRAWER_DEAD_ZONE')
    ).toBe(true);

    // Switching to 3 doors opens the middle bay cleanly (with 25 mm spacer -> 0 dead zone!)
    deadZoneMod.slidingSystem!.doorCount = 3;
    deadZoneMod.wardrobeSections[1].hingeSpacerWidthMm = 40;
    const resFixed = calculateProjectCutlist(makeTestProject([deadZoneMod]));
    expect(
      resFixed.warnings.filter((w) => w.code === 'SLIDING_DRAWER_DEAD_ZONE')
    ).toHaveLength(0);
  });

  it('enforces Ø35mm cup count thresholds and internal drawer hinge spacer strips', () => {
    expect(getStandardHingeCupCount(716)).toBe(2);
    expect(getStandardHingeCupCount(900)).toBe(2);
    expect(getStandardHingeCupCount(901)).toBe(3);
    expect(getStandardHingeCupCount(1600)).toBe(3);
    expect(getStandardHingeCupCount(1601)).toBe(4);
    expect(getStandardHingeCupCount(2000)).toBe(4);
    expect(getStandardHingeCupCount(2001)).toBe(5);
    expect(getStandardHingeCupCount(2420)).toBe(5);

    const drill = calculateDoorHingeDrilling({
      doorHeightMm: 2200,
      doorWidthMm: 500,
      mountingSide: 'LEFT',
    });
    expect(drill.drilling.cupCount).toBe(5);
    expect(drill.drilling.cupOffsetsFromBottomMm).toHaveLength(5);
    expect(drill.drilling.cupOffsetsFromBottomMm[0]).toBe(100);
    expect(drill.drilling.cupOffsetsFromBottomMm[4]).toBe(2100);

    const ward = createDefaultModule('WARDROBE_HINGED', []);
    ward.topLoftHeightMm = 450;
    const resOk = calculateProjectCutlist(makeTestProject([ward]));
    expect(
      resOk.parts.some((p) => p.partName.includes('Listwa dystansowa pod zawiasy'))
    ).toBe(true);
    expect(resOk.parts.some((p) => p.symbol.includes('-FP'))).toBe(true);

    ward.wardrobeSections![0].hingeSpacerWidthMm = 10;
    const resWarn = calculateProjectCutlist(makeTestProject([ward]));
    expect(
      resWarn.warnings.some((w) => w.code === 'DRAWER_HINGE_CONFLICT')
    ).toBe(true);
  });

  it('solves attic roof slope from LINIA H=140cm and LINIA H=220cm blueprint lines (1000 mm = 100 cm knee wall + override)', () => {
    // R24 exact house attic profile: d1=400 (H=1400), d2=1200 (H=2200) -> 1000 mm (100 cm) knee wall at 45.0°
    const solvedHouse = solveAtticSlopeFromBlueprintLines(
      {
        enabled: true,
        slopeSide: 'LEFT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 400,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1200,
      },
      2550
    );
    expect(solvedHouse.kneeWallHeightMm).toBe(1000);
    expect(solvedHouse.slopeAngleDeg).toBe(45);
    expect(solvedHouse.slopeRunMm).toBe(1550);

    // Explicit kneeWallOverrideMm respected
    const solvedOverride = solveAtticSlopeFromBlueprintLines(
      {
        enabled: true,
        slopeSide: 'RIGHT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 450,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1250,
        kneeWallOverrideMm: 1000,
      },
      2600
    );
    expect(solvedOverride.kneeWallHeightMm).toBe(1000);
    expect(solvedOverride.slopeRunMm).toBe(1600);
  });

  it('creates all 10 RoomFixtureKinds and detects FIXTURE_COLLISION, WASHER_CLEARANCE_LOW, and WINDOW_BLOCKED', () => {
    const allFixtureKinds: RoomFixtureKind[] = [
      'FRIDGE_FREESTANDING',
      'WASHING_MACHINE',
      'TUMBLE_DRYER',
      'TV_SCREEN',
      'DISHWASHER_STANDALONE',
      'RANGE_COOKER_HOOD',
      'WINDOW_SILL',
      'ROOM_DOOR',
      'PLUMBING_STACK',
      'RADIATOR',
    ];

    const fixtures = allFixtureKinds.map((k) => createDefaultFixture(k, []));
    expect(fixtures).toHaveLength(10);

    const stack = createDefaultFixture('PLUMBING_STACK');
    const baseCab = createDefaultModule('BASE_DOORS', []);
    baseCab.xMm = 100;
    baseCab.zMm = 0;
    baseCab.widthMm = 600;
    stack.xMm = 0;
    stack.zMm = 0;

    const projCol = makeTestProject([baseCab]);
    projCol.fixtures = [stack];
    expect(
      calculateProjectCutlist(projCol).warnings.some(
        (w) => w.code === 'FIXTURE_COLLISION' && w.fixtureId === stack.id
      )
    ).toBe(true);

    baseCab.xMm = 200;
    expect(
      calculateProjectCutlist(projCol).warnings.some(
        (w) => w.code === 'FIXTURE_COLLISION'
      )
    ).toBe(false);

    const washer = createDefaultFixture('WASHING_MACHINE');
    washer.xMm = 0;
    washer.zMm = 0;
    baseCab.xMm = 605;
    const projWasher = makeTestProject([baseCab]);
    projWasher.fixtures = [washer];
    expect(
      calculateProjectCutlist(projWasher).warnings.some(
        (w) => w.code === 'WASHER_CLEARANCE_LOW'
      )
    ).toBe(true);

    baseCab.xMm = 615;
    expect(
      calculateProjectCutlist(projWasher).warnings.some(
        (w) => w.code === 'WASHER_CLEARANCE_LOW'
      )
    ).toBe(false);

    const win = createDefaultFixture('WINDOW_SILL');
    win.xMm = 500;
    win.zMm = 0;
    win.yMm = 900;

    baseCab.xMm = 600;
    baseCab.zMm = 0;
    const projWinSafe = makeTestProject([baseCab]);
    projWinSafe.fixtures = [win];
    expect(
      calculateProjectCutlist(projWinSafe).warnings.some(
        (w) => w.code === 'WINDOW_BLOCKED'
      )
    ).toBe(false);

    const tallCol = createDefaultModule('TALL_FRIDGE', []);
    tallCol.xMm = 600;
    tallCol.zMm = 0;
    const projWinBlocked = makeTestProject([tallCol]);
    projWinBlocked.fixtures = [win];
    expect(
      calculateProjectCutlist(projWinBlocked).warnings.some(
        (w) => w.code === 'WINDOW_BLOCKED' && w.fixtureId === win.id
      )
    ).toBe(true);
  });

  it('generates valid parts for all 29 ModuleKinds and guarantees ZERO warnings on all 4 V3 house-plan showcase presets', () => {
    const allKinds: ModuleKind[] = [
      'BASE_DOORS',
      'BASE_DRAWERS',
      'BASE_INDUCTION_DRAWERS',
      'BASE_CARGO',
      'BASE_SINK',
      'BASE_DISHWASHER',
      'BASE_OVEN',
      'BASE_CORNER_BLIND',
      'BASE_CORNER_L',
      'BASE_CORNER_MAGIC',
      'BASE_WASTE_SORTER',
      'BASE_OPEN_WINE',
      'BASE_ISLAND',
      'WALL_DOORS',
      'WALL_FLAP_SINGLE',
      'WALL_FLAP_BIFOLD',
      'WALL_CARGO',
      'WALL_HOOD_INSERT',
      'WALL_DISH_DRYER',
      'WALL_CORNER_L',
      'WALL_CORNER_DIAG45',
      'WALL_VITRINE_GLASS',
      'WALL_MEZZANINE',
      'TALL_FRIDGE',
      'TALL_OVEN_MICRO',
      'TALL_PANTRY',
      'WARDROBE_HINGED',
      'WARDROBE_SLIDING',
      'WARDROBE_ATTIC_SLOPED',
    ];

    const created: CabinetModule[] = [];
    for (const kind of allKinds) {
      const m = createDefaultModule(kind, created);
      created.push(m);
    }

    const fullCalc = calculateProjectCutlist(makeTestProject(created));
    expect(fullCalc.parts.length).toBeGreaterThan(130);
    expect(fullCalc.hardware.length).toBeGreaterThan(15);
    expect(fullCalc.materialSummaries.length).toBeGreaterThan(4);
    expect(fullCalc.totals.totalPartsQty).toBeGreaterThan(130);
    expect(new Set(fullCalc.parts.map((p) => p.id)).size).toBe(fullCalc.parts.length);
    expect(new Set(fullCalc.hardware.map((h) => h.id)).size).toBe(fullCalc.hardware.length);
    expect(new Set(fullCalc.warnings.map((w) => w.id)).size).toBe(fullCalc.warnings.length);

    // Every preset in SAMPLE_PRESET_METAS must produce zero BOARD_SIZE_EXCEEDED and 100% unique IDs
    for (const meta of SAMPLE_PRESET_METAS) {
      const presetProj = buildSampleProjectById(meta.id);
      const calc = calculateProjectCutlist(presetProj);
      expect(calc.parts.length).toBeGreaterThan(10);
      expect(
        new Set(calc.parts.map((p) => p.id)).size,
        `Duplicate CutlistPart IDs detected in preset ${meta.id}`
      ).toBe(calc.parts.length);
      expect(
        new Set(calc.hardware.map((h) => h.id)).size,
        `Duplicate HardwareItem IDs detected in preset ${meta.id}`
      ).toBe(calc.hardware.length);
      expect(
        new Set(calc.warnings.map((w) => w.id)).size,
        `Duplicate EngineeringWarning IDs detected in preset ${meta.id}`
      ).toBe(calc.warnings.length);
      const ctParts = calc.parts.filter((p) => p.category === 'COUNTERTOP');
      for (const ct of ctParts) {
        expect(ct.id).toContain('-ct-part-');
      }
      expect(
        calc.warnings.filter((w) => w.code === 'BOARD_SIZE_EXCEEDED')
      ).toHaveLength(0);
    }

    // R22: ALL 4 new V3 house-plan showcase presets MUST produce strictly ZERO warnings!
    const v3ZeroWarningPresetIds = [
      'dom-parter-kuchnia-l-cargo',
      'dom-parter-kuchnia-polwysep',
      'dom-poddasze-pokoj-lewy-starke',
      'dom-poddasze-pokoj-prawy-garderoba',
    ];

    for (const presetId of v3ZeroWarningPresetIds) {
      const presetProj = buildSampleProjectById(presetId);
      const calc = calculateProjectCutlist(presetProj);
      expect(calc.warnings, `Unexpected warnings in preset ${presetId}`).toHaveLength(0);
    }
  });

  it('supports SIDE_THROUGH Eurojoint male allowance on main slab and STRAIGHT_PROFILE joining strip', () => {
    const cab1 = createDefaultModule('BASE_DOORS', []);
    cab1.xMm = 0;
    cab1.widthMm = 1500;
    const cabL = createDefaultModule('BASE_CORNER_L', [cab1]);
    cabL.xMm = 1500;
    cabL.widthMm = 900;
    cabL.secondaryWidthMm = 900;
    const cabSide = createDefaultModule('BASE_DOORS', [cab1, cabL]);
    cabSide.xMm = 1840;
    cabSide.zMm = 900;
    cabSide.rotationDeg = -90;
    cabSide.widthMm = 900; // outer Z = 1800

    const projSideThrough = makeTestProject([cab1, cabL, cabSide]);
    projSideThrough.countertopConfig = {
      enabled: true,
      materialId: 'EGGER_HPL_38_CASHMERE',
      frontOverhangMm: 35,
      islandBarOverhangMm: 280,
      cornerJointMode: 'EUROJOINT_CNC',
      eurojointInsetMm: 23,
      jointDirection: 'SIDE_THROUGH',
    };
    const resSide = computeCountertopSegments(projSideThrough);
    const mainSideThrough = resSide.segments.find((s) => s.rotationDeg === 0)!;
    const sideSideThrough = resSide.segments.find((s) => s.rotationDeg === -90)!;
    // Side is female through (1800 mm); Main is male docking = (2400 - 600) + 23 = 1823 mm!
    expect(sideSideThrough.lengthMm).toBe(1800);
    expect(mainSideThrough.lengthMm).toBe(1823);
    expect(sideSideThrough.cutouts.some((c) => c.jointRole === 'FEMALE_POCKET')).toBe(true);
    expect(mainSideThrough.cutouts.some((c) => c.jointRole === 'MALE_TONGUE')).toBe(true);

    // STRAIGHT_PROFILE: zero +inset tongue allowance, emits aluminium joining profile hardware
    projSideThrough.countertopConfig.cornerJointMode = 'STRAIGHT_PROFILE';
    projSideThrough.countertopConfig.jointDirection = 'MAIN_THROUGH';
    const resStraight = computeCountertopSegments(projSideThrough);
    const mainStraight = resStraight.segments.find((s) => s.rotationDeg === 0)!;
    const sideStraight = resStraight.segments.find((s) => s.rotationDeg === -90)!;
    expect(mainStraight.lengthMm).toBe(2400);
    expect(sideStraight.lengthMm).toBe(1200);
    expect(resStraight.hardware.some((h) => h.name.includes('Listwa aluminiowa'))).toBe(true);
  });

  it('calculates INDUCTION_90_EXTRACTOR, GAS_60_GLASS, and island bar overhang depths cleanly', () => {
    const island = createDefaultModule('BASE_ISLAND', []);
    island.widthMm = 1800;
    island.depthMm = 600;
    island.cooktop = {
      kind: 'INDUCTION_90_EXTRACTOR',
      mountMode: 'FLUSH_RECESSED',
    };
    const projIsland = makeTestProject([island]);
    projIsland.countertopConfig = {
      enabled: true,
      materialId: 'COMPACT_HPL_12_FENIX_BLACK',
      frontOverhangMm: 35,
      islandBarOverhangMm: 280,
      cornerJointMode: 'EUROJOINT_CNC',
      eurojointInsetMm: 10,
      jointDirection: 'MAIN_THROUGH',
    };
    const resIsland = computeCountertopSegments(projIsland);
    expect(resIsland.segments).toHaveLength(1);
    expect(resIsland.segments[0].depthMm).toBe(600 + 35 + 280); // 915 mm island depth!
    expect(resIsland.segments[0].cutouts[0].cutoutWidthMm).toBe(860);
    expect(resIsland.segments[0].cutouts[0].cutoutDepthMm).toBe(490);
    expect(resIsland.segments[0].cutouts[0].flushStepMm).toBe(4.5);
    expect(resIsland.warnings).toHaveLength(0);

    // GAS_60_GLASS cutout dimensions (560x480)
    const gasCab = createDefaultModule('BASE_DRAWERS', []);
    gasCab.widthMm = 800;
    gasCab.cooktop = { kind: 'GAS_60_GLASS', mountMode: 'SURFACE_OVERLAY' };
    const resGas = computeCountertopSegments(makeTestProject([gasCab]));
    expect(resGas.segments[0].cutouts[0].cutoutWidthMm).toBe(560);
    expect(resGas.segments[0].cutouts[0].cutoutDepthMm).toBe(480);
  });

  it('supports HETTICH_QUADRO_V6 wooden drawer LW-42 deduction and MULLER_BOX_PROFI hardware', () => {
    const modQuadro = createDefaultModule('BASE_DRAWERS', []);
    modQuadro.widthMm = 600; // innerW = 564
    modQuadro.drawers = {
      count: 2,
      construction: 'WOODEN_BOX',
      runnerBrand: 'HETTICH_QUADRO_V6',
      nominalRunnerLengthMm: 450,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: false,
      autoFitRunnerLength: true,
    };
    const resQ = calculateProjectCutlist(makeTestProject([modQuadro]));
    const qBack = resQ.parts.find((p) => p.symbol.endsWith('-SZ1-TYL'))!;
    expect(qBack.lengthFinishedMm).toBe(564 - 42);
    expect(resQ.hardware.some((h) => h.name.includes('Hettich Quadro V6'))).toBe(true);
    expect(resQ.hardware.some((h) => h.name.includes('Quadro Catch'))).toBe(true);

    const modMuller = createDefaultModule('BASE_DRAWERS', []);
    modMuller.widthMm = 600;
    modMuller.drawers = {
      count: 3,
      construction: 'SYSTEM_16MM',
      runnerBrand: 'MULLER_BOX_PROFI',
      nominalRunnerLengthMm: 500,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: false,
      autoFitRunnerLength: true,
    };
    const resM = calculateProjectCutlist(makeTestProject([modMuller]));
    expect(resM.hardware.some((h) => h.name.includes('Muller Box Profi Slim'))).toBe(true);
    expect(resM.parts.find((p) => p.symbol.endsWith('-SZ1-DNO'))!.lengthFinishedMm).toBe(564 - 75);
  });

  it('applies HETTICH_TOPLINE_L 18 mm internal shelf/divider recess vs STARKE_SLIM 95 mm', () => {
    const wardTopLine = createDefaultModule('WARDROBE_SLIDING', []);
    wardTopLine.depthMm = 600;
    wardTopLine.slidingSystem = {
      ...wardTopLine.slidingSystem!,
      systemBrand: 'HETTICH_TOPLINE_L',
      trackZoneDepthMm: undefined,
    };
    const resTL = calculateProjectCutlist(makeTestProject([wardTopLine]));
    const dividerTL = resTL.parts.find((p) => p.symbol.endsWith('-PRZEG'))!;
    expect(dividerTL.widthFinishedMm).toBe(600 - 18); // exact 18 mm TopLine L recess!
    expect(resTL.hardware.some((h) => h.name.includes('Hettich TopLine L'))).toBe(true);
  });

  it('auto-clamps internal drawer runners under attic back roof slope without false DRAWER_RUNNER_TOO_DEEP', () => {
    const atticBack = createDefaultModule('WARDROBE_ATTIC_SLOPED', []);
    atticBack.widthMm = 1600;
    atticBack.heightMm = 2480;
    atticBack.depthMm = 540;
    atticBack.hingeSide = 'RIGHT';
    atticBack.atticSlope = {
      sideSlopeMode: 'NONE',
      leftKneeHeightMm: 1000,
      leftSlopeRunMm: 0,
      rightKneeHeightMm: 1000,
      rightSlopeRunMm: 0,
      corpusUnderSlopeMode: 'SLOPED_TOP',
      kneeZoneLowDrawersCount: 0,
      kneeZoneHeightMm: 880,
      hasBackSlope: true,
      backKneeHeightMm: 400, // low rear slope so top of 4-drawer stack has ~450 mm depth -> clamps NL=500 -> 400!
      topDepthMm: 200,
    };
    atticBack.drawers = {
      count: 4,
      construction: 'SYSTEM_16MM',
      runnerBrand: 'MULLER_BOX_PROFI',
      nominalRunnerLengthMm: 500,
      systemBottomDeductionMm: 75,
      systemBackDeductionMm: 87,
      continuousGrain: false,
      autoFitRunnerLength: true,
    };
    atticBack.wardrobeSections = [
      { id: 'bs1', shelfCount: 2, hasHangingRod: false, internalDrawersCount: 4, hingeSpacerWidthMm: 30 },
      { id: 'bs2', shelfCount: 4, hasHangingRod: false, internalDrawersCount: 0, hingeSpacerWidthMm: 0 },
    ];
    const resAuto = calculateProjectCutlist(makeTestProject([atticBack]));
    expect(
      resAuto.warnings.filter((w) => w.code === 'DRAWER_RUNNER_TOO_DEEP')
    ).toHaveLength(0);
    // Runner length auto-clamped below 500mm
    const drawerBottom = resAuto.parts.find((p) => p.symbol.includes('-S1-SZW1-DNO'))!;
    expect(drawerBottom.widthFinishedMm).toBeLessThan(500 - 24);
  });

  it('flags COUNTERTOP_CUTOUT_TOO_CLOSE when cooktop and sink bridge gap is under 50 mm', () => {
    const ind = createDefaultModule('BASE_INDUCTION_DRAWERS', []);
    ind.xMm = 0;
    ind.widthMm = 800; // center 400 -> cutout [25..775]
    ind.cooktop = { kind: 'INDUCTION_80', mountMode: 'SURFACE_OVERLAY' };
    const sink = createDefaultModule('BASE_SINK', [ind]);
    sink.xMm = 800;
    sink.widthMm = 600; // center 1100 -> cutout [860..1340] -> bridge 860-775=85mm (safe!)
    sink.sinkCutout = { widthMm: 560, depthMm: 430, mountMode: 'TOP_MOUNT' }; // [820..1380] -> bridge 820-775 = 45mm < 50mm!

    const resBridge = computeCountertopSegments(makeTestProject([ind, sink]));
    expect(
      resBridge.warnings.some((w) => w.code === 'COUNTERTOP_CUTOUT_TOO_CLOSE')
    ).toBe(true);
  });
});
