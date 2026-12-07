import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FARM_ANIMALS,
  FARM_ANIMAL_COUNT,
  FARM_PENS,
} from '../src/shared/farm.ts';
import { TOWN_PLACES } from '../src/shared/town.ts';

test('farm is a reachable town destination with an animal roster', () => {
  const farm = TOWN_PLACES.find((place) => place.id === 'hearthlight-farm');

  assert.ok(farm);
  assert.equal(farm.name, 'Hearthlight Farm');
  assert.ok(FARM_ANIMALS.length >= 10);
  assert.ok(FARM_ANIMAL_COUNT >= 30);
});

test('farm animals are assigned to valid, roomy pens', () => {
  const penIds = new Set(FARM_PENS.map((pen) => pen.id));
  const species = FARM_ANIMALS.map((animal) => animal.species);
  const countedAnimals = FARM_ANIMALS.reduce(
    (total, animal) => total + animal.count,
    0
  );

  assert.equal(new Set(species).size, species.length);
  assert.equal(countedAnimals, FARM_ANIMAL_COUNT);
  assert.ok(FARM_PENS.every((pen) => pen.width >= 10 && pen.depth >= 8));
  assert.ok(
    FARM_ANIMALS.every(
      (animal) =>
        Number.isSafeInteger(animal.count) &&
        animal.count > 0 &&
        penIds.has(animal.penId)
    )
  );
});
