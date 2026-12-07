export type FarmPenId = 'cattle' | 'small-livestock' | 'poultry' | 'equines';

export type FarmAnimalSpecies =
  | 'cow'
  | 'sheep'
  | 'goat'
  | 'pig'
  | 'chicken'
  | 'duck'
  | 'horse'
  | 'donkey'
  | 'rabbit'
  | 'turkey'
  | 'goose'
  | 'llama'
  | 'alpaca'
  | 'dog'
  | 'cat';

export type FarmAnimalDefinition = {
  species: FarmAnimalSpecies;
  name: string;
  count: number;
  size: number;
  coatColor: number;
  penId: FarmPenId;
};

export type FarmPenDefinition = {
  id: FarmPenId;
  x: number;
  z: number;
  width: number;
  depth: number;
};

export const FARM_PENS: readonly FarmPenDefinition[] = [
  { id: 'cattle', x: 20, z: -2, width: 14, depth: 10 },
  { id: 'small-livestock', x: 36, z: -2, width: 14, depth: 10 },
  { id: 'poultry', x: 20, z: 10, width: 14, depth: 10 },
  { id: 'equines', x: 36, z: 10, width: 14, depth: 10 },
];

export const FARM_ANIMALS: readonly FarmAnimalDefinition[] = [
  {
    species: 'cow',
    name: 'Cows',
    count: 3,
    size: 1.15,
    coatColor: 0xf1e8d5,
    penId: 'cattle',
  },
  {
    species: 'sheep',
    name: 'Sheep',
    count: 3,
    size: 0.9,
    coatColor: 0xf1ead7,
    penId: 'small-livestock',
  },
  {
    species: 'goat',
    name: 'Goats',
    count: 2,
    size: 0.85,
    coatColor: 0x9b8064,
    penId: 'small-livestock',
  },
  {
    species: 'pig',
    name: 'Pigs',
    count: 2,
    size: 0.92,
    coatColor: 0xe7a6a0,
    penId: 'cattle',
  },
  {
    species: 'chicken',
    name: 'Chickens',
    count: 6,
    size: 0.52,
    coatColor: 0xe5d2a0,
    penId: 'poultry',
  },
  {
    species: 'duck',
    name: 'Ducks',
    count: 4,
    size: 0.58,
    coatColor: 0x9b8858,
    penId: 'poultry',
  },
  {
    species: 'horse',
    name: 'Horses',
    count: 2,
    size: 1.2,
    coatColor: 0x8a5838,
    penId: 'equines',
  },
  {
    species: 'donkey',
    name: 'Donkeys',
    count: 1,
    size: 1.05,
    coatColor: 0x786d60,
    penId: 'equines',
  },
  {
    species: 'rabbit',
    name: 'Rabbits',
    count: 3,
    size: 0.55,
    coatColor: 0xe8dfd1,
    penId: 'small-livestock',
  },
  {
    species: 'turkey',
    name: 'Turkeys',
    count: 2,
    size: 0.78,
    coatColor: 0x76513d,
    penId: 'poultry',
  },
  {
    species: 'goose',
    name: 'Geese',
    count: 2,
    size: 0.72,
    coatColor: 0xe8e5d8,
    penId: 'poultry',
  },
  {
    species: 'llama',
    name: 'Llamas',
    count: 1,
    size: 0.95,
    coatColor: 0xcbb894,
    penId: 'equines',
  },
  {
    species: 'alpaca',
    name: 'Alpacas',
    count: 1,
    size: 0.88,
    coatColor: 0xd8c9a9,
    penId: 'equines',
  },
  {
    species: 'dog',
    name: 'Farm dogs',
    count: 1,
    size: 0.62,
    coatColor: 0xb47c4f,
    penId: 'small-livestock',
  },
  {
    species: 'cat',
    name: 'Farm cats',
    count: 1,
    size: 0.48,
    coatColor: 0x73706c,
    penId: 'small-livestock',
  },
];

export const FARM_ANIMAL_COUNT = FARM_ANIMALS.reduce(
  (total, animal) => total + animal.count,
  0
);
