import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  EngineeringWarning,
  ProjectCalculationResult,
  StolarzProject,
} from '../../types/domain';
import {
  buildAtticSlopeRoom3D,
  getModuleTotalLocalHeightMm,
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
  createStudioEnvironmentTexture,
  MaterialLibrary3D,
} from './MaterialLibrary3D';
import './viewport3d.css';

export type View3DMode = 'FRONTS' | 'INTERIOR' | 'EXPLODED';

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
} {
  const modules = getVisibleModules(project);
  if (modules.length === 0) {
    return {
      center: new THREE.Vector3(project.roomWidthMm / 2, project.roomHeightMm * 0.42, 350),
      size: new THREE.Vector3(project.roomWidthMm, project.roomHeightMm, 900),
    };
  }

  const box = new THREE.Box3();
  for (const m of modules) {
    const h = getModuleTotalLocalHeightMm(m);
    box.expandByPoint(localToWorldPoint(m, 0, 0, 0));
    box.expandByPoint(localToWorldPoint(m, m.widthMm, h, m.depthMm));
  }
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  size.x = Math.max(800, size.x);
  size.y = Math.max(900, size.y);
  size.z = Math.max(600, size.z);
  return { center, size };
}

function computeCameraPoseForPreset(
  preset: CameraPresetId,
  project: StolarzProject
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { center, size } = computeSceneBounds(project);
  const maxSpan = Math.max(size.x, size.y * 1.15, size.z * 1.2);
  const dist = Math.max(2100, maxSpan * 1.48);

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
        position: new THREE.Vector3(center.x + dist * 1.12, center.y * 1.04, center.z + dist * 0.48),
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
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const labelNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [collisionReports, setCollisionReports] = useState<DoorSlopeCollisionReport[]>([]);
  const [overlayLabels, setOverlayLabels] = useState<ProjectedOverlayLabel[]>([]);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPresetId>('ISO');
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [pngReceipt, setPngReceipt] = useState<string | null>(null);

  // Mutable runtime state shared safely with Three.js RAF loop without triggering 60fps React re-renders
  const runtimeRef = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    controls: OrbitControls | null;
    envTex: THREE.Texture | null;
    materials: MaterialLibrary3D | null;
    roomBuild: RoomBuildResult | null;
    cabinetsBuild: CabinetsSceneBuildResult | null;
    collisionBuild: CollisionDetectionBuildResult | null;
    dimensionBuild: DimensionOverlayBuildResult | null;
    individualOverrides: Map<string, number>;
    globalOpenTarget: number;
    viewMode: View3DMode;
    explodeCurrent: number;
    selectedModuleId: string | null;
    showDimensions: boolean;
    activeLabels: ProjectedOverlayLabel[];
    camAnim: {
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    };
    prefersReducedMotion: boolean;
    lastProjectId: string | null;
  }>({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    envTex: null,
    materials: null,
    roomBuild: null,
    cabinetsBuild: null,
    collisionBuild: null,
    dimensionBuild: null,
    individualOverrides: new Map(),
    globalOpenTarget: openProgress,
    viewMode,
    explodeCurrent: viewMode === 'EXPLODED' ? 1 : 0,
    selectedModuleId,
    showDimensions,
    activeLabels: [],
    camAnim: {
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
    },
    prefersReducedMotion: false,
    lastProjectId: null,
  });

  // Keep latest callbacks in refs for event listeners inside WebGL effect
  const onSelectModuleRef = useRef(onSelectModule);
  onSelectModuleRef.current = onSelectModule;

  // Sync global openProgress (when user drags global slider, clear per-door overrides so slider acts deterministically)
  const prevOpenProgressRef = useRef(openProgress);
  useEffect(() => {
    runtimeRef.current.globalOpenTarget = Math.max(0, Math.min(1, openProgress));
    if (Math.abs(openProgress - prevOpenProgressRef.current) > 0.001) {
      runtimeRef.current.individualOverrides.clear();
      prevOpenProgressRef.current = openProgress;
    }
  }, [openProgress]);

  useEffect(() => {
    runtimeRef.current.viewMode = viewMode;
    const cab = runtimeRef.current.cabinetsBuild;
    if (cab) {
      const showFronts = viewMode !== 'INTERIOR';
      for (const rec of cab.moduleRecords.values()) {
        for (const fn of rec.frontsNodes) {
          fn.visible = showFronts;
        }
      }
    }
  }, [viewMode]);

  // Helper to refresh projected label list (dimensions + exploded part symbols)
  const refreshOverlayLabels = useCallback(() => {
    const rt = runtimeRef.current;
    const next: ProjectedOverlayLabel[] = [];
    if (rt.showDimensions && rt.dimensionBuild) {
      next.push(...rt.dimensionBuild.dimensionLabels);
    }
    if (rt.viewMode === 'EXPLODED' && rt.dimensionBuild && rt.cabinetsBuild) {
      // Temporarily compute exploded world positions at full explode factor=1 so anchors are exact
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
      // Restore current animated explode position
      for (const exp of rt.cabinetsBuild.explodableParts) {
        exp.group.position
          .copy(exp.basePos)
          .addScaledVector(exp.explodeOffset, rt.explodeCurrent);
      }
    }
    rt.activeLabels = next;
    setOverlayLabels(next);
  }, [calculation]);

  // Initialize WebGLRenderer, Scene, Lights, Camera, OrbitControls, ResizeObserver & RAF loop once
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

    const camera = new THREE.PerspectiveCamera(38, initW / initH, 20, 28000);
    const initialPose = computeCameraPoseForPreset('ISO', project);
    camera.position.copy(initialPose.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialPose.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 450;
    controls.maxDistance = 14000;
    controls.maxPolarAngle = Math.PI * 0.505;
    controls.update();

    const cancelPresetAnim = () => {
      rt.camAnim.active = false;
    };
    controls.addEventListener('start', cancelPresetAnim);

    // Architectural 3-point CAD lighting
    const hemi = new THREE.HemisphereLight(0xeef2fa, 0x181c26, 0.76);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.52);
    keyLight.position.set(2900, 4200, 3600);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 400;
    keyLight.shadow.camera.far = 12000;
    keyLight.shadow.camera.left = -3500;
    keyLight.shadow.camera.right = 4500;
    keyLight.shadow.camera.top = 3800;
    keyLight.shadow.camera.bottom = -2800;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd6e2f5, 0.58);
    fillLight.position.set(-2400, 2200, 2900);
    scene.add(fillLight);

    const materials = new MaterialLibrary3D();

    rt.renderer = renderer;
    rt.scene = scene;
    rt.camera = camera;
    rt.controls = controls;
    rt.envTex = envTex;
    rt.materials = materials;

    // Raycasting for Click-to-Select & Click-to-Toggle Door/Drawer/Flap/Sliding Wing
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getPointerNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const pickCabinetMesh = (ev: PointerEvent): THREE.Mesh | null => {
      if (!rt.cabinetsBuild || !rt.camera) return null;
      getPointerNdc(ev);
      raycaster.setFromCamera(pointerNdc, rt.camera);
      const hits = raycaster.intersectObjects(rt.cabinetsBuild.group.children, true);
      for (const hit of hits) {
        // Ignore LineSegments or hidden fronts in INTERIOR mode
        if (!(hit.object instanceof THREE.Mesh)) continue;
        let visibleChain = true;
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (!cur.visible) {
            visibleChain = false;
            break;
          }
          cur = cur.parent;
        }
        if (visibleChain && hit.object.userData?.moduleId) {
          return hit.object;
        }
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      downX = ev.clientX;
      downY = ev.clientY;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const moved = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (moved > 5) return; // Was an OrbitControls drag, not a click

      const hitMesh = pickCabinetMesh(ev);
      if (!hitMesh) {
        onSelectModuleRef.current(null);
        return;
      }

      const modId = hitMesh.userData.moduleId as string;
      const animKey = hitMesh.userData.animKey as string | undefined;
      onSelectModuleRef.current(modId);

      // Toggle individual animated element (door, flap, Aventos HF, drawer, sliding door)
      if (animKey && rt.cabinetsBuild?.animatedControllers.has(animKey)) {
        const ctrl = rt.cabinetsBuild.animatedControllers.get(animKey)!;
        const currentTarget = rt.individualOverrides.has(animKey)
          ? rt.individualOverrides.get(animKey)!
          : rt.globalOpenTarget;
        const nextTarget = currentTarget > 0.45 ? 0 : 1;
        rt.individualOverrides.set(animKey, nextTarget);
        if (rt.prefersReducedMotion) {
          ctrl.currentProgress = nextTarget;
          ctrl.applyProgress(nextTarget);
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (ev.buttons !== 0) return;
      const hitMesh = pickCabinetMesh(ev);
      setHoverInteractive(Boolean(hitMesh));
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // ResizeObserver for crisp responsive split-pane resizing
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(host);

    // Main Animation Loop with Exponential Damping exp(-k * dt)
    let rafId = 0;
    let prevTime = performance.now();
    const projVec = new THREE.Vector3();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.06, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const dampAlpha = rt.prefersReducedMotion ? 1 : 1 - Math.exp(-10.5 * dt);

      // 1. Camera preset smooth transition
      if (rt.camAnim.active) {
        camera.position.lerp(rt.camAnim.targetPos, dampAlpha);
        controls.target.lerp(rt.camAnim.targetLook, dampAlpha);
        if (
          camera.position.distanceTo(rt.camAnim.targetPos) < 4 &&
          controls.target.distanceTo(rt.camAnim.targetLook) < 4
        ) {
          camera.position.copy(rt.camAnim.targetPos);
          controls.target.copy(rt.camAnim.targetLook);
          rt.camAnim.active = false;
        }
      }

      controls.update();

      // 2. Exponentially damp all doors, flaps, Aventos HF bi-folds, drawers & sliding wings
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

        // 3. Exponentially damp EXPLODED view offsets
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

        // 4. Sync selection & live 3D door-vs-slope collision material highlights
        if (rt.collisionBuild && rt.materials) {
          rt.collisionBuild.syncLiveMaterials(
            rt.cabinetsBuild.animatedControllers,
            rt.cabinetsBuild.moduleRecords,
            rt.selectedModuleId,
            rt.materials
          );
        }
      }

      renderer.render(scene, camera);

      // 5. Project 2D CAD millimeter & part-symbol labels directly via DOM transform (zero React re-renders!)
      const cw = host.clientWidth;
      const ch = host.clientHeight;
      if (cw > 0 && ch > 0 && rt.activeLabels.length > 0) {
        for (const lbl of rt.activeLabels) {
          const el = labelNodeMapRef.current.get(lbl.id);
          if (!el) continue;
          projVec.copy(lbl.worldPos).project(camera);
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
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);

      rt.roomBuild?.dispose();
      rt.cabinetsBuild?.dispose();
      rt.collisionBuild?.dispose();
      rt.dimensionBuild?.dispose();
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

  // Rebuild 3D Room, Cabinets & Collision Sweep whenever `project` geometry changes
  useEffect(() => {
    const rt = runtimeRef.current;
    const scene = rt.scene;
    const materials = rt.materials;
    if (!scene || !materials) return;

    // Preserve any existing open progress across edits of the same module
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
    if (rt.collisionBuild) {
      scene.remove(rt.collisionBuild.group);
      rt.collisionBuild.dispose();
    }

    const roomBuild = buildAtticSlopeRoom3D(project, materials);
    roomBuild.countertopGroup.position.y = rt.explodeCurrent * 140;
    scene.add(roomBuild.group);

    const cabinetsBuild = buildAllCabinets3D(project, materials);
    const showFronts = rt.viewMode !== 'INTERIOR';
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

    const collisionBuild = buildCollisionDetector3D(project, cabinetsBuild.hingedDoorSweeps);
    collisionBuild.group.visible = showFronts;
    scene.add(collisionBuild.group);

    rt.roomBuild = roomBuild;
    rt.cabinetsBuild = cabinetsBuild;
    rt.collisionBuild = collisionBuild;
    setCollisionReports(collisionBuild.reports);

    // Re-frame camera cleanly when switching to a brand-new project preset
    if (rt.lastProjectId !== project.id && rt.camera && rt.controls) {
      rt.lastProjectId = project.id;
      rt.individualOverrides.clear();
      const pose = computeCameraPoseForPreset('ISO', project);
      setActiveCamPreset('ISO');
      if (rt.prefersReducedMotion) {
        rt.camera.position.copy(pose.position);
        rt.controls.target.copy(pose.target);
        rt.controls.update();
      } else {
        rt.camAnim.targetPos.copy(pose.position);
        rt.camAnim.targetLook.copy(pose.target);
        rt.camAnim.active = true;
      }
    }
  }, [project]);

  // Rebuild 3D Dimension Lines & Projected Labels when project, selection, showDimensions, or viewMode changes
  useEffect(() => {
    const rt = runtimeRef.current;
    rt.selectedModuleId = selectedModuleId;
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

    if (rt.collisionBuild) {
      rt.collisionBuild.group.visible = viewMode !== 'INTERIOR';
    }

    refreshOverlayLabels();
  }, [project, selectedModuleId, showDimensions, viewMode, refreshOverlayLabels]);

  const handleApplyCameraPreset = useCallback(
    (preset: CameraPresetId) => {
      setActiveCamPreset(preset);
      const rt = runtimeRef.current;
      if (!rt.camera || !rt.controls) return;
      const pose = computeCameraPoseForPreset(preset, project);
      if (rt.prefersReducedMotion) {
        rt.camera.position.copy(pose.position);
        rt.controls.target.copy(pose.target);
        rt.controls.update();
      } else {
        rt.camAnim.targetPos.copy(pose.position);
        rt.camAnim.targetLook.copy(pose.target);
        rt.camAnim.active = true;
      }
    },
    [project]
  );

  // High-DPI PNG Snapshot Exporter (composites WebGL canvas + CAD stamp + live millimeter labels)
  const handleExportPng = useCallback(async () => {
    const rt = runtimeRef.current;
    if (!rt.renderer || !rt.scene || !rt.camera) return;

    rt.renderer.render(rt.scene, rt.camera);
    const glCanvas = rt.renderer.domElement;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = glCanvas.width;
    outCanvas.height = glCanvas.height;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    const dpr = glCanvas.width / Math.max(1, glCanvas.clientWidth);
    ctx.drawImage(glCanvas, 0, 0);

    // Draw projected dimension & part labels onto PNG snapshot so exported CAD sheets include exact mm values
    const projVec = new THREE.Vector3();
    ctx.textBaseline = 'middle';
    for (const lbl of rt.activeLabels) {
      projVec.copy(lbl.worldPos).project(rt.camera);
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
          : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(sx - boxW / 2, sy - boxH / 2, boxW, boxH);

      ctx.fillStyle =
        lbl.tone === 'amber' || lbl.tone === 'slope' ? '#E59934' : '#F3F4F6';
      ctx.fillText(fullText, sx - boxW / 2 + padX, sy);
    }

    // Technical CAD title stamp in bottom-left corner
    const stampH = 28 * dpr;
    ctx.fillStyle = 'rgba(9, 10, 13, 0.88)';
    ctx.fillRect(12 * dpr, outCanvas.height - stampH - 12 * dpr, 460 * dpr, stampH);
    ctx.strokeStyle = 'rgba(229, 153, 52, 0.45)';
    ctx.strokeRect(12 * dpr, outCanvas.height - stampH - 12 * dpr, 460 * dpr, stampH);
    ctx.fillStyle = '#E59934';
    ctx.font = `600 ${Math.round(11 * dpr)}px Segoe UI, sans-serif`;
    ctx.fillText(
      `StolarzCAD 3D  |  ${project.name}`,
      22 * dpr,
      outCanvas.height - stampH / 2 - 12 * dpr
    );

    const safeSlug =
      project.name
        .toLowerCase()
        .replace(/[^a-z0-9ąćęłńóśźż-]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'projekt-3d';
    const fileName = `${safeSlug}-widok-3d.png`;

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

    // Browser download fallback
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

  // Combine 3D geometric sweep collision reports with engine SLOPE_DOOR_COLLISION warnings
  const engineSlopeWarnings: EngineeringWarning[] = useMemo(
    () => calculation.warnings.filter((w) => w.code === 'SLOPE_DOOR_COLLISION'),
    [calculation.warnings]
  );

  const primaryCollision = collisionReports[0] ?? null;
  const fallbackEngineSlopeWarn = !primaryCollision ? engineSlopeWarnings[0] ?? null : null;

  const visibleModules = useMemo(() => getVisibleModules(project), [project]);
  const selectedModule = useMemo(
    () => visibleModules.find((m) => m.id === selectedModuleId) ?? null,
    [visibleModules, selectedModuleId]
  );

  const openPercent = Math.round(Math.max(0, Math.min(1, openProgress)) * 100);

  return (
    <div className="vp3d-root" aria-label="Interaktywny podgląd CAD 3D zabudowy meblowej">
      {/* Top HUD Controls */}
      <div className="vp3d-hud-top">
        <div className="vp3d-hud-cluster">
          <div className="tabs" role="tablist" aria-label="Tryb wizualizacji 3D">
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
            Wymiary mm
          </button>
        </div>

        <div className="vp3d-hud-cluster">
          <div className="tabs" role="group" aria-label="Rzuty kamery CAD">
            <button
              type="button"
              className={`tab ${activeCamPreset === 'FRONT' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('FRONT')}
            >
              Przód
            </button>
            <button
              type="button"
              className={`tab ${activeCamPreset === 'ISO' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('ISO')}
            >
              Izometria
            </button>
            <button
              type="button"
              className={`tab ${activeCamPreset === 'TOP' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('TOP')}
            >
              Góra
            </button>
            <button
              type="button"
              className={`tab ${activeCamPreset === 'SIDE_SLOPE' ? 'tab-active' : ''}`}
              onClick={() => handleApplyCameraPreset('SIDE_SLOPE')}
            >
              Bok / Skos
            </button>
          </div>

          <div className="vp3d-hud-divider" />

          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={handleExportPng}
            title="Zapisz rzut techniczny 3D z wymiarami do pliku PNG"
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

      {/* Real-time 3D Attic Slope Door Collision Alert Badge */}
      {primaryCollision && (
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

      {!primaryCollision && fallbackEngineSlopeWarn && (
        <button
          type="button"
          className="vp3d-collision-banner"
          onClick={() => {
            if (fallbackEngineSlopeWarn.moduleId) {
              onSelectModule(fallbackEngineSlopeWarn.moduleId);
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
              <span>{fallbackEngineSlopeWarn.title}</span>
            </div>
            <div className="vp3d-collision-desc">{fallbackEngineSlopeWarn.recommendation}</div>
          </div>
        </button>
      )}

      {/* WebGL Host Container */}
      <div
        ref={hostRef}
        className={`vp3d-canvas-host ${hoverInteractive ? 'vp3d-hover-interactive' : ''}`}
      />

      {/* Projected 2D CAD Millimeter & Exploded Part Symbol Layer */}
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
      {visibleModules.length === 0 && (
        <div className="vp3d-empty-overlay">
          <div className="vp3d-empty-card">
            <div className="section-title" style={{ marginBottom: 6 }}>
              Pusta scena 3D
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)' }}>
              Dodaj szafkę kuchenną lub szafę wnękową z katalogu po lewej stronie albo wczytaj
              gotowy projekt wzorcowy z paska górnego.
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

      {/* Bottom HUD Status & Kinematic Open Slider */}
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
            </>
          ) : (
            <>
              <span className="tabular-nums" style={{ color: 'var(--ink-primary)', fontWeight: 600 }}>
                {visibleModules.length} mod.
              </span>
              <span>Kliknij front lub szufladę w 3D, aby otworzyć i zaznaczyć moduł</span>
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
