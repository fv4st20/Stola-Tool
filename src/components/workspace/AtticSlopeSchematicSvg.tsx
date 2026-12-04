import React from 'react';
import type { AtticSlopeSpec } from '../../types/domain';
import { clampNum, formatDeg, formatMm } from './workspaceConstants';

export interface AtticSlopeSchematicSvgProps {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  hingeSide: 'LEFT' | 'RIGHT' | 'SPLIT';
  slope: AtticSlopeSpec;
  hasCollision?: boolean;
}

export const AtticSlopeSchematicSvg: React.FC<AtticSlopeSchematicSvgProps> = ({
  widthMm,
  heightMm,
  depthMm,
  hingeSide,
  slope,
  hasCollision = false,
}) => {
  const W = Math.max(300, widthMm);
  const H = Math.max(500, heightMm);
  const D = Math.max(250, depthMm);

  const hasLeft = slope.sideSlopeMode === 'LEFT' || slope.sideSlopeMode === 'BOTH';
  const hasRight = slope.sideSlopeMode === 'RIGHT' || slope.sideSlopeMode === 'BOTH';

  const leftKnee = hasLeft ? clampNum(slope.leftKneeHeightMm, 150, H) : H;
  const leftRun = hasLeft ? clampNum(slope.leftSlopeRunMm, 50, W) : 0;

  const rightKnee = hasRight ? clampNum(slope.rightKneeHeightMm, 150, H) : H;
  const rightRun = hasRight
    ? clampNum(slope.rightSlopeRunMm, 50, Math.max(50, W - leftRun))
    : 0;

  const leftRise = Math.max(0, H - leftKnee);
  const leftAngleDeg =
    hasLeft && leftRun > 0 ? (Math.atan2(leftRise, leftRun) * 180) / Math.PI : 0;
  const leftHypMm = hasLeft ? Math.hypot(leftRun, leftRise) : 0;

  const rightRise = Math.max(0, H - rightKnee);
  const rightAngleDeg =
    hasRight && rightRun > 0 ? (Math.atan2(rightRise, rightRun) * 180) / Math.PI : 0;
  const rightHypMm = hasRight ? Math.hypot(rightRun, rightRise) : 0;

  // Back slope trigonometry
  const backKnee = slope.hasBackSlope ? clampNum(slope.backKneeHeightMm, 150, H) : H;
  const topDepth = slope.hasBackSlope ? clampNum(slope.topDepthMm, 100, D) : D;
  const backRun = Math.max(0, D - topDepth);
  const backRise = Math.max(0, H - backKnee);
  const backAngleDeg =
    slope.hasBackSlope && backRun > 0 ? (Math.atan2(backRise, backRun) * 180) / Math.PI : 0;

  // SVG viewport 320 x 162: Left half = Front elevation (X-Y), Right half = Side section (Z-Y)
  const fBox = { x: 24, y: 20, w: 146, h: 112 };
  const sBox = { x: 208, y: 20, w: 88, h: 112 };

  const fx = (mmX: number) => fBox.x + (mmX / W) * fBox.w;
  const fy = (mmY: number) => fBox.y + fBox.h - (mmY / H) * fBox.h;

  const sx = (mmZ: number) => sBox.x + (mmZ / D) * sBox.w;
  const sy = (mmY: number) => sBox.y + sBox.h - (mmY / H) * sBox.h;

  // Front polygon points (counter-clockwise from bottom-left)
  const frontPts: Array<[number, number]> = [
    [fx(0), fy(0)],
    [fx(W), fy(0)],
  ];
  if (hasRight) {
    frontPts.push([fx(W), fy(rightKnee)]);
    frontPts.push([fx(W - rightRun), fy(H)]);
  } else {
    frontPts.push([fx(W), fy(H)]);
  }
  if (hasLeft) {
    frontPts.push([fx(leftRun), fy(H)]);
    frontPts.push([fx(0), fy(leftKnee)]);
  } else {
    frontPts.push([fx(0), fy(H)]);
  }

  const frontPolyStr = frontPts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ');

  // Side section polygon: front face on LEFT (x=0), back wall/roof on RIGHT (x=D)
  const sidePts: Array<[number, number]> = [
    [sx(0), sy(0)],
    [sx(D), sy(0)],
  ];
  if (slope.hasBackSlope) {
    sidePts.push([sx(D), sy(backKnee)]);
    sidePts.push([sx(topDepth), sy(H)]);
  } else {
    sidePts.push([sx(D), sy(H)]);
  }
  sidePts.push([sx(0), sy(H)]);
  const sidePolyStr = sidePts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ');

  // Stepped carcass preview lines if STEPPED_MODULES
  const stepLines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  if (slope.corpusUnderSlopeMode === 'STEPPED_MODULES' && hasLeft && leftRun > 0) {
    const steps = 2;
    for (let i = 1; i <= steps; i++) {
      const sxMm = (leftRun * i) / (steps + 1);
      const syMm = leftKnee + (leftRise * (i - 1)) / steps;
      stepLines.push({
        x1: fx((leftRun * (i - 1)) / (steps + 1)),
        y1: fy(syMm),
        x2: fx(sxMm),
        y2: fy(syMm),
      });
      stepLines.push({
        x1: fx(sxMm),
        y1: fy(syMm),
        x2: fx(sxMm),
        y2: fy(0),
      });
    }
  }

  // Low knee-zone external drawers lines
  const drawerLinesY: number[] = [];
  if (slope.kneeZoneLowDrawersCount > 0) {
    const zoneH = clampNum(slope.kneeZoneHeightMm, 200, Math.min(leftKnee, H));
    for (let d = 1; d <= slope.kneeZoneLowDrawersCount; d++) {
      drawerLinesY.push(fy((zoneH * d) / slope.kneeZoneLowDrawersCount));
    }
  }
  const lowZoneSpanMm = hasLeft && leftRun > 0 ? leftRun : W * 0.45;

  const strokePrimary = hasCollision ? '#EF4444' : '#E59934';
  const fillTint = hasCollision ? 'rgba(239, 68, 68, 0.12)' : 'rgba(229, 153, 52, 0.11)';

  return (
    <div className="ws-schematic-frame">
      <svg
        viewBox="0 0 320 158"
        className="ws-schematic-svg"
        role="img"
        aria-label="Schemat techniczny 2D skosu bocznego i tylnego poddasza"
      >
        <defs>
          <pattern
            id="cadHatch"
            width="6"
            height="6"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          </pattern>
        </defs>

        {/* Subtitles */}
        <text x={fBox.x} y={12} fill="#8A909E" fontSize="8.5" fontFamily="monospace">
          PRZÓD (X-Y) · SKOS BOCZNY
        </text>
        <text x={sBox.x} y={12} fill="#8A909E" fontSize="8.5" fontFamily="monospace">
          BOK (Z-Y) · PLECY
        </text>

        {/* Reference bounding boxes (room ceiling envelope) */}
        <rect
          x={fBox.x}
          y={fBox.y}
          width={fBox.w}
          height={fBox.h}
          fill="url(#cadHatch)"
          stroke="rgba(255,255,255,0.12)"
          strokeDasharray="2 2"
        />
        <rect
          x={sBox.x}
          y={sBox.y}
          width={sBox.w}
          height={sBox.h}
          fill="url(#cadHatch)"
          stroke="rgba(255,255,255,0.12)"
          strokeDasharray="2 2"
        />

        {/* Front Elevation Sloped Cabinet Polygon */}
        <polygon
          points={frontPolyStr}
          fill={fillTint}
          stroke={strokePrimary}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Stepped modules indicator */}
        {stepLines.map((ln, idx) => (
          <line
            key={idx}
            x1={ln.x1}
            y1={ln.y1}
            x2={ln.x2}
            y2={ln.y2}
            stroke="#B8BEC9"
            strokeWidth="1"
            strokeDasharray="2.5 1.5"
          />
        ))}

        {/* Low-zone drawers */}
        {slope.kneeZoneLowDrawersCount > 0 && (
          <g>
            <line
              x1={fx(lowZoneSpanMm)}
              y1={fy(0)}
              x2={fx(lowZoneSpanMm)}
              y2={fy(clampNum(slope.kneeZoneHeightMm, 200, H))}
              stroke="#E59934"
              strokeWidth="1"
            />
            {drawerLinesY.map((dy, idx) => (
              <line
                key={idx}
                x1={fx(0)}
                y1={dy}
                x2={fx(lowZoneSpanMm)}
                y2={dy}
                stroke="#E59934"
                strokeWidth="1"
              />
            ))}
          </g>
        )}

        {/* Hinge axis dashed indicator on Front Elevation */}
        <line
          x1={hingeSide === 'RIGHT' ? fx(W) - 3 : fx(0) + 3}
          y1={fy(120)}
          x2={hingeSide === 'RIGHT' ? fx(W) - 3 : fx(0) + 3}
          y2={fy(Math.min(H - 120, (hingeSide === 'RIGHT' ? rightKnee : leftKnee) - 60))}
          stroke={hasCollision ? '#EF4444' : '#2EA073'}
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />

        {/* Front Dimension Labels */}
        <text
          x={fBox.x + fBox.w / 2}
          y={fBox.y + fBox.h + 13}
          textAnchor="middle"
          fill="#F3F4F6"
          fontSize="8.5"
          fontFamily="monospace"
        >
          Szer. {formatMm(W)} mm
        </text>

        <text
          x={fBox.x - 4}
          y={hasLeft ? fy(leftKnee / 2) : fy(H / 2)}
          textAnchor="end"
          fill="#B8BEC9"
          fontSize="8"
          fontFamily="monospace"
        >
          {hasLeft ? `${formatMm(leftKnee)}` : `${formatMm(H)}`}
        </text>

        {hasLeft && (
          <text
            x={fx(leftRun * 0.52)}
            y={fy(leftKnee + leftRise * 0.55) - 4}
            textAnchor="middle"
            fill="#E59934"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="monospace"
          >
            α={formatDeg(leftAngleDeg)} ({formatMm(leftHypMm)})
          </text>
        )}

        {hasRight && (
          <text
            x={fx(W - rightRun * 0.52)}
            y={fy(rightKnee + rightRise * 0.55) - 4}
            textAnchor="middle"
            fill="#E59934"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="monospace"
          >
            α={formatDeg(rightAngleDeg)} ({formatMm(rightHypMm)})
          </text>
        )}

        <text
          x={fBox.x + fBox.w - 3}
          y={fBox.y + 10}
          textAnchor="end"
          fill="#8A909E"
          fontSize="7.8"
          fontFamily="monospace"
        >
          H={formatMm(H)}
        </text>

        {/* Side Section Sloped Back Polygon */}
        <polygon
          points={sidePolyStr}
          fill="rgba(46, 160, 115, 0.1)"
          stroke={slope.hasBackSlope ? '#E59934' : '#2EA073'}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Auto-shortened shelves in side section */}
        {[0.25, 0.5, 0.75].map((ratio) => {
          const yMm = H * ratio;
          let shelfDepth = D;
          if (slope.hasBackSlope && yMm > backKnee && H > backKnee) {
            const t = (yMm - backKnee) / (H - backKnee);
            shelfDepth = D - t * (D - topDepth);
          }
          return (
            <line
              key={ratio}
              x1={sx(4)}
              y1={sy(yMm)}
              x2={sx(Math.max(40, shelfDepth - 12))}
              y2={sy(yMm)}
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1"
            />
          );
        })}

        {/* Side Section Dimension Labels */}
        <text
          x={sBox.x + sBox.w / 2}
          y={sBox.y + sBox.h + 13}
          textAnchor="middle"
          fill="#F3F4F6"
          fontSize="8.5"
          fontFamily="monospace"
        >
          Gł. {formatMm(D)} mm
        </text>

        {slope.hasBackSlope ? (
          <>
            <text
              x={sx(topDepth / 2)}
              y={sBox.y - 3}
              textAnchor="middle"
              fill="#E59934"
              fontSize="7.8"
              fontFamily="monospace"
            >
              Góra {formatMm(topDepth)}
            </text>
            <text
              x={sx(D) + 3}
              y={sy(backKnee / 2)}
              textAnchor="start"
              fill="#B8BEC9"
              fontSize="7.5"
              fontFamily="monospace"
            >
              {formatMm(backKnee)}
            </text>
            <text
              x={sx(topDepth + backRun * 0.5)}
              y={sy(backKnee + backRise * 0.52)}
              textAnchor="middle"
              fill="#E59934"
              fontSize="8"
              fontWeight="bold"
              fontFamily="monospace"
            >
              β={formatDeg(backAngleDeg)}
            </text>
          </>
        ) : (
          <text
            x={sBox.x + sBox.w / 2}
            y={sBox.y + sBox.h / 2}
            textAnchor="middle"
            fill="#8A909E"
            fontSize="7.8"
            fontFamily="monospace"
          >
            Plecy proste
          </text>
        )}

        {/* Collision Callout Tag */}
        {hasCollision && (
          <g>
            <rect x="24" y="138" width="146" height="15" rx="2" fill="rgba(239,68,68,0.22)" stroke="#EF4444" strokeWidth="0.8" />
            <text
              x="97"
              y="148.5"
              textAnchor="middle"
              fill="#FCA5A5"
              fontSize="7.8"
              fontWeight="bold"
              fontFamily="monospace"
            >
              KOLIZJA DRZWI ZE SKOSEM!
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
