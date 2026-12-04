import * as THREE from 'three';
import type { StolarzProject } from '../../types/domain';
import { evalRoomCeilingWorldY, localToWorldPoint } from './AtticSlopeRoom3D';
import type {
  AnimatedElementController,
  BuiltModuleRecord,
  HingedDoorSweepDescriptor,
} from './CabinetMeshBuilder';
import type { MaterialLibrary3D } from './MaterialLibrary3D';

export interface DoorSlopeCollisionReport {
  doorKey: string;
  moduleId: string;
  moduleCode: string;
  moduleName: string;
  hingeSide: 'LEFT' | 'RIGHT';
  firstHitAngleDeg: number;
  maxPenetrationMm: number;
  recommendedFix: string;
  contactWorldPoint: THREE.Vector3;
}

export interface CollisionDetectionBuildResult {
  group: THREE.Group;
  reports: DoorSlopeCollisionReport[];
  syncLiveMaterials: (
    controllers: Map<string, AnimatedElementController>,
    moduleRecords: Map<string, BuiltModuleRecord>,
    selectedModuleId: string | null,
    materials: MaterialLibrary3D
  ) => void;
  dispose: () => void;
}

/**
 * Performs a real-time 3D kinematic sweep of every hinged door leaf across 0°..92°
 * against the attic sloped ceiling surface, building 3D trajectory arcs and interference markers.
 */
export function buildCollisionDetector3D(
  project: StolarzProject,
  doorSweeps: HingedDoorSweepDescriptor[]
): CollisionDetectionBuildResult {
  const group = new THREE.Group();
  group.name = 'CollisionDetector3D';

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const reports: DoorSlopeCollisionReport[] = [];
  const reportByDoorKey = new Map<string, DoorSlopeCollisionReport>();

  const hasAnyAtticSlope = project.modules.some(
    (m) => m.atticSlope && (m.atticSlope.sideSlopeMode !== 'NONE' || m.atticSlope.hasBackSlope)
  );

  if (hasAnyAtticSlope) {
    const safeArcMat = new THREE.LineBasicMaterial({
      color: 0xe59934,
      transparent: true,
      opacity: 0.65,
    });
    const hitArcMat = new THREE.LineBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.98,
    });
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    disposableMaterials.push(safeArcMat, hitArcMat, markerMat);

    const sampleFractions = [0.25, 0.5, 0.75, 1.0];
    const maxAngleDeg = 92;

    for (const sweep of doorSweeps) {
      const { module: mod, hingeSide, hingeLocalX, hingeLocalZ, doorWidthMm } = sweep;
      const dirSign = hingeSide === 'LEFT' ? 1 : -1;

      let firstHitDeg: number | null = null;
      let maxPenMm = 0;
      let firstContactPt: THREE.Vector3 | null = null;

      // Sample angles from 3° to 92°
      for (let deg = 3; deg <= maxAngleDeg; deg += 2) {
        const rad = (deg * Math.PI) / 180;
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);

        for (const frac of sampleFractions) {
          const u = doorWidthMm * frac;
          const lx = hingeLocalX + dirSign * u * cosA;
          const lz = hingeLocalZ + u * sinA;
          const doorTopLocalY = sweep.evalDoorTopLocalYAtOffset(u);

          const worldTip = localToWorldPoint(mod, lx, doorTopLocalY, lz);
          const ceilY = evalRoomCeilingWorldY(project, worldTip.x, worldTip.z);
          const penetration = worldTip.y - (ceilY + 3.5); // 3.5mm clearance margin tolerance

          if (penetration > 0) {
            if (firstHitDeg === null) {
              firstHitDeg = deg;
              firstContactPt = new THREE.Vector3(worldTip.x, ceilY, worldTip.z);
            }
            if (penetration > maxPenMm) {
              maxPenMm = penetration;
            }
          }
        }
      }

      if (firstHitDeg !== null && maxPenMm >= 2 && firstContactPt) {
        const slopeMode = mod.atticSlope?.sideSlopeMode ?? 'NONE';
        let recommendedFix = 'Zmień stronę otwierania zawiasów lub zastosuj system przesuwny.';
        if (slopeMode === 'LEFT' && hingeSide === 'LEFT') {
          recommendedFix =
            'Przełóż zawiasy na stronę PRAWĄ (wyższą) — skrzydło otworzy się w stronę pełnej wysokości sufitu.';
        } else if (slopeMode === 'RIGHT' && hingeSide === 'RIGHT') {
          recommendedFix =
            'Przełóż zawiasy na stronę LEWĄ (wyższą) — skrzydło ominie opadającą połać skosu.';
        } else if (slopeMode === 'BOTH') {
          recommendedFix =
            'Pod dwustronnym skosem zastosuj zawiasy od strony kalenicy lub drzwi przesuwne.';
        }

        const rep: DoorSlopeCollisionReport = {
          doorKey: sweep.key,
          moduleId: mod.id,
          moduleCode: mod.code,
          moduleName: mod.name,
          hingeSide,
          firstHitAngleDeg: firstHitDeg,
          maxPenetrationMm: Math.round(maxPenMm),
          recommendedFix,
          contactWorldPoint: firstContactPt,
        };
        reports.push(rep);
        reportByDoorKey.set(sweep.key, rep);

        // Build 3D Sweep Trajectory Arc for the outer free top corner (u = doorWidthMm)
        const tipTopLocalY = sweep.evalDoorTopLocalYAtOffset(doorWidthMm);
        const safePts: THREE.Vector3[] = [];
        const hitPts: THREE.Vector3[] = [];

        for (let deg = 0; deg <= maxAngleDeg; deg += 3) {
          const rad = (deg * Math.PI) / 180;
          const lx = hingeLocalX + dirSign * doorWidthMm * Math.cos(rad);
          const lz = hingeLocalZ + doorWidthMm * Math.sin(rad);
          const wp = localToWorldPoint(mod, lx, tipTopLocalY, lz);
          if (deg <= firstHitDeg) {
            safePts.push(wp);
          }
          if (deg >= firstHitDeg - 3) {
            hitPts.push(wp);
          }
        }

        if (safePts.length >= 2) {
          const sGeo = new THREE.BufferGeometry().setFromPoints(safePts);
          disposableGeometries.push(sGeo);
          group.add(new THREE.Line(sGeo, safeArcMat));
        }

        if (hitPts.length >= 2) {
          const hGeo = new THREE.BufferGeometry().setFromPoints(hitPts);
          disposableGeometries.push(hGeo);
          const hLine = new THREE.Line(hGeo, hitArcMat);
          hLine.renderOrder = 6;
          group.add(hLine);

          // Vertical interference drop-tick at max 90° sweep showing roof penetration depth
          const endPt = hitPts[hitPts.length - 1];
          const ceilAtEnd = evalRoomCeilingWorldY(project, endPt.x, endPt.z);
          if (endPt.y > ceilAtEnd + 2) {
            const dropGeo = new THREE.BufferGeometry().setFromPoints([
              endPt,
              new THREE.Vector3(endPt.x, ceilAtEnd, endPt.z),
            ]);
            disposableGeometries.push(dropGeo);
            group.add(new THREE.Line(dropGeo, hitArcMat));
          }
        }

        // Crisp CAD target ring on the sloped ceiling contact point
        const ringGeo = new THREE.RingGeometry(18, 26, 24);
        ringGeo.rotateX(-Math.PI / 2);
        disposableGeometries.push(ringGeo);
        const ringMesh = new THREE.Mesh(ringGeo, markerMat);
        ringMesh.position.copy(firstContactPt);
        ringMesh.position.y += 1.5;
        ringMesh.renderOrder = 7;
        group.add(ringMesh);
      }
    }
  }

  const collidingDoorEdgeSet = new Set<THREE.LineSegments>();
  for (const sweep of doorSweeps) {
    if (reportByDoorKey.has(sweep.key)) {
      for (const el of sweep.doorEdgeLines) {
        collidingDoorEdgeSet.add(el);
      }
    }
  }

  const syncLiveMaterials = (
    controllers: Map<string, AnimatedElementController>,
    moduleRecords: Map<string, BuiltModuleRecord>,
    selectedModuleId: string | null,
    materials: MaterialLibrary3D
  ) => {
    // 1. Update module selection edge highlights
    for (const [modId, rec] of moduleRecords.entries()) {
      const isSelected = modId === selectedModuleId;
      for (const line of rec.selectionEdgeLines) {
        if (collidingDoorEdgeSet.has(line)) continue;
        line.material = isSelected ? materials.edgeLineSelected : materials.edgeLineDefault;
      }
    }

    // 2. Update colliding door edges & live contact red highlight
    for (const sweep of doorSweeps) {
      const rep = reportByDoorKey.get(sweep.key);
      if (!rep) continue;

      const ctrl = controllers.get(sweep.key);
      const currentDeg = (ctrl?.currentProgress ?? 0) * 92;
      const isActivelyTouchingSlope = currentDeg >= Math.max(2, rep.firstHitAngleDeg - 1.5);

      for (const el of sweep.doorEdgeLines) {
        el.material = materials.edgeLineCollision;
      }

      sweep.doorMeshes.forEach((mesh, idx) => {
        mesh.material = isActivelyTouchingSlope
          ? materials.collisionOverlayMaterial
          : sweep.originalMaterials[idx];
      });
    }
  };

  return {
    group,
    reports,
    syncLiveMaterials,
    dispose: () => {
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
    },
  };
}
