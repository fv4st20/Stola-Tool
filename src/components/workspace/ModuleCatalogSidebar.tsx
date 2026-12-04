import React, { useEffect, useMemo, useState } from 'react';
import type { ModuleKind, StolarzProject, ZoneType } from '../../types/domain';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyIcon,
  ModuleSchematicThumb,
  PlusIcon,
  TrashIcon,
} from './Icons';
import {
  DECOR_UI_MAP,
  formatMm,
  MODULE_CATALOG_ENTRIES,
  MODULE_KIND_MAP,
  type ModuleCatalogEntry,
} from './workspaceConstants';

export interface ModuleCatalogSidebarProps {
  project: StolarzProject;
  selectedModuleId: string | null;
  onSelectModule: (id: string | null) => void;
  onAddModule: (kind: ModuleKind) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onMoveModuleOrder: (id: string, direction: 'UP' | 'DOWN') => void;
}

type CatalogZoneTab = 'ALL' | ZoneType;

export const ModuleCatalogSidebar: React.FC<ModuleCatalogSidebarProps> = ({
  project,
  selectedModuleId,
  onSelectModule,
  onAddModule,
  onDuplicateModule,
  onDeleteModule,
  onMoveModuleOrder,
}) => {
  const [zoneTab, setZoneTab] = useState<CatalogZoneTab>(project.activeZoneFilter ?? 'ALL');
  const [catalogExpanded, setCatalogExpanded] = useState<boolean>(true);
  const [deletedModuleLabel, setDeletedModuleLabel] = useState<string | null>(null);

  useEffect(() => {
    if (project.activeZoneFilter) {
      setZoneTab(project.activeZoneFilter);
    }
  }, [project.activeZoneFilter]);

  useEffect(() => {
    if (!deletedModuleLabel) return;
    const timer = window.setTimeout(() => setDeletedModuleLabel(null), 5500);
    return () => window.clearTimeout(timer);
  }, [deletedModuleLabel]);

  const groupedCatalog = useMemo(() => {
    const filtered =
      zoneTab === 'ALL'
        ? MODULE_CATALOG_ENTRIES
        : MODULE_CATALOG_ENTRIES.filter((entry) => entry.zone === zoneTab);

    const map = new Map<string, ModuleCatalogEntry[]>();
    for (const item of filtered) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [zoneTab]);

  const visibleProjectModules = useMemo(() => {
    if (zoneTab === 'ALL') return project.modules;
    return project.modules.filter((m) => m.zone === zoneTab);
  }, [project.modules, zoneTab]);

  return (
    <aside className="ws-sidebar" aria-label="Katalog modułów i lista szafek projektu">
      {/* Zone Filter Header */}
      <div className="cad-pane-header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="section-title">Biblioteka i zabudowa</span>
          <span className="badge tabular-nums">{project.modules.length} mod.</span>
        </div>

        <div className="tabs" role="tablist" aria-label="Filtr strefy meblowej" style={{ width: '100%' }}>
          {(
            [
              { id: 'ALL', label: 'Wszystkie' },
              { id: 'KITCHEN', label: 'Kuchnia' },
              { id: 'WARDROBE', label: 'Szafy i poddasze' },
            ] as Array<{ id: CatalogZoneTab; label: string }>
          ).map((t) => {
            const active = zoneTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`tab ${active ? 'tab-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setZoneTab(t.id)}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible 16-Kind Quick-Add Catalog */}
      <div className="ws-sidebar-section">
        <button
          type="button"
          className="cad-pane-header"
          style={{
            width: '100%',
            border: 'none',
            borderBottom: '1px solid var(--border-subtle)',
            cursor: 'pointer',
            minHeight: 30,
          }}
          aria-expanded={catalogExpanded}
          onClick={() => setCatalogExpanded((v) => !v)}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
            }}
          >
            {catalogExpanded ? <ChevronDownIcon size={13} /> : <ChevronRightIcon size={13} />}
            Dodaj moduł z katalogu (16 typów)
          </span>
          <span className="badge badge-amber tabular-nums">
            {groupedCatalog.reduce((acc, [, arr]) => acc + arr.length, 0)}
          </span>
        </button>

        <div className={catalogExpanded ? 'ws-catalog-scroll' : 'ws-catalog-scroll-collapsed'}>
          {groupedCatalog.map(([groupName, items]) => (
            <div key={groupName} className="ws-catalog-group">
              <div className="ws-catalog-group-header">
                <span>{groupName}</span>
                <span className="tabular-nums">{items.length}</span>
              </div>
              <div className="ws-catalog-grid">
                {items.map((entry) => (
                  <button
                    key={entry.kind}
                    type="button"
                    className="ws-catalog-card"
                    onClick={() => onAddModule(entry.kind)}
                    title={`${entry.shortLabel}: ${entry.description} (domyślnie ${entry.dimsHint} mm)`}
                  >
                    <span className="ws-catalog-thumb">
                      <ModuleSchematicThumb kind={entry.kind} size={22} />
                    </span>
                    <span className="ws-catalog-info">
                      <span className="ws-catalog-name">
                        <span>{entry.shortLabel}</span>
                      </span>
                      <span className="ws-catalog-dims">{entry.dimsHint} mm</span>
                    </span>
                    <span className="ws-catalog-add-pill" aria-hidden="true">
                      <PlusIcon size={12} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ordered Project Modules List */}
      <div
        className="cad-pane-header"
        style={{ minHeight: 30, backgroundColor: 'var(--bg-canvas)' }}
      >
        <span className="section-title">Moduły w projekcie</span>
        <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
          Usuń <kbd>Del</kbd>
        </span>
      </div>

      <div className="ws-module-list-scroll" role="listbox" aria-label="Lista modułów projektu">
        {visibleProjectModules.length === 0 ? (
          <div className="ws-empty-state" style={{ padding: 'var(--space-4) var(--space-2)' }}>
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)', fontWeight: 500 }}>
              Brak modułów w tym widoku
            </div>
            <div style={{ fontSize: 'var(--text-xs)' }}>
              Kliknij wybrany typ szafki lub szafy powyżej, aby wstawić moduł do ciągu zabudowy.
            </div>
          </div>
        ) : (
          visibleProjectModules.map((mod) => {
            const fullIndex = project.modules.findIndex((m) => m.id === mod.id);
            const isSelected = mod.id === selectedModuleId;
            const frontDecor = DECOR_UI_MAP[mod.frontDecorId];
            const kindMeta = MODULE_KIND_MAP[mod.kind];
            const hasSlope =
              mod.kind === 'WARDROBE_ATTIC_SLOPED' ||
              (mod.atticSlope &&
                (mod.atticSlope.sideSlopeMode !== 'NONE' || mod.atticSlope.hasBackSlope));

            return (
              <div
                key={mod.id}
                role="option"
                aria-selected={isSelected}
                tabIndex={0}
                className={`ws-module-row ${isSelected ? 'ws-module-row-selected' : ''}`}
                onClick={() => onSelectModule(mod.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectModule(mod.id);
                  } else if (e.key === 'Delete') {
                    e.preventDefault();
                    setDeletedModuleLabel(`${mod.code} (${mod.name})`);
                    onDeleteModule(mod.id);
                  }
                }}
              >
                <span className="ws-catalog-thumb" style={{ width: 26, height: 26 }}>
                  <ModuleSchematicThumb kind={mod.kind} size={19} />
                </span>

                <div className="ws-module-row-main">
                  <div className="ws-module-row-top">
                    <span className="ws-module-code">{mod.code}</span>
                    <span className="ws-module-name" title={`${mod.name} (${kindMeta?.shortLabel ?? mod.kind})`}>
                      {mod.name}
                    </span>
                  </div>

                  <div className="ws-module-row-meta">
                    <span
                      className="ws-swatch-dot"
                      style={{ backgroundColor: frontDecor?.hexColor ?? '#cccccc' }}
                      title={`Front: ${frontDecor?.name ?? mod.frontDecorId}`}
                    />
                    <span className="tabular-nums">
                      {formatMm(mod.widthMm)}×{formatMm(mod.heightMm)}×{formatMm(mod.depthMm)}
                    </span>
                    {mod.rotationDeg !== 0 && (
                      <span className="badge" style={{ height: 16, padding: '0 4px', fontSize: 10 }}>
                        {mod.rotationDeg}°
                      </span>
                    )}
                    {hasSlope && (
                      <span
                        className="badge badge-amber"
                        style={{ height: 16, padding: '0 4px', fontSize: 10 }}
                      >
                        Skos
                      </span>
                    )}
                    {mod.kind === 'BASE_DISHWASHER' && (
                      <span className="badge" style={{ height: 16, padding: '0 4px', fontSize: 10 }}>
                        Bez korp.
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="ws-module-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="ws-icon-action"
                    disabled={fullIndex <= 0}
                    onClick={() => onMoveModuleOrder(mod.id, 'UP')}
                    title="Przesuń moduł wyżej na liście"
                    aria-label={`Przesuń ${mod.code} w górę`}
                  >
                    <ChevronUpIcon size={13} />
                  </button>
                  <button
                    type="button"
                    className="ws-icon-action"
                    disabled={fullIndex < 0 || fullIndex >= project.modules.length - 1}
                    onClick={() => onMoveModuleOrder(mod.id, 'DOWN')}
                    title="Przesuń moduł niżej na liście"
                    aria-label={`Przesuń ${mod.code} w dół`}
                  >
                    <ChevronDownIcon size={13} />
                  </button>
                  <button
                    type="button"
                    className="ws-icon-action"
                    onClick={() => onDuplicateModule(mod.id)}
                    title="Duplikuj szafkę obok"
                    aria-label={`Duplikuj ${mod.code}`}
                  >
                    <CopyIcon size={13} />
                  </button>
                  <button
                    type="button"
                    className="ws-icon-action ws-icon-action-danger"
                    onClick={() => {
                      setDeletedModuleLabel(`${mod.code} (${mod.name})`);
                      onDeleteModule(mod.id);
                    }}
                    title="Usuń moduł (możesz cofnąć przez Ctrl+Z)"
                    aria-label={`Usuń ${mod.code}`}
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Non-blocking Undo Receipt Banner on Delete (Shneiderman Rule #6) */}
      {deletedModuleLabel && (
        <div className="ws-undo-banner" role="status" aria-live="polite">
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Usunięto <strong>{deletedModuleLabel}</strong>
          </span>
          <span style={{ flexShrink: 0 }}>
            Cofnij <kbd>Ctrl+Z</kbd>
          </span>
        </div>
      )}
    </aside>
  );
};
