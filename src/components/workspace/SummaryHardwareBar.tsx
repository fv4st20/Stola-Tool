import React, { useMemo, useState } from 'react';
import type { ProjectCalculationResult, StolarzProject } from '../../types/domain';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from './Icons';
import {
  formatM2,
  formatMb,
  formatMm,
  getWorkspaceDecors,
  HARDWARE_CATEGORY_LABELS,
  resolveDecorUi,
} from './workspaceConstants';

export interface SummaryHardwareBarProps {
  calculation: ProjectCalculationResult;
  onSelectModule: (id: string | null) => void;
  project?: StolarzProject;
  onSelectFixture?: (id: string | null) => void;
}

export const SummaryHardwareBar: React.FC<SummaryHardwareBarProps> = ({
  calculation,
  onSelectModule,
  project,
  onSelectFixture,
}) => {
  const [expanded, setExpanded] = useState<boolean>(false);

  const allDecors = useMemo(
    () => getWorkspaceDecors(project?.customDecors),
    [project?.customDecors]
  );

  const { totals, materialSummaries, hardware, warnings } = calculation;
  const collisionCount = warnings.filter(
    (w) =>
      w.code === 'SLOPE_DOOR_COLLISION' ||
      w.code === 'FIXTURE_COLLISION' ||
      w.code === 'WASHER_CLEARANCE_LOW' ||
      w.code === 'DRAWER_RUNNER_TOO_DEEP' ||
      w.code === 'SLIDING_DRAWER_DEAD_ZONE' ||
      w.code === 'COUNTERTOP_CUTOUT_TOO_CLOSE' ||
      w.code === 'FLUSH_COOKTOP_NEEDS_COMPACT_HPL'
  ).length;

  return (
    <footer
      className="ws-summary-bar"
      aria-label="Podsumowanie materiałów, okuć i ostrzeżeń technologicznych"
    >
      {/* Persistent Compact Telemetry Header */}
      <div className="ws-summary-header">
        <div className="ws-summary-metrics">
          <span className="section-title" style={{ color: 'var(--ink-primary)' }}>
            Zestawienie zamówienia
          </span>

          <span className="ws-metric-chip">
            Formatki: <span className="ws-metric-val">{totals.totalPartsQty} szt.</span>
          </span>

          <span className="ws-metric-chip">
            Fronty: <span className="ws-metric-val">{formatM2(totals.frontAreaM2)} m²</span>
          </span>

          <span className="ws-metric-chip">
            Korpusy: <span className="ws-metric-val">{formatM2(totals.corpusAreaM2)} m²</span>
          </span>

          <span className="ws-metric-chip">
            HDF: <span className="ws-metric-val">{formatM2(totals.hdfAreaM2)} m²</span>
          </span>

          <span className="ws-metric-chip">
            Obrzeża ABS:{' '}
            <span className="ws-metric-val" style={{ color: 'var(--accent)' }}>
              {formatMb(totals.totalEdgeMeters)} mb
            </span>
          </span>

          {warnings.length > 0 ? (
            <span
              className={`badge ${
                collisionCount > 0 || warnings.some((w) => w.severity === 'ERROR')
                  ? 'badge-danger'
                  : 'badge-warn'
              } tabular-nums`}
            >
              <AlertTriangleIcon size={12} />
              <span>
                {collisionCount > 0
                  ? `Kolizje (${collisionCount}) · Uwagi: ${warnings.length}`
                  : `Ostrzeżenia technologiczne: ${warnings.length}`}
              </span>
            </span>
          ) : (
            <span className="badge badge-ok">
              <CheckCircleIcon size={12} />
              <span>Geometria, AGD i okucia bez kolizji</span>
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          <span>{expanded ? 'Zwiń pasek' : 'Rozwiń materiały i okucia'}</span>
          {expanded ? <ChevronDownIcon size={13} /> : <ChevronUpIcon size={13} />}
        </button>
      </div>

      {/* Collapsible 3-Column Industrial Summary Strip */}
      {expanded && (
        <div className="ws-summary-grid">
          {/* Column 1: Board Materials, Viyar Sheets & Edge Tape */}
          <div className="ws-summary-col">
            <div className="ws-summary-col-title">
              <span>Płyty i fronty Viyar (arkusze +18%)</span>
              <span className="tabular-nums">{materialSummaries.length} poz.</span>
            </div>
            <div className="ws-summary-col-scroll">
              {materialSummaries.length === 0 ? (
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                  Brak płyt do wyliczenia.
                </div>
              ) : (
                materialSummaries.map((mat) => {
                  const dec = resolveDecorUi(mat.decorId, allDecors, project?.customDecors);
                  const edgeEntries = Object.entries(mat.edgeMetersByThickness).filter(
                    ([, meters]) => meters > 0.01
                  );
                  const sheetDim =
                    mat.sheetLengthMm && mat.sheetWidthMm
                      ? `${mat.sheetLengthMm}×${mat.sheetWidthMm}`
                      : '2800×2070';

                  return (
                    <div key={mat.key} className="ws-mat-row">
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          minWidth: 0,
                        }}
                      >
                        <span
                          className="ws-swatch-dot"
                          style={{ backgroundColor: dec.hexColor }}
                        />
                        <span
                          style={{
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={`${mat.materialName} ${mat.thicknessMm} mm (${sheetDim})${
                            mat.viyarArticleCode ? ` · art. ${mat.viyarArticleCode}` : ''
                          }`}
                        >
                          {mat.materialName}
                        </span>
                        <span className="badge tabular-nums">{mat.thicknessMm} mm</span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexShrink: 0,
                        }}
                        className="tabular-nums"
                      >
                        <span style={{ color: 'var(--ink-secondary)' }}>
                          {formatM2(mat.netAreaM2)} m²
                        </span>
                        {mat.estimatedSheets2800x2070 > 0 && (
                          <span className="badge badge-amber" title={`Format arkusza: ${sheetDim} mm`}>
                            {mat.estimatedSheets2800x2070} ark.
                          </span>
                        )}
                        {edgeEntries.map(([th, mb]) => (
                          <span
                            key={th}
                            style={{ fontSize: '10.5px', color: 'var(--ink-muted)' }}
                            title={`Obrzeże ${th} mm`}
                          >
                            obr.{th}: {formatMb(mb)} mb
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 2: Hardware & Profiles */}
          <div className="ws-summary-col">
            <div className="ws-summary-col-title">
              <span>Okucia, prowadnice i profile</span>
              <span className="tabular-nums">{hardware.length} poz.</span>
            </div>
            <div className="ws-summary-col-scroll">
              {hardware.length === 0 ? (
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                  Brak zestawionych okuć.
                </div>
              ) : (
                hardware.map((hw) => (
                  <div key={hw.id} className="ws-hw-row" title={hw.notes || hw.name}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontWeight: 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {hw.name}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--ink-muted)' }}>
                        {HARDWARE_CATEGORY_LABELS[hw.category]}
                        {hw.notes ? ` · ${hw.notes}` : ''}
                      </div>
                    </div>
                    <span className="badge tabular-nums" style={{ fontWeight: 600 }}>
                      {formatMm(hw.quantity)} {hw.unit}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Column 3: Engineering, Attic & Appliance Collision Warnings */}
          <div className="ws-summary-col">
            <div className="ws-summary-col-title">
              <span>Ostrzeżenia technologiczne i AGD</span>
              <span className="tabular-nums">{warnings.length}</span>
            </div>
            <div className="ws-summary-col-scroll">
              {warnings.length === 0 ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--status-ok-muted)',
                    border: '1px solid rgba(46, 160, 115, 0.3)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <CheckCircleIcon size={15} />
                  <span>
                    Brak kolizji ze skosem dachu ani sprzętami AGD/oknami, puszki Ø35 mieszczą się
                    na prostych odcinkach, a formatki mieszczą się na arkuszach Viyar.
                  </span>
                </div>
              ) : (
                warnings.map((w) => {
                  const isCrit =
                    w.severity === 'ERROR' ||
                    w.code === 'SLOPE_DOOR_COLLISION' ||
                    w.code === 'FIXTURE_COLLISION' ||
                    w.code === 'WASHER_CLEARANCE_LOW';
                  const clickable = Boolean(w.moduleId || w.fixtureId);

                  const handleSelectTarget = () => {
                    if (w.moduleId) {
                      onSelectModule(w.moduleId);
                    } else if (w.fixtureId && onSelectFixture) {
                      onSelectFixture(w.fixtureId);
                    }
                  };

                  return (
                    <div
                      key={w.id}
                      role={clickable ? 'button' : undefined}
                      tabIndex={clickable ? 0 : undefined}
                      className={`ws-warning-box ${isCrit ? 'ws-warning-box-error' : ''} ${
                        clickable ? 'ws-warn-clickable' : ''
                      }`}
                      onClick={handleSelectTarget}
                      onKeyDown={(e) => {
                        if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          handleSelectTarget();
                        }
                      }}
                      title={
                        clickable
                          ? 'Kliknij, aby zaznaczyć ten element i otworzyć jego inspektor'
                          : undefined
                      }
                    >
                      <div className="ws-warning-title">
                        <AlertTriangleIcon size={13} />
                        {w.moduleCode && <span className="ws-module-code">{w.moduleCode}</span>}
                        {w.fixtureCode && <span className="ws-fixture-code">{w.fixtureCode}</span>}
                        <span>{w.title}</span>
                      </div>
                      <div className="ws-warning-msg">{w.message}</div>
                      {w.recommendation && (
                        <div className="ws-warning-rec">Rozwiązanie: {w.recommendation}</div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
