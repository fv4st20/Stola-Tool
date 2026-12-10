export { Viewport3D, type View3DMode, type Viewport3DProps } from './Viewport3D';
export {
  MaterialLibrary3D,
  VIEWPORT_COUNTERTOP_SPECS,
  VIEWPORT_DECOR_SPECS,
} from './MaterialLibrary3D';
export { buildAtticSlopeRoom3D, evalRoomCeilingWorldY } from './AtticSlopeRoom3D';
export { buildFloorPlanUnderlay3D, type FloorPlanUnderlayBuildResult } from './FloorPlanUnderlay3D';
export { buildAllCabinets3D } from './CabinetMeshBuilder';
export {
  buildRoomFixtures3D,
  getFixtureWorldPlacement,
  type RoomFixturesBuildResult,
} from './RoomFixtures3D';
export {
  computeMagneticSnap2D,
  MAGNETIC_SNAP_THRESHOLD_MM,
  nextFixtureRotationDeg,
  nextModuleRotationDeg,
  SnapGuideOverlay3D,
  type DragHudStatus,
} from './InteractiveDragController3D';
export { buildCollisionDetector3D, type DoorSlopeCollisionReport } from './CollisionDetector3D';
export { buildDimensionOverlay3D, type ProjectedOverlayLabel } from './DimensionOverlay3D';
