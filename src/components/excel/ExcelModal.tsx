import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CabinetModule,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  DEFAULT_EXCEL_EXPORT_OPTIONS,
  type ExcelExportOptions,
  generateProjectWorkbookBuffer,
  generateSupplierCsvString,
  getExcelExportPreview,
  SUPPLIER_PROFILES,
} from '../../excel/excelExporter';
import {
  autoGuessColumnMapping,
  type ExternalColumnMapping,
  mapRawRowsToCabinetModules,
  MODULE_KIND_LABELS_PL,
  type ParsedExcelImportPayload,
  parseProjectOrRawSheetFromBuffer,
} from '../../excel/excelImporter';
import {
  formatEdgeForSupplier,
  formatGrainForSupplier,
  resolveSupplierPrimaryDimensions,
} from '../../excel/supplierProfiles';
import './ExcelModal.css';

export interface ExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: StolarzProject;
  calculation: ProjectCalculationResult;
  onImportProject: (project: StolarzProject) => void;
  onImportModulesAppend: (modules: CabinetModule[]) => void;
}

interface ElectronFileBridgeLike {
  saveBinaryFile?: (
    options: {
      title?: string;
      defaultPath?: string;
      data: Uint8Array;
      filters?: { name: string; extensions: string[] }[];
    }
  ) => Promise<{ canceled?: boolean; saved?: boolean; filePath?: string }>;
  openBinaryFile?: (options?: {
    title?: string;
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<{
    canceled?: boolean;
    fileName?: string;
    filePath?: string;
    data?: Uint8Array;
    buffer?: Uint8Array;
  }>;
}

type ModalTab = 'EXPORT' | 'IMPORT';

interface StatusReceipt {
  tone: 'OK' | 'ERROR';
  message: string;
}

function getElectronBridge(): ElectronFileBridgeLike | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { electronAPI?: ElectronFileBridgeLike }).electronAPI;
}

/* ==========================================================================
   Monochrome Technical SVG Icons (1.5px stroke, 16x16 optical box, zero emojis)
   ========================================================================== */

const SheetIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect
      x="2"
      y="2"
      width="12"
      height="12"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path d="M2 6H14M6 6V14" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

const DownloadIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 2.5V10.5M8 10.5L5 7.5M8 10.5L11 7.5M2.5 13H13.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const UploadIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path
      d="M10 13.5V4.5M10 4.5L6.5 8M10 4.5L13.5 8M3.5 15.5H16.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CheckIcon: React.FC = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3 8.5L6.2 11.7L13 4.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ExcelModal: React.FC<ExcelModalProps> = ({
  isOpen,
  onClose,
  project,
  calculation,
  onImportProject,
  onImportModulesAppend,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('EXPORT');

  // Stan eksportu
  const [supplierProfile, setSupplierProfile] = useState<ExcelExportOptions['supplierProfile']>(
    DEFAULT_EXCEL_EXPORT_OPTIONS.supplierProfile
  );
  const [supplierDimMode, setSupplierDimMode] = useState<'CUT' | 'FINISHED'>(
    project.dimensionDisplayMode === 'FINISHED' ? 'FINISHED' : 'CUT'
  );
  const [wastePercentText, setWastePercentText] = useState<string>('18');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportReceipt, setExportReceipt] = useState<StatusReceipt | null>(null);

  // Stan importu
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [isParsingImport, setIsParsingImport] = useState<boolean>(false);
  const [loadedFileName, setLoadedFileName] = useState<string>('');
  const [parsedPayload, setParsedPayload] = useState<ParsedExcelImportPayload | null>(null);
  const [columnMapping, setColumnMapping] = useState<ExternalColumnMapping>({
    widthMmCol: '',
    heightMmCol: '',
  });
  const [importReceipt, setImportReceipt] = useState<StatusReceipt | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const numericWastePercent = useMemo(() => {
    const parsed = Number(wastePercentText.replace(',', '.'));
    if (!Number.isFinite(parsed)) return 18;
    return Math.min(80, Math.max(0, parsed));
  }, [wastePercentText]);

  const exportOptions: ExcelExportOptions = useMemo(
    () => ({
      dimensionMode: supplierDimMode,
      supplierProfile,
      wasteFactorPercent: numericWastePercent,
    }),
    [supplierDimMode, supplierProfile, numericWastePercent]
  );

  const exportPreview = useMemo(
    () => getExcelExportPreview(project, calculation, exportOptions),
    [project, calculation, exportOptions]
  );

  const existingRightmostEdges = useMemo(() => {
    let maxBaseX = 0;
    let maxWallX = 0;
    for (const m of project.modules) {
      const right = m.xMm + m.widthMm;
      if (m.yMm > 400) {
        if (right > maxWallX) maxWallX = right;
      } else {
        if (right > maxBaseX) maxBaseX = right;
      }
    }
    return { maxBaseX, maxWallX };
  }, [project.modules]);

  const mappedImportResult = useMemo(() => {
    if (!parsedPayload || parsedPayload.kind !== 'RAW_TABLE') {
      return null;
    }
    return mapRawRowsToCabinetModules(parsedPayload.rows, columnMapping, {
      existingModuleCount: project.modules.length,
      startingXBaseMm: existingRightmostEdges.maxBaseX,
      startingXWallMm: existingRightmostEdges.maxWallX,
    });
  }, [parsedPayload, columnMapping, project.modules.length, existingRightmostEdges]);

  const handleExportSave = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportReceipt(null);

    try {
      const isWorkbook = exportOptions.supplierProfile === 'FULL_WORKBOOK';
      const fileName = exportPreview.suggestedFileName;
      let binaryBytes: Uint8Array;
      let mimeType: string;

      if (isWorkbook) {
        binaryBytes = await generateProjectWorkbookBuffer(project, calculation, exportOptions);
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      } else {
        const csvString = generateSupplierCsvString(calculation, exportOptions);
        binaryBytes = new TextEncoder().encode(csvString);
        mimeType = 'text/csv;charset=utf-8';
      }

      const bridge = getElectronBridge();
      if (bridge?.saveBinaryFile) {
        const filters = isWorkbook
          ? [{ name: 'Skoroszyt Excel (.xlsx)', extensions: ['xlsx'] }]
          : [{ name: 'Arkusz CSV hurtowni (.csv)', extensions: ['csv'] }];

        const saveRes = await bridge.saveBinaryFile({
          title: isWorkbook
            ? 'Zapisz pełny skoroszyt zamówienia (.xlsx)'
            : 'Zapisz plik CSV dla hurtowni / optymalizatora',
          defaultPath: fileName,
          data: binaryBytes,
          filters,
        });

        if (saveRes?.canceled) {
          setIsExporting(false);
          return;
        }

        setExportReceipt({
          tone: 'OK',
          message: `Zapisano plik zamówienia: ${saveRes?.filePath || fileName} (${calculation.parts.length} pozycji rozkroju).`,
        });
      } else {
        // Bezpieczny fallback dla przeglądarki (Vite dev preview)
        const copyBuf = new Uint8Array(binaryBytes.byteLength);
        copyBuf.set(binaryBytes);
        const blob = new Blob([copyBuf], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);

        setExportReceipt({
          tone: 'OK',
          message: `Pobrano plik zamówienia: ${fileName} (${calculation.parts.length} pozycji rozkroju).`,
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Nieznany błąd zapisu';
      setExportReceipt({
        tone: 'ERROR',
        message: `Nie udało się zapisać pliku zamówienia: ${detail}. Sprawdź uprawnienia do katalogu docelowego i ponów próbę.`,
      });
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, exportOptions, exportPreview.suggestedFileName, project, calculation]);

  const ingestBinaryFile = useCallback(async (bytes: ArrayBuffer | Uint8Array, name: string) => {
    setIsParsingImport(true);
    setImportReceipt(null);

    try {
      const parsed = await parseProjectOrRawSheetFromBuffer(bytes, name);
      setLoadedFileName(name);
      setParsedPayload(parsed);

      if (parsed.kind === 'RAW_TABLE') {
        if (parsed.headers.length === 0 || parsed.rows.length === 0) {
          setImportReceipt({
            tone: 'ERROR',
            message: `Plik „${name}” nie zawiera wierszy danych ani nagłówków kolumn. Wybierz arkusz zawierający tabelę wymiarów.`,
          });
        } else {
          setColumnMapping(autoGuessColumnMapping(parsed.headers));
        }
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Nieobsługiwana struktura arkusza';
      setImportReceipt({
        tone: 'ERROR',
        message: `Nie udało się odczytać pliku „${name}”: ${detail}. Użyj nieszyfrowanego pliku .xlsx lub .csv (UTF-8).`,
      });
    } finally {
      setIsParsingImport(false);
    }
  }, []);

  const handleOpenDiskDialog = useCallback(async () => {
    const bridge = getElectronBridge();
    if (bridge?.openBinaryFile) {
      const res = await bridge.openBinaryFile({
        title: 'Wybierz arkusz zamówienia lub projekt (.xlsx, .csv)',
        filters: [
          { name: 'Arkusze Excel i CSV (.xlsx, .csv, .tsv)', extensions: ['xlsx', 'csv', 'tsv', 'json'] },
          { name: 'Wszystkie pliki', extensions: ['*'] },
        ],
      });
      if (res && !res.canceled) {
        const buf = res.data ?? res.buffer;
        if (buf) {
          await ingestBinaryFile(buf, res.fileName || 'import.xlsx');
        }
      }
      return;
    }

    fileInputRef.current?.click();
  }, [ingestBinaryFile]);

  const handleBrowserFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const buf = await file.arrayBuffer();
      await ingestBinaryFile(buf, file.name);
    },
    [ingestBinaryFile]
  );

  const handleDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingOver(false);

      const file = e.dataTransfer.files?.[0];
      if (!file) return;
      const buf = await file.arrayBuffer();
      await ingestBinaryFile(buf, file.name);
    },
    [ingestBinaryFile]
  );

  const handleConfirmFullProjectRestore = useCallback(() => {
    if (!parsedPayload || parsedPayload.kind !== 'FULL_PROJECT') return;
    onImportProject(parsedPayload.project);
    setImportReceipt({
      tone: 'OK',
      message: `Wczytano projekt „${parsedPayload.project.name}” (${parsedPayload.project.modules.length} modułów).`,
    });
    onClose();
  }, [parsedPayload, onImportProject, onClose]);

  const handleConfirmAppendModules = useCallback(() => {
    if (parsedPayload?.kind === 'FULL_PROJECT') {
      onImportModulesAppend(parsedPayload.project.modules);
      onClose();
      return;
    }
    if (!mappedImportResult || mappedImportResult.modules.length === 0) return;
    onImportModulesAppend(mappedImportResult.modules);
    onClose();
  }, [parsedPayload, mappedImportResult, onImportModulesAppend, onClose]);

  // Obsługa klawiatury: Esc zamyka okno, Ctrl+Enter wykonuje główną akcję aktywnej zakładki
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
        ev.preventDefault();
        if (activeTab === 'EXPORT') {
          void handleExportSave();
        } else if (parsedPayload?.kind === 'FULL_PROJECT') {
          handleConfirmFullProjectRestore();
        } else if (mappedImportResult && mappedImportResult.modules.length > 0) {
          handleConfirmAppendModules();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    onClose,
    activeTab,
    handleExportSave,
    parsedPayload,
    mappedImportResult,
    handleConfirmFullProjectRestore,
    handleConfirmAppendModules,
  ]);

  if (!isOpen) return null;

  const sampleSupplierParts = calculation.parts.slice(0, 6);
  const activeProfileMeta =
    SUPPLIER_PROFILES.find((p) => p.id === supplierProfile) ?? SUPPLIER_PROFILES[0];

  const exportPrimaryLabel =
    supplierProfile === 'FULL_WORKBOOK'
      ? 'Zapisz skoroszyt zamówienia (.xlsx)'
      : supplierProfile === 'EROZRYS_CSV'
        ? 'Zapisz arkusz e-Rozrys (.csv)'
        : 'Zapisz plik CutRite (.csv)';

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="excel-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="excel-modal-heading"
      >
        {/* Pasek tytułowy */}
        <div className="excel-modal-header">
          <div className="excel-modal-title-group">
            <h2 id="excel-modal-heading" className="excel-modal-title">
              <SheetIcon />
              <span>Wymiana danych Excel i arkuszy rozkroju (.xlsx / .csv)</span>
            </h2>
            <p className="excel-modal-subtitle">
              Projekt: <strong>{project.name}</strong> · Moduły:{' '}
              <span className="tabular-nums">{project.modules.length}</span> · Formatki łącznie:{' '}
              <span className="tabular-nums">{calculation.totals.totalPartsQty}</span> szt.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Zamknij okno wymiany Excel"
          >
            <span>Zamknij</span>
            <kbd className="kbd">Esc</kbd>
          </button>
        </div>

        {/* Kalibracyjna podziałka milimetrowa CAD */}
        <div className="excel-ruler-strip" aria-hidden="true">
          <span className="excel-ruler-label">0 mm</span>
          <span className="excel-ruler-label">500</span>
          <span className="excel-ruler-label">1000</span>
          <span className="excel-ruler-label">1500</span>
          <span className="excel-ruler-label">2070</span>
          <span className="excel-ruler-label">2800 mm</span>
        </div>

        {/* Pasek zakładek */}
        <div className="excel-modal-toolbar">
          <div className="tabs" role="tablist" aria-label="Tryb wymiany danych Excel">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'EXPORT'}
              className={`tab ${activeTab === 'EXPORT' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('EXPORT')}
            >
              Eksport zamówienia (.xlsx / .csv)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'IMPORT'}
              className={`tab ${activeTab === 'IMPORT' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('IMPORT')}
            >
              Import z Excela (.xlsx / .csv)
            </button>
          </div>

          {activeTab === 'EXPORT' ? (
            <span className="badge badge-amber tabular-nums">
              Szacowane płyty 2800×2070: {exportPreview.estimatedBoardsTotal} szt.
            </span>
          ) : (
            <div className="excel-step-strip">
              <span
                className={`excel-step-item ${
                  !parsedPayload ? 'excel-step-item-active' : 'excel-step-item-done'
                }`}
              >
                1. Wybór pliku
              </span>
              <span>·</span>
              <span
                className={`excel-step-item ${
                  parsedPayload?.kind === 'RAW_TABLE'
                    ? 'excel-step-item-active'
                    : parsedPayload?.kind === 'FULL_PROJECT'
                      ? 'excel-step-item-done'
                      : ''
                }`}
              >
                2. Mapowanie kolumn
              </span>
              <span>·</span>
              <span
                className={`excel-step-item ${
                  parsedPayload?.kind === 'FULL_PROJECT' ||
                  (mappedImportResult && mappedImportResult.modules.length > 0)
                    ? 'excel-step-item-active'
                    : ''
                }`}
              >
                3. Wczytanie do sceny 3D
              </span>
            </div>
          )}
        </div>

        {/* Zawartość główna */}
        <div className="excel-modal-body">
          {activeTab === 'EXPORT' ? (
            <>
              {/* Wybór formatu docelowego */}
              <div>
                <span className="field-label">Format wyjściowy dla warsztatu lub hurtowni</span>
                <div className="excel-profile-grid" role="radiogroup" aria-label="Format eksportu">
                  {SUPPLIER_PROFILES.map((profile) => {
                    const isSelected = supplierProfile === profile.id;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`excel-profile-card ${
                          isSelected ? 'excel-profile-card-active' : ''
                        }`}
                        onClick={() => {
                          setSupplierProfile(profile.id);
                          setExportReceipt(null);
                        }}
                      >
                        <div className="excel-profile-card-top">
                          <span className="excel-profile-name">{profile.label}</span>
                          <span className="badge tabular-nums">{profile.extension}</span>
                        </div>
                        <p className="excel-profile-desc">{profile.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Przełącznik Wymiar cięcia vs Wymiar gotowy + Naddatek odpadu */}
              <div className="excel-controls-bar">
                <div>
                  <span className="field-label">
                    Wymiar główny do hurtowni (kolumny Długość i Szerokość w e-Rozrys / CSV)
                  </span>
                  <div
                    className="excel-dim-toggle-group"
                    role="radiogroup"
                    aria-label="Wymiar główny do hurtowni"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={supplierDimMode === 'CUT'}
                      className={`excel-dim-btn ${
                        supplierDimMode === 'CUT' ? 'excel-dim-btn-active' : ''
                      }`}
                      onClick={() => {
                        setSupplierDimMode('CUT');
                        setExportReceipt(null);
                      }}
                    >
                      <span className="excel-dim-btn-title">Wymiar cięcia (bez okleiny)</span>
                      <span className="excel-dim-btn-hint">
                        Pomniejszony o grubość obrzeży D1/D2 i S1/S2 (na piłę)
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={supplierDimMode === 'FINISHED'}
                      className={`excel-dim-btn ${
                        supplierDimMode === 'FINISHED' ? 'excel-dim-btn-active' : ''
                      }`}
                      onClick={() => {
                        setSupplierDimMode('FINISHED');
                        setExportReceipt(null);
                      }}
                    >
                      <span className="excel-dim-btn-title">Wymiar gotowy (z okleiną)</span>
                      <span className="excel-dim-btn-hint">
                        Wymiar zewnętrzny po oklejeniu (gdy hurtownia sama odejmuje obrzeże)
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="excel-waste-input" className="field-label">
                    Naddatek odpadu płyt [%]
                  </label>
                  <input
                    id="excel-waste-input"
                    type="number"
                    min={0}
                    max={80}
                    step={1}
                    className="input input-num"
                    value={wastePercentText}
                    onChange={(e) => setWastePercentText(e.target.value)}
                  />
                </div>
              </div>

              {/* Podgląd na żywo zawartości arkuszy i wierszy hurtowni */}
              <div className="excel-preview-split">
                <div className="excel-sheet-list">
                  <div className="excel-sheet-list-header">
                    <span>
                      {supplierProfile === 'FULL_WORKBOOK'
                        ? 'Arkusze w skoroszycie (7 zakładek)'
                        : 'Parametry pliku CSV'}
                    </span>
                    <span className="tabular-nums">{activeProfileMeta.extension}</span>
                  </div>

                  {supplierProfile === 'FULL_WORKBOOK' ? (
                    exportPreview.sheets.map((st, idx) => (
                      <div key={st.sheetName} className="excel-sheet-row">
                        <div style={{ minWidth: 0 }}>
                          <div className="excel-sheet-name">
                            {idx + 1}. {st.sheetName}
                          </div>
                          <span className="excel-sheet-purpose">{st.purpose}</span>
                        </div>
                        <span className="badge tabular-nums">{st.rowCount} w.</span>
                      </div>
                    ))
                  ) : (
                    <>
                      <div className="excel-sheet-row">
                        <span className="excel-sheet-name">Kodowanie znaków</span>
                        <span className="badge badge-ok">UTF-8 z BOM</span>
                      </div>
                      <div className="excel-sheet-row">
                        <span className="excel-sheet-name">Separator kolumn</span>
                        <span className="badge tabular-nums">Średnik (;)</span>
                      </div>
                      <div className="excel-sheet-row">
                        <span className="excel-sheet-name">Liczba wierszy rozkroju</span>
                        <span className="badge badge-amber tabular-nums">
                          {exportPreview.csvRowCount}
                        </span>
                      </div>
                      <div className="excel-sheet-row">
                        <span className="excel-sheet-name">Oznaczenie słoja</span>
                        <span className="badge">
                          {supplierProfile === 'CUTRITE_CSV' ? '0 / 1 / 2' : 'TAK / NIE'}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="excel-preview-table-box">
                  <div className="excel-sheet-list-header">
                    <span>
                      Podgląd wierszy hurtowni (
                      {supplierDimMode === 'CUT'
                        ? 'wymiar cięcia bez okleiny'
                        : 'wymiar gotowy z okleiną'}
                      )
                    </span>
                    <span className="tabular-nums">
                      Plik: {exportPreview.suggestedFileName}
                    </span>
                  </div>

                  <div className="table-wrap">
                    <table className="cad-table">
                      <thead>
                        <tr>
                          <th>Symbol</th>
                          <th>Materiał</th>
                          <th className="col-num">Gr.</th>
                          <th className="col-num">Długość [mm]</th>
                          <th className="col-num">Szerokość [mm]</th>
                          <th className="col-num">Szt.</th>
                          <th>Słój</th>
                          <th>D1·D2·S1·S2</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sampleSupplierParts.length === 0 ? (
                          <tr>
                            <td colSpan={8} style={{ color: 'var(--ink-muted)' }}>
                              Brak formatek w projekcie. Dodaj szafkę w katalogu po lewej stronie, aby wygenerować rozkrój.
                            </td>
                          </tr>
                        ) : (
                          sampleSupplierParts.map((part) => {
                            const dims = resolveSupplierPrimaryDimensions(part, supplierDimMode);
                            return (
                              <tr key={part.id}>
                                <td className="tabular-nums">{part.symbol}</td>
                                <td>{part.materialName}</td>
                                <td className="col-num">{part.thicknessMm}</td>
                                <td className="col-num">{dims.lengthMm}</td>
                                <td className="col-num">{dims.widthMm}</td>
                                <td className="col-num">{part.quantity}</td>
                                <td>{formatGrainForSupplier(part.grainMode, supplierProfile)}</td>
                                <td className="tabular-nums">
                                  {formatEdgeForSupplier(part.edgeD1Mm)}·
                                  {formatEdgeForSupplier(part.edgeD2Mm)}·
                                  {formatEdgeForSupplier(part.edgeS1Mm)}·
                                  {formatEdgeForSupplier(part.edgeS2Mm)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {exportReceipt && (
                <div
                  className={`excel-receipt-banner ${
                    exportReceipt.tone === 'OK' ? 'excel-receipt-ok' : 'excel-receipt-error'
                  }`}
                  role="status"
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {exportReceipt.tone === 'OK' && <CheckIcon />}
                    {exportReceipt.message}
                  </span>
                </div>
              )}
            </>
          ) : (
            /* ==================== ZAKŁADKA IMPORTU ==================== */
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.tsv,.json"
                style={{ display: 'none' }}
                onChange={handleBrowserFileChange}
              />

              {!parsedPayload ? (
                <div
                  className={`excel-dropzone ${isDraggingOver ? 'excel-dropzone-active' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={handleDrop}
                >
                  <UploadIcon />
                  <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                    {isParsingImport
                      ? 'Analizowanie struktury arkusza...'
                      : 'Przeciągnij tutaj plik .xlsx lub .csv albo wybierz go z dysku'}
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', maxWidth: '58ch' }}>
                    Skoroszyty zapisane w StolarzCAD odtwarzają kompletny projekt 3D jednym kliknięciem.
                    Zewnętrzne zestawienia szafek od architekta lub klienta otwierają kreator mapowania kolumn.
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isParsingImport}
                      onClick={handleOpenDiskDialog}
                    >
                      Wybierz plik arkusza (.xlsx / .csv)
                    </button>
                  </div>
                </div>
              ) : parsedPayload.kind === 'FULL_PROJECT' ? (
                /* 1-klikowe przywrócenie pełnego projektu StolarzCAD */
                <div className="excel-project-restore-card">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <span className="badge badge-ok">Wykryto pełny zapis projektu 3D StolarzCAD</span>
                      <h3 style={{ margin: '6px 0 2px', fontSize: 'var(--text-md)' }}>
                        {parsedPayload.project.name}
                      </h3>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                        Plik źródłowy: {loadedFileName}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setParsedPayload(null);
                        setLoadedFileName('');
                        setImportReceipt(null);
                      }}
                    >
                      Wybierz inny plik
                    </button>
                  </div>

                  <div className="excel-meta-strip">
                    <div className="excel-meta-kv">
                      <span className="excel-meta-k">Klient</span>
                      <span className="excel-meta-v">
                        {parsedPayload.project.clientName || 'Brak danych'}
                      </span>
                    </div>
                    <div className="excel-meta-kv">
                      <span className="excel-meta-k">Liczba modułów 3D</span>
                      <span className="excel-meta-v tabular-nums">
                        {parsedPayload.project.modules.length} szt.
                      </span>
                    </div>
                    <div className="excel-meta-kv">
                      <span className="excel-meta-k">Pomieszczenie (S × W × G)</span>
                      <span className="excel-meta-v tabular-nums">
                        {parsedPayload.project.roomWidthMm} × {parsedPayload.project.roomHeightMm} ×{' '}
                        {parsedPayload.project.roomDepthMm} mm
                      </span>
                    </div>
                    <div className="excel-meta-kv">
                      <span className="excel-meta-k">Płyty (korpus / front)</span>
                      <span className="excel-meta-v tabular-nums">
                        {parsedPayload.project.globalJoinery.corpusThicknessMm} /{' '}
                        {parsedPayload.project.globalJoinery.frontThicknessMm} mm
                      </span>
                    </div>
                  </div>

                  <div className="table-wrap" style={{ maxHeight: 210, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
                    <table className="cad-table">
                      <thead>
                        <tr>
                          <th>Kod</th>
                          <th>Nazwa modułu</th>
                          <th>Typ konstrukcji</th>
                          <th className="col-num">Szer. [mm]</th>
                          <th className="col-num">Wys. [mm]</th>
                          <th className="col-num">Głęb. [mm]</th>
                          <th>Dekor frontu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedPayload.project.modules.map((m) => (
                          <tr key={m.id}>
                            <td className="tabular-nums">{m.code}</td>
                            <td>{m.name}</td>
                            <td>
                              {MODULE_KIND_LABELS_PL.find((k) => k.kind === m.kind)?.labelPl ??
                                m.kind}
                            </td>
                            <td className="col-num">{m.widthMm}</td>
                            <td className="col-num">{m.heightMm}</td>
                            <td className="col-num">{m.depthMm}</td>
                            <td>{m.frontDecorId}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* Kreator mapowania kolumn dla zewnętrznego pliku Excel / CSV */
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                        Kreator mapowania kolumn: {loadedFileName}
                      </span>
                      <span
                        className="tabular-nums"
                        style={{
                          marginLeft: 8,
                          fontSize: 'var(--text-xs)',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        ({parsedPayload.rows.length} wierszy w arkuszu · {parsedPayload.headers.length}{' '}
                        kolumn)
                      </span>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setParsedPayload(null);
                        setLoadedFileName('');
                        setImportReceipt(null);
                      }}
                    >
                      Zmień plik
                    </button>
                  </div>

                  <div className="excel-mapping-grid">
                    <MappingSelectField
                      id="map-width"
                      label="Szerokość [mm] *"
                      headers={parsedPayload.headers}
                      value={columnMapping.widthMmCol}
                      required
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, widthMmCol: val }))
                      }
                    />
                    <MappingSelectField
                      id="map-height"
                      label="Wysokość / Długość [mm] *"
                      headers={parsedPayload.headers}
                      value={columnMapping.heightMmCol}
                      required
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, heightMmCol: val }))
                      }
                    />
                    <MappingSelectField
                      id="map-depth"
                      label="Głębokość [mm]"
                      headers={parsedPayload.headers}
                      value={columnMapping.depthMmCol ?? ''}
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, depthMmCol: val || undefined }))
                      }
                    />
                    <MappingSelectField
                      id="map-qty"
                      label="Ilość [szt.]"
                      headers={parsedPayload.headers}
                      value={columnMapping.quantityCol ?? ''}
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, quantityCol: val || undefined }))
                      }
                    />
                    <MappingSelectField
                      id="map-symbol"
                      label="Symbol / Kod szafki"
                      headers={parsedPayload.headers}
                      value={columnMapping.codeOrSymbolCol ?? ''}
                      onChange={(val) =>
                        setColumnMapping((prev) => ({
                          ...prev,
                          codeOrSymbolCol: val || undefined,
                        }))
                      }
                    />
                    <MappingSelectField
                      id="map-name"
                      label="Nazwa elementu / szafki"
                      headers={parsedPayload.headers}
                      value={columnMapping.nameCol ?? ''}
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, nameCol: val || undefined }))
                      }
                    />
                    <MappingSelectField
                      id="map-kind"
                      label="Typ modułu (kuchnia / szafa)"
                      headers={parsedPayload.headers}
                      value={columnMapping.kindCol ?? ''}
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, kindCol: val || undefined }))
                      }
                    />
                    <MappingSelectField
                      id="map-decor"
                      label="Dekor frontu / materiał"
                      headers={parsedPayload.headers}
                      value={columnMapping.decorCol ?? ''}
                      onChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, decorCol: val || undefined }))
                      }
                    />
                  </div>

                  {/* Diagnostyka błędów wierszowych z instrukcją naprawy */}
                  {mappedImportResult && mappedImportResult.diagnostics.length > 0 && (
                    <div className="excel-diagnostics-box" role="alert">
                      <div style={{ fontWeight: 600, color: '#FCA5A5' }}>
                        Diagnostyka wierszy ({mappedImportResult.diagnostics.length} uwag · pominięto{' '}
                        {mappedImportResult.skippedRowCount} w.):
                      </div>
                      {mappedImportResult.diagnostics.slice(0, 8).map((diag, dIdx) => (
                        <div key={`${diag.rowNumber}-${diag.field}-${dIdx}`} style={{ color: '#FECACA' }}>
                          <strong>{diag.message}</strong> {diag.recoveryHint}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Podgląd wynikowych modułów gotowych do dodania */}
                  <div className="excel-preview-table-box">
                    <div className="excel-sheet-list-header">
                      <span>Podgląd rozpoznanych modułów gotowych do wstawienia w scenie 3D</span>
                      <span className="badge badge-amber tabular-nums">
                        Gotowe moduły: {mappedImportResult?.modules.length ?? 0} szt.
                      </span>
                    </div>
                    <div className="table-wrap" style={{ maxHeight: 200 }}>
                      <table className="cad-table">
                        <thead>
                          <tr>
                            <th>Kod</th>
                            <th>Nazwa</th>
                            <th>Rozpoznany typ</th>
                            <th className="col-num">Szer. [mm]</th>
                            <th className="col-num">Wys. [mm]</th>
                            <th className="col-num">Głęb. [mm]</th>
                            <th className="col-num">Poz. X [mm]</th>
                            <th>Dekor frontu</th>
                          </tr>
                        </thead>
                        <tbody>
                          {!mappedImportResult || mappedImportResult.modules.length === 0 ? (
                            <tr>
                              <td colSpan={8} style={{ color: 'var(--ink-muted)' }}>
                                Brak poprawnych modułów dla bieżącego mapowania. Wskaż powyżej kolumny zawierające szerokość i wysokość w milimetrach (120-5200 mm).
                              </td>
                            </tr>
                          ) : (
                            mappedImportResult.modules.slice(0, 20).map((mod) => (
                              <tr key={mod.id}>
                                <td className="tabular-nums">{mod.code}</td>
                                <td>{mod.name}</td>
                                <td>
                                  {MODULE_KIND_LABELS_PL.find((m) => m.kind === mod.kind)
                                    ?.labelPl ?? mod.kind}
                                </td>
                                <td className="col-num">{mod.widthMm}</td>
                                <td className="col-num">{mod.heightMm}</td>
                                <td className="col-num">{mod.depthMm}</td>
                                <td className="col-num">{mod.xMm}</td>
                                <td>{mod.frontDecorId}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {importReceipt && (
                <div
                  className={`excel-receipt-banner ${
                    importReceipt.tone === 'OK' ? 'excel-receipt-ok' : 'excel-receipt-error'
                  }`}
                  role="alert"
                >
                  <span>{importReceipt.message}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Stopka z zachowaniem stałej kolejności akcji: Anuluj po lewej, główna akcja po prawej */}
        <div className="excel-modal-footer">
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
            {activeTab === 'EXPORT'
              ? 'Skoroszyt .xlsx zawiera zakładkę Dane Projektu umożliwiającą ponowne otwarcie projektu 3D.'
              : 'Dołączone moduły można natychmiast cofnąć w edytorze skrótem Ctrl+Z.'}
          </div>

          <div className="excel-footer-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Anuluj
            </button>

            {activeTab === 'EXPORT' ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={isExporting || calculation.parts.length === 0}
                onClick={handleExportSave}
              >
                <DownloadIcon />
                <span>{isExporting ? 'Zapisywanie pliku...' : exportPrimaryLabel}</span>
              </button>
            ) : parsedPayload?.kind === 'FULL_PROJECT' ? (
              <>
                <button
                  type="button"
                  className="btn btn-amber-outline"
                  onClick={handleConfirmAppendModules}
                >
                  Dołącz moduły ({parsedPayload.project.modules.length})
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirmFullProjectRestore}
                >
                  Wczytaj pełny projekt 3D ({parsedPayload.project.modules.length} mod.)
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!mappedImportResult || mappedImportResult.modules.length === 0}
                onClick={handleConfirmAppendModules}
              >
                Dołącz {mappedImportResult?.modules.length ?? 0} mod. do projektu
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface MappingSelectFieldProps {
  id: string;
  label: string;
  headers: string[];
  value: string;
  required?: boolean;
  onChange: (col: string) => void;
}

const MappingSelectField: React.FC<MappingSelectFieldProps> = ({
  id,
  label,
  headers,
  value,
  required,
  onChange,
}) => (
  <div>
    <label htmlFor={id} className="field-label">
      {label}
    </label>
    <select
      id={id}
      className="select"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{required ? '-- wybierz kolumnę --' : '(brak / domyślna)'}</option>
      {headers.map((h) => (
        <option key={h} value={h}>
          {h}
        </option>
      ))}
    </select>
  </div>
);
