import { DecorId, MaterialDecorSpec } from '../types/domain';

export const DECOR_CATALOG: MaterialDecorSpec[] = [
  {
    id: 'WHITE_ALPINE',
    name: 'Biel Alpejska',
    hexColor: '#F4F5F7',
    hasWoodGrain: false,
  },
  {
    id: 'CASHMERE_MAT',
    name: 'Kaszmir Mat',
    hexColor: '#CFC5BA',
    hasWoodGrain: false,
  },
  {
    id: 'ANTHRACITE_MAT',
    name: 'Antracyt Mat',
    hexColor: '#35383E',
    hasWoodGrain: false,
  },
  {
    id: 'BLACK_MAT',
    name: 'Czarny Mat',
    hexColor: '#191B1E',
    hasWoodGrain: false,
  },
  {
    id: 'OAK_ARTISAN',
    name: 'Dąb Artisan',
    hexColor: '#B68452',
    hasWoodGrain: true,
  },
  {
    id: 'OAK_HALIFAX',
    name: 'Dąb Halifax',
    hexColor: '#9D7147',
    hasWoodGrain: true,
  },
  {
    id: 'WALNUT_WARM',
    name: 'Orzech Ciepły',
    hexColor: '#6C4731',
    hasWoodGrain: true,
  },
  {
    id: 'MIRROR_SILVER',
    name: 'Lustro Srebrne',
    hexColor: '#DCE5ED',
    hasWoodGrain: false,
    isReflective: true,
    isGlass: true,
  },
  {
    id: 'LACOBEL_WHITE',
    name: 'Lacobel Biały',
    hexColor: '#EEF3F7',
    hasWoodGrain: false,
    isReflective: true,
    isGlass: true,
  },
  {
    id: 'HDF_RAW',
    name: 'HDF Surowy',
    hexColor: '#9A8267',
    hasWoodGrain: false,
  },
];

const DECOR_MAP = new Map<DecorId, MaterialDecorSpec>(
  DECOR_CATALOG.map((spec) => [spec.id, spec])
);

export function getDecorSpec(decorId: DecorId): MaterialDecorSpec {
  return DECOR_MAP.get(decorId) ?? DECOR_CATALOG[0];
}
