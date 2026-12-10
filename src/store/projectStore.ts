import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AtticBlueprintLines,
  BoardThicknessMm,
  CabinetModule,
  CorpusJoineryRules,
  CountertopMaterialId,
  DecorId,
  EdgeThicknessMm,
  FloorPlanConfig,
  GapRules,
  KitchenCountertopConfig,
  MaterialDecorSpec,
  RoomFixture,
  StolarzProject,
} from '../types/domain';
import { buildSampleProjectById } from '../presets/sampleProjects';

const STORAGE_KEY = 'stolarz_cad_active_project_v3';
const CUSTOM_VIYAR_DECORS_KEY = 'stolarzcad:custom-viyar-decors:v1';
const MAX_HISTORY_STEPS = 50;

const FALLBACK_COUNTERTOP_CONFIG: KitchenCountertopConfig = {
  enabled: true,
  materialId: 'EGGER_HPL_38_OAK_HALIFAX',
  frontOverhangMm: 35,
  islandBarOverhangMm: 220,
  cornerJointMode: 'EUROJOINT_CNC',
  eurojointInsetMm: 10,
  jointDirection: 'MAIN_THROUGH',
};

function resolveCountertopThicknessFromMaterialId(materialId: CountertopMaterialId): 12 | 38 {
  return materialId.startsWith('COMPACT_HPL_12') ? 12 : 38;
}

export type ViyarDecorAssignTarget =
  | 'MODULE_FRONT'
  | 'MODULE_CORPUS'
  | 'SELECTED_FRONT'
  | 'SELECTED_CORPUS'
  | 'FRONT'
  | 'CORPUS'
  | 'ALL_FRONTS'
  | 'ALL_CORPUS'
  | 'ALL_CORPUSES';

export interface ApplyFloorPlanPayload {
  floorPlan: FloorPlanConfig | null;
  roomWidthMm?: number;
  roomDepthMm?: number;
  roomHeightMm?: number;
  applySlopeToAtticModules?: boolean;
}

export interface StatusToast {
  id: number;
  message: string;
  tone: 'info' | 'ok' | 'warn' | 'error';
  canUndo?: boolean;
}

interface HistoryState {
  past: StolarzProject[];
  present: StolarzProject;
  future: StolarzProject[];
}

function cloneProject(proj: StolarzProject): StolarzProject {
  return JSON.parse(JSON.stringify(proj)) as StolarzProject;
}

function loadStoredCustomDecors(): MaterialDecorSpec[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_VIYAR_DECORS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MaterialDecorSpec =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as MaterialDecorSpec).id === 'string' &&
        typeof (item as MaterialDecorSpec).name === 'string'
    );
  } catch {
    return [];
  }
}

function saveStoredCustomDecors(decors: MaterialDecorSpec[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_VIYAR_DECORS_KEY, JSON.stringify(decors));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeCustomDecors(
  a?: MaterialDecorSpec[],
  b?: MaterialDecorSpec[]
): MaterialDecorSpec[] {
  const map = new Map<string, MaterialDecorSpec>();
  for (const item of a ?? []) {
    map.set(item.id, item);
  }
  for (const item of b ?? []) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

function computeSlopeFromBlueprintLines(
  lines: AtticBlueprintLines,
  ceilingHeightMm: number
): { kneeWallHeightMm: number; slopeRunMm: number } {
  const d1 = Math.max(0, lines.line1DistanceFromWallMm);
  const d2 = Math.max(d1 + 50, lines.line2DistanceFromWallMm);
  const h1 = lines.line1HeightMm;
  const h2 = Math.max(h1 + 50, lines.line2HeightMm);
  const slope = (h2 - h1) / (d2 - d1);
  const solvedKnee =
    lines.kneeWallOverrideMm !== undefined && Number.isFinite(lines.kneeWallOverrideMm)
      ? lines.kneeWallOverrideMm
      : h1 - slope * d1;
  const kneeWallHeightMm = Math.round(
    Math.max(300, Math.min(ceilingHeightMm - 200, solvedKnee))
  );
  const slopeRunMm = Math.round(Math.max(300, (ceilingHeightMm - kneeWallHeightMm) / slope));
  return { kneeWallHeightMm, slopeRunMm };
}

function isValidStoredProject(val: unknown): val is StolarzProject {
  if (!val || typeof val !== 'object') return false;
  const p = val as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.roomWidthMm === 'number' &&
    typeof p.roomHeightMm === 'number' &&
    Array.isArray(p.modules) &&
    Boolean(p.globalGaps) &&
    Boolean(p.globalJoinery)
  );
}

function loadInitialProject(): StolarzProject {
  const storedCustomDecors = loadStoredCustomDecors();
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidStoredProject(parsed) && parsed.modules.length > 0) {
          return {
            ...parsed,
            fixtures: parsed.fixtures ?? [],
            customDecors: mergeCustomDecors(storedCustomDecors, parsed.customDecors),
          };
        }
      }
    } catch {
      // Fall back to default V3 house preset
    }
  }
  const initial = buildSampleProjectById('dom-parter-kuchnia-l-cargo');
  initial.customDecors = mergeCustomDecors(storedCustomDecors, initial.customDecors);
  return initial;
}

export function useProjectStore() {
  const [history, setHistory] = useState<HistoryState>(() => {
    const initial = loadInitialProject();
    return {
      past: [],
      present: initial,
      future: [],
    };
  });

  const [selectedModuleId, setSelectedModuleIdState] = useState<string | null>(() => {
    const first = history.present.modules[0];
    return first ? first.id : null;
  });

  const [selectedFixtureId, setSelectedFixtureIdState] = useState<string | null>(null);

  const setSelectedModuleId = useCallback((id: string | null) => {
    setSelectedModuleIdState(id);
    if (id !== null) {
      setSelectedFixtureIdState(null);
    }
  }, []);

  const setSelectedFixtureId = useCallback((id: string | null) => {
    setSelectedFixtureIdState(id);
    if (id !== null) {
      setSelectedModuleIdState(null);
    }
  }, []);

  const [toast, setToast] = useState<StatusToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (message: string, tone: StatusToast['tone'] = 'info', canUndo = false) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const nextId = Date.now();
      setToast({ id: nextId, message, tone, canUndo });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((curr) => (curr && curr.id === nextId ? null : curr));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  // Persist current project and custom Viyar decors to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history.present));
      if (history.present.customDecors) {
        saveStoredCustomDecors(history.present.customDecors);
      }
    } catch {
      // Ignore quota errors
    }
  }, [history.present]);

  const commitProject = useCallback((updater: (prev: StolarzProject) => StolarzProject | null) => {
    setHistory((curr) => {
      const next = updater(cloneProject(curr.present));
      if (!next) return curr;
      next.updatedAtIso = new Date().toISOString();
      const nextPast = [...curr.past, curr.present];
      if (nextPast.length > MAX_HISTORY_STEPS) {
        nextPast.shift();
      }
      return {
        past: nextPast,
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      const newPast = curr.past.slice(0, -1);
      notify('Cofnięto ostatnią zmianę', 'info', false);
      return {
        past: newPast,
        present: previous,
        future: [curr.present, ...curr.future].slice(0, MAX_HISTORY_STEPS),
      };
    });
  }, [notify]);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const [next, ...restFuture] = curr.future;
      notify('Ponowiono zmianę', 'info', false);
      return {
        past: [...curr.past, curr.present].slice(-MAX_HISTORY_STEPS),
        present: next,
        future: restFuture,
      };
    });
  }, [notify]);

  const loadPreset = useCallback(
    (presetId: string) => {
      const nextProj = buildSampleProjectById(presetId);
      const persistentCustom = loadStoredCustomDecors();
      commitProject((prev) => ({
        ...nextProj,
        customDecors: mergeCustomDecors(
          mergeCustomDecors(persistentCustom, prev.customDecors),
          nextProj.customDecors
        ),
      }));
      setSelectedFixtureIdState(null);
      setSelectedModuleIdState(nextProj.modules[0]?.id ?? null);
      notify(`Wczytano projekt: ${nextProj.name}`, 'ok', true);
    },
    [commitProject, notify]
  );

  const replaceProject = useCallback(
    (nextProject: StolarzProject, label?: string) => {
      const persistentCustom = loadStoredCustomDecors();
      commitProject((prev) => {
        const cloned = cloneProject(nextProject);
        cloned.fixtures = cloned.fixtures ?? [];
        cloned.customDecors = mergeCustomDecors(
          mergeCustomDecors(persistentCustom, prev.customDecors),
          cloned.customDecors
        );
        return cloned;
      });
      setSelectedFixtureIdState(null);
      setSelectedModuleIdState(nextProject.modules[0]?.id ?? null);
      notify(label ?? `Wczytano projekt: ${nextProject.name}`, 'ok', true);
    },
    [commitProject, notify]
  );

  const updateProjectMeta = useCallback(
    (patch: Partial<StolarzProject>) => {
      commitProject((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    [commitProject]
  );

  const updateCountertopConfig = useCallback(
    (patch: Partial<KitchenCountertopConfig>) => {
      commitProject((prev) => {
        const currentConfig: KitchenCountertopConfig = {
          ...FALLBACK_COUNTERTOP_CONFIG,
          ...(prev.countertopConfig ?? {}),
        };
        const nextConfig: KitchenCountertopConfig = {
          ...currentConfig,
          ...patch,
        };
        const nextThickness =
          patch.materialId !== undefined
            ? resolveCountertopThicknessFromMaterialId(patch.materialId)
            : prev.kitchenCountertopThicknessMm;

        return {
          ...prev,
          countertopConfig: nextConfig,
          kitchenCountertopThicknessMm: nextThickness,
        };
      });
    },
    [commitProject]
  );

  const updateGlobalGaps = useCallback(
    (patch: Partial<GapRules>) => {
      commitProject((prev) => ({
        ...prev,
        globalGaps: {
          ...prev.globalGaps,
          ...patch,
        },
      }));
    },
    [commitProject]
  );

  const updateGlobalJoinery = useCallback(
    (patch: Partial<CorpusJoineryRules>) => {
      commitProject((prev) => ({
        ...prev,
        globalJoinery: {
          ...prev.globalJoinery,
          ...patch,
        },
      }));
    },
    [commitProject]
  );

  const addModule = useCallback(
    (newModule: CabinetModule) => {
      commitProject((prev) => ({
        ...prev,
        modules: [...prev.modules, newModule],
      }));
      setSelectedFixtureIdState(null);
      setSelectedModuleIdState(newModule.id);
      notify(`Dodano moduł ${newModule.code} (${newModule.name})`, 'ok', true);
    },
    [commitProject, notify]
  );

  const appendModules = useCallback(
    (incomingModules: CabinetModule[]) => {
      if (incomingModules.length === 0) return;
      commitProject((prev) => ({
        ...prev,
        modules: [...prev.modules, ...incomingModules],
      }));
      setSelectedFixtureIdState(null);
      setSelectedModuleIdState(incomingModules[0].id);
      notify(`Zaimportowano ${incomingModules.length} modułów do projektu`, 'ok', true);
    },
    [commitProject, notify]
  );

  const updateModule = useCallback(
    (id: string, patch: Partial<CabinetModule>) => {
      commitProject((prev) => ({
        ...prev,
        modules: prev.modules.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    [commitProject]
  );

  const moveModulePosition = useCallback(
    (
      id: string,
      patch: Partial<Pick<CabinetModule, 'xMm' | 'yMm' | 'zMm' | 'rotationDeg'>>
    ) => {
      commitProject((prev) => {
        const target = prev.modules.find((m) => m.id === id);
        if (!target) return null;
        const changed =
          (patch.xMm !== undefined && Math.round(patch.xMm) !== Math.round(target.xMm)) ||
          (patch.yMm !== undefined && Math.round(patch.yMm) !== Math.round(target.yMm)) ||
          (patch.zMm !== undefined && Math.round(patch.zMm) !== Math.round(target.zMm)) ||
          (patch.rotationDeg !== undefined && patch.rotationDeg !== target.rotationDeg);
        if (!changed) return null;
        return {
          ...prev,
          modules: prev.modules.map((m) =>
            m.id === id
              ? {
                  ...m,
                  ...(patch.xMm !== undefined ? { xMm: Math.round(patch.xMm) } : {}),
                  ...(patch.yMm !== undefined ? { yMm: Math.round(patch.yMm) } : {}),
                  ...(patch.zMm !== undefined ? { zMm: Math.round(patch.zMm) } : {}),
                  ...(patch.rotationDeg !== undefined ? { rotationDeg: patch.rotationDeg } : {}),
                }
              : m
          ),
        };
      });
    },
    [commitProject]
  );

  const duplicateModule = useCallback(
    (id: string) => {
      let createdId: string | null = null;
      let createdCode = '';
      commitProject((prev) => {
        const idx = prev.modules.findIndex((m) => m.id === id);
        if (idx === -1) return null;
        const source = prev.modules[idx];
        const copy: CabinetModule = JSON.parse(JSON.stringify(source)) as CabinetModule;
        createdId = `mod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        createdCode = `${source.code}-B`;
        copy.id = createdId;
        copy.code = createdCode;
        copy.name = `${source.name} (kopia)`;

        const sameBand = prev.modules.filter(
          (m) => m.rotationDeg === 0 && Math.abs(m.yMm - source.yMm) < 100
        );
        if (source.rotationDeg === 0 && sameBand.length > 0) {
          const maxRight = Math.max(...sameBand.map((m) => m.xMm + m.widthMm));
          copy.xMm = maxRight;
        }

        const nextModules = [...prev.modules];
        nextModules.splice(idx + 1, 0, copy);
        return {
          ...prev,
          modules: nextModules,
        };
      });
      if (createdId) {
        setSelectedFixtureIdState(null);
        setSelectedModuleIdState(createdId);
        notify(`Powielono moduł jako ${createdCode}`, 'ok', true);
      }
    },
    [commitProject, notify]
  );

  const deleteModule = useCallback(
    (id: string) => {
      let deletedLabel = '';
      let fallbackSelectId: string | null = null;
      commitProject((prev) => {
        const idx = prev.modules.findIndex((m) => m.id === id);
        if (idx === -1) return null;
        const target = prev.modules[idx];
        deletedLabel = `${target.code} (${target.name})`;
        const remaining = prev.modules.filter((m) => m.id !== id);
        fallbackSelectId = remaining[Math.min(idx, remaining.length - 1)]?.id ?? null;
        return {
          ...prev,
          modules: remaining,
        };
      });
      setSelectedModuleIdState((curr) => (curr === id ? fallbackSelectId : curr));
      if (deletedLabel) {
        notify(`Usunięto moduł ${deletedLabel}`, 'warn', true);
      }
    },
    [commitProject, notify]
  );

  const moveModuleOrder = useCallback(
    (id: string, direction: 'UP' | 'DOWN') => {
      commitProject((prev) => {
        const idx = prev.modules.findIndex((m) => m.id === id);
        if (idx === -1) return null;
        const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= prev.modules.length) return null;
        const nextModules = [...prev.modules];
        const [item] = nextModules.splice(idx, 1);
        nextModules.splice(swapIdx, 0, item);
        return {
          ...prev,
          modules: nextModules,
        };
      });
    },
    [commitProject]
  );

  // V2/V3 Fixtures (AGD / RTV / Windows / Doors / Obstacles)
  const addFixture = useCallback(
    (newFixture: RoomFixture) => {
      commitProject((prev) => ({
        ...prev,
        fixtures: [...(prev.fixtures ?? []), newFixture],
      }));
      setSelectedModuleIdState(null);
      setSelectedFixtureIdState(newFixture.id);
      notify(`Dodano element wyposażenia: ${newFixture.code} (${newFixture.name})`, 'ok', true);
    },
    [commitProject, notify]
  );

  const updateFixture = useCallback(
    (id: string, patch: Partial<RoomFixture>) => {
      commitProject((prev) => ({
        ...prev,
        fixtures: (prev.fixtures ?? []).map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
    },
    [commitProject]
  );

  const moveFixturePosition = useCallback(
    (
      id: string,
      patch: Partial<Pick<RoomFixture, 'xMm' | 'yMm' | 'zMm' | 'rotationDeg'>>
    ) => {
      commitProject((prev) => {
        const list = prev.fixtures ?? [];
        const target = list.find((f) => f.id === id);
        if (!target) return null;
        const changed =
          (patch.xMm !== undefined && Math.round(patch.xMm) !== Math.round(target.xMm)) ||
          (patch.yMm !== undefined && Math.round(patch.yMm) !== Math.round(target.yMm)) ||
          (patch.zMm !== undefined && Math.round(patch.zMm) !== Math.round(target.zMm)) ||
          (patch.rotationDeg !== undefined && patch.rotationDeg !== target.rotationDeg);
        if (!changed) return null;
        return {
          ...prev,
          fixtures: list.map((f) =>
            f.id === id
              ? {
                  ...f,
                  ...(patch.xMm !== undefined ? { xMm: Math.round(patch.xMm) } : {}),
                  ...(patch.yMm !== undefined ? { yMm: Math.round(patch.yMm) } : {}),
                  ...(patch.zMm !== undefined ? { zMm: Math.round(patch.zMm) } : {}),
                  ...(patch.rotationDeg !== undefined ? { rotationDeg: patch.rotationDeg } : {}),
                }
              : f
          ),
        };
      });
    },
    [commitProject]
  );

  const deleteFixture = useCallback(
    (id: string) => {
      let deletedLabel = '';
      commitProject((prev) => {
        const list = prev.fixtures ?? [];
        const target = list.find((f) => f.id === id);
        if (!target) return null;
        deletedLabel = `${target.code} (${target.name})`;
        return {
          ...prev,
          fixtures: list.filter((f) => f.id !== id),
        };
      });
      setSelectedFixtureIdState((curr) => (curr === id ? null : curr));
      if (deletedLabel) {
        notify(`Usunięto element ${deletedLabel}`, 'warn', true);
      }
    },
    [commitProject, notify]
  );

  const rotateSelectedBy90 = useCallback(() => {
    if (selectedModuleId) {
      let nextDegLabel = '';
      commitProject((prev) => {
        const mod = prev.modules.find((m) => m.id === selectedModuleId);
        if (!mod) return null;
        const cycle: Record<0 | 90 | -90, 0 | 90 | -90> = {
          0: 90,
          90: -90,
          [-90]: 0,
        };
        const nextRot = cycle[mod.rotationDeg];
        nextDegLabel = `${mod.code} -> ${nextRot}°`;
        return {
          ...prev,
          modules: prev.modules.map((m) =>
            m.id === selectedModuleId ? { ...m, rotationDeg: nextRot } : m
          ),
        };
      });
      if (nextDegLabel) {
        notify(`Obrócono moduł ${nextDegLabel}`, 'info', true);
      }
      return;
    }

    if (selectedFixtureId) {
      let nextDegLabel = '';
      commitProject((prev) => {
        const list = prev.fixtures ?? [];
        const fix = list.find((f) => f.id === selectedFixtureId);
        if (!fix) return null;
        const cycle: Record<0 | 90 | 180 | -90, 0 | 90 | 180 | -90> = {
          0: 90,
          90: 180,
          180: -90,
          [-90]: 0,
        };
        const nextRot = cycle[fix.rotationDeg];
        nextDegLabel = `${fix.code} -> ${nextRot}°`;
        return {
          ...prev,
          fixtures: list.map((f) =>
            f.id === selectedFixtureId ? { ...f, rotationDeg: nextRot } : f
          ),
        };
      });
      if (nextDegLabel) {
        notify(`Obrócono obiekt ${nextDegLabel}`, 'info', true);
      }
    }
  }, [commitProject, notify, selectedFixtureId, selectedModuleId]);

  // Floor Plan Calibration & Attic Line Slope Solver Application (R24 1000 mm knee wall)
  const applyFloorPlan = useCallback(
    (payload: ApplyFloorPlanPayload) => {
      const {
        floorPlan,
        roomWidthMm,
        roomDepthMm,
        roomHeightMm,
        applySlopeToAtticModules,
      } = payload;

      commitProject((prev) => {
        const nextWidth =
          roomWidthMm !== undefined && Number.isFinite(roomWidthMm) && roomWidthMm >= 600
            ? Math.round(roomWidthMm)
            : prev.roomWidthMm;
        const nextDepth =
          roomDepthMm !== undefined && Number.isFinite(roomDepthMm) && roomDepthMm >= 600
            ? Math.round(roomDepthMm)
            : prev.roomDepthMm;
        const nextHeight =
          roomHeightMm !== undefined && Number.isFinite(roomHeightMm) && roomHeightMm >= 1600
            ? Math.round(roomHeightMm)
            : prev.roomHeightMm;

        let nextModules = prev.modules;
        if (applySlopeToAtticModules && floorPlan?.atticLines?.enabled) {
          const { kneeWallHeightMm, slopeRunMm } = computeSlopeFromBlueprintLines(
            floorPlan.atticLines,
            nextHeight
          );
          const side = floorPlan.atticLines.slopeSide;
          nextModules = prev.modules.map((m) => {
            if (m.kind !== 'WARDROBE_ATTIC_SLOPED' || !m.atticSlope) return m;
            return {
              ...m,
              atticSlope: {
                ...m.atticSlope,
                sideSlopeMode: side,
                leftKneeHeightMm:
                  side === 'LEFT' || side === 'BOTH'
                    ? kneeWallHeightMm
                    : m.atticSlope.leftKneeHeightMm,
                leftSlopeRunMm:
                  side === 'LEFT' || side === 'BOTH' ? slopeRunMm : m.atticSlope.leftSlopeRunMm,
                rightKneeHeightMm:
                  side === 'RIGHT' || side === 'BOTH'
                    ? kneeWallHeightMm
                    : m.atticSlope.rightKneeHeightMm,
                rightSlopeRunMm:
                  side === 'RIGHT' || side === 'BOTH' ? slopeRunMm : m.atticSlope.rightSlopeRunMm,
              },
            };
          });
        }

        return {
          ...prev,
          roomWidthMm: nextWidth,
          roomDepthMm: nextDepth,
          roomHeightMm: nextHeight,
          floorPlan,
          modules: nextModules,
        };
      });

      notify(
        floorPlan
          ? `Zastosowano rzut domu (${floorPlan.fileName})`
          : 'Wyłączono podkład rzutu domu',
        'ok',
        true
      );
    },
    [commitProject, notify]
  );

  // Custom Viyar.pl Decors & One-Click Assignment
  const addCustomDecor = useCallback(
    (decor: MaterialDecorSpec) => {
      const normalized: MaterialDecorSpec = {
        ...decor,
        isCustom: true,
      };
      commitProject((prev) => {
        const nextCustom = mergeCustomDecors(prev.customDecors, [normalized]);
        saveStoredCustomDecors(nextCustom);
        return {
          ...prev,
          customDecors: nextCustom,
        };
      });
      notify(`Dodano materiał Viyar: ${decor.name}`, 'ok', true);
    },
    [commitProject, notify]
  );

  const deleteCustomDecor = useCallback(
    (decorId: DecorId) => {
      commitProject((prev) => {
        const nextCustom = (prev.customDecors ?? []).filter((d) => d.id !== decorId);
        saveStoredCustomDecors(nextCustom);
        const nextModules = prev.modules.map((m) => ({
          ...m,
          frontDecorId: m.frontDecorId === decorId ? 'WHITE_ALPINE' : m.frontDecorId,
          corpusDecorId: m.corpusDecorId === decorId ? 'WHITE_ALPINE' : m.corpusDecorId,
        }));
        return {
          ...prev,
          customDecors: nextCustom,
          modules: nextModules,
        };
      });
      notify('Usunięto własny materiał Viyar z katalogu', 'warn', true);
    },
    [commitProject, notify]
  );

  const assignViyarDecor = useCallback(
    (
      target: ViyarDecorAssignTarget,
      decorId: DecorId,
      recommendedThicknessMm?: BoardThicknessMm,
      recommendedEdgeMm?: EdgeThicknessMm
    ) => {
      commitProject((prev) => {
        if (target === 'ALL_FRONTS') {
          return {
            ...prev,
            globalJoinery: {
              ...prev.globalJoinery,
              ...(recommendedThicknessMm !== undefined
                ? { frontThicknessMm: recommendedThicknessMm }
                : {}),
              ...(recommendedEdgeMm !== undefined ? { frontEdgeMm: recommendedEdgeMm } : {}),
            },
            modules: prev.modules.map((m) => ({
              ...m,
              frontDecorId: decorId,
              joineryOverrides: m.joineryOverrides
                ? {
                    ...m.joineryOverrides,
                    ...(recommendedThicknessMm !== undefined
                      ? { frontThicknessMm: recommendedThicknessMm }
                      : {}),
                    ...(recommendedEdgeMm !== undefined ? { frontEdgeMm: recommendedEdgeMm } : {}),
                  }
                : undefined,
            })),
          };
        }

        if (target === 'ALL_CORPUS' || target === 'ALL_CORPUSES') {
          return {
            ...prev,
            globalJoinery: {
              ...prev.globalJoinery,
              ...(recommendedThicknessMm !== undefined
                ? { corpusThicknessMm: recommendedThicknessMm }
                : {}),
              ...(recommendedEdgeMm !== undefined ? { corpusEdgeMm: recommendedEdgeMm } : {}),
            },
            modules: prev.modules.map((m) => ({
              ...m,
              corpusDecorId: decorId,
              joineryOverrides: m.joineryOverrides
                ? {
                    ...m.joineryOverrides,
                    ...(recommendedThicknessMm !== undefined
                      ? { corpusThicknessMm: recommendedThicknessMm }
                      : {}),
                    ...(recommendedEdgeMm !== undefined ? { corpusEdgeMm: recommendedEdgeMm } : {}),
                  }
                : undefined,
            })),
          };
        }

        const targetModuleId = selectedModuleId ?? prev.modules[0]?.id;
        if (!targetModuleId) return null;

        const isFront =
          target === 'MODULE_FRONT' || target === 'SELECTED_FRONT' || target === 'FRONT';

        return {
          ...prev,
          modules: prev.modules.map((m) => {
            if (m.id !== targetModuleId) return m;
            if (isFront) {
              const nextOverrides = {
                ...(m.joineryOverrides ?? {}),
                ...(recommendedThicknessMm !== undefined
                  ? { frontThicknessMm: recommendedThicknessMm }
                  : {}),
                ...(recommendedEdgeMm !== undefined ? { frontEdgeMm: recommendedEdgeMm } : {}),
              };
              return {
                ...m,
                frontDecorId: decorId,
                joineryOverrides:
                  Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
              };
            }
            const nextOverrides = {
              ...(m.joineryOverrides ?? {}),
              ...(recommendedThicknessMm !== undefined
                ? { corpusThicknessMm: recommendedThicknessMm }
                : {}),
              ...(recommendedEdgeMm !== undefined ? { corpusEdgeMm: recommendedEdgeMm } : {}),
            };
            return {
              ...m,
              corpusDecorId: decorId,
              joineryOverrides:
                Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
            };
          }),
        };
      });

      notify('Przypisano materiał z katalogu Viyar', 'ok', true);
    },
    [commitProject, notify, selectedModuleId]
  );

  return {
    project: history.present,
    selectedModuleId,
    setSelectedModuleId,
    selectedFixtureId,
    setSelectedFixtureId,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    toast,
    notify,
    dismissToast,
    undo,
    redo,
    loadPreset,
    replaceProject,
    updateProjectMeta,
    updateCountertopConfig,
    updateGlobalGaps,
    updateGlobalJoinery,
    addModule,
    appendModules,
    updateModule,
    moveModulePosition,
    duplicateModule,
    deleteModule,
    moveModuleOrder,
    addFixture,
    updateFixture,
    moveFixturePosition,
    deleteFixture,
    rotateSelectedBy90,
    applyFloorPlan,
    addCustomDecor,
    deleteCustomDecor,
    assignViyarDecor,
  };
}
