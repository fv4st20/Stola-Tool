import * as THREE from 'three';
import type {
  CabinetModule,
  CooktopKind,
  KitchenCountertopConfig,
  StolarzProject,
} from '../../types/domain';
import type { MaterialLibrary3D } from './MaterialLibrary3D';

export interface ModuleWorldPlacement {
  originX: number;
  originY: number;
  originZ: number;
  rotYRad: number;
}

export function getVisibleModules(project: StolarzProject): CabinetModule[] {
  if (project.activeZoneFilter === 'ALL') {
    return project.modules;
  }
  const filtered = project.modules.filter((m) => m.zone === project.activeZoneFilter);
  return filtered.length > 0 ? filtered : project.modules;
}

/**
 * Computes world-space origin and Y-rotation for a CabinetModule in millimeters.
 * Local module space:
 *  x in [0, widthMm], y in [0, totalLocalHeight], z in [0, depthMm] (front faces +z).
 */
export function getModuleWorldPlacement(mod: CabinetModule): ModuleWorldPlacement {
  const originY = mod.yMm || 0;
  if (mod.rotationDeg === 90) {
    // Left return wall: back along X = mod.xMm, front faces +X, spans Z in [zMm, zMm + widthMm]
    return {
      originX: mod.xMm,
      originY,
      originZ: mod.zMm + mod.widthMm,
      rotYRad: Math.PI / 2,
    };
  }
  if (mod.rotationDeg === -90) {
    // Right return wall / peninsula: spans X in [xMm, xMm + depthMm], Z in [zMm, zMm + widthMm], front faces -X
    return {
      originX: mod.xMm + mod.depthMm,
      originY,
      originZ: mod.zMm,
      rotYRad: -Math.PI / 2,
    };
  }
  return {
    originX: mod.xMm,
    originY,
    originZ: mod.zMm,
    rotYRad: 0,
  };
}

export function localToWorldPoint(
  mod: CabinetModule,
  lx: number,
  ly: number,
  lz: number
): THREE.Vector3 {
  const p = getModuleWorldPlacement(mod);
  const cos = Math.cos(p.rotYRad);
  const sin = Math.sin(p.rotYRad);
  return new THREE.Vector3(
    p.originX + lx * cos + lz * sin,
    p.originY + ly,
    p.originZ - lx * sin + lz * cos
  );
}

/**
 * Total vertical envelope of a module in local Y (from 0 at floor/mount base).
 * Kitchen standing units add plinthHeightMm below corpus heightMm; wardrobes include plinth within heightMm.
 */
export function getModuleTotalLocalHeightMm(mod: CabinetModule): number {
  if (mod.zone === 'KITCHEN') {
    const isStanding = (mod.yMm || 0) <= 10 && !mod.kind.startsWith('WALL_');
    const plinth = isStanding ? Math.max(0, mod.trims?.plinthHeightMm ?? 0) : 0;
    return plinth + mod.heightMm;
  }
  return mod.heightMm;
}

export function getModuleCorpusBottomLocalYMm(mod: CabinetModule): number {
  if (mod.zone === 'KITCHEN') {
    const isStanding = (mod.yMm || 0) <= 10 && !mod.kind.startsWith('WALL_');
    return isStanding ? Math.max(0, mod.trims?.plinthHeightMm ?? 0) : 0;
  }
  return Math.max(0, mod.trims?.plinthHeightMm ?? 0);
}

/**
 * Evaluates local top roof height Y (measured from local y=0 of the module) at local X in [0, widthMm].
 */
export function evalSideSlopeLocalY(
  mod: CabinetModule,
  localX: number,
  overridePeakY?: number
): number {
  const peakY = overridePeakY ?? getModuleTotalLocalHeightMm(mod);
  const slope = mod.atticSlope;
  if (!slope || slope.sideSlopeMode === 'NONE') {
    return peakY;
  }

  const w = Math.max(1, mod.widthMm);
  const clampedX = Math.max(0, Math.min(w, localX));
  let y = peakY;

  if (slope.sideSlopeMode === 'LEFT' || slope.sideSlopeMode === 'BOTH') {
    const kneeL = Math.min(peakY, Math.max(120, slope.leftKneeHeightMm));
    const runL = Math.max(1, slope.leftSlopeRunMm);
    if (clampedX < runL) {
      const t = clampedX / runL;
      y = Math.min(y, kneeL + (peakY - kneeL) * t);
    }
  }

  if (slope.sideSlopeMode === 'RIGHT' || slope.sideSlopeMode === 'BOTH') {
    const kneeR = Math.min(peakY, Math.max(120, slope.rightKneeHeightMm));
    const runR = Math.max(1, slope.rightSlopeRunMm);
    const distFromRight = w - clampedX;
    if (distFromRight < runR) {
      const t = distFromRight / runR;
      y = Math.min(y, kneeR + (peakY - kneeR) * t);
    }
  }

  return y;
}

/**
 * Returns sorted local X breakpoints (kink vertices) inside (x0, x1) where side slope meets flat ridge.
 */
export function getSideSlopeBreakpointsInRange(
  mod: CabinetModule,
  x0: number,
  x1: number
): number[] {
  const slope = mod.atticSlope;
  if (!slope || slope.sideSlopeMode === 'NONE') return [];
  const candidates: number[] = [];
  if (slope.sideSlopeMode === 'LEFT' || slope.sideSlopeMode === 'BOTH') {
    candidates.push(slope.leftSlopeRunMm);
  }
  if (slope.sideSlopeMode === 'RIGHT' || slope.sideSlopeMode === 'BOTH') {
    candidates.push(mod.widthMm - slope.rightSlopeRunMm);
  }
  if (slope.sideSlopeMode === 'BOTH') {
    // Also check potential gable apex if left and right slopes intersect before flat ceiling
    const peakY = getModuleTotalLocalHeightMm(mod);
    const kL = slope.leftKneeHeightMm;
    const rL = Math.max(1, slope.leftSlopeRunMm);
    const kR = slope.rightKneeHeightMm;
    const rR = Math.max(1, slope.rightSlopeRunMm);
    const mL = (peakY - kL) / rL;
    const mR = (peakY - kR) / rR;
    if (mL + mR > 0.0001) {
      const xApex = (kR + mR * mod.widthMm - kL) / (mL + mR);
      if (xApex > 0 && xApex < mod.widthMm) {
        candidates.push(xApex);
      }
    }
  }
  return candidates
    .filter((x) => x > x0 + 0.5 && x < x1 - 0.5)
    .sort((a, b) => a - b);
}

/**
 * Evaluates local rear Z offset at height localY when hasBackSlope is active.
 * At localY <= backKneeHeightMm -> rear Z is 0.
 * Above backKneeHeightMm -> rear Z advances forward to (depthMm - topDepthMm) at peakY.
 */
export function evalBackSlopeRearLocalZ(mod: CabinetModule, localY: number): number {
  const slope = mod.atticSlope;
  if (!slope || !slope.hasBackSlope) return 0;

  const peakY = getModuleTotalLocalHeightMm(mod);
  const kneeY = Math.min(peakY - 40, Math.max(0, slope.backKneeHeightMm));
  if (localY <= kneeY) return 0;

  const maxSetbackZ = Math.max(0, mod.depthMm - Math.max(80, slope.topDepthMm));
  const t = Math.min(1, Math.max(0, (localY - kneeY) / Math.max(1, peakY - kneeY)));
  return maxSetbackZ * t;
}

/**
 * Evaluates the architectural room ceiling height Y (world mm) at (worldX, worldZ),
 * accounting for all sloped modules' roof planes extending into the room.
 */
export function evalRoomCeilingWorldY(
  project: StolarzProject,
  worldX: number,
  worldZ: number
): number {
  let ceilingY = project.roomHeightMm;
  const modules = getVisibleModules(project);

  for (const mod of modules) {
    const slope = mod.atticSlope;
    if (!slope) continue;
    const hasAnySlope = slope.sideSlopeMode !== 'NONE' || slope.hasBackSlope;
    if (!hasAnySlope) continue;

    // Transform world point back into module local X / Z when rotationDeg === 0 (or general)
    const p = getModuleWorldPlacement(mod);
    const cos = Math.cos(-p.rotYRad);
    const sin = Math.sin(-p.rotYRad);
    const dx = worldX - p.originX;
    const dz = worldZ - p.originZ;
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;

    // Apply sloped ceiling plane across the alcove/room band around this module
    if (lx >= -250 && lx <= mod.widthMm + 250 && lz >= -50) {
      const peakWorldY = p.originY + getModuleTotalLocalHeightMm(mod);

      if (slope.sideSlopeMode !== 'NONE') {
        const sideY = p.originY + evalSideSlopeLocalY(mod, lx);
        // Outside flat peak, allow up to roomHeightMm if peakWorldY == heightMm
        ceilingY = Math.min(ceilingY, sideY);
      }

      if (slope.hasBackSlope) {
        const kneeWorldY = p.originY + slope.backKneeHeightMm;
        const runBack = Math.max(1, mod.depthMm - slope.topDepthMm);
        const riseBack = Math.max(0, peakWorldY - kneeWorldY);
        const backPlaneY = kneeWorldY + (Math.max(0, lz) / runBack) * riseBack;
        ceilingY = Math.min(ceilingY, Math.max(kneeWorldY, backPlaneY));
      }
    }
  }

  return ceilingY;
}

export interface RoomBuildResult {
  group: THREE.Group;
  countertopGroup: THREE.Group;
  roofVisualGroup: THREE.Group;
  countertopHoldersByModuleId: Map<string, THREE.Group>;
  dispose: () => void;
}

/**
 * Builds the architectural room walls, calibrated millimeter floor grid,
 * continuous kitchen countertops (with sink & induction hob details),
 * and semi-transparent attic sloped roof planes + rafters.
 */
export function buildAtticSlopeRoom3D(
  project: StolarzProject,
  materials: MaterialLibrary3D
): RoomBuildResult {
  const group = new THREE.Group();
  group.name = 'AtticSlopeRoom3D';

  const countertopGroup = new THREE.Group();
  countertopGroup.name = 'KitchenCountertops3D';
  group.add(countertopGroup);

  const roofVisualGroup = new THREE.Group();
  roofVisualGroup.name = 'AtticRoofVisuals3D';
  group.add(roofVisualGroup);

  const countertopHoldersByModuleId = new Map<string, THREE.Group>();

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const modules = getVisibleModules(project);

  // Compute room bounds generous enough to always encompass all placed modules & fillers
  let minModX = 0;
  let maxModX = project.roomWidthMm;
  let maxModY = project.roomHeightMm;
  let maxModZ = project.roomDepthMm;
  for (const m of modules) {
    const lf = m.rotationDeg === 0 ? (m.trims?.leftFillerWidthMm ?? 0) : 0;
    const rf = m.rotationDeg === 0 ? (m.trims?.rightFillerWidthMm ?? 0) : 0;
    const c1 = localToWorldPoint(m, -lf, getModuleTotalLocalHeightMm(m), 0);
    const c2 = localToWorldPoint(m, m.widthMm + rf, getModuleTotalLocalHeightMm(m), m.depthMm);
    minModX = Math.min(minModX, c1.x, c2.x);
    maxModX = Math.max(maxModX, c1.x, c2.x);
    maxModY = Math.max(maxModY, c1.y + 40, c2.y + 40);
    maxModZ = Math.max(maxModZ, c1.z + 400, c2.z + 400);
  }
  for (const fx of project.fixtures ?? []) {
    const spanX = Math.abs(fx.rotationDeg) === 90 ? fx.depthMm : fx.widthMm;
    const spanZ = Math.abs(fx.rotationDeg) === 90 ? fx.widthMm : fx.depthMm;
    minModX = Math.min(minModX, fx.xMm);
    maxModX = Math.max(maxModX, fx.xMm + spanX);
    maxModY = Math.max(maxModY, (fx.yMm || 0) + fx.heightMm + 40);
    maxModZ = Math.max(maxModZ, fx.zMm + spanZ + 200);
  }

  const roomMinX = minModX;
  const roomW = Math.max(1600, maxModX);
  const roomH = Math.max(2000, maxModY);
  const roomD = Math.max(1600, maxModZ);

  // 1. Floor slab + calibrated 100mm / 500mm CAD grid
  const floorPad = 300;
  const totalSpanX = roomW - roomMinX;
  const floorGeo = new THREE.PlaneGeometry(totalSpanX + floorPad * 2, roomD + floorPad * 2);
  disposableGeometries.push(floorGeo);
  const floorMesh = new THREE.Mesh(floorGeo, materials.floorMaterial);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set((roomMinX + roomW) / 2, -1.5, roomD / 2);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const minorVerts: number[] = [];
  const majorVerts: number[] = [];

  const gridMinX = Math.floor((roomMinX - 200) / 100) * 100;
  const gridMaxX = Math.ceil((roomW + 200) / 100) * 100;
  const gridMinZ = 0;
  const gridMaxZ = Math.ceil((roomD + 200) / 100) * 100;

  for (let x = gridMinX; x <= gridMaxX; x += 100) {
    const target = x % 500 === 0 ? majorVerts : minorVerts;
    target.push(x, -0.6, gridMinZ, x, -0.6, gridMaxZ);
  }
  for (let z = gridMinZ; z <= gridMaxZ; z += 100) {
    const target = z % 500 === 0 ? majorVerts : minorVerts;
    target.push(gridMinX, -0.6, z, gridMaxX, -0.6, z);
  }

  if (minorVerts.length > 0) {
    const minorGeo = new THREE.BufferGeometry();
    minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorVerts, 3));
    disposableGeometries.push(minorGeo);
    const minorMat = new THREE.LineBasicMaterial({
      color: 0x1a1e28,
      transparent: true,
      opacity: 0.7,
    });
    disposableMaterials.push(minorMat);
    group.add(new THREE.LineSegments(minorGeo, minorMat));
  }

  if (majorVerts.length > 0) {
    const majorGeo = new THREE.BufferGeometry();
    majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorVerts, 3));
    disposableGeometries.push(majorGeo);
    const majorMat = new THREE.LineBasicMaterial({
      color: 0x283041,
      transparent: true,
      opacity: 0.9,
    });
    disposableMaterials.push(majorMat);
    group.add(new THREE.LineSegments(majorGeo, majorMat));
  }

  // 2. Architectural Room Walls (FrontSide inward -> automatically culled when orbiting behind walls!)
  const slopedMod = modules.find(
    (m) => m.atticSlope && (m.atticSlope.sideSlopeMode !== 'NONE' || m.atticSlope.hasBackSlope)
  );

  // Back wall polygon (adapts to side slope or back knee wall if present so it hugs the attic geometry)
  const backWallShape = new THREE.Shape();
  if (slopedMod && slopedMod.atticSlope) {
    const sp = slopedMod.atticSlope;
    if (sp.hasBackSlope) {
      const kneeY = Math.min(roomH, (slopedMod.yMm || 0) + sp.backKneeHeightMm);
      backWallShape.moveTo(roomMinX, 0);
      backWallShape.lineTo(roomW, 0);
      backWallShape.lineTo(roomW, kneeY);
      backWallShape.lineTo(roomMinX, kneeY);
      backWallShape.closePath();
    } else {
      backWallShape.moveTo(roomMinX, 0);
      backWallShape.lineTo(roomW, 0);
      const pts: Array<{ x: number; y: number }> = [];
      const steps = 24;
      for (let i = steps; i >= 0; i--) {
        const wx = roomMinX + ((roomW - roomMinX) * i) / steps;
        const wy = evalRoomCeilingWorldY(project, wx, 0);
        pts.push({ x: wx, y: wy });
      }
      for (const p of pts) {
        backWallShape.lineTo(p.x, p.y);
      }
      backWallShape.closePath();
    }
  } else {
    backWallShape.moveTo(roomMinX, 0);
    backWallShape.lineTo(roomW, 0);
    backWallShape.lineTo(roomW, roomH);
    backWallShape.lineTo(roomMinX, roomH);
    backWallShape.closePath();
  }

  const backWallGeo = new THREE.ShapeGeometry(backWallShape);
  disposableGeometries.push(backWallGeo);
  const backWallMesh = new THREE.Mesh(backWallGeo, materials.wallMaterial);
  backWallMesh.position.set(0, 0, -1);
  backWallMesh.receiveShadow = true;
  group.add(backWallMesh);

  // Left wall (X = 0, facing +X)
  const buildSideWallShape = (worldX: number): THREE.Shape => {
    const s = new THREE.Shape();
    // Shape X maps to -worldZ after rotating +PI/2 around Y; build directly in BufferGeometry for clarity
    return s;
  };
  void buildSideWallShape;

  const addSideWall = (worldX: number, facingRight: boolean) => {
    const zMax = roomD;
    const zSamples = 16;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= zSamples; i++) {
      const wz = (zMax * i) / zSamples;
      const topY = evalRoomCeilingWorldY(project, worldX, wz);
      positions.push(worldX, 0, wz);
      positions.push(worldX, topY, wz);
    }
    for (let i = 0; i < zSamples; i++) {
      const b0 = i * 2;
      const t0 = i * 2 + 1;
      const b1 = (i + 1) * 2;
      const t1 = (i + 1) * 2 + 1;
      if (facingRight) {
        // Normal +X
        indices.push(b0, t0, b1);
        indices.push(b1, t0, t1);
      } else {
        // Normal -X
        indices.push(b0, b1, t0);
        indices.push(b1, t1, t0);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    disposableGeometries.push(geo);

    const mesh = new THREE.Mesh(geo, materials.wallMaterial);
    mesh.receiveShadow = true;
    group.add(mesh);

    const edgeGeo = new THREE.EdgesGeometry(geo, 12);
    disposableGeometries.push(edgeGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x2d3548,
      transparent: true,
      opacity: 0.75,
    });
    disposableMaterials.push(edgeMat);
    group.add(new THREE.LineSegments(edgeGeo, edgeMat));
  };

  addSideWall(roomMinX - 1, true);
  // Add right alcove wall if wardrobe zone or right-rotated L-kitchen or sloped attic
  const needsRightWall =
    modules.some((m) => m.zone === 'WARDROBE' || m.rotationDeg === -90) || Boolean(slopedMod);
  if (needsRightWall) {
    addSideWall(roomW + 1, false);
  }

  // Back wall subtle architectural border
  const backEdgeGeo = new THREE.EdgesGeometry(backWallGeo, 15);
  disposableGeometries.push(backEdgeGeo);
  const backEdgeMat = new THREE.LineBasicMaterial({
    color: 0x2d3548,
    transparent: true,
    opacity: 0.8,
  });
  disposableMaterials.push(backEdgeMat);
  const backEdgeLines = new THREE.LineSegments(backEdgeGeo, backEdgeMat);
  backEdgeLines.position.set(0, 0, -0.5);
  group.add(backEdgeLines);

  // 3. Semi-transparent Attic Sloped Roof Planes & Rafter Section Lines
  for (const mod of modules) {
    const sp = mod.atticSlope;
    if (!sp) continue;
    if (sp.sideSlopeMode === 'NONE' && !sp.hasBackSlope) continue;

    const roofSpanZ = Math.min(roomD, Math.max(mod.depthMm + 850, 1450));
    const xStart = Math.max(roomMinX, mod.xMm - (mod.trims?.leftFillerWidthMm ?? 0));
    const xEnd = Math.min(roomW, mod.xMm + mod.widthMm + (mod.trims?.rightFillerWidthMm ?? 0));

    // Sample a clean 2D grid over (X, Z) to represent both side slopes, back slope, or compound attic roofs
    const nx = 24;
    const nz = 16;
    const verts: number[] = [];
    const uvs: number[] = [];
    const idxs: number[] = [];

    for (let iz = 0; iz <= nz; iz++) {
      const wz = mod.zMm + (roofSpanZ * iz) / nz;
      for (let ix = 0; ix <= nx; ix++) {
        const wx = xStart + ((xEnd - xStart) * ix) / nx;
        const wy = evalRoomCeilingWorldY(project, wx, wz);
        verts.push(wx, wy, wz);
        uvs.push(ix / nx, iz / nz);
      }
    }

    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = iz * (nx + 1) + ix;
        const b = a + 1;
        const c = a + (nx + 1);
        const d = c + 1;
        idxs.push(a, c, b);
        idxs.push(b, c, d);
      }
    }

    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roofGeo.setIndex(idxs);
    roofGeo.computeVertexNormals();
    disposableGeometries.push(roofGeo);

    const roofMesh = new THREE.Mesh(roofGeo, materials.roofPlaneMaterial);
    roofMesh.renderOrder = 3;
    roofVisualGroup.add(roofMesh);

    // Architectural rafter & section lines in amber/slate so roof pitch is unmistakable
    const rafterPositions: number[] = [];
    const rafterZSteps = [0, mod.depthMm, Math.min(roofSpanZ, mod.depthMm + 420), roofSpanZ];
    for (const rz of rafterZSteps) {
      const wz = mod.zMm + rz;
      for (let ix = 0; ix < nx; ix++) {
        const wx0 = xStart + ((xEnd - xStart) * ix) / nx;
        const wx1 = xStart + ((xEnd - xStart) * (ix + 1)) / nx;
        rafterPositions.push(
          wx0,
          evalRoomCeilingWorldY(project, wx0, wz),
          wz,
          wx1,
          evalRoomCeilingWorldY(project, wx1, wz),
          wz
        );
      }
    }
    // Longitudinal purlin lines along Z
    const purlinXs = [xStart, xEnd];
    if (sp.sideSlopeMode === 'LEFT' || sp.sideSlopeMode === 'BOTH') {
      purlinXs.push(mod.xMm + sp.leftSlopeRunMm);
    }
    if (sp.sideSlopeMode === 'RIGHT' || sp.sideSlopeMode === 'BOTH') {
      purlinXs.push(mod.xMm + mod.widthMm - sp.rightSlopeRunMm);
    }
    for (const px of purlinXs) {
      if (px < xStart - 1 || px > xEnd + 1) continue;
      for (let iz = 0; iz < nz; iz++) {
        const wz0 = mod.zMm + (roofSpanZ * iz) / nz;
        const wz1 = mod.zMm + (roofSpanZ * (iz + 1)) / nz;
        rafterPositions.push(
          px,
          evalRoomCeilingWorldY(project, px, wz0),
          wz0,
          px,
          evalRoomCeilingWorldY(project, px, wz1),
          wz1
        );
      }
    }

    const rafterGeo = new THREE.BufferGeometry();
    rafterGeo.setAttribute('position', new THREE.Float32BufferAttribute(rafterPositions, 3));
    disposableGeometries.push(rafterGeo);
    const rafterMat = new THREE.LineBasicMaterial({
      color: 0xe59934,
      transparent: true,
      opacity: 0.55,
    });
    disposableMaterials.push(rafterMat);
    roofVisualGroup.add(new THREE.LineSegments(rafterGeo, rafterMat));
  }

  // 4. Kitchen Countertop across BASE_* units (HPL 38mm & Compact HPL 12mm, 4 cooktops, sinks, CNC joints)
  const ctCfg = project.countertopConfig as
    | (KitchenCountertopConfig & {
        eurojointInsetMm?: number;
        jointDirection?: 'MAIN_THROUGH' | 'SIDE_THROUGH';
      })
    | undefined;
  const ctEnabled = ctCfg?.enabled !== false;
  const ctSpec = materials.getCountertopSpec(ctCfg?.materialId);
  const ctMat = ctCfg?.materialId
    ? materials.getCountertopMaterial(ctCfg.materialId)
    : materials.countertopMaterial;
  const ctThick = ctCfg
    ? ctSpec.thicknessMm
    : Math.max(12, project.kitchenCountertopThicknessMm || 38);
  const frontOverhang = Math.max(0, ctCfg?.frontOverhangMm ?? 32);
  const islandRearOverhang = Math.max(0, ctCfg?.islandBarOverhangMm ?? 220);
  const cornerJointMode = (ctCfg?.cornerJointMode ?? 'EUROJOINT_CNC') as
    | 'EUROJOINT_CNC'
    | 'MITER_45_CNC'
    | 'STRAIGHT_PROFILE';
  const eurojointInset = Math.max(5, ctCfg?.eurojointInsetMm ?? 10);
  const jointDirection = ctCfg?.jointDirection ?? 'MAIN_THROUGH';

  const cncSeamMat = new THREE.LineBasicMaterial({
    color: ctSpec.hexColor.toLowerCase() < '#444444' ? 0xc8cfd8 : 0x161920,
    transparent: true,
    opacity: 0.92,
  });
  const cncAccentMat = new THREE.LineBasicMaterial({
    color: 0xe59934,
    transparent: true,
    opacity: 0.85,
  });
  disposableMaterials.push(cncSeamMat, cncAccentMat);

  /**
   * Renders the 3D corner joint seam on an L-countertop junction:
   *  - EUROJOINT_CNC: stepped J-pocket seam (+10mm zamek postformingu) honoring MAIN_THROUGH vs SIDE_THROUGH
   *  - MITER_45_CNC: 45-degree diagonal miter seam from inner bullnose corner to outer wall corner
   *  - STRAIGHT_PROFILE: raised 3D anodized aluminium T/L joining profile bar
   */
  const addCornerJointSeamVisual = (
    holder: THREE.Object3D,
    topY: number,
    slabD: number,
    returnOnRight: boolean,
    wallX: number
  ) => {
    const dir = returnOnRight ? -1 : 1;
    const innerX = wallX + dir * slabD;
    const yTop = topY + ctThick + 1.0;
    const visualStep = Math.max(16, eurojointInset * 2.0);

    if (cornerJointMode === 'MITER_45_CNC') {
      const pts = [
        new THREE.Vector3(innerX, topY, slabD),
        new THREE.Vector3(innerX, yTop, slabD),
        new THREE.Vector3(wallX, yTop, 0),
      ];
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      disposableGeometries.push(g);
      holder.add(new THREE.Line(g, cncAccentMat));
      return;
    }

    if (cornerJointMode === 'STRAIGHT_PROFILE') {
      if (jointDirection !== 'SIDE_THROUGH') {
        const barLen = slabD;
        const barGeo = new THREE.BoxGeometry(barLen, ctThick + 2.5, 7);
        disposableGeometries.push(barGeo);
        const barMesh = new THREE.Mesh(barGeo, materials.aluminiumMaterial);
        barMesh.position.set(
          (wallX + innerX) / 2,
          topY + (ctThick + 2.5) / 2,
          slabD
        );
        holder.add(barMesh);
      } else {
        const barGeo = new THREE.BoxGeometry(7, ctThick + 2.5, slabD);
        disposableGeometries.push(barGeo);
        const barMesh = new THREE.Mesh(barGeo, materials.aluminiumMaterial);
        barMesh.position.set(innerX, topY + (ctThick + 2.5) / 2, slabD / 2);
        holder.add(barMesh);
      }
      return;
    }

    // Default: EUROJOINT_CNC stepped J-seam
    const pts: THREE.Vector3[] = [];
    if (jointDirection !== 'SIDE_THROUGH') {
      // MAIN_THROUGH: main slab runs to wallX; side return docks into main bullnose with J-step along -Z
      pts.push(
        new THREE.Vector3(innerX, topY, slabD),
        new THREE.Vector3(innerX, yTop, slabD),
        new THREE.Vector3(innerX, yTop, slabD - visualStep),
        new THREE.Vector3(wallX, yTop, slabD - visualStep)
      );
    } else {
      // SIDE_THROUGH: return slab runs back to Z=0; main slab docks into side bullnose with J-step toward wallX
      pts.push(
        new THREE.Vector3(innerX, topY, slabD),
        new THREE.Vector3(innerX, yTop, slabD),
        new THREE.Vector3(innerX - dir * visualStep, yTop, slabD),
        new THREE.Vector3(innerX - dir * visualStep, yTop, 0)
      );
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    disposableGeometries.push(g);
    holder.add(new THREE.Line(g, cncSeamMat));
  };

  const baseKitchenMods = ctEnabled
    ? modules.filter((m) => m.zone === 'KITCHEN' && m.kind.startsWith('BASE_'))
    : [];

  for (const mod of baseKitchenMods) {
    const modCtHolder = new THREE.Group();
    const placement = getModuleWorldPlacement(mod);
    modCtHolder.position.set(placement.originX, placement.originY, placement.originZ);
    modCtHolder.rotation.y = placement.rotYRad;

    const topBaseY = getModuleTotalLocalHeightMm(mod);
    const leftExtra = mod.trims?.leftFillerWidthMm ?? 0;
    const rightExtra = mod.trims?.rightFillerWidthMm ?? 0;
    const isIsland = mod.kind === 'BASE_ISLAND';
    const rearOverhang = isIsland ? islandRearOverhang : 0;
    const ctDepth = mod.depthMm + frontOverhang + rearOverhang;

    if (mod.kind === 'BASE_CORNER_L') {
      const secW = Math.max(mod.depthMm + 120, mod.secondaryWidthMm ?? mod.widthMm);
      const returnOnRight = mod.xMm > 120;
      const shape = new THREE.Shape();
      if (!returnOnRight) {
        shape.moveTo(-leftExtra, 0);
        shape.lineTo(mod.widthMm + rightExtra, 0);
        shape.lineTo(mod.widthMm + rightExtra, -ctDepth);
        shape.lineTo(ctDepth, -ctDepth);
        shape.lineTo(ctDepth, -secW);
        shape.lineTo(-leftExtra, -secW);
        shape.closePath();
      } else {
        shape.moveTo(-leftExtra, 0);
        shape.lineTo(mod.widthMm + rightExtra, 0);
        shape.lineTo(mod.widthMm + rightExtra, -secW);
        shape.lineTo(mod.widthMm - ctDepth, -secW);
        shape.lineTo(mod.widthMm - ctDepth, -ctDepth);
        shape.lineTo(-leftExtra, -ctDepth);
        shape.closePath();
      }
      const extGeo = new THREE.ExtrudeGeometry(shape, {
        depth: ctThick,
        bevelEnabled: false,
      });
      extGeo.rotateX(-Math.PI / 2);
      disposableGeometries.push(extGeo);
      const ctMesh = new THREE.Mesh(extGeo, ctMat);
      ctMesh.position.set(0, topBaseY, 0);
      ctMesh.castShadow = true;
      ctMesh.receiveShadow = true;
      modCtHolder.add(ctMesh);

      const ctEdges = new THREE.EdgesGeometry(extGeo, 20);
      disposableGeometries.push(ctEdges);
      const edgeSeg = new THREE.LineSegments(ctEdges, materials.edgeLineDefault);
      edgeSeg.position.copy(ctMesh.position);
      modCtHolder.add(edgeSeg);

      addCornerJointSeamVisual(
        modCtHolder,
        topBaseY,
        ctDepth,
        returnOnRight,
        returnOnRight ? mod.widthMm + rightExtra : -leftExtra
      );
    } else {
      const slabW = mod.widthMm + leftExtra + rightExtra;
      const slabGeo = new THREE.BoxGeometry(slabW, ctThick, ctDepth);
      disposableGeometries.push(slabGeo);
      const slabMesh = new THREE.Mesh(slabGeo, ctMat);
      // Micro Y bias (+/-0.15 mm) avoids coplanar z-fighting where L-return countertop meets main overhang
      const cornerOverlapBiasY =
        mod.rotationDeg !== 0 ? (jointDirection === 'SIDE_THROUGH' ? 0.15 : -0.15) : 0;
      slabMesh.position.set(
        -leftExtra + slabW / 2,
        topBaseY + ctThick / 2 + cornerOverlapBiasY,
        -rearOverhang + ctDepth / 2
      );
      slabMesh.castShadow = true;
      slabMesh.receiveShadow = true;
      modCtHolder.add(slabMesh);

      const slabEdges = new THREE.EdgesGeometry(slabGeo, 20);
      disposableGeometries.push(slabEdges);
      const edgeSeg = new THREE.LineSegments(slabEdges, materials.edgeLineDefault);
      edgeSeg.position.copy(slabMesh.position);
      modCtHolder.add(edgeSeg);

      // Render L-corner / open-plan peninsula CNC joint seam whenever a 0° base unit meets an adjacent 90° or -90° return unit
      const leftTouchingReturn =
        mod.rotationDeg === 0
          ? baseKitchenMods.find(
              (ret) =>
                ret.rotationDeg === 90 &&
                ret.xMm >= mod.xMm - 80 &&
                ret.xMm <= mod.xMm + mod.widthMm + 80 &&
                ret.zMm >= mod.zMm &&
                ret.zMm <= mod.zMm + mod.depthMm + 160
            )
          : undefined;
      const rightTouchingReturn =
        mod.rotationDeg === 0
          ? baseKitchenMods.find(
              (ret) =>
                ret.rotationDeg === -90 &&
                ret.xMm >= mod.xMm &&
                ret.xMm <= mod.xMm + mod.widthMm + 80 &&
                ret.zMm >= mod.zMm &&
                ret.zMm <= mod.zMm + mod.depthMm + 160
            )
          : undefined;

      if (leftTouchingReturn) {
        addCornerJointSeamVisual(
          modCtHolder,
          topBaseY,
          mod.depthMm + frontOverhang,
          false,
          -leftExtra
        );
      } else if (rightTouchingReturn) {
        addCornerJointSeamVisual(
          modCtHolder,
          topBaseY,
          mod.depthMm + frontOverhang,
          true,
          mod.widthMm + rightExtra
        );
      }

      // 4a. Sink Cutout & Mixer Tap (BASE_SINK or explicit sinkCutout)
      if ((mod.kind === 'BASE_SINK' || mod.sinkCutout) && mod.widthMm >= 400) {
        const sinkW = Math.min(mod.widthMm - 70, mod.sinkCutout?.widthMm ?? 540);
        const sinkD = Math.min(mod.depthMm - 110, mod.sinkCutout?.depthMm ?? 420);
        const isUndermount = mod.sinkCutout?.mountMode === 'UNDERMOUNT';
        const rimH = isUndermount ? 1.5 : 4;
        const rimGeo = new THREE.BoxGeometry(sinkW, rimH, sinkD);
        disposableGeometries.push(rimGeo);
        const rimMesh = new THREE.Mesh(
          rimGeo,
          isUndermount ? materials.golaProfileMaterial : materials.darkSteelMaterial
        );
        rimMesh.position.set(
          mod.widthMm / 2,
          topBaseY + ctThick + rimH / 2,
          mod.depthMm / 2 + 12
        );
        modCtHolder.add(rimMesh);

        // Minimalist L-spout faucet
        const spoutVGeo = new THREE.CylinderGeometry(9, 9, 210, 12);
        const spoutHGeo = new THREE.CylinderGeometry(8, 8, 150, 12);
        disposableGeometries.push(spoutVGeo, spoutHGeo);
        const spoutV = new THREE.Mesh(spoutVGeo, materials.chromeRodMaterial);
        spoutV.position.set(mod.widthMm / 2, topBaseY + ctThick + 105, 95);
        modCtHolder.add(spoutV);
        const spoutH = new THREE.Mesh(spoutHGeo, materials.chromeRodMaterial);
        spoutH.rotation.x = Math.PI / 2;
        spoutH.position.set(mod.widthMm / 2, topBaseY + ctThick + 205, 165);
        modCtHolder.add(spoutH);
      }

      // 4b. Cooktop (INDUCTION_60, INDUCTION_80, INDUCTION_90_EXTRACTOR, GAS_60_GLASS)
      const resolvedCooktopKind: CooktopKind =
        mod.cooktop?.kind ??
        (mod.kind === 'BASE_INDUCTION_DRAWERS'
          ? mod.widthMm >= 880
            ? 'INDUCTION_80'
            : mod.widthMm >= 760
              ? 'INDUCTION_80'
              : 'INDUCTION_60'
          : mod.kind === 'BASE_OVEN'
            ? 'INDUCTION_60'
            : 'NONE');

      if (resolvedCooktopKind !== 'NONE' && mod.widthMm >= 480) {
        const nominalW =
          resolvedCooktopKind === 'INDUCTION_90_EXTRACTOR'
            ? 880
            : resolvedCooktopKind === 'INDUCTION_80'
              ? 770
              : 580;
        const hobW = Math.min(mod.widthMm - 36, nominalW);
        const hobD = Math.min(mod.depthMm - 70, 510);
        const isFlush = mod.cooktop?.mountMode === 'FLUSH_RECESSED';
        const plateH = isFlush ? 1.4 : 5.2;
        const hobCenterZ = mod.depthMm / 2 + 12;

        const hobGeo = new THREE.BoxGeometry(hobW, plateH, hobD);
        disposableGeometries.push(hobGeo);
        const hobMesh = new THREE.Mesh(hobGeo, materials.applianceGlassMaterial);
        hobMesh.position.set(mod.widthMm / 2, topBaseY + ctThick + plateH / 2, hobCenterZ);
        modCtHolder.add(hobMesh);

        if (isFlush) {
          // Crisp micro-chamfer CNC flush border ring
          const flushPts = [
            new THREE.Vector3(mod.widthMm / 2 - hobW / 2 - 2, topBaseY + ctThick + 0.8, hobCenterZ - hobD / 2 - 2),
            new THREE.Vector3(mod.widthMm / 2 + hobW / 2 + 2, topBaseY + ctThick + 0.8, hobCenterZ - hobD / 2 - 2),
            new THREE.Vector3(mod.widthMm / 2 + hobW / 2 + 2, topBaseY + ctThick + 0.8, hobCenterZ + hobD / 2 + 2),
            new THREE.Vector3(mod.widthMm / 2 - hobW / 2 - 2, topBaseY + ctThick + 0.8, hobCenterZ + hobD / 2 + 2),
            new THREE.Vector3(mod.widthMm / 2 - hobW / 2 - 2, topBaseY + ctThick + 0.8, hobCenterZ - hobD / 2 - 2),
          ];
          const fGeo = new THREE.BufferGeometry().setFromPoints(flushPts);
          disposableGeometries.push(fGeo);
          modCtHolder.add(new THREE.Line(fGeo, cncAccentMat));
        }

        const ringY = topBaseY + ctThick + plateH + 0.5;

        if (resolvedCooktopKind === 'GAS_60_GLASS') {
          // 4 Cast-iron cross burner grates + burner caps + 4 front knobs
          const burnCapGeo = new THREE.CylinderGeometry(32, 36, 12, 18);
          const grateBarA = new THREE.BoxGeometry(156, 14, 10);
          const grateBarB = new THREE.BoxGeometry(10, 14, 156);
          const knobGeo = new THREE.CylinderGeometry(11, 11, 12, 14);
          disposableGeometries.push(burnCapGeo, grateBarA, grateBarB, knobGeo);

          const gasOffsets = [
            [-hobW * 0.24, -hobD * 0.22],
            [hobW * 0.24, -hobD * 0.22],
            [-hobW * 0.24, hobD * 0.16],
            [hobW * 0.24, hobD * 0.16],
          ];
          for (const [ox, oz] of gasOffsets) {
            const cap = new THREE.Mesh(burnCapGeo, materials.darkSteelMaterial);
            cap.position.set(mod.widthMm / 2 + ox, ringY + 6, hobCenterZ + oz);
            modCtHolder.add(cap);
            const gA = new THREE.Mesh(grateBarA, materials.blackAnodizedMaterial);
            gA.position.set(mod.widthMm / 2 + ox, ringY + 11, hobCenterZ + oz);
            modCtHolder.add(gA);
            const gB = new THREE.Mesh(grateBarB, materials.blackAnodizedMaterial);
            gB.position.set(mod.widthMm / 2 + ox, ringY + 11, hobCenterZ + oz);
            modCtHolder.add(gB);
          }
          for (let k = 0; k < 4; k++) {
            const knob = new THREE.Mesh(knobGeo, materials.chromeRodMaterial);
            knob.position.set(
              mod.widthMm / 2 - 75 + k * 50,
              ringY + 6,
              hobCenterZ + hobD * 0.41
            );
            modCtHolder.add(knob);
          }
        } else {
          // Induction zones (+ central downdraft extractor grille for INDUCTION_90_EXTRACTOR)
          const ringGeo = new THREE.RingGeometry(56, 61, 24);
          ringGeo.rotateX(-Math.PI / 2);
          disposableGeometries.push(ringGeo);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x7c8594,
            side: THREE.DoubleSide,
          });
          disposableMaterials.push(ringMat);

          const xSpan = resolvedCooktopKind === 'INDUCTION_90_EXTRACTOR' ? 0.31 : 0.25;
          const offsets = [
            [-hobW * xSpan, -hobD * 0.2],
            [hobW * xSpan, -hobD * 0.2],
            [-hobW * xSpan, hobD * 0.18],
            [hobW * xSpan, hobD * 0.18],
          ];
          for (const [ox, oz] of offsets) {
            const rMesh = new THREE.Mesh(ringGeo, ringMat);
            rMesh.position.set(mod.widthMm / 2 + ox, ringY, hobCenterZ + oz);
            modCtHolder.add(rMesh);
          }

          if (resolvedCooktopKind === 'INDUCTION_90_EXTRACTOR') {
            // Central downdraft extractor slot grille (Bora / NikolaTesla)
            const extGeo = new THREE.BoxGeometry(132, 3, hobD * 0.56);
            disposableGeometries.push(extGeo);
            const extMesh = new THREE.Mesh(extGeo, materials.blackAnodizedMaterial);
            extMesh.position.set(mod.widthMm / 2, ringY + 1, hobCenterZ - 8);
            modCtHolder.add(extMesh);
            const louverGeo = new THREE.BoxGeometry(116, 4, 6);
            disposableGeometries.push(louverGeo);
            for (let li = -3; li <= 3; li++) {
              const lv = new THREE.Mesh(louverGeo, materials.darkSteelMaterial);
              lv.position.set(mod.widthMm / 2, ringY + 2, hobCenterZ - 8 + li * 32);
              modCtHolder.add(lv);
            }
          }
        }
      }
    }

    countertopGroup.add(modCtHolder);
    countertopHoldersByModuleId.set(mod.id, modCtHolder);
  }

  return {
    group,
    countertopGroup,
    roofVisualGroup,
    countertopHoldersByModuleId,
    dispose: () => {
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
    },
  };
}
