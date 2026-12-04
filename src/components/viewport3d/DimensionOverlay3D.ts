import * as THREE from 'three';
import type {
  CabinetModule,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  evalSideSlopeLocalY,
  getModuleTotalLocalHeightMm,
  getVisibleModules,
  localToWorldPoint,
} from './AtticSlopeRoom3D';
import type { ExplodablePartDescriptor } from './CabinetMeshBuilder';

export type LabelTone = 'amber' | 'neutral' | 'slope' | 'part' | 'danger';

export interface ProjectedOverlayLabel {
  id: string;
  worldPos: THREE.Vector3;
  text: string;
  subText?: string;
  tone: LabelTone;
}

export interface DimensionOverlayBuildResult {
  group: THREE.Group;
  dimensionLabels: ProjectedOverlayLabel[];
  buildExplodedPartLabels: (
    explodables: ExplodablePartDescriptor[],
    calculation: ProjectCalculationResult,
    selectedModuleId: string | null,
    explodeFactor: number
  ) => ProjectedOverlayLabel[];
  dispose: () => void;
}

/**
 * Appends a crisp architectural CAD dimension line with perpendicular extension lines
 * and 45-degree carpenter tick terminators into `vertAccumulator`.
 */
function pushCadDimensionSegment(
  verts: number[],
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  offsetVec: THREE.Vector3,
  tickAxisA: THREE.Vector3,
  tickAxisB: THREE.Vector3,
  tickSize = 22
): THREE.Vector3 {
  const d0 = pStart.clone().add(offsetVec);
  const d1 = pEnd.clone().add(offsetVec);

  const extOver = offsetVec.clone().normalize().multiplyScalar(28);
  const gapStart = offsetVec.clone().normalize().multiplyScalar(14);

  // Extension lines
  const e0Start = pStart.clone().add(gapStart);
  const e0End = d0.clone().add(extOver);
  const e1Start = pEnd.clone().add(gapStart);
  const e1End = d1.clone().add(extOver);
  verts.push(e0Start.x, e0Start.y, e0Start.z, e0End.x, e0End.y, e0End.z);
  verts.push(e1Start.x, e1Start.y, e1Start.z, e1End.x, e1End.y, e1End.z);

  // Main dimension baseline
  verts.push(d0.x, d0.y, d0.z, d1.x, d1.y, d1.z);

  // 45-degree architectural ticks at d0 and d1
  const diag = tickAxisA
    .clone()
    .normalize()
    .add(tickAxisB.clone().normalize())
    .normalize()
    .multiplyScalar(tickSize);
  verts.push(
    d0.x - diag.x,
    d0.y - diag.y,
    d0.z - diag.z,
    d0.x + diag.x,
    d0.y + diag.y,
    d0.z + diag.z
  );
  verts.push(
    d1.x - diag.x,
    d1.y - diag.y,
    d1.z - diag.z,
    d1.x + diag.x,
    d1.y + diag.y,
    d1.z + diag.z
  );

  return d0.clone().lerp(d1, 0.5);
}

/**
 * Builds live 3D CAD millimeter dimension lines (`widthMm`, `heightMm`, `depthMm`,
 * attic knee-wall height `H_kol`, reduced top depth `Gł_góra`, and roof slope angles `α°` / `β°`)
 * plus projected `tabular-nums` label anchors.
 */
export function buildDimensionOverlay3D(
  project: StolarzProject,
  selectedModuleId: string | null
): DimensionOverlayBuildResult {
  const group = new THREE.Group();
  group.name = 'DimensionOverlay3D';

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const dimensionLabels: ProjectedOverlayLabel[] = [];

  const modules = getVisibleModules(project);
  if (modules.length === 0) {
    return {
      group,
      dimensionLabels,
      buildExplodedPartLabels: () => [],
      dispose: () => {},
    };
  }

  const amberVerts: number[] = [];
  const mutedVerts: number[] = [];

  const selectedMod: CabinetModule | undefined =
    modules.find((m) => m.id === selectedModuleId) ?? modules[0];

  // 1. Overall Run Width Dimension on Floor (if multiple modules)
  if (modules.length > 1) {
    let minX = Infinity;
    let maxX = -Infinity;
    let maxFrontZ = 600;
    for (const m of modules) {
      const p0 = localToWorldPoint(m, 0, 0, 0);
      const p1 = localToWorldPoint(m, m.widthMm, 0, m.depthMm);
      minX = Math.min(minX, p0.x, p1.x);
      maxX = Math.max(maxX, p0.x, p1.x);
      maxFrontZ = Math.max(maxFrontZ, p0.z, p1.z);
    }
    const spanX = Math.round(maxX - minX);
    if (spanX > 100) {
      const mid = pushCadDimensionSegment(
        mutedVerts,
        new THREE.Vector3(minX, 2, maxFrontZ),
        new THREE.Vector3(maxX, 2, maxFrontZ),
        new THREE.Vector3(0, 0, 210),
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0, 1)
      );
      dimensionLabels.push({
        id: 'dim-total-run-w',
        worldPos: mid.add(new THREE.Vector3(0, 18, 0)),
        text: `${spanX} mm`,
        subText: 'Zabudowa',
        tone: 'neutral',
      });
    }
  }

  // 2. Detailed Carpenter Dimensions for Active / Selected Module
  if (selectedMod) {
    const W = selectedMod.widthMm;
    const totalH = getModuleTotalLocalHeightMm(selectedMod);
    const D = selectedMod.depthMm;

    // Width dimension along front floor/top
    const wStart = localToWorldPoint(selectedMod, 0, 0, D);
    const wEnd = localToWorldPoint(selectedMod, W, 0, D);
    const frontNormal = localToWorldPoint(selectedMod, 0, 0, 1)
      .sub(localToWorldPoint(selectedMod, 0, 0, 0))
      .normalize();
    const widthAxis = wEnd.clone().sub(wStart).normalize();

    const midW = pushCadDimensionSegment(
      amberVerts,
      wStart,
      wEnd,
      frontNormal.clone().multiplyScalar(115),
      widthAxis,
      frontNormal
    );
    dimensionLabels.push({
      id: `dim-mod-w-${selectedMod.id}`,
      worldPos: midW.add(new THREE.Vector3(0, 16, 0)),
      text: `${Math.round(W)} mm`,
      subText: `${selectedMod.code} Szer.`,
      tone: 'amber',
    });

    // Total Height dimension on tall side of module
    const leftH = evalSideSlopeLocalY(selectedMod, 0, totalH);
    const rightH = evalSideSlopeLocalY(selectedMod, W, totalH);
    const measureOnRight = rightH >= leftH;
    const hLocalX = measureOnRight ? W : 0;
    const hVal = Math.round(measureOnRight ? rightH : leftH);
    const sideSign = measureOnRight ? 1 : -1;

    const hStart = localToWorldPoint(selectedMod, hLocalX, 0, D);
    const hEnd = localToWorldPoint(selectedMod, hLocalX, hVal, D);
    const sideOutVec = widthAxis.clone().multiplyScalar(sideSign * 110);

    const midH = pushCadDimensionSegment(
      amberVerts,
      hStart,
      hEnd,
      sideOutVec,
      new THREE.Vector3(0, 1, 0),
      widthAxis.clone().multiplyScalar(sideSign)
    );
    dimensionLabels.push({
      id: `dim-mod-h-${selectedMod.id}`,
      worldPos: midH,
      text: `${hVal} mm`,
      subText: selectedMod.zone === 'KITCHEN' && selectedMod.trims.plinthHeightMm > 0
        ? `Wys. (${selectedMod.heightMm}+${selectedMod.trims.plinthHeightMm})`
        : 'Wys. całk.',
      tone: 'amber',
    });

    // Depth dimension along side bottom/top
    const dStart = localToWorldPoint(selectedMod, hLocalX, 0, 0);
    const dEnd = localToWorldPoint(selectedMod, hLocalX, 0, D);
    const midD = pushCadDimensionSegment(
      amberVerts,
      dStart,
      dEnd,
       widthAxis.clone().multiplyScalar(sideSign * 95),
      frontNormal,
      widthAxis.clone().multiplyScalar(sideSign)
    );
    dimensionLabels.push({
      id: `dim-mod-d-${selectedMod.id}`,
      worldPos: midD.add(new THREE.Vector3(0, 16, 0)),
      text: `${Math.round(D)} mm`,
      subText: 'Głęb.',
      tone: 'amber',
    });

    // 3. Attic Slope Specific Dimensions: Knee-wall H_min, Slope Angle α°, Back Slope Gł_góra & β°
    const sp = selectedMod.atticSlope;
    if (sp) {
      if (sp.sideSlopeMode === 'LEFT' || sp.sideSlopeMode === 'BOTH') {
        const kH = Math.round(sp.leftKneeHeightMm);
        const kStart = localToWorldPoint(selectedMod, 0, 0, D);
        const kEnd = localToWorldPoint(selectedMod, 0, kH, D);
        const midKL = pushCadDimensionSegment(
          amberVerts,
          kStart,
          kEnd,
          widthAxis.clone().multiplyScalar(-105),
          new THREE.Vector3(0, 1, 0),
          widthAxis.clone().multiplyScalar(-1)
        );
        dimensionLabels.push({
          id: `dim-knee-l-${selectedMod.id}`,
          worldPos: midKL,
          text: `${kH} mm`,
          subText: 'H kolankowa L',
          tone: 'slope',
        });

        const rise = totalH - sp.leftKneeHeightMm;
        const run = Math.max(1, sp.leftSlopeRunMm);
        const alphaDeg = ((Math.atan2(rise, run) * 180) / Math.PI).toFixed(1);
        const slopeMidLocalX = Math.min(W, run * 0.5);
        const slopeMidLocalY = evalSideSlopeLocalY(selectedMod, slopeMidLocalX, totalH);
        dimensionLabels.push({
          id: `dim-alpha-l-${selectedMod.id}`,
          worldPos: localToWorldPoint(selectedMod, slopeMidLocalX, slopeMidLocalY + 55, D + 30),
          text: `α = ${alphaDeg}°`,
          subText: `Skos L (${Math.round(Math.hypot(rise, run))} mm)`,
          tone: 'slope',
        });
      }

      if (sp.sideSlopeMode === 'RIGHT' || sp.sideSlopeMode === 'BOTH') {
        const kH = Math.round(sp.rightKneeHeightMm);
        const kStart = localToWorldPoint(selectedMod, W, 0, D);
        const kEnd = localToWorldPoint(selectedMod, W, kH, D);
        const midKR = pushCadDimensionSegment(
          amberVerts,
          kStart,
          kEnd,
          widthAxis.clone().multiplyScalar(105),
          new THREE.Vector3(0, 1, 0),
          widthAxis
        );
        dimensionLabels.push({
          id: `dim-knee-r-${selectedMod.id}`,
          worldPos: midKR,
          text: `${kH} mm`,
          subText: 'H kolankowa P',
          tone: 'slope',
        });

        const rise = totalH - sp.rightKneeHeightMm;
        const run = Math.max(1, sp.rightSlopeRunMm);
        const alphaDeg = ((Math.atan2(rise, run) * 180) / Math.PI).toFixed(1);
        const slopeMidLocalX = Math.max(0, W - run * 0.5);
        const slopeMidLocalY = evalSideSlopeLocalY(selectedMod, slopeMidLocalX, totalH);
        dimensionLabels.push({
          id: `dim-alpha-r-${selectedMod.id}`,
          worldPos: localToWorldPoint(selectedMod, slopeMidLocalX, slopeMidLocalY + 55, D + 30),
          text: `α = ${alphaDeg}°`,
          subText: `Skos P (${Math.round(Math.hypot(rise, run))} mm)`,
          tone: 'slope',
        });
      }

      if (sp.hasBackSlope) {
        const rearZAtTop = Math.max(0, D - sp.topDepthMm);
        const topDStart = localToWorldPoint(selectedMod, hLocalX, totalH, rearZAtTop);
        const topDEnd = localToWorldPoint(selectedMod, hLocalX, totalH, D);
        const midTopD = pushCadDimensionSegment(
          amberVerts,
          topDStart,
          topDEnd,
          new THREE.Vector3(0, 85, 0),
          frontNormal,
          new THREE.Vector3(0, 1, 0)
        );
        const riseBack = Math.max(1, totalH - sp.backKneeHeightMm);
        const betaDeg = ((Math.atan2(rearZAtTop, riseBack) * 180) / Math.PI).toFixed(1);
        dimensionLabels.push({
          id: `dim-top-depth-${selectedMod.id}`,
          worldPos: midTopD.add(new THREE.Vector3(0, 24, 0)),
          text: `${Math.round(sp.topDepthMm)} mm`,
          subText: `Gł. góra · β=${betaDeg}°`,
          tone: 'slope',
        });
      }
    }
  }

  if (amberVerts.length > 0) {
    const aGeo = new THREE.BufferGeometry();
    aGeo.setAttribute('position', new THREE.Float32BufferAttribute(amberVerts, 3));
    disposableGeometries.push(aGeo);
    const aMat = new THREE.LineBasicMaterial({
      color: 0xe59934,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });
    disposableMaterials.push(aMat);
    const lines = new THREE.LineSegments(aGeo, aMat);
    lines.renderOrder = 8;
    group.add(lines);
  }

  if (mutedVerts.length > 0) {
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mutedVerts, 3));
    disposableGeometries.push(mGeo);
    const mMat = new THREE.LineBasicMaterial({
      color: 0x8a909e,
      transparent: true,
      opacity: 0.72,
      depthTest: false,
    });
    disposableMaterials.push(mMat);
    const lines = new THREE.LineSegments(mGeo, mMat);
    lines.renderOrder = 7;
    group.add(lines);
  }

  const buildExplodedPartLabels = (
    explodables: ExplodablePartDescriptor[],
    calculation: ProjectCalculationResult,
    activeModuleId: string | null,
    explodeFactor: number
  ): ProjectedOverlayLabel[] => {
    if (explodeFactor < 0.25) return [];
    const targetModId = activeModuleId ?? selectedMod?.id ?? null;
    const filtered = targetModId
      ? explodables.filter((e) => e.moduleId === targetModId)
      : explodables.slice(0, 18);

    // Match real symbols from calculation.parts when available for authentic cross-referencing with cutlist!
    const moduleParts = targetModId
      ? calculation.parts.filter((p) => p.moduleId === targetModId)
      : calculation.parts;

    const usedPartIds = new Set<string>();
    const out: ProjectedOverlayLabel[] = [];
    const box = new THREE.Box3();

    for (let i = 0; i < filtered.length; i++) {
      const exp = filtered[i];
      box.setFromObject(exp.group);
      if (box.isEmpty()) continue;
      const center = new THREE.Vector3();
      box.getCenter(center);

      // Find best matching CutlistPart symbol by category/name keyword
      const matched = moduleParts.find((p) => {
        if (usedPartIds.has(p.id)) return false;
        const n = p.partName.toLowerCase();
        switch (exp.roleTag) {
          case 'SIDE_L':
            return n.includes('bok') && n.includes('lew');
          case 'SIDE_R':
            return n.includes('bok') && n.includes('praw');
          case 'BOTTOM':
            return n.includes('doln') || n.includes('dno');
          case 'TOP':
            return n.includes('górn') || n.includes('trawers') || n.includes('wieniec');
          case 'BACK':
            return p.category === 'HDF';
          case 'FRONT':
            return p.category === 'FRONT' && (n.includes('front') || n.includes('klap') || n.includes('drzw'));
          case 'DRAWER':
            return n.includes('szuflad');
          case 'SHELF':
            return n.includes('półk') || n.includes('pawlacz');
          case 'DIVIDER':
            return n.includes('przegrod');
          case 'PLINTH':
            return n.includes('cokół') || n.includes('cokol');
          case 'FILLER':
            return n.includes('blend') || n.includes('widoczn');
          case 'SLIDING':
            return p.category === 'SLIDING_FILL' || p.category === 'GLASS_MIRROR';
          default:
            return false;
        }
      });

      if (matched) {
        usedPartIds.add(matched.id);
      }

      const symbolText = matched ? matched.symbol : exp.labelHint;
      const dimSub = matched
        ? `${Math.round(matched.lengthFinishedMm)}×${Math.round(matched.widthFinishedMm)}`
        : undefined;

      out.push({
        id: `exp-tag-${exp.moduleId}-${i}`,
        worldPos: center,
        text: symbolText,
        subText: dimSub,
        tone: 'part',
      });
    }

    return out;
  };

  return {
    group,
    dimensionLabels,
    buildExplodedPartLabels,
    dispose: () => {
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
    },
  };
}
