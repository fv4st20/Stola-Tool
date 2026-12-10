import React, { useEffect, useMemo, useState } from 'react';
import type {
  BoardThicknessMm,
  CabinetModule,
  DecorId,
  EdgeThicknessMm,
  FrontMillingProfile,
  MaterialDecorSpec,
  StolarzProject,
  ViyarMaterialCategory,
} from '../../types/domain';
import {
  CheckCircleIcon,
  CloseIcon,
  GrainDirectionIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  ViyarSwatchIcon,
} from './Icons';
import {
  ALL_VIYAR_THICKNESS_OPTIONS,
  clampNum,
  EDGE_THICKNESS_OPTIONS,
  FRONT_MILLING_LABELS,
  getWorkspaceDecors,
  VIYAR_CATEGORY_LABELS,
} from './workspaceConstants';

export type ViyarAssignTarget =
  | 'MODULE_FRONT'
  | 'MODULE_CORPUS'
  | 'ALL_FRONTS'
  | 'ALL_CORPUS';

export interface ViyarCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: StolarzProject;
  selectedModule: CabinetModule | null;
  onAddCustomDecor: (decor: MaterialDecorSpec) => void;
  onDeleteCustomDecor: (decorId: DecorId) => void;
  onAssignDecor: (
    target: ViyarAssignTarget,
    decorId: DecorId,
    recommendedThicknessMm?: BoardThicknessMm,
    recommendedEdgeMm?: EdgeThicknessMm
  ) => void;
}

type CatalogFilterTab =
  | 'ALL'
  | 'PVC_AND_VENEER'
  | 'BOARDS_CLEAF_EGGER'
  | 'BELVISO_MDF'
  | 'AGT_FENIX'
  | 'VITRINE_GLASS'
  | 'CUSTOM';

const BRAND_OPTIONS = [
  'Egger (Viyar.pl)',
  'Kronospan (Viyar.pl)',
  'BelViso Folia PVC (Viyar.pl)',
  'BelViso Fornir (Viyar.pl)',
  'BelViso / ViyarFronts',
  'BelViso Glass (Viyar.pl)',
  'Cleaf (Viyar.pl)',
  'AGT (Viyar.pl)',
  'Swiss Krono (Viyar.pl)',
  'Inna (Viyar.pl)',
];

function matchesCatalogTab(d: MaterialDecorSpec, tab: CatalogFilterTab): boolean {
  if (d.id === 'HDF_RAW') return tab === 'ALL' || tab === 'BOARDS_CLEAF_EGGER';
  switch (tab) {
    case 'ALL':
      return true;
    case 'CUSTOM':
      return Boolean(d.isCustom);
    case 'PVC_AND_VENEER':
      return (
        d.viyarCategory === 'PVC_FOIL_BELVISO' ||
        d.viyarCategory === 'NATURAL_VENEER_BELVISO' ||
        d.frontMillingProfile === 'BELVISO_FLUTED_LAMELLA' ||
        d.frontMillingProfile === 'BELVISO_VENETO_VENEER'
      );
    case 'BOARDS_CLEAF_EGGER':
      return (
        d.viyarCategory === 'LAMINATED_BOARD' ||
        d.viyarCategory === 'HDF_BOARD' ||
        (!d.viyarCategory && !d.isGlass)
      );
    case 'BELVISO_MDF':
      return (
        d.viyarCategory === 'MDF_PAINTED_FRONT' ||
        d.viyarCategory === 'MDF_MILLED_FRONT'
      );
    case 'AGT_FENIX':
      return (
        d.viyarCategory === 'ACRYLIC_AGT_FRONT' ||
        d.viyarCategory === 'COMPACT_FENIX' ||
        Boolean(d.brand?.toLowerCase().includes('agt')) ||
        Boolean(d.brand?.toLowerCase().includes('fenix'))
      );
    case 'VITRINE_GLASS':
      return (
        d.viyarCategory === 'BELVISO_ALU_GLASS' ||
        d.viyarCategory === 'GLASS_MIRROR' ||
        Boolean(d.isGlass)
      );
  }
}

export const ViyarCatalogModal: React.FC<ViyarCatalogModalProps> = ({
  isOpen,
  onClose,
  project,
  selectedModule,
  onAddCustomDecor,
  onDeleteCustomDecor,
  onAssignDecor,
}) => {
  const [filterTab, setFilterTab] = useState<CatalogFilterTab>('ALL');
  const [search, setSearch] = useState<string>('');
  const [showCreator, setShowCreator] = useState<boolean>(false);
  const [lastReceipt, setLastReceipt] = useState<string | null>(null);

  // Custom creator form fields
  const [newName, setNewName] = useState<string>('');
  const [newBrand, setNewBrand] = useState<string>('Egger (Viyar.pl)');
  const [newCategory, setNewCategory] = useState<ViyarMaterialCategory>('LAMINATED_BOARD');
  const [newArticleCode, setNewArticleCode] = useState<string>('');
  const [newEdgeCode, setNewEdgeCode] = useState<string>('');
  const [newThickness, setNewThickness] = useState<BoardThicknessMm>(18);
  const [newSheetLen, setNewSheetLen] = useState<number>(2800);
  const [newSheetWid, setNewSheetWid] = useState<number>(2070);
  const [newRecEdge, setNewRecEdge] = useState<EdgeThicknessMm>(2);
  const [newMilling, setNewMilling] = useState<FrontMillingProfile>('FLAT');
  const [newHex, setNewHex] = useState<string>('#C8BEB4');
  const [newHasGrain, setNewHasGrain] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!lastReceipt) return;
    const t = window.setTimeout(() => setLastReceipt(null), 3500);
    return () => window.clearTimeout(t);
  }, [lastReceipt]);

  const allDecors = useMemo(
    () => getWorkspaceDecors(project.customDecors),
    [project.customDecors]
  );

  const filteredDecors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDecors.filter((d) => {
      if (!matchesCatalogTab(d, filterTab)) return false;
      if (q) {
        const hay = `${d.name} ${d.brand ?? ''} ${d.viyarArticleCode ?? ''} ${
          d.viyarEdgeArticleCode ?? ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allDecors, filterTab, search]);

  if (!isOpen) return null;

  const activeTargetModule = selectedModule ?? project.modules[0] ?? null;

  const handleAssign = (target: ViyarAssignTarget, d: MaterialDecorSpec, label: string) => {
    const recTh =
      d.defaultThicknessMm && d.defaultThicknessMm >= 16 ? d.defaultThicknessMm : undefined;
    onAssignDecor(target, d.id, recTh, d.recommendedEdgeMm);
    setLastReceipt(`${label}: ${d.name}${d.viyarArticleCode ? ` (art. ${d.viyarArticleCode})` : ''}`);
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setFormError('Podaj nazwę płyty lub frontu z oferty Viyar.pl.');
      return;
    }
    setFormError(null);

    const slug = trimmedName
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 24);
    const id: DecorId = `CUSTOM_VIYAR_${slug || 'MAT'}_${Date.now().toString(36).toUpperCase()}`;

    const spec: MaterialDecorSpec = {
      id,
      name: trimmedName,
      brand: newBrand,
      viyarCategory: newCategory,
      viyarArticleCode: newArticleCode.trim() || `VYR-${Date.now().toString().slice(-5)}`,
      viyarEdgeArticleCode:
        newEdgeCode.trim() ||
        (newRecEdge === 0 ? 'Bez obrzeża (0 mm)' : `ABS ${newThickness + 4}×${newRecEdge}`),
      defaultThicknessMm: newThickness,
      sheetLengthMm: clampNum(Math.round(newSheetLen), 600, 4200),
      sheetWidthMm: clampNum(Math.round(newSheetWid), 400, 2500),
      recommendedEdgeMm: newRecEdge,
      frontMillingProfile: newMilling,
      hexColor: /^#[0-9A-Fa-f]{6}$/.test(newHex) ? newHex : '#C8BEB4',
      hasWoodGrain: newHasGrain,
      isGlass: newCategory === 'GLASS_MIRROR',
      isCustom: true,
    };

    onAddCustomDecor(spec);
    setNewName('');
    setNewArticleCode('');
    setNewEdgeCode('');
    setFilterTab('CUSTOM');
    setLastReceipt(`Dodano własny materiał Viyar: ${spec.name} (art. ${spec.viyarArticleCode})`);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Katalog płyt, obrzeży i frontów Viyar.pl"
    >
      <div className="modal-dialog ws-modal-wide" style={{ height: 'min(820px, calc(100vh - 36px))' }}>
        {/* Header */}
        <div className="cad-pane-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ViyarSwatchIcon size={16} />
            <span style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>
              Katalog płyt, obrzeży i frontów Viyar Polska (viyar.pl)
            </span>
            <span className="badge tabular-nums">{allDecors.length} poz.</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className={`btn btn-sm ${showCreator ? 'btn-amber-outline' : 'btn-primary'}`}
              onClick={() => setShowCreator((v) => !v)}
            >
              <PlusIcon size={13} />
              <span>{showCreator ? 'Ukryj kreator' : 'Dodaj własną płytę / front z Viyar.pl'}</span>
            </button>
            <kbd>Esc</kbd>
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-icon"
              aria-label="Zamknij katalog Viyar"
              onClick={onClose}
            >
              <CloseIcon size={14} />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div
          className="cad-pane-header"
          style={{ backgroundColor: 'var(--bg-surface)', flexWrap: 'wrap' }}
        >
          <div className="tabs" role="tablist" aria-label="Kategorie materiałów Viyar">
            {(
              [
                { id: 'ALL', label: 'Wszystkie' },
                { id: 'PVC_AND_VENEER', label: 'Fronty w okleinie (PVC / Fornir)' },
                { id: 'BOARDS_CLEAF_EGGER', label: 'Płyty Cleaf / Egger' },
                { id: 'BELVISO_MDF', label: 'BelViso Lakier / Frez' },
                { id: 'AGT_FENIX', label: 'AGT / Fenix' },
                { id: 'VITRINE_GLASS', label: 'Witryny Glass' },
                {
                  id: 'CUSTOM',
                  label: `Własne (${(project.customDecors ?? []).length})`,
                },
              ] as Array<{ id: CatalogFilterTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filterTab === t.id}
                className={`tab ${filterTab === t.id ? 'tab-active' : ''}`}
                onClick={() => setFilterTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="ws-search-box" style={{ width: 250 }}>
            <SearchIcon size={13} />
            <input
              type="text"
              className="input"
              placeholder="Szukaj kodu Viyar, Egger, BelViso..."
              aria-label="Szukaj w katalogu Viyar"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="ws-icon-action"
                style={{ position: 'absolute', right: 3, width: 20, height: 20 }}
                onClick={() => setSearch('')}
              >
                <CloseIcon size={11} />
              </button>
            )}
          </div>
        </div>

        {/* Main Content: Catalog Grid + Optional Custom Material Creator Sidebar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: showCreator ? 'minmax(0, 1fr) 360px' : '1fr',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {/* Cards Grid */}
          <div className="ws-viyar-grid">
            {filteredDecors.length === 0 ? (
              <div className="ws-empty-state" style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                  Brak materiałów w wybranym filtrze
                </div>
                <div style={{ fontSize: 'var(--text-xs)' }}>
                  Kliknij przycisk „Dodaj własną płytę / front z Viyar.pl”, aby dopisać dowolny artykuł ze strony viyar.pl.
                </div>
              </div>
            ) : (
              filteredDecors.map((d) => {
                const sheetL = d.sheetLengthMm ?? 2800;
                const sheetW = d.sheetWidthMm ?? 2070;
                const th = d.defaultThicknessMm ?? 18;
                const recEdge = d.recommendedEdgeMm ?? (d.isGlass ? 0 : 2);
                const milling = d.frontMillingProfile;

                return (
                  <article key={d.id} className="ws-viyar-card">
                    <div
                      className={`ws-viyar-swatch-banner ${
                        d.hasWoodGrain ? 'ws-viyar-grain-overlay' : ''
                      }`}
                      style={{
                        backgroundColor: d.hexColor,
                        backgroundImage:
                          milling === 'BELVISO_FLUTED_LAMELLA'
                            ? 'repeating-linear-gradient(90deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 3px, rgba(255,255,255,0.12) 3px, rgba(255,255,255,0.12) 7px)'
                            : d.isReflective
                            ? 'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(145,168,190,0.25) 50%, rgba(255,255,255,0.4) 100%)'
                            : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                        <span className="ws-viyar-sku-pill">
                          art. {d.viyarArticleCode ?? d.id}
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: '3px',
                          flexWrap: 'nowrap',
                          justifyContent: 'flex-end',
                          overflow: 'hidden',
                        }}
                      >
                        {milling && milling !== 'FLAT' && (
                          <span
                            className="ws-viyar-sku-pill"
                            style={{ color: '#38BDF8', borderColor: 'rgba(56,189,248,0.45)' }}
                          >
                            {milling === 'BELVISO_JPULL'
                              ? 'J-Pull'
                              : milling === 'BELVISO_SHAKER_FRAME'
                              ? 'Ramiak'
                              : milling === 'BELVISO_FLUTED_LAMELLA'
                              ? 'Ryflowany'
                              : milling === 'BELVISO_VENETO_VENEER'
                              ? 'Fornir'
                              : milling === 'BELVISO_ALU_GLASS_FRAME'
                              ? 'Ramka Alu'
                              : 'Mikroramka'}
                          </span>
                        )}
                        {d.viyarCategory === 'PVC_FOIL_BELVISO' && (
                          <span
                            className="ws-viyar-sku-pill"
                            style={{ color: '#2EA073', borderColor: 'rgba(46,160,115,0.45)' }}
                          >
                            PVC 0 mm
                          </span>
                        )}
                        {d.viyarCategory === 'NATURAL_VENEER_BELVISO' &&
                          milling !== 'BELVISO_VENETO_VENEER' && (
                            <span
                              className="ws-viyar-sku-pill"
                              style={{ color: '#E59934', borderColor: 'rgba(229,153,52,0.45)' }}
                            >
                              Fornir
                            </span>
                          )}
                        {d.hasWoodGrain && (
                          <span
                            className="ws-viyar-sku-pill"
                            style={{ color: 'var(--ink-primary)', borderColor: 'var(--border-strong)' }}
                            title="Materiał ze słojem kierunkowym"
                          >
                            <GrainDirectionIcon mode="LENGTH" size={10} /> Słój
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 600,
                            color: 'var(--accent)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.03em',
                          }}
                        >
                          {d.brand ?? 'Katalog standardowy'}
                        </div>
                        <div
                          style={{
                            fontSize: 'var(--text-sm)',
                            fontWeight: 600,
                            color: 'var(--ink-primary)',
                            lineHeight: 1.3,
                          }}
                        >
                          {d.name}
                        </div>
                      </div>

                      {d.isCustom && (
                        <button
                          type="button"
                          className="ws-icon-action ws-icon-action-danger"
                          title="Usuń własny materiał Viyar"
                          onClick={() => onDeleteCustomDecor(d.id)}
                        >
                          <TrashIcon size={13} />
                        </button>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '4px',
                        fontSize: '10.5px',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      <span className="badge tabular-nums">
                        Arkusz {sheetL}×{sheetW}
                      </span>
                      <span className="badge tabular-nums">{th} mm</span>
                      <span className="badge tabular-nums">
                        Obrzeże {recEdge === 0 ? '0 (lakier)' : `${recEdge} mm`}
                      </span>
                    </div>

                    {d.viyarEdgeArticleCode && (
                      <div
                        style={{
                          fontSize: '11px',
                          color: 'var(--ink-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={`Obrzeże Viyar: ${d.viyarEdgeArticleCode}`}
                      >
                        Obrzeże: <span className="tabular-nums">{d.viyarEdgeArticleCode}</span>
                      </div>
                    )}

                    {/* 1-Click Assign Buttons */}
                    <div
                      className="ws-grid-2"
                      style={{ marginTop: 'auto', paddingTop: '4px', gap: '4px' }}
                    >
                      <button
                        type="button"
                        className="btn btn-sm btn-amber-outline"
                        disabled={!activeTargetModule}
                        title={
                          activeTargetModule
                            ? `Przypisz na fronty szafki ${activeTargetModule.code}`
                            : 'Brak szafek w projekcie'
                        }
                        onClick={() =>
                          handleAssign(
                            'MODULE_FRONT',
                            d,
                            `Front ${activeTargetModule?.code ?? ''}`
                          )
                        }
                      >
                        Na front {activeTargetModule ? activeTargetModule.code : 'szafki'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        disabled={!activeTargetModule || Boolean(d.isGlass)}
                        title={
                          activeTargetModule
                            ? `Przypisz na korpus szafki ${activeTargetModule.code}`
                            : 'Brak szafek w projekcie'
                        }
                        onClick={() =>
                          handleAssign(
                            'MODULE_CORPUS',
                            d,
                            `Korpus ${activeTargetModule?.code ?? ''}`
                          )
                        }
                      >
                        Na korpus {activeTargetModule ? activeTargetModule.code : 'szafki'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        disabled={project.modules.length === 0}
                        onClick={() => handleAssign('ALL_FRONTS', d, 'Wszystkie fronty')}
                      >
                        Na wszystkie fronty
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        disabled={project.modules.length === 0 || Boolean(d.isGlass)}
                        onClick={() => handleAssign('ALL_CORPUS', d, 'Wszystkie korpusy')}
                      >
                        Na wszystkie korpusy
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Right Creator Panel: Add Custom Board / Front from Viyar.pl */}
          {showCreator && (
            <form
              className="ws-modal-sidebar-scroll"
              style={{ borderLeft: '1px solid var(--border-strong)' }}
              onSubmit={handleCreateCustom}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="section-title" style={{ color: 'var(--accent)' }}>
                  Nowa płyta / front z Viyar.pl
                </span>
              </div>

              {formError && (
                <div className="ws-warning-box ws-warning-box-error">
                  <div className="ws-warning-msg">{formError}</div>
                </div>
              )}

              <div className="ws-field">
                <label className="field-label">Nazwa płyty lub frontu</label>
                <input
                  type="text"
                  className="input"
                  placeholder="np. Egger U708 ST9 Jasnoszary"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div className="ws-grid-2">
                <div className="ws-field">
                  <label className="field-label">Marka / producent</label>
                  <select
                    className="select"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                  >
                    {BRAND_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ws-field">
                  <label className="field-label">Kategoria Viyar</label>
                  <select
                    className="select"
                    value={newCategory}
                    onChange={(e) => {
                      const cat = e.target.value as ViyarMaterialCategory;
                      setNewCategory(cat);
                      if (cat === 'MDF_PAINTED_FRONT' || cat === 'MDF_MILLED_FRONT') {
                        setNewThickness(19);
                        setNewRecEdge(0);
                        setNewSheetLen(2750);
                        setNewSheetWid(1830);
                      } else if (cat === 'PVC_FOIL_BELVISO') {
                        setNewThickness(19);
                        setNewRecEdge(0);
                        setNewSheetLen(2750);
                        setNewSheetWid(1220);
                      } else if (cat === 'NATURAL_VENEER_BELVISO') {
                        setNewThickness(19);
                        setNewRecEdge(1);
                        setNewSheetLen(2800);
                        setNewSheetWid(2070);
                        setNewMilling('BELVISO_VENETO_VENEER');
                        setNewHasGrain(true);
                      } else if (cat === 'BELVISO_ALU_GLASS') {
                        setNewThickness(19);
                        setNewRecEdge(0);
                        setNewSheetLen(2550);
                        setNewSheetWid(1605);
                        setNewMilling('BELVISO_ALU_GLASS_FRAME');
                      } else if (cat === 'HPL_COUNTERTOP') {
                        setNewThickness(36);
                        setNewRecEdge(1);
                        setNewSheetLen(4100);
                        setNewSheetWid(600);
                      } else if (cat === 'ACRYLIC_AGT_FRONT') {
                        setNewThickness(18);
                        setNewRecEdge(1);
                        setNewSheetLen(2750);
                        setNewSheetWid(1220);
                      } else if (cat === 'COMPACT_FENIX') {
                        setNewThickness(18);
                        setNewRecEdge(1);
                        setNewSheetLen(3050);
                        setNewSheetWid(1300);
                      }
                    }}
                  >
                    {(Object.keys(VIYAR_CATEGORY_LABELS) as ViyarMaterialCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {VIYAR_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ws-grid-2">
                <div className="ws-field">
                  <label className="field-label">Kod artykułu Viyar (art.)</label>
                  <input
                    type="text"
                    className="input tabular-nums"
                    placeholder="np. 84355 lub U708 ST9"
                    value={newArticleCode}
                    onChange={(e) => setNewArticleCode(e.target.value)}
                  />
                </div>
                <div className="ws-field">
                  <label className="field-label">Kod obrzeża Viyar</label>
                  <input
                    type="text"
                    className="input tabular-nums"
                    placeholder="np. 91360 ABS 23×2.0"
                    value={newEdgeCode}
                    onChange={(e) => setNewEdgeCode(e.target.value)}
                  />
                </div>
              </div>

              <div className="ws-grid-2">
                <div className="ws-field">
                  <label className="field-label">Grubość płyty</label>
                  <select
                    className="select tabular-nums"
                    value={newThickness}
                    onChange={(e) => setNewThickness(Number(e.target.value) as BoardThicknessMm)}
                  >
                    {ALL_VIYAR_THICKNESS_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t} mm
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ws-field">
                  <label className="field-label">Zalecane obrzeże</label>
                  <select
                    className="select tabular-nums"
                    value={newRecEdge}
                    onChange={(e) => setNewRecEdge(Number(e.target.value) as EdgeThicknessMm)}
                  >
                    {EDGE_THICKNESS_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t === 0 ? '0 mm (brak / lakier)' : `${t} mm`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ws-field">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 4,
                  }}
                >
                  <label className="field-label" style={{ margin: 0 }}>
                    Format arkusza (Dł. × Szer.)
                  </label>
                  <div style={{ display: 'flex', gap: '3px' }}>
                    {[
                      [2800, 2070],
                      [2750, 1830],
                      [2750, 1220],
                    ].map(([l, w]) => (
                      <button
                        key={`${l}x${w}`}
                        type="button"
                        className="btn btn-sm btn-ghost tabular-nums"
                        style={{ height: 19, padding: '0 4px', fontSize: '10px' }}
                        onClick={() => {
                          setNewSheetLen(l);
                          setNewSheetWid(w);
                        }}
                      >
                        {l}×{w}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ws-grid-2">
                  <div className="ws-input-unit-wrap">
                    <input
                      type="number"
                      min={600}
                      max={4200}
                      className="input input-num"
                      value={newSheetLen}
                      onChange={(e) => setNewSheetLen(Number(e.target.value))}
                    />
                    <span className="ws-input-unit">mm</span>
                  </div>
                  <div className="ws-input-unit-wrap">
                    <input
                      type="number"
                      min={400}
                      max={2500}
                      className="input input-num"
                      value={newSheetWid}
                      onChange={(e) => setNewSheetWid(Number(e.target.value))}
                    />
                    <span className="ws-input-unit">mm</span>
                  </div>
                </div>
              </div>

              <div className="ws-field">
                <label className="field-label">Profil frezowania frontu</label>
                <select
                  className="select"
                  value={newMilling}
                  onChange={(e) => setNewMilling(e.target.value as FrontMillingProfile)}
                >
                  {(Object.keys(FRONT_MILLING_LABELS) as FrontMillingProfile[]).map((fp) => (
                    <option key={fp} value={fp}>
                      {FRONT_MILLING_LABELS[fp]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ws-grid-2" style={{ alignItems: 'end' }}>
                <div className="ws-field">
                  <label className="field-label">Kolor podglądu 3D (HEX)</label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(newHex) ? newHex : '#C8BEB4'}
                      onChange={(e) => setNewHex(e.target.value)}
                      style={{
                        width: 32,
                        height: 28,
                        padding: 0,
                        border: '1px solid var(--border-strong)',
                        borderRadius: 'var(--radius-sm)',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                    <input
                      type="text"
                      className="input tabular-nums"
                      value={newHex}
                      onChange={(e) => setNewHex(e.target.value)}
                    />
                  </div>
                </div>

                <label className="ws-check-row" style={{ height: 28 }}>
                  <input
                    type="checkbox"
                    checked={newHasGrain}
                    onChange={(e) => setNewHasGrain(e.target.checked)}
                  />
                  <span>Usłojenie drewna</span>
                </label>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <PlusIcon size={14} />
                <span>Zapisz materiał w katalogu Viyar</span>
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="ws-modal-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
            {lastReceipt ? (
              <span className="badge badge-ok">
                <CheckCircleIcon size={12} />
                <span>{lastReceipt}</span>
              </span>
            ) : (
              <span style={{ color: 'var(--ink-muted)', fontSize: '11.5px' }}>
                Aktywna szafka docelowa:{' '}
                <strong style={{ color: 'var(--ink-primary)' }}>
                  {activeTargetModule
                    ? `${activeTargetModule.code} (${activeTargetModule.name})`
                    : 'Brak szafek'}
                </strong>
              </span>
            )}
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Zamknij katalog
          </button>
        </div>
      </div>
    </div>
  );
};
