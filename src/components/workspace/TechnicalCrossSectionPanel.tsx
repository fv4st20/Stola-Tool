import React, { useEffect, useMemo, useState } from 'react';
import type {
  CabinetModule,
  CutlistPart,
  EdgeThicknessMm,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  clampNum,
  formatDeg,
  formatMm,
  FRONT_MILLING_LABELS,
  getWorkspaceDecors,
  GRAIN_MODE_LABELS,
  resolveDecorUi,
} from './workspaceConstants';

export interface TechnicalCrossSectionPanelProps {
  project: StolarzProject;
  calculation: ProjectCalculationResult;
  selectedModuleId: string | null;
  onSelectModule: (id: string | null) => void;
  initialPartId?: string | null;
}

function edgeStrokeColor(th: EdgeThicknessMm): string {
  if (th >= 2) return '#E59934';
  if (th > 0) return '#38BDF8';
  return 'rgba(255,255,255,0.24)';
}

function edgeStrokeWidth(th: EdgeThicknessMm): number {
  if (th >= 2) return 3.2;
  if (th > 0) return 2.2;
  return 1;
}

export const TechnicalCrossSectionPanel: React.FC<TechnicalCrossSectionPanelProps> = ({
  project,
  calculation,
  selectedModuleId,
  onSelectModule,
  initialPartId,
}) => {
  const activeModule: CabinetModule | null = useMemo(() => {
    if (selectedModuleId) {
      const found = project.modules.find((m) => m.id === selectedModuleId);
      if (found) return found;
    }
    return project.modules[0] ?? null;
  }, [project.modules, selectedModuleId]);

  const moduleParts: CutlistPart[] = useMemo(() => {
    if (!activeModule) return calculation.parts;
    const list = calculation.parts.filter((p) => p.moduleId === activeModule.id);
    return list.length > 0 ? list : calculation.parts;
  }, [activeModule, calculation.parts]);

  const [selectedPartId, setSelectedPartId] = useState<string | null>(initialPartId ?? null);

  useEffect(() => {
    if (initialPartId && calculation.parts.some((p) => p.id === initialPartId)) {
      setSelectedPartId(initialPartId);
    }
  }, [initialPartId, calculation.parts]);

  const activePart: CutlistPart | null = useMemo(() => {
    if (selectedPartId) {
      const foundInMod = moduleParts.find((p) => p.id === selectedPartId);
      if (foundInMod) return foundInMod;
    }
    // Prefer a front or beveled part first for richest CNC view
    return (
      moduleParts.find((p) => p.category === 'FRONT' || Boolean(p.bevel)) ??
      moduleParts[0] ??
      null
    );
  }, [moduleParts, selectedPartId]);

  const allDecors = useMemo(
    () => getWorkspaceDecors(project.customDecors),
    [project.customDecors]
  );

  if (!activeModule) {
    return (
      <div className="ws-empty-state">
        <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
          Brak szafek do wygenerowania przekroju 2D
        </div>
        <div style={{ fontSize: 'var(--text-xs)' }}>
          Dodaj moduł kuchenny lub szafę z katalogu po lewej, aby zobaczyć przekrój A-A oraz rysunek CNC formatki.
        </div>
      </div>
    );
  }

  // Resolve effective joinery rules for activeModule
  const joinery = {
    ...project.globalJoinery,
    ...(activeModule.joineryOverrides ?? {}),
  };
  const gaps = {
    ...project.globalGaps,
    ...(activeModule.gapOverrides ?? {}),
  };

  const corpTh = joinery.corpusThicknessMm;
  const frontTh = joinery.frontThicknessMm;
  const hdfTh = joinery.hdfThicknessMm;
  const isBaseUnit =
    activeModule.zone === 'KITCHEN' &&
    activeModule.yMm === 0 &&
    !activeModule.kind.startsWith('TALL_');
  const useStretchers = isBaseUnit && joinery.baseTopMode === 'STRETCHERS_100MM';
  const plinthH = activeModule.yMm === 0 ? activeModule.trims.plinthHeightMm : 0;
  const totalSideH = activeModule.heightMm + plinthH;
  const totalSideD = activeModule.depthMm + frontTh;

  // =========================================================================
  // LEFT SVG GEOMETRY: Side Section A-A (left half) + Front View (right half)
  // =========================================================================
  const secBox = { x: 34, y: 24, w: 164, h: 162 };
  const frBox = { x: 248, y: 24, w: 182, h: 162 };

  const sideScale = Math.min(
    secBox.w / Math.max(250, totalSideD + 40),
    secBox.h / Math.max(400, totalSideH + (isBaseUnit ? project.kitchenCountertopThicknessMm : 0))
  );
  const sOriginX = secBox.x + 16; // Front is on LEFT, Back wall is on RIGHT
  const sOriginBottomY = secBox.y + secBox.h - 6;
  const sx = (zFromFront: number) => sOriginX + zFromFront * sideScale;
  const sy = (yFromFloor: number) => sOriginBottomY - yFromFloor * sideScale;

  const cabBottomY = plinthH;
  const cabTopY = plinthH + activeModule.heightMm;
  const frontZ0 = 0;
  const corpZ0 = frontTh + 2;
  const corpZ1 = corpZ0 + activeModule.depthMm;

  const hasBackSlope = Boolean(activeModule.atticSlope?.hasBackSlope);
  const backKneeMm = hasBackSlope
    ? clampNum(activeModule.atticSlope!.backKneeHeightMm, 150, activeModule.heightMm)
    : activeModule.heightMm;
  const topDepthMm = hasBackSlope
    ? clampNum(activeModule.atticSlope!.topDepthMm, 100, activeModule.depthMm)
    : activeModule.depthMm;
  const backSlopeAngle =
    hasBackSlope && activeModule.depthMm > topDepthMm
      ? (Math.atan2(
          activeModule.heightMm - backKneeMm,
          activeModule.depthMm - topDepthMm
        ) *
          180) /
        Math.PI
      : 0;

  // HDF back Z position
  const hdfZ =
    joinery.backMountMode === 'GROOVED'
      ? corpZ1 - joinery.backGrooveSetbackMm - hdfTh
      : corpZ1;

  // Front elevation scaling
  const fScale = Math.min(
    frBox.w / Math.max(300, activeModule.widthMm),
    frBox.h / Math.max(400, totalSideH)
  );
  const fDrawW = activeModule.widthMm * fScale;
  const fOriginX = frBox.x + (frBox.w - fDrawW) / 2;
  const fOriginBottomY = frBox.y + frBox.h - 6;
  const fx = (mmX: number) => fOriginX + mmX * fScale;
  const fy = (mmY: number) => fOriginBottomY - mmY * fScale;

  const slope = activeModule.atticSlope;
  const hasLeftSlope =
    slope && (slope.sideSlopeMode === 'LEFT' || slope.sideSlopeMode === 'BOTH');
  const hasRightSlope =
    slope && (slope.sideSlopeMode === 'RIGHT' || slope.sideSlopeMode === 'BOTH');
  const leftKnee = hasLeftSlope
    ? clampNum(slope!.leftKneeHeightMm, 150, activeModule.heightMm)
    : activeModule.heightMm;
  const leftRun = hasLeftSlope
    ? clampNum(slope!.leftSlopeRunMm, 80, activeModule.widthMm)
    : 0;
  const rightKnee = hasRightSlope
    ? clampNum(slope!.rightKneeHeightMm, 150, activeModule.heightMm)
    : activeModule.heightMm;
  const rightRun = hasRightSlope
    ? clampNum(slope!.rightSlopeRunMm, 80, activeModule.widthMm - leftRun)
    : 0;

  const frontOutlinePts: Array<[number, number]> = [
    [fx(0), fy(cabBottomY)],
    [fx(activeModule.widthMm), fy(cabBottomY)],
  ];
  if (hasRightSlope) {
    frontOutlinePts.push([fx(activeModule.widthMm), fy(cabBottomY + rightKnee)]);
    frontOutlinePts.push([fx(activeModule.widthMm - rightRun), fy(cabTopY)]);
  } else {
    frontOutlinePts.push([fx(activeModule.widthMm), fy(cabTopY)]);
  }
  if (hasLeftSlope) {
    frontOutlinePts.push([fx(leftRun), fy(cabTopY)]);
    frontOutlinePts.push([fx(0), fy(cabBottomY + leftKnee)]);
  } else {
    frontOutlinePts.push([fx(0), fy(cabTopY)]);
  }

  return (
    <div className="ws-cross-section-grid">
      {/* =====================================================================
         LEFT BLUEPRINT: Cabinet Side Cross-Section A-A + Front Elevation
         ===================================================================== */}
      <div className="ws-blueprint-card">
        <div className="ws-blueprint-card-header">
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
            }}
          >
            Przekrój A-A i elewacja szafki
          </span>
          <select
            className="select tabular-nums"
            style={{ width: 210, height: 23, fontSize: '11px' }}
            aria-label="Wybierz szafkę do przekroju 2D"
            value={activeModule.id}
            onChange={(e) => onSelectModule(e.target.value)}
          >
            {project.modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} · {m.name} ({m.widthMm}×{m.heightMm})
              </option>
            ))}
          </select>
        </div>

        <div className="ws-blueprint-svg-wrap">
          <svg
            viewBox="0 0 460 212"
            role="img"
            aria-label={`Przekrój techniczny A-A modułu ${activeModule.code}`}
          >
            <text x="14" y="14" fill="#8A909E" fontSize="8.5" fontFamily="monospace">
              PRZEKRÓJ BOCZNY A-A ({joinery.assemblyMode === 'SIDES_THROUGH' ? 'BOKI PRZELOTOWE' : 'WIENIEC PRZELOT.'})
            </text>
            <text x="248" y="14" fill="#8A909E" fontSize="8.5" fontFamily="monospace">
              WIDOK FRONTOWY ({activeModule.code})
            </text>

            {/* Floor Baseline */}
            <line
              x1="12"
              y1={sOriginBottomY}
              x2="215"
              y2={sOriginBottomY}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
            <line
              x1="236"
              y1={fOriginBottomY}
              x2="446"
              y2={fOriginBottomY}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />

            {/* Plinth */}
            {plinthH > 0 && (
              <>
                <rect
                  x={sx(corpZ0 + 28)}
                  y={sy(plinthH)}
                  width={Math.max(4, (activeModule.depthMm - 40) * sideScale)}
                  height={plinthH * sideScale}
                  fill="rgba(255,255,255,0.05)"
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth="1"
                />
                <rect
                  x={fx(activeModule.trims.leftFillerWidthMm)}
                  y={fy(plinthH)}
                  width={Math.max(
                    8,
                    (activeModule.widthMm -
                      activeModule.trims.leftFillerWidthMm -
                      activeModule.trims.rightFillerWidthMm) *
                      fScale
                  )}
                  height={plinthH * fScale}
                  fill="rgba(255,255,255,0.05)"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="1"
                />
              </>
            )}

            {/* Carcass Side Envelope (with optional back slope) */}
            {activeModule.kind !== 'BASE_DISHWASHER' && (
              <>
                <polygon
                  points={
                    hasBackSlope
                      ? `${sx(corpZ0)},${sy(cabBottomY)} ${sx(corpZ1)},${sy(cabBottomY)} ${sx(
                          corpZ1
                        )},${sy(cabBottomY + backKneeMm)} ${sx(corpZ0 + topDepthMm)},${sy(
                          cabTopY
                        )} ${sx(corpZ0)},${sy(cabTopY)}`
                      : `${sx(corpZ0)},${sy(cabBottomY)} ${sx(corpZ1)},${sy(cabBottomY)} ${sx(
                          corpZ1
                        )},${sy(cabTopY)} ${sx(corpZ0)},${sy(cabTopY)}`
                  }
                  fill="rgba(255,255,255,0.04)"
                  stroke="#B8BEC9"
                  strokeWidth="1.2"
                />

                {/* Bottom Carcass Panel */}
                <rect
                  x={sx(corpZ0)}
                  y={sy(cabBottomY + corpTh)}
                  width={activeModule.depthMm * sideScale}
                  height={Math.max(2.2, corpTh * sideScale)}
                  fill="rgba(184,190,201,0.28)"
                  stroke="#F3F4F6"
                  strokeWidth="1"
                />

                {/* Top Panel OR Two 100mm Stretchers */}
                {useStretchers ? (
                  <>
                    <rect
                      x={sx(corpZ0)}
                      y={sy(cabTopY)}
                      width={Math.min(100, activeModule.depthMm * 0.3) * sideScale}
                      height={Math.max(2.2, corpTh * sideScale)}
                      fill="rgba(229,153,52,0.35)"
                      stroke="#E59934"
                      strokeWidth="1"
                    />
                    <rect
                      x={sx(corpZ1 - Math.min(100, activeModule.depthMm * 0.3))}
                      y={sy(cabTopY)}
                      width={Math.min(100, activeModule.depthMm * 0.3) * sideScale}
                      height={Math.max(2.2, corpTh * sideScale)}
                      fill="rgba(229,153,52,0.35)"
                      stroke="#E59934"
                      strokeWidth="1"
                    />
                  </>
                ) : (
                  <rect
                    x={sx(corpZ0)}
                    y={sy(cabTopY)}
                    width={topDepthMm * sideScale}
                    height={Math.max(2.2, corpTh * sideScale)}
                    fill="rgba(184,190,201,0.28)"
                    stroke="#F3F4F6"
                    strokeWidth="1"
                  />
                )}

                {/* Kitchen Countertop on Base Units */}
                {isBaseUnit && (
                  <rect
                    x={sx(frontZ0 - 18)}
                    y={sy(cabTopY + project.kitchenCountertopThicknessMm)}
                    width={(activeModule.depthMm + frontTh + 24) * sideScale}
                    height={Math.max(3, project.kitchenCountertopThicknessMm * sideScale)}
                    fill="rgba(229, 153, 52, 0.22)"
                    stroke="#E59934"
                    strokeWidth="1.2"
                  />
                )}

                {/* Back HDF (Applied vs Grooved) */}
                {!hasBackSlope ? (
                  <line
                    x1={sx(hdfZ)}
                    y1={sy(cabBottomY + 4)}
                    x2={sx(hdfZ)}
                    y2={sy(cabTopY - 4)}
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeDasharray={joinery.backMountMode === 'GROOVED' ? '4 2' : undefined}
                  />
                ) : (
                  <>
                    <line
                      x1={sx(hdfZ)}
                      y1={sy(cabBottomY + 4)}
                      x2={sx(hdfZ)}
                      y2={sy(cabBottomY + backKneeMm)}
                      stroke="#38BDF8"
                      strokeWidth="2"
                    />
                    <line
                      x1={sx(hdfZ)}
                      y1={sy(cabBottomY + backKneeMm)}
                      x2={sx(corpZ0 + topDepthMm)}
                      y2={sy(cabTopY)}
                      stroke="#E59934"
                      strokeWidth="2"
                    />
                  </>
                )}

                {/* Internal Shelves or Drawers in Side Section */}
                {activeModule.drawers && activeModule.drawers.count > 0 ? (
                  Array.from({ length: activeModule.drawers.count }, (_, idx) => {
                    const count = activeModule.drawers!.count;
                    const boxY =
                      cabBottomY +
                      35 +
                      ((activeModule.heightMm - 70) * idx) / Math.max(1, count);
                    const runnerLen = Math.min(
                      activeModule.depthMm - 25,
                      activeModule.drawers!.nominalRunnerLengthMm
                    );
                    return (
                      <rect
                        key={idx}
                        x={sx(corpZ0 + 6)}
                        y={sy(boxY + 85)}
                        width={runnerLen * sideScale}
                        height={Math.max(6, 85 * sideScale)}
                        fill="rgba(56, 189, 248, 0.1)"
                        stroke="rgba(56, 189, 248, 0.65)"
                        strokeWidth="1"
                      />
                    );
                  })
                ) : (
                  (() => {
                    const shelfTotal = Math.min(
                      7,
                      activeModule.wardrobeSections?.[0]?.shelfCount ?? activeModule.shelfCount
                    );
                    return Array.from({ length: shelfTotal }, (_, idx) => {
                      const ratio = (idx + 1) / (shelfTotal + 1);
                      const yFromBase = activeModule.heightMm * ratio;
                      let shelfD =
                        joinery.backMountMode === 'GROOVED'
                          ? activeModule.depthMm - joinery.backGrooveSetbackMm - hdfTh - 8
                          : activeModule.depthMm - 15;
                      if (hasBackSlope && yFromBase > backKneeMm) {
                        const t =
                          (yFromBase - backKneeMm) /
                          Math.max(1, activeModule.heightMm - backKneeMm);
                        const availD =
                          activeModule.depthMm - t * (activeModule.depthMm - topDepthMm);
                        shelfD = Math.min(shelfD, availD - 18);
                      }
                      return (
                        <line
                          key={idx}
                          x1={sx(corpZ0 + 10)}
                          y1={sy(cabBottomY + yFromBase)}
                          x2={sx(corpZ0 + Math.max(40, shelfD))}
                          y2={sy(cabBottomY + yFromBase)}
                          stroke="rgba(255,255,255,0.55)"
                          strokeWidth="1.6"
                        />
                      );
                    });
                  })()
                )}
              </>
            )}

            {/* Front Panel in Side Section (showing Gola or Drop Front) */}
            {(() => {
              const dropExtra =
                activeModule.handleSystem === 'DROP_FRONT_WALL'
                  ? activeModule.dropFrontWallMm ?? 18
                  : 0;
              const golaTopDed =
                activeModule.handleSystem === 'GOLA_L_C' && isBaseUnit ? 26 : gaps.marginTopMm;
              const fBottom = cabBottomY + gaps.marginBottomMm - dropExtra;
              const fTop = cabTopY - golaTopDed;
              return (
                <>
                  <rect
                    x={sx(frontZ0)}
                    y={sy(fTop)}
                    width={Math.max(2.6, frontTh * sideScale)}
                    height={Math.max(8, (fTop - fBottom) * sideScale)}
                    fill="rgba(229, 153, 52, 0.45)"
                    stroke="#E59934"
                    strokeWidth="1.2"
                  />
                  {activeModule.handleSystem === 'GOLA_L_C' && isBaseUnit && (
                    <path
                      d={`M${sx(corpZ0)},${sy(cabTopY)} h${-10 * sideScale} v${
                        18 * sideScale
                      } h${10 * sideScale}`}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="1.4"
                    />
                  )}
                </>
              );
            })()}

            {/* Side Section Labels */}
            <text
              x={sx(corpZ0 + activeModule.depthMm / 2)}
              y={sOriginBottomY + 13}
              textAnchor="middle"
              fill="#F3F4F6"
              fontSize="8.2"
              fontFamily="monospace"
            >
              Gł. {activeModule.depthMm}+{frontTh} mm
            </text>
            <text
              x={sx(corpZ1) + 5}
              y={sy(cabBottomY + activeModule.heightMm / 2)}
              fill="#B8BEC9"
              fontSize="8"
              fontFamily="monospace"
            >
              H={activeModule.heightMm}
            </text>
            <text
              x={sx(corpZ1) + 5}
              y={sy(cabBottomY + activeModule.heightMm / 2) + 11}
              fill="#38BDF8"
              fontSize="7.6"
              fontFamily="monospace"
            >
              HDF:{joinery.backMountMode === 'GROOVED' ? `nut ${joinery.backGrooveSetbackMm}` : 'nakł.'}
            </text>
            {hasBackSlope && (
              <text
                x={sx(corpZ0 + topDepthMm) + 4}
                y={sy(cabTopY) + 8}
                fill="#E59934"
                fontSize="8"
                fontWeight="bold"
                fontFamily="monospace"
              >
                β={formatDeg(backSlopeAngle)}
              </text>
            )}

            {/* Front Elevation Polygon */}
            <polygon
              points={frontOutlinePts
                .map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`)
                .join(' ')}
              fill="rgba(229, 153, 52, 0.08)"
              stroke="#E59934"
              strokeWidth="1.5"
            />

            {/* Door / Drawer Front Splits on Front Elevation */}
            {activeModule.drawers && activeModule.drawers.count > 0 ? (
              Array.from({ length: activeModule.drawers.count - 1 }, (_, i) => {
                const ySplit =
                  cabBottomY +
                  (activeModule.heightMm * (i + 1)) / activeModule.drawers!.count;
                return (
                  <line
                    key={i}
                    x1={fx(0)}
                    y1={fy(ySplit)}
                    x2={fx(activeModule.widthMm)}
                    y2={fy(ySplit)}
                    stroke="#E59934"
                    strokeWidth="1"
                  />
                );
              })
            ) : (
              (() => {
                const leafCount = Math.max(
                  1,
                  activeModule.slidingSystem?.doorCount ?? activeModule.doorCount
                );
                return Array.from({ length: leafCount - 1 }, (_, i) => {
                  const xSplit = (activeModule.widthMm * (i + 1)) / leafCount;
                  return (
                    <line
                      key={i}
                      x1={fx(xSplit)}
                      y1={fy(cabBottomY)}
                      x2={fx(xSplit)}
                      y2={fy(cabTopY)}
                      stroke="rgba(229, 153, 52, 0.7)"
                      strokeWidth="1"
                      strokeDasharray={activeModule.slidingSystem ? '3 2' : undefined}
                    />
                  );
                });
              })()
            )}

            <text
              x={fx(activeModule.widthMm / 2)}
              y={fOriginBottomY + 13}
              textAnchor="middle"
              fill="#F3F4F6"
              fontSize="8.2"
              fontFamily="monospace"
            >
              Szer. {activeModule.widthMm} mm · Płyta {corpTh}/{frontTh} mm
            </text>
          </svg>
        </div>
      </div>

      {/* =====================================================================
         RIGHT BLUEPRINT: ViyarPro CNC Part Drawing (Edges, Ø35, Groove, Bevel)
         ===================================================================== */}
      <div className="ws-blueprint-card">
        <div className="ws-blueprint-card-header">
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--accent)',
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
            }}
          >
            Rysunek wykonawczy formatki CNC (ViyarPro)
          </span>

          <select
            className="select tabular-nums"
            style={{ width: 235, height: 23, fontSize: '11px' }}
            aria-label="Wybierz formatkę do rysunku CNC"
            value={activePart?.id ?? ''}
            onChange={(e) => setSelectedPartId(e.target.value)}
          >
            {moduleParts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.symbol} · {p.partName} ({formatMm(p.lengthCutMm)}×{formatMm(p.widthCutMm)})
              </option>
            ))}
          </select>
        </div>

        <div className="ws-blueprint-svg-wrap">
          {!activePart ? (
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              Brak formatek dla wybranego modułu.
            </div>
          ) : (
            (() => {
              const p = activePart;
              const dec = resolveDecorUi(p.decorId, allDecors, project.customDecors);
              const viyarSku = p.viyarArticleCode ?? dec.viyarArticleCode ?? p.decorId;
              const viyarEdge = p.viyarEdgeCode ?? dec.viyarEdgeArticleCode;
              const milling = p.frontMillingProfile ?? dec.frontMillingProfile;

              // Draw part horizontally: X = lengthFinishedMm (Długość), Y = widthFinishedMm (Szerokość)
              // Unless it has hingeDrilling or bevel where vertical orientation (width x height) is clearer:
              // Note: in CutlistPart, lengthFinishedMm is dim 1 (along D1/D2), widthFinishedMm is dim 2 (along S1/S2).
              const L = Math.max(40, p.lengthFinishedMm);
              const W = Math.max(40, p.widthFinishedMm);

              const padX = 68;
              const padY = 34;
              const availW = 290 - padX * 2;
              const availH = 212 - padY * 2;
              const scale = Math.min(availW / L, availH / W);
              const drawL = Math.max(48, L * scale);
              const drawW = Math.max(36, W * scale);

              const x0 = 26 + (250 - drawL) / 2;
              const y0 = 22 + (164 - drawW) / 2;
              const x1 = x0 + drawL;
              const y1 = y0 + drawW;

              // Bevel polygon if attic sloped part (laid horizontally: X = L = height, Y = W = width/depth)
              let bevelPoly: string | null = null;
              if (p.bevel) {
                if (p.bevel.shape === 'BACK_SLOPE_TRAPEZOID') {
                  const rearKneeMm = Math.min(p.bevel.heightLeftMm, p.bevel.heightRightMm);
                  const xKnee = x0 + drawL * clampNum(rearKneeMm / L, 0, 1);
                  const yTopEnd =
                    y1 - drawW * clampNum((p.bevel.depthTopMm ?? W * 0.55) / W, 0.1, 1);
                  bevelPoly = `${x0.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(
                    1
                  )} ${x1.toFixed(1)},${yTopEnd.toFixed(1)} ${xKnee.toFixed(1)},${y0.toFixed(
                    1
                  )} ${x0.toFixed(1)},${y0.toFixed(1)}`;
                } else {
                  const xTopL = x0 + drawL * clampNum(p.bevel.heightLeftMm / L, 0, 1);
                  const xTopR = x0 + drawL * clampNum(p.bevel.heightRightMm / L, 0, 1);
                  bevelPoly = `${x0.toFixed(1)},${y0.toFixed(1)} ${xTopL.toFixed(
                    1
                  )},${y0.toFixed(1)} ${xTopR.toFixed(1)},${y1.toFixed(1)} ${x0.toFixed(
                    1
                  )},${y1.toFixed(1)}`;
                }
              }

              return (
                <svg
                  viewBox="0 0 460 212"
                  role="img"
                  aria-label={`Rysunek CNC formatki ${p.symbol}`}
                >
                  {/* Base rectangle / bevel contour */}
                  {bevelPoly ? (
                    <>
                      <rect
                        x={x0}
                        y={y0}
                        width={drawL}
                        height={drawW}
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.18)"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                      />
                      <polygon
                        points={bevelPoly}
                        fill="rgba(229, 153, 52, 0.09)"
                        stroke="#E59934"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </>
                  ) : (
                    <rect
                      x={x0}
                      y={y0}
                      width={drawL}
                      height={drawW}
                      fill="rgba(255, 255, 255, 0.04)"
                      stroke="none"
                    />
                  )}

                  {/* 4 Color-Coded Edges: Góra D1, Dół D2, Lewo S1, Prawo S2 */}
                  {!bevelPoly && (
                    <>
                      {/* Góra D1 */}
                      <line
                        x1={x0}
                        y1={y0}
                        x2={x1}
                        y2={y0}
                        stroke={edgeStrokeColor(p.edgeD1Mm)}
                        strokeWidth={edgeStrokeWidth(p.edgeD1Mm)}
                        strokeDasharray={p.edgeD1Mm === 0 ? '3 2' : undefined}
                      />
                      {/* Dół D2 */}
                      <line
                        x1={x0}
                        y1={y1}
                        x2={x1}
                        y2={y1}
                        stroke={edgeStrokeColor(p.edgeD2Mm)}
                        strokeWidth={edgeStrokeWidth(p.edgeD2Mm)}
                        strokeDasharray={p.edgeD2Mm === 0 ? '3 2' : undefined}
                      />
                      {/* Lewo S1 */}
                      <line
                        x1={x0}
                        y1={y0}
                        x2={x0}
                        y2={y1}
                        stroke={edgeStrokeColor(p.edgeS1Mm)}
                        strokeWidth={edgeStrokeWidth(p.edgeS1Mm)}
                        strokeDasharray={p.edgeS1Mm === 0 ? '3 2' : undefined}
                      />
                      {/* Prawo S2 */}
                      <line
                        x1={x1}
                        y1={y0}
                        x2={x1}
                        y2={y1}
                        stroke={edgeStrokeColor(p.edgeS2Mm)}
                        strokeWidth={edgeStrokeWidth(p.edgeS2Mm)}
                        strokeDasharray={p.edgeS2Mm === 0 ? '3 2' : undefined}
                      />
                    </>
                  )}

                  {/* Edge Labels around Part */}
                  <text
                    x={(x0 + x1) / 2}
                    y={y0 - 6}
                    textAnchor="middle"
                    fill={p.edgeD1Mm > 0 ? '#E59934' : '#8A909E'}
                    fontSize="8"
                    fontFamily="monospace"
                  >
                    Góra D1: {p.edgeD1Mm > 0 ? `${p.edgeD1Mm} mm` : '0'}
                  </text>
                  <text
                    x={(x0 + x1) / 2}
                    y={y1 + 12}
                    textAnchor="middle"
                    fill={p.edgeD2Mm > 0 ? '#E59934' : '#8A909E'}
                    fontSize="8"
                    fontFamily="monospace"
                  >
                    Dół D2: {p.edgeD2Mm > 0 ? `${p.edgeD2Mm} mm` : '0'}
                  </text>
                  <text
                    x={x0 - 5}
                    y={(y0 + y1) / 2}
                    textAnchor="end"
                    fill={p.edgeS1Mm > 0 ? '#38BDF8' : '#8A909E'}
                    fontSize="7.8"
                    fontFamily="monospace"
                  >
                    S1:{p.edgeS1Mm}
                  </text>
                  <text
                    x={x1 + 5}
                    y={(y0 + y1) / 2}
                    textAnchor="start"
                    fill={p.edgeS2Mm > 0 ? '#38BDF8' : '#8A909E'}
                    fontSize="7.8"
                    fontFamily="monospace"
                  >
                    S2:{p.edgeS2Mm}
                  </text>

                  {/* BelViso Front Milling Overlay */}
                  {milling === 'BELVISO_SHAKER_FRAME' || milling === 'BELVISO_MICRO_FRAME' ? (
                    <rect
                      x={x0 + Math.min(14, drawL * 0.14)}
                      y={y0 + Math.min(14, drawW * 0.14)}
                      width={Math.max(8, drawL - Math.min(28, drawL * 0.28))}
                      height={Math.max(8, drawW - Math.min(28, drawW * 0.28))}
                      fill="none"
                      stroke="rgba(229, 153, 52, 0.65)"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                  ) : milling === 'BELVISO_JPULL' ? (
                    <rect
                      x={x0 + 2}
                      y={y0 + 2}
                      width={Math.max(8, drawL - 4)}
                      height={Math.min(8, drawW * 0.12)}
                      fill="rgba(229, 153, 52, 0.25)"
                      stroke="#E59934"
                      strokeWidth="0.9"
                    />
                  ) : null}

                  {/* HDF Groove Track */}
                  {p.groove && (
                    <line
                      x1={p.groove.axis === 'LENGTH' ? x0 + 2 : x0 + 10}
                      y1={p.groove.axis === 'LENGTH' ? y1 - 8 : y0 + 2}
                      x2={p.groove.axis === 'LENGTH' ? x1 - 2 : x0 + 10}
                      y2={p.groove.axis === 'LENGTH' ? y1 - 8 : y1 - 2}
                      stroke="#38BDF8"
                      strokeWidth="1.8"
                      strokeDasharray="4 2"
                    />
                  )}

                  {/* Ø35x13mm Hinge Cup Drillings with Crosshairs */}
                  {p.hingeDrilling &&
                    p.hingeDrilling.cupOffsetsFromBottomMm.map((offsetMm, idx) => {
                      // Map offset along lengthFinishedMm (horizontal X on sheet)
                      const t = clampNum(offsetMm / Math.max(1, L), 0.08, 0.92);
                      const cx = x0 + t * drawL;
                      const cy =
                        p.hingeDrilling!.mountingSide === 'RIGHT' ? y1 - 9 : y0 + 9;
                      return (
                        <g key={idx}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r="4.6"
                            fill="rgba(46, 160, 115, 0.25)"
                            stroke="#2EA073"
                            strokeWidth="1.2"
                          />
                          <line
                            x1={cx - 6}
                            y1={cy}
                            x2={cx + 6}
                            y2={cy}
                            stroke="#2EA073"
                            strokeWidth="0.8"
                          />
                          <line
                            x1={cx}
                            y1={cy - 6}
                            x2={cx}
                            y2={cy + 6}
                            stroke="#2EA073"
                            strokeWidth="0.8"
                          />
                        </g>
                      );
                    })}

                  {/* Grain Direction Arrow */}
                  {p.grainMode !== 'NONE' && (
                    <g opacity="0.55">
                      {p.grainMode === 'LENGTH' ? (
                        <line
                          x1={x0 + drawL * 0.28}
                          y1={(y0 + y1) / 2}
                          x2={x0 + drawL * 0.72}
                          y2={(y0 + y1) / 2}
                          stroke="#F3F4F6"
                          strokeWidth="1.2"
                        />
                      ) : (
                        <line
                          x1={(x0 + x1) / 2}
                          y1={y0 + drawW * 0.25}
                          x2={(x0 + x1) / 2}
                          y2={y0 + drawW * 0.75}
                          stroke="#F3F4F6"
                          strokeWidth="1.2"
                        />
                      )}
                    </g>
                  )}

                  {/* Right Technical Specification Block (x = 278..452) */}
                  <rect
                    x="278"
                    y="12"
                    width="174"
                    height="188"
                    rx="4"
                    fill="rgba(255,255,255,0.03)"
                    stroke="rgba(255,255,255,0.12)"
                  />

                  <text
                    x="286"
                    y="27"
                    fill="#E59934"
                    fontSize="9"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {p.symbol} ({p.quantity} szt.)
                  </text>
                  <text x="286" y="40" fill="#F3F4F6" fontSize="8.3" fontFamily="sans-serif">
                    {p.partName.slice(0, 28)}
                  </text>

                  <text x="286" y="56" fill="#8A909E" fontSize="7.6" fontFamily="monospace">
                    WYMIAR PIŁOWY / CIĘCIA (VIYAR):
                  </text>
                  <text
                    x="286"
                    y="68"
                    fill="#E59934"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {formatMm(p.lengthCutMm)} × {formatMm(p.widthCutMm)} × {p.thicknessMm} mm
                  </text>

                  <text x="286" y="82" fill="#B8BEC9" fontSize="8" fontFamily="monospace">
                    Gotowy: {formatMm(p.lengthFinishedMm)} × {formatMm(p.widthFinishedMm)} mm
                  </text>

                  <text x="286" y="97" fill="#38BDF8" fontSize="7.8" fontFamily="monospace">
                    art. {String(viyarSku).slice(0, 24)}
                  </text>
                  {viyarEdge && (
                    <text x="286" y="109" fill="#8A909E" fontSize="7.4" fontFamily="monospace">
                      obr. {viyarEdge.slice(0, 25)}
                    </text>
                  )}
                  <text x="286" y="121" fill="#B8BEC9" fontSize="7.6" fontFamily="monospace">
                    Słój: {GRAIN_MODE_LABELS[p.grainMode]?.short}
                    {p.sheetSizeLabel ? ` · ${p.sheetSizeLabel}` : ''}
                  </text>

                  {p.hingeDrilling && (
                    <>
                      <text x="286" y="137" fill="#2EA073" fontSize="7.8" fontFamily="monospace">
                        Ø35×13 ({p.hingeDrilling.mountingSide}, X={p.hingeDrilling.edgeOffsetMm}):
                      </text>
                      <text x="286" y="148" fill="#2EA073" fontSize="7.8" fontFamily="monospace">
                        Y=[{p.hingeDrilling.cupOffsetsFromBottomMm.map(formatMm).join(', ')}] mm
                      </text>
                    </>
                  )}

                  {p.groove && (
                    <text x="286" y="162" fill="#38BDF8" fontSize="7.6" fontFamily="monospace">
                      Nut HDF: ods.{p.groove.offsetFromEdgeMm} · {p.groove.widthMm}×{p.groove.depthMm} mm
                    </text>
                  )}

                  {p.bevel && (
                    <text x="286" y="176" fill="#E59934" fontSize="7.8" fontFamily="monospace">
                      Skos ∠{formatDeg(p.bevel.bevelAngleDeg)} · L={formatMm(p.bevel.slopedEdgeLengthMm)}
                    </text>
                  )}

                  {milling && milling !== 'FLAT' && (
                    <text x="286" y="190" fill="#E59934" fontSize="7.5" fontFamily="monospace">
                      {FRONT_MILLING_LABELS[milling].slice(0, 27)}
                    </text>
                  )}
                </svg>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
};
