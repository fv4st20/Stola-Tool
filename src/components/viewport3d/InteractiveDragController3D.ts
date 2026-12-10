import * as THREE from 'three';
import type {
  CabinetModule,
  RoomFixture,
  StolarzProject,
} from '../../types/domain';
import { getVisibleModules } from './AtticSlopeRoom3D';

export const MAGNETIC_SNAP_THRESHOLD_MM = 20;

export interface DragHudStatus {
  kind: 'MODULE' | 'FIXTURE';
  id: string;
  code: string;
  name: string;
  xMm: number;
  zMm: number;
  snappedLabels: string[];
  freeMoveActive: boolean;
}

export interface SnapResult2D {
  xMm: number;
  zMm: number;
  snapLineWorldX: number | null;
  snapLineWorldZ: number | null;
  snappedLabels: string[];
}

export function getModuleWorldFootprintSpan(mod: CabinetModule): {
  spanX: number;
  spanZ: number;
  leftFiller: number;
  rightFiller: number;
} {
  if (
    (mod.kind === 'BASE_CORNER_L' ||
      mod.kind === 'WALL_CORNER_L' ||
      mod.kind === 'WALL_CORNER_DIAG45') &&
    mod.rotationDeg === 0
  ) {
    return {
      spanX: mod.widthMm,
      spanZ: Math.max(mod.depthMm, mod.secondaryWidthMm ?? mod.widthMm),
      leftFiller: mod.trims?.leftFillerWidthMm ?? 0,
      rightFiller: mod.trims?.rightFillerWidthMm ?? 0,
    };
  }
  const rotated = Math.abs(mod.rotationDeg) === 90;
  return {
    spanX: rotated ? mod.depthMm : mod.widthMm,
    spanZ: rotated ? mod.widthMm : mod.depthMm,
    leftFiller: rotated ? 0 : (mod.trims?.leftFillerWidthMm ?? 0),
    rightFiller: rotated ? 0 : (mod.trims?.rightFillerWidthMm ?? 0),
  };
}

export function getFixtureWorldFootprintSpan(fx: RoomFixture): {
  spanX: number;
  spanZ: number;
} {
  const rotated = Math.abs(fx.rotationDeg) === 90;
  return {
    spanX: rotated ? fx.depthMm : fx.widthMm,
    spanZ: rotated ? fx.widthMm : fx.depthMm,
  };
}

export function nextModuleRotationDeg(current: 0 | 90 | -90): 0 | 90 | -90 {
  if (current === 0) return -90;
  if (current === -90) return 90;
  return 0;
}

export function nextFixtureRotationDeg(
  current: 0 | 90 | -90 | 180
): 0 | 90 | -90 | 180 {
  if (current === 0) return 90;
  if (current === 90) return 180;
  if (current === 180) return -90;
  return 0;
}

interface AxisCandidate {
  snappedCoord: number;
  guideLineCoord: number;
  label: string;
  dist: number;
}

/**
 * Computes 20mm magnetic snapping in world (X, Z) against:
 *  (a) Room walls (0, roomWidthMm, roomDepthMm) & attic H=140/220 reference lines,
 *  (b) Adjacent CabinetModule edges (flush chaining & front/back face alignment),
 *  (c) RoomFixture outer bounds + clearanceMm (e.g. 15mm washing-machine gap or flush 20x20 stack).
 */
export function computeMagneticSnap2D(params: {
  rawX: number;
  rawZ: number;
  spanX: number;
  spanZ: number;
  ownClearanceMm?: number;
  leftFillerMm?: number;
  rightFillerMm?: number;
  excludeModuleId?: string;
  excludeFixtureId?: string;
  project: StolarzProject;
  disableSnap: boolean;
  thresholdMm?: number;
}): SnapResult2D {
  const {
    rawX,
    rawZ,
    spanX,
    spanZ,
    ownClearanceMm = 0,
    leftFillerMm = 0,
    rightFillerMm = 0,
    excludeModuleId,
    excludeFixtureId,
    project,
    disableSnap,
    thresholdMm = MAGNETIC_SNAP_THRESHOLD_MM,
  } = params;

  const roundedX = Math.round(rawX);
  const roundedZ = Math.round(rawZ);

  if (disableSnap) {
    return {
      xMm: roundedX,
      zMm: roundedZ,
      snapLineWorldX: null,
      snapLineWorldZ: null,
      snappedLabels: [],
    };
  }

  let bestX: AxisCandidate | null = null;
  let bestZ: AxisCandidate | null = null;

  const trySnapX = (targetMinX: number, guideX: number, label: string) => {
    const d = Math.abs(rawX - targetMinX);
    if (d <= thresholdMm && (!bestX || d < bestX.dist - 0.01)) {
      bestX = {
        snappedCoord: Math.round(targetMinX),
        guideLineCoord: guideX,
        label,
        dist: d,
      };
    }
  };

  const trySnapZ = (targetMinZ: number, guideZ: number, label: string) => {
    const d = Math.abs(rawZ - targetMinZ);
    if (d <= thresholdMm && (!bestZ || d < bestZ.dist - 0.01)) {
      bestZ = {
        snappedCoord: Math.round(targetMinZ),
        guideLineCoord: guideZ,
        label,
        dist: d,
      };
    }
  };

  const roomW = project.roomWidthMm;
  const roomD = project.roomDepthMm;

  // 1. Room walls
  trySnapX(0, 0, 'Ściana L');
  if (leftFillerMm > 0) {
    trySnapX(leftFillerMm, 0, `Ściana L (+blenda ${leftFillerMm})`);
  }
  trySnapX(roomW - spanX, roomW, 'Ściana P');
  if (rightFillerMm > 0) {
    trySnapX(roomW - spanX - rightFillerMm, roomW, `Ściana P (+blenda ${rightFillerMm})`);
  }
  trySnapZ(0, 0, 'Ściana tylna');
  trySnapZ(roomD - spanZ, roomD, 'Ściana przednia');

  // 2. Attic blueprint reference lines (LINIA H=140cm / LINIA H=220cm)
  const al = project.floorPlan?.atticLines;
  if (al && al.enabled) {
    const offX = project.floorPlan?.offsetXMm ?? 0;
    const h1Cm = Math.round(al.line1HeightMm / 10);
    const h2Cm = Math.round(al.line2HeightMm / 10);
    if (al.slopeSide === 'LEFT' || al.slopeSide === 'BOTH') {
      const lx1 = offX + al.line1DistanceFromWallMm;
      const lx2 = offX + al.line2DistanceFromWallMm;
      trySnapX(lx1, lx1, `Linia H=${h1Cm}cm`);
      trySnapX(lx1 - spanX, lx1, `Linia H=${h1Cm}cm`);
      trySnapX(lx2, lx2, `Linia H=${h2Cm}cm`);
      trySnapX(lx2 - spanX, lx2, `Linia H=${h2Cm}cm`);
    }
    if (al.slopeSide === 'RIGHT' || al.slopeSide === 'BOTH') {
      const rx1 = offX + roomW - al.line1DistanceFromWallMm;
      const rx2 = offX + roomW - al.line2DistanceFromWallMm;
      trySnapX(rx1, rx1, `Linia H=${h1Cm}cm`);
      trySnapX(rx1 - spanX, rx1, `Linia H=${h1Cm}cm`);
      trySnapX(rx2, rx2, `Linia H=${h2Cm}cm`);
      trySnapX(rx2 - spanX, rx2, `Linia H=${h2Cm}cm`);
    }
  }

  // 3. Other CabinetModules (left-to-right chaining, aligned faces, corner joins)
  const visibleModules = getVisibleModules(project);
  for (const other of visibleModules) {
    if (other.id === excludeModuleId) continue;
    const oSpan = getModuleWorldFootprintSpan(other);
    const oMinX = other.xMm;
    const oMaxX = other.xMm + oSpan.spanX;
    const oMinZ = other.zMm;
    const oMaxZ = other.zMm + oSpan.spanZ;

    // Prioritize nearby Z bands for side-by-side X chaining, plus exact X column alignment
    const zNear = rawZ < oMaxZ + 700 && rawZ + spanZ > oMinZ - 700;
    if (zNear) {
      trySnapX(oMaxX + ownClearanceMm, oMaxX, other.code);
      trySnapX(oMinX - spanX - ownClearanceMm, oMinX, other.code);
    }
    trySnapX(oMinX, oMinX, `Lico ${other.code}`);
    trySnapX(oMaxX - spanX, oMaxX, `Lico ${other.code}`);

    const xNear = rawX < oMaxX + 700 && rawX + spanX > oMinX - 700;
    if (xNear) {
      trySnapZ(oMinZ, oMinZ, other.code);
      trySnapZ(oMaxZ - spanZ, oMaxZ, `Front ${other.code}`);
      trySnapZ(oMaxZ + ownClearanceMm, oMaxZ, other.code);
      trySnapZ(oMinZ - spanZ - ownClearanceMm, oMinZ, other.code);
    }
  }

  // 4. RoomFixtures (outer bounds + clearanceMm, e.g., 15mm washer vibration gap or 0mm sewer stack)
  for (const fx of project.fixtures ?? []) {
    if (fx.id === excludeFixtureId) continue;
    const fSpan = getFixtureWorldFootprintSpan(fx);
    const fMinX = fx.xMm;
    const fMaxX = fx.xMm + fSpan.spanX;
    const fMinZ = fx.zMm;
    const fMaxZ = fx.zMm + fSpan.spanZ;
    const clearGap = Math.max(ownClearanceMm, fx.clearanceMm || 0);
    const gapSuffix = clearGap > 0 ? ` (+${clearGap} mm)` : '';

    const zNear = rawZ < fMaxZ + 550 && rawZ + spanZ > fMinZ - 550;
    if (zNear) {
      trySnapX(fMaxX + clearGap, fMaxX + clearGap, `${fx.code}${gapSuffix}`);
      trySnapX(fMinX - spanX - clearGap, fMinX - clearGap, `${fx.code}${gapSuffix}`);
    }
    trySnapX(fMinX, fMinX, `Lico ${fx.code}`);
    trySnapX(fMaxX - spanX, fMaxX, `Lico ${fx.code}`);

    const xNear = rawX < fMaxX + 550 && rawX + spanX > fMinX - 550;
    if (xNear) {
      trySnapZ(fMinZ, fMinZ, fx.code);
      trySnapZ(fMaxZ + clearGap, fMaxZ + clearGap, `${fx.code}${gapSuffix}`);
      trySnapZ(fMinZ - spanZ - clearGap, fMinZ - clearGap, `${fx.code}${gapSuffix}`);
    }
  }

  const finalX = bestX ? (bestX as AxisCandidate).snappedCoord : roundedX;
  const finalZ = bestZ ? (bestZ as AxisCandidate).snappedCoord : roundedZ;

  const labels: string[] = [];
  if (bestX) labels.push((bestX as AxisCandidate).label);
  if (bestZ && (bestZ as AxisCandidate).label !== (bestX as AxisCandidate | null)?.label) {
    labels.push((bestZ as AxisCandidate).label);
  }

  return {
    xMm: finalX,
    zMm: finalZ,
    snapLineWorldX: bestX ? (bestX as AxisCandidate).guideLineCoord : null,
    snapLineWorldZ: bestZ ? (bestZ as AxisCandidate).guideLineCoord : null,
    snappedLabels: labels,
  };
}

/**
 * Manages dynamic 3D floor laser snap-alignment lines during interactive drag-and-drop.
 */
export class SnapGuideOverlay3D {
  public readonly group: THREE.Group;
  private readonly lineX: THREE.Line;
  private readonly lineZ: THREE.Line;
  private readonly geoX: THREE.BufferGeometry;
  private readonly geoZ: THREE.BufferGeometry;
  private readonly mat: THREE.LineBasicMaterial;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'SnapGuideOverlay3D';
    this.group.visible = false;

    this.mat = new THREE.LineBasicMaterial({
      color: 0xe59934,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
    });

    this.geoX = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 5, -200),
      new THREE.Vector3(0, 5, 3200),
    ]);
    this.lineX = new THREE.Line(this.geoX, this.mat);
    this.lineX.renderOrder = 10;
    this.group.add(this.lineX);

    this.geoZ = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-200, 5, 0),
      new THREE.Vector3(4200, 5, 0),
    ]);
    this.lineZ = new THREE.Line(this.geoZ, this.mat);
    this.lineZ.renderOrder = 10;
    this.group.add(this.lineZ);
  }

  public updateGuides(
    snapX: number | null,
    snapZ: number | null,
    roomWidthMm: number,
    roomDepthMm: number
  ): void {
    if (snapX === null && snapZ === null) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    if (snapX !== null) {
      this.lineX.visible = true;
      const pos = this.geoX.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, snapX, 5.5, -180);
      pos.setXYZ(1, snapX, 5.5, Math.max(2400, roomDepthMm) + 260);
      pos.needsUpdate = true;
    } else {
      this.lineX.visible = false;
    }

    if (snapZ !== null) {
      this.lineZ.visible = true;
      const pos = this.geoZ.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, -180, 5.5, snapZ);
      pos.setXYZ(1, Math.max(2800, roomWidthMm) + 260, 5.5, snapZ);
      pos.needsUpdate = true;
    } else {
      this.lineZ.visible = false;
    }
  }

  public hide(): void {
    this.group.visible = false;
  }

  public dispose(): void {
    this.geoX.dispose();
    this.geoZ.dispose();
    this.mat.dispose();
  }
}
