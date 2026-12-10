import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  CabinetModule,
  EngineeringWarning,
  ProjectCalculationResult,
  RoomFixture,
  StolarzProject,
} from '../../types/domain';
import {
  buildAtticSlopeRoom3D,
  getModuleTotalLocalHeightMm,
  getModuleWorldPlacement,
  getVisibleModules,
  localToWorldPoint,
  type RoomBuildResult,
} from './AtticSlopeRoom3D';
import {
  buildAllCabinets3D,
  type CabinetsSceneBuildResult,
} from './CabinetMeshBuilder';
import {
  buildCollisionDetector3D,
  type CollisionDetectionBuildResult,
  type DoorSlopeCollisionReport,
} from './CollisionDetector3D';
import {
  buildDimensionOverlay3D,
  type DimensionOverlayBuildResult,
  type ProjectedOverlayLabel,
} from './DimensionOverlay3D';
import {
  buildFloorPlanUnderlay3D,
  type FloorPlanUnderlayBuildResult,
} from './FloorPlanUnderlay3D';
import {
  computeMagneticSnap2D,
  getFixtureWorldFootprintSpan,
  getModuleWorldFootprintSpan,
  nextFixtureRotationDeg,
  nextModuleRotationDeg,
  SnapGuideOverlay3D,
  type DragHudStatus,
} from './InteractiveDragController3D';
import {
  createStudioEnvironmentTexture,
  MaterialLibrary3D,
} from './MaterialLibrary3D';
import {
  buildRoomFixtures3D,
  getFixtureWorldPlacement,
  type RoomFixturesBuildResult,
} from './RoomFixtures3D';
import './viewport3d.css';

export type View3DMode = 'FRONTS' | 'INTERIOR' | 'EXPLODED' | 'PLAN_2D';

export interface Viewport3DProps {
  project: StolarzProject;
  calculation: ProjectCalculationResult;
  selectedModuleId: string | null;
  onSelectModule: (id: string | null) => void;
  viewMode: View3DMode;
  onChangeViewMode: (mode: View3DMode) => void;
  openProgress: number; // 0..1 globalny suwak otwarcia frontów/szuflad
  onChangeOpenProgress: (val: number) => void;
  showDimensions: boolean;
  onToggleDimensions: () => void;
  // V2 interactive props (optional for backward compatibility)
  selectedFixtureId?: string | null;
  onSelectFixture?: (id: string | null) => void;
  onMoveModulePosition?: (
    moduleId: string,
    patch: Partial<Pick<CabinetModule, 'xMm' | 'yMm' | 'zMm' | 'rotationDeg'>>
  ) => void;
  onMoveFixturePosition?: (
    fixtureId: string,
    patch: Partial<Pick<RoomFixture, 'xMm' | 'yMm' | 'zMm' | 'rotationDeg'>>
  ) => void;
  onOpenFloorPlanModal?: () => void;
}

type CameraPresetId = 'ISO' | 'FRONT' | 'TOP' | 'SIDE_SLOPE';

interface ElectronBridge {
  saveBinaryFile?: (
    defaultFileName: string,
    data: Uint8Array
  ) => Promise<{ canceled?: boolean; filePath?: string } | boolean | void>;
}

function computeSceneBounds(project: StolarzProject): {
  center: THREE.Vector3;
  size: THREE.Vector3;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const modules = getVisibleModules(project);
  const fixtures = project.fixtures ?? [];

  const box = new THREE.Box3();
  box.expandByPoint(new THREE.Vector3(0, 0, 0));
  box.expandByPoint(
    new THREE.Vector3(
      Math.max(1200, project.roomWidthMm),
      Math.max(1800, project.roomHeightMm),
      Math.max(1200, project.roomDepthMm)
    )
  );

  for (const m of modules) {
    const h = getModuleTotalLocalHeightMm(m);
    box.expandByPoint(localToWorldPoint(m, 0, 0, 0));
    box.expandByPoint(localToWorldPoint(m, m.widthMm, h, m.depthMm));
  }

  for (const fx of fixtures) {
    const sp = getFixtureWorldFootprintSpan(fx);
    box.expandByPoint(new THREE.Vector3(fx.xMm, fx.yMm || 0, fx.zMm));
    box.expandByPoint(
      new THREE.Vector3(
        fx.xMm + sp.spanX,
        (fx.yMm || 0) + fx.heightMm,
        fx.zMm + sp.spanZ
      )
    );
  }

  // For tight 3D focus when there is no floorPlan underlay, frame predominantly around placed furniture
  if (!project.floorPlan?.visibleIn3D && (modules.length > 0 || fixtures.length > 0)) {
    const furnBox = new THREE.Box3();
    for (const m of modules) {
      const h = getModuleTotalLocalHeightMm(m);
      furnBox.expandByPoint(localToWorldPoint(m, 0, 0, 0));
      furnBox.expandByPoint(localToWorldPoint(m, m.widthMm, h, m.depthMm));
    }
    for (const fx of fixtures) {
      const sp = getFixtureWorldFootprintSpan(fx);
      furnBox.expandByPoint(new THREE.Vector3(fx.xMm, fx.yMm || 0, fx.zMm));
      furnBox.expandByPoint(
        new THREE.Vector3(
          fx.xMm + sp.spanX,
          (fx.yMm || 0) + fx.heightMm,
          fx.zMm + sp.spanZ
        )
      );
    }
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    furnBox.getCenter(center);
    furnBox.getSize(size);
    size.x = Math.max(900, size.x);
    size.y = Math.max(900, size.y);
    size.z = Math.max(600, size.z);
    return {
      center,
      size,
      minX: box.min.x,
      maxX: box.max.x,
      minZ: box.min.z,
      maxZ: box.max.z,
    };
  }

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  return {
    center,
    size,
    minX: box.min.x,
    maxX: box.max.x,
    minZ: box.min.z,
    maxZ: box.max.z,
  };
}

function computeCameraPoseForPreset(
  preset: CameraPresetId,
  project: StolarzProject
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { center, size } = computeSceneBounds(project);
  const maxSpan = Math.max(size.x, size.y * 1.15, size.z * 1.2);
  const dist = Math.max(2100, maxSpan * 1.45);

  switch (preset) {
    case 'FRONT':
      return {
        target: new THREE.Vector3(center.x, center.y, center.z * 0.5),
        position: new THREE.Vector3(center.x, center.y * 1.02, center.z + dist * 1.12),
      };
    case 'TOP':
      return {
        target: new THREE.Vector3(center.x, center.y * 0.4, center.z + 120),
        position: new THREE.Vector3(center.x, center.y + dist * 1.32, center.z + 260),
      };
    case 'SIDE_SLOPE':
      return {
        target: new THREE.Vector3(center.x, center.y * 0.96, center.z + 40),
        position: new THREE.Vector3(
          center.x + dist * 1.12,
          center.y * 1.04,
          center.z + dist * 0.48
        ),
      };
    case 'ISO':
    default:
      return {
        target: new THREE.Vector3(center.x, center.y * 0.94, center.z * 0.65),
        position: new THREE.Vector3(
          center.x + dist * 0.56,
          center.y + dist * 0.34,
          center.z + dist * 1.04
        ),
      };
  }
}

function configureOrthoPlanFrustum(
  orthoCam: THREE.OrthographicCamera,
  baseExtentMm: number,
  viewportW: number,
  viewportH: number
): void {
  const aspect = Math.max(0.25, viewportW / Math.max(1, viewportH));
  let halfW = baseExtentMm * 0.5;
  let halfH = baseExtentMm * 0.5;
  if (aspect >= 1) {
    halfW = halfH * aspect;
  } else {
    halfH = halfW / aspect;
  }
  orthoCam.left = -halfW;
  orthoCam.right = halfW;
  orthoCam.top = halfH;
  orthoCam.bottom = -halfH;
  orthoCam.updateProjectionMatrix();
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  project,
  calculation,
  selectedModuleId,
  onSelectModule,
  viewMode,
  onChangeViewMode,
  openProgress,
  onChangeOpenProgress,
  showDimensions,
  onToggleDimensions,
  selectedFixtureId = null,
  onSelectFixture,
  onMoveModulePosition,
  onMoveFixturePosition,
  onOpenFloorPlanModal,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const labelNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [collisionReports, setCollisionReports] = useState<DoorSlopeCollisionReport[]>([]);
  const [overlayLabels, setOverlayLabels] = useState<ProjectedOverlayLabel[]>([]);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPresetId>('ISO');
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [dragHudStatus, setDragHudStatus] = useState<DragHudStatus | null>(null);
  const [pngReceipt, setPngReceipt] = useState<string | null>(null);

  const runtimeRef = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    perspCamera: THREE.PerspectiveCamera | null;
    orthoCamera: THREE.OrthographicCamera | null;
    activeCamera: THREE.Camera | null;
    orthoBaseExtentMm: number;
    controls: OrbitControls | null;
    envTex: THREE.Texture | null;
    materials: MaterialLibrary3D | null;
    roomBuild: RoomBuildResult | null;
    floorPlanBuild: FloorPlanUnderlayBuildResult | null;
    cabinetsBuild: CabinetsSceneBuildResult | null;
    fixturesBuild: RoomFixturesBuildResult | null;
    collisionBuild: CollisionDetectionBuildResult | null;
    dimensionBuild: DimensionOverlayBuildResult | null;
    snapGuides: SnapGuideOverlay3D | null;
    individualOverrides: Map<string, number>;
    globalOpenTarget: number;
    viewMode: View3DMode;
    explodeCurrent: number;
    selectedModuleId: string | null;
    selectedFixtureId: string | null;
    showDimensions: boolean;
    activeLabels: ProjectedOverlayLabel[];
    camAnim: {
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    };
    prefersReducedMotion: boolean;
    lastProjectId: string | null;
    latestProject: StolarzProject;
  }>({
    renderer: null,
    scene: null,
    perspCamera: null,
    orthoCamera: null,
    activeCamera: null,
    orthoBaseExtentMm: 4200,
    controls: null,
    envTex: null,
    materials: null,
    roomBuild: null,
    floorPlanBuild: null,
    cabinetsBuild: null,
    fixturesBuild: null,
    collisionBuild: null,
    dimensionBuild: null,
    snapGuides: null,
    individualOverrides: new Map(),
    globalOpenTarget: openProgress,
    viewMode,
    explodeCurrent: viewMode === 'EXPLODED' ? 1 : 0,
    selectedModuleId,
    selectedFixtureId,
    showDimensions,
    activeLabels: [],
    camAnim: {
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
    },
    prefersReducedMotion: false,
    lastProjectId: null,
    latestProject: project,
  });

  runtimeRef.current.latestProject = project;
  runtimeRef.current.selectedModuleId = selectedModuleId;
  runtimeRef.current.selectedFixtureId = selectedFixtureId ?? null;

  const callbacksRef = useRef({
    onSelectModule,
    onSelectFixture,
    onMoveModulePosition,
    onMoveFixturePosition,
  });
  callbacksRef.current = {
    onSelectModule,
    onSelectFixture,
    onMoveModulePosition,
    onMoveFixturePosition,
  };

  // Sync global openProgress
  const prevOpenProgressRef = useRef(openProgress);
  useEffect(() => {
    runtimeRef.current.globalOpenTarget = Math.max(0, Math.min(1, openProgress));
    if (Math.abs(openProgress - prevOpenProgressRef.current) > 0.001) {
      runtimeRef.current.individualOverrides.clear();
      prevOpenProgressRef.current = openProgress;
    }
  }, [openProgress]);

  // Switch between 3D PerspectiveCamera and Top-Down 2D OrthographicCamera (PLAN_2D)
  const syncCameraAndModeVisibility = useCallback(
    (mode: View3DMode, proj: StolarzProject, forceFrame = false) => {
      const rt = runtimeRef.current;
      const prevMode = rt.viewMode;
      rt.viewMode = mode;

      const isPlan2D = mode === 'PLAN_2D';
      const showFronts = mode !== 'INTERIOR';

      if (rt.cabinetsBuild) {
        for (const rec of rt.cabinetsBuild.moduleRecords.values()) {
          for (const fn of rec.frontsNodes) {
            fn.visible = showFronts;
          }
        }
      }
      if (rt.roomBuild) {
        rt.roomBuild.roofVisualGroup.visible = !isPlan2D;
      }
      if (rt.floorPlanBuild) {
        rt.floorPlanBuild.atticHeightCurtainsGroup.visible = !isPlan2D;
      }
      if (rt.collisionBuild) {
        rt.collisionBuild.group.visible = showFronts;
      }

      if (!rt.perspCamera || !rt.orthoCamera || !rt.controls || !rt.renderer) return;

      if (isPlan2D) {
        rt.camAnim.active = false;
        if (forceFrame || prevMode !== 'PLAN_2D' || rt.activeCamera !== rt.orthoCamera) {
          const bounds = computeSceneBounds(proj);
          const rawW = Math.max(1000, bounds.maxX - bounds.minX);
          const rawD = Math.max(1000, bounds.maxZ - bounds.minZ);
          const spanW = Math.max(2000, rawW * 1.2 + 760);
          const spanD = Math.max(2000, rawD * 1.24 + 940);
          rt.orthoBaseExtentMm = Math.max(spanW, spanD);

          const cw = rt.renderer.domElement.clientWidth || 800;
          const ch = rt.renderer.domElement.clientHeight || 520;
          configureOrthoPlanFrustum(rt.orthoCamera, rt.orthoBaseExtentMm, cw, ch);

          const midX = (bounds.minX + bounds.maxX) * 0.5;
          // Shift camera target -Z so top Z=0 cabinets clear the top HUD bar cleanly
          const midZ = (bounds.minZ + bounds.maxZ) * 0.5 - Math.max(240, rawD * 0.08);
          rt.orthoCamera.up.set(0, 0, -1);
          rt.orthoCamera.position.set(midX, 9000, midZ);
          rt.orthoCamera.zoom = 1;
          rt.orthoCamera.updateProjectionMatrix();

          rt.activeCamera = rt.orthoCamera;
          rt.controls.object = rt.orthoCamera;
          rt.controls.target.set(midX, 0, midZ);
          rt.controls.enableRotate = false;
          rt.controls.screenSpacePanning = true;
          rt.controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
          rt.controls.update();
        }
      } else if (rt.activeCamera !== rt.perspCamera) {
        rt.activeCamera = rt.perspCamera;
        rt.controls.object = rt.perspCamera;
        rt.controls.enableRotate = true;
        rt.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
        const pose = computeCameraPoseForPreset('ISO', proj);
        setActiveCamPreset('ISO');
        rt.perspCamera.up.set(0, 1, 0);
        rt.perspCamera.position.copy(pose.position);
        rt.controls.target.copy(pose.target);
        rt.controls.update();
      }
    },
    []
  );

  useEffect(() => {
    syncCameraAndModeVisibility(viewMode, project);
  }, [viewMode, project, syncCameraAndModeVisibility]);

  // Refresh projected 2D CAD labels (dimensions + attic H=140/220 lines + PLAN_2D tags + EXPLODED symbols)
  const refreshOverlayLabels = useCallback(() => {
    const rt = runtimeRef.current;
    const next: ProjectedOverlayLabel[] = [];

    if (rt.floorPlanBuild && rt.floorPlanBuild.atticLineLabels.length > 0) {
      next.push(...rt.floorPlanBuild.atticLineLabels);
    }

    if (rt.showDimensions && rt.dimensionBuild) {
      next.push(...rt.dimensionBuild.dimensionLabels);
    }

    if (rt.viewMode === 'PLAN_2D') {
      // Show concise module & fixture code badges on 2D floor plan
      for (const m of getVisibleModules(rt.latestProject)) {
        const sp = getModuleWorldFootprintSpan(m);
        next.push({
          id: `plan2d-mod-${m.id}`,
          worldPos: new THREE.Vector3(
            m.xMm + sp.spanX / 2,
            (m.yMm || 0) + getModuleTotalLocalHeightMm(m) + 40,
            m.zMm + sp.spanZ / 2
          ),
          text: m.code,
          subText: `${Math.round(m.widthMm)}×${Math.round(m.depthMm)}`,
          tone: m.id === rt.selectedModuleId ? 'amber' : 'part',
        });
      }
      if (rt.fixturesBuild) {
        next.push(
          ...rt.fixturesBuild.planLabels.map((lbl) => ({
            ...lbl,
            tone:
              lbl.id === `fx-plan-lbl-${rt.selectedFixtureId}` && lbl.tone !== 'danger'
                ? ('amber' as const)
                : lbl.tone,
          }))
        );
      }
    } else if (rt.viewMode === 'EXPLODED' && rt.dimensionBuild && rt.cabinetsBuild) {
      for (const exp of rt.cabinetsBuild.explodableParts) {
        exp.group.position.copy(exp.basePos).add(exp.explodeOffset);
      }
      rt.cabinetsBuild.group.updateMatrixWorld(true);
      const partTags = rt.dimensionBuild.buildExplodedPartLabels(
        rt.cabinetsBuild.explodableParts,
        calculation,
        rt.selectedModuleId,
        1
      );
      next.push(...partTags);
      for (const exp of rt.cabinetsBuild.explodableParts) {
        exp.group.position
          .copy(exp.basePos)
          .addScaledVector(exp.explodeOffset, rt.explodeCurrent);
      }
    }

    rt.activeLabels = next;
    setOverlayLabels(next);
  }, [calculation]);

  // Initialize WebGLRenderer, Perspective & Orthographic Cameras, OrbitControls, Drag-and-Drop & RAF loop
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const rt = runtimeRef.current;
    rt.prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x090a0d, 1);

    const initW = Math.max(320, host.clientWidth || 800);
    const initH = Math.max(240, host.clientHeight || 520);
    renderer.setSize(initW, initH, false);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0d);

    const envTex = createStudioEnvironmentTexture(renderer);
    scene.environment = envTex;

    const perspCamera = new THREE.PerspectiveCamera(38, initW / initH, 20, 32000);
    const initialPose = computeCameraPoseForPreset('ISO', project);
    perspCamera.position.copy(initialPose.position);

    const orthoCamera = new THREE.OrthographicCamera(-2400, 2400, 1800, -1800, 10, 24000);
    orthoCamera.up.set(0, 0, -1);
    configureOrthoPlanFrustum(orthoCamera, rt.orthoBaseExtentMm, initW, initH);

    const controls = new OrbitControls(perspCamera, renderer.domElement);
    controls.target.copy(initialPose.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 420;
    controls.maxDistance = 16000;
    controls.maxPolarAngle = Math.PI * 0.505;
    controls.update();

    const cancelPresetAnim = () => {
      rt.camAnim.active = false;
    };
    controls.addEventListener('start', cancelPresetAnim);

    const hemi = new THREE.HemisphereLight(0xeef2fa, 0x181c26, 0.76);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.52);
    keyLight.position.set(2900, 4200, 3600);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 400;
    keyLight.shadow.camera.far = 14000;
    keyLight.shadow.camera.left = -4500;
    keyLight.shadow.camera.right = 5500;
    keyLight.shadow.camera.top = 4500;
    keyLight.shadow.camera.bottom = -4500;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd6e2f5, 0.58);
    fillLight.position.set(-2400, 2200, 2900);
    scene.add(fillLight);

    const materials = new MaterialLibrary3D();
    const snapGuides = new SnapGuideOverlay3D();
    scene.add(snapGuides.group);

    rt.renderer = renderer;
    rt.scene = scene;
    rt.perspCamera = perspCamera;
    rt.orthoCamera = orthoCamera;
    rt.activeCamera = perspCamera;
    rt.controls = controls;
    rt.envTex = envTex;
    rt.materials = materials;
    rt.snapGuides = snapGuides;

    // =========================================================================
    // Raycasting + 20mm Magnetic Drag-and-Drop + Click-to-Open
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    interface ActivePointerSession {
      pointerId: number;
      downClientX: number;
      downClientY: number;
      kind: 'MODULE' | 'FIXTURE';
      id: string;
      animKey?: string;
      startWorldX: number;
      startWorldZ: number;
      initialItemX: number;
      initialItemZ: number;
      lastSnappedX: number;
      lastSnappedZ: number;
      isDragging: boolean;
      canDrag: boolean;
    }

    let session: ActivePointerSession | null = null;
    let emptyDownX = 0;
    let emptyDownY = 0;
    let emptyDownActive = false;

    const getPointerNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const isMeshVisibleInHierarchy = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const pickInteractiveMesh = (ev: PointerEvent): THREE.Mesh | null => {
      const cam = rt.activeCamera;
      if (!cam) return null;
      getPointerNdc(ev);
      raycaster.setFromCamera(pointerNdc, cam);

      const roots: THREE.Object3D[] = [];
      if (rt.cabinetsBuild) roots.push(...rt.cabinetsBuild.group.children);
      if (rt.fixturesBuild) roots.push(...rt.fixturesBuild.group.children);
      if (roots.length === 0) return null;

      const hits = raycaster.intersectObjects(roots, true);
      for (const hit of hits) {
        if (!(hit.object instanceof THREE.Mesh)) continue;
        if (!isMeshVisibleInHierarchy(hit.object)) continue;
        if (hit.object.userData?.moduleId || hit.object.userData?.fixtureId) {
          return hit.object;
        }
      }
      return null;
    };

    const intersectHorizontalPlane = (ev: PointerEvent, planeY: number): THREE.Vector3 | null => {
      const cam = rt.activeCamera;
      if (!cam) return null;
      getPointerNdc(ev);
      raycaster.setFromCamera(pointerNdc, cam);
      dragPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
      return raycaster.ray.intersectPlane(dragPlane, hitPoint) ? hitPoint.clone() : null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;

      const hitMesh = pickInteractiveMesh(ev);
      if (!hitMesh) {
        emptyDownActive = true;
        emptyDownX = ev.clientX;
        emptyDownY = ev.clientY;
        return;
      }
      emptyDownActive = false;

      const modId = hitMesh.userData.moduleId as string | undefined;
      const fxId = hitMesh.userData.fixtureId as string | undefined;
      const animKey = hitMesh.userData.animKey as string | undefined;

      if (modId) {
        const mod = rt.latestProject.modules.find((m) => m.id === modId);
        if (!mod) return;
        const planePt = intersectHorizontalPlane(ev, mod.yMm || 0);
        const canDrag =
          rt.viewMode !== 'EXPLODED' && Boolean(callbacksRef.current.onMoveModulePosition);

        session = {
          pointerId: ev.pointerId,
          downClientX: ev.clientX,
          downClientY: ev.clientY,
          kind: 'MODULE',
          id: mod.id,
          animKey,
          startWorldX: planePt?.x ?? mod.xMm,
          startWorldZ: planePt?.z ?? mod.zMm,
          initialItemX: mod.xMm,
          initialItemZ: mod.zMm,
          lastSnappedX: mod.xMm,
          lastSnappedZ: mod.zMm,
          isDragging: false,
          canDrag: Boolean(planePt && canDrag),
        };
        if (session.canDrag) {
          controls.enabled = false;
          try {
            renderer.domElement.setPointerCapture(ev.pointerId);
          } catch {
            // Ignore synthetic pointer events without active capture
          }
        }
      } else if (fxId) {
        const fx = (rt.latestProject.fixtures ?? []).find((f) => f.id === fxId);
        if (!fx) return;
        const planePt = intersectHorizontalPlane(ev, fx.yMm || 0);
        const canDrag = Boolean(callbacksRef.current.onMoveFixturePosition);

        session = {
          pointerId: ev.pointerId,
          downClientX: ev.clientX,
          downClientY: ev.clientY,
          kind: 'FIXTURE',
          id: fx.id,
          startWorldX: planePt?.x ?? fx.xMm,
          startWorldZ: planePt?.z ?? fx.zMm,
          initialItemX: fx.xMm,
          initialItemZ: fx.zMm,
          lastSnappedX: fx.xMm,
          lastSnappedZ: fx.zMm,
          isDragging: false,
          canDrag: Boolean(planePt && canDrag),
        };
        if (session.canDrag) {
          controls.enabled = false;
          try {
            renderer.domElement.setPointerCapture(ev.pointerId);
          } catch {
            // Ignore synthetic pointer events
          }
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!session) {
        if (ev.buttons === 0) {
          const hitMesh = pickInteractiveMesh(ev);
          setHoverInteractive(Boolean(hitMesh));
        }
        return;
      }

      const movedPx = Math.hypot(
        ev.clientX - session.downClientX,
        ev.clientY - session.downClientY
      );
      if (!session.isDragging) {
        if (movedPx < 4 || !session.canDrag) return;
        session.isDragging = true;
      }

      const freeMove = ev.shiftKey || ev.altKey;

      if (session.kind === 'MODULE') {
        const mod = rt.latestProject.modules.find((m) => m.id === session!.id);
        const rec = rt.cabinetsBuild?.moduleRecords.get(session.id);
        if (!mod || !rec) return;

        const curPt = intersectHorizontalPlane(ev, mod.yMm || 0);
        if (!curPt) return;

        const rawX = session.initialItemX + (curPt.x - session.startWorldX);
        const rawZ = session.initialItemZ + (curPt.z - session.startWorldZ);
        const fpSpan = getModuleWorldFootprintSpan(mod);

        const snap = computeMagneticSnap2D({
          rawX,
          rawZ,
          spanX: fpSpan.spanX,
          spanZ: fpSpan.spanZ,
          leftFillerMm: fpSpan.leftFiller,
          rightFillerMm: fpSpan.rightFiller,
          excludeModuleId: mod.id,
          project: rt.latestProject,
          disableSnap: freeMove,
        });

        session.lastSnappedX = snap.xMm;
        session.lastSnappedZ = snap.zMm;

        const previewMod: CabinetModule = { ...mod, xMm: snap.xMm, zMm: snap.zMm };
        const p = getModuleWorldPlacement(previewMod);
        rec.rootGroup.position.set(p.originX, p.originY, p.originZ);
        const ctHolder = rt.roomBuild?.countertopHoldersByModuleId.get(mod.id);
        if (ctHolder) {
          ctHolder.position.set(p.originX, p.originY, p.originZ);
        }

        snapGuides.updateGuides(
          snap.snapLineWorldX,
          snap.snapLineWorldZ,
          rt.latestProject.roomWidthMm,
          rt.latestProject.roomDepthMm
        );
        setDragHudStatus({
          kind: 'MODULE',
          id: mod.id,
          code: mod.code,
          name: mod.name,
          xMm: snap.xMm,
          zMm: snap.zMm,
          snappedLabels: snap.snappedLabels,
          freeMoveActive: freeMove,
        });
      } else {
        const fx = (rt.latestProject.fixtures ?? []).find((f) => f.id === session!.id);
        const fxRec = rt.fixturesBuild?.fixtureRecords.get(session.id);
        if (!fx || !fxRec) return;

        const curPt = intersectHorizontalPlane(ev, fx.yMm || 0);
        if (!curPt) return;

        const rawX = session.initialItemX + (curPt.x - session.startWorldX);
        const rawZ = session.initialItemZ + (curPt.z - session.startWorldZ);
        const fpSpan = getFixtureWorldFootprintSpan(fx);

        const snap = computeMagneticSnap2D({
          rawX,
          rawZ,
          spanX: fpSpan.spanX,
          spanZ: fpSpan.spanZ,
          ownClearanceMm: fx.clearanceMm || 0,
          excludeFixtureId: fx.id,
          project: rt.latestProject,
          disableSnap: freeMove,
        });

        session.lastSnappedX = snap.xMm;
        session.lastSnappedZ = snap.zMm;

        const previewFx: RoomFixture = { ...fx, xMm: snap.xMm, zMm: snap.zMm };
        const p = getFixtureWorldPlacement(previewFx);
        fxRec.rootGroup.position.set(p.originX, p.originY, p.originZ);

        snapGuides.updateGuides(
          snap.snapLineWorldX,
          snap.snapLineWorldZ,
          rt.latestProject.roomWidthMm,
          rt.latestProject.roomDepthMm
        );
        setDragHudStatus({
          kind: 'FIXTURE',
          id: fx.id,
          code: fx.code,
          name: fx.name,
          xMm: snap.xMm,
          zMm: snap.zMm,
          snappedLabels: snap.snappedLabels,
          freeMoveActive: freeMove,
        });
      }
    };

    const finishPointerInteraction = (ev: PointerEvent, canceled: boolean) => {
      if (session) {
        const active = session;
        session = null;
        controls.enabled = true;
        try {
          if (renderer.domElement.hasPointerCapture(active.pointerId)) {
            renderer.domElement.releasePointerCapture(active.pointerId);
          }
        } catch {
          // Ignore
        }
        snapGuides.hide();
        setDragHudStatus(null);

        if (active.isDragging) {
          if (
            !canceled &&
            (active.lastSnappedX !== active.initialItemX ||
              active.lastSnappedZ !== active.initialItemZ)
          ) {
            if (active.kind === 'MODULE') {
              callbacksRef.current.onSelectModule(active.id);
              callbacksRef.current.onMoveModulePosition?.(active.id, {
                xMm: active.lastSnappedX,
                zMm: active.lastSnappedZ,
              });
            } else {
              callbacksRef.current.onSelectFixture?.(active.id);
              callbacksRef.current.onMoveFixturePosition?.(active.id, {
                xMm: active.lastSnappedX,
                zMm: active.lastSnappedZ,
              });
            }
          }
          return;
        }

        if (!canceled) {
          if (active.kind === 'FIXTURE') {
            if (callbacksRef.current.onSelectFixture) {
              callbacksRef.current.onSelectFixture(active.id);
            } else {
              callbacksRef.current.onSelectModule(null);
            }
          } else {
            callbacksRef.current.onSelectModule(active.id);

            // Toggle individual animated door/flap/Aventos HF/drawer/sliding wing on click
            if (active.animKey && rt.cabinetsBuild?.animatedControllers.has(active.animKey)) {
              const ctrl = rt.cabinetsBuild.animatedControllers.get(active.animKey)!;
              const curTarget = rt.individualOverrides.has(active.animKey)
                ? rt.individualOverrides.get(active.animKey)!
                : rt.globalOpenTarget;
              const nextTarget = curTarget > 0.45 ? 0 : 1;
              rt.individualOverrides.set(active.animKey, nextTarget);
              if (rt.prefersReducedMotion) {
                ctrl.currentProgress = nextTarget;
                ctrl.applyProgress(nextTarget);
              }
            }
          }
        }
        return;
      }

      if (emptyDownActive && !canceled) {
        emptyDownActive = false;
        const moved = Math.hypot(ev.clientX - emptyDownX, ev.clientY - emptyDownY);
        if (moved <= 4) {
          callbacksRef.current.onSelectModule(null);
          callbacksRef.current.onSelectFixture?.(null);
        }
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      finishPointerInteraction(ev, false);
    };

    const onPointerCancel = (ev: PointerEvent) => {
      finishPointerInteraction(ev, true);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);

    // Responsive Split-Pane ResizeObserver updating both Perspective & Orthographic cameras
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        perspCamera.aspect = w / h;
        perspCamera.updateProjectionMatrix();
        configureOrthoPlanFrustum(orthoCamera, rt.orthoBaseExtentMm, w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(host);

    // Main Render & Kinematics Damping Loop
    let rafId = 0;
    let prevTime = performance.now();
    const projVec = new THREE.Vector3();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.06, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const dampAlpha = rt.prefersReducedMotion ? 1 : 1 - Math.exp(-10.5 * dt);

      if (rt.camAnim.active && rt.activeCamera === perspCamera) {
        perspCamera.position.lerp(rt.camAnim.targetPos, dampAlpha);
        controls.target.lerp(rt.camAnim.targetLook, dampAlpha);
        if (
          perspCamera.position.distanceTo(rt.camAnim.targetPos) < 4 &&
          controls.target.distanceTo(rt.camAnim.targetLook) < 4
        ) {
          perspCamera.position.copy(rt.camAnim.targetPos);
          controls.target.copy(rt.camAnim.targetLook);
          rt.camAnim.active = false;
        }
      }

      controls.update();

      if (rt.cabinetsBuild) {
        for (const [key, ctrl] of rt.cabinetsBuild.animatedControllers.entries()) {
          const target = rt.individualOverrides.has(key)
            ? rt.individualOverrides.get(key)!
            : rt.globalOpenTarget;
          if (Math.abs(ctrl.currentProgress - target) > 0.0008) {
            ctrl.currentProgress += (target - ctrl.currentProgress) * dampAlpha;
            if (Math.abs(ctrl.currentProgress - target) <= 0.0008) {
              ctrl.currentProgress = target;
            }
            ctrl.applyProgress(ctrl.currentProgress);
          }
        }

        const explodeTarget = rt.viewMode === 'EXPLODED' ? 1 : 0;
        if (Math.abs(rt.explodeCurrent - explodeTarget) > 0.0008) {
          rt.explodeCurrent += (explodeTarget - rt.explodeCurrent) * dampAlpha;
          if (Math.abs(rt.explodeCurrent - explodeTarget) <= 0.0008) {
            rt.explodeCurrent = explodeTarget;
          }
          for (const exp of rt.cabinetsBuild.explodableParts) {
            exp.group.position
              .copy(exp.basePos)
              .addScaledVector(exp.explodeOffset, rt.explodeCurrent);
          }
          if (rt.roomBuild) {
            rt.roomBuild.countertopGroup.position.y = rt.explodeCurrent * 140;
          }
        }

        if (rt.collisionBuild && rt.materials) {
          rt.collisionBuild.syncLiveMaterials(
            rt.cabinetsBuild.animatedControllers,
            rt.cabinetsBuild.moduleRecords,
            rt.selectedModuleId,
            rt.materials
          );
        }
      }

      if (rt.fixturesBuild && rt.materials) {
        rt.fixturesBuild.syncFixtureHighlights(rt.selectedFixtureId, rt.materials);
      }

      const activeCam = rt.activeCamera ?? perspCamera;
      renderer.render(scene, activeCam);

      const cw = host.clientWidth;
      const ch = host.clientHeight;
      if (cw > 0 && ch > 0 && rt.activeLabels.length > 0) {
        for (const lbl of rt.activeLabels) {
          const el = labelNodeMapRef.current.get(lbl.id);
          if (!el) continue;
          projVec.copy(lbl.worldPos).project(activeCam);
          if (projVec.z < -1 || projVec.z > 1) {
            el.style.opacity = '0';
            continue;
          }
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          if (sx < -40 || sx > cw + 40 || sy < -20 || sy > ch + 20) {
            el.style.opacity = '0';
            continue;
          }
          el.style.opacity = '1';
          el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
        }
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelPresetAnim);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);

      rt.roomBuild?.dispose();
      rt.floorPlanBuild?.dispose();
      rt.cabinetsBuild?.dispose();
      rt.fixturesBuild?.dispose();
      rt.collisionBuild?.dispose();
      rt.dimensionBuild?.dispose();
      snapGuides.dispose();
      materials.dispose();
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
      rt.renderer = null;
      rt.scene = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild 3D Room, FloorPlanUnderlay, Cabinets, Fixtures & Collision Sweep whenever project changes
  useEffect(() => {
    const rt = runtimeRef.current;
    const scene = rt.scene;
    const materials = rt.materials;
    if (!scene || !materials) return;

    materials.syncCustomDecors(project.customDecors);

    const prevProgressByKey = new Map<string, number>();
    if (rt.cabinetsBuild) {
      for (const [k, c] of rt.cabinetsBuild.animatedControllers.entries()) {
        prevProgressByKey.set(k, c.currentProgress);
      }
      scene.remove(rt.cabinetsBuild.group);
      rt.cabinetsBuild.dispose();
    }
    if (rt.roomBuild) {
      scene.remove(rt.roomBuild.group);
      rt.roomBuild.dispose();
    }
    if (rt.floorPlanBuild) {
      scene.remove(rt.floorPlanBuild.group);
      rt.floorPlanBuild.dispose();
    }
    if (rt.fixturesBuild) {
      scene.remove(rt.fixturesBuild.group);
      rt.fixturesBuild.dispose();
    }
    if (rt.collisionBuild) {
      scene.remove(rt.collisionBuild.group);
      rt.collisionBuild.dispose();
    }

    const isPlan2D = rt.viewMode === 'PLAN_2D';
    const showFronts = rt.viewMode !== 'INTERIOR';

    const roomBuild = buildAtticSlopeRoom3D(project, materials);
    roomBuild.countertopGroup.position.y = rt.explodeCurrent * 140;
    roomBuild.roofVisualGroup.visible = !isPlan2D;
    scene.add(roomBuild.group);

    const floorPlanBuild = buildFloorPlanUnderlay3D(project);
    floorPlanBuild.atticHeightCurtainsGroup.visible = !isPlan2D;
    scene.add(floorPlanBuild.group);

    const cabinetsBuild = buildAllCabinets3D(project, materials);
    for (const rec of cabinetsBuild.moduleRecords.values()) {
      for (const fn of rec.frontsNodes) {
        fn.visible = showFronts;
      }
    }
    for (const [k, ctrl] of cabinetsBuild.animatedControllers.entries()) {
      const initP =
        prevProgressByKey.get(k) ??
        rt.individualOverrides.get(k) ??
        rt.globalOpenTarget;
      ctrl.currentProgress = initP;
      ctrl.applyProgress(initP);
    }
    for (const exp of cabinetsBuild.explodableParts) {
      exp.group.position
        .copy(exp.basePos)
        .addScaledVector(exp.explodeOffset, rt.explodeCurrent);
    }
    scene.add(cabinetsBuild.group);

    const fixturesBuild = buildRoomFixtures3D(project, calculation, materials);
    scene.add(fixturesBuild.group);

    const collisionBuild = buildCollisionDetector3D(project, cabinetsBuild.hingedDoorSweeps);
    collisionBuild.group.visible = showFronts;
    scene.add(collisionBuild.group);

    rt.roomBuild = roomBuild;
    rt.floorPlanBuild = floorPlanBuild;
    rt.cabinetsBuild = cabinetsBuild;
    rt.fixturesBuild = fixturesBuild;
    rt.collisionBuild = collisionBuild;
    setCollisionReports(collisionBuild.reports);

    if (rt.lastProjectId !== project.id && rt.perspCamera && rt.controls) {
      rt.lastProjectId = project.id;
      rt.individualOverrides.clear();
      if (isPlan2D) {
        syncCameraAndModeVisibility('PLAN_2D', project, true);
      } else {
        const pose = computeCameraPoseForPreset('ISO', project);
        setActiveCamPreset('ISO');
        if (rt.prefersReducedMotion) {
          rt.perspCamera.position.copy(pose.position);
          rt.controls.target.copy(pose.target);
          rt.controls.update();
        } else {
          rt.camAnim.targetPos.copy(pose.position);
          rt.camAnim.targetLook.copy(pose.target);
          rt.camAnim.active = true;
        }
      }
    }
  }, [project, calculation, syncCameraAndModeVisibility]);

  // Rebuild 3D Dimension Lines & Projected Labels
  useEffect(() => {
    const rt = runtimeRef.current;
    rt.selectedModuleId = selectedModuleId;
    rt.selectedFixtureId = selectedFixtureId ?? null;
    rt.showDimensions = showDimensions;

    if (rt.scene) {
      if (rt.dimensionBuild) {
        rt.scene.remove(rt.dimensionBuild.group);
        rt.dimensionBuild.dispose();
      }
      const dimBuild = buildDimensionOverlay3D(project, selectedModuleId);
      dimBuild.group.visible = showDimensions;
      rt.scene.add(dimBuild.group);
      rt.dimensionBuild = dimBuild;
    }

    refreshOverlayLabels();
  }, [
    project,
    selectedModuleId,
    selectedFixtureId,
    showDimensions,
    viewMode,
    refreshOverlayLabels,
  ]);

  const handleApplyCameraPreset = useCallback(
    (preset: CameraPresetId) => {
      if (viewMode === 'PLAN_2D') {
        onChangeViewMode('FRONTS');
      }
      setActiveCamPreset(preset);
      const rt = runtimeRef.current;
      if (!rt.perspCamera || !rt.controls) return;
      rt.activeCamera = rt.perspCamera;
      rt.controls.object = rt.perspCamera;
      rt.controls.enableRotate = true;
      rt.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      rt.perspCamera.up.set(0, 1, 0);

      const pose = computeCameraPoseForPreset(preset, project);
      if (rt.prefersReducedMotion) {
        rt.perspCamera.position.copy(pose.position);
        rt.controls.target.copy(pose.target);
        rt.controls.update();
      } else {
        rt.camAnim.targetPos.copy(pose.position);
        rt.camAnim.targetLook.copy(pose.target);
        rt.camAnim.active = true;
      }
    },
    [project, viewMode, onChangeViewMode]
  );

  const visibleModules = useMemo(() => getVisibleModules(project), [project]);
  const selectedModule = useMemo(
    () => visibleModules.find((m) => m.id === selectedModuleId) ?? null,
    [visibleModules, selectedModuleId]
  );
  const selectedFixture = useMemo(
    () => (project.fixtures ?? []).find((f) => f.id === selectedFixtureId) ?? null,
    [project.fixtures, selectedFixtureId]
  );

  const handleRotateSelected90 = useCallback(() => {
    if (selectedModule && onMoveModulePosition) {
      onMoveModulePosition(selectedModule.id, {
        rotationDeg: nextModuleRotationDeg(selectedModule.rotationDeg),
      });
    } else if (selectedFixture && onMoveFixturePosition) {
      onMoveFixturePosition(selectedFixture.id, {
        rotationDeg: nextFixtureRotationDeg(selectedFixture.rotationDeg),
      });
    }
  }, [selectedModule, selectedFixture, onMoveModulePosition, onMoveFixturePosition]);

  // High-DPI PNG Snapshot Exporter
  const handleExportPng = useCallback(async () => {
    const rt = runtimeRef.current;
    const cam = rt.activeCamera ?? rt.perspCamera;
    if (!rt.renderer || !rt.scene || !cam) return;

    rt.renderer.render(rt.scene, cam);
    const glCanvas = rt.renderer.domElement;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = glCanvas.width;
    outCanvas.height = glCanvas.height;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    const dpr = glCanvas.width / Math.max(1, glCanvas.clientWidth);
    ctx.drawImage(glCanvas, 0, 0);

    const projVec = new THREE.Vector3();
    ctx.textBaseline = 'middle';
    for (const lbl of rt.activeLabels) {
      projVec.copy(lbl.worldPos).project(cam);
      if (projVec.z < -1 || projVec.z > 1) continue;
      const sx = (projVec.x * 0.5 + 0.5) * outCanvas.width;
      const sy = (-projVec.y * 0.5 + 0.5) * outCanvas.height;

      const fullText = lbl.subText ? `${lbl.text}  ${lbl.subText}` : lbl.text;
      ctx.font = `600 ${Math.round(11 * dpr)}px Consolas, monospace`;
      const tw = ctx.measureText(fullText).width;
      const padX = 6 * dpr;
      const boxH = 20 * dpr;
      const boxW = tw + padX * 2;

      ctx.fillStyle = 'rgba(13, 15, 20, 0.92)';
      ctx.fillRect(sx - boxW / 2, sy - boxH / 2, boxW, boxH);
      ctx.strokeStyle =
        lbl.tone === 'amber' || lbl.tone === 'slope'
          ? 'rgba(229, 153, 52, 0.65)'
          : lbl.tone === 'danger'
            ? 'rgba(239, 68, 68, 0.65)'
            : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(sx - boxW / 2, sy - boxH / 2, boxW, boxH);

      ctx.fillStyle =
        lbl.tone === 'amber' || lbl.tone === 'slope'
          ? '#E59934'
          : lbl.tone === 'danger'
            ? '#FCA5A5'
            : '#F3F4F6';
      ctx.fillText(fullText, sx - boxW / 2 + padX, sy);
    }

    const stampH = 28 * dpr;
    ctx.fillStyle = 'rgba(9, 10, 13, 0.88)';
    ctx.fillRect(12 * dpr, outCanvas.height - stampH - 12 * dpr, 480 * dpr, stampH);
    ctx.strokeStyle = 'rgba(229, 153, 52, 0.45)';
    ctx.strokeRect(12 * dpr, outCanvas.height - stampH - 12 * dpr, 480 * dpr, stampH);
    ctx.fillStyle = '#E59934';
    ctx.font = `600 ${Math.round(11 * dpr)}px Segoe UI, sans-serif`;
    const modeLabel = rt.viewMode === 'PLAN_2D' ? 'Rzut 2D' : 'Widok 3D';
    ctx.fillText(
      `StolarzCAD (${modeLabel})  |  ${project.name}`,
      22 * dpr,
      outCanvas.height - stampH / 2 - 12 * dpr
    );

    const safeSlug =
      project.name
        .toLowerCase()
        .replace(/[^a-z0-9ąćęłńóśźż-]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'projekt-3d';
    const fileName = `${safeSlug}-${rt.viewMode === 'PLAN_2D' ? 'plan-2d' : 'widok-3d'}.png`;

    const dataUrl = outCanvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1] ?? '';
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    const electronAPI = (window as unknown as { electronAPI?: ElectronBridge }).electronAPI;
    if (electronAPI?.saveBinaryFile) {
      const res = await electronAPI.saveBinaryFile(fileName, bytes);
      const canceled = typeof res === 'object' && res !== null && 'canceled' in res && res.canceled;
      if (!canceled) {
        setPngReceipt(`Zapisano rzut PNG (${fileName})`);
        window.setTimeout(() => setPngReceipt(null), 2800);
      }
      return;
    }

    const blob = new Blob([bytes], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setPngReceipt(`Pobrano rzut PNG (${fileName})`);
    window.setTimeout(() => setPngReceipt(null), 2800);
  }, [project.name]);

  const criticalWarnings: EngineeringWarning[] = useMemo(
    () =>
      calculation.warnings.filter(
        (w) =>
          w.code === 'SLOPE_DOOR_COLLISION' ||
          w.code === 'FIXTURE_COLLISION' ||
          w.code === 'WASHER_CLEARANCE_LOW' ||
          w.code === 'WINDOW_BLOCKED' ||
          w.code === 'DRAWER_RUNNER_TOO_DEEP' ||
          w.code === 'SLIDING_DRAWER_DEAD_ZONE' ||
          w.code === 'SLIDING_DEPTH_TOO_SHALLOW' ||
          w.code === 'COUNTERTOP_CUTOUT_TOO_CLOSE' ||
          w.code === 'FLUSH_COOKTOP_NEEDS_COMPACT_HPL'
      ),
    [calculation.warnings]
  );

  const primaryCollision = collisionReports[0] ?? null;
  const fallbackCriticalWarn = !primaryCollision ? criticalWarnings[0] ?? null : null;

  const openPercent = Math.round(Math.max(0, Math.min(1, openProgress)) * 100);
  const hasActiveFloorPlan = Boolean(project.floorPlan?.visibleIn3D && project.floorPlan.imageDataUrl);
  const totalObjectsCount = visibleModules.length + (project.fixtures?.length ?? 0);

  return (
    <div className="vp3d-root" aria-label="Interaktywny podgląd CAD 3D i Rzut 2D zabudowy meblowej">
      {/* Top HUD Controls */}
      <div className="vp3d-hud-top">
        <div className="vp3d-hud-cluster">
          <div className="tabs" role="tablist" aria-label="Tryb wizualizacji 3D i Planu 2D">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'FRONTS'}
              className={`tab ${viewMode === 'FRONTS' ? 'tab-active' : ''}`}
              onClick={() => onChangeViewMode('FRONTS')}
            >
              Z frontami
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'INTERIOR'}
              className={`tab ${viewMode === 'INTERIOR' ? 'tab-active' : ''}`}
              onClick={() => onChangeViewMode('INTERIOR')}
            >
              Wnętrze
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'EXPLODED'}
              className={`tab ${viewMode === 'EXPLODED' ? 'tab-active' : ''}`}
              onClick={() => onChangeViewMode('EXPLODED')}
            >
              Rozstrzelony
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'PLAN_2D'}
              className={`tab ${viewMode === 'PLAN_2D' ? 'tab-active' : ''}`}
              onClick={() => onChangeViewMode('PLAN_2D')}
              title="Widok ortogonalny z góry do ustawiania szafek i AGD na rzucie domu"
            >
              Rzut 2D
            </button>
          </div>

          <div className="vp3d-hud-divider" />

          <button
            type="button"
            className={`btn btn-sm ${showDimensions ? 'btn-amber-outline' : 'btn-ghost'}`}
            onClick={onToggleDimensions}
            aria-pressed={showDimensions}
            title="Przełącz linie wymiarowe w milimetrach"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2 11.5H14M2 9V14M14 9V14M5 6.5L2 11.5M11 6.5L14 11.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Wymiary
          </button>

          {onOpenFloorPlanModal && (
            <button
              type="button"
              className={`btn btn-sm ${hasActiveFloorPlan ? 'btn-amber-outline' : 'btn-ghost'}`}
              onClick={onOpenFloorPlanModal}
              title="Wgraj lub skalibruj podkład rzutu domu (JPG/PNG + linie skosu H=140/220 cm)"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2.5 3H13.5V13H2.5V3ZM2.5 7.5H8.5V13M8.5 5.5H13.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Podkład
            </button>
          )}
        </div>

        <div className="vp3d-hud-cluster">
          <div className="tabs" role="group" aria-label="Rzuty kamery CAD">
            <button
              type="button"
              className={`tab ${viewMode !== 'PLAN_2D' && activeCamPreset === 'FRONT' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('FRONT')}
            >
              Przód
            </button>
            <button
              type="button"
              className={`tab ${viewMode !== 'PLAN_2D' && activeCamPreset === 'ISO' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('ISO')}
            >
              Izometria
            </button>
            <button
              type="button"
              className={`tab ${viewMode !== 'PLAN_2D' && activeCamPreset === 'TOP' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('TOP')}
            >
              Góra
            </button>
            <button
              type="button"
              className={`tab ${viewMode !== 'PLAN_2D' && activeCamPreset === 'SIDE_SLOPE' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('SIDE_SLOPE')}
              title="Widok z boku — przekrój skosu dachu"
            >
              Bok
            </button>
          </div>

          <div className="vp3d-hud-divider" />

          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={handleExportPng}
            title="Zapisz rzut techniczny 3D lub Plan 2D z wymiarami do pliku PNG"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 10.5V12.5C2.5 13.05 2.95 13.5 3.5 13.5H12.5C13.05 13.5 13.5 13.05 13.5 12.5V10.5M8 2.5V10M8 10L5.2 7.2M8 10L10.8 7.2"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Zapisz PNG
          </button>
        </div>
      </div>

      {/* Live Magnetic Drag-and-Drop HUD Pill */}
      {dragHudStatus && (
        <div className="vp3d-drag-hud" role="status">
          <span>Przesuwanie</span>
          <span className="vp3d-status-code">{dragHudStatus.code}</span>
          <span className="vp3d-drag-coords">
            X: {dragHudStatus.xMm} mm · Z: {dragHudStatus.zMm} mm
          </span>
          {dragHudStatus.freeMoveActive ? (
            <span className="badge">Ruch swobodny 1 mm</span>
          ) : dragHudStatus.snappedLabels.length > 0 ? (
            <span className="badge badge-amber">
              Przyciągnięto: {dragHudStatus.snappedLabels.join(' · ')}
            </span>
          ) : (
            <span style={{ color: 'var(--ink-muted)' }}>Shift = 1 mm bez przyciągania</span>
          )}
        </div>
      )}

      {/* Real-time 3D Attic Slope Door Collision Alert Badge */}
      {!dragHudStatus && primaryCollision && (
        <button
          type="button"
          className="vp3d-collision-banner"
          onClick={() => onSelectModule(primaryCollision.moduleId)}
          title="Kliknij, aby wybrać kolidujący moduł w inspektorze"
        >
          <svg
            className="vp3d-collision-icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 2L14.5 13.5H1.5L8 2ZM8 6.2V9.4M8 11.4H8.01"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="vp3d-collision-body">
            <div className="vp3d-collision-title">
              <span>KOLIZJA FRONTU ZE SKOSEM DACHU ({primaryCollision.moduleCode})</span>
              <span className="badge badge-danger tabular-nums">
                kąt {primaryCollision.firstHitAngleDeg}° · -{primaryCollision.maxPenetrationMm} mm
              </span>
              {collisionReports.length > 1 && (
                <span className="badge badge-warn tabular-nums">
                  +{collisionReports.length - 1} skrz.
                </span>
              )}
            </div>
            <div className="vp3d-collision-desc">{primaryCollision.recommendedFix}</div>
          </div>
        </button>
      )}

      {/* Fixture / Washer Clearance / Window Collision Alert Badge */}
      {!dragHudStatus && !primaryCollision && fallbackCriticalWarn && (
        <button
          type="button"
          className="vp3d-collision-banner"
          onClick={() => {
            if (fallbackCriticalWarn.moduleId) {
              onSelectModule(fallbackCriticalWarn.moduleId);
            } else if (fallbackCriticalWarn.fixtureId) {
              onSelectFixture?.(fallbackCriticalWarn.fixtureId);
            }
          }}
        >
          <svg
            className="vp3d-collision-icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 2L14.5 13.5H1.5L8 2ZM8 6.2V9.4M8 11.4H8.01"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="vp3d-collision-body">
            <div className="vp3d-collision-title">
              <span>{fallbackCriticalWarn.title}</span>
            </div>
            <div className="vp3d-collision-desc">{fallbackCriticalWarn.recommendation}</div>
          </div>
        </button>
      )}

      {/* WebGL Host Container */}
      <div
        ref={hostRef}
        className={`vp3d-canvas-host ${hoverInteractive ? 'vp3d-hover-interactive' : ''} ${dragHudStatus ? 'vp3d-dragging-item' : ''}`}
      />

      {/* Projected 2D CAD Millimeter, Attic Line & Part Symbol Layer */}
      <div className="vp3d-labels-layer" aria-hidden="true">
        {overlayLabels.map((lbl) => (
          <div
            key={lbl.id}
            ref={(node) => {
              if (node) {
                labelNodeMapRef.current.set(lbl.id, node);
              } else {
                labelNodeMapRef.current.delete(lbl.id);
              }
            }}
            className={`vp3d-proj-label tone-${lbl.tone}`}
            style={{ opacity: 0 }}
          >
            <span className="tabular-nums">{lbl.text}</span>
            {lbl.subText && <span className="vp3d-proj-label-sub">{lbl.subText}</span>}
          </div>
        ))}
      </div>

      {/* Empty Project Actionable State */}
      {totalObjectsCount === 0 && (
        <div className="vp3d-empty-overlay">
          <div className="vp3d-empty-card">
            <div className="section-title" style={{ marginBottom: 6 }}>
              Pusta scena 3D / Plan 2D
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)' }}>
              Dodaj szafkę lub sprzęt AGD/RTV z katalogu po lewej stronie albo wgraj rzut domu z
              paska narzędzi.
            </div>
          </div>
        </div>
      )}

      {/* PNG Export Receipt */}
      {pngReceipt && (
        <div className="vp3d-receipt" role="status">
          {pngReceipt}
        </div>
      )}

      {/* Bottom HUD Status, 90° Quick Rotate & Kinematic Open Slider */}
      <div className="vp3d-hud-bottom">
        <div className="vp3d-status-pill">
          {selectedModule ? (
            <>
              <span className="vp3d-status-code">{selectedModule.code}</span>
              <span>{selectedModule.name}</span>
              <span className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                {Math.round(selectedModule.widthMm)}×
                {Math.round(getModuleTotalLocalHeightMm(selectedModule))}×
                {Math.round(selectedModule.depthMm)} mm
              </span>
              {onMoveModulePosition && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={handleRotateSelected90}
                  title="Obróć zaznaczoną szafkę o 90° (skrót R)"
                >
                  Obróć 90° <kbd>R</kbd>
                </button>
              )}
            </>
          ) : selectedFixture ? (
            <>
              <span className="vp3d-status-code">{selectedFixture.code}</span>
              <span>{selectedFixture.name}</span>
              <span className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                {Math.round(selectedFixture.widthMm)}×
                {Math.round(selectedFixture.heightMm)}×
                {Math.round(selectedFixture.depthMm)} mm
              </span>
              {onMoveFixturePosition && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={handleRotateSelected90}
                  title="Obróć zaznaczony sprzęt / obiekt o 90° (skrót R)"
                >
                  Obróć 90° <kbd>R</kbd>
                </button>
              )}
            </>
          ) : (
            <>
              <span className="tabular-nums" style={{ color: 'var(--ink-primary)', fontWeight: 600 }}>
                {visibleModules.length} szaf. · {(project.fixtures ?? []).length} AGD
              </span>
              <span>
                Przeciągnij myszką, aby przestawić z przyciąganiem 20 mm · Kliknij front, aby otworzyć
              </span>
            </>
          )}
        </div>

        <div className="vp3d-slider-box">
          <span>Otwarcie frontów</span>
          <button
            type="button"
            className="btn btn-sm btn-ghost tabular-nums"
            onClick={() => onChangeOpenProgress(0)}
            title="Zamknij wszystkie fronty i szuflady"
          >
            0%
          </button>
          <input
            type="range"
            className="vp3d-range"
            min={0}
            max={100}
            step={1}
            value={openPercent}
            aria-label="Globalny stopień otwarcia frontów i szuflad"
            onChange={(e) => onChangeOpenProgress(Number(e.target.value) / 100)}
          />
          <button
            type="button"
            className="btn btn-sm btn-ghost tabular-nums"
            onClick={() => onChangeOpenProgress(1)}
            title="Otwórz wszystkie fronty i szuflady (sprawdź kolizje)"
          >
            100%
          </button>
          <span
            className="badge badge-amber tabular-nums"
            style={{ minWidth: 44, justifyContent: 'center' }}
          >
            {openPercent}%
          </span>
        </div>
      </div>
    </div>
  );
};

export default Viewport3D;
