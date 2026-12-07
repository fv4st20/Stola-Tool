import * as THREE from 'three';
import type {
  ProjectCalculationResult,
  RoomFixture,
  StolarzProject,
} from '../../types/domain';
import { getModuleTotalLocalHeightMm, getVisibleModules } from './AtticSlopeRoom3D';
import type { ProjectedOverlayLabel } from './DimensionOverlay3D';
import type { MaterialLibrary3D } from './MaterialLibrary3D';

export interface FixtureWorldPlacement {
  originX: number;
  originY: number;
  originZ: number;
  rotYRad: number;
  spanX: number;
  spanZ: number;
}

export interface BuiltFixtureRecord {
  fixture: RoomFixture;
  rootGroup: THREE.Group;
  edgeLines: THREE.LineSegments[];
  haloLines: THREE.Line[];
}

export interface RoomFixturesBuildResult {
  group: THREE.Group;
  fixtureRecords: Map<string, BuiltFixtureRecord>;
  collidingFixtureIds: Set<string>;
  planLabels: ProjectedOverlayLabel[];
  syncFixtureHighlights: (
    selectedFixtureId: string | null,
    materials: MaterialLibrary3D
  ) => void;
  dispose: () => void;
}

/**
 * Computes world placement for a RoomFixture across all 4 rotations (`0 | 90 | -90 | 180`),
 * guaranteeing `(fixture.xMm, fixture.zMm)` is always the `(minWorldX, minWorldZ)` corner of its footprint.
 */
export function getFixtureWorldPlacement(fx: RoomFixture): FixtureWorldPlacement {
  const originY = fx.yMm || 0;
  if (fx.rotationDeg === 90) {
    return {
      originX: fx.xMm,
      originY,
      originZ: fx.zMm + fx.widthMm,
      rotYRad: Math.PI / 2,
      spanX: fx.depthMm,
      spanZ: fx.widthMm,
    };
  }
  if (fx.rotationDeg === -90) {
    return {
      originX: fx.xMm + fx.depthMm,
      originY,
      originZ: fx.zMm,
      rotYRad: -Math.PI / 2,
      spanX: fx.depthMm,
      spanZ: fx.widthMm,
    };
  }
  if (fx.rotationDeg === 180) {
    return {
      originX: fx.xMm + fx.widthMm,
      originY,
      originZ: fx.zMm + fx.depthMm,
      rotYRad: Math.PI,
      spanX: fx.widthMm,
      spanZ: fx.depthMm,
    };
  }
  return {
    originX: fx.xMm,
    originY,
    originZ: fx.zMm,
    rotYRad: 0,
    spanX: fx.widthMm,
    spanZ: fx.depthMm,
  };
}

function detectLiveFixtureCollisions(
  project: StolarzProject,
  calculation: ProjectCalculationResult
): Set<string> {
  const set = new Set<string>();
  const fixtures = project.fixtures ?? [];
  const modules = getVisibleModules(project);

  // 1. Warnings reported by calculation engine
  for (const w of calculation.warnings) {
    if (
      w.code === 'FIXTURE_COLLISION' ||
      w.code === 'WASHER_CLEARANCE_LOW' ||
      w.code === 'WINDOW_BLOCKED'
    ) {
      if (w.fixtureId) {
        set.add(w.fixtureId);
      } else {
        for (const fx of fixtures) {
          if (w.message.includes(fx.code) || w.title.includes(fx.code)) {
            set.add(fx.id);
          }
        }
      }
    }
  }

  // 2. Direct geometric AABB overlap & washer vibration clearance check for instant 3D feedback
  for (const fx of fixtures) {
    const fp = getFixtureWorldPlacement(fx);
    const fxMinX = fx.xMm;
    const fxMaxX = fx.xMm + fp.spanX;
    const fxMinZ = fx.zMm;
    const fxMaxZ = fx.zMm + fp.spanZ;
    const fxMinY = fx.yMm || 0;
    const fxMaxY = fxMinY + fx.heightMm;

    const reqClear = fx.kind === 'WASHING_MACHINE' ? Math.max(15, fx.clearanceMm || 15) : 0;

    for (const m of modules) {
      const mSpanX = Math.abs(m.rotationDeg) === 90 ? m.depthMm : m.widthMm;
      const mSpanZ = Math.abs(m.rotationDeg) === 90 ? m.widthMm : m.depthMm;
      const mMinX = m.xMm;
      const mMaxX = m.xMm + mSpanX;
      const mMinZ = m.zMm;
      const mMaxZ = m.zMm + mSpanZ;
      const mMinY = m.yMm || 0;
      const mMaxY = mMinY + getModuleTotalLocalHeightMm(m);

      const overlapY = fxMinY < mMaxY - 2 && fxMaxY > mMinY + 2;
      if (!overlapY) continue;

      const overlapStrictX = fxMinX < mMaxX - 1 && fxMaxX > mMinX + 1;
      const overlapStrictZ = fxMinZ < mMaxZ - 1 && fxMaxZ > mMinZ + 1;
      if (overlapStrictX && overlapStrictZ) {
        set.add(fx.id);
        continue;
      }

      if (reqClear > 0) {
        const nearX = fxMinX - reqClear < mMaxX - 0.5 && fxMaxX + reqClear > mMinX + 0.5;
        const nearZ = fxMinZ < mMaxZ - 5 && fxMaxZ > mMinZ + 5;
        if (nearX && nearZ) {
          set.add(fx.id);
        }
      }
    }
  }

  return set;
}

/**
 * Builds procedural 3D architectural & appliance models (plus 2D top-down plan symbols,
 * door-swing arcs, and vibration-clearance halos) for all 10 RoomFixtureKinds.
 */
export function buildRoomFixtures3D(
  project: StolarzProject,
  calculation: ProjectCalculationResult,
  materials: MaterialLibrary3D
): RoomFixturesBuildResult {
  const group = new THREE.Group();
  group.name = 'RoomFixtures3DGroup';

  const fixtureRecords = new Map<string, BuiltFixtureRecord>();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const planLabels: ProjectedOverlayLabel[] = [];

  const fixtures = project.fixtures ?? [];
  const collidingFixtureIds = detectLiveFixtureCollisions(project, calculation);

  const swingArcMat = new THREE.LineDashedMaterial({
    color: 0xe59934,
    dashSize: 34,
    gapSize: 22,
    transparent: true,
    opacity: 0.85,
  });
  const swingSectorMat = new THREE.MeshBasicMaterial({
    color: 0xe59934,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const clearanceDashMat = new THREE.LineDashedMaterial({
    color: 0xf59e0b,
    dashSize: 24,
    gapSize: 18,
    transparent: true,
    opacity: 0.88,
  });
  const collisionHaloMat = new THREE.LineBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.98,
  });
  const selectedHaloMat = new THREE.LineBasicMaterial({
    color: 0xe59934,
    transparent: true,
    opacity: 0.98,
  });
  const hatchMat = new THREE.LineBasicMaterial({
    color: 0x8a909e,
    transparent: true,
    opacity: 0.65,
  });
  disposableMaterials.push(
    swingArcMat,
    swingSectorMat,
    clearanceDashMat,
    collisionHaloMat,
    selectedHaloMat,
    hatchMat
  );

  for (const fx of fixtures) {
    const rootGroup = new THREE.Group();
    rootGroup.name = `Fixture_${fx.code}_${fx.id}`;
    const placement = getFixtureWorldPlacement(fx);
    rootGroup.position.set(placement.originX, placement.originY, placement.originZ);
    rootGroup.rotation.y = placement.rotYRad;
    group.add(rootGroup);

    const edgeLines: THREE.LineSegments[] = [];
    const haloLines: THREE.Line[] = [];

    const W = Math.max(40, fx.widthMm);
    const H = Math.max(40, fx.heightMm);
    const D = Math.max(30, fx.depthMm);

    const addBox = (
      w: number,
      h: number,
      d: number,
      cx: number,
      cy: number,
      cz: number,
      mat: THREE.Material,
      trackEdges = true
    ) => {
      const geo = new THREE.BoxGeometry(Math.max(1, w), Math.max(1, h), Math.max(1, d));
      disposableGeometries.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { fixtureId: fx.id };
      rootGroup.add(mesh);

      if (trackEdges) {
        const eg = new THREE.EdgesGeometry(geo, 18);
        disposableGeometries.push(eg);
        const el = new THREE.LineSegments(eg, materials.edgeLineDefault);
        el.position.copy(mesh.position);
        rootGroup.add(el);
        edgeLines.push(el);
      }
      return mesh;
    };

    const addFloorDoorSwingArc = (hingeLocalX: number, hingeLocalZ: number, radiusMm: number, clockwiseFromPlusX: boolean) => {
      const r = Math.max(120, radiusMm);
      const pts: THREE.Vector3[] = [new THREE.Vector3(hingeLocalX, 3.2, hingeLocalZ)];
      const segs = 20;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * (Math.PI / 2);
        const dx = clockwiseFromPlusX ? Math.cos(a) * r : -Math.cos(a) * r;
        const dz = Math.sin(a) * r;
        pts.push(new THREE.Vector3(hingeLocalX + dx, 3.2, hingeLocalZ + dz));
      }
      pts.push(new THREE.Vector3(hingeLocalX, 3.2, hingeLocalZ));

      const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
      disposableGeometries.push(arcGeo);
      const arcLine = new THREE.Line(arcGeo, swingArcMat);
      arcLine.computeLineDistances();
      arcLine.position.y = -(fx.yMm || 0);
      rootGroup.add(arcLine);

      // Subtle filled sector for crisp 2D plan readability
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * (Math.PI / 2);
        const sx = clockwiseFromPlusX ? Math.cos(a) * r : -Math.cos(a) * r;
        const sy = -Math.sin(a) * r;
        shape.lineTo(sx, sy);
      }
      shape.closePath();
      const secGeo = new THREE.ShapeGeometry(shape);
      secGeo.rotateX(-Math.PI / 2);
      disposableGeometries.push(secGeo);
      const secMesh = new THREE.Mesh(secGeo, swingSectorMat);
      secMesh.position.set(hingeLocalX, 2.6 - (fx.yMm || 0), hingeLocalZ);
      secMesh.renderOrder = 2;
      rootGroup.add(secMesh);
    };

    const addClearanceHalo = (clearMm: number) => {
      const c = Math.max(0, clearMm);
      if (c <= 0) return;
      const yLocal = 3.5 - (fx.yMm || 0);
      const pts = [
        new THREE.Vector3(-c, yLocal, -c),
        new THREE.Vector3(W + c, yLocal, -c),
        new THREE.Vector3(W + c, yLocal, D + c),
        new THREE.Vector3(-c, yLocal, D + c),
        new THREE.Vector3(-c, yLocal, -c),
      ];
      const hGeo = new THREE.BufferGeometry().setFromPoints(pts);
      disposableGeometries.push(hGeo);
      const hLine = new THREE.Line(hGeo, clearanceDashMat);
      hLine.computeLineDistances();
      rootGroup.add(hLine);
      haloLines.push(hLine);
    };

    switch (fx.kind) {
      case 'FRIDGE_FREESTANDING': {
        const freezerH = Math.min(H * 0.36, 680);
        const upperH = H - freezerH - 12;
        // Main inox cabinet body
        addBox(W, H, D - 42, W / 2, H / 2, (D - 42) / 2, materials.darkSteelMaterial);
        // Lower freezer door + Upper fridge door
        addBox(W - 4, freezerH, 38, W / 2, freezerH / 2, D - 19, materials.aluminiumMaterial);
        addBox(
          W - 4,
          upperH,
          38,
          W / 2,
          freezerH + 12 + upperH / 2,
          D - 19,
          materials.aluminiumMaterial
        );
        // Vertical bar handles
        addBox(12, 260, 24, W - 38, freezerH + 210, D + 12, materials.darkSteelMaterial, false);
        addBox(12, 180, 24, W - 38, freezerH - 130, D + 12, materials.darkSteelMaterial, false);
        addClearanceHalo(fx.clearanceMm || 25);
        addFloorDoorSwingArc(0, D, fx.doorSwingMm ?? W, true);
        break;
      }

      case 'WASHING_MACHINE':
      case 'TUMBLE_DRYER': {
        const isDryer = fx.kind === 'TUMBLE_DRYER';
        const bodyMat = materials.applianceWhiteMaterial;
        addBox(W, H, D, W / 2, H / 2, D / 2, bodyMat);

        // Top control fascia + detergent drawer + rotary program dial
        addBox(W - 6, 115, 10, W / 2, H - 62, D + 4, bodyMat, false);
        addBox(135, 68, 12, 82, H - 62, D + 6, materials.aluminiumMaterial, false);
        const dialGeo = new THREE.CylinderGeometry(21, 21, 16, 20);
        dialGeo.rotateX(Math.PI / 2);
        disposableGeometries.push(dialGeo);
        const dialMesh = new THREE.Mesh(dialGeo, materials.darkSteelMaterial);
        dialMesh.position.set(W / 2, H - 62, D + 8);
        dialMesh.userData = { fixtureId: fx.id };
        rootGroup.add(dialMesh);
        addBox(120, 38, 12, W - 92, H - 62, D + 6, materials.applianceGlassMaterial, false);

        // Circular porthole drum ring + dark tinted glass bowl
        const drumR = Math.min(W, H) * 0.28;
        const ringGeo = new THREE.TorusGeometry(drumR, 18, 12, 28);
        disposableGeometries.push(ringGeo);
        const ringMesh = new THREE.Mesh(
          ringGeo,
          isDryer ? materials.aluminiumMaterial : materials.darkSteelMaterial
        );
        ringMesh.position.set(W / 2, H * 0.45, D + 8);
        ringMesh.userData = { fixtureId: fx.id };
        rootGroup.add(ringMesh);

        const glassGeo = new THREE.CylinderGeometry(drumR - 8, drumR - 18, 18, 24);
        glassGeo.rotateX(Math.PI / 2);
        disposableGeometries.push(glassGeo);
        const glassMesh = new THREE.Mesh(glassGeo, materials.applianceGlassMaterial);
        glassMesh.position.set(W / 2, H * 0.45, D + 4);
        glassMesh.userData = { fixtureId: fx.id };
        rootGroup.add(glassMesh);

        if (isDryer) {
          // Condenser air louver panel at bottom-left
          addBox(160, 95, 8, 110, 72, D + 3, materials.aluminiumMaterial, false);
        }

        addClearanceHalo(Math.max(15, fx.clearanceMm || 15));
        addFloorDoorSwingArc(40, D, fx.doorSwingMm ?? Math.min(480, W * 0.8), true);
        break;
      }

      case 'TV_SCREEN': {
        const panelD = Math.min(D, 36);
        // Ultra-slim bezel & OLED glass panel
        addBox(W, H, panelD, W / 2, H / 2, D - panelD / 2, materials.golaProfileMaterial);
        addBox(
          W - 18,
          H - 18,
          6,
          W / 2,
          H / 2,
          D + 2,
          materials.applianceGlassMaterial,
          false
        );
        // Rear VESA wall-mount box
        addBox(
          Math.min(420, W * 0.35),
          Math.min(260, H * 0.35),
          Math.max(14, D - panelD),
          W / 2,
          H / 2,
          (D - panelD) / 2,
          materials.darkSteelMaterial,
          false
        );
        break;
      }

      case 'DISHWASHER_STANDALONE': {
        addBox(W, H, D, W / 2, H / 2, D / 2, materials.aluminiumMaterial);
        // Top display bar & recessed pocket handle
        addBox(W - 6, 95, 10, W / 2, H - 52, D + 4, materials.darkSteelMaterial, false);
        addBox(210, 26, 12, W / 2, H - 52, D + 6, materials.applianceGlassMaterial, false);
        // Bottom kickplate
        addBox(W - 8, 75, 12, W / 2, 38, D - 12, materials.golaProfileMaterial, false);
        addClearanceHalo(fx.clearanceMm || 5);
        break;
      }

      case 'RANGE_COOKER_HOOD': {
        // Freestanding range cooker
        addBox(W, H, D, W / 2, H / 2, D / 2, materials.aluminiumMaterial);
        // Oven black glass window + handle
        addBox(W - 70, H * 0.54, 10, W / 2, H * 0.44, D + 4, materials.applianceGlassMaterial, false);
        addBox(W - 96, 14, 28, W / 2, H * 0.74, D + 18, materials.chromeRodMaterial, false);
        // Induction glass top + 4 cooking zones
        addBox(W - 12, 8, D - 16, W / 2, H + 4, D / 2, materials.applianceGlassMaterial, false);
        const zoneGeo = new THREE.RingGeometry(52, 58, 24);
        zoneGeo.rotateX(-Math.PI / 2);
        disposableGeometries.push(zoneGeo);
        const zoneMat = new THREE.MeshBasicMaterial({ color: 0xe59934, side: THREE.DoubleSide });
        disposableMaterials.push(zoneMat);
        for (const [zx, zz] of [
          [W * 0.27, D * 0.3],
          [W * 0.73, D * 0.3],
          [W * 0.27, D * 0.7],
          [W * 0.73, D * 0.7],
        ]) {
          const zm = new THREE.Mesh(zoneGeo, zoneMat);
          zm.position.set(zx, H + 8.5, zz);
          rootGroup.add(zm);
        }
        // Overhead stainless T-chimney extractor hood
        const hoodY = H + 680;
        addBox(W, 56, D * 0.82, W / 2, hoodY, (D * 0.82) / 2, materials.aluminiumMaterial);
        addBox(240, 620, 210, W / 2, hoodY + 338, 105, materials.aluminiumMaterial);
        break;
      }

      case 'WINDOW_SILL': {
        const frameT = 58;
        // Outer perimeter window frame
        addBox(W, frameT, D * 0.55, W / 2, frameT / 2, D * 0.35, materials.applianceWhiteMaterial);
        addBox(W, frameT, D * 0.55, W / 2, H - frameT / 2, D * 0.35, materials.applianceWhiteMaterial);
        addBox(frameT, H - 2 * frameT, D * 0.55, frameT / 2, H / 2, D * 0.35, materials.applianceWhiteMaterial);
        addBox(frameT, H - 2 * frameT, D * 0.55, W - frameT / 2, H / 2, D * 0.35, materials.applianceWhiteMaterial);
        // Center casement mullion + window handle
        addBox(frameT * 0.85, H - 2 * frameT, D * 0.58, W / 2, H / 2, D * 0.35, materials.applianceWhiteMaterial);
        addBox(14, 86, 28, W / 2 + 12, H * 0.45, D * 0.68, materials.chromeRodMaterial, false);
        // Translucent glazed panes
        const paneW = Math.max(60, (W - 3 * frameT) / 2);
        const paneH = Math.max(80, H - 2 * frameT);
        addBox(paneW, paneH, 16, frameT + paneW / 2, H / 2, D * 0.35, materials.windowGlassMaterial, false);
        addBox(paneW, paneH, 16, W - frameT - paneW / 2, H / 2, D * 0.35, materials.windowGlassMaterial, false);
        // Projecting interior window sill (parapet)
        addBox(W + 60, 28, D + 42, W / 2, -14, (D + 42) / 2, materials.applianceWhiteMaterial);
        break;
      }

      case 'ROOM_DOOR': {
        const jambW = 54;
        // Door frame (ościeżnica)
        addBox(jambW, H, D, jambW / 2, H / 2, D / 2, materials.darkSteelMaterial);
        addBox(jambW, H, D, W - jambW / 2, H / 2, D / 2, materials.darkSteelMaterial);
        addBox(W, jambW, D, W / 2, H - jambW / 2, D / 2, materials.darkSteelMaterial);
        // Partially ajar door leaf + handle
        const leafW = Math.max(120, W - 2 * jambW);
        addBox(leafW, H - jambW, 42, W / 2, (H - jambW) / 2, D * 0.5 + 8, materials.applianceWhiteMaterial);
        addBox(110, 14, 38, W - jambW - 75, Math.min(H - 120, 1020), D + 18, materials.chromeRodMaterial, false);
        // 90° Architectural door swing arc on floor!
        addFloorDoorSwingArc(jambW, D, fx.doorSwingMm ?? leafW, true);
        break;
      }

      case 'PLUMBING_STACK': {
        // Architectural 20x20 cm plumbing riser shaft + PVC Ø110 pipe + top CAD cross-hatch
        addBox(W, H, D, W / 2, H / 2, D / 2, materials.plumbingPipeMaterial);
        const pipeR = Math.min(55, Math.min(W, D) * 0.28);
        const pipeGeo = new THREE.CylinderGeometry(pipeR, pipeR, H + 24, 18);
        disposableGeometries.push(pipeGeo);
        const pipeMesh = new THREE.Mesh(pipeGeo, materials.darkSteelMaterial);
        pipeMesh.position.set(W / 2, H / 2, D / 2);
        pipeMesh.userData = { fixtureId: fx.id };
        rootGroup.add(pipeMesh);

        // Diagonal cross-hatch on top & floor footprint so it reads unmistakably in PLAN_2D
        const hatchPts = [
          new THREE.Vector3(0, H + 2, 0),
          new THREE.Vector3(W, H + 2, D),
          new THREE.Vector3(W, H + 2, 0),
          new THREE.Vector3(0, H + 2, D),
        ];
        const hGeo = new THREE.BufferGeometry().setFromPoints(hatchPts);
        disposableGeometries.push(hGeo);
        rootGroup.add(new THREE.LineSegments(hGeo, hatchMat));
        break;
      }

      case 'RADIATOR':
      default: {
        // Ribbed panel steel radiator + thermostatic valve
        addBox(W, H, D, W / 2, H / 2, D / 2, materials.applianceWhiteMaterial);
        const ribStep = 55;
        const ribCount = Math.min(28, Math.floor((W - 40) / ribStep));
        for (let r = 0; r < ribCount; r++) {
          const rx = 28 + r * ribStep;
          addBox(8, H - 36, 8, rx, H / 2, D + 3, materials.aluminiumMaterial, false);
        }
        // Thermostatic valve head on right side
        const valveGeo = new THREE.CylinderGeometry(16, 16, 52, 14);
        valveGeo.rotateZ(Math.PI / 2);
        disposableGeometries.push(valveGeo);
        const valveMesh = new THREE.Mesh(valveGeo, materials.chromeRodMaterial);
        valveMesh.position.set(W + 26, H - 55, D / 2);
        valveMesh.userData = { fixtureId: fx.id };
        rootGroup.add(valveMesh);
        break;
      }
    }

    const isColliding = collidingFixtureIds.has(fx.id);
    planLabels.push({
      id: `fx-plan-lbl-${fx.id}`,
      worldPos: new THREE.Vector3(
        fx.xMm + placement.spanX / 2,
        (fx.yMm || 0) + fx.heightMm + 30,
        fx.zMm + placement.spanZ / 2
      ),
      text: fx.code,
      subText: `${Math.round(fx.widthMm)}×${Math.round(fx.depthMm)}`,
      tone: isColliding ? 'danger' : 'neutral',
    });

    fixtureRecords.set(fx.id, {
      fixture: fx,
      rootGroup,
      edgeLines,
      haloLines,
    });
  }

  const syncFixtureHighlights = (
    selectedFixtureId: string | null,
    mats: MaterialLibrary3D
  ) => {
    for (const [fxId, rec] of fixtureRecords.entries()) {
      const isColliding = collidingFixtureIds.has(fxId);
      const isSelected = fxId === selectedFixtureId;
      const lineMat = isColliding
        ? mats.edgeLineCollision
        : isSelected
          ? mats.edgeLineSelected
          : mats.edgeLineDefault;

      for (const el of rec.edgeLines) {
        el.material = lineMat;
      }
      for (const hl of rec.haloLines) {
        hl.material = isColliding
          ? collisionHaloMat
          : isSelected
            ? selectedHaloMat
            : clearanceDashMat;
      }
    }
  };

  return {
    group,
    fixtureRecords,
    collidingFixtureIds,
    planLabels,
    syncFixtureHighlights,
    dispose: () => {
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
    },
  };
}
