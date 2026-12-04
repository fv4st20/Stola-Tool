import { describe, expect, it } from 'vitest';
import {
  BoardThicknessMm,
  CabinetModule,
  ModuleKind,
  StolarzProject,
} from '../../types/domain';
import { buildSampleProjectById } from '../../presets/sampleProjects';
import {
  calculateDoorHingeDrilling,
  calculateProjectCutlist,
  calculateSlidingSystemGeometry,
  createDefaultModule,
  DECOR_CATALOG,
  getDecorSpec,
  getStandardHingeCupCount,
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

describe('StolarzCAD Calculation Engine', () => {
  it('exposes complete Polish carpentry DECOR_CATALOG and getDecorSpec', () => {
    expect(DECOR_CATALOG).toHaveLength(10);
    expect(getDecorSpec('OAK_ARTISAN').name).toBe('Dąb Artisan');
    expect(getDecorSpec('OAK_ARTISAN').hasWoodGrain).toBe(true);
    expect(getDecorSpec('CASHMERE_MAT').name).toBe('Kaszmir Mat');
    expect(getDecorSpec('MIRROR_SILVER').isReflective).toBe(true);
    expect(getDecorSpec('LACOBEL_WHITE').isGlass).toBe(true);
    expect(getDecorSpec('HDF_RAW').name).toBe('HDF Surowy');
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

    // Every single generated part must satisfy the exact edge subtraction law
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

    // Verify front: finished 718 x 596 with 2mm edge all around -> cut 714 x 592
    const door = res.parts.find((p) => p.category === 'FRONT');
    expect(door).toBeDefined();
    expect(door!.lengthFinishedMm).toBe(718);
    expect(door!.widthFinishedMm).toBe(596);
    expect(door!.lengthCutMm).toBe(714);
    expect(door!.widthCutMm).toBe(592);

    // Verify shelf: D1=0.8 (along length 562), S1=S2=D2=0 -> widthCut = 540 - 0.8 = 539.2, lengthCut = 562
    const shelf = res.parts.find((p) => p.symbol.endsWith('-POL'));
    expect(shelf).toBeDefined();
    expect(shelf!.lengthFinishedMm).toBe(562);
    expect(shelf!.lengthCutMm).toBe(562);
    expect(shelf!.widthFinishedMm).toBe(540);
    expect(shelf!.widthCutMm).toBe(539.2);
  });

  it('supports SIDES_THROUGH vs BOTTOM_THROUGH, STRETCHERS_100MM vs FULL_TOP, APPLIED vs GROOVED HDF, and all board thicknesses', () => {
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

    // Compare SIDES_THROUGH vs BOTTOM_THROUGH + FULL_TOP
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

    expect(sideL.lengthFinishedMm).toBe(720 - 18); // standing on 18mm bottom
    expect(wd.lengthFinishedMm).toBe(600); // full width bottom
    expect(wg.widthFinishedMm).toBe(560); // full top panel instead of stretchers
    expect(hdfApplied.lengthFinishedMm).toBe(716); // H - 4
    expect(hdfApplied.widthFinishedMm).toBe(596); // W - 4

    // Visible panels, fillers, and plinth present
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BW-L'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BW-P'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BL-L'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BL-P'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-BL-G'))).toBe(true);
    expect(resBT.parts.some((p) => p.symbol.endsWith('-COK'))).toBe(true);

    // Compare shelf depth shortening with GROOVED HDF back
    const projGrooved = makeTestProject([createDefaultModule('BASE_DOORS', [])]);
    projGrooved.modules[0].depthMm = 560;
    projGrooved.globalJoinery.backMountMode = 'GROOVED';
    projGrooved.globalJoinery.backGrooveSetbackMm = 16;
    projGrooved.globalJoinery.hdfThicknessMm = 4;

    const resGrooved = calculateProjectCutlist(projGrooved);
    const shelfGrooved = resGrooved.parts.find((p) => p.symbol.endsWith('-POL'))!;
    expect(shelfApplied.widthFinishedMm - shelfGrooved.widthFinishedMm).toBe(
      16 + 4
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
    expect(frontParts).toHaveLength(2); // Dishwasher front + Plinth ONLY
    expect(frontParts.some((p) => p.symbol.endsWith('-F-ZM'))).toBe(true);
    expect(frontParts.some((p) => p.symbol.endsWith('-COK'))).toBe(true);
    expect(frontParts[0].hingeDrilling).toBeUndefined();
  });

  it('computes SYSTEM_16MM (Tandembox) vs WOODEN_BOX drawers, Gola L/C, and DROP_FRONT_WALL', () => {
    // 1. Tandembox SYSTEM_16MM with Gola L/C
    const modSys = createDefaultModule('BASE_DRAWERS', []);
    modSys.widthMm = 800; // innerW = 800 - 36 = 764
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
    expect(sysBottom.lengthFinishedMm).toBe(764 - 75); // 689 mm
    expect(sysBottom.widthFinishedMm).toBe(500 - 24); // 476 mm
    expect(sysBack.thicknessMm).toBe(16);
    expect(sysBack.lengthFinishedMm).toBe(764 - 87); // 677 mm

    // Check Gola L (-26mm top) and Gola C (26mm inter-drawer gaps): net sum = 760 - 26 - 0 - 2*26 = 682 mm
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

    // 2. Full WOODEN_BOX drawers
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

    // 3. Aventos HF bi-fold wall cabinet with DROP_FRONT_WALL (+18mm)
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

    // Trapezoidal first front under LEFT slope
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
    // Base order rectangle = maxHeight x width
    expect(front1.lengthFinishedMm).toBe(front1.bevel!.heightRightMm);

    // Right full-height side has BACK_SLOPE_TRAPEZOID bevel
    const rightSide = res.parts.find((p) => p.symbol.endsWith('-BOK-P'))!;
    expect(rightSide.bevel).toBeDefined();
    expect(rightSide.bevel!.shape).toBe('BACK_SLOPE_TRAPEZOID');
    expect(rightSide.bevel!.depthBottomMm).toBe(620);
    expect(rightSide.bevel!.depthTopMm).toBe(300);

    // Upper shelves automatically shortened under back slope
    const sec3Shelves = res.parts.filter((p) => p.symbol.includes('-S3-POL'));
    expect(sec3Shelves.length).toBeGreaterThan(1);
    const deepestShelf = Math.max(...sec3Shelves.map((s) => s.widthFinishedMm));
    const shallowestShelf = Math.min(...sec3Shelves.map((s) => s.widthFinishedMm));
    expect(shallowestShelf).toBeLessThan(deepestShelf);

    // 2-piece HDF back (`HDF-DOL` + `HDF-SKOS`)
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

    // Hinged on LEFT (low knee-wall side) -> tall free edge swings into descending left slope!
    attic.hingeSide = 'LEFT';
    const resCollide = calculateProjectCutlist(makeTestProject([attic]));
    const collisionWarnings = resCollide.warnings.filter(
      (w) => w.code === 'SLOPE_DOOR_COLLISION'
    );
    expect(collisionWarnings.length).toBeGreaterThan(0);
    expect(collisionWarnings[0].recommendation).toContain('PRAWĄ');

    // Also verifies HINGE_ON_SLOPE protection kept top cup below left knee height!
    const f1Collide = resCollide.parts.find((p) => p.symbol.endsWith('-F1'))!;
    const maxCupOffset = Math.max(
      ...f1Collide.hingeDrilling!.cupOffsetsFromBottomMm
    );
    expect(maxCupOffset).toBeLessThan(f1Collide.bevel!.heightLeftMm);
    expect(
      resCollide.warnings.some((w) => w.code === 'HINGE_ON_SLOPE')
    ).toBe(true);

    // Flip hingeSide to RIGHT -> doors swing into tall flat zone -> ZERO collisions!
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
    // Pure formula check: W_opening = 2000, 3 doors, overlap 28mm -> (2000 + 2*28)/3 = 685.3 mm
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
    expect(geom.leafOuterHeightMm).toBe(2360); // 2400 - 40
    expect(geom.fillWidthMm).toBe(649.3); // 685.3 - 36
    expect(geom.muntinCountPerLeaf).toBe(2);
    const sumFields = geom.fields.reduce((s, f) => s + f.fillHeightMm, 0);
    expect(Math.round(sumFields * 10) / 10).toBe(2360 - 2 * 8);

    // Full sliding wardrobe cutlist check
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

    // Wardrobe with top loft + internal drawers + hinge spacer strip
    const ward = createDefaultModule('WARDROBE_HINGED', []);
    ward.topLoftHeightMm = 450;
    const resOk = calculateProjectCutlist(makeTestProject([ward]));
    expect(
      resOk.parts.some((p) => p.partName.includes('Listwa dystansowa pod zawiasy'))
    ).toBe(true);
    expect(
      resOk.parts.some((p) => p.symbol.includes('-FP'))
    ).toBe(true); // top loft doors

    // Too narrow spacer (< 25mm) triggers DRAWER_HINGE_CONFLICT warning
    ward.wardrobeSections![0].hingeSpacerWidthMm = 10;
    const resWarn = calculateProjectCutlist(makeTestProject([ward]));
    expect(
      resWarn.warnings.some((w) => w.code === 'DRAWER_HINGE_CONFLICT')
    ).toBe(true);
  });

  it('generates valid parts for all 16 ModuleKinds and all 3 sample presets', () => {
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

    for (const presetId of ['poddasze-skos', 'kuchnia-gola-l', 'szafa-przesuwna-wnęka']) {
      const presetProj = buildSampleProjectById(presetId);
      const calc = calculateProjectCutlist(presetProj);
      expect(calc.parts.length).toBeGreaterThan(10);
      expect(
        calc.warnings.filter((w) => w.code === 'BOARD_SIZE_EXCEEDED')
      ).toHaveLength(0);
    }
  });
});
