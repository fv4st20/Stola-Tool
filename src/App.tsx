import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CabinetModule,
  ModuleKind,
  RoomFixture,
  RoomFixtureKind,
  StolarzProject,
} from './types/domain';
import {
  calculateProjectCutlist,
  createDefaultFixture,
  createDefaultModule,
} from './engine';
import { Viewport3D, type View3DMode } from './components/viewport3d/Viewport3D';
import { ExcelModal, type ExcelModalTab } from './components/excel/ExcelModal';
import {
  CabinetInspectorPanel,
  CutlistOrderTable,
  FloorPlanModal,
  ModuleCatalogSidebar,
  SummaryHardwareBar,
  TopToolbar,
  ViyarCatalogModal,
} from './components/workspace';
import { SAMPLE_PRESET_METAS } from './presets/sampleProjects';
import { useProjectStore } from './store/projectStore';
import { openProjectFromJsonFile, saveProjectToJsonFile } from './store/fileBridge';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export const App: React.FC = () => {
  const {
    project,
    selectedModuleId,
    setSelectedModuleId,
    selectedFixtureId,
    setSelectedFixtureId,
    canUndo,
    canRedo,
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
  } = useProjectStore();

  const [viewMode, setViewMode] = useState<View3DMode>('FRONTS');
  const [openProgress, setOpenProgress] = useState<number>(0.24);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);

  // V2 Modals
  const [excelModalOpen, setExcelModalOpen] = useState<boolean>(false);
  const [excelInitialTab, setExcelInitialTab] = useState<ExcelModalTab>('EXPORT');
  const [floorPlanModalOpen, setFloorPlanModalOpen] = useState<boolean>(false);
  const [viyarCatalogModalOpen, setViyarCatalogModalOpen] = useState<boolean>(false);

  const anyModalOpen = excelModalOpen || floorPlanModalOpen || viyarCatalogModalOpen;

  // Resizable workbench dock dimensions
  const [leftDockWidth, setLeftDockWidth] = useState<number>(264);
  const [rightDockWidth, setRightDockWidth] = useState<number>(340);
  const [bottomDockHeight, setBottomDockHeight] = useState<number>(276);
  const [activeDragAxis, setActiveDragAxis] = useState<'LEFT' | 'RIGHT' | 'BOTTOM' | null>(null);
  const dragStartRef = useRef<{ startPos: number; startSize: number }>({
    startPos: 0,
    startSize: 0,
  });

  // Deterministic real-time carpentry & fixture calculation
  const calculation = useMemo(() => calculateProjectCutlist(project), [project]);

  const selectedModule: CabinetModule | null = useMemo(() => {
    if (!selectedModuleId) return null;
    return project.modules.find((m) => m.id === selectedModuleId) ?? null;
  }, [project.modules, selectedModuleId]);

  const selectedFixture: RoomFixture | null = useMemo(() => {
    if (!selectedFixtureId) return null;
    return (project.fixtures ?? []).find((f) => f.id === selectedFixtureId) ?? null;
  }, [project.fixtures, selectedFixtureId]);

  const openExcelWithTab = useCallback(
    (tab: ExcelModalTab) => {
      dismissToast();
      setExcelInitialTab(tab);
      setExcelModalOpen(true);
    },
    [dismissToast]
  );

  const openFloorPlanModal = useCallback(() => {
    dismissToast();
    setFloorPlanModalOpen(true);
  }, [dismissToast]);

  const openViyarCatalogModal = useCallback(() => {
    dismissToast();
    setViyarCatalogModalOpen(true);
  }, [dismissToast]);

  const handleAddModule = useCallback(
    (kind: ModuleKind) => {
      const created = createDefaultModule(kind, project.modules);
      addModule(created);
    },
    [addModule, project.modules]
  );

  const handleAddFixture = useCallback(
    (kind: RoomFixtureKind) => {
      const created = createDefaultFixture(kind, project.fixtures);
      addFixture(created);
    },
    [addFixture, project.fixtures]
  );

  const handleSaveProjectJson = useCallback(async () => {
    try {
      const res = await saveProjectToJsonFile(project);
      if (res.saved) {
        notify(`Zapisano projekt: ${res.label ?? project.name}`, 'ok');
      }
    } catch {
      notify('Nie udało się zapisać pliku projektu (.json).', 'error');
    }
  }, [notify, project]);

  const handleLoadProjectJson = useCallback(async () => {
    try {
      const res = await openProjectFromJsonFile();
      if (res.error) {
        notify(res.error, 'error');
        return;
      }
      if (res.project) {
        replaceProject(res.project, `Wczytano plik projektu: ${res.project.name}`);
      }
    } catch {
      notify('Błąd podczas otwierania pliku projektu (.json).', 'error');
    }
  }, [notify, replaceProject]);

  const handleImportFullProject = useCallback(
    (importedProject: StolarzProject) => {
      replaceProject(importedProject, `Zaimportowano pełny projekt 3D: ${importedProject.name}`);
      setExcelModalOpen(false);
    },
    [replaceProject]
  );

  const handleImportModulesAppend = useCallback(
    (modules: CabinetModule[]) => {
      appendModules(modules);
      setExcelModalOpen(false);
    },
    [appendModules]
  );

  // Expose preset & view hooks for automated inspection
  useEffect(() => {
    const win = window as unknown as {
      __stolarzLoadPreset?: (id: string) => void;
      __stolarzSetViewMode?: (mode: View3DMode) => void;
    };
    win.__stolarzLoadPreset = loadPreset;
    win.__stolarzSetViewMode = setViewMode;
    return () => {
      delete win.__stolarzLoadPreset;
      delete win.__stolarzSetViewMode;
    };
  }, [loadPreset]);

  // Global CAD keyboard accelerators (Ctrl+Z, Ctrl+Y, Ctrl+E, Ctrl+S, Ctrl+O, R, Delete, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const editable = isEditableElement(e.target);

      if (mod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (excelModalOpen) {
          setExcelModalOpen(false);
        } else {
          openExcelWithTab('EXPORT');
        }
        return;
      }

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveProjectJson();
        return;
      }

      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void handleLoadProjectJson();
        return;
      }

      if (!editable && mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (!editable && mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if (!editable && !anyModalOpen && !mod && !e.altKey && e.key.toLowerCase() === 'r') {
        if (selectedModuleId || selectedFixtureId) {
          e.preventDefault();
          rotateSelectedBy90();
        }
        return;
      }

      if (!editable && !anyModalOpen && e.key === 'Delete') {
        if (selectedModuleId) {
          e.preventDefault();
          deleteModule(selectedModuleId);
          return;
        }
        if (selectedFixtureId) {
          e.preventDefault();
          deleteFixture(selectedFixtureId);
          return;
        }
      }

      if (e.key === 'Escape') {
        if (floorPlanModalOpen) {
          setFloorPlanModalOpen(false);
        } else if (viyarCatalogModalOpen) {
          setViyarCatalogModalOpen(false);
        } else if (excelModalOpen) {
          setExcelModalOpen(false);
        } else if (toast) {
          dismissToast();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    anyModalOpen,
    deleteFixture,
    deleteModule,
    dismissToast,
    excelModalOpen,
    floorPlanModalOpen,
    handleLoadProjectJson,
    handleSaveProjectJson,
    openExcelWithTab,
    redo,
    rotateSelectedBy90,
    selectedFixtureId,
    selectedModuleId,
    toast,
    undo,
    viyarCatalogModalOpen,
  ]);

  // Drag-resize splitters
  useEffect(() => {
    if (!activeDragAxis) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (activeDragAxis === 'LEFT') {
        const delta = e.clientX - dragStartRef.current.startPos;
        setLeftDockWidth(Math.max(224, Math.min(400, dragStartRef.current.startSize + delta)));
      } else if (activeDragAxis === 'RIGHT') {
        const delta = dragStartRef.current.startPos - e.clientX;
        setRightDockWidth(Math.max(290, Math.min(470, dragStartRef.current.startSize + delta)));
      } else if (activeDragAxis === 'BOTTOM') {
        const delta = dragStartRef.current.startPos - e.clientY;
        const maxBottom = Math.max(220, Math.floor(window.innerHeight * 0.65));
        setBottomDockHeight(
          Math.max(165, Math.min(maxBottom, dragStartRef.current.startSize + delta))
        );
      }
    };

    const handleMouseUp = () => {
      setActiveDragAxis(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [activeDragAxis]);

  const workbenchVars = {
    '--left-dock-width': `${leftDockWidth}px`,
    '--right-dock-width': `${rightDockWidth}px`,
    '--bottom-dock-height': `${bottomDockHeight}px`,
  } as React.CSSProperties;

  return (
    <div className="stolarz-workbench" style={workbenchVars}>
      <div className="stolarz-workbench-header">
        <TopToolbar
          project={project}
          canUndo={canUndo}
          canRedo={canRedo}
          presets={SAMPLE_PRESET_METAS}
          onUndo={undo}
          onRedo={redo}
          onLoadPreset={loadPreset}
          onUpdateProjectMeta={updateProjectMeta}
          onOpenFloorPlanModal={openFloorPlanModal}
          onOpenViyarCatalogModal={openViyarCatalogModal}
          onOpenViyarExportModal={() => openExcelWithTab('VIYAR_PRO')}
          onOpenExcelModal={() => openExcelWithTab('EXPORT')}
          onSaveProjectJson={() => void handleSaveProjectJson()}
          onLoadProjectJson={() => void handleLoadProjectJson()}
        />
      </div>

      <main className="stolarz-main-grid">
        <aside className="stolarz-left-dock" aria-label="Katalog modułów i wyposażenia AGD/RTV">
          <ModuleCatalogSidebar
            project={project}
            selectedModuleId={selectedModuleId}
            onSelectModule={setSelectedModuleId}
            onAddModule={handleAddModule}
            onDuplicateModule={duplicateModule}
            onDeleteModule={deleteModule}
            onMoveModuleOrder={moveModuleOrder}
            selectedFixtureId={selectedFixtureId}
            onSelectFixture={setSelectedFixtureId}
            onAddFixture={handleAddFixture}
            onDeleteFixture={deleteFixture}
          />
        </aside>

        <div
          className={`cad-splitter-vertical ${activeDragAxis === 'LEFT' ? 'is-dragging' : ''}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="Zmień szerokość panelu katalogu"
          onMouseDown={(e) => {
            e.preventDefault();
            dragStartRef.current = { startPos: e.clientX, startSize: leftDockWidth };
            setActiveDragAxis('LEFT');
          }}
        />

        <section
          className="stolarz-center-column"
          aria-label="Scena 3D, rzut 2D oraz rozkrój i przekroje"
        >
          <div className="stolarz-viewport-stage">
            <Viewport3D
              project={project}
              calculation={calculation}
              selectedModuleId={selectedModuleId}
              onSelectModule={setSelectedModuleId}
              selectedFixtureId={selectedFixtureId}
              onSelectFixture={setSelectedFixtureId}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              openProgress={openProgress}
              onChangeOpenProgress={setOpenProgress}
              showDimensions={showDimensions}
              onToggleDimensions={() => setShowDimensions((prev) => !prev)}
              onMoveModulePosition={moveModulePosition}
              onMoveFixturePosition={moveFixturePosition}
              onOpenFloorPlanModal={openFloorPlanModal}
            />
          </div>

          <div
            className={`cad-splitter-horizontal ${activeDragAxis === 'BOTTOM' ? 'is-dragging' : ''}`}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Zmień wysokość panelu formatek i przekrojów"
            onMouseDown={(e) => {
              e.preventDefault();
              dragStartRef.current = { startPos: e.clientY, startSize: bottomDockHeight };
              setActiveDragAxis('BOTTOM');
            }}
          >
            <span className="cad-splitter-grip" />
          </div>

          <div className="stolarz-bottom-cutlist-dock">
            <CutlistOrderTable
              project={project}
              calculation={calculation}
              selectedModuleId={selectedModuleId}
              onSelectModule={setSelectedModuleId}
            />
          </div>
        </section>

        <div
          className={`cad-splitter-vertical ${activeDragAxis === 'RIGHT' ? 'is-dragging' : ''}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="Zmień szerokość inspektora"
          onMouseDown={(e) => {
            e.preventDefault();
            dragStartRef.current = { startPos: e.clientX, startSize: rightDockWidth };
            setActiveDragAxis('RIGHT');
          }}
        />

        <aside className="stolarz-right-dock" aria-label="Inspektor wymiarów, konstrukcji i AGD">
          <CabinetInspectorPanel
            project={project}
            selectedModule={selectedModule}
            selectedFixture={selectedFixture}
            calculation={calculation}
            onUpdateModule={updateModule}
            onUpdateFixture={updateFixture}
            onUpdateGlobalGaps={updateGlobalGaps}
            onUpdateGlobalJoinery={updateGlobalJoinery}
            onUpdateCountertopConfig={updateCountertopConfig}
            onOpenViyarCatalogModal={openViyarCatalogModal}
          />
        </aside>
      </main>

      <footer className="stolarz-summary-footer">
        <SummaryHardwareBar
          project={project}
          calculation={calculation}
          onSelectModule={setSelectedModuleId}
          onSelectFixture={setSelectedFixtureId}
        />
      </footer>

      <FloorPlanModal
        isOpen={floorPlanModalOpen}
        onClose={() => setFloorPlanModalOpen(false)}
        project={project}
        onApplyFloorPlan={applyFloorPlan}
      />

      <ViyarCatalogModal
        isOpen={viyarCatalogModalOpen}
        onClose={() => setViyarCatalogModalOpen(false)}
        project={project}
        selectedModule={selectedModule}
        onAddCustomDecor={addCustomDecor}
        onDeleteCustomDecor={deleteCustomDecor}
        onAssignDecor={assignViyarDecor}
      />

      <ExcelModal
        isOpen={excelModalOpen}
        onClose={() => setExcelModalOpen(false)}
        project={project}
        calculation={calculation}
        onImportProject={handleImportFullProject}
        onImportModulesAppend={handleImportModulesAppend}
        initialTab={excelInitialTab}
      />

      {toast && !anyModalOpen && (
        <div className="cad-toast-region" role="status" aria-live="polite">
          <div
            className={`cad-toast ${
              toast.tone === 'ok'
                ? 'cad-toast-ok'
                : toast.tone === 'warn'
                  ? 'cad-toast-warn'
                  : toast.tone === 'error'
                    ? 'cad-toast-error'
                    : ''
            }`}
          >
            <span>{toast.message}</span>
            {toast.canUndo && canUndo && (
              <button
                type="button"
                className="btn btn-sm btn-amber-outline"
                onClick={() => {
                  undo();
                  dismissToast();
                }}
              >
                Cofnij <kbd>Ctrl+Z</kbd>
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={dismissToast}
              aria-label="Zamknij powiadomienie"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
