import React, { useEffect, useMemo, useState } from 'react';
import type {
  AtticSlopeSpec,
  BoardThicknessMm,
  CabinetModule,
  CooktopKind,
  CooktopMountMode,
  CorpusJoineryRules,
  CountertopMaterialId,
  DecorId,
  DrawerConstructionKind,
  DrawerLayoutSpec,
  DrawerRunnerBrand,
  EdgeThicknessMm,
  FillerAndTrimSpec,
  GapRules,
  GrainMode,
  HandleSystem,
  KitchenCountertopConfig,
  ProjectCalculationResult,
  RoomFixture,
  SideSlopeMode,
  SlidingDoorFieldSpec,
  SlidingSystemSpec,
  SlidingTrackBrand,
  StolarzProject,
  WardrobeSectionSpec,
} from '../../types/domain';
import { AtticSlopeSchematicSvg } from './AtticSlopeSchematicSvg';
import {
  AlertTriangleIcon,
  AngleBevelIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FixtureSchematicThumb,
  PlusIcon,
  SlidersIcon,
  TrashIcon,
  ViyarSwatchIcon,
} from './Icons';
import {
  BOARD_THICKNESS_OPTIONS,
  clampNum,
  COOKTOP_KIND_META,
  DEFAULT_COUNTERTOP_UI_CONFIG,
  DRAWER_RUNNER_BRAND_META,
  EDGE_THICKNESS_OPTIONS,
  formatMm,
  getWorkspaceCountertops,
  getWorkspaceDecors,
  GRAIN_MODE_LABELS,
  HANDLE_SYSTEM_LABELS,
  MODULE_KIND_MAP,
  resolveDecorUi,
  ROOM_FIXTURE_MAP,
  RUNNER_LENGTH_OPTIONS,
  SLIDING_TRACK_BRAND_META,
} from './workspaceConstants';

export interface CabinetInspectorPanelProps {
  project: StolarzProject;
  selectedModule: CabinetModule | null;
  calculation: ProjectCalculationResult;
  onUpdateModule: (id: string, patch: Partial<CabinetModule>) => void;
  onUpdateGlobalGaps: (patch: Partial<GapRules>) => void;
  onUpdateGlobalJoinery: (patch: Partial<CorpusJoineryRules>) => void;
  onUpdateCountertopConfig?: (patch: Partial<KitchenCountertopConfig>) => void;
  selectedFixture?: RoomFixture | null;
  onUpdateFixture?: (id: string, patch: Partial<RoomFixture>) => void;
  onOpenViyarCatalogModal?: () => void;
}

type InspectorTab = 'MODULE' | 'GLOBAL';

function createDefaultSlope(mod: CabinetModule): AtticSlopeSpec {
  const safeKnee = Math.min(1000, Math.max(200, mod.heightMm - 200));
  return {
    sideSlopeMode: 'LEFT',
    leftKneeHeightMm: safeKnee,
    leftSlopeRunMm: Math.min(1600, Math.round(mod.widthMm * 0.5)),
    rightKneeHeightMm: safeKnee,
    rightSlopeRunMm: Math.min(1200, Math.round(mod.widthMm * 0.35)),
    corpusUnderSlopeMode: 'SLOPED_TOP',
    kneeZoneLowDrawersCount: 0,
    kneeZoneHeightMm: 880,
    hasBackSlope: false,
    backKneeHeightMm: safeKnee,
    topDepthMm: Math.max(220, Math.round(mod.depthMm * 0.45)),
  };
}

function createDefaultSliding(mod: CabinetModule): SlidingSystemSpec {
  return {
    doorCount: mod.widthMm >= 2200 ? 3 : 2,
    handleOverlapWidthMm: 28,
    trackHeightDeductionMm: 40,
    stileWidthDeductionMm: 36,
    muntinGapMm: 8,
    systemBrand: 'STARKE_SLIM',
    trackZoneDepthMm: 95,
    softCloseDampers: true,
    fields: [
      { id: 'fld-1', heightRatio: 0.25, materialType: 'BOARD_18', decorId: mod.frontDecorId },
      { id: 'fld-2', heightRatio: 0.5, materialType: 'MIRROR_4', decorId: 'MIRROR_SILVER' },
      { id: 'fld-3', heightRatio: 0.25, materialType: 'BOARD_18', decorId: mod.frontDecorId },
    ],
  };
}

function createDefaultDrawers(mod: CabinetModule): DrawerLayoutSpec {
  const defaultRunner = mod.depthMm >= 550 ? 500 : mod.depthMm >= 480 ? 450 : 400;
  return {
    count: mod.kind === 'BASE_OVEN' ? 1 : 3,
    construction: 'SYSTEM_16MM',
    nominalRunnerLengthMm: defaultRunner,
    systemBottomDeductionMm: 75,
    systemBackDeductionMm: 87,
    continuousGrain: true,
    runnerBrand: 'BLUM_MERIVOBOX',
    autoFitRunnerLength: true,
  };
}

function createDefaultWardrobeSections(): WardrobeSectionSpec[] {
  return [
    {
      id: 'sec-1',
      shelfCount: 4,
      hasHangingRod: false,
      internalDrawersCount: 3,
      hingeSpacerWidthMm: 30,
    },
    {
      id: 'sec-2',
      shelfCount: 1,
      hasHangingRod: true,
      internalDrawersCount: 0,
      hingeSpacerWidthMm: 30,
    },
  ];
}

const CollapsibleSection: React.FC<{
  title: string;
  badge?: React.ReactNode;
  accent?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, badge, accent = false, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`ws-section ${accent ? 'ws-section-accent' : ''}`}>
      <button
        type="button"
        className={`ws-section-header ${open ? '' : 'ws-section-header-closed'}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {open ? <ChevronDownIcon size={13} /> : <ChevronRightIcon size={13} />}
          <span>{title}</span>
        </span>
        {badge}
      </button>
      {open && <div className="ws-section-body">{children}</div>}
    </section>
  );
};

export const CabinetInspectorPanel: React.FC<CabinetInspectorPanelProps> = ({
  project,
  selectedModule,
  calculation,
  onUpdateModule,
  onUpdateGlobalGaps,
  onUpdateGlobalJoinery,
  onUpdateCountertopConfig,
  selectedFixture = null,
  onUpdateFixture,
  onOpenViyarCatalogModal,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>(
    selectedModule || selectedFixture ? 'MODULE' : 'GLOBAL'
  );
  const [showAllWarnings, setShowAllWarnings] = useState<boolean>(false);

  useEffect(() => {
    if (selectedModule?.id || selectedFixture?.id) {
      setActiveTab('MODULE');
      setShowAllWarnings(false);
    }
  }, [selectedModule?.id, selectedFixture?.id]);

  const allDecors = useMemo(
    () => getWorkspaceDecors(project.customDecors),
    [project.customDecors]
  );

  const frontEligibleDecors = useMemo(
    () => allDecors.filter((d) => d.id !== 'HDF_RAW'),
    [allDecors]
  );

  const corpusEligibleDecors = useMemo(
    () => allDecors.filter((d) => !d.isGlass && d.id !== 'HDF_RAW'),
    [allDecors]
  );

  const moduleWarnings = selectedModule
    ? [...calculation.warnings]
        .filter((w) => w.moduleId === selectedModule.id)
        .sort((a, b) => {
          const rank = (w: typeof a) =>
            w.code === 'SLOPE_DOOR_COLLISION' ? 0 : w.severity === 'ERROR' ? 1 : 2;
          return rank(a) - rank(b);
        })
    : [];

  const fixtureWarnings = selectedFixture
    ? calculation.warnings.filter((w) => w.fixtureId === selectedFixture.id)
    : [];

  const hasSlopeCollision = moduleWarnings.some((w) => w.code === 'SLOPE_DOOR_COLLISION');

  const updateFix = (patch: Partial<RoomFixture>) => {
    if (!selectedFixture || !onUpdateFixture) return;
    onUpdateFixture(selectedFixture.id, patch);
  };

  const updateMod = (patch: Partial<CabinetModule>) => {
    if (!selectedModule) return;
    onUpdateModule(selectedModule.id, patch);
  };

  const updateSlope = (patch: Partial<AtticSlopeSpec>) => {
    if (!selectedModule) return;
    const base = selectedModule.atticSlope ?? createDefaultSlope(selectedModule);
    updateMod({ atticSlope: { ...base, ...patch } });
  };

  const updateSliding = (patch: Partial<SlidingSystemSpec>) => {
    if (!selectedModule) return;
    const base = selectedModule.slidingSystem ?? createDefaultSliding(selectedModule);
    updateMod({ slidingSystem: { ...base, ...patch } });
  };

  const updateDrawers = (patch: Partial<DrawerLayoutSpec>) => {
    if (!selectedModule) return;
    const base = selectedModule.drawers ?? createDefaultDrawers(selectedModule);
    updateMod({ drawers: { ...base, ...patch } });
  };

  const updateTrims = (patch: Partial<FillerAndTrimSpec>) => {
    if (!selectedModule) return;
    updateMod({ trims: { ...selectedModule.trims, ...patch } });
  };

  return (
    <aside className="ws-inspector" aria-label="Inspektor parametrów szafki i projektu">
      {/* Top Mode Switcher */}
      <div
        className="cad-pane-header"
        style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="section-title">Inspektor techniczny</span>
          {selectedModule ? (
            <span className="ws-module-code">{selectedModule.code}</span>
          ) : selectedFixture ? (
            <span className="ws-fixture-code">{selectedFixture.code}</span>
          ) : null}
        </div>

        <div className="tabs" role="tablist" aria-label="Tryb inspektora" style={{ width: '100%' }}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'MODULE'}
            className={`tab ${activeTab === 'MODULE' ? 'tab-active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => setActiveTab('MODULE')}
          >
            {selectedFixture && !selectedModule ? 'Wybrany sprzęt / okno' : 'Wybrany moduł'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'GLOBAL'}
            className={`tab ${activeTab === 'GLOBAL' ? 'tab-active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => setActiveTab('GLOBAL')}
          >
            <SlidersIcon size={13} />
            <span>Globalne luzy i korpusy</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
         TAB 1: SELECTED CABINET MODULE OR ROOM FIXTURE INSPECTOR
         ==================================================================== */}
      {activeTab === 'MODULE' && (
        <div className="ws-inspector-scroll">
          {!selectedModule && selectedFixture ? (
            <>
              {fixtureWarnings.map((warn) => (
                <div
                  key={warn.id}
                  className={`ws-warning-box ${
                    warn.severity === 'ERROR' ? 'ws-warning-box-error' : ''
                  }`}
                >
                  <div className="ws-warning-title">
                    <AlertTriangleIcon size={14} />
                    <span>{warn.title}</span>
                  </div>
                  <div className="ws-warning-msg">{warn.message}</div>
                  {warn.recommendation && (
                    <div className="ws-warning-rec">Zalecenie: {warn.recommendation}</div>
                  )}
                  {warn.code === 'WASHER_CLEARANCE_LOW' && selectedFixture.clearanceMm < 15 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-amber-outline"
                      style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      onClick={() => updateFix({ clearanceMm: 15 })}
                    >
                      Ustaw luz wibracyjny 15 mm
                    </button>
                  )}
                </div>
              ))}

              <CollapsibleSection
                title="Wyposażenie AGD / RTV i przeszkody"
                accent
                badge={
                  <span className="badge tabular-nums" style={{ color: '#38BDF8' }}>
                    {ROOM_FIXTURE_MAP[selectedFixture.kind]?.shortLabel ?? selectedFixture.kind}
                  </span>
                }
              >
                {/* Quick Size Presets */}
                {ROOM_FIXTURE_MAP[selectedFixture.kind]?.presets && (
                  <div className="ws-field">
                    <label className="field-label">Szybkie rozmiary standardowe</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {ROOM_FIXTURE_MAP[selectedFixture.kind].presets.map((pr) => (
                        <button
                          key={pr.label}
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() =>
                            updateFix({
                              widthMm: pr.widthMm,
                              heightMm: pr.heightMm,
                              depthMm: pr.depthMm,
                              ...(pr.yMm !== undefined ? { yMm: pr.yMm } : {}),
                              ...(pr.clearanceMm !== undefined
                                ? { clearanceMm: pr.clearanceMm }
                                : {}),
                              ...(pr.doorSwingMm !== undefined
                                ? { doorSwingMm: pr.doorSwingMm }
                                : {}),
                            })
                          }
                        >
                          <FixtureSchematicThumb kind={selectedFixture.kind} size={13} />
                          <span>{pr.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="ws-grid-2">
                  <div className="ws-field">
                    <label className="field-label">Symbol / kod</label>
                    <input
                      type="text"
                      className="input tabular-nums"
                      value={selectedFixture.code}
                      onChange={(e) => updateFix({ code: e.target.value })}
                    />
                  </div>
                  <div className="ws-field">
                    <label className="field-label">Nazwa elementu</label>
                    <input
                      type="text"
                      className="input"
                      value={selectedFixture.name}
                      onChange={(e) => updateFix({ name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Szerokość</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={50}
                        max={6000}
                        step={10}
                        className="input input-num"
                        value={selectedFixture.widthMm}
                        onChange={(e) =>
                          updateFix({ widthMm: clampNum(Number(e.target.value), 50, 6000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Wysokość</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={50}
                        max={4200}
                        step={10}
                        className="input input-num"
                        value={selectedFixture.heightMm}
                        onChange={(e) =>
                          updateFix({ heightMm: clampNum(Number(e.target.value), 50, 4200) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Głębokość</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={20}
                        max={2000}
                        step={10}
                        className="input input-num"
                        value={selectedFixture.depthMm}
                        onChange={(e) =>
                          updateFix({ depthMm: clampNum(Number(e.target.value), 20, 2000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Pozycja X</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        step={10}
                        className="input input-num"
                        value={selectedFixture.xMm}
                        onChange={(e) =>
                          updateFix({ xMm: clampNum(Number(e.target.value), -5000, 15000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Wys. Y od podł.</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        step={10}
                        className="input input-num"
                        value={selectedFixture.yMm}
                        onChange={(e) =>
                          updateFix({ yMm: clampNum(Number(e.target.value), 0, 3800) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Pozycja Z</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        step={10}
                        className="input input-num"
                        value={selectedFixture.zMm}
                        onChange={(e) =>
                          updateFix({ zMm: clampNum(Number(e.target.value), -5000, 15000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                <div className="ws-field">
                  <label className="field-label">
                    Obrót elementu w pomieszczeniu (skrót <kbd>R</kbd>)
                  </label>
                  <div className="tabs" style={{ width: '100%' }}>
                    {([0, 90, -90, 180] as Array<0 | 90 | -90 | 180>).map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        className={`tab tabular-nums ${
                          selectedFixture.rotationDeg === deg ? 'tab-active' : ''
                        }`}
                        style={{ flex: 1 }}
                        onClick={() => updateFix({ rotationDeg: deg })}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ws-grid-2">
                  <div className="ws-field">
                    <label className="field-label">Luz montażowy / wibracyjny</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={200}
                        step={5}
                        className="input input-num"
                        value={selectedFixture.clearanceMm}
                        onChange={(e) =>
                          updateFix({ clearanceMm: clampNum(Number(e.target.value), 0, 200) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Zasięg otwierania drzwi</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={1600}
                        step={10}
                        className="input input-num"
                        value={selectedFixture.doorSwingMm ?? 0}
                        onChange={(e) => {
                          const v = clampNum(Number(e.target.value), 0, 1600);
                          updateFix({ doorSwingMm: v > 0 ? v : undefined });
                        }}
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>
              </CollapsibleSection>
            </>
          ) : !selectedModule ? (
            <div className="ws-empty-state">
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--ink-primary)' }}>
                Nie wybrano szafki ani sprzętu AGD
              </div>
              <div style={{ fontSize: 'var(--text-xs)', maxWidth: '30ch' }}>
                Kliknij szafkę lub sprzęt AGD/okno w scenie 3D (lub przeciągnij myszką), aby edytować wymiary i pozycję.
              </div>
              <button
                type="button"
                className="btn btn-amber-outline"
                onClick={() => setActiveTab('GLOBAL')}
              >
                <SlidersIcon size={14} />
                <span>Edytuj globalne luzy i konstrukcję korpusów</span>
              </button>
            </div>
          ) : (
            <>
              {/* Active Engineering Warnings for Selected Module */}
              {(showAllWarnings ? moduleWarnings : moduleWarnings.slice(0, 1)).map((warn) => {
                const isError = warn.severity === 'ERROR' || warn.code === 'SLOPE_DOOR_COLLISION';
                return (
                  <div
                    key={warn.id}
                    className={`ws-warning-box ${isError ? 'ws-warning-box-error' : ''}`}
                  >
                    <div
                      className="ws-warning-title"
                      style={{ justifyContent: 'space-between' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <AlertTriangleIcon size={14} />
                        <span>{warn.title}</span>
                      </span>
                      {moduleWarnings.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          style={{ height: 20, padding: '0 6px', fontSize: '10.5px' }}
                          onClick={() => setShowAllWarnings((v) => !v)}
                        >
                          {showAllWarnings
                            ? 'Zwiń'
                            : `+${moduleWarnings.length - 1} więcej`}
                        </button>
                      )}
                    </div>
                    <div className="ws-warning-msg">{warn.message}</div>
                    {warn.recommendation && (
                      <div className="ws-warning-rec">Zalecenie: {warn.recommendation}</div>
                    )}
                    {warn.code === 'SLOPE_DOOR_COLLISION' && selectedModule.atticSlope && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                        {selectedModule.atticSlope.sideSlopeMode === 'LEFT' &&
                          selectedModule.hingeSide !== 'RIGHT' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-amber-outline"
                              onClick={() => updateMod({ hingeSide: 'RIGHT' })}
                            >
                              Przełóż zawiasy na stronę PRAWĄ (wyższą)
                            </button>
                          )}
                        {selectedModule.atticSlope.sideSlopeMode === 'RIGHT' &&
                          selectedModule.hingeSide !== 'LEFT' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-amber-outline"
                              onClick={() => updateMod({ hingeSide: 'LEFT' })}
                            >
                              Przełóż zawiasy na stronę LEWĄ (wyższą)
                            </button>
                          )}
                      </div>
                    )}
                    {warn.code === 'DRAWER_RUNNER_TOO_DEEP' && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-amber-outline"
                          onClick={() => updateDrawers({ autoFitRunnerLength: true })}
                        >
                          Włącz automatyczny dobór długości prowadnicy NL
                        </button>
                      </div>
                    )}
                    {warn.code === 'SLIDING_DRAWER_DEAD_ZONE' && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-amber-outline"
                          onClick={() => {
                            const curSl =
                              selectedModule.slidingSystem ?? createDefaultSliding(selectedModule);
                            const nextDoorCount = curSl.doorCount < 3 ? 3 : curSl.doorCount;
                            const secs = selectedModule.wardrobeSections ?? [];
                            const nextSecs = secs.map((s, idx) =>
                              idx > 0 && idx < secs.length - 1
                                ? { ...s, internalDrawersCount: 0 }
                                : s
                            );
                            updateMod({
                              slidingSystem: { ...curSl, doorCount: nextDoorCount },
                              ...(secs.length > 0 ? { wardrobeSections: nextSecs } : {}),
                            });
                          }}
                        >
                          Przenieś szuflady do skrajnych sekcji / ustaw 3 skrzydła
                        </button>
                      </div>
                    )}
                    {warn.code === 'SLIDING_DEPTH_TOO_SHALLOW' && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-amber-outline"
                          onClick={() => updateMod({ depthMm: 650 })}
                        >
                          Zwiększ głębokość szafy do 650 mm
                        </button>
                      </div>
                    )}
                    {warn.code === 'FLUSH_COOKTOP_NEEDS_COMPACT_HPL' && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-amber-outline"
                          onClick={() =>
                            updateMod({
                              cooktop: {
                                kind: selectedModule.cooktop?.kind ?? 'INDUCTION_80',
                                mountMode: 'SURFACE_OVERLAY',
                              },
                            })
                          }
                        >
                          Zmień montaż płyty na nakładany
                        </button>
                        {onUpdateCountertopConfig && (
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() =>
                              onUpdateCountertopConfig({
                                enabled: true,
                                materialId: 'COMPACT_HPL_12_FENIX_BLACK',
                              })
                            }
                          >
                            Przełącz blat na Kompakt HPL 12 mm
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 1. Core Geometry & L-Kitchen Placement */}
              <CollapsibleSection
                title="1. Geometria i pozycja w zabudowie"
                badge={
                  <span className="badge tabular-nums">
                    {MODULE_KIND_MAP[selectedModule.kind]?.shortLabel ?? selectedModule.kind}
                  </span>
                }
              >
                <div className="ws-grid-2">
                  <div className="ws-field">
                    <label className="field-label">Symbol / kod</label>
                    <input
                      type="text"
                      className="input tabular-nums"
                      value={selectedModule.code}
                      onChange={(e) => updateMod({ code: e.target.value })}
                    />
                  </div>
                  <div className="ws-field">
                    <label className="field-label">Nazwa modułu</label>
                    <input
                      type="text"
                      className="input"
                      value={selectedModule.name}
                      onChange={(e) => updateMod({ name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Szerokość</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={150}
                        max={6000}
                        step={10}
                        className="input input-num"
                        value={selectedModule.widthMm}
                        onChange={(e) =>
                          updateMod({ widthMm: clampNum(Number(e.target.value), 150, 6000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Wysokość</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={200}
                        max={3800}
                        step={10}
                        className="input input-num"
                        value={selectedModule.heightMm}
                        onChange={(e) =>
                          updateMod({ heightMm: clampNum(Number(e.target.value), 200, 3800) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Głębokość</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={180}
                        max={1200}
                        step={10}
                        className="input input-num"
                        value={selectedModule.depthMm}
                        onChange={(e) =>
                          updateMod({ depthMm: clampNum(Number(e.target.value), 180, 1200) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                {(selectedModule.kind === 'BASE_CORNER_L' ||
                  selectedModule.kind === 'BASE_CORNER_BLIND' ||
                  selectedModule.kind === 'BASE_CORNER_MAGIC' ||
                  selectedModule.kind === 'WALL_CORNER_L') && (
                  <div className="ws-field">
                    <label className="field-label">
                      {selectedModule.kind === 'BASE_CORNER_L' ||
                      selectedModule.kind === 'WALL_CORNER_L'
                        ? 'Drugie ramię szafki narożnej L (mm)'
                        : 'Szerokość części ślepej / wejścia (mm)'}
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={300}
                        max={1600}
                        step={10}
                        className="input input-num"
                        value={
                          selectedModule.secondaryWidthMm ??
                          (selectedModule.kind === 'WALL_CORNER_L' ? 600 : 900)
                        }
                        onChange={(e) =>
                          updateMod({
                            secondaryWidthMm: clampNum(Number(e.target.value), 300, 1600),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                )}

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Pozycja X</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        step={10}
                        className="input input-num"
                        value={selectedModule.xMm}
                        onChange={(e) =>
                          updateMod({ xMm: clampNum(Number(e.target.value), -5000, 12000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Wys. Y (dół)</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        step={10}
                        className="input input-num"
                        value={selectedModule.yMm}
                        onChange={(e) =>
                          updateMod({ yMm: clampNum(Number(e.target.value), 0, 3500) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Odsunięcie Z</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        step={10}
                        className="input input-num"
                        value={selectedModule.zMm}
                        onChange={(e) =>
                          updateMod({ zMm: clampNum(Number(e.target.value), -5000, 8000) })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                <div className="ws-field">
                  <label className="field-label">Obrót modułu w rzucie (zabudowa L)</label>
                  <div className="tabs" style={{ width: '100%' }}>
                    {(
                      [
                        { deg: 0, label: '0° (główna)' },
                        { deg: 90, label: '90° (L-lewy)' },
                        { deg: -90, label: '-90° (L-prawy)' },
                      ] as Array<{ deg: 0 | 90 | -90; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.deg}
                        type="button"
                        className={`tab tabular-nums ${
                          selectedModule.rotationDeg === opt.deg ? 'tab-active' : ''
                        }`}
                        style={{ flex: 1, padding: '0 4px', fontSize: '11px' }}
                        onClick={() => updateMod({ rotationDeg: opt.deg })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Appliance / Loft Niche Heights */}
                {(selectedModule.kind === 'BASE_OVEN' ||
                  selectedModule.kind === 'TALL_OVEN_MICRO') && (
                  <div className="ws-grid-2">
                    <div className="ws-field">
                      <label className="field-label">Nisza piekarnika</label>
                      <div className="ws-input-unit-wrap">
                        <input
                          type="number"
                          min={450}
                          max={620}
                          className="input input-num"
                          value={selectedModule.ovenHeightMm ?? 595}
                          onChange={(e) =>
                            updateMod({
                              ovenHeightMm: clampNum(Number(e.target.value), 450, 620),
                            })
                          }
                        />
                        <span className="ws-input-unit">mm</span>
                      </div>
                    </div>
                    {selectedModule.kind === 'TALL_OVEN_MICRO' && (
                      <div className="ws-field">
                        <label className="field-label">Nisza mikrofali</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={300}
                            max={460}
                            className="input input-num"
                            value={selectedModule.microwaveHeightMm ?? 380}
                            onChange={(e) =>
                              updateMod({
                                microwaveHeightMm: clampNum(Number(e.target.value), 300, 460),
                              })
                            }
                          />
                          <span className="ws-input-unit">mm</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedModule.kind === 'TALL_FRIDGE' && (
                  <div className="ws-field">
                    <label className="field-label">Wysokość dolnego frontu zamrażarki</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={400}
                        max={1200}
                        className="input input-num"
                        value={selectedModule.fridgeBottomFrontHeightMm ?? 716}
                        onChange={(e) =>
                          updateMod({
                            fridgeBottomFrontHeightMm: clampNum(
                              Number(e.target.value),
                              400,
                              1200
                            ),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                )}

                {selectedModule.kind === 'WALL_HOOD_INSERT' && (
                  <div className="ws-field">
                    <label className="field-label">
                      Podwyższenie wieńca dolnego pod okap wkład
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={220}
                        step={5}
                        className="input input-num"
                        value={selectedModule.hoodElevationMm ?? 60}
                        onChange={(e) =>
                          updateMod({
                            hoodElevationMm: clampNum(Number(e.target.value), 0, 220),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                )}

                {selectedModule.kind === 'WALL_VITRINE_GLASS' && (
                  <div className="ws-field">
                    <label className="field-label">Kolor ramki aluminiowej BelViso Glass</label>
                    <select
                      className="select"
                      value={selectedModule.vitrineFrameColor ?? 'BLACK_ANODIZED'}
                      onChange={(e) =>
                        updateMod({
                          vitrineFrameColor: e.target.value as
                            | 'BLACK_ANODIZED'
                            | 'CHAMPAGNE'
                            | 'ALUMINIUM',
                        })
                      }
                    >
                      <option value="BLACK_ANODIZED">Czarna anoda szczotkowana</option>
                      <option value="CHAMPAGNE">Szampańska anoda (Champagne)</option>
                      <option value="ALUMINIUM">Srebrne aluminium naturalne</option>
                    </select>
                  </div>
                )}

                {selectedModule.kind === 'WARDROBE_HINGED' && (
                  <div className="ws-field">
                    <label className="field-label">Wysokość pawlacza górnego (0 = brak)</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={900}
                        step={10}
                        className="input input-num"
                        value={selectedModule.topLoftHeightMm ?? 0}
                        onChange={(e) => {
                          const v = clampNum(Number(e.target.value), 0, 900);
                          updateMod({ topLoftHeightMm: v > 0 ? v : undefined });
                        }}
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                )}
              </CollapsibleSection>

              {/* 1B. Płyta indukcyjna / gazowa i zlew w blacie (szafki dolne / wyspowe) */}
              {selectedModule.zone === 'KITCHEN' &&
                selectedModule.kind.startsWith('BASE_') &&
                selectedModule.kind !== 'BASE_DISHWASHER' &&
                selectedModule.kind !== 'BASE_CARGO' && (
                  <CollapsibleSection
                    title="Płyta grzewcza / indukcyjna i zlew w blacie"
                    accent={
                      Boolean(selectedModule.cooktop && selectedModule.cooktop.kind !== 'NONE') ||
                      selectedModule.kind === 'BASE_SINK' ||
                      selectedModule.kind === 'BASE_INDUCTION_DRAWERS'
                    }
                    defaultOpen={
                      selectedModule.kind === 'BASE_INDUCTION_DRAWERS' ||
                      selectedModule.kind === 'BASE_SINK' ||
                      Boolean(selectedModule.cooktop && selectedModule.cooktop.kind !== 'NONE') ||
                      Boolean(selectedModule.sinkCutout)
                    }
                    badge={
                      selectedModule.cooktop && selectedModule.cooktop.kind !== 'NONE' ? (
                        <span className="badge badge-amber">
                          {COOKTOP_KIND_META[selectedModule.cooktop.kind].cutoutText}
                        </span>
                      ) : selectedModule.kind === 'BASE_SINK' ? (
                        <span className="badge badge-amber">Zlew CNC</span>
                      ) : undefined
                    }
                  >
                    <div className="ws-field">
                      <label className="field-label">Płyta grzewcza w blacie nad tą szafką</label>
                      <select
                        className="select"
                        value={selectedModule.cooktop?.kind ?? 'NONE'}
                        onChange={(e) => {
                          const kind = e.target.value as CooktopKind;
                          if (kind === 'NONE') {
                            updateMod({ cooktop: undefined });
                          } else {
                            updateMod({
                              cooktop: {
                                kind,
                                mountMode:
                                  selectedModule.cooktop?.mountMode ?? 'SURFACE_OVERLAY',
                              },
                            });
                          }
                        }}
                      >
                        {(Object.keys(COOKTOP_KIND_META) as CooktopKind[]).map((ck) => (
                          <option key={ck} value={ck}>
                            {COOKTOP_KIND_META[ck].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedModule.cooktop && selectedModule.cooktop.kind !== 'NONE' && (
                      <div className="ws-field">
                        <label className="field-label">Sposób montażu płyty w blacie</label>
                        <div className="tabs" style={{ width: '100%' }}>
                          {(
                            [
                              { id: 'SURFACE_OVERLAY', label: 'Nakładana na blat' },
                              { id: 'FLUSH_RECESSED', label: 'Zlicowana (Kompakt HPL 12)' },
                            ] as Array<{ id: CooktopMountMode; label: string }>
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              className={`tab ${
                                selectedModule.cooktop?.mountMode === m.id ? 'tab-active' : ''
                              }`}
                              style={{ flex: 1 }}
                              onClick={() =>
                                updateMod({
                                  cooktop: {
                                    kind: selectedModule.cooktop!.kind,
                                    mountMode: m.id,
                                  },
                                })
                              }
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {(selectedModule.kind === 'BASE_SINK' || Boolean(selectedModule.sinkCutout)) && (
                      <div
                        style={{
                          paddingTop: 'var(--space-2)',
                          borderTop: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 'var(--space-2)',
                        }}
                      >
                        <div className="ws-field">
                          <label className="field-label">Montaż zlewozmywaka w blacie</label>
                          <div className="tabs" style={{ width: '100%' }}>
                            {(
                              [
                                { id: 'TOP_MOUNT', label: 'Nakładany od góry' },
                                { id: 'UNDERMOUNT', label: 'Podwieszany CNC (HPL 12)' },
                              ] as const
                            ).map((sm) => (
                              <button
                                key={sm.id}
                                type="button"
                                className={`tab ${
                                  (selectedModule.sinkCutout?.mountMode ?? 'TOP_MOUNT') === sm.id
                                    ? 'tab-active'
                                    : ''
                                }`}
                                style={{ flex: 1 }}
                                onClick={() =>
                                  updateMod({
                                    sinkCutout: {
                                      widthMm: selectedModule.sinkCutout?.widthMm ?? 540,
                                      depthMm: selectedModule.sinkCutout?.depthMm ?? 440,
                                      mountMode: sm.id,
                                    },
                                  })
                                }
                              >
                                {sm.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="ws-grid-2">
                          <div className="ws-field">
                            <label className="field-label">Szer. wycięcia zlewu</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={300}
                                max={1100}
                                step={10}
                                className="input input-num"
                                value={selectedModule.sinkCutout?.widthMm ?? 540}
                                onChange={(e) =>
                                  updateMod({
                                    sinkCutout: {
                                      widthMm: clampNum(Number(e.target.value), 300, 1100),
                                      depthMm: selectedModule.sinkCutout?.depthMm ?? 440,
                                      mountMode:
                                        selectedModule.sinkCutout?.mountMode ?? 'TOP_MOUNT',
                                    },
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>
                          <div className="ws-field">
                            <label className="field-label">Głęb. wycięcia zlewu</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={300}
                                max={560}
                                step={10}
                                className="input input-num"
                                value={selectedModule.sinkCutout?.depthMm ?? 440}
                                onChange={(e) =>
                                  updateMod({
                                    sinkCutout: {
                                      widthMm: selectedModule.sinkCutout?.widthMm ?? 540,
                                      depthMm: clampNum(Number(e.target.value), 300, 560),
                                      mountMode:
                                        selectedModule.sinkCutout?.mountMode ?? 'TOP_MOUNT',
                                    },
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </CollapsibleSection>
                )}

              {/* 2. Fronts, Hinges, Handleless & Decors */}
              <CollapsibleSection title="2. Fronty, zawiasy, Gola i dekory">
                {selectedModule.kind !== 'WARDROBE_SLIDING' && (
                  <div className="ws-grid-3">
                    <div className="ws-field">
                      <label className="field-label">Liczba drzwi</label>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        className="input input-num"
                        value={selectedModule.doorCount}
                        onChange={(e) =>
                          updateMod({ doorCount: clampNum(Math.round(Number(e.target.value)), 1, 6) })
                        }
                      />
                    </div>

                    <div className="ws-field">
                      <label className="field-label">Zawiasy / strona</label>
                      <select
                        className="select"
                        value={selectedModule.hingeSide}
                        onChange={(e) =>
                          updateMod({
                            hingeSide: e.target.value as 'LEFT' | 'RIGHT' | 'SPLIT',
                          })
                        }
                      >
                        <option value="LEFT">Lewa (L)</option>
                        <option value="RIGHT">Prawa (P)</option>
                        <option value="SPLIT">Podział L+P</option>
                      </select>
                    </div>

                    <div className="ws-field">
                      <label className="field-label">Półki korpusu</label>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        className="input input-num"
                        value={selectedModule.shelfCount}
                        onChange={(e) =>
                          updateMod({
                            shelfCount: clampNum(Math.round(Number(e.target.value)), 0, 12),
                          })
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="ws-field">
                  <label className="field-label">System otwierania / uchwyty</label>
                  <select
                    className="select"
                    value={selectedModule.handleSystem}
                    onChange={(e) =>
                      updateMod({ handleSystem: e.target.value as HandleSystem })
                    }
                  >
                    {(Object.keys(HANDLE_SYSTEM_LABELS) as HandleSystem[]).map((hs) => (
                      <option key={hs} value={hs}>
                        {HANDLE_SYSTEM_LABELS[hs].label}
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: 3 }}>
                    {HANDLE_SYSTEM_LABELS[selectedModule.handleSystem]?.hint}
                  </span>
                </div>

                {selectedModule.handleSystem === 'DROP_FRONT_WALL' && (
                  <div className="ws-field">
                    <label className="field-label">
                      Wydłużenie opuszczanego frontu poniżej wieńca
                    </label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={8}
                        max={40}
                        className="input input-num"
                        value={selectedModule.dropFrontWallMm ?? 18}
                        onChange={(e) =>
                          updateMod({
                            dropFrontWallMm: clampNum(Number(e.target.value), 8, 40),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                )}

                {onOpenViyarCatalogModal && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                      Płyty Egger / Kronospan i fronty BelViso Viyar:
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-amber-outline"
                      onClick={onOpenViyarCatalogModal}
                    >
                      <ViyarSwatchIcon size={12} />
                      <span>Katalog Viyar...</span>
                    </button>
                  </div>
                )}

                <div className="ws-grid-2">
                  <div className="ws-field">
                    <label className="field-label">Dekor frontów i widocznych</label>
                    <div className="ws-decor-picker">
                      <span
                        className="ws-decor-swatch-lg"
                        style={{
                          backgroundColor: resolveDecorUi(
                            selectedModule.frontDecorId,
                            allDecors,
                            project.customDecors
                          ).hexColor,
                        }}
                      />
                      <select
                        className="select"
                        value={selectedModule.frontDecorId}
                        onChange={(e) => updateMod({ frontDecorId: e.target.value as DecorId })}
                      >
                        {frontEligibleDecors.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                            {d.viyarArticleCode ? ` [${d.viyarArticleCode}]` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Dekor korpusu</label>
                    <div className="ws-decor-picker">
                      <span
                        className="ws-decor-swatch-lg"
                        style={{
                          backgroundColor: resolveDecorUi(
                            selectedModule.corpusDecorId,
                            allDecors,
                            project.customDecors
                          ).hexColor,
                        }}
                      />
                      <select
                        className="select"
                        value={selectedModule.corpusDecorId}
                        onChange={(e) => updateMod({ corpusDecorId: e.target.value as DecorId })}
                      >
                        {corpusEligibleDecors.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                            {d.viyarArticleCode ? ` [${d.viyarArticleCode}]` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="ws-field">
                  <label className="field-label">Kierunek usłojenia na frontach</label>
                  <div className="tabs" style={{ width: '100%' }}>
                    {(['LENGTH', 'WIDTH', 'NONE'] as GrainMode[]).map((gm) => (
                      <button
                        key={gm}
                        type="button"
                        className={`tab ${selectedModule.grainMode === gm ? 'tab-active' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => updateMod({ grainMode: gm })}
                      >
                        {GRAIN_MODE_LABELS[gm].short}
                      </button>
                    ))}
                  </div>
                </div>
              </CollapsibleSection>

              {/* 3. Dedicated Attic Slope Configurator + Live 2D SVG Cross-Section */}
              {(selectedModule.kind === 'WARDROBE_ATTIC_SLOPED' ||
                selectedModule.zone === 'WARDROBE' ||
                Boolean(selectedModule.atticSlope)) && (
                <CollapsibleSection
                  title="3. Skosy na poddaszu (bok i plecy)"
                  accent={
                    selectedModule.kind === 'WARDROBE_ATTIC_SLOPED' ||
                    Boolean(selectedModule.atticSlope)
                  }
                  defaultOpen={
                    selectedModule.kind === 'WARDROBE_ATTIC_SLOPED' ||
                    Boolean(selectedModule.atticSlope)
                  }
                  badge={
                    selectedModule.atticSlope &&
                    (selectedModule.atticSlope.sideSlopeMode !== 'NONE' ||
                      selectedModule.atticSlope.hasBackSlope) ? (
                      <span className="badge badge-amber">
                        <AngleBevelIcon size={11} />
                        <span>Aktywny</span>
                      </span>
                    ) : undefined
                  }
                >
                  {!selectedModule.atticSlope ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)' }}>
                        Moduł ma obecnie prosty wieniec górny i proste plecy.
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-amber-outline"
                        onClick={() =>
                          updateMod({ atticSlope: createDefaultSlope(selectedModule) })
                        }
                      >
                        Włącz konfigurator skosu
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Live 2D Orthographic CAD Cross-Section Schematic */}
                      <AtticSlopeSchematicSvg
                        widthMm={selectedModule.widthMm}
                        heightMm={selectedModule.heightMm}
                        depthMm={selectedModule.depthMm}
                        hingeSide={selectedModule.hingeSide}
                        slope={selectedModule.atticSlope}
                        hasCollision={hasSlopeCollision}
                      />

                      <div className="ws-field">
                        <label className="field-label">Układ skosu bocznego dachu (widok z przodu)</label>
                        <div className="tabs" style={{ width: '100%' }}>
                          {(
                            [
                              { id: 'NONE', label: 'Brak' },
                              { id: 'LEFT', label: 'Lewy' },
                              { id: 'RIGHT', label: 'Prawy' },
                              { id: 'BOTH', label: 'Oba L+P' },
                            ] as Array<{ id: SideSlopeMode; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`tab ${
                                selectedModule.atticSlope?.sideSlopeMode === opt.id
                                  ? 'tab-active'
                                  : ''
                              }`}
                              style={{ flex: 1 }}
                              onClick={() => updateSlope({ sideSlopeMode: opt.id })}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(selectedModule.atticSlope.sideSlopeMode === 'LEFT' ||
                        selectedModule.atticSlope.sideSlopeMode === 'BOTH') && (
                        <div className="ws-grid-2">
                          <div className="ws-field">
                            <label className="field-label">Ścianka kolankowa L (H_min)</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={150}
                                max={selectedModule.heightMm - 50}
                                step={10}
                                className="input input-num"
                                value={selectedModule.atticSlope.leftKneeHeightMm}
                                onChange={(e) =>
                                  updateSlope({
                                    leftKneeHeightMm: clampNum(
                                      Number(e.target.value),
                                      150,
                                      selectedModule.heightMm - 50
                                    ),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>

                          <div className="ws-field">
                            <label className="field-label">Szerokość skosu L</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={100}
                                max={selectedModule.widthMm}
                                step={10}
                                className="input input-num"
                                value={selectedModule.atticSlope.leftSlopeRunMm}
                                onChange={(e) =>
                                  updateSlope({
                                    leftSlopeRunMm: clampNum(
                                      Number(e.target.value),
                                      100,
                                      selectedModule.widthMm
                                    ),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {(selectedModule.atticSlope.sideSlopeMode === 'RIGHT' ||
                        selectedModule.atticSlope.sideSlopeMode === 'BOTH') && (
                        <div className="ws-grid-2">
                          <div className="ws-field">
                            <label className="field-label">Ścianka kolankowa P (H_min)</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={150}
                                max={selectedModule.heightMm - 50}
                                step={10}
                                className="input input-num"
                                value={selectedModule.atticSlope.rightKneeHeightMm}
                                onChange={(e) =>
                                  updateSlope({
                                    rightKneeHeightMm: clampNum(
                                      Number(e.target.value),
                                      150,
                                      selectedModule.heightMm - 50
                                    ),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>

                          <div className="ws-field">
                            <label className="field-label">Szerokość skosu P</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={100}
                                max={selectedModule.widthMm}
                                step={10}
                                className="input input-num"
                                value={selectedModule.atticSlope.rightSlopeRunMm}
                                onChange={(e) =>
                                  updateSlope({
                                    rightSlopeRunMm: clampNum(
                                      Number(e.target.value),
                                      100,
                                      selectedModule.widthMm
                                    ),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedModule.atticSlope.sideSlopeMode !== 'NONE' && (
                        <>
                          <div className="ws-field">
                            <label className="field-label">Konstrukcja korpusu pod skosem</label>
                            <div className="tabs" style={{ width: '100%' }}>
                              <button
                                type="button"
                                className={`tab ${
                                  selectedModule.atticSlope.corpusUnderSlopeMode === 'SLOPED_TOP'
                                    ? 'tab-active'
                                    : ''
                                }`}
                                style={{ flex: 1 }}
                                onClick={() => updateSlope({ corpusUnderSlopeMode: 'SLOPED_TOP' })}
                              >
                                Wieniec skośny ciągły
                              </button>
                              <button
                                type="button"
                                className={`tab ${
                                  selectedModule.atticSlope.corpusUnderSlopeMode ===
                                  'STEPPED_MODULES'
                                    ? 'tab-active'
                                    : ''
                                }`}
                                style={{ flex: 1 }}
                                onClick={() =>
                                  updateSlope({ corpusUnderSlopeMode: 'STEPPED_MODULES' })
                                }
                              >
                                Moduły schodkowe
                              </button>
                            </div>
                          </div>

                          <div className="ws-grid-2">
                            <div className="ws-field">
                              <label className="field-label">Szuflady w niskiej strefie</label>
                              <input
                                type="number"
                                min={0}
                                max={4}
                                className="input input-num"
                                value={selectedModule.atticSlope.kneeZoneLowDrawersCount}
                                onChange={(e) =>
                                  updateSlope({
                                    kneeZoneLowDrawersCount: clampNum(
                                      Math.round(Number(e.target.value)),
                                      0,
                                      4
                                    ),
                                  })
                                }
                              />
                            </div>
                            <div className="ws-field">
                              <label className="field-label">Wysokość niskiej strefy</label>
                              <div className="ws-input-unit-wrap">
                                <input
                                  type="number"
                                  min={300}
                                  max={1400}
                                  step={10}
                                  disabled={selectedModule.atticSlope.kneeZoneLowDrawersCount === 0}
                                  className="input input-num"
                                  value={selectedModule.atticSlope.kneeZoneHeightMm}
                                  onChange={(e) =>
                                    updateSlope({
                                      kneeZoneHeightMm: clampNum(
                                        Number(e.target.value),
                                        300,
                                        1400
                                      ),
                                    })
                                  }
                                />
                                <span className="ws-input-unit">mm</span>
                              </div>
                            </div>
                          </div>
                        </>
                      )}

                      {/* Back Roof Slope */}
                      <div
                        style={{
                          paddingTop: 'var(--space-2)',
                          borderTop: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 'var(--space-2)',
                        }}
                      >
                        <label className="ws-check-row">
                          <input
                            type="checkbox"
                            checked={selectedModule.atticSlope.hasBackSlope}
                            onChange={(e) => updateSlope({ hasBackSlope: e.target.checked })}
                          />
                          <span>Skos tylny schodzący na plecy szafy (trapezowe boki)</span>
                        </label>

                        {selectedModule.atticSlope.hasBackSlope && (
                          <div className="ws-grid-2">
                            <div className="ws-field">
                              <label className="field-label">Ścianka kolankowa tył</label>
                              <div className="ws-input-unit-wrap">
                                <input
                                  type="number"
                                  min={200}
                                  max={selectedModule.heightMm - 50}
                                  step={10}
                                  className="input input-num"
                                  value={selectedModule.atticSlope.backKneeHeightMm}
                                  onChange={(e) =>
                                    updateSlope({
                                      backKneeHeightMm: clampNum(
                                        Number(e.target.value),
                                        200,
                                        selectedModule.heightMm - 50
                                      ),
                                    })
                                  }
                                />
                                <span className="ws-input-unit">mm</span>
                              </div>
                            </div>

                            <div className="ws-field">
                              <label className="field-label">Głębokość u góry szafy</label>
                              <div className="ws-input-unit-wrap">
                                <input
                                  type="number"
                                  min={100}
                                  max={selectedModule.depthMm - 30}
                                  step={10}
                                  className="input input-num"
                                  value={selectedModule.atticSlope.topDepthMm}
                                  onChange={(e) =>
                                    updateSlope({
                                      topDepthMm: clampNum(
                                        Number(e.target.value),
                                        100,
                                        selectedModule.depthMm - 30
                                      ),
                                    })
                                  }
                                />
                                <span className="ws-input-unit">mm</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </CollapsibleSection>
              )}

              {/* 4. Dedicated Aluminium Sliding Door System & Horizontal Muntin Editor */}
              {(selectedModule.kind === 'WARDROBE_SLIDING' ||
                Boolean(selectedModule.slidingSystem)) && (
                <CollapsibleSection
                  title="4. System drzwi przesuwnych i szprosy"
                  accent
                  badge={
                    selectedModule.slidingSystem ? (
                      <span className="badge badge-amber tabular-nums">
                        {selectedModule.slidingSystem.doorCount} skrz.
                      </span>
                    ) : undefined
                  }
                >
                  {(() => {
                    const sl =
                      selectedModule.slidingSystem ?? createDefaultSliding(selectedModule);
                    const internalW = Math.max(
                      200,
                      selectedModule.widthMm -
                        selectedModule.trims.leftFillerWidthMm -
                        selectedModule.trims.rightFillerWidthMm
                    );
                    const singleLeafW =
                      (internalW + (sl.doorCount - 1) * sl.handleOverlapWidthMm) / sl.doorCount;
                    const singleLeafH = Math.max(
                      300,
                      selectedModule.heightMm -
                        selectedModule.trims.plinthHeightMm -
                        selectedModule.trims.topFillerHeightMm -
                        sl.trackHeightDeductionMm
                    );

                    const normalizeAndSaveFields = (nextFields: SlidingDoorFieldSpec[]) => {
                      const sum = nextFields.reduce((acc, f) => acc + Math.max(0.05, f.heightRatio), 0);
                      const normalized = nextFields.map((f) => ({
                        ...f,
                        heightRatio: Number((Math.max(0.05, f.heightRatio) / sum).toFixed(4)),
                      }));
                      updateSliding({ fields: normalized });
                    };

                    return (
                      <>
                        {/* V3: Sliding System Brand, Track Zone Setback & Soft-Close */}
                        <div className="ws-field">
                          <label className="field-label">System i mechanizmy przesuwne (Viyar.pl)</label>
                          <select
                            className="select"
                            value={sl.systemBrand ?? 'STARKE_SLIM'}
                            onChange={(e) => {
                              const brand = e.target.value as SlidingTrackBrand;
                              const meta = SLIDING_TRACK_BRAND_META[brand];
                              updateSliding({
                                systemBrand: brand,
                                trackZoneDepthMm: meta.defaultTrackZoneDepthMm,
                              });
                            }}
                          >
                            {(Object.keys(SLIDING_TRACK_BRAND_META) as SlidingTrackBrand[]).map(
                              (brand) => (
                                <option key={brand} value={brand}>
                                  {SLIDING_TRACK_BRAND_META[brand].label}
                                </option>
                              )
                            )}
                          </select>
                          <span style={{ fontSize: '10.5px', color: 'var(--ink-muted)', marginTop: 3 }}>
                            {SLIDING_TRACK_BRAND_META[sl.systemBrand ?? 'STARKE_SLIM'].hint}
                          </span>
                        </div>

                        <div className="ws-grid-2" style={{ alignItems: 'end' }}>
                          <div className="ws-field">
                            <label className="field-label">Cofnięcie wnętrza pod tor</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={0}
                                max={140}
                                step={5}
                                className="input input-num"
                                value={sl.trackZoneDepthMm ?? 95}
                                onChange={(e) =>
                                  updateSliding({
                                    trackZoneDepthMm: clampNum(Number(e.target.value), 0, 140),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>

                          <label className="ws-check-row" style={{ height: 28 }}>
                            <input
                              type="checkbox"
                              checked={sl.softCloseDampers !== false}
                              onChange={(e) =>
                                updateSliding({ softCloseDampers: e.target.checked })
                              }
                            />
                            <span>Amortyzatory domyku</span>
                          </label>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '6px 8px',
                            backgroundColor: 'var(--bg-canvas)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: 'var(--text-xs)',
                          }}
                        >
                          <span style={{ color: 'var(--ink-secondary)' }}>Wymiar 1 skrzydła:</span>
                          <strong className="tabular-nums" style={{ color: 'var(--accent)' }}>
                            {formatMm(singleLeafW)} × {formatMm(singleLeafH)} mm
                          </strong>
                        </div>

                        <div className="ws-grid-2">
                          <div className="ws-field">
                            <label className="field-label">Liczba skrzydeł (2–5)</label>
                            <input
                              type="number"
                              min={2}
                              max={5}
                              className="input input-num"
                              value={sl.doorCount}
                              onChange={(e) =>
                                updateSliding({
                                  doorCount: clampNum(Math.round(Number(e.target.value)), 2, 5),
                                })
                              }
                            />
                          </div>

                          <div className="ws-field">
                            <label className="field-label">Zakładka rączki</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={10}
                                max={60}
                                className="input input-num"
                                value={sl.handleOverlapWidthMm}
                                onChange={(e) =>
                                  updateSliding({
                                    handleOverlapWidthMm: clampNum(Number(e.target.value), 10, 60),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>

                          <div className="ws-field">
                            <label className="field-label">Odjęcie torów (góra+dół)</label>
                            <div className="ws-input-unit-wrap">
                              <input
                                type="number"
                                min={20}
                                max={80}
                                className="input input-num"
                                value={sl.trackHeightDeductionMm}
                                onChange={(e) =>
                                  updateSliding({
                                    trackHeightDeductionMm: clampNum(
                                      Number(e.target.value),
                                      20,
                                      80
                                    ),
                                  })
                                }
                              />
                              <span className="ws-input-unit">mm</span>
                            </div>
                          </div>

                          <div className="ws-field">
                            <label className="field-label">Odjęcie ramiaków / szprosu</label>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <input
                                type="number"
                                min={10}
                                max={80}
                                title="Odjęcie ramiaków pionowych (mm)"
                                className="input input-num"
                                value={sl.stileWidthDeductionMm}
                                onChange={(e) =>
                                  updateSliding({
                                    stileWidthDeductionMm: clampNum(
                                      Number(e.target.value),
                                      10,
                                      80
                                    ),
                                  })
                                }
                              />
                              <input
                                type="number"
                                min={2}
                                max={24}
                                title="Szpros poziomy (mm)"
                                className="input input-num"
                                value={sl.muntinGapMm}
                                onChange={(e) =>
                                  updateSliding({
                                    muntinGapMm: clampNum(Number(e.target.value), 2, 24),
                                  })
                                }
                              />
                            </div>
                          </div>
                        </div>

                        {/* Interactive Horizontal Muntin Field Splitter */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span className="field-label" style={{ margin: 0 }}>
                            Podział skrzydła szprosami ({sl.fields.length} pola)
                          </span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={() => {
                                const eq = 1 / sl.fields.length;
                                normalizeAndSaveFields(
                                  sl.fields.map((f) => ({ ...f, heightRatio: eq }))
                                );
                              }}
                            >
                              Równe
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              disabled={sl.fields.length >= 4}
                              onClick={() => {
                                const next = [
                                  ...sl.fields,
                                  {
                                    id: `fld-${Date.now()}`,
                                    heightRatio: 1 / (sl.fields.length + 1),
                                    materialType: 'BOARD_18' as const,
                                    decorId: selectedModule.frontDecorId,
                                  },
                                ];
                                normalizeAndSaveFields(next);
                              }}
                            >
                              <PlusIcon size={11} />
                              <span>Szpros</span>
                            </button>
                          </div>
                        </div>

                        <div className="ws-muntin-layout">
                          {/* Live Door Elevation Preview */}
                          <div className="ws-muntin-preview" aria-hidden="true">
                            {sl.fields.map((fld) => {
                              const dec = resolveDecorUi(
                                fld.decorId,
                                allDecors,
                                project.customDecors
                              );
                              const pct = Math.round(fld.heightRatio * 100);
                              return (
                                <div
                                  key={fld.id}
                                  className="ws-muntin-preview-cell"
                                  style={{
                                    flex: Math.max(10, pct),
                                    backgroundColor: dec.hexColor,
                                    backgroundImage: dec.isReflective
                                      ? 'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(140,165,185,0.2) 50%, rgba(255,255,255,0.35) 100%)'
                                      : undefined,
                                  }}
                                >
                                  <span>{pct}%</span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Field Controls */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {sl.fields.map((fld, idx) => {
                              const fieldMm = Math.round(singleLeafH * fld.heightRatio);
                              return (
                                <div key={fld.id} className="ws-muntin-field-card">
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '6px',
                                    }}
                                  >
                                    <span style={{ fontSize: '11px', fontWeight: 600 }}>
                                      Pole {idx + 1}{' '}
                                      <span
                                        className="tabular-nums"
                                        style={{ color: 'var(--ink-muted)', fontWeight: 400 }}
                                      >
                                        (~{fieldMm} mm)
                                      </span>
                                    </span>
                                    {sl.fields.length > 1 && (
                                      <button
                                        type="button"
                                        className="ws-icon-action ws-icon-action-danger"
                                        title="Usuń to pole szprosu"
                                        onClick={() => {
                                          const next = sl.fields.filter((x) => x.id !== fld.id);
                                          normalizeAndSaveFields(next);
                                        }}
                                      >
                                        <TrashIcon size={12} />
                                      </button>
                                    )}
                                  </div>

                                  <div className="ws-grid-2">
                                    <select
                                      className="select"
                                      style={{ height: 24, fontSize: '11px' }}
                                      value={fld.materialType}
                                      onChange={(e) => {
                                        const mt = e.target
                                          .value as SlidingDoorFieldSpec['materialType'];
                                        let nextDecor = fld.decorId;
                                        if (mt === 'MIRROR_4') nextDecor = 'MIRROR_SILVER';
                                        else if (mt === 'LACOBEL_4') nextDecor = 'LACOBEL_WHITE';
                                        else if (
                                          nextDecor === 'MIRROR_SILVER' ||
                                          nextDecor === 'LACOBEL_WHITE'
                                        ) {
                                          nextDecor = selectedModule.frontDecorId;
                                        }
                                        const next = sl.fields.map((x) =>
                                          x.id === fld.id
                                            ? { ...x, materialType: mt, decorId: nextDecor }
                                            : x
                                        );
                                        updateSliding({ fields: next });
                                      }}
                                    >
                                      <option value="BOARD_18">Płyta 18 mm</option>
                                      <option value="BOARD_10">Płyta 10 mm</option>
                                      <option value="MIRROR_4">Lustro 4 mm</option>
                                      <option value="LACOBEL_4">Lacobel 4 mm</option>
                                    </select>

                                    <select
                                      className="select"
                                      style={{ height: 24, fontSize: '11px' }}
                                      value={fld.decorId}
                                      onChange={(e) => {
                                        const next = sl.fields.map((x) =>
                                          x.id === fld.id
                                            ? { ...x, decorId: e.target.value as DecorId }
                                            : x
                                        );
                                        updateSliding({ fields: next });
                                      }}
                                    >
                                      {frontEligibleDecors.map((d) => (
                                        <option key={d.id} value={d.id}>
                                          {d.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <input
                                      type="range"
                                      min={10}
                                      max={85}
                                      step={1}
                                      style={{ flex: 1, accentColor: 'var(--accent)' }}
                                      value={Math.round(fld.heightRatio * 100)}
                                      onChange={(e) => {
                                        const targetRatio = Number(e.target.value) / 100;
                                        const next = sl.fields.map((x) =>
                                          x.id === fld.id ? { ...x, heightRatio: targetRatio } : x
                                        );
                                        normalizeAndSaveFields(next);
                                      }}
                                    />
                                    <span
                                      className="tabular-nums"
                                      style={{
                                        width: 34,
                                        textAlign: 'right',
                                        fontSize: '11px',
                                        color: 'var(--ink-secondary)',
                                      }}
                                    >
                                      {Math.round(fld.heightRatio * 100)}%
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </CollapsibleSection>
              )}

              {/* 5. Dedicated Drawers Editor (Viyar.pl Runners: Blum / Hettich / Muller) */}
              {(selectedModule.kind === 'BASE_DRAWERS' ||
                selectedModule.kind === 'BASE_INDUCTION_DRAWERS' ||
                selectedModule.kind === 'BASE_OVEN' ||
                selectedModule.kind === 'TALL_OVEN_MICRO' ||
                Boolean(selectedModule.drawers)) && (
                <CollapsibleSection
                  title="5. Szuflady i prowadnice (Viyar.pl)"
                  badge={
                    selectedModule.drawers ? (
                      <span className="badge tabular-nums">{selectedModule.drawers.count} szt.</span>
                    ) : undefined
                  }
                >
                  {(() => {
                    const dr =
                      selectedModule.drawers ?? createDefaultDrawers(selectedModule);
                    const hasCustom = Boolean(
                      dr.customHeightsRatioOrMm && dr.customHeightsRatioOrMm.length > 0
                    );
                    const activeBrand: DrawerRunnerBrand = dr.runnerBrand ?? 'BLUM_MERIVOBOX';

                    return (
                      <>
                        <div className="ws-field">
                          <label className="field-label">System prowadnic i boków szuflad</label>
                          <select
                            className="select"
                            value={activeBrand}
                            onChange={(e) => {
                              const brand = e.target.value as DrawerRunnerBrand;
                              const meta = DRAWER_RUNNER_BRAND_META[brand];
                              updateDrawers({
                                runnerBrand: brand,
                                construction: meta.construction,
                                systemBottomDeductionMm: meta.bottomDeductionMm,
                                systemBackDeductionMm: meta.backDeductionMm,
                              });
                            }}
                          >
                            {(Object.keys(DRAWER_RUNNER_BRAND_META) as DrawerRunnerBrand[]).map(
                              (brand) => (
                                <option key={brand} value={brand}>
                                  {DRAWER_RUNNER_BRAND_META[brand].label}
                                </option>
                              )
                            )}
                          </select>
                          <span style={{ fontSize: '10.5px', color: 'var(--ink-muted)', marginTop: 3 }}>
                            {DRAWER_RUNNER_BRAND_META[activeBrand].hint}
                          </span>
                        </div>

                        <label className="ws-check-row">
                          <input
                            type="checkbox"
                            checked={dr.autoFitRunnerLength !== false}
                            onChange={(e) =>
                              updateDrawers({ autoFitRunnerLength: e.target.checked })
                            }
                          />
                          <span>
                            Automatyczny dobór długości prowadnicy NL do głębokości szafki (i skosu)
                          </span>
                        </label>

                        <div className="ws-grid-2">
                          <div className="ws-field">
                            <label className="field-label">Liczba szuflad (1–5)</label>
                            <input
                              type="number"
                              min={1}
                              max={5}
                              className="input input-num"
                              value={dr.count}
                              onChange={(e) => {
                                const nextCount = clampNum(
                                  Math.round(Number(e.target.value)),
                                  1,
                                  5
                                );
                                let nextCustom = dr.customHeightsRatioOrMm;
                                if (nextCustom && nextCustom.length > 0) {
                                  const eq = Math.round(selectedModule.heightMm / nextCount);
                                  nextCustom = Array.from({ length: nextCount }, (_, i) =>
                                    nextCustom![i] ?? eq
                                  );
                                }
                                updateDrawers({
                                  count: nextCount,
                                  customHeightsRatioOrMm: nextCustom,
                                });
                              }}
                            />
                          </div>

                          <div className="ws-field">
                            <label className="field-label">Długość prowadnicy NL</label>
                            <select
                              className="select tabular-nums"
                              value={dr.nominalRunnerLengthMm}
                              onChange={(e) =>
                                updateDrawers({ nominalRunnerLengthMm: Number(e.target.value) })
                              }
                            >
                              {RUNNER_LENGTH_OPTIONS.map((nl) => (
                                <option key={nl} value={nl}>
                                  NL {nl} mm
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="ws-field">
                          <label className="field-label">Konstrukcja szuflady</label>
                          <div className="tabs" style={{ width: '100%' }}>
                            {(
                              [
                                {
                                  id: 'SYSTEM_16MM',
                                  label: 'Systemowa 16 mm (Tandembox/Axis)',
                                },
                                {
                                  id: 'WOODEN_BOX',
                                  label: 'Skrzynkowa z płyty',
                                },
                              ] as Array<{ id: DrawerConstructionKind; label: string }>
                            ).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                className={`tab ${dr.construction === c.id ? 'tab-active' : ''}`}
                                style={{ flex: 1 }}
                                onClick={() => updateDrawers({ construction: c.id })}
                              >
                                {c.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {dr.construction === 'SYSTEM_16MM' && (
                          <div className="ws-grid-2">
                            <div className="ws-field">
                              <label className="field-label">Odjęcie szer. dna 16 mm</label>
                              <div className="ws-input-unit-wrap">
                                <input
                                  type="number"
                                  min={40}
                                  max={120}
                                  className="input input-num"
                                  value={dr.systemBottomDeductionMm}
                                  onChange={(e) =>
                                    updateDrawers({
                                      systemBottomDeductionMm: clampNum(
                                        Number(e.target.value),
                                        40,
                                        120
                                      ),
                                    })
                                  }
                                />
                                <span className="ws-input-unit">mm</span>
                              </div>
                            </div>
                            <div className="ws-field">
                              <label className="field-label">Odjęcie szer. tyłu 16 mm</label>
                              <div className="ws-input-unit-wrap">
                                <input
                                  type="number"
                                  min={40}
                                  max={130}
                                  className="input input-num"
                                  value={dr.systemBackDeductionMm}
                                  onChange={(e) =>
                                    updateDrawers({
                                      systemBackDeductionMm: clampNum(
                                        Number(e.target.value),
                                        40,
                                        130
                                      ),
                                    })
                                  }
                                />
                                <span className="ws-input-unit">mm</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Equal vs Custom Front Heights */}
                        <div className="ws-field">
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginBottom: 4,
                            }}
                          >
                            <label className="field-label" style={{ margin: 0 }}>
                              Podział wysokości frontów szuflad
                            </label>
                            {dr.count === 3 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                onClick={() =>
                                  updateDrawers({ customHeightsRatioOrMm: [140, 285, 285] })
                                }
                              >
                                Układ 140 / 285 / 285
                              </button>
                            )}
                          </div>

                          <div className="tabs" style={{ width: '100%' }}>
                            <button
                              type="button"
                              className={`tab ${!hasCustom ? 'tab-active' : ''}`}
                              style={{ flex: 1 }}
                              onClick={() => updateDrawers({ customHeightsRatioOrMm: undefined })}
                            >
                              Równe wysokości
                            </button>
                            <button
                              type="button"
                              className={`tab ${hasCustom ? 'tab-active' : ''}`}
                              style={{ flex: 1 }}
                              onClick={() => {
                                const eq = Math.round(selectedModule.heightMm / dr.count);
                                updateDrawers({
                                  customHeightsRatioOrMm: Array.from(
                                    { length: dr.count },
                                    () => eq
                                  ),
                                });
                              }}
                            >
                              Własne wysokości (mm)
                            </button>
                          </div>

                          {hasCustom && dr.customHeightsRatioOrMm && (
                            <div
                              className="ws-grid-3"
                              style={{ marginTop: 'var(--space-2)' }}
                            >
                              {dr.customHeightsRatioOrMm.slice(0, dr.count).map((val, idx) => (
                                <div key={idx} className="ws-field">
                                  <label className="field-label">Szuflada {idx + 1} (góra-&gt;dół)</label>
                                  <div className="ws-input-unit-wrap">
                                    <input
                                      type="number"
                                      min={60}
                                      max={900}
                                      className="input input-num"
                                      value={val}
                                      onChange={(e) => {
                                        const arr = [...(dr.customHeightsRatioOrMm ?? [])];
                                        arr[idx] = clampNum(Number(e.target.value), 60, 900);
                                        updateDrawers({ customHeightsRatioOrMm: arr });
                                      }}
                                    />
                                    <span className="ws-input-unit">mm</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <label className="ws-check-row">
                          <input
                            type="checkbox"
                            checked={dr.continuousGrain}
                            onChange={(e) => updateDrawers({ continuousGrain: e.target.checked })}
                          />
                          <span>Zachowaj ciągłość usłojenia pionowego na kolumnie szuflad</span>
                        </label>
                      </>
                    );
                  })()}
                </CollapsibleSection>
              )}

              {/* 6. Dedicated Wardrobe Internal Sections (Shelves, Rods, Internal Drawers + Hinge Spacers) */}
              {selectedModule.zone === 'WARDROBE' && (
                <CollapsibleSection
                  title="6. Sekcje wnętrza szafy i kontenerki"
                  badge={
                    <span className="badge tabular-nums">
                      {(selectedModule.wardrobeSections ?? []).length || 1} sek.
                    </span>
                  }
                >
                  {(() => {
                    const sections =
                      selectedModule.wardrobeSections && selectedModule.wardrobeSections.length > 0
                        ? selectedModule.wardrobeSections
                        : createDefaultWardrobeSections();

                    const saveSections = (next: WardrobeSectionSpec[]) => {
                      updateMod({ wardrobeSections: next });
                    };

                    return (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                            Przedziały dzielone pionowymi przegrodami
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            disabled={sections.length >= 6}
                            onClick={() =>
                              saveSections([
                                ...sections,
                                {
                                  id: `sec-${Date.now()}`,
                                  shelfCount: 4,
                                  hasHangingRod: false,
                                  internalDrawersCount: 0,
                                  hingeSpacerWidthMm: 30,
                                },
                              ])
                            }
                          >
                            <PlusIcon size={11} />
                            <span>Dodaj sekcję</span>
                          </button>
                        </div>

                        {sections.map((sec, idx) => (
                          <div key={sec.id} className="ws-wardrobe-sec-card">
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                              }}
                            >
                              <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                                Sekcja {idx + 1} (od lewej)
                              </span>
                              {sections.length > 1 && (
                                <button
                                  type="button"
                                  className="ws-icon-action ws-icon-action-danger"
                                  title="Usuń sekcję"
                                  onClick={() =>
                                    saveSections(sections.filter((s) => s.id !== sec.id))
                                  }
                                >
                                  <TrashIcon size={12} />
                                </button>
                              )}
                            </div>

                            <div className="ws-grid-2">
                              <div className="ws-field">
                                <label className="field-label">Szer. własna (puste=równa)</label>
                                <div className="ws-input-unit-wrap">
                                  <input
                                    type="number"
                                    min={250}
                                    max={1600}
                                    placeholder="Auto"
                                    className="input input-num"
                                    value={sec.widthMm ?? ''}
                                    onChange={(e) => {
                                      const raw = e.target.value.trim();
                                      const nextW = raw
                                        ? clampNum(Number(raw), 250, 1600)
                                        : undefined;
                                      saveSections(
                                        sections.map((s) =>
                                          s.id === sec.id ? { ...s, widthMm: nextW } : s
                                        )
                                      );
                                    }}
                                  />
                                  <span className="ws-input-unit">mm</span>
                                </div>
                              </div>

                              <div className="ws-field">
                                <label className="field-label">Liczba półek</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  className="input input-num"
                                  value={sec.shelfCount}
                                  onChange={(e) =>
                                    saveSections(
                                      sections.map((s) =>
                                        s.id === sec.id
                                          ? {
                                              ...s,
                                              shelfCount: clampNum(
                                                Math.round(Number(e.target.value)),
                                                0,
                                                10
                                              ),
                                            }
                                          : s
                                      )
                                    )
                                  }
                                />
                              </div>

                              <div className="ws-field">
                                <label className="field-label">Szuflady wewnętrzne</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={6}
                                  className="input input-num"
                                  value={sec.internalDrawersCount}
                                  onChange={(e) =>
                                    saveSections(
                                      sections.map((s) =>
                                        s.id === sec.id
                                          ? {
                                              ...s,
                                              internalDrawersCount: clampNum(
                                                Math.round(Number(e.target.value)),
                                                0,
                                                6
                                              ),
                                            }
                                          : s
                                      )
                                    )
                                  }
                                />
                              </div>

                              <div className="ws-field">
                                <label className="field-label">Listwa pod zawiasy</label>
                                <div className="ws-input-unit-wrap">
                                  <input
                                    type="number"
                                    min={0}
                                    max={80}
                                    className="input input-num"
                                    value={sec.hingeSpacerWidthMm}
                                    onChange={(e) =>
                                      saveSections(
                                        sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                hingeSpacerWidthMm: clampNum(
                                                  Number(e.target.value),
                                                  0,
                                                  80
                                                ),
                                              }
                                            : s
                                        )
                                      )
                                    }
                                  />
                                  <span className="ws-input-unit">mm</span>
                                </div>
                              </div>
                            </div>

                            <label className="ws-check-row">
                              <input
                                type="checkbox"
                                checked={sec.hasHangingRod}
                                onChange={(e) =>
                                  saveSections(
                                    sections.map((s) =>
                                      s.id === sec.id
                                        ? { ...s, hasHangingRod: e.target.checked }
                                        : s
                                    )
                                  )
                                }
                              />
                              <span>Drążek ubraniowy chromowany w tej sekcji</span>
                            </label>
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </CollapsibleSection>
              )}

              {/* 7. Fillers, Visible Side Panels & Plinth */}
              <CollapsibleSection title="7. Blendy, boki widoczne i cokół" defaultOpen={false}>
                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Blenda lewa</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={250}
                        className="input input-num"
                        value={selectedModule.trims.leftFillerWidthMm}
                        onChange={(e) =>
                          updateTrims({
                            leftFillerWidthMm: clampNum(Number(e.target.value), 0, 250),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Blenda prawa</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={250}
                        className="input input-num"
                        value={selectedModule.trims.rightFillerWidthMm}
                        onChange={(e) =>
                          updateTrims({
                            rightFillerWidthMm: clampNum(Number(e.target.value), 0, 250),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Blenda górna</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={300}
                        className="input input-num"
                        value={selectedModule.trims.topFillerHeightMm}
                        onChange={(e) =>
                          updateTrims({
                            topFillerHeightMm: clampNum(Number(e.target.value), 0, 300),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                <div className="ws-grid-2">
                  <label className="ws-check-row">
                    <input
                      type="checkbox"
                      checked={selectedModule.trims.leftVisiblePanel}
                      onChange={(e) => updateTrims({ leftVisiblePanel: e.target.checked })}
                    />
                    <span>Bok widoczny lewy (nakładany)</span>
                  </label>
                  <label className="ws-check-row">
                    <input
                      type="checkbox"
                      checked={selectedModule.trims.rightVisiblePanel}
                      onChange={(e) => updateTrims({ rightVisiblePanel: e.target.checked })}
                    />
                    <span>Bok widoczny prawy (nakładany)</span>
                  </label>
                </div>

                <div className="ws-grid-2" style={{ alignItems: 'end' }}>
                  <div className="ws-field">
                    <label className="field-label">Wysokość cokołu / nóżek</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={0}
                        max={250}
                        step={5}
                        className="input input-num"
                        value={selectedModule.trims.plinthHeightMm}
                        onChange={(e) =>
                          updateTrims({
                            plinthHeightMm: clampNum(Number(e.target.value), 0, 250),
                          })
                        }
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>

                  <label className="ws-check-row" style={{ height: 28 }}>
                    <input
                      type="checkbox"
                      checked={selectedModule.trims.includePlinthBoard}
                      onChange={(e) => updateTrims({ includePlinthBoard: e.target.checked })}
                    />
                    <span>Dolicz formatkę cokołu</span>
                  </label>
                </div>
              </CollapsibleSection>

              {/* 8. Local Overrides of Gaps & Board/Edge Thicknesses */}
              <CollapsibleSection
                title="8. Lokalne nadpisania luzów i płyt"
                defaultOpen={false}
                badge={
                  selectedModule.gapOverrides || selectedModule.joineryOverrides ? (
                    <span className="badge badge-amber">Nadpisano</span>
                  ) : undefined
                }
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                    Puste pola używają ustawień globalnych projektu.
                  </span>
                  {(selectedModule.gapOverrides || selectedModule.joineryOverrides) && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() =>
                        updateMod({ gapOverrides: undefined, joineryOverrides: undefined })
                      }
                    >
                      Przywróć globalne
                    </button>
                  )}
                </div>

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Płyta korpusu</label>
                    <select
                      className="select tabular-nums"
                      value={selectedModule.joineryOverrides?.corpusThicknessMm ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateMod({
                          joineryOverrides: {
                            ...selectedModule.joineryOverrides,
                            corpusThicknessMm: raw
                              ? (Number(raw) as BoardThicknessMm)
                              : undefined,
                          },
                        });
                      }}
                    >
                      <option value="">
                        Globalna ({project.globalJoinery.corpusThicknessMm} mm)
                      </option>
                      {BOARD_THICKNESS_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t} mm
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Płyta frontu</label>
                    <select
                      className="select tabular-nums"
                      value={selectedModule.joineryOverrides?.frontThicknessMm ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateMod({
                          joineryOverrides: {
                            ...selectedModule.joineryOverrides,
                            frontThicknessMm: raw
                              ? (Number(raw) as BoardThicknessMm)
                              : undefined,
                          },
                        });
                      }}
                    >
                      <option value="">
                        Globalna ({project.globalJoinery.frontThicknessMm} mm)
                      </option>
                      {BOARD_THICKNESS_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t} mm
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ws-field">
                    <label className="field-label">Obrzeże frontu</label>
                    <select
                      className="select tabular-nums"
                      value={
                        selectedModule.joineryOverrides?.frontEdgeMm !== undefined
                          ? String(selectedModule.joineryOverrides.frontEdgeMm)
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateMod({
                          joineryOverrides: {
                            ...selectedModule.joineryOverrides,
                            frontEdgeMm:
                              raw !== '' ? (Number(raw) as EdgeThicknessMm) : undefined,
                          },
                        });
                      }}
                    >
                      <option value="">
                        Globalne ({project.globalJoinery.frontEdgeMm} mm)
                      </option>
                      {EDGE_THICKNESS_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t} mm
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Luz góra (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={15}
                      placeholder={String(project.globalGaps.marginTopMm)}
                      className="input input-num"
                      value={selectedModule.gapOverrides?.marginTopMm ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateMod({
                          gapOverrides: {
                            ...selectedModule.gapOverrides,
                            marginTopMm: raw !== '' ? clampNum(Number(raw), 0, 15) : undefined,
                          },
                        });
                      }}
                    />
                  </div>
                  <div className="ws-field">
                    <label className="field-label">Szczelina poz.</label>
                    <input
                      type="number"
                      step={0.5}
                      min={1}
                      max={15}
                      placeholder={String(project.globalGaps.gapHorizontalMm)}
                      className="input input-num"
                      value={selectedModule.gapOverrides?.gapHorizontalMm ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateMod({
                          gapOverrides: {
                            ...selectedModule.gapOverrides,
                            gapHorizontalMm:
                              raw !== '' ? clampNum(Number(raw), 1, 15) : undefined,
                          },
                        });
                      }}
                    />
                  </div>
                  <div className="ws-field">
                    <label className="field-label">Szczelina pion.</label>
                    <input
                      type="number"
                      step={0.5}
                      min={1}
                      max={15}
                      placeholder={String(project.globalGaps.gapVerticalMm)}
                      className="input input-num"
                      value={selectedModule.gapOverrides?.gapVerticalMm ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateMod({
                          gapOverrides: {
                            ...selectedModule.gapOverrides,
                            gapVerticalMm:
                              raw !== '' ? clampNum(Number(raw), 1, 15) : undefined,
                          },
                        });
                      }}
                    />
                  </div>
                </div>
              </CollapsibleSection>
            </>
          )}
        </div>
      )}

      {/* ====================================================================
         TAB 2: GLOBAL PROJECT SETTINGS (COUNTERTOP, GAPS & CORPUS JOINERY)
         ==================================================================== */}
      {activeTab === 'GLOBAL' && (
        <div className="ws-inspector-scroll">
          {/* V3: Kitchen Countertop HPL & ViyarPro Corner Joint Cutting (#65 + #67) */}
          {(() => {
            const ctCatalog = getWorkspaceCountertops();
            const ctCfg: KitchenCountertopConfig = {
              ...DEFAULT_COUNTERTOP_UI_CONFIG,
              ...(project.countertopConfig ?? {}),
            };
            const activeCtSpec =
              ctCatalog.find((c) => c.id === ctCfg.materialId) ?? ctCatalog[0];
            const insetMm = ctCfg.eurojointInsetMm ?? 10;
            const jointDir = ctCfg.jointDirection ?? 'MAIN_THROUGH';

            const updateCt = (patch: Partial<KitchenCountertopConfig>) => {
              onUpdateCountertopConfig?.(patch);
            };

            return (
              <CollapsibleSection
                title="Blat kuchenny projektu (ViyarPro HPL)"
                accent
                badge={
                  <span className="badge badge-amber tabular-nums">
                    {activeCtSpec ? `${activeCtSpec.thicknessMm} mm` : '38 mm'}
                  </span>
                }
              >
                <label className="ws-check-row">
                  <input
                    type="checkbox"
                    checked={ctCfg.enabled}
                    onChange={(e) => updateCt({ enabled: e.target.checked })}
                  />
                  <span>Włącz generowanie odcinków blatu HPL i wycięć CNC w rozkroju</span>
                </label>

                {ctCfg.enabled && (
                  <>
                    <div className="ws-field">
                      <label className="field-label">Dekor i grubość blatu (Viyar.pl)</label>
                      <div className="ws-decor-picker">
                        <span
                          className="ws-decor-swatch-lg"
                          style={{ backgroundColor: activeCtSpec?.hexColor ?? '#9E7147' }}
                        />
                        <select
                          className="select"
                          value={ctCfg.materialId}
                          onChange={(e) =>
                            updateCt({ materialId: e.target.value as CountertopMaterialId })
                          }
                        >
                          {ctCatalog.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} [{c.viyarArticleCode}]
                            </option>
                          ))}
                        </select>
                      </div>
                      {activeCtSpec && (
                        <span style={{ fontSize: '10.5px', color: 'var(--ink-muted)', marginTop: 3 }}>
                          Sztanga {activeCtSpec.slabLengthMm}×{activeCtSpec.slabDepthMm}×
                          {activeCtSpec.thicknessMm} mm ·{' '}
                          {activeCtSpec.isCompactHpl
                            ? 'Kompakt HPL 12 mm (śruby K-TOP gł. 8 mm, możliwa indukcja zlicowana)'
                            : 'Postforming HPL 38 mm (śruby ściągające L=150 gł. 22 mm)'}
                        </span>
                      )}
                    </div>

                    <div className="ws-grid-2">
                      <div className="ws-field">
                        <label className="field-label">Nawis przedni blatu</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={0}
                            max={80}
                            step={5}
                            className="input input-num"
                            value={ctCfg.frontOverhangMm}
                            onChange={(e) =>
                              updateCt({
                                frontOverhangMm: clampNum(Number(e.target.value), 0, 80),
                              })
                            }
                          />
                          <span className="ws-input-unit">mm</span>
                        </div>
                      </div>
                      <div className="ws-field">
                        <label className="field-label">Nawis wyspowy / barowy</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={0}
                            max={450}
                            step={10}
                            className="input input-num"
                            value={ctCfg.islandBarOverhangMm}
                            onChange={(e) =>
                              updateCt({
                                islandBarOverhangMm: clampNum(Number(e.target.value), 0, 450),
                              })
                            }
                          />
                          <span className="ws-input-unit">mm</span>
                        </div>
                      </div>
                    </div>

                    {/* V3 #67: Countertop Joint Cutting in ViyarPro */}
                    <div className="ws-field">
                      <label className="field-label">Docięcie łączenia blatu (ViyarPro)</label>
                      <div className="tabs" style={{ width: '100%' }}>
                        <button
                          type="button"
                          className={`tab ${
                            ctCfg.cornerJointMode === 'EUROJOINT_CNC' ? 'tab-active' : ''
                          }`}
                          style={{ flex: 1, fontSize: '10.5px', padding: '0 4px' }}
                          onClick={() => updateCt({ cornerJointMode: 'EUROJOINT_CNC' })}
                          title="Frezowany zamek Eurozłącze CNC (blat wchodzący wydłużony o głębokość zamka)"
                        >
                          Eurozłącze (+{insetMm})
                        </button>
                        <button
                          type="button"
                          className={`tab ${
                            ctCfg.cornerJointMode === 'MITER_45_CNC' ? 'tab-active' : ''
                          }`}
                          style={{ flex: 1, fontSize: '10.5px', padding: '0 4px' }}
                          onClick={() => updateCt({ cornerJointMode: 'MITER_45_CNC' })}
                          title="Zacięcie narożne 45° CNC na obu blatach ze śrubami od spodu"
                        >
                          Zacięcie 45° CNC
                        </button>
                        <button
                          type="button"
                          className={`tab ${
                            ctCfg.cornerJointMode === 'STRAIGHT_PROFILE' ? 'tab-active' : ''
                          }`}
                          style={{ flex: 1, fontSize: '10.5px', padding: '0 4px' }}
                          onClick={() => updateCt({ cornerJointMode: 'STRAIGHT_PROFILE' })}
                          title="Cięcie proste na listwę łączącą aluminiową"
                        >
                          Proste + listwa
                        </button>
                      </div>
                    </div>

                    {ctCfg.cornerJointMode === 'EUROJOINT_CNC' && (
                      <div className="ws-field">
                        <label className="field-label">
                          Głębokość zamka postformingu [mm] (naddatek blatu wchodzącego)
                        </label>
                        <div className="tabs" style={{ width: '100%' }}>
                          {[5, 10, 23].map((val) => (
                            <button
                              key={val}
                              type="button"
                              className={`tab tabular-nums ${
                                insetMm === val ? 'tab-active' : ''
                              }`}
                              style={{ flex: 1 }}
                              onClick={() => updateCt({ eurojointInsetMm: val })}
                            >
                              {val} mm{val === 10 ? ' (std.)' : ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {ctCfg.cornerJointMode !== 'MITER_45_CNC' && (
                      <div className="ws-field">
                        <label className="field-label">Blat przelotowy w narożniku L</label>
                        <div className="tabs" style={{ width: '100%' }}>
                          <button
                            type="button"
                            className={`tab ${jointDir === 'MAIN_THROUGH' ? 'tab-active' : ''}`}
                            style={{ flex: 1 }}
                            onClick={() => updateCt({ jointDirection: 'MAIN_THROUGH' })}
                          >
                            Ściana główna (0°)
                          </button>
                          <button
                            type="button"
                            className={`tab ${jointDir === 'SIDE_THROUGH' ? 'tab-active' : ''}`}
                            style={{ flex: 1 }}
                            onClick={() => updateCt({ jointDirection: 'SIDE_THROUGH' })}
                          >
                            Ramię boczne L (90°)
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CollapsibleSection>
            );
          })()}

          <CollapsibleSection title="Globalne luzy i szczeliny między frontami" accent>
            <div className="ws-grid-2">
              <div className="ws-field">
                <label className="field-label">Luz lewy od krawędzi korpusu</label>
                <div className="ws-input-unit-wrap">
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    className="input input-num"
                    value={project.globalGaps.marginLeftMm}
                    onChange={(e) =>
                      onUpdateGlobalGaps({
                        marginLeftMm: clampNum(Number(e.target.value), 0, 10),
                      })
                    }
                  />
                  <span className="ws-input-unit">mm</span>
                </div>
              </div>

              <div className="ws-field">
                <label className="field-label">Luz prawy od krawędzi korpusu</label>
                <div className="ws-input-unit-wrap">
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    className="input input-num"
                    value={project.globalGaps.marginRightMm}
                    onChange={(e) =>
                      onUpdateGlobalGaps({
                        marginRightMm: clampNum(Number(e.target.value), 0, 10),
                      })
                    }
                  />
                  <span className="ws-input-unit">mm</span>
                </div>
              </div>

              <div className="ws-field">
                <label className="field-label">Luz górny (np. pod blatem)</label>
                <div className="ws-input-unit-wrap">
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step={0.5}
                    className="input input-num"
                    value={project.globalGaps.marginTopMm}
                    onChange={(e) =>
                      onUpdateGlobalGaps({
                        marginTopMm: clampNum(Number(e.target.value), 0, 15),
                      })
                    }
                  />
                  <span className="ws-input-unit">mm</span>
                </div>
              </div>

              <div className="ws-field">
                <label className="field-label">Luz dolny korpusu</label>
                <div className="ws-input-unit-wrap">
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step={0.5}
                    className="input input-num"
                    value={project.globalGaps.marginBottomMm}
                    onChange={(e) =>
                      onUpdateGlobalGaps({
                        marginBottomMm: clampNum(Number(e.target.value), 0, 15),
                      })
                    }
                  />
                  <span className="ws-input-unit">mm</span>
                </div>
              </div>

              <div className="ws-field">
                <label className="field-label">Szczelina pozioma (szuflady/klapy)</label>
                <div className="ws-input-unit-wrap">
                  <input
                    type="number"
                    min={1}
                    max={15}
                    step={0.5}
                    className="input input-num"
                    value={project.globalGaps.gapHorizontalMm}
                    onChange={(e) =>
                      onUpdateGlobalGaps({
                        gapHorizontalMm: clampNum(Number(e.target.value), 1, 15),
                      })
                    }
                  />
                  <span className="ws-input-unit">mm</span>
                </div>
              </div>

              <div className="ws-field">
                <label className="field-label">Szczelina pionowa (drzwi 2-skrz.)</label>
                <div className="ws-input-unit-wrap">
                  <input
                    type="number"
                    min={1}
                    max={15}
                    step={0.5}
                    className="input input-num"
                    value={project.globalGaps.gapVerticalMm}
                    onChange={(e) =>
                      onUpdateGlobalGaps({
                        gapVerticalMm: clampNum(Number(e.target.value), 1, 15),
                      })
                    }
                  />
                  <span className="ws-input-unit">mm</span>
                </div>
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Konstrukcja korpusów i pleców HDF" accent>
            <div className="ws-field">
              <label className="field-label">Złożenie boków i wieńca dolnego</label>
              <div className="tabs" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`tab ${
                    project.globalJoinery.assemblyMode === 'SIDES_THROUGH' ? 'tab-active' : ''
                  }`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateGlobalJoinery({ assemblyMode: 'SIDES_THROUGH' })}
                >
                  Boki przelotowe
                </button>
                <button
                  type="button"
                  className={`tab ${
                    project.globalJoinery.assemblyMode === 'BOTTOM_THROUGH' ? 'tab-active' : ''
                  }`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateGlobalJoinery({ assemblyMode: 'BOTTOM_THROUGH' })}
                >
                  Boki stojące na wieńcu
                </button>
              </div>
            </div>

            <div className="ws-field">
              <label className="field-label">Zwieńczenie górne szafek dolnych</label>
              <div className="tabs" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`tab ${
                    project.globalJoinery.baseTopMode === 'STRETCHERS_100MM' ? 'tab-active' : ''
                  }`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateGlobalJoinery({ baseTopMode: 'STRETCHERS_100MM' })}
                >
                  2 trawersy 100 mm
                </button>
                <button
                  type="button"
                  className={`tab ${
                    project.globalJoinery.baseTopMode === 'FULL_TOP' ? 'tab-active' : ''
                  }`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateGlobalJoinery({ baseTopMode: 'FULL_TOP' })}
                >
                  Pełny wieniec górny
                </button>
              </div>
            </div>

            <div className="ws-field">
              <label className="field-label">Montaż pleców HDF</label>
              <div className="tabs" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`tab ${
                    project.globalJoinery.backMountMode === 'APPLIED' ? 'tab-active' : ''
                  }`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateGlobalJoinery({ backMountMode: 'APPLIED' })}
                >
                  Nakładane (-2 mm od kraw.)
                </button>
                <button
                  type="button"
                  className={`tab ${
                    project.globalJoinery.backMountMode === 'GROOVED' ? 'tab-active' : ''
                  }`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateGlobalJoinery({ backMountMode: 'GROOVED' })}
                >
                  Wpuszczane w nut
                </button>
              </div>
            </div>

            {project.globalJoinery.backMountMode === 'GROOVED' && (
              <div className="ws-grid-2">
                <div className="ws-field">
                  <label className="field-label">Głębokość nutu</label>
                  <div className="ws-input-unit-wrap">
                    <input
                      type="number"
                      min={4}
                      max={14}
                      className="input input-num"
                      value={project.globalJoinery.backGrooveDepthMm}
                      onChange={(e) =>
                        onUpdateGlobalJoinery({
                          backGrooveDepthMm: clampNum(Number(e.target.value), 4, 14),
                        })
                      }
                    />
                    <span className="ws-input-unit">mm</span>
                  </div>
                </div>
                <div className="ws-field">
                  <label className="field-label">Odsunięcie nutu od tyłu</label>
                  <div className="ws-input-unit-wrap">
                    <input
                      type="number"
                      min={8}
                      max={35}
                      className="input input-num"
                      value={project.globalJoinery.backGrooveSetbackMm}
                      onChange={(e) =>
                        onUpdateGlobalJoinery({
                          backGrooveSetbackMm: clampNum(Number(e.target.value), 8, 35),
                        })
                      }
                    />
                    <span className="ws-input-unit">mm</span>
                  </div>
                </div>
              </div>
            )}
          </CollapsibleSection>

          <CollapsibleSection title="Domyślne grubości płyt i obrzeży ABS/PCV">
            <div className="ws-grid-2">
              <div className="ws-field">
                <label className="field-label">Płyta korpusów</label>
                <select
                  className="select tabular-nums"
                  value={project.globalJoinery.corpusThicknessMm}
                  onChange={(e) =>
                    onUpdateGlobalJoinery({
                      corpusThicknessMm: Number(e.target.value) as BoardThicknessMm,
                    })
                  }
                >
                  {BOARD_THICKNESS_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t} mm
                    </option>
                  ))}
                </select>
              </div>

              <div className="ws-field">
                <label className="field-label">Płyta frontów</label>
                <select
                  className="select tabular-nums"
                  value={project.globalJoinery.frontThicknessMm}
                  onChange={(e) =>
                    onUpdateGlobalJoinery({
                      frontThicknessMm: Number(e.target.value) as BoardThicknessMm,
                    })
                  }
                >
                  {BOARD_THICKNESS_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t} mm
                    </option>
                  ))}
                </select>
              </div>

              <div className="ws-field">
                <label className="field-label">Plecy i dna HDF</label>
                <select
                  className="select tabular-nums"
                  value={project.globalJoinery.hdfThicknessMm}
                  onChange={(e) =>
                    onUpdateGlobalJoinery({
                      hdfThicknessMm: Number(e.target.value) as 3 | 4,
                    })
                  }
                >
                  <option value={3}>3 mm</option>
                  <option value={4}>4 mm</option>
                </select>
              </div>

              <div className="ws-field">
                <label className="field-label">Boki/dna szuflad z płyty</label>
                <select
                  className="select tabular-nums"
                  value={project.globalJoinery.drawerBoxThicknessMm}
                  onChange={(e) =>
                    onUpdateGlobalJoinery({
                      drawerBoxThicknessMm: Number(e.target.value) as 16 | 18,
                    })
                  }
                >
                  <option value={16}>16 mm</option>
                  <option value={18}>18 mm</option>
                </select>
              </div>

              <div className="ws-field">
                <label className="field-label">Obrzeże korpusów</label>
                <select
                  className="select tabular-nums"
                  value={project.globalJoinery.corpusEdgeMm}
                  onChange={(e) =>
                    onUpdateGlobalJoinery({
                      corpusEdgeMm: Number(e.target.value) as EdgeThicknessMm,
                    })
                  }
                >
                  {EDGE_THICKNESS_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t === 0 ? '0 mm (brak)' : `${t} mm`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ws-field">
                <label className="field-label">Obrzeże frontów</label>
                <select
                  className="select tabular-nums"
                  value={project.globalJoinery.frontEdgeMm}
                  onChange={(e) =>
                    onUpdateGlobalJoinery({
                      frontEdgeMm: Number(e.target.value) as EdgeThicknessMm,
                    })
                  }
                >
                  {EDGE_THICKNESS_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t === 0 ? '0 mm (np. lakier MDF)' : `${t} mm`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              style={{
                padding: '6px 8px',
                backgroundColor: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '11px',
                color: 'var(--ink-muted)',
                lineHeight: 1.4,
              }}
            >
              Reguła odejmowania okleiny: krawędzie <strong className="tabular-nums">D1, D2</strong>{' '}
              biegną wzdłuż długości (pomniejszają szerokość cięcia), a{' '}
              <strong className="tabular-nums">S1, S2</strong> biegną wzdłuż szerokości
              (pomniejszają długość cięcia).
            </div>
          </CollapsibleSection>
        </div>
      )}
    </aside>
  );
};
