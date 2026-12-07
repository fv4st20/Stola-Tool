import * as THREE from 'three';
import type { StolarzProject } from '../../types/domain';
import type { ProjectedOverlayLabel } from './DimensionOverlay3D';

export interface FloorPlanUnderlayBuildResult {
  group: THREE.Group;
  atticHeightCurtainsGroup: THREE.Group;
  atticLineLabels: ProjectedOverlayLabel[];
  dispose: () => void;
}

/**
 * Builds the 1:1 calibrated architectural house blueprint floor underlay (`y = 1.5 mm`)
 * mapped to `floorPlan.cropNorm` `[x, y, w, h]`, plus dashed attic reference lines
 * and 3D height planes (`LINIA H=140 cm` and `LINIA H=220 cm`).
 */
export function buildFloorPlanUnderlay3D(
  project: StolarzProject
): FloorPlanUnderlayBuildResult {
  const group = new THREE.Group();
  group.name = 'FloorPlanUnderlay3D';

  const atticHeightCurtainsGroup = new THREE.Group();
  atticHeightCurtainsGroup.name = 'AtticBlueprintHeightCurtains3D';
  group.add(atticHeightCurtainsGroup);

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const atticLineLabels: ProjectedOverlayLabel[] = [];
  let isDisposed = false;

  const fp = project.floorPlan;
  if (!fp) {
    return {
      group,
      atticHeightCurtainsGroup,
      atticLineLabels,
      dispose: () => {},
    };
  }

  const roomW = Math.max(600, project.roomWidthMm);
  const roomD = Math.max(600, project.roomDepthMm);
  const offX = fp.offsetXMm || 0;
  const offZ = fp.offsetZMm || 0;

  // 1. Textured Blueprint Quad at y = 1.5 mm
  if (fp.visibleIn3D && fp.imageDataUrl) {
    const [cxRaw, cyRaw, cwRaw, chRaw] = fp.cropNorm ?? [0, 0, 1, 1];
    const cx = Math.max(0, Math.min(0.99, cxRaw));
    const cy = Math.max(0, Math.min(0.99, cyRaw));
    const cw = Math.max(0.01, Math.min(1 - cx, cwRaw));
    const ch = Math.max(0.01, Math.min(1 - cy, chRaw));

    const planeGeo = new THREE.PlaneGeometry(roomW, roomD);
    planeGeo.rotateX(-Math.PI / 2);

    // Remap quad UVs to [cx, cx + cw] x [1 - (cy + ch), 1 - cy] so top of image aligns with Z = 0
    const uvAttr = planeGeo.attributes.uv as THREE.BufferAttribute | undefined;
    if (uvAttr && uvAttr.count >= 4) {
      const u0 = cx;
      const u1 = cx + cw;
      const vTop = 1 - cy;
      const vBot = 1 - (cy + ch);
      uvAttr.setXY(0, u0, vTop);
      uvAttr.setXY(1, u1, vTop);
      uvAttr.setXY(2, u0, vBot);
      uvAttr.setXY(3, u1, vBot);
      uvAttr.needsUpdate = true;
    }
    disposableGeometries.push(planeGeo);

    const opacity = Math.max(0.08, Math.min(1, fp.opacity ?? 0.65));
    const planeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0, // revealed smoothly as soon as texture loads
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposableMaterials.push(planeMat);

    const planeMesh = new THREE.Mesh(planeGeo, planeMat);
    planeMesh.position.set(offX + roomW / 2, 1.5, offZ + roomD / 2);
    planeMesh.renderOrder = 1;
    group.add(planeMesh);

    // Subtle amber blueprint registration border around calibrated room floor
    const borderPts = [
      new THREE.Vector3(offX, 2.0, offZ),
      new THREE.Vector3(offX + roomW, 2.0, offZ),
      new THREE.Vector3(offX + roomW, 2.0, offZ + roomD),
      new THREE.Vector3(offX, 2.0, offZ + roomD),
      new THREE.Vector3(offX, 2.0, offZ),
    ];
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
    disposableGeometries.push(borderGeo);
    const borderMat = new THREE.LineBasicMaterial({
      color: 0xe59934,
      transparent: true,
      opacity: 0.45,
    });
    disposableMaterials.push(borderMat);
    group.add(new THREE.Line(borderGeo, borderMat));

    const loader = new THREE.TextureLoader();
    loader.load(
      fp.imageDataUrl,
      (tex) => {
        if (isDisposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        disposableTextures.push(tex);
        planeMat.map = tex;
        planeMat.opacity = opacity;
        planeMat.needsUpdate = true;
      },
      undefined,
      () => {
        // Graceful no-op if external image path cannot be loaded in headless test env
      }
    );
  }

  // 2. Attic Roof Height Reference Lines (LINIA H=140 cm & LINIA H=220 cm)
  const al = fp.atticLines;
  if (al && al.enabled) {
    const addAtticReferenceLine = (
      worldX: number,
      heightMm: number,
      colorHex: number,
      tone: 'slope' | 'amber',
      idSuffix: string,
      labelDepthRatio: number
    ) => {
      if (worldX < -200 || worldX > roomW + 200) return;

      const z0 = offZ;
      const z1 = offZ + roomD;
      const hCm = Math.round(heightMm / 10);

      // Dashed architectural line on floor (visible in both 3D and PLAN_2D!)
      const floorLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(worldX, 3.8, z0),
        new THREE.Vector3(worldX, 3.8, z1),
      ]);
      disposableGeometries.push(floorLineGeo);
      const dashMat = new THREE.LineDashedMaterial({
        color: colorHex,
        dashSize: 55,
        gapSize: 32,
        transparent: true,
        opacity: 0.94,
      });
      disposableMaterials.push(dashMat);
      const floorDash = new THREE.Line(floorLineGeo, dashMat);
      floorDash.computeLineDistances();
      floorDash.renderOrder = 4;
      group.add(floorDash);

      // 3D Vertical translucent height curtain + upper ridge dashed line at y = heightMm
      const curtainGeo = new THREE.PlaneGeometry(roomD, heightMm);
      curtainGeo.rotateY(Math.PI / 2);
      disposableGeometries.push(curtainGeo);
      const curtainMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.06,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      disposableMaterials.push(curtainMat);
      const curtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
      curtainMesh.position.set(worldX, heightMm / 2, (z0 + z1) / 2);
      curtainMesh.renderOrder = 2;
      atticHeightCurtainsGroup.add(curtainMesh);

      const topLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(worldX, heightMm, z0),
        new THREE.Vector3(worldX, heightMm, z1),
      ]);
      disposableGeometries.push(topLineGeo);
      const topDash = new THREE.Line(topLineGeo, dashMat);
      topDash.computeLineDistances();
      atticHeightCurtainsGroup.add(topDash);

      atticLineLabels.push({
        id: `attic-line-${idSuffix}`,
        worldPos: new THREE.Vector3(worldX, 12, z0 + roomD * labelDepthRatio),
        text: `LINIA H=${hCm} cm`,
        subText: `${Math.round(worldX)} mm`,
        tone,
      });
    };

    if (al.slopeSide === 'LEFT' || al.slopeSide === 'BOTH') {
      addAtticReferenceLine(
        offX + al.line1DistanceFromWallMm,
        al.line1HeightMm,
        0xe59934,
        'slope',
        'L1',
        0.32
      );
      addAtticReferenceLine(
        offX + al.line2DistanceFromWallMm,
        al.line2HeightMm,
        0x2ea073,
        'amber',
        'L2',
        0.68
      );
    }

    if (al.slopeSide === 'RIGHT' || al.slopeSide === 'BOTH') {
      addAtticReferenceLine(
        offX + roomW - al.line1DistanceFromWallMm,
        al.line1HeightMm,
        0xe59934,
        'slope',
        'R1',
        0.36
      );
      addAtticReferenceLine(
        offX + roomW - al.line2DistanceFromWallMm,
        al.line2HeightMm,
        0x2ea073,
        'amber',
        'R2',
        0.72
      );
    }
  }

  return {
    group,
    atticHeightCurtainsGroup,
    atticLineLabels,
    dispose: () => {
      isDisposed = true;
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
      for (const t of disposableTextures) t.dispose();
    },
  };
}
