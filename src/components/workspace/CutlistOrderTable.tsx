import React, { useMemo, useRef, useState } from 'react';
import type {
  CutlistPart,
  EdgeThicknessMm,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  AngleBevelIcon,
  CloseIcon,
  CrossSectionIcon,
  GrainDirectionIcon,
  HingeCupIcon,
  SearchIcon,
} from './Icons';
import { TechnicalCrossSectionPanel } from './TechnicalCrossSectionPanel';
import {
  formatDeg,
  formatM2,
  formatMm,
  getWorkspaceDecors,
  GRAIN_MODE_LABELS,
  resolveDecorUi,
} from './workspaceConstants';

export interface CutlistOrderTableProps {
  project: StolarzProject;
  calculation: ProjectCalculationResult;
  selectedModuleId: string | null;
  onSelectModule: (id: string | null) => void;
}

type BottomDockMode = 'TABLE' | 'CROSS_SECTIONS';
type CutlistCategoryTab = 'ALL' | 'FRONT' | 'CORPUS' | 'HDF' | 'SLOPED_SLIDING' | 'COUNTERTOP';

function matchesCategoryTab(part: CutlistPart, tab: CutlistCategoryTab): boolean {
  switch (tab) {
    case 'ALL':
      return true;
    case 'FRONT':
      return part.category === 'FRONT';
    case 'CORPUS':
      return part.category === 'CORPUS';
    case 'HDF':
      return part.category === 'HDF';
    case 'SLOPED_SLIDING':
      return (
        Boolean(part.bevel) ||
        part.category === 'SLIDING_FILL' ||
        part.category === 'GLASS_MIRROR'
      );
    case 'COUNTERTOP':
      return part.category === 'COUNTERTOP';
  }
}

const EdgePill: React.FC<{ label: string; thickness: EdgeThicknessMm }> = ({
  label,
  thickness,
}) => {
  const isTwoMm = thickness >= 2;
  const isActive = thickness > 0 && thickness < 2;

  return (
    <span
      className={`edge-badge ${
        isTwoMm ? 'ws-edge-pill-2mm' : isActive ? 'edge-badge-active' : ''
      }`}
      title={`Krawędź ${label}: ${
        thickness > 0 ? `okleina ${thickness} mm` : 'brak okleiny (0 mm)'
      }`}
    >
      {label}:{thickness > 0 ? thickness : '0'}
    </span>
  );
};

export const CutlistOrderTable: React.FC<CutlistOrderTableProps> = ({
  project,
  calculation,
  selectedModuleId,
  onSelectModule,
}) => {
  const [dockMode, setDockMode] = useState<BottomDockMode>('TABLE');
  const [focusedPartId, setFocusedPartId] = useState<string | null>(null);
  const [categoryTab, setCategoryTab] = useState<CutlistCategoryTab>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [materialFilter, setMaterialFilter] = useState<string>('ALL');
  const [onlySelectedCabinet, setOnlySelectedCabinet] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const allDecors = useMemo(
    () => getWorkspaceDecors(project.customDecors),
    [project.customDecors]
  );

  const tabCounts = useMemo(() => {
    const parts = calculation.parts;
    return {
      ALL: parts.reduce((acc, p) => acc + p.quantity, 0),
      FRONT: parts
        .filter((p) => matchesCategoryTab(p, 'FRONT'))
        .reduce((a, p) => a + p.quantity, 0),
      CORPUS: parts
        .filter((p) => matchesCategoryTab(p, 'CORPUS'))
        .reduce((a, p) => a + p.quantity, 0),
      HDF: parts.filter((p) => matchesCategoryTab(p, 'HDF')).reduce((a, p) => a + p.quantity, 0),
      SLOPED_SLIDING: parts
        .filter((p) => matchesCategoryTab(p, 'SLOPED_SLIDING'))
        .reduce((a, p) => a + p.quantity, 0),
      COUNTERTOP: parts
        .filter((p) => matchesCategoryTab(p, 'COUNTERTOP'))
        .reduce((a, p) => a + p.quantity, 0),
    };
  }, [calculation.parts]);

  const materialOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of calculation.parts) {
      const key = `${p.decorId}__${p.thicknessMm}`;
      if (!map.has(key)) {
        map.set(key, `${p.materialName} (${p.thicknessMm} mm)`);
      }
    }
    return Array.from(map.entries());
  }, [calculation.parts]);

  const filteredParts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return calculation.parts.filter((part) => {
      if (!matchesCategoryTab(part, categoryTab)) return false;
      if (onlySelectedCabinet && selectedModuleId && part.moduleId !== selectedModuleId) {
        return false;
      }
      if (materialFilter !== 'ALL') {
        const key = `${part.decorId}__${part.thicknessMm}`;
        if (key !== materialFilter) return false;
      }
      if (q) {
        const hay =
          `${part.symbol} ${part.moduleCode} ${part.moduleName} ${part.partName} ${part.materialName} ${
            part.viyarArticleCode ?? ''
          } ${part.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    calculation.parts,
    categoryTab,
    onlySelectedCabinet,
    selectedModuleId,
    materialFilter,
    searchQuery,
  ]);

  const filteredSummary = useMemo(() => {
    let qty = 0;
    let area = 0;
    for (const p of filteredParts) {
      qty += p.quantity;
      area += p.areaFinishedM2;
    }
    return { rows: filteredParts.length, qty, area };
  }, [filteredParts]);

  const dimMode = project.dimensionDisplayMode;
  const selectedMod = selectedModuleId
    ? project.modules.find((m) => m.id === selectedModuleId)
    : null;

  return (
    <section
      className="ws-cutlist-panel"
      aria-label="Tabela rozkroju formatek i przekroje 2D ViyarPro"
    >
      {/* Top Mode Switcher + Category Tabs / Filter Controls */}
      <div className="ws-cutlist-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Primary Bottom Dock Mode Switch */}
          <div className="tabs" role="tablist" aria-label="Widok dolnego panelu technicznego">
            <button
              type="button"
              role="tab"
              aria-selected={dockMode === 'TABLE'}
              className={`tab ${dockMode === 'TABLE' ? 'tab-active' : ''}`}
              onClick={() => setDockMode('TABLE')}
            >
              Tabela rozkroju formatek
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dockMode === 'CROSS_SECTIONS'}
              className={`tab ${dockMode === 'CROSS_SECTIONS' ? 'tab-active' : ''}`}
              onClick={() => setDockMode('CROSS_SECTIONS')}
            >
              <CrossSectionIcon size={12} />
              <span>Przekroje 2D i Detale CNC (ViyarPro)</span>
            </button>
          </div>

          {dockMode === 'TABLE' && (
            <div className="tabs" role="tablist" aria-label="Grupy formatek rozkroju">
              {(
                [
                  { id: 'ALL', label: 'Wszystkie' },
                  { id: 'FRONT', label: 'Fronty' },
                  { id: 'CORPUS', label: 'Korpusy' },
                  { id: 'HDF', label: 'HDF' },
                  { id: 'SLOPED_SLIDING', label: 'Skosy' },
                  { id: 'COUNTERTOP', label: 'Blaty HPL' },
                ] as Array<{ id: CutlistCategoryTab; label: string }>
              ).map((tab) => {
                const active = categoryTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`tab ${active ? 'tab-active' : ''}`}
                    style={{ padding: '0 6px' }}
                    onClick={() => setCategoryTab(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: '10px',
                        opacity: active ? 0.95 : 0.65,
                      }}
                    >
                      ({tabCounts[tab.id]})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {dockMode === 'TABLE' ? (
          <div className="ws-cutlist-filters">
            {selectedMod && (
              <button
                type="button"
                className={`btn btn-sm ${
                  onlySelectedCabinet ? 'btn-amber-outline' : 'btn-secondary'
                }`}
                onClick={() => setOnlySelectedCabinet((v) => !v)}
                title="Filtruj formatki wyłącznie dla zaznaczonej szafki"
              >
                <span>Tylko {selectedMod.code}</span>
              </button>
            )}

            <select
              className="select"
              style={{ width: 132, height: 24, fontSize: 'var(--text-xs)' }}
              aria-label="Filtr materiału i grubości"
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value)}
            >
              <option value="ALL">Materiały ({materialOptions.length})</option>
              {materialOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <div className="ws-search-box" style={{ width: 144 }}>
              <SearchIcon size={13} />
              <input
                ref={searchInputRef}
                type="text"
                className="input"
                placeholder="Szukaj..."
                aria-label="Szukaj formatki"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchQuery('');
                    searchInputRef.current?.blur();
                  }
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ws-icon-action"
                  style={{ position: 'absolute', right: 3, width: 20, height: 20 }}
                  aria-label="Wyczyść wyszukiwanie"
                  onClick={() => setSearchQuery('')}
                >
                  <CloseIcon size={11} />
                </button>
              )}
            </div>

            <span className="badge tabular-nums" title="Podsumowanie wyfiltrowanych pozycji">
              {filteredSummary.qty} szt. · {formatM2(filteredSummary.area)} m²
            </span>
          </div>
        ) : (
          <div className="ws-cutlist-filters">
            <span className="badge badge-amber tabular-nums">
              Rysunki w skali milimetrowej · CNC ViyarPro Ø35 / Nuty HDF / Skosy
            </span>
          </div>
        )}
      </div>

      {/* Mode B: 2D Technical Cross-Sections & ViyarPro CNC Part Drawing */}
      {dockMode === 'CROSS_SECTIONS' ? (
        <TechnicalCrossSectionPanel
          project={project}
          calculation={calculation}
          selectedModuleId={selectedModuleId}
          onSelectModule={onSelectModule}
          initialPartId={focusedPartId}
        />
      ) : (
        /* Mode A: High-Density CAD Data Table */
        <div className="table-wrap" style={{ flex: 1, minHeight: 0 }}>
          {filteredParts.length === 0 ? (
            <div className="ws-empty-state">
              <div
                style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--ink-primary)' }}
              >
                Brak formatek spełniających wybrane kryteria
              </div>
              <div style={{ fontSize: 'var(--text-xs)' }}>
                Zmień zakładkę kategorii, wyczyść filtr materiału lub dodaj szafki z lewego panelu.
              </div>
              {(searchQuery ||
                materialFilter !== 'ALL' ||
                onlySelectedCabinet ||
                categoryTab !== 'ALL') && (
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    setCategoryTab('ALL');
                    setSearchQuery('');
                    setMaterialFilter('ALL');
                    setOnlySelectedCabinet(false);
                  }}
                >
                  Pokaż wszystkie formatki
                </button>
              )}
            </div>
          ) : (
            <table className="cad-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Szafka</th>
                  <th>Element</th>
                  {(dimMode === 'BOTH' || dimMode === 'FINISHED') && (
                    <th
                      className="col-num"
                      title="Wymiar gotowy z okleiną (Długość × Szerokość mm)"
                    >
                      Wymiar gotowy (mm)
                    </th>
                  )}
                  {(dimMode === 'BOTH' || dimMode === 'CUT') && (
                    <th
                      className="col-num"
                      title="Wymiar cięcia na pile bez okleiny: (Dł. - S1 - S2) × (Szer. - D1 - D2)"
                    >
                      Wymiar cięcia (mm)
                    </th>
                  )}
                  <th className="col-num">Szt.</th>
                  <th title="Okleina na krawędziach: D1, D2 (wzdłuż długości) oraz S1, S2 (wzdłuż szerokości)">
                    Obrzeża D1·D2·S1·S2
                  </th>
                  <th>Materiał / Viyar</th>
                  <th>Wiercenia Ø35 / Skosy</th>
                </tr>
              </thead>
              <tbody>
                {filteredParts.map((part) => {
                  const isSelected = part.moduleId === selectedModuleId;
                  const decor = resolveDecorUi(part.decorId, allDecors, project.customDecors);
                  const hasEdgeDiff =
                    part.lengthCutMm !== part.lengthFinishedMm ||
                    part.widthCutMm !== part.widthFinishedMm;
                  const viyarCode = part.viyarArticleCode ?? decor.viyarArticleCode;

                  return (
                    <tr
                      key={part.id}
                      className={isSelected ? 'row-selected' : undefined}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setFocusedPartId(part.id);
                        onSelectModule(part.moduleId);
                      }}
                    >
                      <td>
                        <span className="ws-module-code">{part.symbol}</span>
                      </td>

                      <td title={`${part.moduleCode} · ${part.moduleName}`}>
                        <strong className="tabular-nums" style={{ fontSize: '11px' }}>
                          {part.moduleCode}
                        </strong>
                      </td>

                      <td title={part.partName}>
                        <div
                          style={{
                            maxWidth: 156,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            fontWeight: 500,
                          }}
                        >
                          {part.partName}
                        </div>
                      </td>

                      {(dimMode === 'BOTH' || dimMode === 'FINISHED') && (
                        <td className="col-num">
                          <span
                            className={
                              dimMode === 'FINISHED' ? 'ws-dim-primary' : 'ws-dim-secondary'
                            }
                          >
                            {formatMm(part.lengthFinishedMm)}×{formatMm(part.widthFinishedMm)}
                          </span>
                          {dimMode === 'FINISHED' && hasEdgeDiff && (
                            <span
                              style={{
                                marginLeft: 4,
                                fontSize: '10px',
                                color: 'var(--ink-muted)',
                              }}
                            >
                              ({formatMm(part.lengthCutMm)}×{formatMm(part.widthCutMm)})
                            </span>
                          )}
                        </td>
                      )}

                      {(dimMode === 'BOTH' || dimMode === 'CUT') && (
                        <td className="col-num">
                          <span
                            className={
                              hasEdgeDiff || dimMode === 'CUT'
                                ? 'ws-dim-cut-accent'
                                : 'ws-dim-primary'
                            }
                          >
                            {formatMm(part.lengthCutMm)}×{formatMm(part.widthCutMm)}
                          </span>
                          {dimMode === 'CUT' && hasEdgeDiff && (
                            <span
                              style={{
                                marginLeft: 4,
                                fontSize: '10px',
                                color: 'var(--ink-muted)',
                              }}
                            >
                              ({formatMm(part.lengthFinishedMm)}×{formatMm(part.widthFinishedMm)})
                            </span>
                          )}
                        </td>
                      )}

                      <td className="col-num" style={{ fontWeight: 600 }}>
                        {part.quantity}
                      </td>

                      <td>
                        <div className="ws-edge-pills-group">
                          <EdgePill label="D1" thickness={part.edgeD1Mm} />
                          <EdgePill label="D2" thickness={part.edgeD2Mm} />
                          <EdgePill label="S1" thickness={part.edgeS1Mm} />
                          <EdgePill label="S2" thickness={part.edgeS2Mm} />
                        </div>
                      </td>

                      <td
                        title={`${part.materialName} (${part.thicknessMm} mm)${
                          viyarCode ? ` · Viyar art. ${viyarCode}` : ''
                        } · ${GRAIN_MODE_LABELS[part.grainMode]?.label ?? ''}`}
                      >
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            maxWidth: 136,
                          }}
                        >
                          <span
                            className="ws-swatch-dot"
                            style={{ backgroundColor: decor.hexColor }}
                          />
                          <span
                            style={{
                              maxWidth: 86,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {part.materialName}
                          </span>
                          <span
                            className="tabular-nums"
                            style={{ fontSize: '10.5px', color: 'var(--ink-muted)' }}
                          >
                            {part.thicknessMm}
                          </span>
                          <GrainDirectionIcon mode={part.grainMode} size={11} />
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {part.bevel && (
                            <span
                              className="badge badge-amber tabular-nums"
                              style={{ padding: '0 4px', height: 18, fontSize: '10.5px' }}
                              title={`Cięcie pod skosem ${formatDeg(part.bevel.bevelAngleDeg)} · Wys. L=${formatMm(
                                part.bevel.heightLeftMm
                              )} / P=${formatMm(part.bevel.heightRightMm)} mm${
                                part.bevel.depthBottomMm !== undefined
                                  ? ` · Gł. dół=${formatMm(part.bevel.depthBottomMm)} / góra=${formatMm(
                                      part.bevel.depthTopMm ?? 0
                                    )} mm`
                                  : ''
                              } · Krawędź skośna=${formatMm(part.bevel.slopedEdgeLengthMm)} mm`}
                            >
                              <AngleBevelIcon size={10} />
                              <span>∠{formatDeg(part.bevel.bevelAngleDeg)}</span>
                            </span>
                          )}

                          {part.hingeDrilling && (
                            <span
                              className="badge badge-ok tabular-nums"
                              style={{ padding: '0 4px', height: 18, fontSize: '10.5px' }}
                              title={`Puszki zawiasów Ø35 mm: ${part.hingeDrilling.cupCount} szt. (strona ${
                                part.hingeDrilling.mountingSide
                              }, odsunięcie osi ${part.hingeDrilling.edgeOffsetMm} mm) · Rozstaw od dołu: ${part.hingeDrilling.cupOffsetsFromBottomMm
                                .map((o) => `${formatMm(o)} mm`)
                                .join(', ')}`}
                            >
                              <HingeCupIcon size={11} />
                              <span>Ø35×{part.hingeDrilling.cupCount}</span>
                            </span>
                          )}

                          {part.countertopCutouts &&
                            part.countertopCutouts.map((cut) => (
                              <span
                                key={cut.id}
                                className={`badge tabular-nums ${
                                  cut.kind === 'EUROJOINT' ? 'badge-amber' : ''
                                }`}
                                style={{
                                  padding: '0 4px',
                                  height: 18,
                                  fontSize: '10px',
                                  ...(cut.kind !== 'EUROJOINT'
                                    ? {
                                        color: '#FCA5A5',
                                        borderColor: 'rgba(239,68,68,0.4)',
                                        backgroundColor: 'rgba(239,68,68,0.12)',
                                      }
                                    : {}),
                                }}
                                title={`${cut.label} (${cut.moduleCode}) · środek X=${formatMm(
                                  cut.centerXMm
                                )} Z=${formatMm(cut.centerZMm)} mm · ${formatMm(
                                  cut.cutoutWidthMm
                                )}×${formatMm(cut.cutoutDepthMm)} mm${
                                  cut.connectorBoltDepthMm
                                    ? ` · śruby gł. ${cut.connectorBoltDepthMm} mm`
                                    : ''
                                }`}
                              >
                                {cut.kind === 'EUROJOINT'
                                  ? cut.jointRole === 'MITER_45_LEFT' ||
                                    cut.jointRole === 'MITER_45_RIGHT'
                                    ? 'Zacięcie 45°'
                                    : cut.jointRole === 'INLINE_SPLICE'
                                    ? 'Łączenie'
                                    : `Eurozłącze${
                                        cut.connectorBoltDepthMm === 8 ? ' K-TOP' : ' CNC'
                                      }`
                                  : `${cut.label.split(' ')[0]} ${formatMm(
                                      cut.cutoutWidthMm
                                    )}×${formatMm(cut.cutoutDepthMm)}`}
                              </span>
                            ))}

                          {part.groove && (
                            <span
                              className="badge tabular-nums"
                              style={{
                                padding: '0 4px',
                                height: 18,
                                fontSize: '10px',
                                color: '#38BDF8',
                                borderColor: 'rgba(56,189,248,0.35)',
                              }}
                              title={`Nut pod plecy HDF: odsunięcie ${part.groove.offsetFromEdgeMm} mm, szer. ${part.groove.widthMm}×gł.${part.groove.depthMm} mm`}
                            >
                              Nut
                            </span>
                          )}

                          {part.notes && (
                            <span
                              style={{
                                fontSize: '11px',
                                color: 'var(--ink-muted)',
                                maxWidth: 96,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={part.notes}
                            >
                              {part.notes}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
};
