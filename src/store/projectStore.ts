import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CabinetModule,
  CorpusJoineryRules,
  GapRules,
  StolarzProject,
} from '../types/domain';
import { buildSampleProjectById } from '../presets/sampleProjects';

const STORAGE_KEY = 'stolarz_cad_active_project_v1';
const MAX_HISTORY_STEPS = 50;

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
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidStoredProject(parsed) && parsed.modules.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage parse failure and fall back to default preset
  }
  return buildSampleProjectById('poddasze-skos');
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

  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(() => {
    const first = history.present.modules[0];
    return first ? first.id : null;
  });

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

  // Persist current project to localStorage cleanly
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history.present));
    } catch {
      // Ignore quota errors
    }
  }, [history.present]);

  const commitProject = useCallback((updater: (prev: StolarzProject) => StolarzProject) => {
    setHistory((curr) => {
      const next = updater(cloneProject(curr.present));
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
      commitProject(() => nextProj);
      setSelectedModuleId(nextProj.modules[0]?.id ?? null);
      notify(`Wczytano projekt startowy: ${nextProj.name}`, 'ok', true);
    },
    [commitProject, notify]
  );

  const replaceProject = useCallback(
    (nextProject: StolarzProject, label?: string) => {
      commitProject(() => cloneProject(nextProject));
      setSelectedModuleId(nextProject.modules[0]?.id ?? null);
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
      setSelectedModuleId(newModule.id);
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
      setSelectedModuleId(incomingModules[0].id);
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

  const duplicateModule = useCallback(
    (id: string) => {
      let createdId: string | null = null;
      let createdCode = '';
      commitProject((prev) => {
        const idx = prev.modules.findIndex((m) => m.id === id);
        if (idx === -1) return prev;
        const source = prev.modules[idx];
        const copy: CabinetModule = JSON.parse(JSON.stringify(source)) as CabinetModule;
        createdId = `mod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        createdCode = `${source.code}-B`;
        copy.id = createdId;
        copy.code = createdCode;
        copy.name = `${source.name} (kopia)`;

        // Place adjacent along X if non-rotated on same elevation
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
        setSelectedModuleId(createdId);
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
        if (idx === -1) return prev;
        const target = prev.modules[idx];
        deletedLabel = `${target.code} (${target.name})`;
        const remaining = prev.modules.filter((m) => m.id !== id);
        fallbackSelectId = remaining[Math.min(idx, remaining.length - 1)]?.id ?? null;
        return {
          ...prev,
          modules: remaining,
        };
      });
      setSelectedModuleId((curr) => (curr === id ? fallbackSelectId : curr));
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
        if (idx === -1) return prev;
        const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= prev.modules.length) return prev;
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

  return {
    project: history.present,
    selectedModuleId,
    setSelectedModuleId,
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
    updateGlobalGaps,
    updateGlobalJoinery,
    addModule,
    appendModules,
    updateModule,
    duplicateModule,
    deleteModule,
    moveModuleOrder,
  };
}
