import React, { useEffect, useMemo, useState } from 'react';
import type {
  ModuleKind,
  RoomFixtureKind,
  StolarzProject,
  ZoneType,
} from '../../types/domain';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyIcon,
  FixtureSchematicThumb,
  ModuleSchematicThumb,
  PlusIcon,
  TrashIcon,
} from './Icons';
import {
  formatMm,
  getWorkspaceDecors,
  MODULE_CATALOG_ENTRIES,
  MODULE_KIND_MAP,
  resolveDecorUi,
  ROOM_FIXTURE_ENTRIES,
  ROOM_FIXTURE_MAP,
  type ModuleCatalogEntry,
  type RoomFixtureCatalogEntry,
} from './workspaceConstants';

export interface ModuleCatalogSidebarProps {
  project: StolarzProject;
  selectedModuleId: string | null;
  onSelectModule: (id: string | null) => void;
  onAddModule: (kind: ModuleKind) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onMoveModuleOrder: (id: string, direction: 'UP' | 'DOWN') => void;
  selectedFixtureId?: string | null;
  onSelectFixture?: (id: string | null) => void;
  onAddFixture?: (kind: RoomFixtureKind) => void;
  onDeleteFixture?: (id: string) => void;
}

type CatalogZoneTab = 'ALL' | ZoneType | 'FIXTURES';

export const ModuleCatalogSidebar: React.FC<ModuleCatalogSidebarProps> = ({
  project,
  selectedModuleId,
  onSelectModule,
  onAddModule,
  onDuplicateModule,
  onDeleteModule,
  onMoveModuleOrder,
  selectedFixtureId = null,
  onSelectFixture,
  onAddFixture,
  onDeleteFixture,
}) => {
  const [zoneTab, setZoneTab] = useState<CatalogZoneTab>(project.activeZoneFilter ?? 'ALL');
  const [catalogExpanded, setCatalogExpanded] = useState<boolean>(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [deletedItemLabel, setDeletedItemLabel] = useState<string | null>(null);

  const toggleGroupCollapsed = (groupName: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  useEffect(() => {
    if (project.activeZoneFilter) {
      setZoneTab(project.activeZoneFilter);
    }
  }, [project.activeZoneFilter]);

  useEffect(() => {
    if (!deletedItemLabel) return;
    const timer = window.setTimeout(() => setDeletedItemLabel(null), 5500);
    return () => window.clearTimeout(timer);
  }, [deletedItemLabel]);

  const allDecors = useMemo(
    () => getWorkspaceDecors(project.customDecors),
    [project.customDecors]
  );

  const groupedModules = useMemo(() => {
    if (zoneTab === 'FIXTURES') return [];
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

  const groupedFixtures = useMemo(() => {
    if (zoneTab !== 'FIXTURES' && zoneTab !== 'ALL') return [];
    const map = new Map<string, RoomFixtureCatalogEntry[]>();
    for (const item of ROOM_FIXTURE_ENTRIES) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [zoneTab]);

  const visibleProjectModules = useMemo(() => {
    if (zoneTab === 'FIXTURES') return [];
    if (zoneTab === 'ALL') return project.modules;
    return project.modules.filter((m) => m.zone === zoneTab);
  }, [project.modules, zoneTab]);

  const visibleProjectFixtures = useMemo(() => {
    const list = project.fixtures ?? [];
    if (zoneTab === 'ALL' || zoneTab === 'FIXTURES') return list;
    return [];
  }, [project.fixtures, zoneTab]);

  const catalogCount =
    groupedModules.reduce((acc, [, arr]) => acc + arr.length, 0) +
    groupedFixtures.reduce((acc, [, arr]) => acc + arr.length, 0);

  return (
    <aside className="ws-sidebar" aria-label="Katalog modułów, sprzętów AGD i lista elementów projektu">
      {/* Zone Filter Header */}
      <div
        className="cad-pane-header"
        style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="section-title">Biblioteka i zabudowa</span>
          <span className="badge tabular-nums">
            {project.modules.length} szaf. · {(project.fixtures ?? []).length} AGD
          </span>
        </div>

        <div className="tabs" role="tablist" aria-label="Filtr strefy meblowej i AGD" style={{ width: '100%' }}>
          {(
            [
              { id: 'ALL', label: 'Wszyst.' },
              { id: 'KITCHEN', label: 'Kuchnia' },
              { id: 'WARDROBE', label: 'Szafy' },
              { id: 'FIXTURES', label: 'AGD/Okna' },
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
                style={{ flex: 1, padding: '0 4px', fontSize: '11px' }}
                onClick={() => setZoneTab(t.id)}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Quick-Add Catalog (16 Furniture Modules + 10 Room Fixtures) */}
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
            {zoneTab === 'FIXTURES' ? 'Dodaj AGD / RTV / okno' : 'Dodaj moduł lub AGD'}
          </span>
          <span className="badge badge-amber tabular-nums">{catalogCount}</span>
        </button>

        <div className={catalogExpanded ? 'ws-catalog-scroll' : 'ws-catalog-scroll-collapsed'}>
          {groupedModules.map(([groupName, items]) => {
            const isGroupCollapsed = Boolean(collapsedGroups[groupName]);
            return (
              <div key={groupName} className="ws-catalog-group">
                <button
                  type="button"
                  className="ws-catalog-group-header"
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  aria-expanded={!isGroupCollapsed}
                  onClick={() => toggleGroupCollapsed(groupName)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    {isGroupCollapsed ? (
                      <ChevronRightIcon size={11} />
                    ) : (
                      <ChevronDownIcon size={11} />
                    )}
                    <span>{groupName}</span>
                  </span>
                  <span className="tabular-nums">{items.length}</span>
                </button>
                {!isGroupCollapsed && (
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
                          <ModuleSchematicThumb kind={entry.kind} size={21} />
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
                )}
              </div>
            );
          })}

          {onAddFixture &&
            groupedFixtures.map(([groupName, items]) => (
              <div key={groupName} className="ws-catalog-group">
                <div className="ws-catalog-group-header" style={{ color: '#38BDF8' }}>
                  <span>{groupName}</span>
                  <span className="tabular-nums">{items.length}</span>
                </div>
                <div className="ws-catalog-grid">
                  {items.map((entry) => (
                    <button
                      key={entry.kind}
                      type="button"
                      className="ws-catalog-card"
                      onClick={() => onAddFixture(entry.kind)}
                      title={`${entry.shortLabel}: ${entry.description} (domyślnie ${entry.dimsHint} mm)`}
                    >
                      <span className="ws-catalog-thumb ws-fixture-thumb">
                        <FixtureSchematicThumb kind={entry.kind} size={20} />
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

      {/* Ordered Project Modules & Room Fixtures List */}
      <div
        className="cad-pane-header"
        style={{ minHeight: 30, backgroundColor: 'var(--bg-canvas)' }}
      >
        <span className="section-title">
          {zoneTab === 'FIXTURES' ? 'AGD i przeszkody w pokoju' : 'Elementy w projekcie'}
        </span>
        <span style={{ fontSize: '10.5px', color: 'var(--ink-muted)' }}>
          Obrót <kbd>R</kbd> · <kbd>Del</kbd>
        </span>
      </div>

      <div className="ws-module-list-scroll" role="listbox" aria-label="Lista elementów projektu">
        {visibleProjectModules.length === 0 && visibleProjectFixtures.length === 0 ? (
          <div className="ws-empty-state" style={{ padding: 'var(--space-4) var(--space-2)' }}>
            <div
              style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)', fontWeight: 500 }}
            >
              Brak elementów w tym widoku
            </div>
            <div style={{ fontSize: 'var(--text-xs)' }}>
              Kliknij szafkę, sprzęt AGD, okno lub pion powyżej, aby wstawić go do pomieszczenia.
            </div>
          </div>
        ) : (
          <>
            {visibleProjectModules.map((mod) => {
              const fullIndex = project.modules.findIndex((m) => m.id === mod.id);
              const isSelected = mod.id === selectedModuleId;
              const frontDecor = resolveDecorUi(mod.frontDecorId, allDecors, project.customDecors);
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
                      setDeletedItemLabel(`${mod.code} (${mod.name})`);
                      onDeleteModule(mod.id);
                    }
                  }}
                >
                  <span className="ws-catalog-thumb" style={{ width: 25, height: 25 }}>
                    <ModuleSchematicThumb kind={mod.kind} size={18} />
                  </span>

                  <div className="ws-module-row-main">
                    <div className="ws-module-row-top">
                      <span className="ws-module-code">{mod.code}</span>
                      <span
                        className="ws-module-name"
                        title={`${mod.name} (${kindMeta?.shortLabel ?? mod.kind})`}
                      >
                        {mod.name}
                      </span>
                    </div>

                    <div className="ws-module-row-meta">
                      <span
                        className="ws-swatch-dot"
                        style={{ backgroundColor: frontDecor.hexColor }}
                        title={`Front: ${frontDecor.name}`}
                      />
                      <span className="tabular-nums">
                        {formatMm(mod.widthMm)}×{formatMm(mod.heightMm)}×{formatMm(mod.depthMm)}
                      </span>
                      {mod.rotationDeg !== 0 && (
                        <span
                          className="badge"
                          style={{ height: 15, padding: '0 4px', fontSize: 9.5 }}
                        >
                          {mod.rotationDeg}°
                        </span>
                      )}
                      {hasSlope && (
                        <span
                          className="badge badge-amber"
                          style={{ height: 15, padding: '0 4px', fontSize: 9.5 }}
                        >
                          Skos
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="ws-module-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="ws-icon-action"
                      disabled={fullIndex <= 0}
                      onClick={() => onMoveModuleOrder(mod.id, 'UP')}
                      title="Przesuń moduł wyżej na liście"
                      aria-label={`Przesuń ${mod.code} w górę`}
                    >
                      <ChevronUpIcon size={12} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-action"
                      disabled={fullIndex < 0 || fullIndex >= project.modules.length - 1}
                      onClick={() => onMoveModuleOrder(mod.id, 'DOWN')}
                      title="Przesuń moduł niżej na liście"
                      aria-label={`Przesuń ${mod.code} w dół`}
                    >
                      <ChevronDownIcon size={12} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-action"
                      onClick={() => onDuplicateModule(mod.id)}
                      title="Duplikuj szafkę obok"
                      aria-label={`Duplikuj ${mod.code}`}
                    >
                      <CopyIcon size={12} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-action ws-icon-action-danger"
                      onClick={() => {
                        setDeletedItemLabel(`${mod.code} (${mod.name})`);
                        onDeleteModule(mod.id);
                      }}
                      title="Usuń moduł (możesz cofnąć przez Ctrl+Z)"
                      aria-label={`Usuń ${mod.code}`}
                    >
                      <TrashIcon size={12} />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Room Fixtures (AGD / RTV / Windows / Doors / Obstacles) */}
            {visibleProjectFixtures.map((fix) => {
              const isSelected = fix.id === selectedFixtureId;
              const fixMeta = ROOM_FIXTURE_MAP[fix.kind];

              return (
                <div
                  key={fix.id}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  className={`ws-module-row ${isSelected ? 'ws-module-row-selected' : ''}`}
                  onClick={() => {
                    if (onSelectFixture) {
                      onSelectFixture(fix.id);
                    } else {
                      onSelectModule(null);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectFixture?.(fix.id);
                    } else if (e.key === 'Delete' && onDeleteFixture) {
                      e.preventDefault();
                      setDeletedItemLabel(`${fix.code} (${fix.name})`);
                      onDeleteFixture(fix.id);
                    }
                  }}
                >
                  <span
                    className="ws-catalog-thumb ws-fixture-thumb"
                    style={{ width: 25, height: 25 }}
                  >
                    <FixtureSchematicThumb kind={fix.kind} size={18} />
                  </span>

                  <div className="ws-module-row-main">
                    <div className="ws-module-row-top">
                      <span className="ws-fixture-code">{fix.code}</span>
                      <span
                        className="ws-module-name"
                        title={`${fix.name} (${fixMeta?.shortLabel ?? fix.kind})`}
                      >
                        {fix.name}
                      </span>
                    </div>

                    <div className="ws-module-row-meta">
                      <span className="tabular-nums">
                        {formatMm(fix.widthMm)}×{formatMm(fix.heightMm)}×{formatMm(fix.depthMm)}
                      </span>
                      {fix.clearanceMm > 0 && (
                        <span
                          className="badge"
                          style={{ height: 15, padding: '0 4px', fontSize: 9.5 }}
                          title="Wymagany luz montażowy / wibracyjny"
                        >
                          luz {fix.clearanceMm}
                        </span>
                      )}
                      {fix.rotationDeg !== 0 && (
                        <span
                          className="badge"
                          style={{ height: 15, padding: '0 4px', fontSize: 9.5 }}
                        >
                          {fix.rotationDeg}°
                        </span>
                      )}
                    </div>
                  </div>

                  {onDeleteFixture && (
                    <div className="ws-module-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="ws-icon-action ws-icon-action-danger"
                        onClick={() => {
                          setDeletedItemLabel(`${fix.code} (${fix.name})`);
                          onDeleteFixture(fix.id);
                        }}
                        title="Usuń element wyposażenia (Ctrl+Z cofa)"
                        aria-label={`Usuń ${fix.code}`}
                      >
                        <TrashIcon size={12} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Non-blocking Undo Receipt Banner on Delete */}
      {deletedItemLabel && (
        <div className="ws-undo-banner" role="status" aria-live="polite">
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Usunięto <strong>{deletedItemLabel}</strong>
          </span>
          <span style={{ flexShrink: 0 }}>
            Cofnij <kbd>Ctrl+Z</kbd>
          </span>
        </div>
      )}
    </aside>
  );
};
