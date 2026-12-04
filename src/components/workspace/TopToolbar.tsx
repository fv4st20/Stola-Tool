import React, { useEffect, useRef, useState } from 'react';
import type { DimensionDisplayMode, StolarzProject } from '../../types/domain';
import {
  BrandCaliperIcon,
  ChevronDownIcon,
  FolderOpenIcon,
  PresetLayersIcon,
  RedoIcon,
  RulerRoomIcon,
  SaveDiskIcon,
  SpreadsheetIcon,
  UndoIcon,
} from './Icons';
import { clampNum, formatMm } from './workspaceConstants';

export interface SamplePresetMeta {
  id: string;
  name: string;
  description: string;
}

export interface TopToolbarProps {
  project: StolarzProject;
  canUndo: boolean;
  canRedo: boolean;
  presets: SamplePresetMeta[];
  onUndo: () => void;
  onRedo: () => void;
  onLoadPreset: (presetId: string) => void;
  onUpdateProjectMeta: (patch: Partial<StolarzProject>) => void;
  onOpenExcelModal: () => void;
  onSaveProjectJson: () => void;
  onLoadProjectJson: () => void;
}

const DIMENSION_MODES: Array<{ mode: DimensionDisplayMode; label: string; title: string }> = [
  {
    mode: 'BOTH',
    label: 'Oba wym.',
    title: 'Pokazuj wymiar gotowy (z okleiną) oraz wymiar cięcia (bez okleiny)',
  },
  {
    mode: 'FINISHED',
    label: 'Gotowy',
    title: 'Eksponuj wymiar gotowy formatki po oklejeniu obrzeżem',
  },
  {
    mode: 'CUT',
    label: 'Cięcie',
    title: 'Eksponuj wymiar cięcia piły po odjęciu grubości obrzeży D1/D2 i S1/S2',
  },
];

const RULER_STOPS_MM = [
  0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700,
  1800, 1900, 2000, 2100, 2200, 2300, 2400,
];

export const TopToolbar: React.FC<TopToolbarProps> = ({
  project,
  canUndo,
  canRedo,
  presets,
  onUndo,
  onRedo,
  onLoadPreset,
  onUpdateProjectMeta,
  onOpenExcelModal,
  onSaveProjectJson,
  onLoadProjectJson,
}) => {
  const [openPopover, setOpenPopover] = useState<'ROOM' | 'PRESETS' | null>(null);
  const toolbarRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openPopover) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover]);

  const handleNumericRoomPatch = (
    field:
      | 'roomWidthMm'
      | 'roomHeightMm'
      | 'roomDepthMm'
      | 'kitchenCountertopThicknessMm',
    raw: string,
    min: number,
    max: number
  ) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    onUpdateProjectMeta({ [field]: clampNum(Math.round(parsed), min, max) });
  };

  return (
    <header className="ws-toolbar" ref={toolbarRef}>
      <div className="ws-toolbar-main">
        {/* Left: Brand + Project & Client Metadata + Room Popover + Presets */}
        <div className="ws-toolbar-group">
          <div className="ws-brand">
            <span className="ws-brand-mark" title="StolarzCAD 3D · Rozkrój i wizualizacja">
              <BrandCaliperIcon size={18} />
            </span>
            <div>
              <div className="ws-brand-title">StolarzCAD</div>
              <span className="ws-brand-sub">3D · Rozkrój mm</span>
            </div>
          </div>

          <div className="ws-meta-fields">
            <label className="ws-inline-field" title="Nazwa bieżącego projektu meblowego">
              <span className="ws-inline-field-label">Projekt</span>
              <input
                type="text"
                className="ws-inline-input"
                value={project.name}
                placeholder="Nazwa projektu"
                aria-label="Nazwa projektu"
                onChange={(e) => onUpdateProjectMeta({ name: e.target.value })}
              />
            </label>

            <label className="ws-inline-field" title="Imię, nazwisko lub symbol zlecenia klienta">
              <span className="ws-inline-field-label">Klient</span>
              <input
                type="text"
                className="ws-inline-input ws-inline-input-client"
                value={project.clientName}
                placeholder="Zlecenie / klient"
                aria-label="Nazwa klienta"
                onChange={(e) => onUpdateProjectMeta({ clientName: e.target.value })}
              />
            </label>
          </div>

          {/* Room Dimensions & Countertop Popover */}
          <div className="ws-popover-anchor">
            <button
              type="button"
              className={`btn btn-secondary ${openPopover === 'ROOM' ? 'btn-amber-outline' : ''}`}
              style={{ padding: '0 8px' }}
              aria-expanded={openPopover === 'ROOM'}
              aria-haspopup="dialog"
              onClick={() => setOpenPopover((prev) => (prev === 'ROOM' ? null : 'ROOM'))}
              title={`Wymiary pomieszczenia: ${formatMm(project.roomWidthMm)}×${formatMm(
                project.roomHeightMm
              )}×${formatMm(project.roomDepthMm)} mm · Blat ${project.kitchenCountertopThicknessMm} mm`}
            >
              <RulerRoomIcon size={14} />
              <span className="tabular-nums">
                {formatMm(project.roomWidthMm)}×{formatMm(project.roomHeightMm)}
              </span>
              <span style={{ color: 'var(--ink-muted)', fontSize: '11px' }}>
                B<strong className="tabular-nums">{project.kitchenCountertopThicknessMm}</strong>
              </span>
              <ChevronDownIcon size={12} />
            </button>

            {openPopover === 'ROOM' && (
              <div
                className="ws-popover"
                role="dialog"
                aria-label="Wymiary pomieszczenia i blatu"
                style={{ width: 320 }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 'var(--space-2)',
                  }}
                >
                  <span className="section-title">Wnęka i parametry sceny</span>
                  <kbd>Esc</kbd>
                </div>

                <div className="ws-grid-2" style={{ marginBottom: 'var(--space-2)' }}>
                  <div className="ws-field">
                    <label className="field-label" htmlFor="room-width-input">
                      Szerokość ściany / wnęki
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        id="room-width-input"
                        type="number"
                        min={600}
                        max={12000}
                        step={10}
                        className="input input-num"
                        value={project.roomWidthMm}
                        onChange={(e) =>
                          handleNumericRoomPatch('roomWidthMm', e.target.value, 600, 12000)
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label" htmlFor="room-height-input">
                      Wysokość pomieszczenia
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        id="room-height-input"
                        type="number"
                        min={1200}
                        max={4500}
                        step={10}
                        className="input input-num"
                        value={project.roomHeightMm}
                        onChange={(e) =>
                          handleNumericRoomPatch('roomHeightMm', e.target.value, 1200, 4500)
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label" htmlFor="room-depth-input">
                      Głębokość sceny 3D
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        id="room-depth-input"
                        type="number"
                        min={800}
                        max={8000}
                        step={50}
                        className="input input-num"
                        value={project.roomDepthMm}
                        onChange={(e) =>
                          handleNumericRoomPatch('roomDepthMm', e.target.value, 800, 8000)
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label" htmlFor="countertop-th-input">
                      Grubość blatu kuchennego
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        id="countertop-th-input"
                        type="number"
                        min={12}
                        max={60}
                        step={1}
                        className="input input-num"
                        value={project.kitchenCountertopThicknessMm}
                        onChange={(e) =>
                          handleNumericRoomPatch(
                            'kitchenCountertopThicknessMm',
                            e.target.value,
                            12,
                            60
                          )
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    paddingTop: 'var(--space-2)',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>Szybki blat:</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[12, 18, 28, 38].map((th) => (
                      <button
                        key={th}
                        type="button"
                        className={`btn btn-sm ${
                          project.kitchenCountertopThicknessMm === th
                            ? 'btn-amber-outline'
                            : 'btn-ghost'
                        }`}
                        onClick={() =>
                          onUpdateProjectMeta({ kitchenCountertopThicknessMm: th })
                        }
                      >
                        <span className="tabular-nums">{th} mm</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Starter Presets Selector */}
          <div className="ws-popover-anchor">
            <button
              type="button"
              className={`btn btn-secondary ${openPopover === 'PRESETS' ? 'btn-amber-outline' : ''}`}
              style={{ padding: '0 8px' }}
              aria-expanded={openPopover === 'PRESETS'}
              aria-haspopup="menu"
              onClick={() => setOpenPopover((prev) => (prev === 'PRESETS' ? null : 'PRESETS'))}
              title="Wczytaj gotowy projekt startowy (kuchnia L, poddasze ze skosem, szafa przesuwna)"
            >
              <PresetLayersIcon size={14} />
              <span>Projekty startowe</span>
              <ChevronDownIcon size={12} />
            </button>

            {openPopover === 'PRESETS' && (
              <div
                className="ws-popover"
                role="menu"
                aria-label="Gotowe projekty startowe"
                style={{ width: 340 }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 'var(--space-2)',
                  }}
                >
                  <span className="section-title">Szablony zabudów stolarskich</span>
                  <kbd>Esc</kbd>
                </div>

                {presets.length === 0 ? (
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                    Brak zdefiniowanych projektów startowych.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        role="menuitem"
                        className="ws-preset-item"
                        onClick={() => {
                          onLoadPreset(preset.id);
                          setOpenPopover(null);
                        }}
                      >
                        <span className="ws-preset-title">{preset.name}</span>
                        <span className="ws-preset-desc">{preset.description}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center/Right: Undo/Redo + Dimension Display Mode + JSON + Excel CTA */}
        <div className="ws-toolbar-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!canUndo}
              onClick={onUndo}
              title="Cofnij ostatnią zmianę (Ctrl+Z)"
            >
              <UndoIcon size={14} />
              <span>Cofnij</span>
              <kbd>Ctrl+Z</kbd>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label="Ponów zmianę (Ctrl+Y)"
              title="Ponów cofniętą zmianę (Ctrl+Y)"
            >
              <RedoIcon size={14} />
            </button>
          </div>

          <div className="ws-divider-v" />

          {/* DimensionDisplayMode Segmented Switch */}
          <div className="tabs" role="tablist" aria-label="Tryb wyświetlania wymiarów formatek">
            {DIMENSION_MODES.map((item) => {
              const isActive = project.dimensionDisplayMode === item.mode;
              return (
                <button
                  key={item.mode}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`tab ${isActive ? 'tab-active' : ''}`}
                  title={item.title}
                  onClick={() => onUpdateProjectMeta({ dimensionDisplayMode: item.mode })}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="ws-divider-v" />

          {/* JSON Save / Open */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0 8px' }}
              onClick={onLoadProjectJson}
              title="Wczytaj plik projektu StolarzCAD (.json)"
            >
              <FolderOpenIcon size={14} />
              <span>Wczytaj</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0 8px' }}
              onClick={onSaveProjectJson}
              title="Zapisz pełny projekt do pliku lokalnego (.json)"
            >
              <SaveDiskIcon size={14} />
              <span>Zapisz</span>
            </button>
          </div>

          {/* Primary Amber CTA: Excel Import / Export */}
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0 10px' }}
            onClick={onOpenExcelModal}
            title="Otwórz dwukierunkowy moduł importu i eksportu arkuszy Excel (.xlsx / .csv)"
          >
            <SpreadsheetIcon size={15} />
            <span>Import / Eksport Excel</span>
            <kbd
              style={{
                backgroundColor: 'rgba(9, 10, 13, 0.24)',
                borderColor: 'rgba(9, 10, 13, 0.42)',
                color: 'var(--accent-ink)',
              }}
            >
              Ctrl+E
            </kbd>
          </button>
        </div>
      </div>

      {/* Calibrated Millimeter Ruler Strip */}
      <div className="ws-ruler-strip" aria-hidden="true">
        <div className="ws-ruler-ticks-labels">
          {RULER_STOPS_MM.map((mm) => (
            <span key={mm} className="ws-ruler-tick-num">
              {mm}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
};
