import { DecorId, MaterialDecorSpec } from '../types/domain';
import { VIYAR_BUILTIN_DECORS } from './viyarCatalog';

export const DECOR_CATALOG: MaterialDecorSpec[] = VIYAR_BUILTIN_DECORS;

const BUILTIN_DECOR_MAP = new Map<string, MaterialDecorSpec>(
  DECOR_CATALOG.map((spec) => [spec.id, spec])
);

/**
 * Returns the combined catalog of built-in Viyar/carpentry decors plus user-added custom decors.
 * If a custom decor overrides an existing ID, the custom entry wins.
 */
export function getAllDecors(
  customDecors?: MaterialDecorSpec[]
): MaterialDecorSpec[] {
  if (!customDecors || customDecors.length === 0) {
    return DECOR_CATALOG;
  }

  const merged = new Map<string, MaterialDecorSpec>();
  for (const builtin of DECOR_CATALOG) {
    merged.set(builtin.id, builtin);
  }
  for (const custom of customDecors) {
    if (custom && custom.id) {
      merged.set(custom.id, { ...custom, isCustom: custom.isCustom ?? true });
    }
  }
  return Array.from(merged.values());
}

/**
 * Resolves any `DecorId` (built-in or user-added Viyar custom material),
 * falling back safely to `Biel Alpejska` when unknown.
 */
export function getDecorSpec(
  decorId: DecorId,
  customDecors?: MaterialDecorSpec[]
): MaterialDecorSpec {
  if (customDecors && customDecors.length > 0) {
    const foundCustom = customDecors.find((d) => d.id === decorId);
    if (foundCustom) {
      return foundCustom;
    }
  }
  return BUILTIN_DECOR_MAP.get(decorId) ?? DECOR_CATALOG[0];
}
