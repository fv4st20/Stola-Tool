import {
  CutlistPart,
  EngineeringWarning,
  HardwareItem,
  ProjectCalculationResult,
  StolarzProject,
} from '../types/domain';
import { DECOR_CATALOG, getDecorSpec } from './decorCatalog';
import { createDefaultModule } from './defaults';
import { calculateKitchenModule } from './frontAndKitchenCalc';
import {
  buildMaterialSummariesAndTotals,
  collectBoardSizeWarnings,
  consolidateHardware,
  validateModuleDimensions,
} from './hardwareHingesCalc';
import { createModuleAccumulator, resolveModuleRules } from './partBuilder';
import { calculateWardrobeModule } from './wardrobeAtticCalc';

export { DECOR_CATALOG, getDecorSpec, createDefaultModule };
export {
  calculateDoorHingeDrilling,
  getStandardHingeCupCount,
} from './hardwareHingesCalc';
export { calculateSlidingSystemGeometry } from './slidingDoorCalc';
export {
  checkHingedDoorSlopeCollision,
  evaluateAtticDepthAtY,
  evaluateAtticRoofHeightAtX,
} from './wardrobeAtticCalc';

/**
 * Primary StolarzCAD calculation engine entrypoint (`shared_contract.md` Section 2.1).
 * Deterministically computes cutlist parts (both Finished and Cut dimensions),
 * edge tape meters, bevel cuts, Ø35mm hinge positions, hardware list, sheet summaries,
 * and 3D engineering/collision warnings.
 */
export function calculateProjectCutlist(
  project: StolarzProject
): ProjectCalculationResult {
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
    const acc = createModuleAccumulator();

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

  const boardWarnings = collectBoardSizeWarnings(allParts);
  allWarnings.push(...boardWarnings);

  const hardware = consolidateHardware(rawHardware);
  const { materialSummaries, totals } = buildMaterialSummariesAndTotals(allParts);

  return {
    parts: allParts,
    hardware,
    materialSummaries,
    warnings: allWarnings,
    totals,
  };
}
