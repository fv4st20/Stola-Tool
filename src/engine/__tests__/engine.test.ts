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
  createDefaultFixture,
  createDefaultModule,
  DECOR_CATALOG,
  getAllDecors,
  getDecorSpec,
  getStandardHingeCupCount,
  solveAtticSlopeFromBlueprintLines,
} from '../index';

function makeTestProject(modules: CabinetModule[]): StolarzProject {
  return {
    id: 'test-proj',
    name: 'Projekt testowy',
    clientName: 'Test Klient',
    createdAtIso: '2026-03-15T12:00:00.000Z',
    updatedAtIso: '2026-03-15T12:00:00.000Z',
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

describe('StolarzCAD Calculation Engine (V1 + V2)', () => {
  it('exposes complete Polish carpentry + Viyar Poland DECOR_CATALOG, getAllDecors, and custom decor resolution', () => {
    expect(DECOR_CATALOG).toHaveLength(22);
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

    // Custom user-added Viyar decor
    const customDecor: MaterialDecorSpec = {
      id: 'CUSTOM_VIYAR_CLEAF_SABLE',
      name: 'Cleaf Sherwood S072 (Viyar Custom)',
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
    expect(all).toHaveLength(23);
    expect(getDecorSpec('CUSTOM_VIYAR_CLEAF_SABLE', [customDecor]).viyarArticleCode).toBe(
      'CL-99412'
    );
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

    // GROOVED HDF back populates PartGrooveSpec on sides & top/bottom panels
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
      sheetWidthMm: 1000, // 2.0 m² per sheet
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

  it('computes attic side & back slope trigonometry, shortened shelves, and 2-piece HDF back', () => {
    const attic = createDefaultModule('WARDROBE_ATTIC_SLOPED', []);
    attic.widthMm = 1800;
    attic.heightMm = 2480;
    attic.depthMm = 620;
    attic.doorCount = 2;
    attic.hingeSide = 'RIGHT';
    attic.trims.plinthHeightMm = 80;
    attic.atticSlope = {
      sideSlopeMode: 'LEFT',
      leftKneeHeightMm: 1080,
      leftSlopeRunMm: 900,
      rightKneeHeightMm: 1080,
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
      leftKneeHeightMm: 950,
      leftSlopeRunMm: 1000,
      rightKneeHeightMm: 950,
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

  it('calculates aluminium sliding door overlaps, track/stile deductions, and muntin fields', () => {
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
    expect(geom.muntinCountPerLeaf).toBe(2);
    const sumFields = geom.fields.reduce((s, f) => s + f.fillHeightMm, 0);
    expect(Math.round(sumFields * 10) / 10).toBe(2360 - 2 * 8);

    const slidingMod = createDefaultModule('WARDROBE_SLIDING', []);
    const res = calculateProjectCutlist(makeTestProject([slidingMod]));
    expect(res.parts.some((p) => p.category === 'SLIDING_FILL')).toBe(true);
    expect(res.parts.some((p) => p.category === 'GLASS_MIRROR')).toBe(true);
    expect(
      res.hardware.some((h) => h.category === 'SLIDING_TRACK')
    ).toBe(true);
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

  it('solves attic roof slope from LINIA H=140cm and LINIA H=220cm blueprint lines', () => {
    // 45° roof: H=1400 at d1=450mm, H=2200 at d2=1250mm, ceiling=2600mm -> knee=950mm, run=1650mm
    const solved = solveAtticSlopeFromBlueprintLines(
      {
        enabled: true,
        slopeSide: 'LEFT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 450,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1250,
      },
      2600
    );
    expect(solved.kneeWallHeightMm).toBe(950);
    expect(solved.slopeRunMm).toBe(1650);
    expect(solved.slopeAngleDeg).toBe(45);

    // 35° typical Polish attic roof: H=1400 at d1=500, H=2200 at d2=1642.5 (~700.2/1000)
    const solved35 = solveAtticSlopeFromBlueprintLines(
      {
        enabled: true,
        slopeSide: 'RIGHT',
        line1HeightMm: 1400,
        line1DistanceFromWallMm: 400,
        line2HeightMm: 2200,
        line2DistanceFromWallMm: 1542.5,
      },
      2550
    );
    expect(solved35.kneeWallHeightMm).toBeCloseTo(1120, 0);
    expect(solved35.slopeAngleDeg).toBe(35);
    expect(solved35.slopeRunMm).toBeGreaterThan(2000);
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

    const fridge = createDefaultFixture('FRIDGE_FREESTANDING');
    expect(fridge.widthMm).toBe(600);
    expect(fridge.heightMm).toBe(1850);
    expect(fridge.depthMm).toBe(650);
    expect(fridge.clearanceMm).toBe(25);

    const stack = createDefaultFixture('PLUMBING_STACK');
    expect(stack.widthMm).toBe(200);
    expect(stack.depthMm).toBe(200);

    // 1. FIXTURE_COLLISION: base cabinet overlapping 200x200 plumbing stack
    const baseCab = createDefaultModule('BASE_DOORS', []);
    baseCab.xMm = 100;
    baseCab.zMm = 0;
    baseCab.widthMm = 600;
    stack.xMm = 0;
    stack.zMm = 0;

    const projCol = makeTestProject([baseCab]);
    projCol.fixtures = [stack];
    const resCol = calculateProjectCutlist(projCol);
    expect(
      resCol.warnings.some(
        (w) => w.code === 'FIXTURE_COLLISION' && w.fixtureId === stack.id
      )
    ).toBe(true);

    // Snapped flush at x=200 -> 0mm gap, zero physical intersection
    baseCab.xMm = 200;
    const resFlush = calculateProjectCutlist(projCol);
    expect(
      resFlush.warnings.some((w) => w.code === 'FIXTURE_COLLISION')
    ).toBe(false);

    // 2. WASHER_CLEARANCE_LOW: cabinet placed only 5mm from washing machine (< 15mm)
    const washer = createDefaultFixture('WASHING_MACHINE');
    washer.xMm = 0;
    washer.zMm = 0;
    baseCab.xMm = 605; // 5mm gap < 15mm!
    const projWasher = makeTestProject([baseCab]);
    projWasher.fixtures = [washer];
    expect(
      calculateProjectCutlist(projWasher).warnings.some(
        (w) => w.code === 'WASHER_CLEARANCE_LOW'
      )
    ).toBe(true);

    // Move cabinet to 615mm (15mm vibration gap) -> warning clears!
    baseCab.xMm = 615;
    expect(
      calculateProjectCutlist(projWasher).warnings.some(
        (w) => w.code === 'WASHER_CLEARANCE_LOW'
      )
    ).toBe(false);

    // 3. WINDOW_BLOCKED: base cabinet (860mm) under window sill (y=900) is safe, tall fridge (2220mm) triggers WINDOW_BLOCKED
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

  it('generates valid parts for all 16 ModuleKinds and all sample presets', () => {
    const allKinds: ModuleKind[] = [
      'BASE_DOORS',
      'BASE_DRAWERS',
      'BASE_SINK',
      'BASE_DISHWASHER',
      'BASE_OVEN',
      'BASE_CORNER_BLIND',
      'BASE_CORNER_L',
      'WALL_DOORS',
      'WALL_FLAP_SINGLE',
      'WALL_FLAP_BIFOLD',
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
    expect(fullCalc.parts.length).toBeGreaterThan(80);
    expect(fullCalc.hardware.length).toBeGreaterThan(10);
    expect(fullCalc.materialSummaries.length).toBeGreaterThan(3);
    expect(fullCalc.totals.totalPartsQty).toBeGreaterThan(80);
    expect(fullCalc.totals.totalEdgeMeters).toBeGreaterThan(50);

    for (const meta of SAMPLE_PRESET_METAS) {
      const presetProj = buildSampleProjectById(meta.id);
      const calc = calculateProjectCutlist(presetProj);
      expect(calc.parts.length).toBeGreaterThan(10);
      expect(
        calc.warnings.filter((w) => w.code === 'BOARD_SIZE_EXCEEDED')
      ).toHaveLength(0);
      expect(
        calc.warnings.filter(
          (w) =>
            w.code === 'FIXTURE_COLLISION' ||
            w.code === 'WASHER_CLEARANCE_LOW' ||
            w.code === 'WINDOW_BLOCKED'
        )
      ).toHaveLength(0);
    }
  });
});
