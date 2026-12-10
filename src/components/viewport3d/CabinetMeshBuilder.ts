import * as THREE from 'three';
import type {
  CabinetModule,
  CorpusJoineryRules,
  FrontMillingProfile,
  GapRules,
  StolarzProject,
  WardrobeSectionSpec,
} from '../../types/domain';
import {
  evalBackSlopeRearLocalZ,
  evalSideSlopeLocalY,
  getModuleCorpusBottomLocalYMm,
  getModuleTotalLocalHeightMm,
  getModuleWorldPlacement,
  getSideSlopeBreakpointsInRange,
  getVisibleModules,
} from './AtticSlopeRoom3D';
import type { MaterialLibrary3D } from './MaterialLibrary3D';

export type AnimatedKind =
  | 'HINGED_DOOR'
  | 'FLAP_SINGLE'
  | 'FLAP_BIFOLD'
  | 'DISHWASHER_DOOR'
  | 'CORNER_BIFOLD'
  | 'DRAWER'
  | 'SLIDING_DOOR';

export interface AnimatedElementController {
  key: string;
  moduleId: string;
  kind: AnimatedKind;
  currentProgress: number;
  applyProgress: (progress: number) => void;
}

export interface HingedDoorSweepDescriptor {
  key: string;
  module: CabinetModule;
  hingeSide: 'LEFT' | 'RIGHT';
  hingeLocalX: number;
  hingeLocalZ: number;
  doorWidthMm: number;
  bottomLocalY: number;
  evalDoorTopLocalYAtOffset: (distFromHingeMm: number) => number;
  doorMeshes: THREE.Mesh[];
  doorEdgeLines: THREE.LineSegments[];
  originalMaterials: THREE.Material[];
}

export type PartRoleTag =
  | 'FRONT'
  | 'SIDE_L'
  | 'SIDE_R'
  | 'TOP'
  | 'BOTTOM'
  | 'BACK'
  | 'SHELF'
  | 'DIVIDER'
  | 'DRAWER'
  | 'PLINTH'
  | 'FILLER'
  | 'SLIDING';

export interface ExplodablePartDescriptor {
  group: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  moduleId: string;
  moduleCode: string;
  roleTag: PartRoleTag;
  labelHint: string;
}

export interface BuiltModuleRecord {
  module: CabinetModule;
  rootGroup: THREE.Group;
  frontsNodes: THREE.Object3D[];
  interiorHighlightNodes: THREE.Object3D[];
  selectionEdgeLines: THREE.LineSegments[];
}

export interface CabinetsSceneBuildResult {
  group: THREE.Group;
  moduleRecords: Map<string, BuiltModuleRecord>;
  animatedControllers: Map<string, AnimatedElementController>;
  hingedDoorSweeps: HingedDoorSweepDescriptor[];
  explodableParts: ExplodablePartDescriptor[];
  dispose: () => void;
}

function resolveGaps(project: StolarzProject, mod: CabinetModule): GapRules {
  return {
    ...project.globalGaps,
    ...(mod.gapOverrides ?? {}),
  };
}

function resolveJoinery(project: StolarzProject, mod: CabinetModule): CorpusJoineryRules {
  return {
    ...project.globalJoinery,
    ...(mod.joineryOverrides ?? {}),
  };
}

function scaleBoxUVs(geo: THREE.BoxGeometry, w: number, h: number, d: number): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  const norm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!uv || !norm || !pos) return;

  const scale = 850;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const px = pos.getX(i) + w / 2;
    const py = pos.getY(i) + h / 2;
    const pz = pos.getZ(i) + d / 2;

    if (nx > 0.5) {
      // Side face (Z, Y) -> V along Y so vertical grain runs along height
      uv.setXY(i, pz / scale, py / scale);
    } else if (ny > 0.5) {
      // Top/bottom face (X, Z) -> V along X so horizontal boards carry grain along width
      uv.setXY(i, pz / scale, px / scale);
    } else {
      // Front/back face (X, Y) -> V along Y
      uv.setXY(i, px / scale, py / scale);
    }
  }
  uv.needsUpdate = true;
}

/**
 * Builds an extruded 2D polygon in (X, Y) extruded along +Z from z=0 to z=thicknessMm.
 * Normalizes UVs in millimeter space (850mm tile) so wood grain matches BoxGeometry boards.
 */
function createXYExtrudedGeometry(
  pointsXY: Array<{ x: number; y: number }>,
  thicknessZ: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXY.forEach((pt, idx) => {
    if (idx === 0) shape.moveTo(pt.x, pt.y);
    else shape.lineTo(pt.x, pt.y);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1, thicknessZ),
    bevelEnabled: false,
  });

  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (uv && pos) {
    const scale = 850;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / scale, pos.getY(i) / scale);
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an extruded 2D polygon in (Z, Y) extruded along +X from x=0 to x=thicknessX.
 * Used for trapezoidal side panels & vertical dividers under rear roof slopes (hasBackSlope).
 */
function createZYExtrudedGeometry(
  pointsZY: Array<{ z: number; y: number }>,
  thicknessX: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Build in shape (u, v) = (-z, y), extrude along +z_shape, then rotateY(+PI/2):
  // After rotateY(+PI/2): x = z_shape (0..thicknessX), y = v (y), z = -u = +z!
  pointsZY.forEach((pt, idx) => {
    if (idx === 0) shape.moveTo(-pt.z, pt.y);
    else shape.lineTo(-pt.z, pt.y);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1, thicknessX),
    bevelEnabled: false,
  });
  geo.rotateY(Math.PI / 2);

  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (uv && pos) {
    const scale = 850;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getZ(i) / scale, pos.getY(i) / scale);
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

function computeHingeCupOffsets(doorHeightMm: number, safeMaxHeightMm?: number): number[] {
  const effectiveH = Math.max(180, Math.min(doorHeightMm, (safeMaxHeightMm ?? doorHeightMm) - 35));
  const bottomOff = Math.min(100, effectiveH * 0.22);
  const topPos = Math.max(bottomOff + 60, effectiveH - 100);

  let count = 2;
  if (doorHeightMm > 2000) count = 5;
  else if (doorHeightMm > 1600) count = 4;
  else if (doorHeightMm > 900) count = 3;

  if (topPos - bottomOff < 140) {
    return [Math.round(effectiveH * 0.5)];
  }
  const offsets: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    offsets.push(BottomToTopLerp(bottomOff, topPos, t));
  }
  return offsets;
}

function BottomToTopLerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function computeDrawerHeights(
  availableHeightMm: number,
  count: number,
  gapH: number,
  custom?: number[]
): number[] {
  const n = Math.max(1, Math.min(6, Math.round(count)));
  const netH = Math.max(80, availableHeightMm - gapH * (n - 1));
  if (custom && custom.length === n) {
    const sum = custom.reduce((acc, v) => acc + Math.max(1, v), 0);
    if (sum > 0) {
      return custom.map((v) => (Math.max(1, v) / sum) * netH);
    }
  }
  const each = netH / n;
  return Array.from({ length: n }, () => each);
}

export function buildAllCabinets3D(
  project: StolarzProject,
  materials: MaterialLibrary3D
): CabinetsSceneBuildResult {
  const group = new THREE.Group();
  group.name = 'Cabinets3DGroup';

  const moduleRecords = new Map<string, BuiltModuleRecord>();
  const animatedControllers = new Map<string, AnimatedElementController>();
  const hingedDoorSweeps: HingedDoorSweepDescriptor[] = [];
  const explodableParts: ExplodablePartDescriptor[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];

  const visibleModules = getVisibleModules(project);

  // Shared hardware micro-geometries
  const hingeCupGeo = new THREE.CylinderGeometry(17.5, 17.5, 11, 16);
  hingeCupGeo.rotateX(Math.PI / 2);
  const hingeArmGeo = new THREE.BoxGeometry(28, 16, 38);
  const footLegGeo = new THREE.CylinderGeometry(18, 22, 1, 12);
  disposableGeometries.push(hingeCupGeo, hingeArmGeo, footLegGeo);

  for (const mod of visibleModules) {
    const gaps = resolveGaps(project, mod);
    const joinery = resolveJoinery(project, mod);
    const tCorp = joinery.corpusThicknessMm;
    const tFront = joinery.frontThicknessMm;
    const tHdf = joinery.hdfThicknessMm;
    const tDrawer = joinery.drawerBoxThicknessMm;

    const rootGroup = new THREE.Group();
    rootGroup.name = `Module_${mod.code}_${mod.id}`;
    const placement = getModuleWorldPlacement(mod);
    rootGroup.position.set(placement.originX, placement.originY, placement.originZ);
    rootGroup.rotation.y = placement.rotYRad;
    group.add(rootGroup);

    const frontsNodes: THREE.Object3D[] = [];
    const interiorHighlightNodes: THREE.Object3D[] = [];
    const selectionEdgeLines: THREE.LineSegments[] = [];

    const totalLocalH = getModuleTotalLocalHeightMm(mod);
    const plinthH = getModuleCorpusBottomLocalYMm(mod);
    const topFillerH =
      mod.zone === 'WARDROBE' ? Math.max(0, mod.trims?.topFillerHeightMm ?? 0) : 0;
    const carcassMaxTopY = Math.max(plinthH + 140, totalLocalH - topFillerH);
    const carcassH = carcassMaxTopY - plinthH;
    const W = mod.widthMm;
    const D = mod.depthMm;

    const hasSideSlope = Boolean(mod.atticSlope && mod.atticSlope.sideSlopeMode !== 'NONE');
    const hasBackSlope = Boolean(mod.atticSlope && mod.atticSlope.hasBackSlope);

    const registerExplodable = (
      holder: THREE.Object3D,
      explodeVec: THREE.Vector3,
      roleTag: PartRoleTag,
      labelHint: string
    ) => {
      explodableParts.push({
        group: holder,
        basePos: holder.position.clone(),
        explodeOffset: explodeVec,
        moduleId: mod.id,
        moduleCode: mod.code,
        roleTag,
        labelHint,
      });
    };

    const addBoxMesh = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      cx: number,
      cy: number,
      cz: number,
      mat: THREE.Material,
      options?: {
        animKey?: string;
        isFront?: boolean;
        trackSelectionEdge?: boolean;
      }
    ): { mesh: THREE.Mesh; edges: THREE.LineSegments } => {
      const bw = Math.max(1, w);
      const bh = Math.max(1, h);
      const bd = Math.max(1, d);
      const geo = new THREE.BoxGeometry(bw, bh, bd);
      scaleBoxUVs(geo, bw, bh, bd);
      disposableGeometries.push(geo);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        moduleId: mod.id,
        animKey: options?.animKey,
        isFrontSurface: Boolean(options?.isFront),
      };
      parent.add(mesh);

      const edgeGeo = new THREE.EdgesGeometry(geo, 18);
      disposableGeometries.push(edgeGeo);
      const edges = new THREE.LineSegments(edgeGeo, materials.edgeLineDefault);
      edges.position.copy(mesh.position);
      parent.add(edges);

      if (options?.trackSelectionEdge !== false) {
        selectionEdgeLines.push(edges);
      }
      return { mesh, edges };
    };

    const addHandleOnDoor = (
      parent: THREE.Object3D,
      handleX: number,
      handleY: number,
      handleZ: number,
      isHorizontal: boolean,
      lengthMm = 168,
      animKey?: string
    ) => {
      if (mod.handleSystem !== 'STANDARD_HANDLE') return;
      if (frontMillingProfile === 'BELVISO_JPULL') return; // J-Pull uses integrated milled handle channel
      const barW = isHorizontal ? lengthMm : 10;
      const barH = isHorizontal ? 10 : lengthMm;
      addBoxMesh(
        parent,
        barW,
        barH,
        22,
        handleX,
        handleY,
        handleZ + 11,
        materials.darkSteelMaterial,
        { animKey, isFront: true, trackSelectionEdge: false }
      );
    };

    const corpusMatVertical = materials.getBoardMaterial(mod.corpusDecorId, 'LENGTH');
    const corpusMatHorizontal = materials.getBoardMaterial(mod.corpusDecorId, 'WIDTH');
    const frontSpec = materials.resolveDecorSpec(mod.frontDecorId);
    const frontMillingProfile: FrontMillingProfile = frontSpec.frontMillingProfile ?? 'FLAT';
    const frontMat = materials.getBoardMaterial(mod.frontDecorId, mod.grainMode);
    const frontRecessMat = materials.getBoardMaterial(mod.frontDecorId, mod.grainMode, {
      darkenFactor: 0.78,
    });
    const hdfMat = materials.getBoardMaterial('HDF_RAW', 'NONE');

    /**
     * Adds BelViso CNC front milling geometry:
     *  - BELVISO_JPULL: recessed J-pull finger groove along top (or bottom for wall units)
     *  - BELVISO_SHAKER_FRAME / BELVISO_MICRO_FRAME: perimeter raised frame stiles & rails
     */
    const addBelVisoMillingDetails = (
      parent: THREE.Object3D,
      cx: number,
      yBottomInParent: number,
      fW: number,
      fH: number,
      zFrontFace: number,
      animKey?: string,
      jPullAtBottom = false
    ) => {
      if (frontMillingProfile === 'FLAT') return;

      if (frontMillingProfile === 'BELVISO_JPULL') {
        const grooveH = Math.min(34, fH * 0.24);
        const gy = jPullAtBottom
          ? yBottomInParent + grooveH / 2 + 2
          : yBottomInParent + fH - grooveH / 2 - 2;
        addBoxMesh(
          parent,
          Math.max(40, fW - 4),
          grooveH,
          3.2,
          cx,
          gy,
          zFrontFace - 0.6,
          frontRecessMat,
          { animKey, isFront: true, trackSelectionEdge: false }
        );
        return;
      }

      if (
        frontMillingProfile === 'BELVISO_SHAKER_FRAME' ||
        frontMillingProfile === 'BELVISO_MICRO_FRAME'
      ) {
        const frameW = frontMillingProfile === 'BELVISO_MICRO_FRAME' ? 18 : 62;
        if (fW < frameW * 2 + 36 || fH < frameW * 2 + 36) return;
        const reliefD = 2.4;
        const innerW = fW - 2 * frameW;
        const innerH = fH - 2 * frameW;
        // Recessed center panel shadow relief + crisp inner frame border
        addBoxMesh(
          parent,
          innerW,
          innerH,
          reliefD,
          cx,
          yBottomInParent + fH / 2,
          zFrontFace - 0.4,
          frontRecessMat,
          { animKey, isFront: true, trackSelectionEdge: false }
        );
      }
    };

    // =========================================================================
    // SPECIAL CASE: BASE_DISHWASHER -> Front + Plinth ONLY, ZERO wooden corpus!
    // =========================================================================
    if (mod.kind === 'BASE_DISHWASHER') {
      // Plinth
      if (plinthH > 0 && mod.trims?.includePlinthBoard !== false) {
        const plGroup = new THREE.Group();
        rootGroup.add(plGroup);
        addBoxMesh(plGroup, W, plinthH, tFront, W / 2, plinthH / 2, D - 42, frontMat, {
          isFront: true,
        });
        registerExplodable(plGroup, new THREE.Vector3(0, -85, 80), 'PLINTH', `${mod.code}-COKOL`);
      }

      // Subtle ghost appliance bay behind the door (steel dishwasher tub, NOT wooden corpus)
      const appGroup = new THREE.Group();
      rootGroup.add(appGroup);
      const ghostMat = materials.getBoardMaterial('ANTHRACITE_MAT', 'NONE', { ghost: true });
      const bayGeo = new THREE.BoxGeometry(W - 8, carcassH - 10, D - 24);
      disposableGeometries.push(bayGeo);
      const bayMesh = new THREE.Mesh(bayGeo, ghostMat);
      bayMesh.position.set(W / 2, plinthH + carcassH / 2, (D - 24) / 2);
      bayMesh.userData = { moduleId: mod.id };
      appGroup.add(bayMesh);

      const bayEdgesGeo = new THREE.EdgesGeometry(bayGeo, 15);
      disposableGeometries.push(bayEdgesGeo);
      const bayEdges = new THREE.LineSegments(bayEdgesGeo, materials.edgeLineGhost);
      bayEdges.position.copy(bayMesh.position);
      appGroup.add(bayEdges);
      selectionEdgeLines.push(bayEdges);

      // Top stainless control strip on integrated dishwasher edge
      addBoxMesh(
        appGroup,
        W - 12,
        36,
        24,
        W / 2,
        plinthH + carcassH - 22,
        D - 14,
        materials.chromeRodMaterial,
        { trackSelectionEdge: false }
      );
      interiorHighlightNodes.push(appGroup);

      // Gola L profile if GOLA_L_C
      const golaDeduct = mod.handleSystem === 'GOLA_L_C' ? 26 : 0;
      if (golaDeduct > 0) {
        addBoxMesh(
          rootGroup,
          W,
          38,
          24,
          W / 2,
          plinthH + carcassH - 19,
          D - 12,
          materials.golaProfileMaterial,
          { trackSelectionEdge: false }
        );
      }

      // Furniture door tilting downward around bottom horizontal hinge
      const doorW = W - gaps.marginLeftMm - gaps.marginRightMm;
      const doorH = carcassH - gaps.marginTopMm - gaps.marginBottomMm - golaDeduct;
      const animKey = `${mod.id}::dw-door-0`;

      const doorExplodeHolder = new THREE.Group();
      rootGroup.add(doorExplodeHolder);
      frontsNodes.push(doorExplodeHolder);

      const pivot = new THREE.Group();
      pivot.position.set(W / 2, plinthH + gaps.marginBottomMm, D + 1);
      doorExplodeHolder.add(pivot);

      addBoxMesh(pivot, doorW, doorH, tFront, 0, doorH / 2, tFront / 2, frontMat, {
        animKey,
        isFront: true,
      });
      addBelVisoMillingDetails(pivot, 0, 0, doorW, doorH, tFront, animKey, false);
      addHandleOnDoor(pivot, 0, doorH - 48, tFront, true, 196, animKey);

      registerExplodable(
        doorExplodeHolder,
        new THREE.Vector3(0, 0, 210),
        'FRONT',
        `${mod.code}-F1`
      );

      animatedControllers.set(animKey, {
        key: animKey,
        moduleId: mod.id,
        kind: 'DISHWASHER_DOOR',
        currentProgress: 0,
        applyProgress: (p) => {
          pivot.rotation.x = p * ((70 * Math.PI) / 180);
        },
      });

      moduleRecords.set(mod.id, {
        module: mod,
        rootGroup,
        frontsNodes,
        interiorHighlightNodes,
        selectionEdgeLines,
      });
      continue;
    }

    // =========================================================================
    // SPECIAL CASE: BASE_CORNER_L & WALL_CORNER_L -> L-shaped corner carcass + bi-fold 2-leaf door
    // =========================================================================
    if (mod.kind === 'BASE_CORNER_L' || mod.kind === 'WALL_CORNER_L') {
      const isWallCornerL = mod.kind === 'WALL_CORNER_L';
      const secW = Math.max(D + 120, mod.secondaryWidthMm ?? W);
      const returnOnRight = mod.xMm > 120;

      // Plinth along inner L-notch (base corner only)
      if (!isWallCornerL && plinthH > 0) {
        const plG = new THREE.Group();
        rootGroup.add(plG);
        if (returnOnRight) {
          const notchW = Math.max(80, W - D);
          const notchZ = Math.max(80, secW - D);
          addBoxMesh(plG, notchW, plinthH, tFront, notchW / 2, plinthH / 2, D - 35, frontMat);
          addBoxMesh(
            plG,
            tFront,
            plinthH,
            notchZ,
            W - D + 35,
            plinthH / 2,
            D + notchZ / 2,
            frontMat
          );
        } else {
          const notchW = Math.max(80, W - D);
          const notchZ = Math.max(80, secW - D);
          addBoxMesh(
            plG,
            notchW,
            plinthH,
            tFront,
            D + notchW / 2,
            plinthH / 2,
            D - 35,
            frontMat
          );
          addBoxMesh(
            plG,
            tFront,
            plinthH,
            notchZ,
            D - 35,
            plinthH / 2,
            D + notchZ / 2,
            frontMat
          );
        }
        registerExplodable(plG, new THREE.Vector3(0, -85, 70), 'PLINTH', `${mod.code}-COKOL`);
      }

      // L-shaped horizontal plate helper (bottom, shelves, wall top)
      const makeLHorizontalPlate = (
        yCenter: number,
        thick: number,
        role: PartRoleTag,
        expY: number,
        lbl: string
      ) => {
        const g = new THREE.Group();
        rootGroup.add(g);
        const shape = new THREE.Shape();
        if (returnOnRight) {
          shape.moveTo(tCorp, 0);
          shape.lineTo(W - tCorp, 0);
          shape.lineTo(W - tCorp, -(secW - tCorp));
          shape.lineTo(W - D, -(secW - tCorp));
          shape.lineTo(W - D, -D);
          shape.lineTo(tCorp, -D);
        } else {
          shape.moveTo(tCorp, 0);
          shape.lineTo(W - tCorp, 0);
          shape.lineTo(W - tCorp, -D);
          shape.lineTo(D, -D);
          shape.lineTo(D, -(secW - tCorp));
          shape.lineTo(tCorp, -(secW - tCorp));
        }
        shape.closePath();
        const ext = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
        ext.rotateX(-Math.PI / 2);
        disposableGeometries.push(ext);
        const m = new THREE.Mesh(ext, corpusMatHorizontal);
        m.position.set(0, yCenter - thick / 2, 0);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = { moduleId: mod.id };
        g.add(m);

        const eg = new THREE.EdgesGeometry(ext, 18);
        disposableGeometries.push(eg);
        const el = new THREE.LineSegments(eg, materials.edgeLineDefault);
        el.position.copy(m.position);
        g.add(el);
        selectionEdgeLines.push(el);
        registerExplodable(g, new THREE.Vector3(0, expY, 0), role, lbl);
      };

      makeLHorizontalPlate(plinthH + tCorp / 2, tCorp, 'BOTTOM', -65, `${mod.code}-WD`);
      const lShelfCount = Math.max(0, Math.min(4, mod.shelfCount || (isWallCornerL ? 2 : 1)));
      for (let si = 1; si <= lShelfCount; si++) {
        const sy = plinthH + (carcassH * si) / (lShelfCount + 1);
        makeLHorizontalPlate(sy, tCorp, 'SHELF', 20 + si * 12, `${mod.code}-POL${si}`);
      }

      // Outer & end side walls of L-cabinet
      const sideLG = new THREE.Group();
      rootGroup.add(sideLG);
      if (returnOnRight) {
        addBoxMesh(
          sideLG,
          tCorp,
          carcassH,
          D,
          tCorp / 2,
          plinthH + carcassH / 2,
          D / 2,
          corpusMatVertical
        );
        registerExplodable(sideLG, new THREE.Vector3(-120, 0, 0), 'SIDE_L', `${mod.code}-BOK-L`);

        const sideRG = new THREE.Group();
        rootGroup.add(sideRG);
        addBoxMesh(
          sideRG,
          tCorp,
          carcassH,
          secW,
          W - tCorp / 2,
          plinthH + carcassH / 2,
          secW / 2,
          corpusMatVertical
        );
        addBoxMesh(
          sideRG,
          D,
          carcassH,
          tCorp,
          W - D / 2,
          plinthH + carcassH / 2,
          secW - tCorp / 2,
          corpusMatVertical
        );
        registerExplodable(sideRG, new THREE.Vector3(120, 0, 60), 'SIDE_R', `${mod.code}-BOK-P`);
      } else {
        addBoxMesh(
          sideLG,
          tCorp,
          carcassH,
          secW,
          tCorp / 2,
          plinthH + carcassH / 2,
          secW / 2,
          corpusMatVertical
        );
        addBoxMesh(
          sideLG,
          D,
          carcassH,
          tCorp,
          D / 2,
          plinthH + carcassH / 2,
          secW - tCorp / 2,
          corpusMatVertical
        );
        registerExplodable(sideLG, new THREE.Vector3(-120, 0, 60), 'SIDE_L', `${mod.code}-BOK-L`);

        const sideRG = new THREE.Group();
        rootGroup.add(sideRG);
        addBoxMesh(
          sideRG,
          tCorp,
          carcassH,
          D,
          W - tCorp / 2,
          plinthH + carcassH / 2,
          D / 2,
          corpusMatVertical
        );
        registerExplodable(sideRG, new THREE.Vector3(120, 0, 0), 'SIDE_R', `${mod.code}-BOK-P`);
      }

      // Back HDF along Z=0
      const backG = new THREE.Group();
      rootGroup.add(backG);
      addBoxMesh(
        backG,
        W - 4,
        carcassH - 4,
        tHdf,
        W / 2,
        plinthH + carcassH / 2,
        -tHdf / 2,
        hdfMat
      );
      registerExplodable(backG, new THREE.Vector3(0, 0, -120), 'BACK', `${mod.code}-HDF`);

      // Top: full L-top for WALL_CORNER_L, stretcher for BASE_CORNER_L
      if (isWallCornerL) {
        makeLHorizontalPlate(plinthH + carcassH - tCorp / 2, tCorp, 'TOP', 95, `${mod.code}-WG`);
      } else {
        const topG = new THREE.Group();
        rootGroup.add(topG);
        addBoxMesh(
          topG,
          W - 2 * tCorp,
          tCorp,
          100,
          W / 2,
          plinthH + carcassH - tCorp / 2,
          60,
          corpusMatHorizontal
        );
        registerExplodable(topG, new THREE.Vector3(0, 95, 0), 'TOP', `${mod.code}-TRW`);
      }

      // Bi-fold 2-leaf L-corner door
      const golaDeduct = !isWallCornerL && mod.handleSystem === 'GOLA_L_C' ? 26 : 0;
      const dropMm =
        isWallCornerL && mod.handleSystem === 'DROP_FRONT_WALL'
          ? Math.max(0, mod.dropFrontWallMm ?? 18)
          : 0;
      const doorBotY = plinthH + gaps.marginBottomMm - dropMm;
      const doorH = carcassH - gaps.marginTopMm - gaps.marginBottomMm - golaDeduct + dropMm;
      const leaf1W = Math.max(100, W - D - gaps.marginLeftMm - 4);
      const leaf2W = Math.max(100, secW - D - gaps.marginRightMm - 4);
      const animKey = `${mod.id}::corner-bifold`;

      const doorHolder = new THREE.Group();
      rootGroup.add(doorHolder);
      frontsNodes.push(doorHolder);

      if (returnOnRight) {
        const p1 = new THREE.Group();
        p1.position.set(gaps.marginLeftMm, doorBotY, D + 1);
        doorHolder.add(p1);
        addBoxMesh(p1, leaf1W, doorH, tFront, leaf1W / 2, doorH / 2, tFront / 2, frontMat, {
          animKey,
          isFront: true,
        });

        const p2 = new THREE.Group();
        p2.position.set(leaf1W, 0, tFront);
        p1.add(p2);
        addBoxMesh(p2, tFront, doorH, leaf2W, -tFront / 2, doorH / 2, leaf2W / 2, frontMat, {
          animKey,
          isFront: true,
        });

        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'CORNER_BIFOLD',
          currentProgress: 0,
          applyProgress: (p) => {
            p1.rotation.y = -p * ((88 * Math.PI) / 180);
            p2.rotation.y = p * ((125 * Math.PI) / 180);
          },
        });
      } else {
        const p1 = new THREE.Group();
        p1.position.set(W - gaps.marginRightMm, doorBotY, D + 1);
        doorHolder.add(p1);
        addBoxMesh(p1, leaf1W, doorH, tFront, -leaf1W / 2, doorH / 2, tFront / 2, frontMat, {
          animKey,
          isFront: true,
        });

        const p2 = new THREE.Group();
        p2.position.set(-leaf1W, 0, tFront);
        p1.add(p2);
        addBoxMesh(p2, tFront, doorH, leaf2W, tFront / 2, doorH / 2, leaf2W / 2, frontMat, {
          animKey,
          isFront: true,
        });

        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'CORNER_BIFOLD',
          currentProgress: 0,
          applyProgress: (p) => {
            p1.rotation.y = p * ((88 * Math.PI) / 180);
            p2.rotation.y = -p * ((125 * Math.PI) / 180);
          },
        });
      }

      registerExplodable(
        doorHolder,
        new THREE.Vector3(returnOnRight ? -120 : 120, 0, 180),
        'FRONT',
        `${mod.code}-F1`
      );

      moduleRecords.set(mod.id, {
        module: mod,
        rootGroup,
        frontsNodes,
        interiorHighlightNodes,
        selectionEdgeLines,
      });
      continue;
    }

    // =========================================================================
    // SPECIAL CASE: WALL_CORNER_DIAG45 -> 5-sided pentagonal corner + 45° door
    // =========================================================================
    if (mod.kind === 'WALL_CORNER_DIAG45') {
      const secW = Math.max(D + 120, mod.secondaryWidthMm ?? W);
      const returnOnRight = mod.xMm > 120;

      const makeDiagHorizontalPlate = (
        yCenter: number,
        thick: number,
        role: PartRoleTag,
        expY: number,
        lbl: string
      ) => {
        const g = new THREE.Group();
        rootGroup.add(g);
        const shape = new THREE.Shape();
        if (!returnOnRight) {
          // Left corner 5-gon: (0,0)->(W,0)->(W,D)->(D,secW)->(0,secW)
          shape.moveTo(tCorp, 0);
          shape.lineTo(W - tCorp, 0);
          shape.lineTo(W - tCorp, -D);
          shape.lineTo(D, -(secW - tCorp));
          shape.lineTo(tCorp, -(secW - tCorp));
        } else {
          // Right corner 5-gon: (0,0)->(W,0)->(W,secW)->(W-D,secW)->(0,D)
          shape.moveTo(tCorp, 0);
          shape.lineTo(W - tCorp, 0);
          shape.lineTo(W - tCorp, -(secW - tCorp));
          shape.lineTo(W - D, -(secW - tCorp));
          shape.lineTo(tCorp, -D);
        }
        shape.closePath();
        const ext = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
        ext.rotateX(-Math.PI / 2);
        disposableGeometries.push(ext);
        const m = new THREE.Mesh(ext, corpusMatHorizontal);
        m.position.set(0, yCenter - thick / 2, 0);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = { moduleId: mod.id };
        g.add(m);

        const eg = new THREE.EdgesGeometry(ext, 18);
        disposableGeometries.push(eg);
        const el = new THREE.LineSegments(eg, materials.edgeLineDefault);
        el.position.copy(m.position);
        g.add(el);
        selectionEdgeLines.push(el);
        registerExplodable(g, new THREE.Vector3(0, expY, 0), role, lbl);
      };

      makeDiagHorizontalPlate(plinthH + tCorp / 2, tCorp, 'BOTTOM', -65, `${mod.code}-WD`);
      makeDiagHorizontalPlate(plinthH + carcassH - tCorp / 2, tCorp, 'TOP', 95, `${mod.code}-WG`);
      const dShelfCount = Math.max(1, Math.min(4, mod.shelfCount || 2));
      for (let si = 1; si <= dShelfCount; si++) {
        const sy = plinthH + (carcassH * si) / (dShelfCount + 1);
        makeDiagHorizontalPlate(sy, tCorp, 'SHELF', 18 + si * 12, `${mod.code}-POL${si}`);
      }

      // Outer back & side panels of 5-gon
      const sideLG = new THREE.Group();
      const sideRG = new THREE.Group();
      rootGroup.add(sideLG, sideRG);
      if (!returnOnRight) {
        addBoxMesh(sideLG, tCorp, carcassH, secW, tCorp / 2, plinthH + carcassH / 2, secW / 2, corpusMatVertical);
        addBoxMesh(sideLG, D, carcassH, tCorp, D / 2, plinthH + carcassH / 2, secW - tCorp / 2, corpusMatVertical);
        addBoxMesh(sideRG, tCorp, carcassH, D, W - tCorp / 2, plinthH + carcassH / 2, D / 2, corpusMatVertical);
      } else {
        addBoxMesh(sideLG, tCorp, carcassH, D, tCorp / 2, plinthH + carcassH / 2, D / 2, corpusMatVertical);
        addBoxMesh(sideRG, tCorp, carcassH, secW, W - tCorp / 2, plinthH + carcassH / 2, secW / 2, corpusMatVertical);
        addBoxMesh(sideRG, D, carcassH, tCorp, W - D / 2, plinthH + carcassH / 2, secW - tCorp / 2, corpusMatVertical);
      }
      registerExplodable(sideLG, new THREE.Vector3(-110, 0, 0), 'SIDE_L', `${mod.code}-BOK-L`);
      registerExplodable(sideRG, new THREE.Vector3(110, 0, 0), 'SIDE_R', `${mod.code}-BOK-P`);

      // Back HDF along Z=0
      const backG = new THREE.Group();
      rootGroup.add(backG);
      addBoxMesh(backG, W - 4, carcassH - 4, tHdf, W / 2, plinthH + carcassH / 2, -tHdf / 2, hdfMat);
      registerExplodable(backG, new THREE.Vector3(0, 0, -110), 'BACK', `${mod.code}-HDF`);

      // 45° Diagonal Hinged Door
      const dropMm =
        mod.handleSystem === 'DROP_FRONT_WALL' ? Math.max(0, mod.dropFrontWallMm ?? 18) : 0;
      const doorBotY = plinthH + gaps.marginBottomMm - dropMm;
      const doorH = carcassH - gaps.marginTopMm - gaps.marginBottomMm + dropMm;
      const pA = returnOnRight ? new THREE.Vector3(0, doorBotY, D) : new THREE.Vector3(D, doorBotY, secW);
      const pB = returnOnRight ? new THREE.Vector3(W - D, doorBotY, secW) : new THREE.Vector3(W, doorBotY, D);
      const diagLen = Math.max(140, pA.distanceTo(pB) - 4);
      const baseYaw = Math.atan2(-(pB.z - pA.z), pB.x - pA.x); // aligns local +X from pA to pB, +Z outward!
      const hingeRight = mod.hingeSide === 'RIGHT';
      const animKey = `${mod.id}::diag45-door-0`;

      const doorHolder = new THREE.Group();
      rootGroup.add(doorHolder);
      frontsNodes.push(doorHolder);

      const frameAlign = new THREE.Group();
      frameAlign.position.copy(hingeRight ? pB : pA);
      frameAlign.rotation.y = baseYaw;
      doorHolder.add(frameAlign);

      const pivot = new THREE.Group();
      frameAlign.add(pivot);

      const cx = hingeRight ? -diagLen / 2 : diagLen / 2;
      addBoxMesh(pivot, diagLen, doorH, tFront, cx, doorH / 2, tFront / 2, frontMat, {
        animKey,
        isFront: true,
      });
      addBelVisoMillingDetails(pivot, cx, 0, diagLen, doorH, tFront, animKey, true);
      addHandleOnDoor(
        pivot,
        hingeRight ? -diagLen + 38 : diagLen - 38,
        110,
        tFront,
        false,
        168,
        animKey
      );

      registerExplodable(
        doorHolder,
        new THREE.Vector3(returnOnRight ? -120 : 120, 0, 140),
        'FRONT',
        `${mod.code}-F-DIAG45`
      );

      animatedControllers.set(animKey, {
        key: animKey,
        moduleId: mod.id,
        kind: 'HINGED_DOOR',
        currentProgress: 0,
        applyProgress: (p) => {
          const ang = p * ((88 * Math.PI) / 180);
          pivot.rotation.y = hingeRight ? ang : -ang;
        },
      });

      moduleRecords.set(mod.id, {
        module: mod,
        rootGroup,
        frontsNodes,
        interiorHighlightNodes,
        selectionEdgeLines,
      });
      continue;
    }

    // =========================================================================
    // STANDARD & ATTIC SLOPED CARCASS (Kitchen Base/Wall/Tall + Wardrobes)
    // =========================================================================

    // 1. Plinth & Kitchen Adjustable Legs
    if (plinthH > 0) {
      const plinthGroup = new THREE.Group();
      rootGroup.add(plinthGroup);
      const setback = mod.zone === 'KITCHEN' ? 42 : 24;
      if (mod.trims?.includePlinthBoard !== false) {
        const plinthDecor = mod.zone === 'KITCHEN' ? mod.frontDecorId : mod.frontDecorId;
        const pMat = materials.getBoardMaterial(plinthDecor, 'WIDTH');
        addBoxMesh(
          plinthGroup,
          W,
          plinthH,
          tFront,
          W / 2,
          plinthH / 2,
          D - setback,
          pMat,
          { isFront: true }
        );
      }
      // 4 levelling feet behind plinth
      const legOffsets = [
        [70, 70],
        [W - 70, 70],
        [70, D - 75],
        [W - 70, D - 75],
      ];
      for (const [lx, lz] of legOffsets) {
        const legMesh = new THREE.Mesh(footLegGeo, materials.golaProfileMaterial);
        legMesh.scale.set(1, plinthH, 1);
        legMesh.position.set(lx, plinthH / 2, lz);
        plinthGroup.add(legMesh);
      }
      registerExplodable(
        plinthGroup,
        new THREE.Vector3(0, -90, 60),
        'PLINTH',
        `${mod.code}-COKOL`
      );
    }

    // 2. Left / Right / Top Fillers & Visible Side Panels
    const leftFillerW = Math.max(0, mod.trims?.leftFillerWidthMm ?? 0);
    const rightFillerW = Math.max(0, mod.trims?.rightFillerWidthMm ?? 0);
    if (leftFillerW > 0) {
      const fg = new THREE.Group();
      rootGroup.add(fg);
      const hL0 = evalSideSlopeLocalY(mod, -leftFillerW, totalLocalH);
      const hL1 = evalSideSlopeLocalY(mod, 0, totalLocalH);
      if (Math.abs(hL0 - hL1) > 2) {
        const poly = [
          { x: -leftFillerW, y: 0 },
          { x: 0, y: 0 },
          { x: 0, y: hL1 },
          { x: -leftFillerW, y: hL0 },
        ];
        const geo = createXYExtrudedGeometry(poly, tFront);
        disposableGeometries.push(geo);
        const m = new THREE.Mesh(geo, frontMat);
        m.position.set(0, 0, D - tFront);
        m.userData = { moduleId: mod.id };
        fg.add(m);
        const eg = new THREE.EdgesGeometry(geo, 15);
        disposableGeometries.push(eg);
        const el = new THREE.LineSegments(eg, materials.edgeLineDefault);
        el.position.copy(m.position);
        fg.add(el);
        selectionEdgeLines.push(el);
      } else {
        addBoxMesh(
          fg,
          leftFillerW,
          hL1,
          tFront,
          -leftFillerW / 2,
          hL1 / 2,
          D - tFront / 2,
          frontMat
        );
      }
      registerExplodable(fg, new THREE.Vector3(-175, 0, 40), 'FILLER', `${mod.code}-BL-L`);
    }

    if (rightFillerW > 0) {
      const fg = new THREE.Group();
      rootGroup.add(fg);
      const hR0 = evalSideSlopeLocalY(mod, W, totalLocalH);
      const hR1 = evalSideSlopeLocalY(mod, W + rightFillerW, totalLocalH);
      addBoxMesh(
        fg,
        rightFillerW,
        Math.min(hR0, hR1),
        tFront,
        W + rightFillerW / 2,
        Math.min(hR0, hR1) / 2,
        D - tFront / 2,
        frontMat
      );
      registerExplodable(fg, new THREE.Vector3(175, 0, 40), 'FILLER', `${mod.code}-BL-P`);
    }

    if (topFillerH > 0 && !hasSideSlope) {
      const tfg = new THREE.Group();
      rootGroup.add(tfg);
      addBoxMesh(
        tfg,
        W,
        topFillerH,
        tFront,
        W / 2,
        carcassMaxTopY + topFillerH / 2,
        D - tFront / 2,
        frontMat
      );
      registerExplodable(tfg, new THREE.Vector3(0, 155, 40), 'FILLER', `${mod.code}-BL-G`);
    }

    // Visible applied side panels (from frontDecorId)
    if (mod.trims?.leftVisiblePanel) {
      const vlg = new THREE.Group();
      rootGroup.add(vlg);
      const hVisL = evalSideSlopeLocalY(mod, 0, carcassMaxTopY);
      addBoxMesh(
        vlg,
        tFront,
        hVisL,
        D + tFront,
        -tFront / 2,
        hVisL / 2,
        (D + tFront) / 2,
        frontMat
      );
      registerExplodable(vlg, new THREE.Vector3(-190, 0, 0), 'FILLER', `${mod.code}-BOK-WID-L`);
    }
    if (mod.trims?.rightVisiblePanel) {
      const vrg = new THREE.Group();
      rootGroup.add(vrg);
      const hVisR = evalSideSlopeLocalY(mod, W, carcassMaxTopY);
      addBoxMesh(
        vrg,
        tFront,
        hVisR,
        D + tFront,
        W + tFront / 2,
        hVisR / 2,
        (D + tFront) / 2,
        frontMat
      );
      registerExplodable(vrg, new THREE.Vector3(190, 0, 0), 'FILLER', `${mod.code}-BOK-WID-P`);
    }

    const isOpenWine = mod.kind === 'BASE_OPEN_WINE';
    const sideBoardMat = isOpenWine ? frontMat : corpusMatVertical;
    const horizBoardMat = isOpenWine ? frontMat : corpusMatHorizontal;

    // 3. Carcass Sides (Left & Right) supporting SIDES_THROUGH vs BOTTOM_THROUGH and hasBackSlope!
    const sidesThrough = joinery.assemblyMode === 'SIDES_THROUGH';
    const sideBottomY = sidesThrough ? plinthH : plinthH + tCorp;

    const buildVerticalSideOrDivider = (
      xLeftFace: number,
      topLocalY: number,
      bottomLocalY: number,
      depthFrontZ: number,
      role: PartRoleTag,
      expVec: THREE.Vector3,
      lbl: string
    ) => {
      const sg = new THREE.Group();
      rootGroup.add(sg);
      const safeTopY = Math.max(bottomLocalY + 60, topLocalY);

      if (hasBackSlope && mod.atticSlope) {
        const kneeY = Math.max(bottomLocalY, mod.atticSlope.backKneeHeightMm);
        if (safeTopY > kneeY + 5) {
          const zBackTop = Math.min(
            depthFrontZ - 60,
            evalBackSlopeRearLocalZ(mod, safeTopY)
          );
          const ptsZY: Array<{ z: number; y: number }> = [
            { z: 0, y: bottomLocalY },
            { z: depthFrontZ, y: bottomLocalY },
            { z: depthFrontZ, y: safeTopY },
            { z: zBackTop, y: safeTopY },
          ];
          if (kneeY > bottomLocalY + 2) {
            ptsZY.push({ z: 0, y: kneeY });
          }
          const geo = createZYExtrudedGeometry(ptsZY, tCorp);
          disposableGeometries.push(geo);
          const mesh = new THREE.Mesh(geo, sideBoardMat);
          mesh.position.set(xLeftFace, 0, 0);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData = { moduleId: mod.id };
          sg.add(mesh);

          const eg = new THREE.EdgesGeometry(geo, 16);
          disposableGeometries.push(eg);
          const el = new THREE.LineSegments(eg, materials.edgeLineDefault);
          el.position.copy(mesh.position);
          sg.add(el);
          selectionEdgeLines.push(el);
          registerExplodable(sg, expVec, role, lbl);
          return;
        }
      }

      const hSide = safeTopY - bottomLocalY;
      addBoxMesh(
        sg,
        tCorp,
        hSide,
        depthFrontZ,
        xLeftFace + tCorp / 2,
        bottomLocalY + hSide / 2,
        depthFrontZ / 2,
        sideBoardMat
      );
      registerExplodable(sg, expVec, role, lbl);
    };

    const topLeftSideY = evalSideSlopeLocalY(mod, 0, carcassMaxTopY);
    const topRightSideY = evalSideSlopeLocalY(mod, W, carcassMaxTopY);

    buildVerticalSideOrDivider(
      0,
      topLeftSideY,
      sideBottomY,
      D,
      'SIDE_L',
      new THREE.Vector3(-135, 0, 0),
      `${mod.code}-BOK-L`
    );
    buildVerticalSideOrDivider(
      W - tCorp,
      topRightSideY,
      sideBottomY,
      D,
      'SIDE_R',
      new THREE.Vector3(135, 0, 0),
      `${mod.code}-BOK-P`
    );

    // 4. Bottom Panel (open tension rails on WALL_DISH_DRYER, elevated shelf on WALL_HOOD_INSERT)
    const bottomGroup = new THREE.Group();
    rootGroup.add(bottomGroup);
    const bottomW = sidesThrough ? W - 2 * tCorp : W;
    if (mod.kind === 'WALL_DISH_DRYER') {
      // Open vented bottom frame: front & rear 65mm aluminium/board rails (no solid bottom!)
      addBoxMesh(
        bottomGroup,
        W - 2 * tCorp,
        tCorp,
        55,
        W / 2,
        plinthH + tCorp / 2,
        28,
        horizBoardMat
      );
      addBoxMesh(
        bottomGroup,
        W - 2 * tCorp,
        tCorp,
        48,
        W / 2,
        plinthH + tCorp / 2,
        D - 24,
        materials.aluminiumMaterial
      );
    } else if (mod.kind === 'WALL_HOOD_INSERT') {
      const hoodElev = Math.max(0, Math.min(200, mod.hoodElevationMm ?? 60));
      addBoxMesh(
        bottomGroup,
        W - 2 * tCorp,
        tCorp,
        D,
        W / 2,
        plinthH + hoodElev + tCorp / 2,
        D / 2,
        horizBoardMat
      );
    } else {
      addBoxMesh(
        bottomGroup,
        bottomW,
        tCorp,
        D,
        W / 2,
        plinthH + tCorp / 2,
        D / 2,
        horizBoardMat
      );
    }
    registerExplodable(bottomGroup, new THREE.Vector3(0, -60, 0), 'BOTTOM', `${mod.code}-WD`);

    // 5. Top Panel / Stretchers / Sloped or Stepped Top
    const topGroup = new THREE.Group();
    rootGroup.add(topGroup);
    const isBaseKitchen = mod.zone === 'KITCHEN' && mod.kind.startsWith('BASE_');

    if (hasSideSlope && mod.atticSlope) {
      if (mod.atticSlope.corpusUnderSlopeMode === 'STEPPED_MODULES') {
        // Stepped horizontal tops per section
        const secCount = Math.max(1, mod.wardrobeSections?.length ?? mod.doorCount ?? 2);
        const stepW = (W - 2 * tCorp) / secCount;
        for (let s = 0; s < secCount; s++) {
          const sx0 = tCorp + s * stepW;
          const sx1 = sx0 + stepW;
          const stepTopY = Math.min(
            evalSideSlopeLocalY(mod, sx0, carcassMaxTopY),
            evalSideSlopeLocalY(mod, sx1, carcassMaxTopY)
          );
          const rearZ = evalBackSlopeRearLocalZ(mod, stepTopY);
          const stepD = Math.max(100, D - rearZ);
          addBoxMesh(
            topGroup,
            stepW - 2,
            tCorp,
            stepD,
            (sx0 + sx1) / 2,
            stepTopY - tCorp / 2,
            rearZ + stepD / 2,
            corpusMatHorizontal
          );
        }
      } else {
        // Continuous sloped/multi-segment top panel hugging the roof contour
        const xBreaks = [
          tCorp,
          ...getSideSlopeBreakpointsInRange(mod, tCorp, W - tCorp),
          W - tCorp,
        ];
        for (let i = 0; i < xBreaks.length - 1; i++) {
          const xA = xBreaks[i];
          const xB = xBreaks[i + 1];
          const yA = evalSideSlopeLocalY(mod, xA, carcassMaxTopY);
          const yB = evalSideSlopeLocalY(mod, xB, carcassMaxTopY);
          const segLen = Math.hypot(xB - xA, yB - yA);
          const angle = Math.atan2(yB - yA, xB - xA);
          const midY = (yA + yB) / 2;
          const rearZ = evalBackSlopeRearLocalZ(mod, midY);
          const segD = Math.max(100, D - rearZ);

          const segHolder = new THREE.Group();
          segHolder.position.set((xA + xB) / 2, midY - tCorp / 2, rearZ + segD / 2);
          segHolder.rotation.z = angle;
          topGroup.add(segHolder);
          addBoxMesh(segHolder, segLen, tCorp, segD, 0, 0, 0, corpusMatHorizontal);
        }
      }
    } else if (isBaseKitchen && joinery.baseTopMode === 'STRETCHERS_100MM') {
      // 2 horizontal 100mm stretchers (or vertical apron for BASE_SINK)
      const innerW = W - 2 * tCorp;
      // Rear stretcher
      addBoxMesh(
        topGroup,
        innerW,
        tCorp,
        100,
        W / 2,
        carcassMaxTopY - tCorp / 2,
        50,
        corpusMatHorizontal
      );
      if (mod.kind === 'BASE_SINK') {
        // Vertical front sink apron stretcher (trawers pionowy pod zlew)
        addBoxMesh(
          topGroup,
          innerW,
          100,
          tCorp,
          W / 2,
          carcassMaxTopY - 50,
          D - tCorp / 2,
          corpusMatHorizontal
        );
      } else {
        // Front horizontal stretcher
        addBoxMesh(
          topGroup,
          innerW,
          tCorp,
          100,
          W / 2,
          carcassMaxTopY - tCorp / 2,
          D - 50,
          corpusMatHorizontal
        );
      }
    } else {
      // Full top panel
      const innerW = W - 2 * tCorp;
      const rearZ = evalBackSlopeRearLocalZ(mod, carcassMaxTopY);
      const topD = Math.max(100, D - rearZ);
      addBoxMesh(
        topGroup,
        innerW,
        tCorp,
        topD,
        W / 2,
        carcassMaxTopY - tCorp / 2,
        rearZ + topD / 2,
        corpusMatHorizontal
      );
    }
    registerExplodable(topGroup, new THREE.Vector3(0, 115, 0), 'TOP', `${mod.code}-WG`);

    // 6. Back HDF (or full 18/19 mm decorative furniture back on BASE_ISLAND & BASE_OPEN_WINE!)
    const hdfSetbackZ =
      mod.kind === 'BASE_ISLAND' || mod.kind === 'BASE_OPEN_WINE'
        ? 0
        : joinery.backMountMode === 'GROOVED'
          ? Math.max(8, joinery.backGrooveSetbackMm)
          : 0;
    const backGroup = new THREE.Group();
    rootGroup.add(backGroup);

    if (mod.kind === 'BASE_ISLAND' || mod.kind === 'BASE_OPEN_WINE') {
      // Full decorative 18/19 mm rear panel in frontDecorId (no raw HDF visible from salon side!)
      addBoxMesh(
        backGroup,
        W,
        carcassH,
        tFront,
        W / 2,
        plinthH + carcassH / 2,
        -tFront / 2,
        frontMat,
        { isFront: false }
      );
      registerExplodable(backGroup, new THREE.Vector3(0, 0, -145), 'BACK', `${mod.code}-PLECY-WID`);
    } else if (mod.kind !== 'BASE_SINK') {
      if (hasBackSlope && mod.atticSlope) {
        const kneeY = Math.min(carcassMaxTopY - 40, Math.max(plinthH + 40, mod.atticSlope.backKneeHeightMm));
        // Piece 1: Lower vertical HDF from plinthH+2 to kneeY
        const lowPts: Array<{ x: number; y: number }> = [
          { x: 2, y: plinthH + 2 },
          { x: W - 2, y: plinthH + 2 },
          { x: W - 2, y: Math.min(kneeY, evalSideSlopeLocalY(mod, W - 2, carcassMaxTopY)) },
          { x: 2, y: Math.min(kneeY, evalSideSlopeLocalY(mod, 2, carcassMaxTopY)) },
        ];
        const lowGeo = createXYExtrudedGeometry(lowPts, tHdf);
        disposableGeometries.push(lowGeo);
        const lowMesh = new THREE.Mesh(lowGeo, hdfMat);
        lowMesh.position.set(0, 0, hdfSetbackZ - tHdf);
        lowMesh.userData = { moduleId: mod.id };
        backGroup.add(lowMesh);

        // Piece 2: Upper sloped HDF lying along the rear roof pitch
        const peakY = carcassMaxTopY;
        const dzSlope = evalBackSlopeRearLocalZ(mod, peakY);
        const dySlope = peakY - kneeY;
        const slopedLen = Math.hypot(dzSlope, dySlope);
        if (slopedLen > 40) {
          const pitchRad = Math.atan2(dzSlope, dySlope);
          const upperPivot = new THREE.Group();
          upperPivot.position.set(0, kneeY, hdfSetbackZ);
          upperPivot.rotation.x = pitchRad;
          backGroup.add(upperPivot);

          // Build sloped polygon trimmed by sideSlope if both slopes are active
          const xSamples = [
            2,
            ...getSideSlopeBreakpointsInRange(mod, 2, W - 2),
            W - 2,
          ];
          const upPts: Array<{ x: number; y: number }> = [
            { x: 2, y: 0 },
            { x: W - 2, y: 0 },
          ];
          for (let i = xSamples.length - 1; i >= 0; i--) {
            const sx = xSamples[i];
            const roofLocalY = evalSideSlopeLocalY(mod, sx, carcassMaxTopY);
            const frac = Math.max(0, Math.min(1, (roofLocalY - kneeY) / Math.max(1, dySlope)));
            upPts.push({ x: sx, y: frac * slopedLen });
          }
          const upGeo = createXYExtrudedGeometry(upPts, tHdf);
          disposableGeometries.push(upGeo);
          const upMesh = new THREE.Mesh(upGeo, hdfMat);
          upMesh.position.set(0, 0, -tHdf);
          upMesh.userData = { moduleId: mod.id };
          upperPivot.add(upMesh);
        }
      } else if (hasSideSlope) {
        const xBreaks = [2, ...getSideSlopeBreakpointsInRange(mod, 2, W - 2), W - 2];
        const pts: Array<{ x: number; y: number }> = [
          { x: 2, y: plinthH + 2 },
          { x: W - 2, y: plinthH + 2 },
        ];
        for (let i = xBreaks.length - 1; i >= 0; i--) {
          const bx = xBreaks[i];
          pts.push({ x: bx, y: evalSideSlopeLocalY(mod, bx, carcassMaxTopY) - 2 });
        }
        const geo = createXYExtrudedGeometry(pts, tHdf);
        disposableGeometries.push(geo);
        const mesh = new THREE.Mesh(geo, hdfMat);
        mesh.position.set(0, 0, hdfSetbackZ - tHdf);
        mesh.userData = { moduleId: mod.id };
        backGroup.add(mesh);
      } else {
        const hdfW = joinery.backMountMode === 'GROOVED' ? W - 2 * tCorp + 14 : W - 4;
        const hdfH = carcassH - 4;
        addBoxMesh(
          backGroup,
          hdfW,
          hdfH,
          tHdf,
          W / 2,
          plinthH + carcassH / 2,
          hdfSetbackZ - tHdf / 2,
          hdfMat
        );
      }
      registerExplodable(backGroup, new THREE.Vector3(0, 0, -140), 'BACK', `${mod.code}-HDF`);
    }

    // 7. Gola Profiles on Kitchen Cabinets
    const golaTopDeduct = mod.handleSystem === 'GOLA_L_C' && isBaseKitchen ? 26 : 0;
    if (golaTopDeduct > 0) {
      addBoxMesh(
        rootGroup,
        W,
        38,
        24,
        W / 2,
        carcassMaxTopY - 19,
        D - 12,
        materials.golaProfileMaterial,
        { trackSelectionEdge: false }
      );
    }
    if (mod.handleSystem === 'GOLA_VERTICAL' && mod.kind.startsWith('TALL_')) {
      const vSideX = mod.hingeSide === 'LEFT' ? W - 14 : 14;
      addBoxMesh(
        rootGroup,
        26,
        carcassH,
        26,
        vSideX,
        plinthH + carcassH / 2,
        D - 13,
        materials.golaProfileMaterial,
        { trackSelectionEdge: false }
      );
    }

    // Helper: Build a sliding drawer box + front assembly + visible metallic runners (Blum/Hettich/Muller)
    const buildDrawerUnit = (
      x0: number,
      x1: number,
      yBottom: number,
      frontH: number,
      drawerIdx: number,
      isInternalWardrobeDrawer: boolean,
      spacerLeftMm = 0,
      spacerRightMm = 0,
      totalStackHeightForGrain = 760,
      internalFrontClearanceMm = 62
    ) => {
      const animKey = `${mod.id}::${isInternalWardrobeDrawer ? 'int-drawer' : 'drawer'}-${drawerIdx}-${Math.round(x0)}`;
      const dSpec = mod.drawers;
      const runnerBrand = dSpec?.runnerBrand ?? 'BLUM_MERIVOBOX';
      const isWoodUndermountBrand =
        runnerBrand === 'BLUM_MOVENTO_WOOD' || runnerBrand === 'HETTICH_QUADRO_V6';
      const construction = isWoodUndermountBrand
        ? 'WOODEN_BOX'
        : dSpec?.construction ?? 'SYSTEM_16MM';

      const zFrontPlane = isInternalWardrobeDrawer ? D - internalFrontClearanceMm : D + 1;
      const boxZEnd = isInternalWardrobeDrawer ? zFrontPlane - 2 : D - 4;
      const backSlopeRearZ = evalBackSlopeRearLocalZ(mod, yBottom + frontH);
      const minRearZ = Math.max(hdfSetbackZ + 12, backSlopeRearZ + 10);
      const availRunnerDepth = Math.max(180, boxZEnd - minRearZ);
      const nominalNL = dSpec?.nominalRunnerLengthMm ?? 500;
      const autoFit = dSpec?.autoFitRunnerLength !== false;
      const runnerLen = autoFit
        ? Math.min(nominalNL, Math.max(240, availRunnerDepth - 10))
        : Math.min(nominalNL, availRunnerDepth);
      const slideTravel = Math.min(runnerLen * 0.78, Math.max(160, D * 0.72));

      const bayX0 = x0 + spacerLeftMm;
      const bayX1 = x1 - spacerRightMm;
      const bayW = Math.max(120, bayX1 - bayX0);

      // Render hinge-clearance spacer strips for internal wardrobe drawers!
      if (isInternalWardrobeDrawer) {
        if (spacerLeftMm > 2) {
          addBoxMesh(
            rootGroup,
            spacerLeftMm,
            frontH - 4,
            runnerLen,
            x0 + spacerLeftMm / 2,
            yBottom + frontH / 2,
            boxZEnd - runnerLen / 2,
            corpusMatVertical
          );
        }
        if (spacerRightMm > 2) {
          addBoxMesh(
            rootGroup,
            spacerRightMm,
            frontH - 4,
            runnerLen,
            x1 - spacerRightMm / 2,
            yBottom + frontH / 2,
            boxZEnd - runnerLen / 2,
            corpusMatVertical
          );
        }
      }

      const drawerHolder = new THREE.Group();
      rootGroup.add(drawerHolder);
      if (!isInternalWardrobeDrawer) {
        frontsNodes.push(drawerHolder);
      } else {
        interiorHighlightNodes.push(drawerHolder);
      }

      const slideGroup = new THREE.Group();
      drawerHolder.add(slideGroup);

      const boxZStart = Math.max(minRearZ, boxZEnd - runnerLen);
      const boxDepth = Math.max(140, boxZEnd - boxZStart);
      const boxCenterZ = (boxZStart + boxZEnd) / 2;
      const boxSideH = Math.max(68, Math.min(175, frontH - 38));

      // Stationary metallic carcass runner rails mounted on left & right inner bay walls
      const wallInnerLeftX = isInternalWardrobeDrawer ? bayX0 + 3 : bayX0 + tCorp + 3;
      const wallInnerRightX = isInternalWardrobeDrawer ? bayX1 - 3 : bayX1 - tCorp - 3;
      const runnerRailY = yBottom + 24;
      const runnerMat =
        runnerBrand === 'BLUM_MERIVOBOX' || runnerBrand === 'HETTICH_AVANTECH_YOU'
          ? materials.darkSteelMaterial
          : materials.chromeRodMaterial;
      addBoxMesh(
        drawerHolder,
        6,
        22,
        boxDepth,
        wallInnerLeftX,
        runnerRailY,
        boxCenterZ,
        materials.aluminiumMaterial,
        { trackSelectionEdge: false }
      );
      addBoxMesh(
        drawerHolder,
        6,
        22,
        boxDepth,
        wallInnerRightX,
        runnerRailY,
        boxCenterZ,
        materials.aluminiumMaterial,
        { trackSelectionEdge: false }
      );

      // Telescoping moving runner bars extending smoothly alongside the drawer box
      const runnerTelescopeGroup = new THREE.Group();
      drawerHolder.add(runnerTelescopeGroup);
      addBoxMesh(
        runnerTelescopeGroup,
        5,
        14,
        boxDepth * 0.92,
        wallInnerLeftX + 5,
        runnerRailY,
        boxCenterZ,
        runnerMat,
        { trackSelectionEdge: false }
      );
      addBoxMesh(
        runnerTelescopeGroup,
        5,
        14,
        boxDepth * 0.92,
        wallInnerRightX - 5,
        runnerRailY,
        boxCenterZ,
        runnerMat,
        { trackSelectionEdge: false }
      );

      // Drawer Front
      const fW = isInternalWardrobeDrawer
        ? bayW - 6
        : x1 - x0 - gaps.marginLeftMm - gaps.marginRightMm;
      const fCenterX = isInternalWardrobeDrawer
        ? (bayX0 + bayX1) / 2
        : x0 + gaps.marginLeftMm + fW / 2;
      const uvOffset =
        dSpec?.continuousGrain && !isInternalWardrobeDrawer
          ? (yBottom - plinthH) / Math.max(300, totalStackHeightForGrain)
          : 0;
      const dFrontMat = isInternalWardrobeDrawer
        ? corpusMatHorizontal
        : materials.getBoardMaterial(mod.frontDecorId, mod.grainMode, { uvOffsetY: uvOffset });

      addBoxMesh(
        slideGroup,
        fW,
        frontH,
        isInternalWardrobeDrawer ? tCorp : tFront,
        fCenterX,
        yBottom + frontH / 2,
        zFrontPlane + (isInternalWardrobeDrawer ? -tCorp / 2 : tFront / 2),
        dFrontMat,
        { animKey, isFront: !isInternalWardrobeDrawer }
      );

      if (!isInternalWardrobeDrawer) {
        addBelVisoMillingDetails(
          slideGroup,
          fCenterX,
          yBottom,
          fW,
          frontH,
          zFrontPlane + tFront,
          animKey,
          false
        );
        addHandleOnDoor(
          slideGroup,
          fCenterX,
          yBottom + frontH * 0.62,
          zFrontPlane + tFront,
          true,
          Math.min(196, fW * 0.45),
          animKey
        );
      }

      // Drawer Box (SYSTEM_16MM steel Merivobox/Tandembox/AvanTech/Muller vs WOODEN_BOX Movento/Quadro)
      const innerClearW = isInternalWardrobeDrawer ? bayW - 24 : bayW - 2 * tCorp - 24;
      if (construction === 'SYSTEM_16MM' && !isInternalWardrobeDrawer) {
        const sideThick = 13;
        const sysMat =
          runnerBrand === 'MULLER_BOX_PROFI' || runnerBrand === 'BLUM_TANDEMBOX_ANTARO'
            ? materials.aluminiumMaterial
            : materials.darkSteelMaterial;
        addBoxMesh(
          slideGroup,
          sideThick,
          boxSideH,
          boxDepth,
          (bayX0 + bayX1) / 2 - innerClearW / 2,
          yBottom + 18 + boxSideH / 2,
          boxCenterZ,
          sysMat,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          sideThick,
          boxSideH,
          boxDepth,
          (bayX0 + bayX1) / 2 + innerClearW / 2,
          yBottom + 18 + boxSideH / 2,
          boxCenterZ,
          sysMat,
          { animKey, trackSelectionEdge: false }
        );
        // 16mm Bottom & Back
        addBoxMesh(
          slideGroup,
          innerClearW - 12,
          16,
          boxDepth - 16,
          (bayX0 + bayX1) / 2,
          yBottom + 26,
          boxCenterZ,
          corpusMatHorizontal,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          innerClearW - 12,
          boxSideH - 16,
          16,
          (bayX0 + bayX1) / 2,
          yBottom + 34 + (boxSideH - 16) / 2,
          boxZStart + 8,
          corpusMatHorizontal,
          { animKey, trackSelectionEdge: false }
        );
      } else {
        // Full wooden box (2 board sides + inner front + back + bottom) + undermount steel runner clips
        const bt = tDrawer;
        const boxOuterW = Math.max(100, innerClearW);
        const cx = (bayX0 + bayX1) / 2;
        addBoxMesh(
          slideGroup,
          bt,
          boxSideH,
          boxDepth,
          cx - boxOuterW / 2 + bt / 2,
          yBottom + 18 + boxSideH / 2,
          boxCenterZ,
          corpusMatHorizontal,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          bt,
          boxSideH,
          boxDepth,
          cx + boxOuterW / 2 - bt / 2,
          yBottom + 18 + boxSideH / 2,
          boxCenterZ,
          corpusMatHorizontal,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          boxOuterW - 2 * bt,
          boxSideH - 12,
          bt,
          cx,
          yBottom + 22 + (boxSideH - 12) / 2,
          boxZStart + bt / 2,
          corpusMatHorizontal,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          boxOuterW - 2 * bt,
          boxSideH - 12,
          bt,
          cx,
          yBottom + 22 + (boxSideH - 12) / 2,
          boxZEnd - bt / 2,
          corpusMatHorizontal,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          boxOuterW - 8,
          tHdf,
          boxDepth - 8,
          cx,
          yBottom + 18,
          boxCenterZ,
          hdfMat,
          { animKey, trackSelectionEdge: false }
        );
        // Concealed undermount steel runner flanges under wooden drawer
        addBoxMesh(
          slideGroup,
          18,
          10,
          boxDepth - 12,
          cx - boxOuterW / 2 + 16,
          yBottom + 12,
          boxCenterZ,
          materials.chromeRodMaterial,
          { animKey, trackSelectionEdge: false }
        );
        addBoxMesh(
          slideGroup,
          18,
          10,
          boxDepth - 12,
          cx + boxOuterW / 2 - 16,
          yBottom + 12,
          boxCenterZ,
          materials.chromeRodMaterial,
          { animKey, trackSelectionEdge: false }
        );
      }

      registerExplodable(
        drawerHolder,
        new THREE.Vector3(0, 0, isInternalWardrobeDrawer ? 130 : 215 + drawerIdx * 24),
        'DRAWER',
        `${mod.code}-SZ${drawerIdx + 1}`
      );

      animatedControllers.set(animKey, {
        key: animKey,
        moduleId: mod.id,
        kind: 'DRAWER',
        currentProgress: 0,
        applyProgress: (p) => {
          slideGroup.position.z = p * slideTravel;
          runnerTelescopeGroup.position.z = p * slideTravel * 0.55;
        },
      });
    };

    // Helper: Build a single hinged door (rectangular OR sloped polygon!) + Ø35 hinges + collision descriptor
    const buildHingedDoorLeaf = (
      x0: number,
      x1: number,
      yBottom: number,
      maxTopYLimit: number,
      hingeOn: 'LEFT' | 'RIGHT',
      doorIdx: number,
      respectSideSlope: boolean,
      labelSuffix = `F${doorIdx + 1}`
    ) => {
      const doorW = Math.max(80, x1 - x0);
      const animKey = `${mod.id}::door-${labelSuffix}-${doorIdx}`;

      const topAtX = (lx: number) =>
        respectSideSlope && hasSideSlope
          ? Math.min(maxTopYLimit, evalSideSlopeLocalY(mod, lx, carcassMaxTopY) - gaps.marginTopMm)
          : maxTopYLimit;

      const hLeft = Math.max(yBottom + 60, topAtX(x0));
      const hRight = Math.max(yBottom + 60, topAtX(x1));
      const isSlopedTop =
        (respectSideSlope && hasSideSlope && Math.abs(hLeft - hRight) > 1.5) ||
        (respectSideSlope && hasSideSlope && getSideSlopeBreakpointsInRange(mod, x0, x1).length > 0);

      const doorHolder = new THREE.Group();
      rootGroup.add(doorHolder);
      frontsNodes.push(doorHolder);

      const hingeX = hingeOn === 'LEFT' ? x0 : x1;
      const hingeZ = D + 1.5;
      const pivot = new THREE.Group();
      pivot.position.set(hingeX, yBottom, hingeZ);
      doorHolder.add(pivot);

      const doorMeshes: THREE.Mesh[] = [];
      const doorEdgeLines: THREE.LineSegments[] = [];

      if (isSlopedTop) {
        // Build exact polygon in pivot-local coordinates (dx = lx - hingeX, dy = ly - yBottom)
        const xBreaks = [x0, ...getSideSlopeBreakpointsInRange(mod, x0, x1), x1];
        const poly: Array<{ x: number; y: number }> = [
          { x: x0 - hingeX, y: 0 },
          { x: x1 - hingeX, y: 0 },
        ];
        for (let i = xBreaks.length - 1; i >= 0; i--) {
          const bx = xBreaks[i];
          poly.push({
            x: bx - hingeX,
            y: Math.max(40, topAtX(bx) - yBottom),
          });
        }

        const geo = createXYExtrudedGeometry(poly, tFront);
        disposableGeometries.push(geo);
        const mesh = new THREE.Mesh(geo, frontMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { moduleId: mod.id, animKey, isFrontSurface: true };
        pivot.add(mesh);
        doorMeshes.push(mesh);

        const eg = new THREE.EdgesGeometry(geo, 15);
        disposableGeometries.push(eg);
        const el = new THREE.LineSegments(eg, materials.edgeLineDefault);
        pivot.add(el);
        doorEdgeLines.push(el);
        selectionEdgeLines.push(el);
      } else {
        const rectH = Math.max(60, Math.min(hLeft, hRight) - yBottom);
        const localCenterX = hingeOn === 'LEFT' ? doorW / 2 : -doorW / 2;
        const isAluGlassFrame =
          mod.kind === 'WALL_VITRINE_GLASS' ||
          frontMillingProfile === 'BELVISO_ALU_GLASS_FRAME';

        if (isAluGlassFrame && doorW >= 120 && rectH >= 160) {
          // True 4-sided anodized aluminium perimeter frame (BelViso Glass) + 4 mm translucent Antisol glass
          const frameBar = 38;
          const frameMat = materials.getVitrineFrameMaterial(mod.vitrineFrameColor);
          const glassMat =
            frontSpec.viyarCategory === 'BELVISO_ALU_GLASS'
              ? frontMat
              : materials.getBoardMaterial('VIYAR_BELVISO_GLASS_GRAPHITE', 'NONE');

          const fLeft = addBoxMesh(
            pivot,
            frameBar,
            rectH,
            20,
            localCenterX - doorW / 2 + frameBar / 2,
            rectH / 2,
            10,
            frameMat,
            { animKey, isFront: true }
          );
          const fRight = addBoxMesh(
            pivot,
            frameBar,
            rectH,
            20,
            localCenterX + doorW / 2 - frameBar / 2,
            rectH / 2,
            10,
            frameMat,
            { animKey, isFront: true }
          );
          const fTop = addBoxMesh(
            pivot,
            doorW - 2 * frameBar,
            frameBar,
            20,
            localCenterX,
            rectH - frameBar / 2,
            10,
            frameMat,
            { animKey, isFront: true }
          );
          const fBot = addBoxMesh(
            pivot,
            doorW - 2 * frameBar,
            frameBar,
            20,
            localCenterX,
            frameBar / 2,
            10,
            frameMat,
            { animKey, isFront: true }
          );
          const pane = addBoxMesh(
            pivot,
            doorW - 2 * frameBar + 6,
            rectH - 2 * frameBar + 6,
            4,
            localCenterX,
            rectH / 2,
            11,
            glassMat,
            { animKey, isFront: true, trackSelectionEdge: false }
          );
          doorMeshes.push(fLeft.mesh, fRight.mesh, fTop.mesh, fBot.mesh, pane.mesh);
          doorEdgeLines.push(fLeft.edges, fRight.edges, fTop.edges, fBot.edges);
        } else {
          const { mesh, edges } = addBoxMesh(
            pivot,
            doorW,
            rectH,
            tFront,
            localCenterX,
            rectH / 2,
            tFront / 2,
            frontMat,
            { animKey, isFront: true }
          );
          doorMeshes.push(mesh);
          doorEdgeLines.push(edges);
          addBelVisoMillingDetails(
            pivot,
            localCenterX,
            0,
            doorW,
            rectH,
            tFront,
            animKey,
            mod.zone === 'KITCHEN' && mod.kind.startsWith('WALL_')
          );
        }
      }

      // Ø35mm Hinge Cups & Mounting Plates on Hinge Edge (safely below any sloped bevel!)
      const hingeEdgeH = hingeOn === 'LEFT' ? hLeft - yBottom : hRight - yBottom;
      const cupOffsets = computeHingeCupOffsets(Math.max(hLeft, hRight) - yBottom, hingeEdgeH);
      const cupDx = hingeOn === 'LEFT' ? 22.5 : -22.5;
      for (const offY of cupOffsets) {
        const cupMesh = new THREE.Mesh(hingeCupGeo, materials.chromeRodMaterial);
        cupMesh.position.set(cupDx, offY, 2);
        pivot.add(cupMesh);

        const armMesh = new THREE.Mesh(hingeArmGeo, materials.chromeRodMaterial);
        armMesh.position.set(hingeOn === 'LEFT' ? 14 : -14, offY, -16);
        pivot.add(armMesh);
      }

      // Handle on free edge of door
      const freeEdgeH = hingeOn === 'LEFT' ? hRight - yBottom : hLeft - yBottom;
      const handleDx = hingeOn === 'LEFT' ? doorW - 38 : -(doorW - 38);
      const defaultHandleY =
        mod.zone === 'KITCHEN' && mod.kind.startsWith('WALL_')
          ? 110
          : mod.zone === 'KITCHEN' && mod.kind.startsWith('BASE_')
            ? Math.max(80, freeEdgeH - 115)
            : Math.min(Math.max(120, freeEdgeH * 0.48), 1020 - yBottom);
      const safeHandleY = Math.max(70, Math.min(freeEdgeH - 110, defaultHandleY));
      addHandleOnDoor(pivot, handleDx, safeHandleY, tFront, false, 168, animKey);

      registerExplodable(
        doorHolder,
        new THREE.Vector3(hingeOn === 'LEFT' ? -30 : 30, 0, 210),
        'FRONT',
        `${mod.code}-${labelSuffix}`
      );

      const maxOpenRad = (92 * Math.PI) / 180;
      animatedControllers.set(animKey, {
        key: animKey,
        moduleId: mod.id,
        kind: 'HINGED_DOOR',
        currentProgress: 0,
        applyProgress: (p) => {
          pivot.rotation.y = hingeOn === 'LEFT' ? -p * maxOpenRad : p * maxOpenRad;
        },
      });

      hingedDoorSweeps.push({
        key: animKey,
        module: mod,
        hingeSide: hingeOn,
        hingeLocalX: hingeX,
        hingeLocalZ: hingeZ,
        doorWidthMm: doorW,
        bottomLocalY: yBottom,
        evalDoorTopLocalYAtOffset: (distFromHingeMm: number) => {
          const u = Math.max(0, Math.min(doorW, distFromHingeMm));
          const lx = hingeOn === 'LEFT' ? x0 + u : x1 - u;
          return topAtX(lx);
        },
        doorMeshes,
        doorEdgeLines,
        originalMaterials: doorMeshes.map((m) => m.material as THREE.Material),
      });
    };

    // Helper: Build N horizontally split hinged doors across [spanX0, spanX1]
    const buildDoorRow = (
      spanX0: number,
      spanX1: number,
      yBottom: number,
      yTopMax: number,
      count: number,
      respectSlope: boolean,
      prefix = 'F'
    ) => {
      const n = Math.max(1, Math.min(6, Math.round(count)));
      const totalSpan = spanX1 - spanX0;
      const leafW = (totalSpan - gaps.gapVerticalMm * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const lx0 = spanX0 + i * (leafW + gaps.gapVerticalMm);
        const lx1 = lx0 + leafW;
        let side: 'LEFT' | 'RIGHT';
        if (mod.hingeSide === 'LEFT') side = 'LEFT';
        else if (mod.hingeSide === 'RIGHT') side = 'RIGHT';
        else {
          // SPLIT: pair left/right naturally
          side = i % 2 === 0 ? 'LEFT' : 'RIGHT';
          if (n === 1) side = 'LEFT';
        }
        buildHingedDoorLeaf(lx0, lx1, yBottom, yTopMax, side, i, respectSlope, `${prefix}${i + 1}`);
      }
    };

    // Helper: Build internal shelves across [xLeftInner, xRightInner] between [yMin, yMax]
    const buildShelvesInSpan = (
      xLeftInner: number,
      xRightInner: number,
      yMin: number,
      yMax: number,
      count: number,
      frontSetbackMm = 22
    ) => {
      const n = Math.max(0, Math.round(count));
      if (n <= 0 || yMax - yMin < 140) return;
      const shelfW = Math.max(60, xRightInner - xLeftInner);

      for (let i = 1; i <= n; i++) {
        const sy = yMin + ((yMax - yMin) * i) / (n + 1);
        // Check side slope height at both ends of shelf
        const maxAllowedY = Math.min(
          evalSideSlopeLocalY(mod, xLeftInner, carcassMaxTopY),
          evalSideSlopeLocalY(mod, xRightInner, carcassMaxTopY)
        );
        if (sy > maxAllowedY - 45) continue;

        const rearZ = Math.max(hdfSetbackZ, evalBackSlopeRearLocalZ(mod, sy));
        const frontZ = D - frontSetbackMm;
        const shelfD = frontZ - rearZ;
        if (shelfD < 80) continue;

        const shG = new THREE.Group();
        rootGroup.add(shG);
        addBoxMesh(
          shG,
          shelfW,
          tCorp,
          shelfD,
          (xLeftInner + xRightInner) / 2,
          sy,
          rearZ + shelfD / 2,
          corpusMatHorizontal
        );
        interiorHighlightNodes.push(shG);
        registerExplodable(
          shG,
          new THREE.Vector3(0, 0, 55 + i * 16),
          'SHELF',
          `${mod.code}-POL${i}`
        );
      }
    };

    // =========================================================================
    // MODULE-SPECIFIC INTERIOR & FRONT ASSEMBLIES
    // =========================================================================
    const frontX0 = gaps.marginLeftMm;
    const frontX1 = W - gaps.marginRightMm;
    const dropWallMm =
      mod.handleSystem === 'DROP_FRONT_WALL' && mod.kind.startsWith('WALL_')
        ? Math.max(0, mod.dropFrontWallMm ?? 18)
        : 0;
    const frontBottomY = plinthH + gaps.marginBottomMm - dropWallMm;
    const frontTopY = carcassMaxTopY - gaps.marginTopMm - golaTopDeduct;

    switch (mod.kind) {
      case 'BASE_DOORS':
      case 'WALL_DOORS':
      case 'TALL_PANTRY': {
        buildShelvesInSpan(
          tCorp,
          W - tCorp,
          plinthH + tCorp,
          carcassMaxTopY - tCorp,
          mod.kind === 'TALL_PANTRY' ? Math.max(4, mod.shelfCount) : mod.shelfCount
        );
        buildDoorRow(frontX0, frontX1, frontBottomY, frontTopY, mod.doorCount || 1, false);
        break;
      }

      case 'BASE_SINK': {
        buildDoorRow(frontX0, frontX1, frontBottomY, frontTopY, mod.doorCount || 1, false);
        break;
      }

      case 'BASE_CORNER_BLIND': {
        // Blind half + corner filler + 1 hinged door on open half
        buildShelvesInSpan(tCorp, W - tCorp, plinthH + tCorp, carcassMaxTopY - tCorp, mod.shelfCount || 1);
        const blindW = Math.min(W * 0.54, Math.max(420, (mod.secondaryWidthMm ?? 600) - 60));
        const blindOnLeft = mod.hingeSide !== 'RIGHT';

        const blindGroup = new THREE.Group();
        rootGroup.add(blindGroup);
        frontsNodes.push(blindGroup);

        if (blindOnLeft) {
          addBoxMesh(
            blindGroup,
            blindW,
            frontTopY - frontBottomY,
            tFront,
            blindW / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront / 2,
            corpusMatVertical
          );
          // Perpendicular 55mm corner filler strip (blenda narożna)
          addBoxMesh(
            blindGroup,
            tFront,
            frontTopY - frontBottomY,
            58,
            blindW - tFront / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront + 29,
            frontMat
          );
          buildHingedDoorLeaf(
            blindW + gaps.gapVerticalMm,
            frontX1,
            frontBottomY,
            frontTopY,
            'RIGHT',
            0,
            false
          );
        } else {
          addBoxMesh(
            blindGroup,
            blindW,
            frontTopY - frontBottomY,
            tFront,
            W - blindW / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront / 2,
            corpusMatVertical
          );
          addBoxMesh(
            blindGroup,
            tFront,
            frontTopY - frontBottomY,
            58,
            W - blindW + tFront / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront + 29,
            frontMat
          );
          buildHingedDoorLeaf(
            frontX0,
            W - blindW - gaps.gapVerticalMm,
            frontBottomY,
            frontTopY,
            'LEFT',
            0,
            false
          );
        }
        registerExplodable(blindGroup, new THREE.Vector3(0, 0, 120), 'FILLER', `${mod.code}-BL-NAR`);
        break;
      }

      case 'BASE_CORNER_MAGIC': {
        // Blind corner carcass + hinged door + articulating 2-tier Magic Corner / LeMans chrome trays!
        const blindW = Math.min(W * 0.54, Math.max(420, (mod.secondaryWidthMm ?? 600) - 60));
        const blindOnLeft = mod.hingeSide !== 'RIGHT';
        const openX0 = blindOnLeft ? blindW + gaps.gapVerticalMm : frontX0;
        const openX1 = blindOnLeft ? frontX1 : W - blindW - gaps.gapVerticalMm;
        const openW = Math.max(260, openX1 - openX0);
        const animKey = `${mod.id}::magic-corner`;

        const blindGroup = new THREE.Group();
        rootGroup.add(blindGroup);
        frontsNodes.push(blindGroup);

        if (blindOnLeft) {
          addBoxMesh(
            blindGroup,
            blindW,
            frontTopY - frontBottomY,
            tFront,
            blindW / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront / 2,
            corpusMatVertical
          );
          addBoxMesh(
            blindGroup,
            tFront,
            frontTopY - frontBottomY,
            58,
            blindW - tFront / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront + 29,
            frontMat
          );
        } else {
          addBoxMesh(
            blindGroup,
            blindW,
            frontTopY - frontBottomY,
            tFront,
            W - blindW / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront / 2,
            corpusMatVertical
          );
          addBoxMesh(
            blindGroup,
            tFront,
            frontTopY - frontBottomY,
            58,
            W - blindW + tFront / 2,
            (frontBottomY + frontTopY) / 2,
            D + tFront + 29,
            frontMat
          );
        }
        registerExplodable(blindGroup, new THREE.Vector3(0, 0, 120), 'FILLER', `${mod.code}-BL-MC`);

        // 2-tier articulating Magic Corner pull-out chrome-rimmed trays
        const frontTrayGroup = new THREE.Group();
        const rearTrayGroup = new THREE.Group();
        rootGroup.add(frontTrayGroup, rearTrayGroup);
        interiorHighlightNodes.push(frontTrayGroup, rearTrayGroup);

        const trayW = Math.max(200, openW - 55);
        const trayD = Math.max(260, D - 110);
        const trayFrontCenterX = (openX0 + openX1) / 2;
        const trayRearCenterX = blindOnLeft ? blindW * 0.52 : W - blindW * 0.52;
        const trayYs = [plinthH + 140, plinthH + carcassH * 0.58];

        for (const ty of trayYs) {
          addBoxMesh(frontTrayGroup, trayW, 18, trayD, trayFrontCenterX, ty, D * 0.52, materials.darkSteelMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(frontTrayGroup, trayW, 8, 8, trayFrontCenterX, ty + 48, D * 0.52 + trayD / 2 - 4, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(frontTrayGroup, 8, 8, trayD, trayFrontCenterX - trayW / 2 + 4, ty + 48, D * 0.52, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(frontTrayGroup, 8, 8, trayD, trayFrontCenterX + trayW / 2 - 4, ty + 48, D * 0.52, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });

          addBoxMesh(rearTrayGroup, trayW * 0.92, 18, trayD, trayRearCenterX, ty, D * 0.48, materials.darkSteelMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(rearTrayGroup, trayW * 0.92, 8, 8, trayRearCenterX, ty + 48, D * 0.48 + trayD / 2 - 4, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
        }

        // Hinged door on open half linked directly to the articulating Magic Corner mechanism
        const hingeOn: 'LEFT' | 'RIGHT' = blindOnLeft ? 'RIGHT' : 'LEFT';
        const doorHolder = new THREE.Group();
        rootGroup.add(doorHolder);
        frontsNodes.push(doorHolder);
        const pivot = new THREE.Group();
        pivot.position.set(hingeOn === 'LEFT' ? openX0 : openX1, frontBottomY, D + 1.5);
        doorHolder.add(pivot);
        const doorH = frontTopY - frontBottomY;
        const localCenterX = hingeOn === 'LEFT' ? openW / 2 : -openW / 2;
        addBoxMesh(pivot, openW, doorH, tFront, localCenterX, doorH / 2, tFront / 2, frontMat, {
          animKey,
          isFront: true,
        });
        addBelVisoMillingDetails(pivot, localCenterX, 0, openW, doorH, tFront, animKey, false);
        addHandleOnDoor(
          pivot,
          hingeOn === 'LEFT' ? openW - 38 : -(openW - 38),
          Math.max(80, doorH - 115),
          tFront,
          false,
          168,
          animKey
        );
        registerExplodable(doorHolder, new THREE.Vector3(0, 0, 210), 'FRONT', `${mod.code}-F1`);

        const lateralShift = trayFrontCenterX - trayRearCenterX;
        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'HINGED_DOOR',
          currentProgress: 0,
          applyProgress: (p) => {
            pivot.rotation.y =
              hingeOn === 'LEFT' ? -p * ((92 * Math.PI) / 180) : p * ((92 * Math.PI) / 180);
            frontTrayGroup.position.z = p * (D * 0.72);
            rearTrayGroup.position.x = p * lateralShift * 0.88;
            rearTrayGroup.position.z = Math.max(0, p - 0.35) * (D * 0.36);
          },
        });
        break;
      }

      case 'BASE_CARGO':
      case 'WALL_CARGO': {
        // Pull-out front carrying multi-tier chrome wire Cargo baskets & side rails
        const animKey = `${mod.id}::cargo-pullout`;
        const cargoHolder = new THREE.Group();
        rootGroup.add(cargoHolder);
        frontsNodes.push(cargoHolder);

        const slideGroup = new THREE.Group();
        cargoHolder.add(slideGroup);

        const frontW = frontX1 - frontX0;
        const frontH = frontTopY - frontBottomY;
        addBoxMesh(
          slideGroup,
          frontW,
          frontH,
          tFront,
          W / 2,
          frontBottomY + frontH / 2,
          D + tFront / 2 + 1,
          frontMat,
          { animKey, isFront: true }
        );
        addBelVisoMillingDetails(
          slideGroup,
          W / 2,
          frontBottomY,
          frontW,
          frontH,
          D + tFront + 1,
          animKey,
          mod.kind === 'WALL_CARGO'
        );
        addHandleOnDoor(
          slideGroup,
          W / 2,
          mod.kind === 'WALL_CARGO' ? frontBottomY + 110 : frontTopY - 115,
          D + tFront + 1,
          false,
          168,
          animKey
        );

        const innerW = Math.max(85, W - 2 * tCorp - 24);
        const basketD = Math.max(200, D - hdfSetbackZ - 42);
        const basketZCenter = D - 18 - basketD / 2;
        const tiers = mod.kind === 'WALL_CARGO' ? 3 : 2;

        // Vertical chrome cargo frame masts + side guide rails
        addBoxMesh(slideGroup, 10, carcassH - 55, 16, W / 2 - innerW / 2 + 6, plinthH + carcassH / 2, D - 24, materials.chromeRodMaterial, {
          animKey,
          trackSelectionEdge: false,
        });
        addBoxMesh(slideGroup, 10, carcassH - 55, 16, W / 2 + innerW / 2 - 6, plinthH + carcassH / 2, D - 24, materials.chromeRodMaterial, {
          animKey,
          trackSelectionEdge: false,
        });
        addBoxMesh(rootGroup, 6, 22, basketD, tCorp + 3, plinthH + 42, basketZCenter, materials.aluminiumMaterial, {
          trackSelectionEdge: false,
        });
        addBoxMesh(rootGroup, 6, 22, basketD, W - tCorp - 3, plinthH + 42, basketZCenter, materials.aluminiumMaterial, {
          trackSelectionEdge: false,
        });

        for (let ti = 0; ti < tiers; ti++) {
          const by = plinthH + 55 + ti * ((carcassH - 135) / Math.max(1, tiers));
          addBoxMesh(slideGroup, innerW, 10, basketD, W / 2, by, basketZCenter, materials.darkSteelMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(slideGroup, 6, 6, basketD, W / 2 - innerW / 2 + 4, by + 58, basketZCenter, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(slideGroup, 6, 6, basketD, W / 2 + innerW / 2 - 4, by + 58, basketZCenter, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(slideGroup, innerW, 6, 6, W / 2, by + 58, basketZCenter - basketD / 2 + 4, materials.chromeRodMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
        }

        registerExplodable(cargoHolder, new THREE.Vector3(0, 0, 220), 'FRONT', `${mod.code}-CARGO`);
        const cargoTravel = Math.min(basketD * 0.82, D * 0.78);
        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'DRAWER',
          currentProgress: 0,
          applyProgress: (p) => {
            slideGroup.position.z = p * cargoTravel;
          },
        });
        break;
      }

      case 'BASE_WASTE_SORTER': {
        // Pull-out front carrying twin/triple recycling waste sorting bins on side runners
        const animKey = `${mod.id}::waste-sorter`;
        const sorterHolder = new THREE.Group();
        rootGroup.add(sorterHolder);
        frontsNodes.push(sorterHolder);

        const slideGroup = new THREE.Group();
        sorterHolder.add(slideGroup);

        const frontW = frontX1 - frontX0;
        const frontH = frontTopY - frontBottomY;
        addBoxMesh(
          slideGroup,
          frontW,
          frontH,
          tFront,
          W / 2,
          frontBottomY + frontH / 2,
          D + tFront / 2 + 1,
          frontMat,
          { animKey, isFront: true }
        );
        addBelVisoMillingDetails(slideGroup, W / 2, frontBottomY, frontW, frontH, D + tFront + 1, animKey, false);
        addHandleOnDoor(slideGroup, W / 2, frontTopY - 62, D + tFront + 1, true, Math.min(196, frontW * 0.5), animKey);

        const innerW = Math.max(220, W - 2 * tCorp - 28);
        const cradleD = Math.max(300, D - hdfSetbackZ - 48);
        const cradleZ = D - 18 - cradleD / 2;

        addBoxMesh(rootGroup, 7, 26, cradleD, tCorp + 4, plinthH + 38, cradleZ, materials.aluminiumMaterial, {
          trackSelectionEdge: false,
        });
        addBoxMesh(rootGroup, 7, 26, cradleD, W - tCorp - 4, plinthH + 38, cradleZ, materials.aluminiumMaterial, {
          trackSelectionEdge: false,
        });
        addBoxMesh(slideGroup, innerW, 14, cradleD, W / 2, plinthH + 38, cradleZ, materials.darkSteelMaterial, {
          animKey,
          trackSelectionEdge: false,
        });

        const binCount = W >= 560 ? 3 : 2;
        const binW = (innerW - (binCount + 1) * 14) / binCount;
        const binH = Math.min(340, carcassH * 0.54);
        const binD = Math.min(310, cradleD - 28);
        for (let bi = 0; bi < binCount; bi++) {
          const bx = W / 2 - innerW / 2 + 14 + binW / 2 + bi * (binW + 14);
          addBoxMesh(slideGroup, binW, binH, binD, bx, plinthH + 45 + binH / 2, cradleZ, materials.golaProfileMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
          addBoxMesh(slideGroup, binW + 6, 16, binD + 6, bx, plinthH + 45 + binH + 6, cradleZ, materials.darkSteelMaterial, {
            animKey,
            trackSelectionEdge: false,
          });
        }

        registerExplodable(sorterHolder, new THREE.Vector3(0, 0, 220), 'DRAWER', `${mod.code}-SORT`);
        const sorterTravel = Math.min(cradleD * 0.78, D * 0.72);
        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'DRAWER',
          currentProgress: 0,
          applyProgress: (p) => {
            slideGroup.position.z = p * sorterTravel;
          },
        });
        break;
      }

      case 'BASE_OPEN_WINE': {
        // Open frontless bookcase / wine bottle lattice finished in frontDecorId
        const innerW = W - 2 * tCorp;
        const innerD = D - 10;
        const shelfCnt = Math.max(3, Math.min(5, mod.shelfCount || 4));
        const yMin = plinthH + tCorp;
        const yMax = carcassMaxTopY - tCorp;

        for (let i = 1; i <= shelfCnt; i++) {
          const sy = yMin + ((yMax - yMin) * i) / (shelfCnt + 1);
          const shG = new THREE.Group();
          rootGroup.add(shG);
          addBoxMesh(shG, innerW, tCorp, innerD, W / 2, sy, innerD / 2, frontMat);
          interiorHighlightNodes.push(shG);
          registerExplodable(shG, new THREE.Vector3(0, 0, 60 + i * 14), 'SHELF', `${mod.code}-POL${i}`);
        }
        if (innerW >= 180) {
          const divG = new THREE.Group();
          rootGroup.add(divG);
          addBoxMesh(divG, tCorp, yMax - yMin, innerD, W / 2, (yMin + yMax) / 2, innerD / 2, frontMat);
          registerExplodable(divG, new THREE.Vector3(0, 0, 90), 'DIVIDER', `${mod.code}-KRATKA`);
        }
        break;
      }

      case 'BASE_INDUCTION_DRAWERS':
      case 'BASE_ISLAND':
      case 'BASE_DRAWERS': {
        if (mod.kind === 'BASE_INDUCTION_DRAWERS') {
          const shieldG = new THREE.Group();
          rootGroup.add(shieldG);
          const shieldY = carcassMaxTopY - 68;
          addBoxMesh(
            shieldG,
            W - 2 * tCorp,
            16,
            D - hdfSetbackZ - 42,
            W / 2,
            shieldY,
            hdfSetbackZ + (D - hdfSetbackZ - 42) / 2,
            corpusMatHorizontal
          );
          interiorHighlightNodes.push(shieldG);
          registerExplodable(shieldG, new THREE.Vector3(0, 50, 70), 'SHELF', `${mod.code}-OSL-TERM`);
        }

        if (mod.kind === 'BASE_ISLAND' && (!mod.drawers || mod.drawers.count <= 0)) {
          buildShelvesInSpan(tCorp, W - tCorp, plinthH + tCorp, carcassMaxTopY - tCorp, mod.shelfCount || 1);
          buildDoorRow(frontX0, frontX1, frontBottomY, frontTopY, mod.doorCount || 2, false);
          break;
        }

        const dCount = mod.drawers?.count ?? 3;
        const golaC = mod.handleSystem === 'GOLA_L_C' ? 18 : 0;
        const effectiveGap = gaps.gapHorizontalMm + golaC;
        const availH = frontTopY - frontBottomY;
        const heights = computeDrawerHeights(
          availH,
          dCount,
          effectiveGap,
          mod.drawers?.customHeightsRatioOrMm
        );
        const orderedBottomUp = [...heights].reverse();
        let curY = frontBottomY;
        for (let i = 0; i < orderedBottomUp.length; i++) {
          const dh = orderedBottomUp[i];
          buildDrawerUnit(0, W, curY, dh, i, false, 0, 0, availH);
          curY += dh;
          if (i < orderedBottomUp.length - 1 && golaC > 0) {
            addBoxMesh(
              rootGroup,
              W - 2 * tCorp,
              32,
              24,
              W / 2,
              curY + effectiveGap / 2,
              D - 12,
              materials.golaProfileMaterial,
              { trackSelectionEdge: false }
            );
          }
          curY += effectiveGap;
        }
        break;
      }

      case 'BASE_OVEN': {
        const ovenH = Math.min(carcassH - 95, mod.ovenHeightMm ?? 595);
        const ovenTopY = frontTopY;
        const ovenBotY = ovenTopY - ovenH;
        const drawerH = Math.max(70, ovenBotY - frontBottomY - gaps.gapHorizontalMm);

        // Support shelf under oven
        const shG = new THREE.Group();
        rootGroup.add(shG);
        addBoxMesh(
          shG,
          W - 2 * tCorp,
          tCorp,
          D - hdfSetbackZ - 10,
          W / 2,
          ovenBotY - tCorp / 2,
          hdfSetbackZ + (D - hdfSetbackZ - 10) / 2,
          corpusMatHorizontal
        );
        registerExplodable(shG, new THREE.Vector3(0, 0, 60), 'SHELF', `${mod.code}-POL-PIEK`);

        // Bottom drawer under oven
        if (drawerH >= 70) {
          buildDrawerUnit(0, W, frontBottomY, drawerH, 0, false);
        }

        // Built-in Oven 3D Facade
        const ovenG = new THREE.Group();
        rootGroup.add(ovenG);
        addBoxMesh(
          ovenG,
          W - 8,
          ovenH - 4,
          tFront + 4,
          W / 2,
          ovenBotY + ovenH / 2,
          D + tFront / 2,
          materials.applianceGlassMaterial,
          { trackSelectionEdge: false }
        );
        // Brushed steel control bar & oven handle
        addBoxMesh(
          ovenG,
          W - 10,
          72,
          tFront + 6,
          W / 2,
          ovenTopY - 38,
          D + tFront / 2 + 1,
          materials.darkSteelMaterial,
          { trackSelectionEdge: false }
        );
        addBoxMesh(
          ovenG,
          W - 90,
          14,
          30,
          W / 2,
          ovenTopY - 105,
          D + tFront + 16,
          materials.chromeRodMaterial,
          { trackSelectionEdge: false }
        );
        break;
      }

      case 'WALL_HOOD_INSERT': {
        const hoodElev = Math.max(0, Math.min(200, mod.hoodElevationMm ?? 60));
        const hoodG = new THREE.Group();
        rootGroup.add(hoodG);
        interiorHighlightNodes.push(hoodG);

        addBoxMesh(
          hoodG,
          W - 2 * tCorp - 12,
          Math.max(36, hoodElev),
          D - 36,
          W / 2,
          plinthH + Math.max(18, hoodElev / 2),
          D / 2,
          materials.aluminiumMaterial,
          { trackSelectionEdge: false }
        );
        addBoxMesh(
          hoodG,
          W - 2 * tCorp - 80,
          6,
          D - 95,
          W / 2,
          plinthH + 4,
          D / 2,
          materials.darkSteelMaterial,
          { trackSelectionEdge: false }
        );
        const ductH = Math.max(120, carcassH - hoodElev - tCorp * 2);
        const ductGeo = new THREE.CylinderGeometry(75, 75, ductH, 20);
        disposableGeometries.push(ductGeo);
        const ductMesh = new THREE.Mesh(ductGeo, materials.aluminiumMaterial);
        ductMesh.position.set(W / 2, plinthH + hoodElev + tCorp + ductH / 2, D * 0.44);
        ductMesh.userData = { moduleId: mod.id };
        hoodG.add(ductMesh);

        if (W >= 600) {
          buildShelvesInSpan(tCorp, W / 2 - 90, plinthH + hoodElev + 160, carcassMaxTopY - tCorp, 2);
          buildShelvesInSpan(W / 2 + 90, W - tCorp, plinthH + hoodElev + 160, carcassMaxTopY - tCorp, 2);
        }

        buildDoorRow(frontX0, frontX1, frontBottomY, frontTopY, mod.doorCount || (W >= 700 ? 2 : 1), false);
        break;
      }

      case 'WALL_DISH_DRYER': {
        const rackG = new THREE.Group();
        rootGroup.add(rackG);
        interiorHighlightNodes.push(rackG);

        const innerW = W - 2 * tCorp - 8;
        const rackD = Math.max(180, D - hdfSetbackZ - 46);
        const rackZ = hdfSetbackZ + 22 + rackD / 2;
        const tier1Y = plinthH + 110;
        const tier2Y = plinthH + Math.min(carcassH * 0.56, 360);

        addBoxMesh(rackG, innerW, 8, rackD, W / 2, plinthH + 42, rackZ, materials.aluminiumMaterial, {
          trackSelectionEdge: false,
        });
        for (const ty of [tier1Y, tier2Y]) {
          addBoxMesh(rackG, innerW, 10, 10, W / 2, ty, rackZ - rackD / 2 + 12, materials.chromeRodMaterial, {
            trackSelectionEdge: false,
          });
          addBoxMesh(rackG, innerW, 10, 10, W / 2, ty, rackZ + rackD / 2 - 12, materials.chromeRodMaterial, {
            trackSelectionEdge: false,
          });
          const ribCount = Math.min(18, Math.max(6, Math.floor(innerW / 38)));
          for (let ri = 0; ri < ribCount; ri++) {
            const rx = W / 2 - innerW / 2 + 16 + (ri / Math.max(1, ribCount - 1)) * (innerW - 32);
            addBoxMesh(rackG, 4, 4, rackD - 20, rx, ty, rackZ, materials.chromeRodMaterial, {
              trackSelectionEdge: false,
            });
          }
        }
        registerExplodable(rackG, new THREE.Vector3(0, 0, 95), 'SHELF', `${mod.code}-OCIEKARKA`);

        buildDoorRow(frontX0, frontX1, frontBottomY, frontTopY, mod.doorCount || (W >= 700 ? 2 : 1), false);
        break;
      }

      case 'WALL_VITRINE_GLASS': {
        const nShelves = Math.max(1, Math.min(4, mod.shelfCount || 2));
        const innerW = W - 2 * tCorp - 4;
        const shelfD = Math.max(120, D - hdfSetbackZ - 32);
        for (let si = 1; si <= nShelves; si++) {
          const sy = plinthH + tCorp + ((carcassH - 2 * tCorp) * si) / (nShelves + 1);
          const sg = new THREE.Group();
          rootGroup.add(sg);
          addBoxMesh(
            sg,
            innerW,
            6,
            shelfD,
            W / 2,
            sy,
            hdfSetbackZ + shelfD / 2,
            materials.temperedShelfGlassMaterial,
            { trackSelectionEdge: false }
          );
          interiorHighlightNodes.push(sg);
          registerExplodable(sg, new THREE.Vector3(0, 0, 65 + si * 18), 'SHELF', `${mod.code}-SZKLO-${si}`);
        }
        buildDoorRow(frontX0, frontX1, frontBottomY, frontTopY, mod.doorCount || (W >= 750 ? 2 : 1), false);
        break;
      }

      case 'WALL_MEZZANINE':
      case 'WALL_FLAP_SINGLE': {
        buildShelvesInSpan(tCorp, W - tCorp, plinthH + tCorp, carcassMaxTopY - tCorp, mod.shelfCount);
        const flapW = frontX1 - frontX0;
        const flapH = frontTopY - frontBottomY;
        const animKey = `${mod.id}::flap-hk-0`;

        const flapHolder = new THREE.Group();
        rootGroup.add(flapHolder);
        frontsNodes.push(flapHolder);

        const pivot = new THREE.Group();
        pivot.position.set(W / 2, frontTopY, D + 1.5);
        flapHolder.add(pivot);

        addBoxMesh(pivot, flapW, flapH, tFront, 0, -flapH / 2, tFront / 2, frontMat, {
          animKey,
          isFront: true,
        });
        addBelVisoMillingDetails(pivot, 0, -flapH, flapW, flapH, tFront, animKey, true);
        addHandleOnDoor(pivot, 0, -flapH + 40, tFront, true, 196, animKey);

        registerExplodable(flapHolder, new THREE.Vector3(0, 45, 200), 'FRONT', `${mod.code}-KL1`);

        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'FLAP_SINGLE',
          currentProgress: 0,
          applyProgress: (p) => {
            pivot.rotation.x = -p * ((84 * Math.PI) / 180);
          },
        });
        break;
      }

      case 'WALL_FLAP_BIFOLD': {
        // Aventos HF 2-part bi-fold horizontal flap!
        buildShelvesInSpan(tCorp, W - tCorp, plinthH + tCorp, carcassMaxTopY - tCorp, mod.shelfCount);
        const flapW = frontX1 - frontX0;
        const totalFlapH = frontTopY - frontBottomY;
        const leafUpperH = (totalFlapH - gaps.gapHorizontalMm) * 0.5;
        const leafLowerH = totalFlapH - gaps.gapHorizontalMm - leafUpperH;
        const animKey = `${mod.id}::flap-hf-0`;

        const flapHolder = new THREE.Group();
        rootGroup.add(flapHolder);
        frontsNodes.push(flapHolder);

        const upperPivot = new THREE.Group();
        upperPivot.position.set(W / 2, frontTopY, D + 1.5);
        flapHolder.add(upperPivot);

        addBoxMesh(
          upperPivot,
          flapW,
          leafUpperH,
          tFront,
          0,
          -leafUpperH / 2,
          tFront / 2,
          frontMat,
          { animKey, isFront: true }
        );
        if (frontMillingProfile !== 'BELVISO_JPULL') {
          addBelVisoMillingDetails(upperPivot, 0, -leafUpperH, flapW, leafUpperH, tFront, animKey, true);
        }

        const lowerPivot = new THREE.Group();
        lowerPivot.position.set(0, -leafUpperH - gaps.gapHorizontalMm, 0);
        upperPivot.add(lowerPivot);

        addBoxMesh(
          lowerPivot,
          flapW,
          leafLowerH,
          tFront,
          0,
          -leafLowerH / 2,
          tFront / 2,
          frontMat,
          { animKey, isFront: true }
        );
        addBelVisoMillingDetails(lowerPivot, 0, -leafLowerH, flapW, leafLowerH, tFront, animKey, true);
        addHandleOnDoor(lowerPivot, 0, -leafLowerH + 38, tFront, true, 196, animKey);

        registerExplodable(
          flapHolder,
          new THREE.Vector3(0, 55, 220),
          'FRONT',
          `${mod.code}-KL-G/D`
        );

        animatedControllers.set(animKey, {
          key: animKey,
          moduleId: mod.id,
          kind: 'FLAP_BIFOLD',
          currentProgress: 0,
          applyProgress: (p) => {
            upperPivot.rotation.x = -p * ((86 * Math.PI) / 180);
            lowerPivot.rotation.x = p * ((148 * Math.PI) / 180);
          },
        });
        break;
      }

      case 'TALL_FRIDGE': {
        const bottomDoorH = Math.min(carcassH * 0.48, mod.fridgeBottomFrontHeightMm ?? 716);
        const splitY = frontBottomY + bottomDoorH;
        const upperDoorBottomY = splitY + gaps.gapHorizontalMm;

        // Internal divider shelf between freezer & fridge + top compartment shelf
        const divG = new THREE.Group();
        rootGroup.add(divG);
        addBoxMesh(
          divG,
          W - 2 * tCorp,
          tCorp,
          D - 45,
          W / 2,
          splitY + gaps.gapHorizontalMm / 2,
          (D - 45) / 2,
          corpusMatHorizontal
        );
        if (carcassMaxTopY - splitY > 1250) {
          addBoxMesh(
            divG,
            W - 2 * tCorp,
            tCorp,
            D - 45,
            W / 2,
            carcassMaxTopY - 260,
            (D - 45) / 2,
            corpusMatHorizontal
          );
        }
        interiorHighlightNodes.push(divG);
        registerExplodable(divG, new THREE.Vector3(0, 0, 75), 'SHELF', `${mod.code}-W-SR`);

        const side: 'LEFT' | 'RIGHT' = mod.hingeSide === 'RIGHT' ? 'RIGHT' : 'LEFT';
        buildHingedDoorLeaf(frontX0, frontX1, frontBottomY, splitY, side, 0, false, 'F-DOL');
        buildHingedDoorLeaf(frontX0, frontX1, upperDoorBottomY, frontTopY, side, 1, false, 'F-GORA');
        break;
      }

      case 'TALL_OVEN_MICRO': {
        const lowerZoneH = Math.min(720, carcassH * 0.34);
        const ovenH = mod.ovenHeightMm ?? 595;
        const microH = mod.microwaveHeightMm ?? 380;

        const ovenBotY = plinthH + lowerZoneH;
        const microBotY = ovenBotY + ovenH + tCorp;
        const upperDoorBotY = microBotY + microH + tCorp;

        // Horizontal appliance shelves
        const shG = new THREE.Group();
        rootGroup.add(shG);
        for (const sy of [ovenBotY - tCorp / 2, microBotY - tCorp / 2, upperDoorBotY - tCorp / 2]) {
          if (sy < carcassMaxTopY - 60) {
            addBoxMesh(
              shG,
              W - 2 * tCorp,
              tCorp,
              D - hdfSetbackZ - 8,
              W / 2,
              sy,
              hdfSetbackZ + (D - hdfSetbackZ - 8) / 2,
              corpusMatHorizontal
            );
          }
        }
        registerExplodable(shG, new THREE.Vector3(0, 0, 70), 'SHELF', `${mod.code}-W-AGD`);

        // Lower drawers
        const dCount = mod.drawers?.count ?? 2;
        const dAvailH = ovenBotY - tCorp - frontBottomY - gaps.gapHorizontalMm;
        const dHeights = computeDrawerHeights(dAvailH, dCount, gaps.gapHorizontalMm);
        let curDY = frontBottomY;
        for (let i = 0; i < dHeights.length; i++) {
          buildDrawerUnit(0, W, curDY, dHeights[i], i, false);
          curDY += dHeights[i] + gaps.gapHorizontalMm;
        }

        // Built-in Oven + Microwave Facades
        const agdG = new THREE.Group();
        rootGroup.add(agdG);
        addBoxMesh(
          agdG,
          W - 8,
          ovenH - 4,
          tFront + 4,
          W / 2,
          ovenBotY + ovenH / 2,
          D + tFront / 2,
          materials.applianceGlassMaterial,
          { trackSelectionEdge: false }
        );
        addBoxMesh(
          agdG,
          W - 88,
          12,
          28,
          W / 2,
          ovenBotY + ovenH - 85,
          D + tFront + 15,
          materials.chromeRodMaterial,
          { trackSelectionEdge: false }
        );
        if (microBotY + microH <= carcassMaxTopY) {
          addBoxMesh(
            agdG,
            W - 8,
            microH - 4,
            tFront + 4,
            W / 2,
            microBotY + microH / 2,
            D + tFront / 2,
            materials.applianceGlassMaterial,
            { trackSelectionEdge: false }
          );
          addBoxMesh(
            agdG,
            W - 10,
            52,
            tFront + 6,
            W / 2,
            microBotY + microH - 30,
            D + tFront / 2 + 1,
            materials.darkSteelMaterial,
            { trackSelectionEdge: false }
          );
        }

        // Upper cupboard hinged door
        if (frontTopY - upperDoorBotY > 120) {
          const side: 'LEFT' | 'RIGHT' = mod.hingeSide === 'RIGHT' ? 'RIGHT' : 'LEFT';
          buildHingedDoorLeaf(
            frontX0,
            frontX1,
            upperDoorBotY,
            frontTopY,
            side,
            0,
            false,
            'F-GORA'
          );
        }
        break;
      }

      case 'WARDROBE_HINGED':
      case 'WARDROBE_SLIDING':
      case 'WARDROBE_ATTIC_SLOPED': {
        const loftH =
          mod.kind === 'WARDROBE_HINGED' && (mod.topLoftHeightMm ?? 0) > 120
            ? Math.min(carcassH * 0.35, mod.topLoftHeightMm ?? 0)
            : 0;
        const mainCeilingLocalY = carcassMaxTopY - loftH;

        // Top Loft Horizontal Partition Board if loftH > 0
        if (loftH > 0) {
          const loftDivG = new THREE.Group();
          rootGroup.add(loftDivG);
          const rearZ = evalBackSlopeRearLocalZ(mod, mainCeilingLocalY);
          const divD = Math.max(120, D - rearZ - 4);
          addBoxMesh(
            loftDivG,
            W - 2 * tCorp,
            tCorp,
            divD,
            W / 2,
            mainCeilingLocalY,
            rearZ + divD / 2,
            corpusMatHorizontal
          );
          registerExplodable(loftDivG, new THREE.Vector3(0, 65, 35), 'SHELF', `${mod.code}-PAWL`);
        }

        // Compute Wardrobe Interior Sections (dividers, shelves, hanging rods, internal drawers + hinge spacers!)
        const defaultSecCount =
          mod.kind === 'WARDROBE_SLIDING'
            ? mod.slidingSystem?.doorCount ?? 3
            : Math.max(1, Math.min(4, mod.doorCount || 2));
        const rawSections: WardrobeSectionSpec[] =
          mod.wardrobeSections && mod.wardrobeSections.length > 0
            ? mod.wardrobeSections
            : Array.from({ length: defaultSecCount }, (_, idx) => ({
                id: `auto-sec-${idx}`,
                shelfCount: idx % 2 === 0 ? 1 : mod.shelfCount || 4,
                hasHangingRod: idx % 2 === 0,
                internalDrawersCount: 0,
                hingeSpacerWidthMm: 30,
              }));

        const secN = rawSections.length;
        const availInnerW = W - 2 * tCorp - Math.max(0, secN - 1) * tCorp;
        const explicitSum = rawSections.reduce((s, sec) => s + (sec.widthMm ?? 0), 0);
        const unsetCount = rawSections.filter((sec) => !sec.widthMm).length;
        const fallbackEach =
          unsetCount > 0 ? Math.max(220, (availInnerW - explicitSum) / unsetCount) : availInnerW / secN;
        const rawWidths = rawSections.map((sec) => Math.max(180, sec.widthMm ?? fallbackEach));
        const rawTotal = rawWidths.reduce((a, b) => a + b, 0);
        const normWidths = rawWidths.map((w) => (w / Math.max(1, rawTotal)) * availInnerW);

        // Check if external knee-zone low drawers occupy Section 0 (for LEFT/BOTH) or Last Section (for RIGHT)
        const kneeDrawersCount =
          mod.kind === 'WARDROBE_ATTIC_SLOPED'
            ? Math.max(0, mod.atticSlope?.kneeZoneLowDrawersCount ?? 0)
            : 0;
        const kneeZoneTopLocalY =
          plinthH + Math.max(360, (mod.atticSlope?.kneeZoneHeightMm ?? 860) - plinthH);
        const kneeTargetSecIdx =
          mod.atticSlope?.sideSlopeMode === 'RIGHT' ? secN - 1 : 0;

        const isSlidingWardrobe =
          mod.kind === 'WARDROBE_SLIDING' || Boolean(mod.slidingSystem && mod.slidingSystem.doorCount >= 2);
        const slidingBrand = mod.slidingSystem?.systemBrand ?? 'STARKE_SLIM';
        const slidingTrackZoneDepth = isSlidingWardrobe
          ? Math.max(
              18,
              mod.slidingSystem?.trackZoneDepthMm ?? (slidingBrand === 'HETTICH_TOPLINE_L' ? 18 : 95)
            )
          : 0;
        const slidingInteriorSetback = isSlidingWardrobe ? slidingTrackZoneDepth + 4 : 26;

        let curSecX = tCorp;
        const sectionBounds: Array<{ x0: number; x1: number }> = [];

        for (let sIdx = 0; sIdx < secN; sIdx++) {
          const sec = rawSections[sIdx];
          const sw = normWidths[sIdx];
          const sx0 = curSecX;
          const sx1 = sx0 + sw;
          sectionBounds.push({ x0: sx0, x1: sx1 });

          // Vertical divider after section (recessed by trackZoneDepthMm behind sliding tracks!)
          if (sIdx < secN - 1) {
            const divX = sx1;
            const divTopY = evalSideSlopeLocalY(mod, divX + tCorp / 2, mainCeilingLocalY - (loftH > 0 ? tCorp / 2 : tCorp));
            buildVerticalSideOrDivider(
              divX,
              divTopY,
              plinthH + tCorp,
              Math.max(160, D - (isSlidingWardrobe ? slidingTrackZoneDepth + 4 : 14)),
              'DIVIDER',
              new THREE.Vector3((sIdx - (secN - 2) / 2) * 38, 0, 35),
              `${mod.code}-PRZ${sIdx + 1}`
            );
          }

          const secCeilY = Math.min(
            evalSideSlopeLocalY(mod, sx0, mainCeilingLocalY - tCorp),
            evalSideSlopeLocalY(mod, sx1, mainCeilingLocalY - tCorp)
          );

          let secFloorY = plinthH + tCorp;

          if (kneeDrawersCount > 0 && sIdx === kneeTargetSecIdx) {
            const capY = Math.min(secCeilY - 40, kneeZoneTopLocalY);
            const capRearZ = evalBackSlopeRearLocalZ(mod, capY);
            const capD = Math.max(120, D - capRearZ - 6);
            const capG = new THREE.Group();
            rootGroup.add(capG);
            addBoxMesh(
              capG,
              sw,
              tCorp,
              capD,
              (sx0 + sx1) / 2,
              capY,
              capRearZ + capD / 2,
              corpusMatHorizontal
            );
            registerExplodable(capG, new THREE.Vector3(0, 20, 50), 'SHELF', `${mod.code}-W-KOL`);

            const extOuterX0 = sIdx === 0 ? 0 : sx0 - tCorp / 2;
            const extOuterX1 = sIdx === secN - 1 ? W : sx1 + tCorp / 2;
            const dAvailH = capY - tCorp / 2 - frontBottomY - gaps.gapHorizontalMm;
            const dHeights = computeDrawerHeights(dAvailH, kneeDrawersCount, gaps.gapHorizontalMm);
            let dy = frontBottomY;
            for (let di = 0; di < dHeights.length; di++) {
              buildDrawerUnit(extOuterX0, extOuterX1, dy, dHeights[di], di, false, 0, 0, dAvailH);
              dy += dHeights[di] + gaps.gapHorizontalMm;
            }
            secFloorY = capY + tCorp / 2;
          } else if (sec.internalDrawersCount > 0) {
            const intCount = Math.min(5, sec.internalDrawersCount);
            const spacerW = Math.max(0, sec.hingeSpacerWidthMm ?? 30);
            const perDrawerH = 172;
            const stackH = intCount * perDrawerH + (intCount - 1) * 6;
            const intFrontClear = isSlidingWardrobe ? slidingTrackZoneDepth + 12 : 62;
            if (secCeilY - secFloorY > stackH + 140) {
              let iy = secFloorY + 8;
              for (let di = 0; di < intCount; di++) {
                buildDrawerUnit(
                  sx0,
                  sx1,
                  iy,
                  perDrawerH,
                  di,
                  true,
                  spacerW,
                  mod.hingeSide === 'SPLIT' ? spacerW : 0,
                  760,
                  intFrontClear
                );
                iy += perDrawerH + 6;
              }
              const covY = iy + tCorp / 2;
              const covRearZ = evalBackSlopeRearLocalZ(mod, covY);
              const frontDeduct = isSlidingWardrobe ? slidingTrackZoneDepth + 4 : 52;
              const covD = Math.max(120, D - covRearZ - frontDeduct);
              const covG = new THREE.Group();
              rootGroup.add(covG);
              addBoxMesh(
                covG,
                sw,
                tCorp,
                covD,
                (sx0 + sx1) / 2,
                covY,
                covRearZ + covD / 2,
                corpusMatHorizontal
              );
              registerExplodable(
                covG,
                new THREE.Vector3(0, 0, 65),
                'SHELF',
                `${mod.code}-BLAT-KONT`
              );
              secFloorY = covY + tCorp / 2;
            }
          }

          // Hanging rod + top hat shelf vs regular shelf stack (recessed by slidingTrackZoneDepth!)
          const frontSetback = slidingInteriorSetback;
          if (sec.hasHangingRod && secCeilY - secFloorY > 650) {
            const topShelves = Math.max(1, Math.min(2, sec.shelfCount));
            const rodZoneTopY = secCeilY - topShelves * 310;
            if (rodZoneTopY > secFloorY + 480) {
              buildShelvesInSpan(sx0, sx1, rodZoneTopY, secCeilY, topShelves, frontSetback);
            }
            const rodY = Math.min(secCeilY - 90, Math.max(secFloorY + 420, rodZoneTopY - 75));
            const rodZ = Math.max(evalBackSlopeRearLocalZ(mod, rodY) + 140, (D - frontSetback) * 0.54);
            if (rodZ < D - frontSetback - 40) {
              const rodG = new THREE.Group();
              rootGroup.add(rodG);
              const rodGeo = new THREE.CylinderGeometry(13, 13, sw - 4, 16);
              rodGeo.rotateZ(Math.PI / 2);
              disposableGeometries.push(rodGeo);
              const rodMesh = new THREE.Mesh(rodGeo, materials.chromeRodMaterial);
              rodMesh.scale.set(1, 1.35, 0.72);
              rodMesh.position.set((sx0 + sx1) / 2, rodY, rodZ);
              rodMesh.userData = { moduleId: mod.id };
              rodG.add(rodMesh);
              interiorHighlightNodes.push(rodG);
              registerExplodable(rodG, new THREE.Vector3(0, 0, 95), 'SHELF', `${mod.code}-DRAZEK`);
            }
          } else if (sec.shelfCount > 0) {
            buildShelvesInSpan(sx0, sx1, secFloorY, secCeilY, sec.shelfCount, frontSetback);
          }

          curSecX = sx1 + tCorp;
        }

        // =====================================================================
        // WARDROBE FRONTS: SLIDING (Starke / Sevroll / TopLine L) vs HINGED vs ATTIC SLOPED
        // =====================================================================
        if (isSlidingWardrobe) {
          const sl = mod.slidingSystem ?? {
            doorCount: Math.max(2, mod.doorCount || 2),
            handleOverlapWidthMm: 28,
            trackHeightDeductionMm: 40,
            stileWidthDeductionMm: 36,
            muntinGapMm: 8,
            fields: [{ id: 'f1', heightRatio: 1, materialType: 'BOARD_18' as const, decorId: mod.frontDecorId }],
          };

          const innerOpenW = W - 2 * tCorp;
          const innerOpenH = mainCeilingLocalY - plinthH - 2 * tCorp;
          const trackBaseY = plinthH + tCorp;
          const trackTopY = mainCeilingLocalY - tCorp;
          const trackDepthMm = Math.min(84, Math.max(40, slidingTrackZoneDepth - 8));
          const trackCenterZ = D - trackDepthMm / 2 - 4;
          const hasSoftClose = sl.softCloseDampers !== false;

          // Dual-channel Top Guide Track & Dual-ridge Bottom Floor Track (Szyna górna i dolna)
          const tracksGroup = new THREE.Group();
          rootGroup.add(tracksGroup);
          addBoxMesh(tracksGroup, innerOpenW, 42, trackDepthMm, W / 2, trackTopY - 21, trackCenterZ, materials.aluminiumMaterial);
          addBoxMesh(tracksGroup, innerOpenW, 8, 8, W / 2, trackTopY - 40, trackCenterZ - 20, materials.darkSteelMaterial, {
            trackSelectionEdge: false,
          });
          addBoxMesh(tracksGroup, innerOpenW, 8, 8, W / 2, trackTopY - 40, trackCenterZ + 20, materials.darkSteelMaterial, {
            trackSelectionEdge: false,
          });
          addBoxMesh(tracksGroup, innerOpenW, 12, trackDepthMm - 2, W / 2, trackBaseY + 6, trackCenterZ, materials.aluminiumMaterial);
          addBoxMesh(tracksGroup, innerOpenW, 7, 5, W / 2, trackBaseY + 14, trackCenterZ - 18, materials.chromeRodMaterial, {
            trackSelectionEdge: false,
          });
          addBoxMesh(tracksGroup, innerOpenW, 7, 5, W / 2, trackBaseY + 14, trackCenterZ + 18, materials.chromeRodMaterial, {
            trackSelectionEdge: false,
          });
          registerExplodable(tracksGroup, new THREE.Vector3(0, 0, 120), 'SLIDING', `${mod.code}-TOR`);

          const nDoors = Math.max(2, Math.min(5, sl.doorCount));
          const overlap = sl.handleOverlapWidthMm ?? 28;
          const leafW = (innerOpenW + (nDoors - 1) * overlap) / nDoors;
          const leafH = Math.max(200, innerOpenH - (sl.trackHeightDeductionMm ?? 40));
          const stileW = Math.max(22, overlap);

          const fields =
            sl.fields && sl.fields.length > 0
              ? sl.fields
              : [{ id: 'def', heightRatio: 1, materialType: 'BOARD_18' as const, decorId: mod.frontDecorId }];
          const ratioSum = fields.reduce((acc, f) => acc + Math.max(0.05, f.heightRatio), 0);

          for (let dIdx = 0; dIdx < nDoors; dIdx++) {
            const animKey = `${mod.id}::sliding-${dIdx}`;
            const baseLeftX = tCorp + dIdx * (leafW - overlap);
            const trackOffsetZ = dIdx % 2 === 0 ? trackCenterZ + 18 : trackCenterZ - 18;

            const wingHolder = new THREE.Group();
            rootGroup.add(wingHolder);
            frontsNodes.push(wingHolder);

            const wingSlide = new THREE.Group();
            wingSlide.position.set(baseLeftX, trackBaseY + 16, trackOffsetZ);
            wingHolder.add(wingSlide);

            // Bottom roller carriages (wózki jezdne łożyskowane) & top guide rollers + soft-close dampers!
            const carriageXs = [stileW + 55, leafW - stileW - 55];
            for (const cx of carriageXs) {
              addBoxMesh(wingSlide, 54, 18, 16, cx, 4, 0, materials.darkSteelMaterial, {
                animKey,
                trackSelectionEdge: false,
              });
              const wheelGeo = new THREE.CylinderGeometry(11, 11, 6, 14);
              wheelGeo.rotateX(Math.PI / 2);
              disposableGeometries.push(wheelGeo);
              const wheelMesh = new THREE.Mesh(wheelGeo, materials.chromeRodMaterial);
              wheelMesh.position.set(cx, -2, 0);
              wingSlide.add(wheelMesh);

              addBoxMesh(wingSlide, 46, 20, 18, cx, leafH + 4, 0, materials.darkSteelMaterial, {
                animKey,
                trackSelectionEdge: false,
              });
            }
            if (hasSoftClose) {
              addBoxMesh(
                wingSlide,
                145,
                18,
                18,
                leafW * 0.5,
                leafH + 5,
                0,
                materials.golaProfileMaterial,
                { animKey, trackSelectionEdge: false }
              );
            }

            addBoxMesh(
              wingSlide,
              stileW,
              leafH,
              32,
              stileW / 2,
              leafH / 2,
              0,
              materials.aluminiumMaterial,
              { animKey, isFront: true }
            );
            addBoxMesh(
              wingSlide,
              stileW,
              leafH,
              32,
              leafW - stileW / 2,
              leafH / 2,
              0,
              materials.aluminiumMaterial,
              { animKey, isFront: true }
            );
            addBoxMesh(
              wingSlide,
              leafW - 2 * stileW,
              24,
              26,
              leafW / 2,
              12,
              0,
              materials.aluminiumMaterial,
              { animKey, isFront: true, trackSelectionEdge: false }
            );
            addBoxMesh(
              wingSlide,
              leafW - 2 * stileW,
              34,
              26,
              leafW / 2,
              leafH - 17,
              0,
              materials.aluminiumMaterial,
              { animKey, isFront: true, trackSelectionEdge: false }
            );

            const fillW = Math.max(80, leafW - 2 * stileW + 8);
            const muntinH = Math.max(8, sl.muntinGapMm || 10);
            const usableFillH = leafH - 58 - (fields.length - 1) * muntinH;
            let curFieldY = 34;

            for (let fIdx = 0; fIdx < fields.length; fIdx++) {
              const field = fields[fIdx];
              const fh = (Math.max(0.05, field.heightRatio) / ratioSum) * usableFillH;
              const isMirrorOrGlass =
                field.materialType === 'MIRROR_4' || field.materialType === 'LACOBEL_4';
              const fThick = isMirrorOrGlass ? 6 : field.materialType === 'BOARD_10' ? 10 : 18;
              const fMat = materials.getBoardMaterial(
                field.decorId,
                isMirrorOrGlass ? 'NONE' : mod.grainMode
              );

              addBoxMesh(
                wingSlide,
                fillW,
                fh,
                fThick,
                leafW / 2,
                curFieldY + fh / 2,
                0,
                fMat,
                { animKey, isFront: true, trackSelectionEdge: false }
              );
              curFieldY += fh;

              if (fIdx < fields.length - 1) {
                addBoxMesh(
                  wingSlide,
                  leafW - 2 * stileW + 4,
                  muntinH + 6,
                  26,
                  leafW / 2,
                  curFieldY + muntinH / 2,
                  0,
                  materials.aluminiumMaterial,
                  { animKey, isFront: true, trackSelectionEdge: false }
                );
                curFieldY += muntinH;
              }
            }

            registerExplodable(
              wingHolder,
              new THREE.Vector3((dIdx - (nDoors - 1) / 2) * 55, 0, 195 + (dIdx % 2) * 55),
              'SLIDING',
              `${mod.code}-SKR${dIdx + 1}`
            );

            const minLeftX = tCorp;
            const maxLeftX = W - tCorp - leafW;
            let slideDeltaX = 0;
            if (dIdx === 0) {
              slideDeltaX = Math.min(maxLeftX - baseLeftX, leafW - overlap);
            } else if (dIdx === nDoors - 1) {
              slideDeltaX = -Math.min(baseLeftX - minLeftX, leafW - overlap);
            } else {
              slideDeltaX =
                dIdx % 2 === 1
                  ? Math.min(maxLeftX - baseLeftX, (leafW - overlap) * 0.75)
                  : -Math.min(baseLeftX - minLeftX, (leafW - overlap) * 0.75);
            }

            animatedControllers.set(animKey, {
              key: animKey,
              moduleId: mod.id,
              kind: 'SLIDING_DOOR',
              currentProgress: 0,
              applyProgress: (p) => {
                wingSlide.position.x = baseLeftX + p * slideDeltaX;
              },
            });
          }
        } else {
          // Hinged doors (standard WARDROBE_HINGED + WARDROBE_ATTIC_SLOPED trapezoidal/sloped doors!)
          const nDoors = Math.max(1, Math.min(6, mod.doorCount || secN));
          const spanTotal = frontX1 - frontX0;
          const doorLeafW = (spanTotal - gaps.gapVerticalMm * (nDoors - 1)) / nDoors;
          const mainTopLimit = mainCeilingLocalY - gaps.marginTopMm;

          for (let i = 0; i < nDoors; i++) {
            const dx0 = frontX0 + i * (doorLeafW + gaps.gapVerticalMm);
            const dx1 = dx0 + doorLeafW;

            // Check if this door sits above the external knee-zone drawers
            let doorYBot = frontBottomY;
            if (kneeDrawersCount > 0 && sectionBounds[kneeTargetSecIdx]) {
              const kb = sectionBounds[kneeTargetSecIdx];
              const doorMidX = (dx0 + dx1) / 2;
              if (doorMidX >= kb.x0 - tCorp && doorMidX <= kb.x1 + tCorp) {
                doorYBot = kneeZoneTopLocalY + tCorp / 2 + gaps.gapHorizontalMm / 2;
              }
            }

            const maxAtDoor = Math.max(
              evalSideSlopeLocalY(mod, dx0, carcassMaxTopY),
              evalSideSlopeLocalY(mod, dx1, carcassMaxTopY)
            );
            if (maxAtDoor - doorYBot < 90) continue;

            let side: 'LEFT' | 'RIGHT';
            if (mod.hingeSide === 'LEFT') side = 'LEFT';
            else if (mod.hingeSide === 'RIGHT') side = 'RIGHT';
            else side = i % 2 === 0 ? 'LEFT' : 'RIGHT';

            buildHingedDoorLeaf(
              dx0,
              dx1,
              doorYBot,
              mainTopLimit,
              side,
              i,
              hasSideSlope,
              `F${i + 1}`
            );
          }

          // Top Loft Doors (Pawlacz górny) if loftH > 0
          if (loftH > 0) {
            const loftBotY = mainCeilingLocalY + gaps.gapHorizontalMm / 2;
            const loftTopY = carcassMaxTopY - gaps.marginTopMm;
            if (loftTopY - loftBotY > 80) {
              buildDoorRow(frontX0, frontX1, loftBotY, loftTopY, nDoors, false, 'PAWL-F');
            }
          }
        }
        break;
      }
    }

    moduleRecords.set(mod.id, {
      module: mod,
      rootGroup,
      frontsNodes,
      interiorHighlightNodes,
      selectionEdgeLines,
    });
  }

  return {
    group,
    moduleRecords,
    animatedControllers,
    hingedDoorSweeps,
    explodableParts,
    dispose: () => {
      for (const g of disposableGeometries) {
        g.dispose();
      }
      disposableGeometries.length = 0;
    },
  };
}
