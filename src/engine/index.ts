import {
  CutlistPart,
  EngineeringWarning,
  HardwareItem,
  ProjectCalculationResult,
  StolarzProject,
} from '../types/domain';
import { computeCountertopSegments } from './countertopCalc';
import {
  COUNTERTOP_CATALOG,
  DEFAULT_COUNTERTOP_CONFIG,
  getCountertopMaterialSpec,
} from './countertopCatalog';
import { DECOR_CATALOG, getAllDecors, getDecorSpec } from './decorCatalog';
import { createDefaultModule } from './defaults';
import {
  DRAWER_RUNNER_CATALOG,
  getDrawerRunnerPreset,
  resolveFittedRunnerLengthMm,
  STANDARD_RUNNER_LENGTHS_MM,
} from './drawerRunnerCatalog';
import {
  collectFixtureAndRoomCollisionWarnings,
  createDefaultFixture,
  solveAtticSlopeFromBlueprintLines,
} from './fixtureAndBlueprintCalc';
import { calculateKitchenModule } from './frontAndKitchenCalc';
import {
  buildMaterialSummariesAndTotals,
  collectBoardSizeWarnings,
  consolidateHardware,
  validateModuleDimensions,
} from './hardwareHingesCalc';
import { createModuleAccumulator, resolveModuleRules } from './partBuilder';
import {
  calculateSlidingSystemGeometry,
  checkSlidingDrawerDeadZone,
  computeSlidingTrackZoneDepthMm,
  getSlidingTrackPreset,
  SLIDING_TRACK_CATALOG,
} from './slidingDoorCalc';
import { calculateWardrobeModule } from './wardrobeAtticCalc';

export {
  DECOR_CATALOG,
  getAllDecors,
  getDecorSpec,
  COUNTERTOP_CATALOG,
  getCountertopMaterialSpec,
  DEFAULT_COUNTERTOP_CONFIG,
  computeCountertopSegments,
  DRAWER_RUNNER_CATALOG,
  STANDARD_RUNNER_LENGTHS_MM,
  getDrawerRunnerPreset,
  resolveFittedRunnerLengthMm,
  SLIDING_TRACK_CATALOG,
  getSlidingTrackPreset,
  computeSlidingTrackZoneDepthMm,
  calculateSlidingSystemGeometry,
  checkSlidingDrawerDeadZone,
  createDefaultModule,
  createDefaultFixture,
  solveAtticSlopeFromBlueprintLines,
  collectFixtureAndRoomCollisionWarnings,
};
export {
  calculateDoorHingeDrilling,
  getStandardHingeCupCount,
} from './hardwareHingesCalc';
export {
  checkHingedDoorSlopeCollision,
  evaluateAtticDepthAtY,
  evaluateAtticRoofHeightAtX,
} from './wardrobeAtticCalc';

/**
 * Primary StolarzCAD calculation engine entrypoint (`shared_contract_v3.md` Section 2.1).
 * Deterministically computes cutlist parts (Finished & Cut dimensions), HPL countertops & CNC cutouts,
 * Viyar article & edge SKUs, BelViso PVC/Veneer/Glass front rules, CNC back-HDF grooves,
 * drawer runner depth auto-fit, Starke/Sevroll/Hettich sliding track physics & dead-zone guards,
 * Ø35mm hinge positions, consolidated hardware, actual-format sheet summaries, and 3D engineering warnings.
 */
export function calculateProjectCutlist(
  project: StolarzProject
): ProjectCalculationResult {
  const customDecors = project.customDecors;
  const allParts: CutlistPart[] = [];
  const rawHardware: HardwareItem[] = [];
  const allWarnings: EngineeringWarning[] = [];

  for (const module of project.modules) {
    const dimWarnings = validateModuleDimensions(module);
    allWarnings.push(...dimWarnings);

    // Skip generating invalid negative-sized geometry if module dimensions are critically broken
    if (dimWarnings.some((w) => w.severity === 'ERROR')) {
      continue;
    }

    const { gaps, joinery } = resolveModuleRules(project, module);
    const acc = createModuleAccumulator(customDecors);

    if (
      module.kind === 'WARDROBE_HINGED' ||
      module.kind === 'WARDROBE_SLIDING' ||
      module.kind === 'WARDROBE_ATTIC_SLOPED'
    ) {
      calculateWardrobeModule(acc, module, gaps, joinery);
    } else {
      calculateKitchenModule(acc, module, gaps, joinery);
    }

    allParts.push(...acc.parts);
    rawHardware.push(...acc.hardware);
    allWarnings.push(...acc.warnings);
  }

  // HPL Countertops + ViyarPro Eurojoint / Miter 45° + Cooktop/Sink CNC cutouts
  const countertopResult = computeCountertopSegments(project);
  allParts.push(...countertopResult.parts);
  rawHardware.push(...countertopResult.hardware);
  allWarnings.push(...countertopResult.warnings);

  const boardWarnings = collectBoardSizeWarnings(allParts, customDecors);
  allWarnings.push(...boardWarnings);

  const fixtureWarnings = collectFixtureAndRoomCollisionWarnings(project);
  allWarnings.push(...fixtureWarnings);

  const hardware = consolidateHardware(rawHardware);
  const { materialSummaries, totals } = buildMaterialSummariesAndTotals(
    allParts,
    customDecors
  );

  return {
    parts: allParts,
    hardware,
    materialSummaries,
    warnings: allWarnings,
    totals,
  };
}
