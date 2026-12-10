import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CabinetModule,
  CutlistPart,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  DEFAULT_EXCEL_EXPORT_OPTIONS,
  type ExcelExportOptions,
  generateProjectWorkbookBuffer,
  generateSupplierCsvString,
  getExcelExportPreview,
  sanitizeFileNameSlug,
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
import {
  buildViyarMaterialReadinessRows,
  computePart2DCncBlueprint,
  generateAllNonRectAndMilledDxfs,
  generatePartDxfR12,
  generateViyarProjectXml,
  isPartCncContourCandidate,
  type ViyarExportOptions,
} from '../../excel/viyarExporter';
import './ExcelModal.css';

export type ExcelModalTab = 'EXPORT' | 'VIYAR_PRO' | 'IMPORT';

export interface ExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: StolarzProject;
  calculation: ProjectCalculationResult;
  onImportProject: (project: StolarzProject) => void;
  onImportModulesAppend: (modules: CabinetModule[]) => void;
  initialTab?: ExcelModalTab;
}

interface ElectronFileBridgeLike {
  saveBinaryFile?: (options: {
    title?: string;
    defaultPath?: string;
    data: Uint8Array;
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<{ canceled?: boolean; saved?: boolean; filePath?: string }>;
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

interface StatusReceipt {
  tone: 'OK' | 'ERROR';
  message: string;
}

function getElectronBridge(): ElectronFileBridgeLike | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { electronAPI?: ElectronFileBridgeLike }).electronAPI;
}

async function saveBytesToDiskOrBrowser(params: {
  title: string;
  fileName: string;
  bytes: Uint8Array;
  mimeType: string;
  filters: { name: string; extensions: string[] }[];
}): Promise<{ canceled: boolean; targetLabel: string }> {
  const bridge = getElectronBridge();
  if (bridge?.saveBinaryFile) {
    const res = await bridge.saveBinaryFile({
      title: params.title,
      defaultPath: params.fileName,
      data: params.bytes,
      filters: params.filters,
    });
    if (res?.canceled) {
      return { canceled: true, targetLabel: params.fileName };
    }
    return { canceled: false, targetLabel: res?.filePath || params.fileName };
  }

  const copyBuf = new Uint8Array(params.bytes.byteLength);
  copyBuf.set(params.bytes);
  const blob = new Blob([copyBuf], { type: params.mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = params.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { canceled: false, targetLabel: params.fileName };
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
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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

const CncContourIcon: React.FC = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M2.5 13.5V5.5L7.5 2.5H13.5V13.5H2.5Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="5.2" cy="10.2" r="1.4" stroke="currentColor" strokeWidth="1.3" />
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
  initialTab,
}) => {
  const [activeTab, setActiveTab] = useState<ExcelModalTab>(initialTab ?? 'EXPORT');

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Stan eksportu standardowego (.xlsx / .csv)
  const [supplierProfile, setSupplierProfile] = useState<ExcelExportOptions['supplierProfile']>(
    DEFAULT_EXCEL_EXPORT_OPTIONS.supplierProfile
  );
  const [supplierDimMode, setSupplierDimMode] = useState<'CUT' | 'FINISHED'>(
    project.dimensionDisplayMode === 'FINISHED' ? 'FINISHED' : 'CUT'
  );
  const [wastePercentText, setWastePercentText] = useState<string>('18');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportReceipt, setExportReceipt] = useState<StatusReceipt | null>(null);

  // Stan eksportu ViyarPro (.project XML / CSV / DXF R12)
  const [viyarDimMode, setViyarDimMode] = useState<'CUT' | 'FINISHED'>('CUT');
  const [viyarIncludeDrill35, setViyarIncludeDrill35] = useState<boolean>(true);
  const [viyarIncludeGrooves, setViyarIncludeGrooves] = useState<boolean>(true);
  const [viyarIncludeBevels, setViyarIncludeBevels] = useState<boolean>(true);
  const [selectedDxfPartId, setSelectedDxfPartId] = useState<string>('');
  const [isSavingViyar, setIsSavingViyar] = useState<boolean>(false);
  const [viyarReceipt, setViyarReceipt] = useState<StatusReceipt | null>(null);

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

  const viyarOptions: ViyarExportOptions = useMemo(
    () => ({
      dimensionMode: viyarDimMode,
      includeDrilling35: viyarIncludeDrill35,
      includeGrooves: viyarIncludeGrooves,
      includeBevels: viyarIncludeBevels,
      clientName: project.clientName || project.name,
    }),
    [
      viyarDimMode,
      viyarIncludeDrill35,
      viyarIncludeGrooves,
      viyarIncludeBevels,
      project.clientName,
      project.name,
    ]
  );

  const viyarReadinessRows = useMemo(
    () => buildViyarMaterialReadinessRows(project, calculation, viyarOptions),
    [project, calculation, viyarOptions]
  );

  const cncCandidateDxfs = useMemo(
    () => generateAllNonRectAndMilledDxfs(calculation),
    [calculation]
  );

  // Uporządkowana lista detali do podglądu 2D CNC (najpierw blaty z wycięciami/Eurozłączem, skosy, frezy BelViso, reszta)
  const orderedCncParts = useMemo(() => {
    const score = (p: CutlistPart): number => {
      if (p.category === 'COUNTERTOP' && (p.countertopCutouts?.length ?? 0) > 0) return 0;
      if (p.category === 'COUNTERTOP') return 1;
      if (p.bevel) return 2;
      if (p.frontMillingProfile && p.frontMillingProfile !== 'FLAT') return 3;
      if (p.hingeDrilling && p.hingeDrilling.cupCount > 0) return 4;
      return 5;
    };
    return [...calculation.parts].sort((a, b) => score(a) - score(b));
  }, [calculation.parts]);

  // Automatyczny wybór domyślnego detalu do podglądu 2D CNC (najpierw blat CNC / skos / frez BelViso, potem front z Ø35)
  const activeDxfPreviewPart: CutlistPart | null = useMemo(() => {
    if (orderedCncParts.length === 0) return null;
    if (selectedDxfPartId) {
      const found = orderedCncParts.find((p) => p.id === selectedDxfPartId);
      if (found) return found;
    }
    const candidate = orderedCncParts.find(isPartCncContourCandidate);
    if (candidate) return candidate;
    return orderedCncParts[0];
  }, [orderedCncParts, selectedDxfPartId]);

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

  /* ==================== Akcje Eksportu .xlsx / .csv ==================== */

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

      const filters = isWorkbook
        ? [{ name: 'Skoroszyt Excel (.xlsx)', extensions: ['xlsx'] }]
        : [{ name: 'Arkusz CSV hurtowni (.csv)', extensions: ['csv'] }];

      const saved = await saveBytesToDiskOrBrowser({
        title: isWorkbook
          ? 'Zapisz pełny skoroszyt zamówienia (.xlsx)'
          : 'Zapisz plik CSV dla hurtowni / optymalizatora',
        fileName,
        bytes: binaryBytes,
        mimeType,
        filters,
      });

      if (!saved.canceled) {
        setExportReceipt({
          tone: 'OK',
          message: `Zapisano plik zamówienia: ${saved.targetLabel} (${calculation.parts.length} pozycji rozkroju).`,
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

  /* ==================== Akcje Eksportu ViyarPro ==================== */

  const handleDownloadViyarProjectXml = useCallback(async () => {
    if (isSavingViyar || calculation.parts.length === 0) return;
    setIsSavingViyar(true);
    setViyarReceipt(null);

    try {
      const xmlText = generateViyarProjectXml(project, calculation, viyarOptions);
      const bytes = new TextEncoder().encode(xmlText);
      const slug = sanitizeFileNameSlug(project.name || 'Projekt_StolarzCAD');
      const fileName = `${slug}_ViyarPro.project`;

      const saved = await saveBytesToDiskOrBrowser({
        title: 'Zapisz natywny plik projektu ViyarPro (.project XML)',
        fileName,
        bytes,
        mimeType: 'application/xml;charset=utf-8',
        filters: [
          { name: 'Projekt ViyarPro / GibLab (.project, .xml)', extensions: ['project', 'xml'] },
        ],
      });

      if (!saved.canceled) {
        setViyarReceipt({
          tone: 'OK',
          message: `Zapisano plik projektu ViyarPro: ${saved.targetLabel} (${viyarReadinessRows.length} grup materiałowych).`,
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Błąd generowania XML';
      setViyarReceipt({
        tone: 'ERROR',
        message: `Nie udało się wygenerować pliku .project XML: ${detail}.`,
      });
    } finally {
      setIsSavingViyar(false);
    }
  }, [isSavingViyar, calculation, project, viyarOptions, viyarReadinessRows.length]);

  const handleDownloadSingleViyarCsv = useCallback(
    async (fileName: string, csvContent: string, materialLabel: string) => {
      setViyarReceipt(null);
      try {
        const bytes = new TextEncoder().encode(csvContent);
        const saved = await saveBytesToDiskOrBrowser({
          title: `Zapisz tabelę ViyarPro CSV: ${materialLabel}`,
          fileName,
          bytes,
          mimeType: 'text/csv;charset=utf-8',
          filters: [{ name: 'Tabela konstruktora ViyarPro (.csv)', extensions: ['csv'] }],
        });
        if (!saved.canceled) {
          setViyarReceipt({
            tone: 'OK',
            message: `Zapisano tabelę CSV dla materiału ${materialLabel}: ${saved.targetLabel}.`,
          });
        }
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Błąd zapisu CSV';
        setViyarReceipt({
          tone: 'ERROR',
          message: `Nie udało się zapisać tabeli CSV: ${detail}.`,
        });
      }
    },
    []
  );

  const handleDownloadActivePartDxf = useCallback(async () => {
    if (!activeDxfPreviewPart) return;
    setViyarReceipt(null);

    try {
      const dxfContent = generatePartDxfR12(activeDxfPreviewPart);
      const bytes = new TextEncoder().encode(dxfContent);
      const slug = sanitizeFileNameSlug(
        `${activeDxfPreviewPart.symbol}_${activeDxfPreviewPart.partName}`
      );
      const fileName = `${slug}_ViyarCNC_R12.dxf`;

      const saved = await saveBytesToDiskOrBrowser({
        title: `Zapisz rysunek konturu CNC AutoCAD R12 (.dxf): ${activeDxfPreviewPart.symbol}`,
        fileName,
        bytes,
        mimeType: 'application/dxf;charset=utf-8',
        filters: [{ name: 'Rysunek CNC AutoCAD R12 (.dxf)', extensions: ['dxf'] }],
      });

      if (!saved.canceled) {
        setViyarReceipt({
          tone: 'OK',
          message: `Zapisano kontur CNC R12 (.dxf) dla detalu ${activeDxfPreviewPart.symbol}: ${saved.targetLabel}.`,
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Błąd zapisu DXF';
      setViyarReceipt({
        tone: 'ERROR',
        message: `Nie udało się zapisać pliku .dxf: ${detail}.`,
      });
    }
  }, [activeDxfPreviewPart]);

  /* ==================== Akcje Importu .xlsx / .csv ==================== */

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
          {
            name: 'Arkusze Excel i CSV (.xlsx, .csv, .tsv)',
            extensions: ['xlsx', 'csv', 'tsv', 'json'],
          },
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
        } else if (activeTab === 'VIYAR_PRO') {
          void handleDownloadViyarProjectXml();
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
    handleDownloadViyarProjectXml,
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
              <span>Eksport produkcyjny Excel, ViyarPro (.project / DXF) oraz import arkuszy</span>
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
            aria-label="Zamknij okno wymiany Excel i ViyarPro"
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
          <div className="tabs" role="tablist" aria-label="Tryb wymiany danych produkcyjnych">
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
              aria-selected={activeTab === 'VIYAR_PRO'}
              className={`tab ${activeTab === 'VIYAR_PRO' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('VIYAR_PRO')}
            >
              ViyarPro (viyar.pl: .project / CSV / DXF)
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
              Szacowane płyty: {exportPreview.estimatedBoardsTotal} szt.
            </span>
          ) : activeTab === 'VIYAR_PRO' ? (
            <span className="badge badge-amber tabular-nums">
              Grupy płyt Viyar: {viyarReadinessRows.length} · Detale CNC/skos: {cncCandidateDxfs.length}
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
                        ? `Arkusze w skoroszycie (${exportPreview.sheets.length} zakładek)`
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
                    <span className="tabular-nums">Plik: {exportPreview.suggestedFileName}</span>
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
                              Brak formatek w projekcie. Dodaj szafkę w katalogu po lewej stronie,
                              aby wygenerować rozkrój.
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
          ) : activeTab === 'VIYAR_PRO' ? (
            /* ==================== ZAKŁADKA VIYARPRO (viyar.pl) ==================== */
            <>
              <div className="viyar-controls-panel">
                <div>
                  <span className="field-label">
                    Tryb wymiarowania detali wysyłanych do konstruktora ViyarPro (viyar.pl)
                  </span>
                  <div
                    className="excel-dim-toggle-group"
                    role="radiogroup"
                    aria-label="Wymiar detali ViyarPro"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={viyarDimMode === 'CUT'}
                      className={`excel-dim-btn ${
                        viyarDimMode === 'CUT' ? 'excel-dim-btn-active' : ''
                      }`}
                      onClick={() => {
                        setViyarDimMode('CUT');
                        setViyarReceipt(null);
                      }}
                    >
                      <span className="excel-dim-btn-title">
                        Wymiar piłowy / cięcia (zalecany dla płyt w ViyarPro)
                      </span>
                      <span className="excel-dim-btn-hint">
                        ViyarPro dokleja obrzeże ABS/PUR na zewnątrz wymiaru piłowego formatki
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={viyarDimMode === 'FINISHED'}
                      className={`excel-dim-btn ${
                        viyarDimMode === 'FINISHED' ? 'excel-dim-btn-active' : ''
                      }`}
                      onClick={() => {
                        setViyarDimMode('FINISHED');
                        setViyarReceipt(null);
                      }}
                    >
                      <span className="excel-dim-btn-title">
                        Wymiar gotowy z obrzeżem (fronty BelViso / MDF)
                      </span>
                      <span className="excel-dim-btn-hint">
                        Pełny wymiar zewnętrzny frontu lakierowanego lub akrylowego na gotowo
                      </span>
                    </button>
                  </div>
                </div>

                <div className="viyar-checkbox-strip">
                  <label className="viyar-check-label">
                    <input
                      type="checkbox"
                      checked={viyarIncludeDrill35}
                      onChange={(e) => setViyarIncludeDrill35(e.target.checked)}
                    />
                    <span>Wiercenia puszek Ø35×13 mm</span>
                  </label>

                  <label className="viyar-check-label">
                    <input
                      type="checkbox"
                      checked={viyarIncludeGrooves}
                      onChange={(e) => setViyarIncludeGrooves(e.target.checked)}
                    />
                    <span>Nuty pod plecy HDF</span>
                  </label>

                  <label className="viyar-check-label">
                    <input
                      type="checkbox"
                      checked={viyarIncludeBevels}
                      onChange={(e) => setViyarIncludeBevels(e.target.checked)}
                    />
                    <span>Ścięcia skosów poddasza</span>
                  </label>
                </div>
              </div>

              <div className="viyar-workbench-split">
                {/* Tabela gotowości płyt i frontów z kodami artykułów Viyar */}
                <div className="excel-preview-table-box">
                  <div className="excel-sheet-list-header">
                    <span>Gotowość płyt i frontów (artykuły Viyar.pl)</span>
                    <button
                      type="button"
                      className="btn btn-amber-outline btn-sm"
                      disabled={isSavingViyar || calculation.parts.length === 0}
                      onClick={handleDownloadViyarProjectXml}
                    >
                      <DownloadIcon />
                      <span>Pobierz plik projektu ViyarPro (.project XML)</span>
                    </button>
                  </div>

                  <div className="table-wrap" style={{ maxHeight: 228 }}>
                    <table className="cad-table viyar-readiness-table">
                      <thead>
                        <tr>
                          <th>Płyta / Front</th>
                          <th>Kod Viyar</th>
                          <th>Arkusz [mm]</th>
                          <th className="col-num">Szt.</th>
                          <th>Tabela CSV</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viyarReadinessRows.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ color: 'var(--ink-muted)' }}>
                              Brak detali w projekcie. Dodaj moduł meblowy, aby przygotować paczkę
                              ViyarPro.
                            </td>
                          </tr>
                        ) : (
                          viyarReadinessRows.map((matRow) => (
                            <tr key={`${matRow.viyarCode}-${matRow.materialName}`}>
                              <td className="viyar-mat-name-cell" title={matRow.materialName}>
                                {matRow.materialName}
                              </td>
                              <td>
                                <span className="badge badge-amber tabular-nums">
                                  art. {matRow.viyarCode}
                                </span>
                              </td>
                              <td className="tabular-nums">{matRow.sheetSizeLabel}</td>
                              <td className="col-num">{matRow.partCount}</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm viyar-csv-btn"
                                  title={`Pobierz tabelę CSV dla tej płyty: ${matRow.materialName}`}
                                  aria-label={`Pobierz tabelę ViyarPro CSV dla ${matRow.materialName}`}
                                  onClick={() =>
                                    void handleDownloadSingleViyarCsv(
                                      matRow.fileName,
                                      matRow.csvContent,
                                      matRow.materialName
                                    )
                                  }
                                >
                                  <DownloadIcon />
                                  <span>CSV</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Podgląd 2D SVG konturu CNC + eksport AutoCAD R12 .dxf */}
                <div className="viyar-dxf-pane">
                  <div className="excel-sheet-list-header">
                    <span>Kontury CNC 2D (.dxf R12)</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!activeDxfPreviewPart}
                      title="Pobierz przekroje i kontury CNC w formacie AutoCAD R12 (.dxf)"
                      onClick={handleDownloadActivePartDxf}
                    >
                      <CncContourIcon />
                      <span>Pobierz kontur CNC (.dxf)</span>
                    </button>
                  </div>

                  <div className="viyar-dxf-controls">
                    <select
                      aria-label="Wybierz formatkę lub blat do podglądu CNC i eksportu DXF"
                      className="select"
                      value={activeDxfPreviewPart?.id ?? ''}
                      onChange={(e) => setSelectedDxfPartId(e.target.value)}
                    >
                      {orderedCncParts.map((p) => {
                        const tag =
                          p.category === 'COUNTERTOP'
                            ? ` [BLAT CNC${p.countertopCutouts?.length ? ` · ${p.countertopCutouts.length} obr.` : ''}]`
                            : p.bevel
                              ? ' [SKOS]'
                              : p.frontMillingProfile && p.frontMillingProfile !== 'FLAT'
                                ? ` [${p.frontMillingProfile}]`
                                : p.hingeDrilling && p.hingeDrilling.cupCount > 0
                                  ? ` [Ø35×${p.hingeDrilling.cupCount}]`
                                  : '';
                        return (
                          <option key={p.id} value={p.id}>
                            {p.symbol} · {p.partName} ({p.lengthCutMm}×{p.widthCutMm} mm){tag}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="viyar-svg-stage">
                    {activeDxfPreviewPart ? (
                      <ViyarPart2DSvgPreview
                        part={activeDxfPreviewPart}
                        dimensionMode={viyarDimMode}
                      />
                    ) : (
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                        Brak wybranej formatki do rysunku 2D CNC.
                      </span>
                    )}
                  </div>

                  <div className="viyar-svg-legend">
                    <span>
                      {activeDxfPreviewPart?.category === 'COUNTERTOP'
                        ? 'Warstwy DXF: CONTOUR · CUTOUT_AGD · EUROJOINT_CNC'
                        : 'Warstwy DXF: CONTOUR · DRILL_D35_H13 · GROOVE_HDF · MILLING_FRONT'}
                    </span>
                    {activeDxfPreviewPart && (
                      <span className="tabular-nums">
                        {activeDxfPreviewPart.symbol}: {activeDxfPreviewPart.thicknessMm} mm
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Zwięzła 3-krokowa instrukcja wgrania do ViyarPro */}
              <div className="viyar-guide-grid">
                <div className="viyar-guide-step">
                  <strong>1. Pełny projekt (.project XML)</strong>
                  <span>
                    Zaloguj się na viyar.pl, otwórz konstruktor płyt ViyarPro i wybierz menu Plik:
                    Otwórz projekt z dysku, wskazując pobrany plik .project.
                  </span>
                </div>
                <div className="viyar-guide-step">
                  <strong>2. Import tabeli dla wybranej płyty (.csv)</strong>
                  <span>
                    Jeśli wybierasz dekor ręcznie na stronie viyar.pl, kliknij w ViyarPro opcję
                    Importuj z pliku tekstowego (CSV) i wczytaj tabelę danej płyty.
                  </span>
                </div>
                <div className="viyar-guide-step">
                  <strong>3. Blaty CNC, skosy i frezy (.dxf R12)</strong>
                  <span>
                    Dla wycięć w blatach HPL (indukcja, zlew, Eurozłącze / 45°), frontów pod skos
                    oraz profili BelViso użyj w CNC opcji Wczytaj kontur DXF (AutoCAD R12, mm).
                  </span>
                </div>
              </div>

              {viyarReceipt && (
                <div
                  className={`excel-receipt-banner ${
                    viyarReceipt.tone === 'OK' ? 'excel-receipt-ok' : 'excel-receipt-error'
                  }`}
                  role="status"
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {viyarReceipt.tone === 'OK' && <CheckIcon />}
                    {viyarReceipt.message}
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
                  <div
                    style={{
                      fontSize: 'var(--text-xs)',
                      color: 'var(--ink-muted)',
                      maxWidth: '58ch',
                    }}
                  >
                    Skoroszyty zapisane w StolarzCAD odtwarzają kompletny projekt 3D (wraz z AGD,
                    rzutem domu i płytami Viyar) jednym kliknięciem. Zewnętrzne zestawienia otwierają
                    kreator mapowania kolumn.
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
                      <span className="badge badge-ok">
                        Wykryto pełny zapis projektu 3D StolarzCAD
                      </span>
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
                      <span className="excel-meta-k">Moduły / AGD</span>
                      <span className="excel-meta-v tabular-nums">
                        {parsedPayload.project.modules.length} mod. ·{' '}
                        {parsedPayload.project.fixtures?.length ?? 0} AGD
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

                  <div
                    className="table-wrap"
                    style={{
                      maxHeight: 210,
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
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
                        ({parsedPayload.rows.length} wierszy w arkuszu ·{' '}
                        {parsedPayload.headers.length} kolumn)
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
                        Diagnostyka wierszy ({mappedImportResult.diagnostics.length} uwag ·
                        pominięto {mappedImportResult.skippedRowCount} w.):
                      </div>
                      {mappedImportResult.diagnostics.slice(0, 8).map((diag, dIdx) => (
                        <div
                          key={`${diag.rowNumber}-${diag.field}-${dIdx}`}
                          style={{ color: '#FECACA' }}
                        >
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
                                Brak poprawnych modułów dla bieżącego mapowania. Wskaż powyżej
                                kolumny zawierające szerokość i wysokość w milimetrach (120-5200
                                mm).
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
              : activeTab === 'VIYAR_PRO'
                ? 'Plik .project XML przenosi kody płyt Viyar, obrzeża 4 stron, puszki Ø35, nuty HDF i skosy.'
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
            ) : activeTab === 'VIYAR_PRO' ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={isSavingViyar || calculation.parts.length === 0}
                onClick={handleDownloadViyarProjectXml}
              >
                <DownloadIcon />
                <span>
                  {isSavingViyar
                    ? 'Generowanie XML...'
                    : 'Pobierz plik projektu ViyarPro (.project XML)'}
                </span>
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

/* ==========================================================================
   Inline 2D CAD SVG CNC Contour + Ø35 Drilling + Groove + Milling Preview
   ========================================================================== */

const ViyarPart2DSvgPreview: React.FC<{
  part: CutlistPart;
  dimensionMode: 'CUT' | 'FINISHED';
}> = ({ part, dimensionMode }) => {
  const bp = useMemo(
    () => computePart2DCncBlueprint(part, dimensionMode),
    [part, dimensionMode]
  );

  const svgW = 340;
  const svgH = 178;
  const pad = 26;
  const availW = svgW - pad * 2;
  const availH = svgH - pad * 2;
  const scale = Math.min(availW / Math.max(1, bp.widthMm), availH / Math.max(1, bp.heightMm));

  const drawW = bp.widthMm * scale;
  const drawH = bp.heightMm * scale;
  const ox = (svgW - drawW) / 2;
  const oy = (svgH - drawH) / 2;

  // Konwersja CAD (0,0 = lewy dół) -> SVG (0,0 = lewa góra)
  const sx = (cadX: number) => ox + cadX * scale;
  const sy = (cadY: number) => oy + drawH - cadY * scale;

  const polygonPoints = bp.contourVertices
    .map((pt) => `${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`)
    .join(' ');

  const eurojointBanner = useMemo(() => {
    if (bp.eurojointFeatures.length === 0) return '';
    const first = bp.eurojointFeatures[0];
    const roleLabel =
      first.jointRole === 'FEMALE_POCKET'
        ? 'Eurozłącze J-gniazdo'
        : first.jointRole === 'MALE_TONGUE'
          ? 'Eurozłącze pióro (+naddatek)'
          : first.jointRole === 'MITER_45_LEFT' || first.jointRole === 'MITER_45_RIGHT'
            ? 'Zacięcie 45° CNC'
            : 'Łączenie proste CNC';
    const boltTag =
      first.connectorBoltDepthMm <= 10
        ? `K-TOP 12 mm (h=${first.connectorBoltDepthMm} mm)`
        : `Śruby L=150 (h=${first.connectorBoltDepthMm} mm)`;
    return `${roleLabel} · ${boltTag}`;
  }, [bp.eurojointFeatures]);

  return (
    <svg
      width={svgW}
      height={svgH}
      viewBox={`0 0 ${svgW} ${svgH}`}
      role="img"
      aria-label={`Rysunek 2D CNC detalu ${part.symbol}`}
    >
      {/* Zamknięty kontur zewnętrzny CONTOUR */}
      <polygon
        points={polygonPoints}
        fill="rgba(229, 153, 52, 0.1)"
        stroke="#F3F4F6"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />

      {/* Podświetlenie aktywnych obrzeży dla formatek meblowych */}
      {!bp.isHorizontalSlab && part.edgeS1Mm > 0 && (
        <line
          x1={sx(0)}
          y1={sy(0)}
          x2={sx(bp.widthMm)}
          y2={sy(0)}
          stroke="#E59934"
          strokeWidth={2.6}
        />
      )}
      {!bp.isHorizontalSlab && part.edgeD1Mm > 0 && (
        <line
          x1={sx(0)}
          y1={sy(0)}
          x2={sx(0)}
          y2={sy(bp.contourVertices[bp.contourVertices.length - 1]?.y ?? bp.heightMm)}
          stroke="#E59934"
          strokeWidth={2.6}
        />
      )}

      {/* Wycięcia CNC w blacie pod indukcję i zlew (CUTOUT_AGD) */}
      {bp.agdCutouts.map((cut) => {
        const innerPts = cut.vertices
          .map((pt) => `${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`)
          .join(' ');
        const flushPts = cut.flushStepVertices
          ?.map((pt) => `${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`)
          .join(' ');
        const cx = sx(cut.centerXMm);
        const cy = sy(cut.centerYMm);
        return (
          <g key={cut.id}>
            {flushPts && (
              <polygon
                points={flushPts}
                fill="none"
                stroke="#F59E0B"
                strokeWidth={1.1}
                strokeDasharray="3 2"
              />
            )}
            <polygon
              points={innerPts}
              fill="rgba(229, 153, 52, 0.22)"
              stroke="#E59934"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            <text
              x={cx}
              y={cy - (cut.flushStepMm ? 3 : 0)}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#F3F4F6"
              fontSize="8.5"
              fontFamily="JetBrains Mono, Consolas, monospace"
            >
              {cut.cutoutWidthMm}×{cut.cutoutDepthMm}
            </text>
            {cut.flushStepMm && cut.flushStepMm > 0 && (
              <text
                x={cx}
                y={cy + 8}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#F59E0B"
                fontSize="7.5"
                fontFamily="JetBrains Mono, Consolas, monospace"
              >
                Flush +{cut.flushStepMm} mm
              </text>
            )}
          </g>
        );
      })}

      {/* Zamki Eurozłącza CNC / Miter 45° oraz gniazda śrub ściągających (EUROJOINT_CNC) */}
      {bp.eurojointFeatures.map((ej) => (
        <g key={ej.id}>
          {ej.pocketLines.map((seg, idx) => (
            <line
              key={`ej-l-${idx}`}
              x1={sx(seg.x1)}
              y1={sy(seg.y1)}
              x2={sx(seg.x2)}
              y2={sy(seg.y2)}
              stroke="#38BDF8"
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
          ))}
          {ej.boltCircles.map((circle, idx) => (
            <circle
              key={`ej-c-${idx}`}
              cx={sx(circle.cx)}
              cy={sy(circle.cy)}
              r={Math.max(2.6, circle.radiusMm * scale)}
              fill="rgba(56, 189, 248, 0.22)"
              stroke="#38BDF8"
              strokeWidth={1.2}
            />
          ))}
        </g>
      ))}

      {/* Nut pod plecy HDF (GROOVE_HDF) */}
      {bp.grooveLines.map((g, idx) => (
        <line
          key={`grv-${idx}`}
          x1={sx(g.x1)}
          y1={sy(g.y1)}
          x2={sx(g.x2)}
          y2={sy(g.y2)}
          stroke="#2EA073"
          strokeWidth={1.4}
          strokeDasharray="4 3"
        />
      ))}

      {/* Frezowanie frontu BelViso (MILLING_FRONT) */}
      {bp.millingLines.map((m, idx) => (
        <line
          key={`mill-${idx}`}
          x1={sx(m.x1)}
          y1={sy(m.y1)}
          x2={sx(m.x2)}
          y2={sy(m.y2)}
          stroke="#60A5FA"
          strokeWidth={1.2}
          strokeDasharray="3 2"
        />
      ))}

      {/* Otwory puszkowe Ø35 x 13 mm (DRILL_D35_H13) */}
      {bp.drillings35.map((hole, idx) => {
        const cx = sx(hole.cx);
        const cy = sy(hole.cy);
        const rPx = Math.max(3.2, hole.radiusMm * scale);
        return (
          <g key={`drill-${idx}`}>
            <circle
              cx={cx}
              cy={cy}
              r={rPx}
              fill="rgba(239, 68, 68, 0.2)"
              stroke="#EF4444"
              strokeWidth={1.3}
            />
            <line
              x1={cx - rPx - 2}
              y1={cy}
              x2={cx + rPx + 2}
              y2={cy}
              stroke="#EF4444"
              strokeWidth={0.9}
            />
            <line
              x1={cx}
              y1={cy - rPx - 2}
              x2={cx}
              y2={cy + rPx + 2}
              stroke="#EF4444"
              strokeWidth={0.9}
            />
          </g>
        );
      })}

      {/* Etykiety wymiarowe w mm */}
      <text
        x={ox + drawW / 2}
        y={oy + drawH + 15}
        textAnchor="middle"
        fill="#B8BEC9"
        fontSize="10.5"
        fontFamily="JetBrains Mono, Consolas, monospace"
      >
        {bp.isHorizontalSlab ? `Dł. blatu ${bp.widthMm} mm` : `Szer. ${bp.widthMm} mm`}
      </text>
      <text
        x={ox - 7}
        y={oy + drawH / 2}
        textAnchor="end"
        dominantBaseline="middle"
        fill="#B8BEC9"
        fontSize="10.5"
        fontFamily="JetBrains Mono, Consolas, monospace"
      >
        {bp.heightMm}
      </text>

      {eurojointBanner ? (
        <text
          x={ox + drawW / 2}
          y={oy - 8}
          textAnchor="middle"
          fill="#38BDF8"
          fontSize="9.5"
          fontFamily="JetBrains Mono, Consolas, monospace"
        >
          {eurojointBanner}
        </text>
      ) : part.bevel ? (
        <text
          x={ox + drawW / 2}
          y={oy - 8}
          textAnchor="middle"
          fill="#E59934"
          fontSize="10"
          fontFamily="JetBrains Mono, Consolas, monospace"
        >
          ∠ {part.bevel.bevelAngleDeg}° (skos {part.bevel.slopedEdgeLengthMm} mm)
        </text>
      ) : null}
    </svg>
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
