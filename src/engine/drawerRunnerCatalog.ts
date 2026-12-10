import {
  DrawerConstructionKind,
  DrawerRunnerBrand,
} from '../types/domain';

export const STANDARD_RUNNER_LENGTHS_MM = [
  270, 300, 350, 400, 450, 500, 550,
] as const;

export interface DrawerRunnerPreset {
  brand: DrawerRunnerBrand;
  name: string;
  viyarSkuPrefix: string;
  construction: DrawerConstructionKind;
  systemBottomDeductionMm: number;
  systemBackDeductionMm: number;
  bottomLengthOffsetMm: number;
  woodenOuterClearanceMm: number; // outer box deduction for wooden drawer (e.g. 10mm for 16mm sides => inner = LW - 42)
  woodenInnerDeduction16Mm: number; // exact inner span deduction LW - 42 for Blum Movento / Hettich Quadro
  couplingHardwareName?: string;
}

export const DRAWER_RUNNER_CATALOG: Record<
  DrawerRunnerBrand,
  DrawerRunnerPreset
> = {
  BLUM_MERIVOBOX: {
    brand: 'BLUM_MERIVOBOX',
    name: 'Blum MERIVOBOX (stalowe boki M/K/E, Blumotion cichy domyk)',
    viyarSkuPrefix: 'BM-MRV',
    construction: 'SYSTEM_16MM',
    systemBottomDeductionMm: 75,
    systemBackDeductionMm: 87,
    bottomLengthOffsetMm: -24,
    woodenOuterClearanceMm: 26,
    woodenInnerDeduction16Mm: 58,
  },
  BLUM_TANDEMBOX_ANTARO: {
    brand: 'BLUM_TANDEMBOX_ANTARO',
    name: 'Blum TANDEMBOX Antaro (stalowe boki + reling, Blumotion)',
    viyarSkuPrefix: 'BM-ANT',
    construction: 'SYSTEM_16MM',
    systemBottomDeductionMm: 75,
    systemBackDeductionMm: 87,
    bottomLengthOffsetMm: -24,
    woodenOuterClearanceMm: 26,
    woodenInnerDeduction16Mm: 58,
  },
  BLUM_MOVENTO_WOOD: {
    brand: 'BLUM_MOVENTO_WOOD',
    name: 'Blum MOVENTO 760H Blumotion (prowadnica kryta do skrzynki z płyty)',
    viyarSkuPrefix: 'BM-MOV760',
    construction: 'WOODEN_BOX',
    systemBottomDeductionMm: 75,
    systemBackDeductionMm: 87,
    bottomLengthOffsetMm: -10,
    woodenOuterClearanceMm: 10, // LW - 10 outer => with 2x16mm sides, inner front/back = LW - 42 mm!
    woodenInnerDeduction16Mm: 42,
    couplingHardwareName:
      'Sprzęgła Blum MOVENTO T51.1700 L+P (regulacja 4D pod szufladę drewnianą)',
  },
  HETTICH_AVANTECH_YOU: {
    brand: 'HETTICH_AVANTECH_YOU',
    name: 'Hettich AvanTech YOU Actro (ultracienkie boki 13 mm Silent System)',
    viyarSkuPrefix: 'HT-AVY',
    construction: 'SYSTEM_16MM',
    systemBottomDeductionMm: 51,
    systemBackDeductionMm: 63,
    bottomLengthOffsetMm: -24,
    woodenOuterClearanceMm: 26,
    woodenInnerDeduction16Mm: 58,
  },
  HETTICH_QUADRO_V6: {
    brand: 'HETTICH_QUADRO_V6',
    name: 'Hettich Quadro V6 Full Extension Silent System (kryta do drewna)',
    viyarSkuPrefix: 'HT-QV6',
    construction: 'WOODEN_BOX',
    systemBottomDeductionMm: 75,
    systemBackDeductionMm: 87,
    bottomLengthOffsetMm: -10,
    woodenOuterClearanceMm: 10, // LW - 10 outer => inner front/back = LW - 42 mm!
    woodenInnerDeduction16Mm: 42,
    couplingHardwareName:
      'Sprzęgła Hettich Quadro Catch L+P do skrzynki drewnianej',
  },
  MULLER_BOX_PROFI: {
    brand: 'MULLER_BOX_PROFI',
    name: 'Muller Box Profi Slim (system szuflad Viyar.pl cichy domyk)',
    viyarSkuPrefix: 'ML-PRSL',
    construction: 'SYSTEM_16MM',
    systemBottomDeductionMm: 75,
    systemBackDeductionMm: 87,
    bottomLengthOffsetMm: -24,
    woodenOuterClearanceMm: 26,
    woodenInnerDeduction16Mm: 58,
  },
};

export function getDrawerRunnerPreset(
  brand: DrawerRunnerBrand = 'BLUM_MERIVOBOX'
): DrawerRunnerPreset {
  return DRAWER_RUNNER_CATALOG[brand] ?? DRAWER_RUNNER_CATALOG.BLUM_MERIVOBOX;
}

/**
 * Resolves nominal drawer runner length `NL` against `availableInternalDepthMm`:
 * - When `autoFit !== false` (default): clamps down to largest standard NL `[270..550]`
 *   that satisfies `NL <= Math.min(nominalLengthMm, availableInternalDepthMm - 10)`.
 * - When `autoFit === false`: returns `nominalLengthMm` unchanged so caller can validate
 *   and report `DRAWER_RUNNER_TOO_DEEP` if `NL > availableInternalDepthMm - 5`.
 */
export function resolveFittedRunnerLengthMm(
  nominalLengthMm: number,
  availableInternalDepthMm: number,
  autoFit = true
): number {
  if (!autoFit) {
    return Math.round(nominalLengthMm);
  }

  const maxAllowed = availableInternalDepthMm - 10;
  const targetMax = Math.min(nominalLengthMm, maxAllowed);

  let best: number = STANDARD_RUNNER_LENGTHS_MM[0];
  for (const candidate of STANDARD_RUNNER_LENGTHS_MM) {
    if (candidate <= targetMax) {
      best = candidate;
    }
  }
  return best;
}
