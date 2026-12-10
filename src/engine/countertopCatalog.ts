import {
  CountertopMaterialId,
  CountertopMaterialSpec,
  KitchenCountertopConfig,
} from '../types/domain';

export const COUNTERTOP_CATALOG: CountertopMaterialSpec[] = [
  {
    id: 'EGGER_HPL_38_OAK_HALIFAX',
    name: 'Blat HPL Egger H1180 ST37 Dąb Halifax Naturalny 38 mm',
    brand: 'Egger Postforming (Viyar.pl)',
    viyarArticleCode: '89180',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#A17449',
    hasWoodGrain: true,
    isCompactHpl: false,
  },
  {
    id: 'EGGER_HPL_38_CASHMERE',
    name: 'Blat HPL Egger U702 ST9 Kaszmir Mat 38 mm',
    brand: 'Egger Postforming (Viyar.pl)',
    viyarArticleCode: '89702',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#CBC0B6',
    hasWoodGrain: false,
    isCompactHpl: false,
  },
  {
    id: 'EGGER_HPL_38_BLACK_STONE',
    name: 'Blat HPL Egger F206 ST9 Pietra Grigia Czarny 38 mm',
    brand: 'Egger Postforming (Viyar.pl)',
    viyarArticleCode: '89206',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#25282D',
    hasWoodGrain: false,
    isCompactHpl: false,
  },
  {
    id: 'KRONO_HPL_38_OAK_ARTISAN',
    name: 'Blat HPL Kronospan 5307 FP Dąb Artisan 38 mm',
    brand: 'Kronospan Postforming (Viyar.pl)',
    viyarArticleCode: '79307',
    thicknessMm: 38,
    slabLengthMm: 4100,
    slabDepthMm: 600,
    hexColor: '#B58352',
    hasWoodGrain: true,
    isCompactHpl: false,
  },
  {
    id: 'COMPACT_HPL_12_FENIX_BLACK',
    name: 'Blat Kompaktowy HPL Fenix NTM 0720 Czarny Rdzeń 12 mm',
    brand: 'Arpa / Egger Compact HPL (Viyar.pl)',
    viyarArticleCode: '149720',
    thicknessMm: 12,
    slabLengthMm: 4100,
    slabDepthMm: 650,
    hexColor: '#1B1D21',
    hasWoodGrain: false,
    isCompactHpl: true,
  },
  {
    id: 'COMPACT_HPL_12_MARBLE_WHITE',
    name: 'Blat Kompaktowy HPL Marmur Calacatta Biały 12 mm',
    brand: 'Egger Compact HPL (Viyar.pl)',
    viyarArticleCode: '149104',
    thicknessMm: 12,
    slabLengthMm: 4100,
    slabDepthMm: 650,
    hexColor: '#ECEEF0',
    hasWoodGrain: false,
    isCompactHpl: true,
  },
];

const COUNTERTOP_MAP = new Map<CountertopMaterialId, CountertopMaterialSpec>(
  COUNTERTOP_CATALOG.map((item) => [item.id, item])
);

export const DEFAULT_COUNTERTOP_CONFIG: KitchenCountertopConfig = {
  enabled: true,
  materialId: 'EGGER_HPL_38_OAK_HALIFAX',
  frontOverhangMm: 35,
  islandBarOverhangMm: 280,
  cornerJointMode: 'EUROJOINT_CNC',
  eurojointInsetMm: 10,
  jointDirection: 'MAIN_THROUGH',
};

export function getCountertopMaterialSpec(
  materialId: CountertopMaterialId
): CountertopMaterialSpec {
  return COUNTERTOP_MAP.get(materialId) ?? COUNTERTOP_CATALOG[0];
}
