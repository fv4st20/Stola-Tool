import type {
  BoardThicknessMm,
  DecorId,
  EdgeThicknessMm,
  GrainMode,
  HandleSystem,
  HardwareItem,
  MaterialDecorSpec,
  ModuleKind,
  PartCategory,
  ZoneType,
} from '../../types/domain';

export const DECOR_UI_MAP: Record<DecorId, MaterialDecorSpec> = {
  WHITE_ALPINE: {
    id: 'WHITE_ALPINE',
    name: 'Biel Alpejska',
    hexColor: '#F2F4F7',
    hasWoodGrain: false,
  },
  CASHMERE_MAT: {
    id: 'CASHMERE_MAT',
    name: 'Kaszmir Mat',
    hexColor: '#C8BEB4',
    hasWoodGrain: false,
  },
  ANTHRACITE_MAT: {
    id: 'ANTHRACITE_MAT',
    name: 'Antracyt Mat',
    hexColor: '#3A3E47',
    hasWoodGrain: false,
  },
  BLACK_MAT: {
    id: 'BLACK_MAT',
    name: 'Czarny Mat',
    hexColor: '#1B1D22',
    hasWoodGrain: false,
  },
  OAK_ARTISAN: {
    id: 'OAK_ARTISAN',
    name: 'Dąb Artisan',
    hexColor: '#B88454',
    hasWoodGrain: true,
  },
  OAK_HALIFAX: {
    id: 'OAK_HALIFAX',
    name: 'Dąb Halifax',
    hexColor: '#9A6E44',
    hasWoodGrain: true,
  },
  WALNUT_WARM: {
    id: 'WALNUT_WARM',
    name: 'Orzech Ciepły',
    hexColor: '#6D462F',
    hasWoodGrain: true,
  },
  MIRROR_SILVER: {
    id: 'MIRROR_SILVER',
    name: 'Lustro Srebrne',
    hexColor: '#B9C8D6',
    hasWoodGrain: false,
    isReflective: true,
    isGlass: true,
  },
  LACOBEL_WHITE: {
    id: 'LACOBEL_WHITE',
    name: 'Szkło Lacobel Białe',
    hexColor: '#E8F1F5',
    hasWoodGrain: false,
    isGlass: true,
  },
  HDF_RAW: {
    id: 'HDF_RAW',
    name: 'HDF Biały / Surowy',
    hexColor: '#D5CEC2',
    hasWoodGrain: false,
  },
};

export const DECOR_UI_LIST: MaterialDecorSpec[] = Object.values(DECOR_UI_MAP);

export const BOARD_DECOR_LIST: MaterialDecorSpec[] = DECOR_UI_LIST.filter(
  (d) => !d.isGlass && d.id !== 'HDF_RAW'
);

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
  // Kuchnia — Szafki dolne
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
    description: 'Bez półek, z blendą podzlewowa i otwartym tyłem',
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

  // Kuchnia — Narożne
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

  // Kuchnia — Górne wiszące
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

  // Kuchnia — Słupki wysokie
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

export const BOARD_THICKNESS_OPTIONS: BoardThicknessMm[] = [16, 18, 19, 22, 28, 36];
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
