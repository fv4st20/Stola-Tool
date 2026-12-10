import React from 'react';
import type { GrainMode, ModuleKind, RoomFixtureKind } from '../../types/domain';

export interface SvgIconProps {
  size?: number;
  className?: string;
  title?: string;
}

const baseProps = (size = 16, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export const BrandCaliperIcon: React.FC<SvgIconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)} viewBox="0 0 20 20">
    <path d="M3 4.5h14M3 4.5v11h14v-11" strokeOpacity="0.45" />
    <path d="M6.5 4.5v11M13.5 4.5v6.5M6.5 10h7" />
    <path d="M3 2.5v2M7 2.5v1.5M11 2.5v2M15 2.5v1.5M17 2.5v2" />
    <circle cx="10" cy="12.75" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const BlueprintPlanIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="2" y="2.5" width="12" height="11" rx="1" />
    <path d="M2 7.5h7.5M9.5 2.5v7M9.5 11.5v2M5.5 7.5v6" />
  </svg>
);

export const ViyarSwatchIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="2.2" y="2.5" width="5.2" height="11" rx="1" />
    <path d="M7.4 4.2l3.4-1.2a1 1 0 0 1 1.28.6l1.5 4.2a1 1 0 0 1-.48 1.22L7.4 12" />
    <circle cx="4.8" cy="11" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const ViyarExportIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3 13.5h10M8 2.5v7.5M5.2 7.2L8 10l2.8-2.8" />
    <path d="M2.5 4.5v-1a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v1" strokeOpacity="0.55" />
  </svg>
);

export const CrosshairCalibrateIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="8" cy="8" r="4.8" />
    <path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3" />
  </svg>
);

export const CrossSectionIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3" y="2.5" width="10" height="11" rx="0.8" />
    <path d="M3 6.2h7M3 10h7M10 2.5v11" />
    <path d="M1.5 8h13" strokeDasharray="2 1.5" />
  </svg>
);

export const Rotate90Icon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12.5 6.5A4.8 4.8 0 1 0 13 9.5" />
    <path d="M12.8 3.2v3.3H9.5" />
  </svg>
);

export const UndoIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.5 6.5H10a3.5 3.5 0 1 1 0 7H6.5" />
    <path d="M6 4L3.5 6.5 6 9" />
  </svg>
);

export const RedoIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12.5 6.5H6a3.5 3.5 0 1 0 0 7h3.5" />
    <path d="M10 4l2.5 2.5L10 9" />
  </svg>
);

export const RulerRoomIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="2" y="3" width="12" height="10" rx="1" />
    <path d="M5 3v2.5M8 3v3.5M11 3v2.5M2 8h2.5" />
  </svg>
);

export const PresetLayersIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M8 2.2L14 5.5 8 8.8 2 5.5 8 2.2z" />
    <path d="M2 8.5L8 11.8 14 8.5" />
    <path d="M2 11.2L8 14.5 14 11.2" />
  </svg>
);

export const SaveDiskIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3 2.5h8.2L13.5 4.8V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" />
    <path d="M5 2.5v3.5h5V2.5M4.5 13.5v-4h7v4" />
  </svg>
);

export const FolderOpenIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2 4a1 1 0 0 1 1-1h3.2l1.4 1.6H13a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4z" />
    <path d="M2.2 7h11.6" />
  </svg>
);

export const SpreadsheetIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.2" />
    <path d="M2.2 6h11.6M2.2 9.8h11.6M6.5 6v7.8" />
  </svg>
);

export const PlusIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M8 3.2v9.6M3.2 8h9.6" />
  </svg>
);

export const CopyIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="5.2" y="5.2" width="8.3" height="8.3" rx="1" />
    <path d="M3.5 10.8H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h6.8a1 1 0 0 1 1 1v.5" />
  </svg>
);

export const TrashIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.8 4.2h10.4M6 4.2V2.8h4v1.4M4.2 4.2l.6 9a1 1 0 0 0 1 .9h4.4a1 1 0 0 0 1-.9l.6-9" />
    <path d="M6.8 7v4M9.2 7v4" />
  </svg>
);

export const ChevronUpIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 10l4-4 4 4" />
  </svg>
);

export const ChevronDownIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 6l4 4 4-4" />
  </svg>
);

export const ChevronRightIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 4l4 4-4 4" />
  </svg>
);

export const SearchIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="7" cy="7" r="4.3" />
    <path d="M10.3 10.3L13.5 13.5" />
  </svg>
);

export const CloseIcon: React.FC<SvgIconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
);

export const SlidersIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
    <circle cx="5.5" cy="4.5" r="1.4" fill="var(--bg-surface)" />
    <circle cx="10.5" cy="8" r="1.4" fill="var(--bg-surface)" />
    <circle cx="7" cy="11.5" r="1.4" fill="var(--bg-surface)" />
  </svg>
);

export const AlertTriangleIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M8 2.3L14.2 13a.6.6 0 0 1-.52.9H2.32a.6.6 0 0 1-.52-.9L8 2.3z" />
    <path d="M8 6.4v3.4" />
    <circle cx="8" cy="11.8" r="0.7" fill="currentColor" stroke="none" />
  </svg>
);

export const CheckCircleIcon: React.FC<SvgIconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="8" cy="8" r="5.8" />
    <path d="M5.4 8.2l1.8 1.8 3.6-3.8" />
  </svg>
);

export const HingeCupIcon: React.FC<SvgIconProps> = ({ size = 13, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="8" cy="8" r="4.2" />
    <circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none" />
    <path d="M2.2 5v6" />
  </svg>
);

export const AngleBevelIcon: React.FC<SvgIconProps> = ({ size = 13, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.5 13.2h11M2.5 13.2L11.8 3.8" />
    <path d="M7.8 13.2a5.2 5.2 0 0 0-1.6-3.7" />
  </svg>
);

export const GrainDirectionIcon: React.FC<{ mode: GrainMode; size?: number }> = ({
  mode,
  size = 13,
}) => {
  if (mode === 'NONE') {
    return (
      <svg {...baseProps(size)}>
        <circle cx="8" cy="8" r="4.5" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (mode === 'WIDTH') {
    return (
      <svg {...baseProps(size)}>
        <path d="M8 2.5v11M5.5 5L8 2.5 10.5 5M5.5 11L8 13.5 10.5 11" />
      </svg>
    );
  }
  return (
    <svg {...baseProps(size)}>
      <path d="M2.5 8h11M5 5.5L2.5 8 5 10.5M11 5.5L13.5 8 11 10.5" />
    </svg>
  );
};

/**
 * Crisp 24x24 CAD orthographic schematic thumbnail for all 16 ModuleKinds
 */
export const ModuleSchematicThumb: React.FC<{ kind: ModuleKind; size?: number }> = ({
  kind,
  size = 24,
}) => {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (kind) {
    case 'BASE_DOORS':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="14" rx="1" />
          <path d="M12 4v14M6 20h12M6 18v2M18 18v2" />
          <path d="M10 9.5v2M14 9.5v2" />
        </svg>
      );
    case 'BASE_DRAWERS':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="14" rx="1" />
          <path d="M4 8.2h16M4 13h16M10 6.1h4M10 10.6h4M10 15.5h4M6 18v2h12v-2" />
        </svg>
      );
    case 'BASE_SINK':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="16" height="13" rx="1" />
          <path d="M4 8.5h16M12 8.5v9.5M8 2.5v2.5M8 2.5h2.5" />
          <path d="M6 18v2h12v-2" />
        </svg>
      );
    case 'BASE_DISHWASHER':
      return (
        <svg {...p}>
          <rect x="4.5" y="4" width="15" height="14" rx="1" strokeDasharray="2.5 2" />
          <path d="M7.5 7h9M6 18v2h12v-2" />
          <circle cx="12" cy="12" r="2.2" />
        </svg>
      );
    case 'BASE_OVEN':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="14" rx="1" />
          <rect x="6.2" y="6.2" width="11.6" height="6.8" rx="0.8" />
          <path d="M4 15h16M10 16.5h4M6 18v2h12v-2" />
        </svg>
      );
    case 'BASE_CORNER_BLIND':
      return (
        <svg {...p}>
          <rect x="3" y="5" width="18" height="13" rx="1" />
          <path d="M11 5v13M5 7v9M7 7v9" strokeOpacity="0.65" />
          <path d="M13 10.5v2M5 18v2h14v-2" />
        </svg>
      );
    case 'BASE_CORNER_L':
      return (
        <svg {...p}>
          <path d="M4 4h16v8h-8v8H4V4z" />
          <path d="M12 12L4 4" strokeOpacity="0.45" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'BASE_CARGO':
      return (
        <svg {...p}>
          <rect x="7.5" y="4" width="9" height="14" rx="1" />
          <path d="M9.5 7.5h5M9.5 11h5M9.5 14.5h5" />
          <path d="M8.5 18v2h7v-2" />
        </svg>
      );
    case 'BASE_INDUCTION_DRAWERS':
      return (
        <svg {...p}>
          <path d="M3 4h18" strokeWidth="2" />
          <circle cx="8" cy="2.4" r="0.9" />
          <circle cx="12" cy="2.4" r="0.9" />
          <circle cx="16" cy="2.4" r="0.9" />
          <rect x="4" y="5" width="16" height="13" rx="1" />
          <path d="M4 8h16M4 13h16M10 10.5h4M10 15.5h4M6 18v2h12v-2" />
        </svg>
      );
    case 'BASE_CORNER_MAGIC':
      return (
        <svg {...p}>
          <rect x="3" y="5" width="18" height="13" rx="1" />
          <path d="M11.5 5v13" />
          <rect x="5" y="8" width="5" height="3.5" rx="0.7" />
          <rect x="13" y="11" width="5.5" height="4" rx="0.7" />
          <path d="M10 9.8h4.5v1.2" strokeOpacity="0.6" />
        </svg>
      );
    case 'BASE_WASTE_SORTER':
      return (
        <svg {...p}>
          <rect x="4.5" y="4" width="15" height="14" rx="1" />
          <path d="M9.5 6.2h5M7 9.5h4.2l-.5 6.5H7.5L7 9.5zM12.8 9.5H17l-.5 6.5h-3.2l-.5-6.5z" />
          <path d="M6 18v2h12v-2" />
        </svg>
      );
    case 'BASE_OPEN_WINE':
      return (
        <svg {...p}>
          <rect x="6" y="4" width="12" height="14" rx="1" />
          <path d="M6 8.6h12M6 13.2h12M12 4v14" strokeOpacity="0.7" />
          <path d="M7.5 18v2h9v-2" />
        </svg>
      );
    case 'BASE_ISLAND':
      return (
        <svg {...p}>
          <path d="M2 4.2h20" strokeWidth="2.2" />
          <rect x="4" y="5.5" width="16" height="12.5" rx="1" />
          <path d="M12 5.5V18M6 18v2h12v-2" />
        </svg>
      );
    case 'WALL_DOORS':
      return (
        <svg {...p}>
          <rect x="4" y="3.5" width="16" height="13" rx="1" />
          <path d="M12 3.5v13M10 13.5v1.5M14 13.5v1.5" />
          <path d="M3 19.5h18" strokeOpacity="0.35" />
        </svg>
      );
    case 'WALL_FLAP_SINGLE':
      return (
        <svg {...p}>
          <rect x="3.5" y="6" width="17" height="9.5" rx="1" />
          <path d="M9.5 13h5M6 6l3-2.5" />
        </svg>
      );
    case 'WALL_FLAP_BIFOLD':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="17" height="12" rx="1" />
          <path d="M3.5 10.5h17M9.5 14h5" />
          <path d="M19 6l2 2-2 2" strokeOpacity="0.6" />
        </svg>
      );
    case 'WALL_CARGO':
      return (
        <svg {...p}>
          <rect x="7.5" y="3.5" width="9" height="13.5" rx="1" />
          <path d="M9.5 7h5M9.5 10.5h5M9.5 14h5" />
        </svg>
      );
    case 'WALL_HOOD_INSERT':
      return (
        <svg {...p}>
          <rect x="4" y="3.5" width="16" height="12.5" rx="1" />
          <path d="M10 3.5V2h4v1.5M6 16l-1.5 2.5h15L18 16M12 3.5V14" />
        </svg>
      );
    case 'WALL_DISH_DRYER':
      return (
        <svg {...p}>
          <rect x="4" y="3.5" width="16" height="13" rx="1" />
          <path d="M6.5 8.5h11M6.5 13h11" />
          <path d="M8 6.5v2M10.5 6.5v2M13 6.5v2M15.5 6.5v2M8 11v2M11 11v2M14 11v2" />
        </svg>
      );
    case 'WALL_CORNER_L':
      return (
        <svg {...p}>
          <path d="M4 3.5h16v7.5h-8.5v7.5H4V3.5z" />
          <path d="M11.5 11L4 3.5" strokeOpacity="0.45" />
        </svg>
      );
    case 'WALL_CORNER_DIAG45':
      return (
        <svg {...p}>
          <path d="M4 4h11l5 5v11H9l-5-5V4z" />
          <path d="M9 20l11-11" />
        </svg>
      );
    case 'WALL_VITRINE_GLASS':
      return (
        <svg {...p}>
          <rect x="4.5" y="3" width="15" height="15" rx="1" />
          <rect x="6.5" y="5" width="11" height="11" rx="0.5" strokeOpacity="0.65" />
          <path d="M8.5 9.5l3-3M9 12.5l5.5-5.5" strokeOpacity="0.55" />
        </svg>
      );
    case 'WALL_MEZZANINE':
      return (
        <svg {...p}>
          <path d="M2.5 3h19" strokeOpacity="0.45" />
          <rect x="4" y="5" width="16" height="7.5" rx="1" />
          <path d="M9.5 10.2h5" />
        </svg>
      );
    case 'TALL_FRIDGE':
      return (
        <svg {...p}>
          <rect x="5.5" y="2.5" width="13" height="18.5" rx="1" />
          <path d="M5.5 13.5h13M8 9v2.5M8 15.5v2" />
        </svg>
      );
    case 'TALL_OVEN_MICRO':
      return (
        <svg {...p}>
          <rect x="5.5" y="2.5" width="13" height="18.5" rx="1" />
          <path d="M5.5 6.8h13M5.5 10.5h13M5.5 15.5h13M10 18.2h4" />
        </svg>
      );
    case 'TALL_PANTRY':
      return (
        <svg {...p}>
          <rect x="6.5" y="2.5" width="11" height="18.5" rx="1" />
          <path d="M8.5 6.5h7M8.5 10.5h7M8.5 14.5h7M8.5 18h7" strokeOpacity="0.65" />
        </svg>
      );
    case 'WARDROBE_HINGED':
      return (
        <svg {...p}>
          <rect x="3.5" y="2.5" width="17" height="19" rx="1" />
          <path d="M3.5 6.8h17M12 2.5v19M10.2 12.5v2.5M13.8 12.5v2.5" />
        </svg>
      );
    case 'WARDROBE_SLIDING':
      return (
        <svg {...p}>
          <rect x="3" y="2.5" width="18" height="19" rx="1" />
          <path d="M9.5 2.5v19M14.5 2.5v19M3 9h18M3 15h18" />
        </svg>
      );
    case 'WARDROBE_ATTIC_SLOPED':
      return (
        <svg {...p}>
          <path d="M3 11.5L11.5 3H21v18.5H3V11.5z" />
          <path d="M11.5 3v18.5M3 15.5h8.5M3 18.5h8.5" />
        </svg>
      );
  }
};

/**
 * Crisp 24x24 CAD orthographic schematic thumbnail for all 10 RoomFixtureKinds
 */
export const FixtureSchematicThumb: React.FC<{ kind: RoomFixtureKind; size?: number }> = ({
  kind,
  size = 22,
}) => {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (kind) {
    case 'FRIDGE_FREESTANDING':
      return (
        <svg {...p}>
          <rect x="6" y="2.5" width="12" height="19" rx="1.2" />
          <path d="M6 13.5h12M8.5 7.5v3.5M8.5 15.5v2.5" />
        </svg>
      );
    case 'WASHING_MACHINE':
      return (
        <svg {...p}>
          <rect x="4.5" y="3.5" width="15" height="17" rx="1.2" />
          <path d="M4.5 7.2h15M7 5.3h2.5" />
          <circle cx="15.8" cy="5.3" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="12" cy="13.8" r="4" />
          <path d="M9.5 13.8c1-1.2 2-1.2 2.5 0s1.5 1.2 2.5 0" />
        </svg>
      );
    case 'TUMBLE_DRYER':
      return (
        <svg {...p}>
          <rect x="4.5" y="3.5" width="15" height="17" rx="1.2" />
          <path d="M4.5 7.2h15" />
          <circle cx="12" cy="13.8" r="4.2" strokeDasharray="2.5 1.8" />
          <circle cx="12" cy="13.8" r="1.4" />
        </svg>
      );
    case 'TV_SCREEN':
      return (
        <svg {...p}>
          <rect x="2.5" y="5" width="19" height="11.5" rx="1" />
          <path d="M8.5 19.5h7M12 16.5v3" />
          <path d="M6 8.5l3-1.5M6 11l5-2.5" strokeOpacity="0.5" />
        </svg>
      );
    case 'DISHWASHER_STANDALONE':
      return (
        <svg {...p}>
          <rect x="4.5" y="3.5" width="15" height="17" rx="1.2" />
          <path d="M4.5 7.5h15M8.5 5.5h7M7.5 11.5h9M7.5 15.5h9" />
        </svg>
      );
    case 'RANGE_COOKER_HOOD':
      return (
        <svg {...p}>
          <path d="M9.5 2.5h5v2.5l3.5 2.2H6l3.5-2.2V2.5z" />
          <rect x="5" y="11" width="14" height="9.5" rx="1" />
          <path d="M5 13.5h14" />
          <rect x="7.5" y="15.2" width="9" height="3.6" rx="0.5" />
        </svg>
      );
    case 'WINDOW_SILL':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="13.5" rx="0.8" />
          <path d="M12 4v13.5M4 11h16M2.5 18h19" />
        </svg>
      );
    case 'ROOM_DOOR':
      return (
        <svg {...p}>
          <path d="M5 20V4h2M5 20h14" />
          <path d="M5 6l11 11" />
          <path d="M19 20A14 14 0 0 0 5 6" strokeDasharray="2.2 2" />
        </svg>
      );
    case 'PLUMBING_STACK':
      return (
        <svg {...p}>
          <rect x="5" y="5" width="14" height="14" rx="1" />
          <path d="M5 19L19 5M5 12l7-7M12 19l7-7" strokeOpacity="0.45" />
          <circle cx="12" cy="12" r="3.2" fill="var(--bg-canvas)" />
        </svg>
      );
    case 'RADIATOR':
      return (
        <svg {...p}>
          <rect x="3.5" y="6.5" width="17" height="11" rx="1.2" />
          <path d="M7 6.5v11M10.3 6.5v11M13.7 6.5v11M17 6.5v11M2 9h1.5M2 15h1.5" />
        </svg>
      );
  }
};
