import {
  CabinetModule,
  FillerAndTrimSpec,
  ModuleKind,
  ZoneType,
} from '../types/domain';
import { DEFAULT_DRAWER_SPEC } from './frontAndKitchenCalc';
import { DEFAULT_SLIDING_SYSTEM } from './slidingDoorCalc';
import { DEFAULT_ATTIC_SLOPE } from './wardrobeAtticCalc';

interface ModuleTemplateInfo {
  codePrefix: string;
  name: string;
  zone: ZoneType;
  widthMm: number;
  secondaryWidthMm?: number;
  heightMm: number;
  depthMm: number;
  yMm: number;
  doorCount: number;
  hingeSide: CabinetModule['hingeSide'];
  shelfCount: number;
  handleSystem: CabinetModule['handleSystem'];
  plinthHeightMm: number;
  includePlinthBoard: boolean;
}

const MODULE_TEMPLATES: Record<ModuleKind, ModuleTemplateInfo> = {
  BASE_DOORS: {
    codePrefix: 'K-D',
    name: 'Szafka dolna drzwiowa 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 1,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_DRAWERS: {
    codePrefix: 'K-SZ',
    name: 'Szafka dolna 3 szuflady 800',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_INDUCTION_DRAWERS: {
    codePrefix: 'K-IND',
    name: 'Szafka pod płytę indukcyjną 800 (3 szuflady + osłona termiczna)',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_CARGO: {
    codePrefix: 'K-CRG',
    name: 'Szafka dolna Cargo 200',
    zone: 'KITCHEN',
    widthMm: 200,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_SINK: {
    codePrefix: 'K-ZL',
    name: 'Szafka dolna pod zlew 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_DISHWASHER: {
    codePrefix: 'K-ZM',
    name: 'Zmywarka w zabudowie 600 (front + cokół)',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_OVEN: {
    codePrefix: 'K-PK',
    name: 'Szafka dolna pod piekarnik 600 + szuflada',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_CORNER_BLIND: {
    codePrefix: 'K-NR',
    name: 'Szafka narożna prosta (ślepa) 1050',
    zone: 'KITCHEN',
    widthMm: 1050,
    secondaryWidthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 1,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_CORNER_L: {
    codePrefix: 'K-NL',
    name: 'Szafka narożna L 900×900 (front łamany)',
    zone: 'KITCHEN',
    widthMm: 900,
    secondaryWidthMm: 900,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 2,
    hingeSide: 'LEFT',
    shelfCount: 1,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_CORNER_MAGIC: {
    codePrefix: 'K-MGC',
    name: 'Szafka narożna Magic Corner / LeMans 1050',
    zone: 'KITCHEN',
    widthMm: 1050,
    secondaryWidthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_WASTE_SORTER: {
    codePrefix: 'K-SRT',
    name: 'Szafka dolna z sortownikiem na śmieci 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_OPEN_WINE: {
    codePrefix: 'K-WIN',
    name: 'Regał otwarty / butelczarka 300',
    zone: 'KITCHEN',
    widthMm: 300,
    heightMm: 760,
    depthMm: 560,
    yMm: 0,
    doorCount: 0,
    hingeSide: 'LEFT',
    shelfCount: 4,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  BASE_ISLAND: {
    codePrefix: 'K-WYS',
    name: 'Moduł wyspowy / półwyspowy 900 (plecy widoczne)',
    zone: 'KITCHEN',
    widthMm: 900,
    heightMm: 760,
    depthMm: 600,
    yMm: 0,
    doorCount: 2,
    hingeSide: 'SPLIT',
    shelfCount: 1,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  WALL_DOORS: {
    codePrefix: 'K-G',
    name: 'Szafka górna wisząca 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 2,
    hingeSide: 'SPLIT',
    shelfCount: 2,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_FLAP_SINGLE: {
    codePrefix: 'K-KL',
    name: 'Szafka górna z klapą HK 800',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 400,
    depthMm: 330,
    yMm: 1820,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 1,
    handleSystem: 'TIP_ON',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_FLAP_BIFOLD: {
    codePrefix: 'K-HF',
    name: 'Szafka górna klapa łamana HF 800',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 2,
    hingeSide: 'LEFT',
    shelfCount: 2,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_CARGO: {
    codePrefix: 'K-GC',
    name: 'Szafka górna Cargo na przyprawy 200',
    zone: 'KITCHEN',
    widthMm: 200,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_HOOD_INSERT: {
    codePrefix: 'K-OK',
    name: 'Szafka górna pod okap wkład 800',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 2,
    hingeSide: 'SPLIT',
    shelfCount: 2,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_DISH_DRYER: {
    codePrefix: 'K-OC',
    name: 'Szafka górna z ociekarką INOX 800 (bez pełnego dna)',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 2,
    hingeSide: 'SPLIT',
    shelfCount: 0,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_CORNER_L: {
    codePrefix: 'K-GNL',
    name: 'Szafka górna narożna L 600×600',
    zone: 'KITCHEN',
    widthMm: 600,
    secondaryWidthMm: 600,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 2,
    hingeSide: 'LEFT',
    shelfCount: 2,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_CORNER_DIAG45: {
    codePrefix: 'K-GD45',
    name: 'Szafka górna narożna diagonalna 45° 600×600',
    zone: 'KITCHEN',
    widthMm: 600,
    secondaryWidthMm: 600,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 2,
    handleSystem: 'DROP_FRONT_WALL',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_VITRINE_GLASS: {
    codePrefix: 'K-WIT',
    name: 'Witryna przeszklona BelViso Glass 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 760,
    depthMm: 330,
    yMm: 1460,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 2,
    handleSystem: 'TIP_ON',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  WALL_MEZZANINE: {
    codePrefix: 'K-ANT',
    name: 'Antresola głęboka podsufitowa 800×360×560',
    zone: 'KITCHEN',
    widthMm: 800,
    heightMm: 360,
    depthMm: 560,
    yMm: 2160,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 0,
    handleSystem: 'TIP_ON',
    plinthHeightMm: 0,
    includePlinthBoard: false,
  },
  TALL_FRIDGE: {
    codePrefix: 'K-LOD',
    name: 'Słupek wysoki pod lodówkę 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 2120,
    depthMm: 580,
    yMm: 0,
    doorCount: 2,
    hingeSide: 'LEFT',
    shelfCount: 1,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  TALL_OVEN_MICRO: {
    codePrefix: 'K-SL',
    name: 'Słupek piekarnik + mikrofala 600',
    zone: 'KITCHEN',
    widthMm: 600,
    heightMm: 2120,
    depthMm: 580,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 2,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  TALL_PANTRY: {
    codePrefix: 'K-SP',
    name: 'Słupek spiżarniany wysoki 450',
    zone: 'KITCHEN',
    widthMm: 450,
    heightMm: 2120,
    depthMm: 580,
    yMm: 0,
    doorCount: 1,
    hingeSide: 'LEFT',
    shelfCount: 5,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 100,
    includePlinthBoard: true,
  },
  WARDROBE_HINGED: {
    codePrefix: 'S-UCH',
    name: 'Szafa wnękowa uchylna 1200',
    zone: 'WARDROBE',
    widthMm: 1200,
    heightMm: 2480,
    depthMm: 620,
    yMm: 0,
    doorCount: 2,
    hingeSide: 'SPLIT',
    shelfCount: 4,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 80,
    includePlinthBoard: true,
  },
  WARDROBE_SLIDING: {
    codePrefix: 'S-PRZ',
    name: 'Szafa wnękowa przesuwna Starke 2000',
    zone: 'WARDROBE',
    widthMm: 2000,
    heightMm: 2500,
    depthMm: 650,
    yMm: 0,
    doorCount: 2,
    hingeSide: 'SPLIT',
    shelfCount: 4,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 60,
    includePlinthBoard: true,
  },
  WARDROBE_ATTIC_SLOPED: {
    codePrefix: 'S-POD',
    name: 'Szafa pod skosem na poddaszu (ścianka kolankowa 100 cm)',
    zone: 'WARDROBE',
    widthMm: 2000,
    heightMm: 2480,
    depthMm: 620,
    yMm: 0,
    doorCount: 3,
    hingeSide: 'RIGHT',
    shelfCount: 4,
    handleSystem: 'STANDARD_HANDLE',
    plinthHeightMm: 80,
    includePlinthBoard: true,
  },
};

function generateUniqueCode(
  prefix: string,
  existingModules: CabinetModule[]
): string {
  const taken = new Set(existingModules.map((m) => m.code.toUpperCase()));
  let n = 1;
  while (taken.has(`${prefix}${n}`.toUpperCase())) {
    n += 1;
  }
  return `${prefix}${n}`;
}

/**
 * Creates a fully-populated, ready-to-render `CabinetModule` for any of the 29 `ModuleKind`s,
 * automatically positioned beside existing modules in the same elevation band.
 */
export function createDefaultModule(
  kind: ModuleKind,
  existingModules: CabinetModule[] = []
): CabinetModule {
  const tpl = MODULE_TEMPLATES[kind];
  const code = generateUniqueCode(tpl.codePrefix, existingModules);
  const id = `mod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const peer = existingModules.find((m) => m.zone === tpl.zone) ?? existingModules[0];
  const frontDecorId =
    kind === 'WALL_VITRINE_GLASS'
      ? 'VIYAR_BELVISO_GLASS_GRAPHITE'
      : peer
        ? peer.frontDecorId
        : 'CASHMERE_MAT';
  const corpusDecorId = peer ? peer.corpusDecorId : 'OAK_ARTISAN';

  const isMezzanineBand = tpl.yMm >= 2000;
  const isUpperBand = tpl.yMm > 500 && tpl.yMm < 2000;
  const bandPeers = existingModules.filter((m) => {
    if (m.rotationDeg !== 0) return false;
    const peerIsMezz = m.yMm >= 2000;
    const peerIsUpper = m.yMm > 500 && m.yMm < 2000;
    return (
      peerIsMezz === isMezzanineBand &&
      peerIsUpper === isUpperBand &&
      m.zone === tpl.zone
    );
  });

  const nextXMm =
    bandPeers.length > 0
      ? Math.max(...bandPeers.map((m) => m.xMm + m.widthMm))
      : 0;

  const trims: FillerAndTrimSpec = {
    leftFillerWidthMm: 0,
    rightFillerWidthMm: 0,
    topFillerHeightMm: 0,
    leftVisiblePanel: false,
    rightVisiblePanel: false,
    plinthHeightMm: tpl.plinthHeightMm,
    includePlinthBoard: tpl.includePlinthBoard,
  };

  const base: CabinetModule = {
    id,
    code,
    name: tpl.name,
    zone: tpl.zone,
    kind,
    xMm: nextXMm,
    yMm: tpl.yMm,
    zMm: 0,
    rotationDeg: 0,
    widthMm: tpl.widthMm,
    secondaryWidthMm: tpl.secondaryWidthMm,
    heightMm: tpl.heightMm,
    depthMm: tpl.depthMm,
    doorCount: tpl.doorCount,
    hingeSide: tpl.hingeSide,
    shelfCount: tpl.shelfCount,
    handleSystem: tpl.handleSystem,
    dropFrontWallMm:
      tpl.handleSystem === 'DROP_FRONT_WALL' ? 18 : undefined,
    ovenHeightMm:
      kind === 'BASE_OVEN' || kind === 'TALL_OVEN_MICRO' ? 595 : undefined,
    microwaveHeightMm: kind === 'TALL_OVEN_MICRO' ? 380 : undefined,
    fridgeBottomFrontHeightMm: kind === 'TALL_FRIDGE' ? 716 : undefined,
    cooktop:
      kind === 'BASE_INDUCTION_DRAWERS'
        ? { kind: 'INDUCTION_80', mountMode: 'SURFACE_OVERLAY' }
        : undefined,
    hoodElevationMm: kind === 'WALL_HOOD_INSERT' ? 60 : undefined,
    vitrineFrameColor:
      kind === 'WALL_VITRINE_GLASS' ? 'BLACK_ANODIZED' : undefined,
    frontDecorId,
    corpusDecorId,
    grainMode: 'LENGTH',
    trims,
  };

  if (kind === 'BASE_DRAWERS' || kind === 'BASE_INDUCTION_DRAWERS') {
    base.drawers = { ...DEFAULT_DRAWER_SPEC, count: 3 };
  } else if (kind === 'TALL_OVEN_MICRO') {
    base.drawers = { ...DEFAULT_DRAWER_SPEC, count: 2 };
  } else if (kind === 'BASE_OVEN') {
    base.drawers = { ...DEFAULT_DRAWER_SPEC, count: 1 };
  }

  if (kind === 'WARDROBE_HINGED') {
    base.wardrobeSections = [
      {
        id: `${id}-sec-1`,
        shelfCount: 1,
        hasHangingRod: true,
        internalDrawersCount: 2,
        hingeSpacerWidthMm: 30,
      },
      {
        id: `${id}-sec-2`,
        shelfCount: 4,
        hasHangingRod: false,
        internalDrawersCount: 0,
        hingeSpacerWidthMm: 30,
      },
    ];
  } else if (kind === 'WARDROBE_SLIDING') {
    base.slidingSystem = JSON.parse(JSON.stringify(DEFAULT_SLIDING_SYSTEM));
    base.drawers = {
      ...DEFAULT_DRAWER_SPEC,
      count: 2,
      runnerBrand: 'MULLER_BOX_PROFI',
      autoFitRunnerLength: true,
    };
    base.wardrobeSections = [
      {
        id: `${id}-sec-1`,
        shelfCount: 2,
        hasHangingRod: true,
        internalDrawersCount: 2,
        hingeSpacerWidthMm: 30,
      },
      {
        id: `${id}-sec-2`,
        shelfCount: 5,
        hasHangingRod: false,
        internalDrawersCount: 0,
        hingeSpacerWidthMm: 0,
      },
    ];
  } else if (kind === 'WARDROBE_ATTIC_SLOPED') {
    base.atticSlope = {
      ...DEFAULT_ATTIC_SLOPE,
      leftKneeHeightMm: 1000,
      rightKneeHeightMm: 1000,
      backKneeHeightMm: 1000,
    };
    base.drawers = {
      ...DEFAULT_DRAWER_SPEC,
      count: 3,
      runnerBrand: 'MULLER_BOX_PROFI',
      autoFitRunnerLength: true,
    };
    base.wardrobeSections = [
      {
        id: `${id}-sec-1`,
        shelfCount: 2,
        hasHangingRod: false,
        internalDrawersCount: 0,
        hingeSpacerWidthMm: 30,
      },
      {
        id: `${id}-sec-2`,
        shelfCount: 2,
        hasHangingRod: true,
        internalDrawersCount: 2,
        hingeSpacerWidthMm: 30,
      },
      {
        id: `${id}-sec-3`,
        shelfCount: 4,
        hasHangingRod: false,
        internalDrawersCount: 0,
        hingeSpacerWidthMm: 30,
      },
    ];
  }

  return base;
}
