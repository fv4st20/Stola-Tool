export type BoardThicknessMm = 3 | 4 | 10 | 16 | 18 | 19 | 22 | 28 | 36;
export type EdgeThicknessMm = 0 | 0.8 | 1 | 2;
export type GrainMode = 'LENGTH' | 'WIDTH' | 'NONE';
export type DimensionDisplayMode = 'BOTH' | 'FINISHED' | 'CUT';

export type PartCategory =
  | 'FRONT'          // Fronty drzwi, szuflad, klap + elementy widoczne z płyty frontowej (blendy, boki widoczne, cokoły)
  | 'CORPUS'         // Boki, wieńce, trawersy, półki, przegrody, listwy dystansowe, elementy szuflad z płyty
  | 'HDF'            // Plecy HDF / dna szuflad HDF
  | 'SLIDING_FILL'   // Wypełnienia skrzydeł przesuwnych (płyta / lustro / szkło Lacobel)
  | 'GLASS_MIRROR';  // Czyste tafle lustra / szkła w drzwiach przesuwnych

export type BuiltinDecorId =
  | 'WHITE_ALPINE'
  | 'CASHMERE_MAT'
  | 'ANTHRACITE_MAT'
  | 'BLACK_MAT'
  | 'OAK_ARTISAN'
  | 'OAK_HALIFAX'
  | 'WALNUT_WARM'
  | 'MIRROR_SILVER'
  | 'LACOBEL_WHITE'
  | 'HDF_RAW'
  | 'VIYAR_EGGER_W1000_ST9'
  | 'VIYAR_EGGER_U702_ST9'
  | 'VIYAR_EGGER_H1180_ST37'
  | 'VIYAR_EGGER_H3303_ST10'
  | 'VIYAR_KRONO_5527_SN'
  | 'VIYAR_KRONO_K003_PW'
  | 'VIYAR_AGT_SUPRAMAT_CASHMERE'
  | 'VIYAR_AGT_SUPRAMAT_WHITE'
  | 'VIYAR_BELVISO_MDF_MAT_WHITE'
  | 'VIYAR_BELVISO_JPULL_CASHMERE'
  | 'VIYAR_BELVISO_FRAME_ANTHRACITE'
  | 'VIYAR_FENIX_NTM_BLACK';

export type DecorId = BuiltinDecorId | (string & {});

export type ViyarMaterialCategory =
  | 'LAMINATED_BOARD'
  | 'MDF_PAINTED_FRONT'
  | 'MDF_MILLED_FRONT'
  | 'ACRYLIC_AGT_FRONT'
  | 'COMPACT_FENIX'
  | 'HDF_BOARD'
  | 'GLASS_MIRROR';

export type FrontMillingProfile =
  | 'FLAT'
  | 'BELVISO_JPULL'
  | 'BELVISO_SHAKER_FRAME'
  | 'BELVISO_MICRO_FRAME';

export interface MaterialDecorSpec {
  id: DecorId;
  name: string;             // np. "Dąb Artisan", "Kaszmir Mat", "Biel Alpejska"
  hexColor: string;
  hasWoodGrain: boolean;
  isReflective?: boolean;
  isGlass?: boolean;
  brand?: string;                     // np. "Egger (Viyar.pl)", "BelViso / ViyarFronts", "AGT", "Kronospan"
  viyarArticleCode?: string;          // Kod towaru na viyar.pl, np. "84219" lub "W1000 ST9"
  viyarEdgeArticleCode?: string;      // Kod pasującego obrzeża w Viyar, np. "91204 (Rehau ABS 22x0.8)"
  viyarCategory?: ViyarMaterialCategory;
  defaultThicknessMm?: BoardThicknessMm;
  sheetLengthMm?: number;             // np. 2800 (standard), 2750 (AGT/MDF), 3050 (Fenix)
  sheetWidthMm?: number;              // np. 2070 (standard), 1830, 1220, 1300
  recommendedEdgeMm?: EdgeThicknessMm;// np. 0 dla BelViso MDF lakierowanego, 1 dla AGT PUR, 2 dla laminatu
  frontMillingProfile?: FrontMillingProfile;
  viyarUrl?: string;
  isCustom?: boolean;
}

export interface FloorPlanCalibrationLine {
  p1Norm: [number, number];           // [0..1, 0..1] względem pełnego obrazu
  p2Norm: [number, number];
  realLengthMm: number;
}

export interface AtticBlueprintLines {
  enabled: boolean;
  slopeSide: 'LEFT' | 'RIGHT' | 'BOTH';
  line1HeightMm: number;              // domyślnie 1400 (LINIA H=140cm)
  line1DistanceFromWallMm: number;    // odległość linii H=140cm od ściany w mm
  line2HeightMm: number;              // domyślnie 2200 (LINIA H=220cm)
  line2DistanceFromWallMm: number;    // odległość linii H=220cm od ściany w mm
}

export interface FloorPlanConfig {
  imageDataUrl: string;               // DataURL lub '/presets/projekt-domu-parter-poddasze.jpg'
  fileName: string;
  imageNaturalWidthPx: number;
  imageNaturalHeightPx: number;
  floorLevel: 'GROUND' | 'ATTIC';
  cropNorm: [number, number, number, number]; // [x, y, w, h] w [0..1] wybranego pomieszczenia
  calibration?: FloorPlanCalibrationLine;
  mmPerPixel: number;
  offsetXMm: number;
  offsetZMm: number;
  opacity: number;                    // 0.1..1.0
  visibleIn3D: boolean;
  atticLines?: AtticBlueprintLines;
}

export type RoomFixtureKind =
  | 'FRIDGE_FREESTANDING'
  | 'WASHING_MACHINE'
  | 'TUMBLE_DRYER'
  | 'TV_SCREEN'
  | 'DISHWASHER_STANDALONE'
  | 'RANGE_COOKER_HOOD'
  | 'WINDOW_SILL'
  | 'ROOM_DOOR'
  | 'PLUMBING_STACK'
  | 'RADIATOR';

export interface RoomFixture {
  id: string;
  code: string;
  name: string;
  kind: RoomFixtureKind;
  xMm: number;
  yMm: number;
  zMm: number;
  rotationDeg: 0 | 90 | -90 | 180;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  clearanceMm: number;                // wymagany luz (np. 15 mm dla pralki)
  doorSwingMm?: number;               // zasięg otwierania drzwi (np. 600 mm pralka/lodówka, 800 mm drzwi)
}

export interface PartGrooveSpec {
  face: 'BACK' | 'FRONT';
  axis: 'LENGTH' | 'WIDTH';
  offsetFromEdgeMm: number;           // np. 16 mm od tylnej krawędzi boku/wieńca
  widthMm: number;                    // np. 4 mm pod HDF 3 mm
  depthMm: number;                    // np. 8 mm
}

export interface GapRules {
  marginLeftMm: number;     // domyślnie 2
  marginRightMm: number;    // domyślnie 2
  marginTopMm: number;      // domyślnie 2 (lub 3 pod blatem)
  marginBottomMm: number;   // domyślnie 0 lub 2
  gapHorizontalMm: number;  // szczelina pozioma między szufladami/klapami, domyślnie 4
  gapVerticalMm: number;    // szczelina pionowa między drzwiami 2-skrzydłowymi, domyślnie 4
}

export interface CorpusJoineryRules {
  assemblyMode: 'SIDES_THROUGH' | 'BOTTOM_THROUGH'; // Boki przelotowe vs Boki stojące na wieńcu dolnym
  baseTopMode: 'STRETCHERS_100MM' | 'FULL_TOP';     // W dolnych szafkach: 2 trawersy 100 mm vs pełny wieniec
  backMountMode: 'APPLIED' | 'GROOVED';             // Plecy HDF nakładane (-2 mm od krawędzi) vs wpuszczane w nut
  backGrooveDepthMm: number;                        // domyślnie 8
  backGrooveSetbackMm: number;                      // domyślnie 16
  corpusThicknessMm: BoardThicknessMm;              // domyślnie 18
  frontThicknessMm: BoardThicknessMm;               // domyślnie 18 (lub 19 dla MDF lakier)
  hdfThicknessMm: 3 | 4;                            // domyślnie 3
  drawerBoxThicknessMm: 16 | 18;                    // domyślnie 16
  corpusEdgeMm: EdgeThicknessMm;                    // domyślnie 0.8 lub 1
  frontEdgeMm: EdgeThicknessMm;                     // domyślnie 2 (lub 0 dla lakieru MDF)
}

export type ZoneType = 'KITCHEN' | 'WARDROBE';

export type KitchenModuleKind =
  | 'BASE_DOORS'        // Szafka dolna 1 lub 2 drzwi
  | 'BASE_DRAWERS'      // Szafka dolna z szufladami (1-4 szt., równe lub własne wysokości)
  | 'BASE_SINK'         // Szafka pod zlew (bez półek, z trawersem pionowym)
  | 'BASE_DISHWASHER'   // Zmywarka w zabudowie (tylko front meblowy + cokół, bez korpusu!)
  | 'BASE_OVEN'         // Szafka pod piekarnik do zabudowy + szuflada dolna
  | 'BASE_CORNER_BLIND' // Szafka narożna prosta (ślepa) z blendą narożną i 1 frontem
  | 'BASE_CORNER_L'     // Szafka narożna L z frontami łamanymi 2-częściowymi
  | 'WALL_DOORS'        // Szafka górna wisząca 1 lub 2 drzwi
  | 'WALL_FLAP_SINGLE'  // Szafka górna z klapą pojedynczą (Aventos HK/HK-S)
  | 'WALL_FLAP_BIFOLD'  // Szafka górna z klapą podwójnie łamaną (Aventos HF)
  | 'TALL_FRIDGE'       // Słupek wysoki pod lodówkę w zabudowie (2 fronty)
  | 'TALL_OVEN_MICRO'   // Słupek wysoki z piekarnikiem, mikrofalą, szufladami na dole i szafką u góry
  | 'TALL_PANTRY';      // Słupek spiżarniany / cargo

export type WardrobeModuleKind =
  | 'WARDROBE_HINGED'         // Szafa wnękowa z drzwiami uchylnymi (+ opcjonalny rząd pawlaczy u góry)
  | 'WARDROBE_SLIDING'        // Szafa wnękowa z drzwiami przesuwnymi w ramach aluminiowych
  | 'WARDROBE_ATTIC_SLOPED';  // Szafa pod skosem na poddaszu (skos boczny L/P/oba i/lub skos tylny + szuflady/uchylne/przesuwne)

export type ModuleKind = KitchenModuleKind | WardrobeModuleKind;

export type HandleSystem =
  | 'STANDARD_HANDLE'
  | 'TIP_ON'
  | 'GOLA_L_C'          // Profil Gola L pod blatem (-26mm) i C między szufladami
  | 'GOLA_VERTICAL'     // Profil Gola pionowy w słupkach
  | 'DROP_FRONT_WALL';  // Opuszczany front w szafce górnej (np. +18mm w dół poniżej wieńca)

export type DrawerConstructionKind =
  | 'SYSTEM_16MM'       // Stalowe boki (np. Blum Tandembox/Merivobox/Axis Pro): dno 16mm + tył 16mm
  | 'WOODEN_BOX';       // Pełna skrzynka szuflady z płyty (2 boki + przód wewn. + tył + dno)

export interface DrawerLayoutSpec {
  count: number;                     // 1..5
  customHeightsRatioOrMm?: number[]; // jeśli podane (w mm lub udziałach), zastępuje równy podział
  construction: DrawerConstructionKind;
  nominalRunnerLengthMm: number;     // np. 500, 450, 400, 350
  systemBottomDeductionMm: number;   // domyślnie 75 (Tandembox)
  systemBackDeductionMm: number;     // domyślnie 87 (Tandembox)
  continuousGrain: boolean;          // ciągłość słoja na kolumnie szuflad
}

export type SideSlopeMode = 'NONE' | 'LEFT' | 'RIGHT' | 'BOTH';

export interface AtticSlopeSpec {
  sideSlopeMode: SideSlopeMode;
  leftKneeHeightMm: number;          // wysokość ścianki kolankowej lewej (np. 950 mm)
  leftSlopeRunMm: number;            // szerokość pozioma skosu lewego (np. 1100 mm)
  rightKneeHeightMm: number;         // wysokość ścianki kolankowej prawej (np. 950 mm)
  rightSlopeRunMm: number;           // szerokość pozioma skosu prawego
  corpusUnderSlopeMode: 'SLOPED_TOP' | 'STEPPED_MODULES';
  kneeZoneLowDrawersCount: number;   // 0 lub 1..4 zewnętrznych szuflad w niskiej strefie pod skosem
  kneeZoneHeightMm: number;          // wysokość strefy dolnych szuflad pod skosem (np. 850 mm)
  hasBackSlope: boolean;             // skos dachu schodzący na plecy szafy
  backKneeHeightMm: number;          // wysokość pionowych pleców z tyłu (np. 1100 mm)
  topDepthMm: number;                // zredukowana głębokość u samej góry szafy (np. 250 mm)
}

export interface SlidingDoorFieldSpec {
  id: string;
  heightRatio: number;               // udział wysokości pola (np. 0.25 / 0.50 / 0.25)
  materialType: 'BOARD_18' | 'BOARD_10' | 'MIRROR_4' | 'LACOBEL_4';
  decorId: DecorId;
}

export interface SlidingSystemSpec {
  doorCount: number;                 // 2..5 skrzydeł
  handleOverlapWidthMm: number;      // szerokość zakładki rączki pionowej (domyślnie 28 mm)
  trackHeightDeductionMm: number;    // odjęcie na tor górny + dolny dla skrzydła (domyślnie 40 mm)
  stileWidthDeductionMm: number;     // odjęcie profili pionowych od szerokości płyty wypełnienia (domyślnie 36 mm)
  muntinGapMm: number;               // odjęcie na szpros poziomy (domyślnie 8 mm)
  fields: SlidingDoorFieldSpec[];    // podział skrzydła szprosami poziomymi (1..4 pola)
}

export interface WardrobeSectionSpec {
  id: string;
  widthMm?: number;                  // opcjonalna własna szerokość sekcji (domyślnie równe)
  shelfCount: number;
  hasHangingRod: boolean;
  internalDrawersCount: number;      // szuflady wewnętrzne (kontenerki) -> wymagają listew dystansowych pod zawiasy!
  hingeSpacerWidthMm: number;        // domyślnie 30 mm listwa dystansowa przy drzwiach uchylnych
}

export interface FillerAndTrimSpec {
  leftFillerWidthMm: number;         // blenda lewa przy ścianie (0 = brak, np. 50 mm)
  rightFillerWidthMm: number;        // blenda prawa przy ścianie
  topFillerHeightMm: number;         // blenda górna podsufitowa
  leftVisiblePanel: boolean;         // bok widoczny nakładany z płyty frontowej
  rightVisiblePanel: boolean;
  plinthHeightMm: number;            // wysokość cokołu / nóżek (np. 100 mm w kuchni, 80 mm w szafie)
  includePlinthBoard: boolean;       // czy doliczyć formatkę cokołu
}

export interface CabinetModule {
  id: string;
  code: string;                      // np. "K-D1", "K-SZ2", "S-POD1"
  name: string;
  zone: ZoneType;
  kind: ModuleKind;
  xMm: number;                       // pozycja X w ciągu zabudowy
  yMm: number;                       // wysokość zawieszenia (0 dla stojących, np. 1420 dla szafek górnych)
  zMm: number;                       // odsunięcie Z (0 przy ścianie głównej)
  rotationDeg: 0 | 90 | -90;         // dla zabudowy kuchennej w kształcie L
  widthMm: number;                   // szerokość całkowita (lub ramię główne)
  secondaryWidthMm?: number;         // drugie ramię dla szafki narożnej L lub część ślepa
  heightMm: number;                  // wysokość korpusu (bez nóżek/cokołu dla kuchni, całkowita dla szafy)
  depthMm: number;                   // głębokość korpusu (np. 560 kuchnia dół, 320 góra, 620 szafa)
  doorCount: number;                 // 1..6 (dla modułów drzwiowych/uchylnych)
  hingeSide: 'LEFT' | 'RIGHT' | 'SPLIT';
  topLoftHeightMm?: number;          // wysokość górnego pawlacza w szafie uchylnej (0/undefined = brak)
  shelfCount: number;
  handleSystem: HandleSystem;
  dropFrontWallMm?: number;          // np. 18 mm dla opuszczanego frontu górnego
  ovenHeightMm?: number;             // np. 595 mm
  microwaveHeightMm?: number;        // np. 380 mm
  fridgeBottomFrontHeightMm?: number;// np. 716 mm dolny front zamrażarki
  frontDecorId: DecorId;
  corpusDecorId: DecorId;
  grainMode: GrainMode;
  gapOverrides?: Partial<GapRules>;
  joineryOverrides?: Partial<CorpusJoineryRules>;
  drawers?: DrawerLayoutSpec;
  atticSlope?: AtticSlopeSpec;
  slidingSystem?: SlidingSystemSpec;
  wardrobeSections?: WardrobeSectionSpec[];
  trims: FillerAndTrimSpec;
}

export interface BevelCutSpec {
  shape: 'TRAPEZOID_TOP' | 'TRIANGLE' | 'BACK_SLOPE_TRAPEZOID';
  heightLeftMm: number;
  heightRightMm: number;
  depthBottomMm?: number;
  depthTopMm?: number;
  bevelAngleDeg: number;             // kąt ścięcia w stopniach (np. 34.5°)
  slopedEdgeLengthMm: number;        // długość krawędzi skośnej (do okleiny)
  notes: string;
}

export interface HingeDrillingSpec {
  cupCount: number;                  // liczba puszek Ø35 mm na froncie
  cupOffsetsFromBottomMm: number[];  // odległości środków puszek od dolnej krawędzi frontu
  edgeOffsetMm: number;              // domyślnie 22.5 mm do środka puszki
  mountingSide: 'LEFT' | 'RIGHT' | 'TOP';
}

export interface CutlistPart {
  id: string;
  symbol: string;                    // np. "K-D1-F1", "S-POD1-BOK-L"
  moduleId: string;
  moduleCode: string;
  moduleName: string;
  partName: string;                  // np. "Front lewy", "Bok prawy (trapez pod skos)", "Dno szuflady"
  category: PartCategory;
  decorId: DecorId;
  materialName: string;
  thicknessMm: BoardThicknessMm;
  lengthFinishedMm: number;          // Wymiar gotowy Długość (pierwszy wymiar, wzdłuż słoja)
  widthFinishedMm: number;           // Wymiar gotowy Szerokość (drugi wymiar)
  lengthCutMm: number;               // Wymiar cięcia = lengthFinishedMm - edgeS1 - edgeS2
  widthCutMm: number;                // Wymiar cięcia = widthFinishedMm - edgeD1 - edgeD2
  quantity: number;
  grainMode: GrainMode;
  edgeD1Mm: EdgeThicknessMm;         // Krawędź wzdłuż długości 1
  edgeD2Mm: EdgeThicknessMm;         // Krawędź wzdłuż długości 2
  edgeS1Mm: EdgeThicknessMm;         // Krawędź wzdłuż szerokości 1
  edgeS2Mm: EdgeThicknessMm;         // Krawędź wzdłuż szerokości 2
  areaFinishedM2: number;            // powierzchnia łączna (lengthFinished * widthFinished * qty / 1e6)
  edgeTapeLinearMeters: number;      // metry bieżące obrzeża z naddatkiem
  bevel?: BevelCutSpec;              // wypełnione dla elementów skośnych na poddaszu
  hingeDrilling?: HingeDrillingSpec; // wypełnione dla frontów uchylnych/klap
  groove?: PartGrooveSpec;           // nut pod plecy HDF w bokach i wieńcach
  viyarArticleCode?: string;         // kod artykułu płyty/frontu w Viyar.pl
  viyarEdgeCode?: string;            // kod artykułu obrzeża w Viyar.pl
  frontMillingProfile?: FrontMillingProfile;
  sheetSizeLabel?: string;           // np. "2800×2070" lub "2750×1830"
  notes: string;
}

export interface HardwareItem {
  id: string;
  name: string;                      // np. "Zawias puszkowy Ø35 cichy domyk 110°", "Prowadnica szuflady L=500"
  category: 'HINGE' | 'DRAWER_RUNNER' | 'FLAP_LIFT' | 'SLIDING_TRACK' | 'PROFILE_GOLA' | 'ACCESSORY';
  unit: 'szt.' | 'kpl.' | 'mb';
  quantity: number;
  notes: string;
}

export interface EngineeringWarning {
  id: string;
  severity: 'ERROR' | 'WARNING' | 'INFO';
  moduleId?: string;
  moduleCode?: string;
  fixtureId?: string;
  fixtureCode?: string;
  code:
    | 'SLOPE_DOOR_COLLISION'
    | 'HINGE_ON_SLOPE'
    | 'DRAWER_HINGE_CONFLICT'
    | 'BOARD_SIZE_EXCEEDED'
    | 'DIMENSION_INVALID'
    | 'FIXTURE_COLLISION'
    | 'WASHER_CLEARANCE_LOW'
    | 'WINDOW_BLOCKED';
  title: string;
  message: string;
  recommendation: string;
}

export interface MaterialGroupSummary {
  key: string;
  category: PartCategory;
  decorId: DecorId;
  materialName: string;
  thicknessMm: BoardThicknessMm;
  totalPartsCount: number;
  netAreaM2: number;
  estimatedSheets2800x2070: number;  // Math.ceil((netAreaM2 * 1.18) / (sheetLength * sheetWidth)) dla płyt meblowych
  edgeMetersByThickness: Record<string, number>;
  viyarArticleCode?: string;
  sheetLengthMm?: number;
  sheetWidthMm?: number;
}

export interface ProjectCalculationResult {
  parts: CutlistPart[];
  hardware: HardwareItem[];
  materialSummaries: MaterialGroupSummary[];
  warnings: EngineeringWarning[];
  totals: {
    totalPartsQty: number;
    frontAreaM2: number;
    corpusAreaM2: number;
    hdfAreaM2: number;
    totalEdgeMeters: number;
  };
}

export interface StolarzProject {
  id: string;
  name: string;
  clientName: string;
  createdAtIso: string;
  updatedAtIso: string;
  activeZoneFilter: 'ALL' | ZoneType;
  dimensionDisplayMode: DimensionDisplayMode;
  roomWidthMm: number;               // szerokość ściany / wnęki (np. 3600 mm)
  roomHeightMm: number;              // wysokość pomieszczenia (np. 2600 mm)
  roomDepthMm: number;               // głębokość sceny (np. 2400 mm)
  kitchenCountertopThicknessMm: number; // np. 38 mm
  globalGaps: GapRules;
  globalJoinery: CorpusJoineryRules;
  modules: CabinetModule[];
  fixtures?: RoomFixture[];
  floorPlan?: FloorPlanConfig | null;
  customDecors?: MaterialDecorSpec[];
}
