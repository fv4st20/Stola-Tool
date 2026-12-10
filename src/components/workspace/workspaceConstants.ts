import * as EngineApi from '../../engine';
import type {
  AtticBlueprintLines,
  BoardThicknessMm,
  BuiltinDecorId,
  CooktopKind,
  CountertopMaterialId,
  CountertopMaterialSpec,
  DecorId,
  DrawerConstructionKind,
  DrawerRunnerBrand,
  EdgeThicknessMm,
  FrontMillingProfile,
  GrainMode,
  HandleSystem,
  HardwareItem,
  KitchenCountertopConfig,
  MaterialDecorSpec,
  ModuleKind,
  PartCategory,
  RoomFixtureKind,
  SlidingTrackBrand,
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
  // V3: BelViso PVC Foil, Fluted, Natural Veneer, Cleaf & BelViso Glass
  VIYAR_BELVISO_PVC_SERICA_CASHMERE: {
    id: 'VIYAR_BELVISO_PVC_SERICA_CASHMERE',
    name: 'BelViso MDF Folia PVC Alfatherm Serica Kaszmir (19 mm)',
    hexColor: '#C8BDB2',
    hasWoodGrain: false,
    brand: 'BelViso Folia PVC (Viyar.pl)',
    viyarArticleCode: 'BV-PVC-SERICA-214',
    viyarEdgeArticleCode: 'Folia PVC prasowana na gotowo (0 mm)',
    viyarCategory: 'PVC_FOIL_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_PVC_SERICA_SAGE: {
    id: 'VIYAR_BELVISO_PVC_SERICA_SAGE',
    name: 'BelViso MDF Folia PVC Serica Szałwia Mat (19 mm)',
    hexColor: '#8B9A8C',
    hasWoodGrain: false,
    brand: 'BelViso Folia PVC (Viyar.pl)',
    viyarArticleCode: 'BV-PVC-SERICA-408',
    viyarEdgeArticleCode: 'Folia PVC prasowana na gotowo (0 mm)',
    viyarCategory: 'PVC_FOIL_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_PVC_OAK_CRAFT: {
    id: 'VIYAR_BELVISO_PVC_OAK_CRAFT',
    name: 'BelViso MDF Folia PVC Dąb Craft Naturalny (19 mm)',
    hexColor: '#AE7A46',
    hasWoodGrain: true,
    brand: 'BelViso Folia PVC (Viyar.pl)',
    viyarArticleCode: 'BV-PVC-OAK-118',
    viyarEdgeArticleCode: 'Folia PVC prasowana na gotowo (0 mm)',
    viyarCategory: 'PVC_FOIL_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_PVC_FLUTED_OAK: {
    id: 'VIYAR_BELVISO_PVC_FLUTED_OAK',
    name: 'BelViso MDF Ryflowany Lamela Dąb Naturalny (19 mm)',
    hexColor: '#A87748',
    hasWoodGrain: true,
    brand: 'BelViso Folia PVC (Viyar.pl)',
    viyarArticleCode: 'BV-FLUTE-OAK-19',
    viyarEdgeArticleCode: 'Folia PVC ryflowana na gotowo (0 mm)',
    viyarCategory: 'PVC_FOIL_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'BELVISO_FLUTED_LAMELLA',
  },
  VIYAR_BELVISO_PVC_FLUTED_CASHMERE: {
    id: 'VIYAR_BELVISO_PVC_FLUTED_CASHMERE',
    name: 'BelViso MDF Ryflowany Lamela Kaszmir Serica (19 mm)',
    hexColor: '#C3B7AC',
    hasWoodGrain: false,
    brand: 'BelViso Folia PVC (Viyar.pl)',
    viyarArticleCode: 'BV-FLUTE-CASH-19',
    viyarEdgeArticleCode: 'Folia PVC ryflowana na gotowo (0 mm)',
    viyarCategory: 'PVC_FOIL_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2750,
    sheetWidthMm: 1220,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'BELVISO_FLUTED_LAMELLA',
  },
  VIYAR_BELVISO_VENEER_OAK_NAT: {
    id: 'VIYAR_BELVISO_VENEER_OAK_NAT',
    name: 'BelViso Fornir Naturalny Dąb Europejski Lakier Mat (19 mm)',
    hexColor: '#BA8B57',
    hasWoodGrain: true,
    brand: 'BelViso Fornir (Viyar.pl)',
    viyarArticleCode: 'BV-VEN-OAK-19',
    viyarEdgeArticleCode: 'VEN-OAK-22x1.0 (Obrzeże fornirowe dąb 1 mm)',
    viyarCategory: 'NATURAL_VENEER_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 1,
    frontMillingProfile: 'BELVISO_VENETO_VENEER',
  },
  VIYAR_BELVISO_VENEER_WALNUT_AMER: {
    id: 'VIYAR_BELVISO_VENEER_WALNUT_AMER',
    name: 'BelViso Fornir Naturalny Orzech Amerykański (19 mm)',
    hexColor: '#69432E',
    hasWoodGrain: true,
    brand: 'BelViso Fornir (Viyar.pl)',
    viyarArticleCode: 'BV-VEN-WALNUT-19',
    viyarEdgeArticleCode: 'VEN-WAL-22x1.0 (Obrzeże fornirowe orzech 1 mm)',
    viyarCategory: 'NATURAL_VENEER_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 1,
    frontMillingProfile: 'BELVISO_VENETO_VENEER',
  },
  VIYAR_BELVISO_VENEER_ALPI_SMOKED: {
    id: 'VIYAR_BELVISO_VENEER_ALPI_SMOKED',
    name: 'BelViso Fornir Modyfikowany ALPI Dąb Wędzony (19 mm)',
    hexColor: '#4E392B',
    hasWoodGrain: true,
    brand: 'BelViso Fornir ALPI (Viyar.pl)',
    viyarArticleCode: 'BV-ALPI-SMOKED-19',
    viyarEdgeArticleCode: 'VEN-ALPI-22x1.0 (Obrzeże fornirowe ALPI 1 mm)',
    viyarCategory: 'NATURAL_VENEER_BELVISO',
    defaultThicknessMm: 19,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 1,
    frontMillingProfile: 'BELVISO_VENETO_VENEER',
  },
  VIYAR_CLEAF_SHERWOOD_OAK: {
    id: 'VIYAR_CLEAF_SHERWOOD_OAK',
    name: 'Cleaf Sherwood S072 Dąb Strukturalny Głęboki (18 mm)',
    hexColor: '#8F6843',
    hasWoodGrain: true,
    brand: 'Cleaf (Viyar.pl)',
    viyarArticleCode: '141220 / CLEAF-S072',
    viyarEdgeArticleCode: '141228 (Cleaf ABS PUR 23×1.0 S072)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 1,
  },
  VIYAR_CLEAF_PENELOPE_LINEN: {
    id: 'VIYAR_CLEAF_PENELOPE_LINEN',
    name: 'Cleaf Penelope FA44 Struktura Lnu Beżowego (18 mm)',
    hexColor: '#BEB4A6',
    hasWoodGrain: false,
    brand: 'Cleaf (Viyar.pl)',
    viyarArticleCode: '141305 / CLEAF-FA44',
    viyarEdgeArticleCode: '141312 (Cleaf ABS PUR 23×1.0 FA44)',
    viyarCategory: 'LAMINATED_BOARD',
    defaultThicknessMm: 18,
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    recommendedEdgeMm: 1,
  },
  VIYAR_BELVISO_GLASS_GRAPHITE: {
    id: 'VIYAR_BELVISO_GLASS_GRAPHITE',
    name: 'BelViso Glass Witryna Alu + Szkło Grafit Antisol 4 mm',
    hexColor: '#3E4652',
    hasWoodGrain: false,
    isReflective: true,
    isGlass: true,
    brand: 'BelViso Glass (Viyar.pl)',
    viyarArticleCode: 'BV-GLASS-ANTISOL-4',
    viyarEdgeArticleCode: 'Ramka aluminiowa anodowana BelViso (0 mm)',
    viyarCategory: 'BELVISO_ALU_GLASS',
    defaultThicknessMm: 19,
    sheetLengthMm: 2550,
    sheetWidthMm: 1605,
    recommendedEdgeMm: 0,
    frontMillingProfile: 'BELVISO_ALU_GLASS_FRAME',
  },
};

export const DECOR_UI_MAP: Record<string, MaterialDecorSpec> = BUILTIN_DECOR_UI_MAP;
export const DECOR_UI_LIST: MaterialDecorSpec[] = Object.values(BUILTIN_DECOR_UI_MAP);

export const COUNTERTOP_UI_CATALOG: CountertopMaterialSpec[] = [
  {
    id: 'EGGER_HPL_38_OAK_HALIFAX',
    name: 'Blat Egger H1180 ST37 Dąb Halifax Naturalny 38 mm',
    brand: 'Egger HPL (Viyar.pl)',
    viyarArticleCode: '96108 / BLAT-H1180-38',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#9E7147',
    hasWoodGrain: true,
    isCompactHpl: false,
  },
  {
    id: 'EGGER_HPL_38_CASHMERE',
    name: 'Blat Egger U702 ST9 Kaszmir Postforming 38 mm',
    brand: 'Egger HPL (Viyar.pl)',
    viyarArticleCode: '96214 / BLAT-U702-38',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#C5B9B0',
    hasWoodGrain: false,
    isCompactHpl: false,
  },
  {
    id: 'EGGER_HPL_38_BLACK_STONE',
    name: 'Blat Egger F206 ST9 Pietra Grigia Czarny 38 mm',
    brand: 'Egger HPL (Viyar.pl)',
    viyarArticleCode: '96320 / BLAT-F206-38',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#2B2E34',
    hasWoodGrain: false,
    isCompactHpl: false,
  },
  {
    id: 'KRONO_HPL_38_OAK_ARTISAN',
    name: 'Blat Kronospan 5527 FP Dąb Artisan 38 mm',
    brand: 'Kronospan HPL (Viyar.pl)',
    viyarArticleCode: '95410 / BLAT-5527-38',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#B88454',
    hasWoodGrain: true,
    isCompactHpl: false,
  },
  {
    id: 'COMPACT_HPL_12_FENIX_BLACK',
    name: 'Blat Kompakt HPL 12 mm Fenix Czarny Rdzeń (pod zlicowanie)',
    brand: 'Kompakt HPL (Viyar.pl)',
    viyarArticleCode: '148900 / HPL12-BLACK',
    thicknessMm: 12,
    slabLengthMm: 4100,
    slabDepthMm: 650,
    hexColor: '#1B1D22',
    hasWoodGrain: false,
    isCompactHpl: true,
  },
  {
    id: 'COMPACT_HPL_12_MARBLE_WHITE',
    name: 'Blat Kompakt HPL 12 mm Marmur Calacatta (pod zlicowanie)',
    brand: 'Kompakt HPL (Viyar.pl)',
    viyarArticleCode: '148925 / HPL12-CALACATTA',
    thicknessMm: 12,
    slabLengthMm: 4100,
    slabDepthMm: 650,
    hexColor: '#ECEEF1',
    hasWoodGrain: false,
    isCompactHpl: true,
  },
];

export const DEFAULT_COUNTERTOP_UI_CONFIG: KitchenCountertopConfig = {
  enabled: true,
  materialId: 'EGGER_HPL_38_OAK_HALIFAX',
  frontOverhangMm: 35,
  islandBarOverhangMm: 220,
  cornerJointMode: 'EUROJOINT_CNC',
  eurojointInsetMm: 10,
  jointDirection: 'MAIN_THROUGH',
};

export function getWorkspaceCountertops(): CountertopMaterialSpec[] {
  const engineWithV3 = EngineApi as { COUNTERTOP_CATALOG?: CountertopMaterialSpec[] };
  if (Array.isArray(engineWithV3.COUNTERTOP_CATALOG) && engineWithV3.COUNTERTOP_CATALOG.length > 0) {
    return engineWithV3.COUNTERTOP_CATALOG;
  }
  return COUNTERTOP_UI_CATALOG;
}

export function getWorkspaceDecors(customDecors?: MaterialDecorSpec[]): MaterialDecorSpec[] {
  const engineWithV2 = EngineApi as {
    getAllDecors?: (custom?: MaterialDecorSpec[]) => MaterialDecorSpec[];
    DECOR_CATALOG?: MaterialDecorSpec[];
  };
  if (typeof engineWithV2.getAllDecors === 'function') {
    const list = engineWithV2.getAllDecors(customDecors);
    // Merge any new V3 built-ins cleanly if engine list was partial
    if (list.length >= 22) {
      const map = new Map<string, MaterialDecorSpec>();
      for (const d of DECOR_UI_LIST) map.set(d.id, d);
      for (const d of list) map.set(d.id, d);
      return Array.from(map.values());
    }
  }
  const map = new Map<string, MaterialDecorSpec>();
  for (const d of DECOR_UI_LIST) map.set(d.id, d);
  if (Array.isArray(engineWithV2.DECOR_CATALOG)) {
    for (const d of engineWithV2.DECOR_CATALOG) {
      map.set(d.id, { ...map.get(d.id), ...d });
    }
  }
  if (Array.isArray(customDecors)) {
    for (const c of customDecors) {
      map.set(c.id, { ...c, isCustom: true });
    }
  }
  return Array.from(map.values());
}

export function solveWorkspaceAtticLines(
  lines: AtticBlueprintLines,
  ceilingHeightMm: number
): { kneeWallHeightMm: number; slopeRunMm: number; slopeAngleDeg: number } {
  const engineWithV2 = EngineApi as {
    solveAtticSlopeFromBlueprintLines?: (
      l: AtticBlueprintLines,
      ceilMm: number
    ) => { kneeWallHeightMm: number; slopeRunMm: number; slopeAngleDeg: number };
  };
  if (typeof engineWithV2.solveAtticSlopeFromBlueprintLines === 'function') {
    const res = engineWithV2.solveAtticSlopeFromBlueprintLines(lines, ceilingHeightMm);
    if (
      lines.kneeWallOverrideMm !== undefined &&
      Number.isFinite(lines.kneeWallOverrideMm) &&
      res.kneeWallHeightMm !== Math.round(lines.kneeWallOverrideMm)
    ) {
      const knee = Math.round(
        clampNum(lines.kneeWallOverrideMm, 150, Math.max(200, ceilingHeightMm - 100))
      );
      const slope =
        lines.line2DistanceFromWallMm > 0 && lines.line2HeightMm > knee
          ? (lines.line2HeightMm - knee) / lines.line2DistanceFromWallMm
          : 1;
      const run = Math.round(Math.max(100, (ceilingHeightMm - knee) / Math.max(0.05, slope)));
      const deg = Number(((Math.atan(Math.max(0.05, slope)) * 180) / Math.PI).toFixed(1));
      return { kneeWallHeightMm: knee, slopeRunMm: run, slopeAngleDeg: deg };
    }
    return res;
  }
  const dx = lines.line2DistanceFromWallMm - lines.line1DistanceFromWallMm;
  const dy = lines.line2HeightMm - lines.line1HeightMm;
  const rawSlope = Math.abs(dx) >= 1 && dy > 0 ? dy / dx : 1;
  const computedKnee = lines.line1HeightMm - rawSlope * lines.line1DistanceFromWallMm;
  const kneeWallHeightMm = Math.round(
    clampNum(
      lines.kneeWallOverrideMm !== undefined ? lines.kneeWallOverrideMm : computedKnee,
      150,
      Math.max(200, ceilingHeightMm - 100)
    )
  );
  const effSlope =
    lines.kneeWallOverrideMm !== undefined && lines.line2DistanceFromWallMm > 0
      ? Math.max(0.05, (lines.line2HeightMm - kneeWallHeightMm) / lines.line2DistanceFromWallMm)
      : rawSlope;
  const slopeRunMm = Math.round(Math.max(100, (ceilingHeightMm - kneeWallHeightMm) / effSlope));
  const slopeAngleDeg = Number(((Math.atan(effSlope) * 180) / Math.PI).toFixed(1));
  return { kneeWallHeightMm, slopeRunMm, slopeAngleDeg };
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
  const ct = COUNTERTOP_UI_CATALOG.find((c) => c.id === decorId);
  if (ct) {
    return {
      id: ct.id,
      name: ct.name,
      hexColor: ct.hexColor,
      hasWoodGrain: ct.hasWoodGrain,
      brand: ct.brand,
      viyarArticleCode: ct.viyarArticleCode,
    };
  }
  return {
    id: decorId,
    name: String(decorId),
    hexColor: '#9CA3AF',
    hasWoodGrain: false,
  };
}

export const VIYAR_CATEGORY_LABELS: Record<ViyarMaterialCategory, string> = {
  LAMINATED_BOARD: 'Płyta laminowana (Egger / Krono / Cleaf)',
  MDF_PAINTED_FRONT: 'Front MDF lakierowany gładki',
  MDF_MILLED_FRONT: 'Front MDF frezowany (BelViso)',
  PVC_FOIL_BELVISO: 'Front MDF w okleinie folii PVC (BelViso)',
  NATURAL_VENEER_BELVISO: 'Front w okleinie forniru naturalnego / ALPI',
  BELVISO_ALU_GLASS: 'Witryna ramkowa BelViso Glass',
  ACRYLIC_AGT_FRONT: 'Płyta / front akrylowy AGT',
  COMPACT_FENIX: 'Płyta supermat Fenix NTM',
  HPL_COUNTERTOP: 'Blat kuchenny HPL / Kompakt',
  HDF_BOARD: 'Płyta pleców / dna HDF',
  GLASS_MIRROR: 'Lustro / szkło Lacobel',
};

export const FRONT_MILLING_LABELS: Record<FrontMillingProfile, string> = {
  FLAT: 'Gładki bez frezowania',
  BELVISO_JPULL: 'BelViso J-Pull (uchwyt frezowany)',
  BELVISO_SHAKER_FRAME: 'BelViso Ramiak / Shaker',
  BELVISO_MICRO_FRAME: 'BelViso Mikroramka wąska',
  BELVISO_FLUTED_LAMELLA: 'BelViso Ryflowany / Lamela pionowa',
  BELVISO_VENETO_VENEER: 'BelViso Veneto Fornir naturalny',
  BELVISO_ALU_GLASS_FRAME: 'Ramka aluminiowa BelViso Glass',
};

export const COOKTOP_KIND_META: Record<
  CooktopKind,
  { label: string; cutoutText: string }
> = {
  NONE: { label: 'Brak płyty grzewczej w blacie', cutoutText: '' },
  INDUCTION_60: {
    label: 'Indukcja 60 cm (wycięcie 560×490 mm)',
    cutoutText: '560×490 mm',
  },
  INDUCTION_80: {
    label: 'Indukcja 80 cm (wycięcie 750×490 mm)',
    cutoutText: '750×490 mm',
  },
  INDUCTION_90_EXTRACTOR: {
    label: 'Indukcja 90 cm z wyciągiem (wycięcie 860×490 mm)',
    cutoutText: '860×490 mm',
  },
  GAS_60_GLASS: {
    label: 'Płyta gazowa na szkle 60 cm (wycięcie 560×480 mm)',
    cutoutText: '560×480 mm',
  },
};

export const DRAWER_RUNNER_BRAND_META: Record<
  DrawerRunnerBrand,
  {
    label: string;
    construction: DrawerConstructionKind;
    bottomDeductionMm: number;
    backDeductionMm: number;
    hint: string;
  }
> = {
  BLUM_MERIVOBOX: {
    label: 'Blum Merivobox (stalowe boki, dno/tył 16 mm)',
    construction: 'SYSTEM_16MM',
    bottomDeductionMm: 75,
    backDeductionMm: 87,
    hint: 'Viyar.pl Blum Merivobox M/K · odjęcia dna -75 mm, tyłu -87 mm',
  },
  BLUM_TANDEMBOX_ANTARO: {
    label: 'Blum Tandembox Antaro (stalowe boki 16 mm)',
    construction: 'SYSTEM_16MM',
    bottomDeductionMm: 75,
    backDeductionMm: 87,
    hint: 'Viyar.pl Blum Tandembox Antaro · odjęcia dna -75 mm, tyłu -87 mm',
  },
  BLUM_MOVENTO_WOOD: {
    label: 'Blum Movento (prowadnice kryte + skrzynka z płyty)',
    construction: 'WOODEN_BOX',
    bottomDeductionMm: 42,
    backDeductionMm: 42,
    hint: 'Viyar.pl Blum Movento 760H + sprzęgła T51.1700 · pełna skrzynka z płyty',
  },
  HETTICH_AVANTECH_YOU: {
    label: 'Hettich AvanTech YOU (cienkie stalowe boki 16 mm)',
    construction: 'SYSTEM_16MM',
    bottomDeductionMm: 51,
    backDeductionMm: 63,
    hint: 'Viyar.pl Hettich AvanTech YOU · odjęcia dna -51 mm, tyłu -63 mm',
  },
  HETTICH_QUADRO_V6: {
    label: 'Hettich Quadro V6 (prowadnice kryte do drewna)',
    construction: 'WOODEN_BOX',
    bottomDeductionMm: 42,
    backDeductionMm: 42,
    hint: 'Viyar.pl Hettich Quadro V6 Silent System · pełna skrzynka z płyty',
  },
  MULLER_BOX_PROFI: {
    label: 'Muller Box Profi Line (Viyar.pl system 16 mm)',
    construction: 'SYSTEM_16MM',
    bottomDeductionMm: 75,
    backDeductionMm: 87,
    hint: 'Viyar.pl Muller Box Profi cichy domyk · odjęcia dna -75 mm, tyłu -87 mm',
  },
};

export const SLIDING_TRACK_BRAND_META: Record<
  SlidingTrackBrand,
  {
    label: string;
    defaultTrackZoneDepthMm: number;
    hint: string;
  }
> = {
  STARKE_SLIM: {
    label: 'Starke Slim (Viyar.pl wąski profil alu)',
    defaultTrackZoneDepthMm: 95,
    hint: 'Szyna dwutorowa Starke Slim + wózki łożyskowane · cofnięcie półek 95 mm',
  },
  STARKE_CLASSIC: {
    label: 'Starke Classic (Viyar.pl rączka C/H alu)',
    defaultTrackZoneDepthMm: 95,
    hint: 'Szyna dwutorowa Starke Classic + szczotki · cofnięcie półek 95 mm',
  },
  SEVROLL_CONCORDIA: {
    label: 'Sevroll Concordia / Gemini dwutorowy',
    defaultTrackZoneDepthMm: 95,
    hint: 'System aluminiowy dwutorowy · cofnięcie wnętrza o 95 mm',
  },
  HETTICH_TOPLINE_L: {
    label: 'Hettich TopLine L (system nakładany górny)',
    defaultTrackZoneDepthMm: 18,
    hint: 'Drzwi nakładane przed korpusem · cofnięcie wnętrza tylko 18 mm',
  },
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

/**
 * All 29 ModuleKinds organized into 5 clean carpenter subgroups (#65)
 */
export const MODULE_CATALOG_ENTRIES: ModuleCatalogEntry[] = [
  // 1. Szafki dolne (9)
  {
    kind: 'BASE_DOORS',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Dolna drzwiowa',
    description: '1 lub 2 fronty uchylne, półki, trawersy pod blat',
    dimsHint: '600×760×560',
    codePrefix: 'K-D',
  },
  {
    kind: 'BASE_DRAWERS',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Dolna z szufladami',
    description: '1–5 szuflad Blum/Hettich/Muller lub skrzynkowe z płyty',
    dimsHint: '600×760×560',
    codePrefix: 'K-SZ',
  },
  {
    kind: 'BASE_INDUCTION_DRAWERS',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Pod płytę indukcyjną',
    description: 'Szafka z przegrodą termiczną, szufladami i wycięciem CNC w blacie',
    dimsHint: '800×760×560',
    codePrefix: 'K-IND',
  },
  {
    kind: 'BASE_SINK',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Pod zlew',
    description: 'Bez półek, z blendą podzlewową, otwartym tyłem i wycięciem zlewu',
    dimsHint: '800×760×560',
    codePrefix: 'K-ZL',
  },
  {
    kind: 'BASE_DISHWASHER',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Front zmywarki',
    description: 'Zmywarka w zabudowie: sam front meblowy + cokół (bez korpusu)',
    dimsHint: '600×760×560',
    codePrefix: 'K-ZM',
  },
  {
    kind: 'BASE_OVEN',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Pod piekarnik',
    description: 'Nisza 595 mm pod piekarnik + szuflada dolna na blachy',
    dimsHint: '600×760×560',
    codePrefix: 'K-PK',
  },
  {
    kind: 'BASE_WASTE_SORTER',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Sortownik śmieci',
    description: 'Front wysuwny na prowadnicach z zestawem koszy do segregacji',
    dimsHint: '400×760×560',
    codePrefix: 'K-SRT',
  },
  {
    kind: 'BASE_OPEN_WINE',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Regał otwarty / wino',
    description: 'Otwarty korpus z dekoru frontowego z półkami / butelczarką',
    dimsHint: '300×760×560',
    codePrefix: 'K-WIN',
  },
  {
    kind: 'BASE_ISLAND',
    zone: 'KITCHEN',
    group: 'Szafki dolne',
    shortLabel: 'Moduł wyspowy / półwysep',
    description: 'Szafka wyspowa z pełnymi plecami meblowymi 18/19 mm od strony salonu',
    dimsHint: '900×760×600',
    codePrefix: 'K-WYS',
  },

  // 2. Cargo i narożne (7)
  {
    kind: 'BASE_CARGO',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Dolne Cargo wysuwne',
    description: 'Wąska szafka dolna 150–300 mm z koszem Cargo 2/3-poziomowym',
    dimsHint: '200×760×560',
    codePrefix: 'K-CRG',
  },
  {
    kind: 'BASE_CORNER_BLIND',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Narożna ślepa prosta',
    description: 'Prosta narożna z blendą dystansową i 1 frontem',
    dimsHint: '1050×760×560',
    codePrefix: 'K-NS',
  },
  {
    kind: 'BASE_CORNER_L',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Narożna dolna L łamana',
    description: 'Zabudowa L z 2-częściowym frontem łamanym na zawiasach 165°',
    dimsHint: '900×900×760',
    codePrefix: 'K-NL',
  },
  {
    kind: 'BASE_CORNER_MAGIC',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Narożna Magic Corner',
    description: 'Szafka narożna z wysuwnym systemem koszy Magic Corner / LeMans',
    dimsHint: '1050×760×560',
    codePrefix: 'K-MC',
  },
  {
    kind: 'WALL_CARGO',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Górne Cargo przyprawy',
    description: 'Wąska szafka wisząca 150–300 mm z wysuwnym koszem górnym',
    dimsHint: '200×760×330',
    codePrefix: 'K-WCR',
  },
  {
    kind: 'WALL_CORNER_L',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Górna narożna L',
    description: 'Szafka wisząca narożna w kształcie L z frontem łamanym',
    dimsHint: '600×600×760',
    codePrefix: 'K-WNL',
  },
  {
    kind: 'WALL_CORNER_DIAG45',
    zone: 'KITCHEN',
    group: 'Cargo i narożne',
    shortLabel: 'Górna narożna 45°',
    description: 'Szafka wisząca pięciokątna ze ściętym frontem ukośnym 45°',
    dimsHint: '600×760×330',
    codePrefix: 'K-W45',
  },

  // 3. Szafki górne i witryny (7)
  {
    kind: 'WALL_DOORS',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Górna drzwiowa',
    description: 'Szafka wisząca 1 lub 2 drzwi, opcja opuszczanego frontu',
    dimsHint: '600×760×330',
    codePrefix: 'K-W',
  },
  {
    kind: 'WALL_FLAP_SINGLE',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Górna klapa HK',
    description: 'Pojedyncza klapa uchylna w górę (podnośnik Blum Aventos HK)',
    dimsHint: '600×400×330',
    codePrefix: 'K-HK',
  },
  {
    kind: 'WALL_FLAP_BIFOLD',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Górna łamana HF',
    description: 'Klapa podwójnie łamana 2-częściowa (podnośnik Aventos HF)',
    dimsHint: '800×760×330',
    codePrefix: 'K-HF',
  },
  {
    kind: 'WALL_HOOD_INSERT',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Górna pod okap wkład',
    description: 'Podwyższony wieniec pod okap do zabudowy i przepust rury Ø150',
    dimsHint: '800×760×330',
    codePrefix: 'K-OKP',
  },
  {
    kind: 'WALL_DISH_DRYER',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Górna z ociekarką',
    description: 'Otwarte wentylowane dno z 2-poziomową suszarką nierdzewną do naczyń',
    dimsHint: '800×760×330',
    codePrefix: 'K-SUS',
  },
  {
    kind: 'WALL_VITRINE_GLASS',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Witryna BelViso Glass',
    description: 'Przeszklony front w anodowanej ramce alu i półki ze szkła hartowanego',
    dimsHint: '600×760×330',
    codePrefix: 'K-WIT',
  },
  {
    kind: 'WALL_MEZZANINE',
    zone: 'KITCHEN',
    group: 'Szafki górne i witryny',
    shortLabel: 'Antresola głęboka',
    description: 'Głęboka szafka podsufitowa 560 mm z klapą otwieraną ku górze',
    dimsHint: '800×360×560',
    codePrefix: 'K-ANT',
  },

  // 4. Słupki wysokie (3)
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
    shortLabel: 'Słupek spiżarnia / Cargo',
    description: 'Wysoki słupek z półkami lub wysokim koszem Cargo Maxi',
    dimsHint: '450×2120×580',
    codePrefix: 'K-SP',
  },

  // 5. Szafy wnękowe i poddasza (3)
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
    shortLabel: 'Szafa przesuwna Starke',
    description: '2–5 skrzydeł Starke/Sevroll/TopLine, cofnięcie 95 mm, szprosy i lustro',
    dimsHint: '2400×2550×650',
    codePrefix: 'S-P',
  },
  {
    kind: 'WARDROBE_ATTIC_SLOPED',
    zone: 'WARDROBE',
    group: 'Szafy i poddasza',
    shortLabel: 'Szafa pod skosem (100 cm)',
    description: 'Poddasze: kolankowa 100 cm (1000 mm), skos boczny i tylny, niska strefa szuflad',
    dimsHint: '2600×2600×620',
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

export const BUNDLED_HOUSE_BLUEPRINT_URL = './presets/projekt-domu-parter-poddasze.jpg';

/**
 * R24: Attic knee wall = 100 cm (1000 mm), LINIA H=140cm at 400 mm, LINIA H=220cm at 1200 mm -> 45.0°
 */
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
    label: 'Poddasze: Pokój lewy 11.23 m² (319×512 cm, kolankowa 100 cm)',
    subtitle: 'Ścianka kolankowa 100 cm (1000 mm) · LINIA H=140 (40 cm) i H=220 (120 cm)',
    floorLevel: 'ATTIC',
    roomWidthMm: 3190,
    roomDepthMm: 5120,
    roomHeightMm: 2600,
    cropNorm: [0.114, 0.618, 0.198, 0.312],
    atticLines: {
      enabled: true,
      slopeSide: 'BOTH',
      line1HeightMm: 1400,
      line1DistanceFromWallMm: 400,
      line2HeightMm: 2200,
      line2DistanceFromWallMm: 1200,
      kneeWallOverrideMm: 1000,
    },
  },
  {
    id: 'poddasze-pokoj-prawy',
    label: 'Poddasze: Pokój prawy 12.93 m² (356×512 cm, kolankowa 100 cm)',
    subtitle: 'Ścianka kolankowa 100 cm (1000 mm) · LINIA H=140 (40 cm) i H=220 (120 cm)',
    floorLevel: 'ATTIC',
    roomWidthMm: 3560,
    roomDepthMm: 5120,
    roomHeightMm: 2600,
    cropNorm: [0.495, 0.618, 0.215, 0.312],
    atticLines: {
      enabled: true,
      slopeSide: 'BOTH',
      line1HeightMm: 1400,
      line1DistanceFromWallMm: 400,
      line2HeightMm: 2200,
      line2DistanceFromWallMm: 1200,
      kneeWallOverrideMm: 1000,
    },
  },
];

export const BOARD_THICKNESS_OPTIONS: BoardThicknessMm[] = [16, 18, 19, 22, 28, 36];
export const ALL_VIYAR_THICKNESS_OPTIONS: BoardThicknessMm[] = [3, 4, 10, 12, 16, 18, 19, 22, 28, 36];
export const EDGE_THICKNESS_OPTIONS: EdgeThicknessMm[] = [0, 0.8, 1, 2];
export const RUNNER_LENGTH_OPTIONS: number[] = [270, 300, 350, 400, 450, 500, 550];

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
  COUNTERTOP: 'Blaty HPL i kompakt',
};

export const HARDWARE_CATEGORY_LABELS: Record<HardwareItem['category'], string> = {
  HINGE: 'Zawiasy',
  DRAWER_RUNNER: 'Prowadnice szuflad',
  FLAP_LIFT: 'Podnośniki klap',
  SLIDING_TRACK: 'Mechanizmy przesuwne',
  PROFILE_GOLA: 'Profile Gola',
  CARGO_BASKET: 'Kosze Cargo i Magic',
  COUNTERTOP_JOINT: 'Złącza blatów CNC',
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
