import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AtticBlueprintLines,
  FloorPlanCalibrationLine,
  FloorPlanConfig,
  StolarzProject,
} from '../../types/domain';
import {
  AngleBevelIcon,
  BlueprintPlanIcon,
  CloseIcon,
  CrosshairCalibrateIcon,
  FolderOpenIcon,
} from './Icons';
import {
  BUNDLED_HOUSE_BLUEPRINT_URL,
  clampNum,
  formatDeg,
  formatMm,
  HOUSE_BLUEPRINT_ROOM_PRESETS,
  solveWorkspaceAtticLines,
  type HouseBlueprintRoomPreset,
} from './workspaceConstants';

export interface ApplyFloorPlanPayload {
  floorPlan: FloorPlanConfig | null;
  roomWidthMm: number;
  roomDepthMm: number;
  roomHeightMm: number;
  applySlopeToAtticModules: boolean;
}

export interface FloorPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: StolarzProject;
  onApplyFloorPlan: (payload: ApplyFloorPlanPayload) => void;
}

type PointerToolMode = 'CROP' | 'CALIBRATE';

const DEFAULT_ATTIC_LINES: AtticBlueprintLines = {
  enabled: false,
  slopeSide: 'BOTH',
  line1HeightMm: 1400,
  line1DistanceFromWallMm: 400,
  line2HeightMm: 2200,
  line2DistanceFromWallMm: 1200,
  kneeWallOverrideMm: 1000,
};

export const FloorPlanModal: React.FC<FloorPlanModalProps> = ({
  isOpen,
  onClose,
  project,
  onApplyFloorPlan,
}) => {
  const existing = project.floorPlan;

  const [imageDataUrl, setImageDataUrl] = useState<string>(
    existing?.imageDataUrl ?? BUNDLED_HOUSE_BLUEPRINT_URL
  );
  const [fileName, setFileName] = useState<string>(
    existing?.fileName ?? 'projekt-domu-parter-poddasze.jpg'
  );
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: existing?.imageNaturalWidthPx ?? 1000,
    h: existing?.imageNaturalHeightPx ?? 1414,
  });
  const [floorLevel, setFloorLevel] = useState<'GROUND' | 'ATTIC'>(
    existing?.floorLevel ?? 'GROUND'
  );
  const [cropNorm, setCropNorm] = useState<[number, number, number, number]>(
    existing?.cropNorm ?? [0.098, 0.194, 0.274, 0.155]
  );
  const [mmPerPixel, setMmPerPixel] = useState<number>(existing?.mmPerPixel ?? 10);
  const [roomWidthMm, setRoomWidthMm] = useState<number>(project.roomWidthMm);
  const [roomDepthMm, setRoomDepthMm] = useState<number>(project.roomDepthMm);
  const [roomHeightMm, setRoomHeightMm] = useState<number>(project.roomHeightMm);
  const [opacity, setOpacity] = useState<number>(existing?.opacity ?? 0.68);
  const [visibleIn3D, setVisibleIn3D] = useState<boolean>(existing?.visibleIn3D ?? true);
  const [offsetXMm, setOffsetXMm] = useState<number>(existing?.offsetXMm ?? 0);
  const [offsetZMm, setOffsetZMm] = useState<number>(existing?.offsetZMm ?? 0);

  const [toolMode, setToolMode] = useState<PointerToolMode>('CROP');
  const [calibP1, setCalibP1] = useState<[number, number] | null>(
    existing?.calibration?.p1Norm ?? null
  );
  const [calibP2, setCalibP2] = useState<[number, number] | null>(
    existing?.calibration?.p2Norm ?? null
  );
  const [calibInputValue, setCalibInputValue] = useState<number>(
    existing?.calibration ? Math.round(existing.calibration.realLengthMm / 10) : 900
  );
  const [calibUnit, setCalibUnit] = useState<'cm' | 'mm'>('cm');

  const [atticLines, setAtticLines] = useState<AtticBlueprintLines>(
    existing?.atticLines ?? DEFAULT_ATTIC_LINES
  );
  const [applySlopeToAtticModules, setApplySlopeToAtticModules] = useState<boolean>(true);

  const [dragCropStart, setDragCropStart] = useState<[number, number] | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const svgOverlayRef = useRef<SVGSVGElement | null>(null);

  // Sync state when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const fp = project.floorPlan;
    if (fp) {
      setImageDataUrl(fp.imageDataUrl);
      setFileName(fp.fileName);
      setNaturalSize({
        w: fp.imageNaturalWidthPx || 1000,
        h: fp.imageNaturalHeightPx || 1414,
      });
      setFloorLevel(fp.floorLevel);
      setCropNorm(fp.cropNorm);
      setMmPerPixel(fp.mmPerPixel);
      setOpacity(fp.opacity);
      setVisibleIn3D(fp.visibleIn3D);
      setOffsetXMm(fp.offsetXMm);
      setOffsetZMm(fp.offsetZMm);
      setCalibP1(fp.calibration?.p1Norm ?? null);
      setCalibP2(fp.calibration?.p2Norm ?? null);
      if (fp.calibration) {
        setCalibInputValue(
          calibUnit === 'cm'
            ? Number((fp.calibration.realLengthMm / 10).toFixed(1))
            : fp.calibration.realLengthMm
        );
      }
      setAtticLines(fp.atticLines ?? DEFAULT_ATTIC_LINES);
    }
    setRoomWidthMm(project.roomWidthMm);
    setRoomDepthMm(project.roomDepthMm);
    setRoomHeightMm(project.roomHeightMm);
  }, [isOpen, project]);

  // Escape dismissal
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const solvedSlope = useMemo(
    () => solveWorkspaceAtticLines(atticLines, roomHeightMm),
    [atticLines, roomHeightMm]
  );

  if (!isOpen) return null;

  const getNormalizedPoint = (e: React.PointerEvent<SVGSVGElement>): [number, number] => {
    const rect = svgOverlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return [0.5, 0.5];
    const nx = clampNum((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clampNum((e.clientY - rect.top) / rect.height, 0, 1);
    return [Number(nx.toFixed(4)), Number(ny.toFixed(4))];
  };

  const recomputeScaleFromPoints = (
    p1: [number, number] | null,
    p2: [number, number] | null,
    rawVal: number,
    unit: 'cm' | 'mm',
    crop: [number, number, number, number]
  ) => {
    if (!p1 || !p2) return;
    const realMm = unit === 'cm' ? rawVal * 10 : rawVal;
    if (!Number.isFinite(realMm) || realMm <= 10) return;

    const dxPx = (p2[0] - p1[0]) * naturalSize.w;
    const dyPx = (p2[1] - p1[1]) * naturalSize.h;
    const distPx = Math.hypot(dxPx, dyPx);
    if (distPx < 4) return;

    const nextMmPerPx = realMm / distPx;
    setMmPerPixel(Number(nextMmPerPx.toFixed(4)));

    const cropWmm = clampNum(Math.round(crop[2] * naturalSize.w * nextMmPerPx), 600, 15000);
    const cropDmm = clampNum(Math.round(crop[3] * naturalSize.h * nextMmPerPx), 600, 15000);
    setRoomWidthMm(cropWmm);
    setRoomDepthMm(cropDmm);
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getNormalizedPoint(e);
    if (toolMode === 'CALIBRATE') {
      if (!calibP1 || (calibP1 && calibP2)) {
        setCalibP1(pt);
        setCalibP2(null);
      } else {
        setCalibP2(pt);
        recomputeScaleFromPoints(calibP1, pt, calibInputValue, calibUnit, cropNorm);
      }
      return;
    }

    // CROP drag start
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragCropStart(pt);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (toolMode !== 'CROP' || !dragCropStart) return;
    const pt = getNormalizedPoint(e);
    const x = Math.min(dragCropStart[0], pt[0]);
    const y = Math.min(dragCropStart[1], pt[1]);
    const w = Math.max(0.03, Math.abs(pt[0] - dragCropStart[0]));
    const h = Math.max(0.03, Math.abs(pt[1] - dragCropStart[1]));
    const nextCrop: [number, number, number, number] = [
      Number(x.toFixed(4)),
      Number(y.toFixed(4)),
      Number(Math.min(1 - x, w).toFixed(4)),
      Number(Math.min(1 - y, h).toFixed(4)),
    ];
    setCropNorm(nextCrop);

    if (mmPerPixel > 0) {
      setRoomWidthMm(clampNum(Math.round(nextCrop[2] * naturalSize.w * mmPerPixel), 600, 15000));
      setRoomDepthMm(clampNum(Math.round(nextCrop[3] * naturalSize.h * mmPerPixel), 600, 15000));
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragCropStart) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore capture release error
      }
      setDragCropStart(null);
    }
  };

  const handleApplyRoomPreset = (preset: HouseBlueprintRoomPreset) => {
    setImageDataUrl(BUNDLED_HOUSE_BLUEPRINT_URL);
    setFileName('projekt-domu-parter-poddasze.jpg');
    setFloorLevel(preset.floorLevel);
    setCropNorm(preset.cropNorm);
    setRoomWidthMm(preset.roomWidthMm);
    setRoomDepthMm(preset.roomDepthMm);
    setRoomHeightMm(preset.roomHeightMm);
    setVisibleIn3D(true);
    if (naturalSize.w > 0 && preset.cropNorm[2] > 0) {
      setMmPerPixel(
        Number((preset.roomWidthMm / (preset.cropNorm[2] * naturalSize.w)).toFixed(4))
      );
    }
    if (preset.atticLines) {
      setAtticLines(preset.atticLines);
      setApplySlopeToAtticModules(true);
    } else {
      setAtticLines({ ...DEFAULT_ATTIC_LINES, enabled: false });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setFileName(file.name);
        setCropNorm([0.08, 0.08, 0.84, 0.84]);
        setCalibP1(null);
        setCalibP2(null);
        setToolMode('CALIBRATE');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCommit = () => {
    const calibration: FloorPlanCalibrationLine | undefined =
      calibP1 && calibP2
        ? {
            p1Norm: calibP1,
            p2Norm: calibP2,
            realLengthMm: calibUnit === 'cm' ? calibInputValue * 10 : calibInputValue,
          }
        : undefined;

    const nextFloorPlan: FloorPlanConfig = {
      imageDataUrl,
      fileName,
      imageNaturalWidthPx: naturalSize.w,
      imageNaturalHeightPx: naturalSize.h,
      floorLevel,
      cropNorm,
      calibration,
      mmPerPixel,
      offsetXMm,
      offsetZMm,
      opacity: clampNum(opacity, 0.1, 1),
      visibleIn3D,
      atticLines: atticLines.enabled ? atticLines : undefined,
    };

    onApplyFloorPlan({
      floorPlan: nextFloorPlan,
      roomWidthMm: clampNum(Math.round(roomWidthMm), 600, 15000),
      roomDepthMm: clampNum(Math.round(roomDepthMm), 600, 15000),
      roomHeightMm: clampNum(Math.round(roomHeightMm), 1200, 4500),
      applySlopeToAtticModules: atticLines.enabled && applySlopeToAtticModules,
    });
    onClose();
  };

  const handleRemoveUnderlay = () => {
    onApplyFloorPlan({
      floorPlan: null,
      roomWidthMm,
      roomDepthMm,
      roomHeightMm,
      applySlopeToAtticModules: false,
    });
    onClose();
  };

  const [cx, cy, cw, ch] = cropNorm;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Rzut architektoniczny domu i kalibracja skali">
      <div className="modal-dialog ws-modal-wide">
        {/* Header */}
        <div className="cad-pane-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BlueprintPlanIcon size={16} />
            <span style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>
              Rzut domu 2D/3D, kalibracja skali i linie skosu poddasza
            </span>
            <span className="badge badge-amber tabular-nums">
              {formatMm(roomWidthMm)} × {formatMm(roomDepthMm)} × H{formatMm(roomHeightMm)} mm
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <kbd>Esc</kbd>
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-icon"
              aria-label="Zamknij okno rzutu domu"
              onClick={onClose}
            >
              <CloseIcon size={14} />
            </button>
          </div>
        </div>

        {/* Body Split: Left Blueprint Canvas + Right Controls */}
        <div className="ws-modal-body-split">
          {/* Left: Blueprint Interactive Canvas */}
          <div className="ws-blueprint-stage">
            <div
              className="cad-pane-header"
              style={{ backgroundColor: 'var(--bg-surface)', flexWrap: 'wrap' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FolderOpenIcon size={13} />
                  <span>Wgraj rzut JPG / PNG / WEBP</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    imageDataUrl === BUNDLED_HOUSE_BLUEPRINT_URL
                      ? 'btn-amber-outline'
                      : 'btn-secondary'
                  }`}
                  onClick={() => handleApplyRoomPreset(HOUSE_BLUEPRINT_ROOM_PRESETS[0])}
                >
                  <span>Wbudowany projekt domu (Parter + Poddasze)</span>
                </button>
              </div>

              <div className="tabs" role="tablist" aria-label="Narzędzie na rzucie">
                <button
                  type="button"
                  role="tab"
                  aria-selected={toolMode === 'CROP'}
                  className={`tab ${toolMode === 'CROP' ? 'tab-active' : ''}`}
                  onClick={() => setToolMode('CROP')}
                >
                  1. Kadruj pokój
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={toolMode === 'CALIBRATE'}
                  className={`tab ${toolMode === 'CALIBRATE' ? 'tab-active' : ''}`}
                  onClick={() => setToolMode('CALIBRATE')}
                >
                  <CrosshairCalibrateIcon size={12} />
                  <span>2. Kalibruj skalę (2 pkt)</span>
                </button>
              </div>
            </div>

            <div className="ws-blueprint-canvas-wrap">
              <div className="ws-blueprint-img-box">
                <img
                  src={imageDataUrl}
                  alt={`Rzut architektoniczny: ${fileName}`}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                    }
                  }}
                />
                <svg
                  ref={svgOverlayRef}
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  className="ws-blueprint-overlay-svg"
                  onPointerDown={handleSvgPointerDown}
                  onPointerMove={handleSvgPointerMove}
                  onPointerUp={handleSvgPointerUp}
                >
                  {/* Dimmed exterior mask */}
                  <path
                    d={`M0,0 H1000 V1000 H0 Z M${cx * 1000},${cy * 1000} V${(cy + ch) * 1000} H${
                      (cx + cw) * 1000
                    } V${cy * 1000} Z`}
                    fill="rgba(9, 10, 13, 0.52)"
                    fillRule="evenodd"
                  />

                  {/* Active room crop rectangle */}
                  <rect
                    x={cx * 1000}
                    y={cy * 1000}
                    width={cw * 1000}
                    height={ch * 1000}
                    fill="rgba(229, 153, 52, 0.09)"
                    stroke="#E59934"
                    strokeWidth="3"
                  />

                  {/* Attic H=140cm and H=220cm preview lines inside crop */}
                  {atticLines.enabled && roomDepthMm > 200 && (
                    <g>
                      {(atticLines.slopeSide === 'LEFT' || atticLines.slopeSide === 'BOTH') && (
                        <>
                          <line
                            x1={cx * 1000}
                            y1={(cy + (atticLines.line1DistanceFromWallMm / roomDepthMm) * ch) * 1000}
                            x2={(cx + cw) * 1000}
                            y2={(cy + (atticLines.line1DistanceFromWallMm / roomDepthMm) * ch) * 1000}
                            stroke="#EF4444"
                            strokeWidth="2"
                            strokeDasharray="10 6"
                          />
                          <line
                            x1={cx * 1000}
                            y1={(cy + (atticLines.line2DistanceFromWallMm / roomDepthMm) * ch) * 1000}
                            x2={(cx + cw) * 1000}
                            y2={(cy + (atticLines.line2DistanceFromWallMm / roomDepthMm) * ch) * 1000}
                            stroke="#2EA073"
                            strokeWidth="2"
                            strokeDasharray="10 6"
                          />
                        </>
                      )}
                      {(atticLines.slopeSide === 'RIGHT' || atticLines.slopeSide === 'BOTH') && (
                        <>
                          <line
                            x1={cx * 1000}
                            y1={
                              (cy + ch - (atticLines.line1DistanceFromWallMm / roomDepthMm) * ch) *
                              1000
                            }
                            x2={(cx + cw) * 1000}
                            y2={
                              (cy + ch - (atticLines.line1DistanceFromWallMm / roomDepthMm) * ch) *
                              1000
                            }
                            stroke="#EF4444"
                            strokeWidth="2"
                            strokeDasharray="10 6"
                          />
                          <line
                            x1={cx * 1000}
                            y1={
                              (cy + ch - (atticLines.line2DistanceFromWallMm / roomDepthMm) * ch) *
                              1000
                            }
                            x2={(cx + cw) * 1000}
                            y2={
                              (cy + ch - (atticLines.line2DistanceFromWallMm / roomDepthMm) * ch) *
                              1000
                            }
                            stroke="#2EA073"
                            strokeWidth="2"
                            strokeDasharray="10 6"
                          />
                        </>
                      )}
                    </g>
                  )}

                  {/* 2-point Calibration Line A-B */}
                  {calibP1 && (
                    <circle
                      cx={calibP1[0] * 1000}
                      cy={calibP1[1] * 1000}
                      r="8"
                      fill="#38BDF8"
                      stroke="#090A0D"
                      strokeWidth="2"
                    />
                  )}
                  {calibP1 && calibP2 && (
                    <>
                      <line
                        x1={calibP1[0] * 1000}
                        y1={calibP1[1] * 1000}
                        x2={calibP2[0] * 1000}
                        y2={calibP2[1] * 1000}
                        stroke="#38BDF8"
                        strokeWidth="3.5"
                      />
                      <circle
                        cx={calibP2[0] * 1000}
                        cy={calibP2[1] * 1000}
                        r="8"
                        fill="#38BDF8"
                        stroke="#090A0D"
                        strokeWidth="2"
                      />
                    </>
                  )}
                </svg>
              </div>
            </div>

            <div
              style={{
                padding: '5px var(--space-3)',
                borderTop: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                fontSize: '11px',
                color: 'var(--ink-secondary)',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span>
                {toolMode === 'CROP'
                  ? 'Przeciągnij myszką prostokąt pomieszczenia na rzucie lub wybierz gotowy pokój po prawej.'
                  : 'Kliknij punkt A i punkt B na dowolnej linii wymiarowej rzutu (np. 900 cm lub 319 cm), aby skalibrować skalę 1:1.'}
              </span>
              <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
                Skala: {mmPerPixel.toFixed(2)} mm/px
              </span>
            </div>
          </div>

          {/* Right: Calibration, Presets & Attic Lines Solver */}
          <div className="ws-modal-sidebar-scroll">
            {/* Quick Room Presets for Bundled House Blueprint */}
            <div className="ws-section">
              <div className="ws-section-header" style={{ cursor: 'default' }}>
                <span>Gotowe pomieszczenia z projektu domu</span>
              </div>
              <div className="ws-section-body" style={{ gap: '5px', padding: 'var(--space-2)' }}>
                {HOUSE_BLUEPRINT_ROOM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="ws-preset-item"
                    style={{ padding: '5px 8px' }}
                    onClick={() => handleApplyRoomPreset(preset)}
                  >
                    <span className="ws-preset-title" style={{ fontSize: '11.5px' }}>
                      {preset.label}
                    </span>
                    <span className="ws-preset-desc" style={{ fontSize: '10.5px' }}>
                      {preset.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2-Point Scale Calibration & Room Dimensions */}
            <div className="ws-section">
              <div className="ws-section-header" style={{ cursor: 'default' }}>
                <span>Kalibracja skali 2 kliknięciami i wymiary</span>
              </div>
              <div className="ws-section-body" style={{ padding: 'var(--space-2)' }}>
                <div className="ws-grid-2" style={{ alignItems: 'end' }}>
                  <div className="ws-field">
                    <label className="field-label">Wymiar odcinka A-B z rzutu</label>
                    <input
                      type="number"
                      min={10}
                      max={50000}
                      step={1}
                      className="input input-num"
                      value={calibInputValue}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCalibInputValue(v);
                        recomputeScaleFromPoints(calibP1, calibP2, v, calibUnit, cropNorm);
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <div className="tabs" style={{ flex: 1 }}>
                      {(['cm', 'mm'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          className={`tab ${calibUnit === u ? 'tab-active' : ''}`}
                          style={{ flex: 1 }}
                          onClick={() => {
                            const nextVal =
                              u === calibUnit
                                ? calibInputValue
                                : u === 'mm'
                                ? calibInputValue * 10
                                : Number((calibInputValue / 10).toFixed(1));
                            setCalibUnit(u);
                            setCalibInputValue(nextVal);
                            recomputeScaleFromPoints(calibP1, calibP2, nextVal, u, cropNorm);
                          }}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        toolMode === 'CALIBRATE' ? 'btn-amber-outline' : 'btn-secondary'
                      }`}
                      onClick={() => {
                        setToolMode('CALIBRATE');
                        setCalibP1(null);
                        setCalibP2(null);
                      }}
                      title="Wskaż 2 punkty na linii wymiarowej rzutu"
                    >
                      <CrosshairCalibrateIcon size={12} />
                      <span>Wskaż A-B</span>
                    </button>
                  </div>
                </div>

                <div className="ws-grid-3">
                  <div className="ws-field">
                    <label className="field-label">Szer. pokoju</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={600}
                        max={15000}
                        step={10}
                        className="input input-num"
                        value={roomWidthMm}
                        onChange={(e) => setRoomWidthMm(Number(e.target.value))}
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                  <div className="ws-field">
                    <label className="field-label">Głęb. pokoju</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={600}
                        max={15000}
                        step={10}
                        className="input input-num"
                        value={roomDepthMm}
                        onChange={(e) => setRoomDepthMm(Number(e.target.value))}
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                  <div className="ws-field">
                    <label className="field-label">Wys. sufitu</label>
                    <div className="ws-input-unit-wrap">
                      <input
                        type="number"
                        min={1200}
                        max={4500}
                        step={10}
                        className="input input-num"
                        value={roomHeightMm}
                        onChange={(e) => setRoomHeightMm(Number(e.target.value))}
                      />
                      <span className="ws-input-unit">mm</span>
                    </div>
                  </div>
                </div>

                <div className="ws-grid-2">
                  <div className="ws-field">
                    <label className="field-label">Kondygnacja</label>
                    <select
                      className="select"
                      value={floorLevel}
                      onChange={(e) => setFloorLevel(e.target.value as 'GROUND' | 'ATTIC')}
                    >
                      <option value="GROUND">Parter</option>
                      <option value="ATTIC">Poddasze ze skosem</option>
                    </select>
                  </div>
                  <div className="ws-field">
                    <label className="field-label">
                      Krycie w 3D/2D ({Math.round(opacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      style={{ height: 28, accentColor: 'var(--accent)' }}
                      value={Math.round(opacity * 100)}
                      onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    />
                  </div>
                </div>

                <label className="ws-check-row">
                  <input
                    type="checkbox"
                    checked={visibleIn3D}
                    onChange={(e) => setVisibleIn3D(e.target.checked)}
                  />
                  <span>Pokaż podkład rzutu 1:1 na podłodze w scenie 3D i widoku 2D</span>
                </label>
              </div>
            </div>

            {/* Attic Blueprint Lines Calculator (LINIA H=140cm & LINIA H=220cm) */}
            <div className="ws-section ws-section-accent">
              <div className="ws-section-header" style={{ cursor: 'default' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <AngleBevelIcon size={13} />
                  <span>Kalkulator skosu z linii H=140 / H=220 cm</span>
                </span>
              </div>
              <div className="ws-section-body" style={{ padding: 'var(--space-2)' }}>
                <label className="ws-check-row">
                  <input
                    type="checkbox"
                    checked={atticLines.enabled}
                    onChange={(e) => {
                      const en = e.target.checked;
                      setAtticLines((prev) => ({ ...prev, enabled: en }));
                      if (en) setFloorLevel('ATTIC');
                    }}
                  />
                  <span>Wylicz ściankę kolankową i kąt dachu z linii pomocniczych rzutu</span>
                </label>

                {atticLines.enabled && (
                  <>
                    <div className="ws-field">
                      <label className="field-label">Układ połaci dachu w pokoju</label>
                      <div className="tabs" style={{ width: '100%' }}>
                        {(
                          [
                            { id: 'LEFT', label: 'Lewa połać' },
                            { id: 'RIGHT', label: 'Prawa połać' },
                            { id: 'BOTH', label: 'Obie połacie' },
                          ] as const
                        ).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className={`tab ${atticLines.slopeSide === s.id ? 'tab-active' : ''}`}
                            style={{ flex: 1 }}
                            onClick={() =>
                              setAtticLines((prev) => ({ ...prev, slopeSide: s.id }))
                            }
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="ws-field">
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 3,
                        }}
                      >
                        <label className="field-label" style={{ margin: 0 }}>
                          Ścianka kolankowa na poddaszu (domyślnie 100 cm)
                        </label>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              atticLines.kneeWallOverrideMm === 1000
                                ? 'btn-amber-outline'
                                : 'btn-ghost'
                            }`}
                            style={{ height: 19, padding: '0 5px', fontSize: '10px' }}
                            onClick={() =>
                              setAtticLines((prev) => ({
                                ...prev,
                                line1DistanceFromWallMm: 400,
                                line2DistanceFromWallMm: 1200,
                                kneeWallOverrideMm: 1000,
                              }))
                            }
                          >
                            100 cm (1000 mm)
                          </button>
                          {atticLines.kneeWallOverrideMm !== undefined && (
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              style={{ height: 19, padding: '0 5px', fontSize: '10px' }}
                              onClick={() =>
                                setAtticLines((prev) => ({
                                  ...prev,
                                  kneeWallOverrideMm: undefined,
                                }))
                              }
                            >
                              Auto z linii
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="ws-input-unit-wrap">
                        <input
                          type="number"
                          min={200}
                          max={2200}
                          step={10}
                          placeholder={String(solvedSlope.kneeWallHeightMm)}
                          className="input input-num"
                          value={atticLines.kneeWallOverrideMm ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            setAtticLines((prev) => ({
                              ...prev,
                              kneeWallOverrideMm:
                                raw !== '' ? clampNum(Number(raw), 200, 2200) : undefined,
                            }));
                          }}
                        />
                        <span className="ws-input-unit">mm</span>
                      </div>
                    </div>

                    <div className="ws-grid-2">
                      <div className="ws-field">
                        <label className="field-label">Wys. linii 1 (H=140 cm)</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={600}
                            max={2400}
                            step={50}
                            className="input input-num"
                            value={atticLines.line1HeightMm}
                            onChange={(e) =>
                              setAtticLines((prev) => ({
                                ...prev,
                                line1HeightMm: Number(e.target.value),
                              }))
                            }
                          />
                          <span className="ws-input-unit">mm</span>
                        </div>
                      </div>
                      <div className="ws-field">
                        <label className="field-label">Odl. linii 1 od ściany</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={0}
                            max={4000}
                            step={10}
                            className="input input-num"
                            value={atticLines.line1DistanceFromWallMm}
                            onChange={(e) =>
                              setAtticLines((prev) => ({
                                ...prev,
                                line1DistanceFromWallMm: Number(e.target.value),
                              }))
                            }
                          />
                          <span className="ws-input-unit">mm</span>
                        </div>
                      </div>

                      <div className="ws-field">
                        <label className="field-label">Wys. linii 2 (H=220 cm)</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={1000}
                            max={3600}
                            step={50}
                            className="input input-num"
                            value={atticLines.line2HeightMm}
                            onChange={(e) =>
                              setAtticLines((prev) => ({
                                ...prev,
                                line2HeightMm: Number(e.target.value),
                              }))
                            }
                          />
                          <span className="ws-input-unit">mm</span>
                        </div>
                      </div>
                      <div className="ws-field">
                        <label className="field-label">Odl. linii 2 od ściany</label>
                        <div className="ws-input-unit-wrap">
                          <input
                            type="number"
                            min={100}
                            max={6000}
                            step={10}
                            className="input input-num"
                            value={atticLines.line2DistanceFromWallMm}
                            onChange={(e) =>
                              setAtticLines((prev) => ({
                                ...prev,
                                line2DistanceFromWallMm: Number(e.target.value),
                              }))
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
                        padding: '6px 8px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-canvas)',
                        border: '1px solid var(--accent-border)',
                        fontSize: '11.5px',
                      }}
                    >
                      <span>
                        Kolankowa:{' '}
                        <strong className="tabular-nums" style={{ color: 'var(--accent)' }}>
                          {formatMm(solvedSlope.kneeWallHeightMm)} mm
                        </strong>
                      </span>
                      <span>
                        Skos:{' '}
                        <strong className="tabular-nums">
                          {formatMm(solvedSlope.slopeRunMm)} mm
                        </strong>
                      </span>
                      <span>
                        Kąt α:{' '}
                        <strong className="tabular-nums" style={{ color: 'var(--accent)' }}>
                          {formatDeg(solvedSlope.slopeAngleDeg)}
                        </strong>
                      </span>
                    </div>

                    <label className="ws-check-row">
                      <input
                        type="checkbox"
                        checked={applySlopeToAtticModules}
                        onChange={(e) => setApplySlopeToAtticModules(e.target.checked)}
                      />
                      <span>Zastosuj wyliczony skos do szaf poddaszowych w projekcie</span>
                    </label>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="ws-modal-footer">
          <div>
            {project.floorPlan && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleRemoveUnderlay}
              >
                Usuń podkład rzutu z projektu
              </button>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Anuluj
            </button>
            <button type="button" className="btn btn-primary" onClick={handleCommit}>
              Zastosuj rzut i wymiary pomieszczenia
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
