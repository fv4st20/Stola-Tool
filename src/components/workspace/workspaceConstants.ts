import {
  getAllDecors,
  solveAtticSlopeFromBlueprintLines,
} from '../../engine';
import type {
  AtticBlueprintLines,
  BoardThicknessMm,
  BuiltinDecorId,
  DecorId,
  EdgeThicknessMm,
  FrontMillingProfile,
  GrainMode,
  HandleSystem,
  HardwareItem,
  MaterialDecorSpec,
  ModuleKind,
  PartCategory,
  RoomFixtureKind,
  ViyarMaterialCategory,
  ZoneType,
} from '../../types/domain';

export const BUILTIN_DECOR_UI_MAP: Record<BuiltinDecorId, MaterialDecorSpec> = {
  WHITE_ALPINE: {
    id: 'WHITE_ALPINE',
    name: 'Biel Alpejska',
    hexColor: '#F2F4F7',
    hasWoodGrain: false,
    brand: 'Kronospan',
    viyarArticleCode: '8685 BS',
    viyarEdgeArticleCode: 'ABS 22×0.8 Biel 8685',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 0.8,
  },
  CASHMERE_MAT: {
    id: 'CASHMERE_MAT',
    name: 'Kaszmir Mat',
    hexColor: '#C8BEB4',
    hasWoodGrain: false,
    brand: 'Kronospan',
    viyarArticleCode: '5981 BS',
    viyarEdgeArticleCode: 'ABS 22×2.0 Kaszmir 5981',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  ANTHRACITE_MAT: {
    id: 'ANTHRACITE_MAT',
    name: 'Antracyt Mat',
    hexColor: '#3A3E47',
    hasWoodGrain: false,
    brand: 'Kronospan',
    viyarArticleCode: '0164 PE',
    viyarEdgeArticleCode: 'ABS 22×0.8 Antracyt 0164',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 0.8,
  },
  BLACK_MAT: {
    id: 'BLACK_MAT',
    name: 'Czarny Mat',
    hexColor: '#1B1D22',
    hasWoodGrain: false,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: 'U999 ST9',
    viyarEdgeArticleCode: 'ABS 22×2.0 U999',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  OAK_ARTISAN: {
    id: 'OAK_ARTISAN',
    name: 'Dąb Artisan',
    hexColor: '#B88454',
    hasWoodGrain: true,
    brand: 'Kronospan',
    viyarArticleCode: '5527 SN',
    viyarEdgeArticleCode: 'ABS 22×2.0 Dąb Artisan',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  OAK_HALIFAX: {
    id: 'OAK_HALIFAX',
    name: 'Dąb Halifax Naturalny',
    hexColor: '#9A6E44',
    hasWoodGrain: true,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: 'H1180 ST37',
    viyarEdgeArticleCode: 'ABS 23×2.0 H1180 ST37',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  WALNUT_WARM: {
    id: 'WALNUT_WARM',
    name: 'Orzech Ciepły',
    hexColor: '#6D462F',
    hasWoodGrain: true,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: 'H3734 ST9',
    viyarEdgeArticleCode: 'ABS 23×2.0 H3734',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  MIRROR_SILVER: {
    id: 'MIRROR_SILVER',
    name: 'Lustro Srebrne 4 mm',
    hexColor: '#B9C8D6',
    hasWoodGrain: false,
    isReflective: true,
    isGlass: true,
    brand: 'Viyar Szkło',
    viyarArticleCode: 'MIR-4-AG',
    viyarCategory: 'GLASS_MIRROR',
    defaultThicknessMm: 4,
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
    recommendedEdgeMm: 0,
  },
  LACOBEL_WHITE: {
    id: 'LACOBEL_WHITE',
    name: 'Szkło Lacobel Białe 4 mm',
    hexColor: '#E8F1F5',
    hasWoodGrain: false,
    isGlass: true,
    brand: 'Viyar Szkło',
    viyarArticleCode: 'LAC-9003-4',
    viyarCategory: 'GLASS_MIRROR',
    defaultThicknessMm: 4,
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
    recommendedEdgeMm: 0,
  },
  HDF_RAW: {
    id: 'HDF_RAW',
    name: 'HDF Biały / Surowy 3 mm',
    hexColor: '#D5CEC2',
    hasWoodGrain: false,
    brand: 'Kronospan (Viyar.pl)',
    viyarArticleCode: 'HDF-3-WHT',
    viyarCategory: 'HDF_BOARD',
    defaultThicknessMm: 3,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 0,
  },
  VIYAR_EGGER_W1000_ST9: {
    id: 'VIYAR_EGGER_W1000_ST9',
    name: 'Egger W1000 ST9 Biały Premium',
    hexColor: '#F5F6F8',
    hasWoodGrain: false,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: '84219 / W1000 ST9',
    viyarEdgeArticleCode: '91204 (Egger ABS 23×0.8 W1000)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 0.8,
  },
  VIYAR_EGGER_U702_ST9: {
    id: 'VIYAR_EGGER_U702_ST9',
    name: 'Egger U702 ST9 Kaszmir Szary',
    hexColor: '#C5B9B0',
    hasWoodGrain: false,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: '84312 / U702 ST9',
    viyarEdgeArticleCode: '91340 (Egger ABS 23×2.0 U702)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  VIYAR_EGGER_H1180_ST37: {
    id: 'VIYAR_EGGER_H1180_ST37',
    name: 'Egger H1180 ST37 Dąb Halifax',
    hexColor: '#A17449',
    hasWoodGrain: true,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: '85108 / H1180 ST37',
    viyarEdgeArticleCode: '91882 (Egger ABS 23×2.0 H1180)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  VIYAR_EGGER_H3303_ST10: {
    id: 'VIYAR_EGGER_H3303_ST10',
    name: 'Egger H3303 ST10 Dąb Hamilton',
    hexColor: '#B3885A',
    hasWoodGrain: true,
    brand: 'Egger (Viyar.pl)',
    viyarArticleCode: '84920 / H3303 ST10',
    viyarEdgeArticleCode: '91750 (Egger ABS 23×2.0 H3303)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  VIYAR_KRONO_5527_SN: {
    id: 'VIYAR_KRONO_5527_SN',
    name: 'Kronospan 5527 SN Dąb Artisan',
    hexColor: '#B88454',
    hasWoodGrain: true,
    brand: 'Kronospan (Viyar.pl)',
    viyarArticleCode: '77410 / 5527 SN',
    viyarEdgeArticleCode: '90412 (Rehau ABS 22×2.0 5527)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  VIYAR_KRONO_K003_PW: {
    id: 'VIYAR_KRONO_K003_PW',
    name: 'Kronospan K003 PW Dąb Craft Złoty',
    hexColor: '#AF7841',
    hasWoodGrain: true,
    brand: 'Kronospan (Viyar.pl)',
    viyarArticleCode: '77592 / K003 PW',
    viyarEdgeArticleCode: '90518 (Rehau ABS 22×2.0 K003)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 2,
  },
  VIYAR_AGT_SUPRAMAT_CASHMERE: {
    id: 'VIYAR_AGT_SUPRAMAT_CASHMERE',
    name: 'AGT Supramat 3019 Kaszmir Soft Touch',
    hexColor: '#C9BFB6',
    hasWoodGrain: false,
    brand: 'AGT (Viyar.pl)',
    viyarArticleCode: '112450 / AGT-3019',
    viyarEdgeArticleCode: '112455 (AGT PUR 22×1.0 3019)',
    viyarCategory: 'ACRYLIC_AGT_FRONT',
    defaultThicknessMm: 18,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 1,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_AGT_SUPRAMAT_WHITE: {
    id: 'VIYAR_AGT_SUPRAMAT_WHITE',
    name: 'AGT Supramat 3001 Biały Soft Touch',
    hexColor: '#F3F4F6',
    hasWoodGrain: false,
    brand: 'AGT (Viyar.pl)',
    viyarArticleCode: '112401 / AGT-3001',
    viyarEdgeArticleCode: '112408 (AGT PUR 22×1.0 3001)',
    viyarCategory: 'ACRYLIC_AGT_FRONT',
    defaultThicknessMm: 18,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 1,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_MDF_MAT_WHITE: {
    id: 'VIYAR_BELVISO_MDF_MAT_WHITE',
    name: 'BelViso MDF Lakier Mat RAL 9003 (19 mm)',
    hexColor: '#F6F7F8',
    hasWoodGrain: false,
    brand: 'BelViso / ViyarFronts',
    viyarArticleCode: 'BV-LAK-9003-19',
    viyarEdgeArticleCode: 'Lakier krawędziowy R2 (0 mm)',
    viyarCategory: 'MDF_PAINTED_FRONT',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1830,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_JPULL_CASHMERE: {
    id: 'VIYAR_BELVISO_JPULL_CASHMERE',
    name: 'BelViso MDF Uchwyt Frezowany J-Pull Kaszmir (19 mm)',
    hexColor: '#C4B9AF',
    hasWoodGrain: false,
    brand: 'BelViso / ViyarFronts',
    viyarArticleCode: 'BV-JPULL-NCS2005-19',
    viyarEdgeArticleCode: 'Lakier krawędziowy J-Pull (0 mm)',
    viyarCategory: 'MDF_MILLED_FRONT',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1830,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'BELVISO_JPULL',
  },
  VIYAR_BELVISO_FRAME_ANTHRACITE: {
    id: 'VIYAR_BELVISO_FRAME_ANTHRACITE',
    name: 'BelViso MDF Ramiak Shaker Antracyt RAL 7016 (19 mm)',
    hexColor: '#373C44',
    hasWoodGrain: false,
    brand: 'BelViso / ViyarFronts',
    viyarArticleCode: 'BV-SHAKER-7016-19',
    viyarEdgeArticleCode: 'Lakier krawędziowy Ramiak (0 mm)',
    viyarCategory: 'MDF_MILLED_FRONT',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1830,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'BELVISO_SHAKER_FRAME',
  },
  VIYAR_FENIX_NTM_BLACK: {
    id: 'VIYAR_FENIX_NTM_BLACK',
    name: 'Fenix NTM 0720 Nero Ingo Supermat',
    hexColor: '#1E2025',
    hasWoodGrain: false,
    brand: 'Arpa Fenix (Viyar.pl)',
    viyarArticleCode: '134900 / FENIX-0720',
    viyarEdgeArticleCode: '134912 (Laser/PUR 22×1.0 0720)',
    viyarCategory: 'COMPACT_FENIX',
    defaultThicknessMm: 18,
    sheetLengthMm: 3050,
    sheetWidthMm: 1300,
    recommendedEdgeMm: 1,
    frontMillingProfile: 'FLAT',
  },
};

export const DECOR_UI_MAP: Record<string, MaterialDecorSpec> = BUILTIN_DECOR_UI_MAP;

export const DECOR_UI_LIST: MaterialDecorSpec[] = Object.values(BUILTIN_DECOR_UI_MAP);

export const BOARD_DECOR_LIST: MaterialDecorSpec[] = DECOR_UI_LIST.filter(
  (d) => !d.isGlass && d.id !== 'HDF_RAW'
);

export function getWorkspaceDecors(customDecors?: MaterialDecorSpec[]): MaterialDecorSpec[] {
  return getAllDecors(customDecors);
}

export function solveWorkspaceAtticLines(
  lines: AtticBlueprintLines,
  ceilingHeightMm: number
): { kneeWallHeightMm: number; slopeRunMm: number; slopeAngleDeg: number } {
  return solveAtticSlopeFromBlueprintLines(lines, ceilingHeightMm);
}

export function resolveDecorUi(
  decorId: DecorId,
  catalogList?: MaterialDecorSpec[],
  customDecors?: MaterialDecorSpec[]
): MaterialDecorSpec {
  if (catalogList) {
    const found = catalogList.find((d) => d.id === decorId);
    if (found) return found;
  }
  if (customDecors) {
    const custom = customDecors.find((d) => d.id === decorId);
    if (custom) return custom;
  }
  if (DECOR_UI_MAP[decorId]) {
    return DECOR_UI_MAP[decorId];
  }
  return {
    id: decorId,
    name: String(decorId),
    hexColor: '#9CA3AF',
    hasWoodGrain: false,
  };
}

export const VIYAR_CATEGORY_LABELS: Record<ViyarMaterialCategory, string> = {
  LAMINATED_BOARD: 'Płyta laminowana wiórowa',
  MDF_PAINTED_FRONT: 'Front MDF lakierowany gładki',
  MDF_MILLED_FRONT: 'Front MDF frezowany (BelViso)',
  ACRYLIC_AGT_FRONT: 'Płyta / front akrylowy AGT',
  COMPACT_FENIX: 'Płyta supermat Fenix NTM',
  HDF_BOARD: 'Płyta pleców / dna HDF',
  GLASS_MIRROR: 'Lustro / szkło Lacobel',
};

export const FRONT_MILLING_LABELS: Record<FrontMillingProfile, string> = {
  FLAT: 'Gładki bez frezowania',
  BELVISO_JPULL: 'BelViso J-Pull (uchwyt frezowany)',
  BELVISO_SHAKER_FRAME: 'BelViso Ramiak / Shaker',
  BELVISO_MICRO_FRAME: 'BelViso Mikroramka wąska',
};

export interface ModuleCatalogEntry {
  kind: ModuleKind;
  zone: ZoneType;
  group: string;
  shortLabel: string;
  description: string;
  dimsHint: string;
  codePrefix: string;
}

export const MODULE_CATALOG_ENTRIES: ModuleCatalogEntry[] = [
  // Kuchnia: Szafki dolne
  {
    kind: 'BASE_DOORS',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Dolna drzwiowa',
    description: '1 lub 2 fronty uchylne, półki, trawersy pod blat',
    dimsHint: '600×720×560',
    codePrefix: 'K-D',
  },
  {
    kind: 'BASE_DRAWERS',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Dolna z szufladami',
    description: '1–4 szuflady Tandembox/Axis lub skrzynkowe z płyty',
    dimsHint: '600×720×560',
    codePrefix: 'K-SZ',
  },
  {
    kind: 'BASE_SINK',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Pod zlew',
    description: 'Bez półek, z blendą podzlewową i otwartym tyłem',
    dimsHint: '600×720×560',
    codePrefix: 'K-ZL',
  },
  {
    kind: 'BASE_DISHWASHER',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Front zmywarki',
    description: 'Zmywarka w zabudowie: sam front meblowy + cokół (bez korpusu)',
    dimsHint: '600×720×560',
    codePrefix: 'K-ZM',
  },
  {
    kind: 'BASE_OVEN',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Pod piekarnik',
    description: 'Nisza 595 mm pod piekarnik + szuflada dolna na blachy',
    dimsHint: '600×720×560',
    codePrefix: 'K-PK',
  },

  // Kuchnia: Narożne
  {
    kind: 'BASE_CORNER_BLIND',
    zone: 'KITCHEN',
    group: 'Szafki narożne',
    shortLabel: 'Narożna ślepa',
    description: 'Prosta narożna z blendą dystansową i 1 frontem',
    dimsHint: '1050×720×560',
    codePrefix: 'K-NS',
  },
  {
    kind: 'BASE_CORNER_L',
    zone: 'KITCHEN',
    group: 'Szafki narożne',
    shortLabel: 'Narożna L łamana',
    description: 'Zabudowa L z 2-częściowym frontem łamanym na zawiasach 165°',
    dimsHint: '900×900×720',
    codePrefix: 'K-NL',
  },

  // Kuchnia: Górne wiszące
  {
    kind: 'WALL_DOORS',
    zone: 'KITCHEN',
    group: 'Szafki górne',
    shortLabel: 'Górna drzwiowa',
    description: 'Szafka wisząca 1 lub 2 drzwi, opcja opuszczanego frontu',
    dimsHint: '600×780×320',
    codePrefix: 'K-W',
  },
  {
    kind: 'WALL_FLAP_SINGLE',
    zone: 'KITCHEN',
    group: 'Szafki górne',
    shortLabel: 'Górna klapa HK',
    description: 'Pojedyncza klapa uchylna w górę (podnośnik HK / HK-S)',
    dimsHint: '600×400×320',
    codePrefix: 'K-HK',
  },
  {
    kind: 'WALL_FLAP_BIFOLD',
    zone: 'KITCHEN',
    group: 'Szafki górne',
    shortLabel: 'Górna łamana HF',
    description: 'Klapa podwójnie łamana 2-częściowa (podnośnik Aventos HF)',
    dimsHint: '800×780×320',
    codePrefix: 'K-HF',
  },

  // Kuchnia: Słupki wysokie
  {
    kind: 'TALL_FRIDGE',
    zone: 'KITCHEN',
    group: 'Słupki wysokie',
    shortLabel: 'Słupek lodówka',
    description: 'Zabudowa chłodziarko-zamrażarki (2 fronty łączone)',
    dimsHint: '600×2120×580',
    codePrefix: 'K-SL',
  },
  {
    kind: 'TALL_OVEN_MICRO',
    zone: 'KITCHEN',
    group: 'Słupki wysokie',
    shortLabel: 'Słupek piekarnik + mikro',
    description: 'Szuflady dolne, nisza piekarnika 595, mikrofali 380 i szafka górna',
    dimsHint: '600×2120×580',
    codePrefix: 'K-SPM',
  },
  {
    kind: 'TALL_PANTRY',
    zone: 'KITCHEN',
    group: 'Słupki wysokie',
    shortLabel: 'Słupek spiżarnia / cargo',
    description: 'Wysoki słupek z półkami stałymi/regulowanymi lub koszem cargo',
    dimsHint: '450×2120×580',
    codePrefix: 'K-SP',
  },

  // Szafy wnękowe i poddasza
  {
    kind: 'WARDROBE_HINGED',
    zone: 'WARDROBE',
    group: 'Szafy i poddasza',
    shortLabel: 'Szafa uchylna',
    description: 'Drzwi na zawiasach Ø35, opcjonalny pawlacz górny, sekcje i kontenerki',
    dimsHint: '1800×2550×620',
    codePrefix: 'S-U',
  },
  {
    kind: 'WARDROBE_SLIDING',
    zone: 'WARDROBE',
    group: 'Szafy i poddasza',
    shortLabel: 'Szafa przesuwna',
    description: '2–5 skrzydeł aluminiowych, zakładki rączek, szprosy i lustro/Lacobel',
    dimsHint: '2400×2550×640',
    codePrefix: 'S-P',
  },
  {
    kind: 'WARDROBE_ATTIC_SLOPED',
    zone: 'WARDROBE',
    group: 'Szafy i poddasza',
    shortLabel: 'Szafa pod skosem',
    description: 'Poddasze: skos boczny L/P/oba i skos tylny, fronty trapezowe, niska strefa szuflad',
    dimsHint: '2600×2500×620',
    codePrefix: 'S-POD',
  },
];

export const MODULE_KIND_MAP: Record<ModuleKind, ModuleCatalogEntry> =
  MODULE_CATALOG_ENTRIES.reduce(
    (acc, entry) => {
      acc[entry.kind] = entry;
      return acc;
    },
    {} as Record<ModuleKind, ModuleCatalogEntry>
  );

export interface FixtureSizePreset {
  label: string;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  yMm?: number;
  clearanceMm?: number;
  doorSwingMm?: number;
}

export interface RoomFixtureCatalogEntry {
  kind: RoomFixtureKind;
  group: 'Sprzęt AGD i RTV' | 'Okna, drzwi i instalacje';
  shortLabel: string;
  description: string;
  dimsHint: string;
  presets: FixtureSizePreset[];
}

export const ROOM_FIXTURE_ENTRIES: RoomFixtureCatalogEntry[] = [
  {
    kind: 'FRIDGE_FREESTANDING',
    group: 'Sprzęt AGD i RTV',
    shortLabel: 'Lodówka wolnostojąca',
    description: 'Chłodziarko-zamrażarka wolnostojąca ze strefą otwierania drzwi',
    dimsHint: '600×1850×650',
    presets: [
      { label: '60 cm Standard', widthMm: 600, heightMm: 1850, depthMm: 650, clearanceMm: 25, doorSwingMm: 600 },
      { label: '70 cm XL', widthMm: 700, heightMm: 2000, depthMm: 680, clearanceMm: 25, doorSwingMm: 700 },
      { label: '90 cm Side-by-Side', widthMm: 910, heightMm: 1790, depthMm: 700, clearanceMm: 30, doorSwingMm: 480 },
    ],
  },
  {
    kind: 'WASHING_MACHINE',
    group: 'Sprzęt AGD i RTV',
    shortLabel: 'Pralka automatyczna',
    description: 'Pralka z kontrolą luzu wibracyjnego min. 15 mm po bokach',
    dimsHint: '600×850×600',
    presets: [
      { label: 'Płytka Slim 45 cm', widthMm: 600, heightMm: 850, depthMm: 450, clearanceMm: 15, doorSwingMm: 480 },
      { label: 'Standard 60 cm', widthMm: 600, heightMm: 850, depthMm: 600, clearanceMm: 15, doorSwingMm: 520 },
    ],
  },
  {
    kind: 'TUMBLE_DRYER',
    group: 'Sprzęt AGD i RTV',
    shortLabel: 'Suszarka bębnowa',
    description: 'Suszarka wolnostojąca lub do słupka nad pralką (y=850 mm)',
    dimsHint: '600×850×600',
    presets: [
      { label: 'Stojąca 60 cm (y=0)', widthMm: 600, heightMm: 850, depthMm: 600, yMm: 0, clearanceMm: 15 },
      { label: 'Na pralce w słupku (y=855)', widthMm: 600, heightMm: 850, depthMm: 620, yMm: 855, clearanceMm: 15 },
    ],
  },
  {
    kind: 'TV_SCREEN',
    group: 'Sprzęt AGD i RTV',
    shortLabel: 'Telewizor RTV',
    description: 'Ekran OLED/LED zawieszony na ścianie lub nad szafką RTV',
    dimsHint: '1450×840×65',
    presets: [
      { label: '55 cali', widthMm: 1230, heightMm: 710, depthMm: 60, yMm: 1050 },
      { label: '65 cali', widthMm: 1450, heightMm: 840, depthMm: 65, yMm: 1050 },
      { label: '75 cali', widthMm: 1670, heightMm: 960, depthMm: 70, yMm: 1000 },
    ],
  },
  {
    kind: 'DISHWASHER_STANDALONE',
    group: 'Sprzęt AGD i RTV',
    shortLabel: 'Zmywarka wolnostojąca',
    description: 'Zmywarka wolnostojąca z opuszczaną klapą frontową',
    dimsHint: '600×850×600',
    presets: [
      { label: 'Wąska 45 cm', widthMm: 450, heightMm: 850, depthMm: 600, doorSwingMm: 620 },
      { label: 'Standard 60 cm', widthMm: 600, heightMm: 850, depthMm: 600, doorSwingMm: 620 },
    ],
  },
  {
    kind: 'RANGE_COOKER_HOOD',
    group: 'Sprzęt AGD i RTV',
    shortLabel: 'Kuchenka + okap',
    description: 'Kuchnia wolnostojąca z płytą grzewczą i okapem kominowym',
    dimsHint: '600×850×600',
    presets: [
      { label: 'Standard 60 cm', widthMm: 600, heightMm: 850, depthMm: 600 },
      { label: 'Szeroka 90 cm', widthMm: 900, heightMm: 850, depthMm: 600 },
    ],
  },
  {
    kind: 'WINDOW_SILL',
    group: 'Okna, drzwi i instalacje',
    shortLabel: 'Okno z parapetem',
    description: 'Otwór okienny z kontrolą zasłonięcia światła przez słupki',
    dimsHint: '1400×1400×200',
    presets: [
      { label: 'O2 60×90 (h=130)', widthMm: 600, heightMm: 900, depthMm: 200, yMm: 1300 },
      { label: 'O1 140×140 (h=90)', widthMm: 1400, heightMm: 1400, depthMm: 200, yMm: 900 },
      { label: 'Balkonowe 160×220', widthMm: 1600, heightMm: 2200, depthMm: 200, yMm: 0 },
    ],
  },
  {
    kind: 'ROOM_DOOR',
    group: 'Okna, drzwi i instalacje',
    shortLabel: 'Drzwi pokojowe',
    description: 'Skrzydło drzwiowe z łukiem otwierania 90° na podłodze',
    dimsHint: '800×2050×100',
    presets: [
      { label: '70 cm (WC / łazienka)', widthMm: 700, heightMm: 2050, depthMm: 100, doorSwingMm: 700 },
      { label: '80 cm (Pokojowe D2)', widthMm: 800, heightMm: 2050, depthMm: 100, doorSwingMm: 800 },
      { label: '90 cm (Wejściowe Dz1)', widthMm: 900, heightMm: 2100, depthMm: 120, doorSwingMm: 900 },
    ],
  },
  {
    kind: 'PLUMBING_STACK',
    group: 'Okna, drzwi i instalacje',
    shortLabel: 'Pion kanalizacyjny 20×20',
    description: 'Zabudowa pionu wod-kan 20×20 cm (szacht instalacyjny)',
    dimsHint: '200×2600×200',
    presets: [
      { label: 'Pion 20×20 cm', widthMm: 200, heightMm: 2600, depthMm: 200 },
      { label: 'Szacht 30×25 cm', widthMm: 300, heightMm: 2600, depthMm: 250 },
    ],
  },
  {
    kind: 'RADIATOR',
    group: 'Okna, drzwi i instalacje',
    shortLabel: 'Grzejnik ścienny',
    description: 'Grzejnik płytowy podokienny z dystansem od ściany',
    dimsHint: '900×600×120',
    presets: [
      { label: 'Grzejnik 60×60 cm', widthMm: 600, heightMm: 600, depthMm: 120, yMm: 150 },
      { label: 'Grzejnik 90×60 cm', widthMm: 900, heightMm: 600, depthMm: 120, yMm: 150 },
      { label: 'Grzejnik 120×60 cm', widthMm: 1200, heightMm: 600, depthMm: 120, yMm: 150 },
    ],
  },
];

export const ROOM_FIXTURE_MAP: Record<RoomFixtureKind, RoomFixtureCatalogEntry> =
  ROOM_FIXTURE_ENTRIES.reduce(
    (acc, item) => {
      acc[item.kind] = item;
      return acc;
    },
    {} as Record<RoomFixtureKind, RoomFixtureCatalogEntry>
  );

export interface HouseBlueprintRoomPreset {
  id: string;
  label: string;
  subtitle: string;
  floorLevel: 'GROUND' | 'ATTIC';
  roomWidthMm: number;
  roomDepthMm: number;
  roomHeightMm: number;
  cropNorm: [number, number, number, number];
  atticLines?: AtticBlueprintLines;
}

export const BUNDLED_HOUSE_BLUEPRINT_URL = '/presets/projekt-domu-parter-poddasze.jpg';

export const HOUSE_BLUEPRINT_ROOM_PRESETS: HouseBlueprintRoomPreset[] = [
  {
    id: 'parter-aneks-kuchenny',
    label: 'Parter: Aneks kuchenny (273×421 cm + pion 20×20)',
    subtitle: '8.73 m² · okno O1 140×140 h=90 · pion kanalizacyjny 20×20 cm',
    floorLevel: 'GROUND',
    roomWidthMm: 2730,
    roomDepthMm: 4210,
    roomHeightMm: 2650,
    cropNorm: [0.098, 0.194, 0.274, 0.155],
  },
  {
    id: 'parter-pom-gosp',
    label: 'Parter: Pom. gospodarcze z pralką (126×226 cm)',
    subtitle: '4.06 m² · miejsce na pralkę, suszarkę i zabudowę gospodarczą',
    floorLevel: 'GROUND',
    roomWidthMm: 1260,
    roomDepthMm: 2260,
    roomHeightMm: 2650,
    cropNorm: [0.228, 0.075, 0.096, 0.122],
  },
  {
    id: 'parter-wiatrolap',
    label: 'Parter: Wiatrołap wnęka na szafę (182×136 cm)',
    subtitle: '2.48 m² · wnęka wejściowa z oknem O2 60×90 i drzwiami Dz1',
    floorLevel: 'GROUND',
    roomWidthMm: 1820,
    roomDepthMm: 1360,
    roomHeightMm: 2650,
    cropNorm: [0.312, 0.342, 0.148, 0.092],
  },
  {
    id: 'parter-salon-rtv',
    label: 'Parter: Salon strefa RTV (512×330 cm)',
    subtitle: '22.33 m² · ściana RTV, wyjście tarasowe Ob1 160×220 i kominek',
    floorLevel: 'GROUND',
    roomWidthMm: 5120,
    roomDepthMm: 3300,
    roomHeightMm: 2650,
    cropNorm: [0.365, 0.075, 0.315, 0.275],
  },
  {
    id: 'poddasze-pokoj-lewy',
    label: 'Poddasze: Pokój lewy pod skosem (319×512 cm, LINIA H=140 / H=220 cm)',
    subtitle: '11.23 m² · okno szczytowe O1 140×140 · dwie linie skosu dachu',
    floorLevel: 'ATTIC',
    roomWidthMm: 3190,
    roomDepthMm: 5120,
    roomHeightMm: 2600,
    cropNorm: [0.114, 0.626, 0.198, 0.262],
    atticLines: {
      enabled: true,
      slopeSide: 'BOTH',
      line1HeightMm: 1400,
      line1DistanceFromWallMm: 350,
      line2HeightMm: 2200,
      line2DistanceFromWallMm: 1150,
    },
  },
  {
    id: 'poddasze-pokoj-prawy',
    label: 'Poddasze: Pokój prawy pod skosem (356×512 cm, LINIA H=140 / H=220 cm)',
    subtitle: '12.93 m² · okno szczytowe O1 140×140 · skosy północ-południe',
    floorLevel: 'ATTIC',
    roomWidthMm: 3560,
    roomDepthMm: 5120,
    roomHeightMm: 2600,
    cropNorm: [0.434, 0.626, 0.246, 0.262],
    atticLines: {
      enabled: true,
      slopeSide: 'BOTH',
      line1HeightMm: 1400,
      line1DistanceFromWallMm: 350,
      line2HeightMm: 2200,
      line2DistanceFromWallMm: 1150,
    },
  },
];

export const BOARD_THICKNESS_OPTIONS: BoardThicknessMm[] = [16, 18, 19, 22, 28, 36];
export const ALL_VIYAR_THICKNESS_OPTIONS: BoardThicknessMm[] = [3, 4, 10, 16, 18, 19, 22, 28, 36];
export const EDGE_THICKNESS_OPTIONS: EdgeThicknessMm[] = [0, 0.8, 1, 2];
export const RUNNER_LENGTH_OPTIONS: number[] = [300, 350, 400, 450, 500, 550];

export const HANDLE_SYSTEM_LABELS: Record<HandleSystem, { label: string; hint: string }> = {
  STANDARD_HANDLE: {
    label: 'Uchwyt klasyczny / gałka',
    hint: 'Standardowe wymiary frontów bez odjęć na profil',
  },
  TIP_ON: {
    label: 'Tip-On / Push-to-open',
    hint: 'Otwieranie na docisk odbojnikiem (wymaga min. 2.5–3 mm szczeliny)',
  },
  GOLA_L_C: {
    label: 'Profil Gola L / C poziomy',
    hint: 'Profil L pod blatem (-26 mm) oraz profil C między szufladami',
  },
  GOLA_VERTICAL: {
    label: 'Profil Gola pionowy (słupki)',
    hint: 'Pionowe koryto chwytowe między wysokimi słupkami',
  },
  DROP_FRONT_WALL: {
    label: 'Opuszczany front (szafka górna)',
    hint: 'Front wydłużony w dół poniżej wieńca dolnego korpusu (+18 mm)',
  },
};

export const GRAIN_MODE_LABELS: Record<GrainMode, { label: string; short: string }> = {
  LENGTH: { label: 'Wzdłuż długości (pierwszy wymiar)', short: 'Wzdł. dł.' },
  WIDTH: { label: 'Wzdłuż szerokości (drugi wymiar)', short: 'Wzdł. szer.' },
  NONE: { label: 'Bez usłojenia (możliwy obrót na rozkroju)', short: 'Bez słoja' },
};

export const PART_CATEGORY_LABELS: Record<PartCategory, string> = {
  FRONT: 'Fronty i widoczne',
  CORPUS: 'Korpusy i szuflady',
  HDF: 'Plecy HDF',
  SLIDING_FILL: 'Wypełnienia przesuwne',
  GLASS_MIRROR: 'Lustro / szkło',
};

export const HARDWARE_CATEGORY_LABELS: Record<HardwareItem['category'], string> = {
  HINGE: 'Zawiasy',
  DRAWER_RUNNER: 'Systemy szuflad',
  FLAP_LIFT: 'Podnośniki klap',
  SLIDING_TRACK: 'Systemy przesuwne',
  PROFILE_GOLA: 'Profile Gola',
  ACCESSORY: 'Akcesoria',
};

export function formatMm(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatM2(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  return value.toFixed(2);
}

export function formatMb(value: number): string {
  if (!Number.isFinite(value)) return '0.0';
  return value.toFixed(1);
}

export function formatDeg(value: number): string {
  if (!Number.isFinite(value)) return '0.0°';
  return `${value.toFixed(1)}°`;
}

export function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}
