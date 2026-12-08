import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SIM_COLLISION_RADIUS,
  TOWN_BUILDING_HALF_DEPTH,
  TOWN_BUILDING_HALF_WIDTH,
  TOWN_BUILDING_SIZE_SCALE,
  TOWN_ITEMS,
  TOWN_JOBS,
  TOWN_MAIN_ROAD_WIDTH,
  TOWN_PLACES,
  TOWN_ROAD_WIDTH,
  TOWN_ROW_SPACING,
  TOWN_TECH_COURSES,
  TOWN_WORLD_X_LIMIT,
  TOWN_WORLD_Z_MIN,
  getDailyTownJobs,
  isTownBuildingBlocked,
  isTownItemRepeatable,
  isTownPlaceAccessiblePosition,
  isTownVehicleBlocked,
  isTownPlaceInteriorPosition,
} from '../src/shared/town.ts';
import {
  HOUSE_COLUMNS,
  HOUSE_SIDE_OFFSET,
  HOUSE_SIZE_SCALE,
  getHouseWorldPosition,
  isNearHouse,
} from '../src/shared/sims.ts';

test('town building footprints block Sims', () => {
  for (const place of TOWN_PLACES) {
    assert.equal(isTownBuildingBlocked(place.x, place.z), true);
  }
});

test('building collision clearance leaves the central street open', () => {
  assert.equal(isTownBuildingBlocked(0, -3), false);
});

test('vehicle collision clearance blocks cars but leaves a safe gap', () => {
  const car = { x: 0, z: 0, length: 3.8, width: 1.8 };

  assert.equal(isTownVehicleBlocked(0, 0, [car]), true);
  assert.equal(isTownVehicleBlocked(2.5, 0, [car]), true);
  assert.equal(isTownVehicleBlocked(2.61, 0, [car]), false);
});

test('Sims can walk outside the building collision boundary', () => {
  const place = TOWN_PLACES[6]; // the first building in the second row
  assert.ok(place);
  const outsideBoundary =
    TOWN_BUILDING_HALF_WIDTH * TOWN_BUILDING_SIZE_SCALE +
    SIM_COLLISION_RADIUS +
    0.01;

  assert.equal(
    isTownBuildingBlocked(place.x + outsideBoundary, place.z),
    false
  );
});

test('enlarged buildings keep Sims out of the expanded footprint', () => {
  const place = TOWN_PLACES[0];
  assert.ok(place);
  assert.ok(TOWN_BUILDING_SIZE_SCALE > 1);
  assert.equal(isTownBuildingBlocked(place.x + 3.6, place.z), true);
  assert.equal(
    isTownBuildingBlocked(
      place.x +
        TOWN_BUILDING_HALF_WIDTH * TOWN_BUILDING_SIZE_SCALE +
        SIM_COLLISION_RADIUS +
        0.01,
      place.z
    ),
    false
  );
});

test('expanded interiors accept room and doorway positions only', () => {
  const place = TOWN_PLACES[0];
  assert.ok(place);

  assert.equal(isTownPlaceInteriorPosition(place.x, place.z, place), true);
  assert.equal(
    isTownPlaceAccessiblePosition(
      place.x,
      place.z + (TOWN_BUILDING_HALF_DEPTH + 0.7) * TOWN_BUILDING_SIZE_SCALE,
      place
    ),
    true
  );
  assert.equal(
    isTownPlaceAccessiblePosition(
      place.x + TOWN_BUILDING_HALF_WIDTH * TOWN_BUILDING_SIZE_SCALE + 2,
      place.z,
      place
    ),
    false
  );
});

test('city destinations are spread out within the expanded town bounds', () => {
  const rows = new Set(TOWN_PLACES.map((place) => place.z));

  assert.ok(TOWN_ROW_SPACING >= 30);
  assert.equal(rows.size, Math.ceil(TOWN_PLACES.length / 2));
  assert.ok(
    TOWN_PLACES.every(
      (place) =>
        Math.abs(place.x) < TOWN_WORLD_X_LIMIT &&
        place.z >= TOWN_WORLD_Z_MIN
    )
  );
});

test('town includes dedicated church and public transit destinations', () => {
  const church = TOWN_PLACES.find((place) => place.id === 'town-church');
  const busStation = TOWN_PLACES.find(
    (place) => place.id === 'town-bus-station'
  );

  assert.ok(church);
  assert.ok(busStation);
  assert.equal(church.category, 'community');
  assert.equal(busStation.category, 'community');
  assert.ok(church.z >= TOWN_WORLD_Z_MIN);
  assert.ok(busStation.z >= TOWN_WORLD_Z_MIN);
});

test('the grand event center has an enlarged collision footprint', () => {
  const eventCenter = TOWN_PLACES.find((place) => place.id === 'tech-arena');
  assert.ok(eventCenter);

  assert.equal(
    isTownBuildingBlocked(
      eventCenter.x + TOWN_BUILDING_HALF_WIDTH + 1,
      eventCenter.z
    ),
    true
  );
});

test('fresh market and shopping mall offer repeatable food and permanent goods', () => {
  const freshMarket = TOWN_PLACES.find(
    (place) => place.category === 'fresh-market'
  );
  const shoppingMall = TOWN_PLACES.find(
    (place) => place.category === 'shopping-mall'
  );
  assert.ok(freshMarket);
  assert.ok(shoppingMall);

  const groceries = TOWN_ITEMS.filter((item) => item.category === 'food');
  const mallGoods = TOWN_ITEMS.filter(
    (item) => item.category === 'clothing' || item.category === 'household'
  );
  assert.ok(groceries.length >= 2);
  assert.ok(mallGoods.length >= 2);
  assert.ok(groceries.every(isTownItemRepeatable));
  assert.ok(mallGoods.every((item) => !isTownItemRepeatable(item)));
  assert.ok(TOWN_WORLD_Z_MIN <= Math.min(...TOWN_PLACES.map((place) => place.z)) - 24);
});

test('home project range is available at any assigned house', () => {
  const house = getHouseWorldPosition(17);

  assert.equal(isNearHouse(house, 17), true);
  assert.equal(isNearHouse({ x: house.x + 7, z: house.z }, 17), false);
});

test('two-way roads remain clear of houses on both sides', () => {
  assert.ok(TOWN_ROAD_WIDTH >= 12);
  assert.ok(TOWN_MAIN_ROAD_WIDTH >= 12);
  assert.ok(HOUSE_SIZE_SCALE > 1);
  assert.ok(HOUSE_SIDE_OFFSET > TOWN_ROAD_WIDTH / 2 + 2.15 * HOUSE_SIZE_SCALE);

  for (let lot = 1; lot <= HOUSE_COLUMNS * 6; lot += 1) {
    const house = getHouseWorldPosition(lot);
    const streetRow = Math.floor((lot - 1) / HOUSE_COLUMNS);
    const nearestStreetZ = -8 - streetRow * TOWN_ROW_SPACING;

    assert.ok(Math.abs(house.x) >= 15);
    assert.ok(Math.abs(house.z - nearestStreetZ) >= HOUSE_SIDE_OFFSET);
  }
});

test('industries and active construction sites offer paid work', () => {
  const industryPlaces = TOWN_PLACES.filter(
    (place) => place.category === 'industry'
  );
  const constructionPlaces = TOWN_PLACES.filter(
    (place) => place.category === 'construction'
  );
  const industryJobs = TOWN_JOBS.filter((job) =>
    industryPlaces.some((place) => place.id === job.placeId)
  );
  const constructionJobs = TOWN_JOBS.filter((job) =>
    constructionPlaces.some((place) => place.id === job.placeId)
  );

  assert.ok(industryPlaces.length >= 3);
  assert.ok(industryJobs.length >= 3);
  assert.ok(constructionPlaces.length >= 2);
  assert.ok(constructionJobs.length >= 2);
});

test('daily town tasks rotate through distinct work locations', () => {
  const firstDay = getDailyTownJobs(10);
  const nextDay = getDailyTownJobs(11);

  assert.equal(firstDay.length, 6);
  assert.equal(new Set(firstDay.map((job) => job.id)).size, firstDay.length);
  assert.notDeepEqual(
    firstDay.map((job) => job.id),
    nextDay.map((job) => job.id)
  );
});

test('academy programming classes cover real languages and validate each quiz answer', () => {
  const languages = new Set(
    TOWN_TECH_COURSES.map((course) => course.language.toLowerCase())
  );
  const lessonIds = TOWN_TECH_COURSES.flatMap((course) =>
    course.lessons.map((lesson) => lesson.id)
  );

  for (const language of [
    'html',
    'css',
    'javascript',
    'java',
    'c#',
    'python',
    'sql',
    'typescript',
  ]) {
    assert.ok(languages.has(language));
  }
  assert.equal(new Set(lessonIds).size, lessonIds.length);
  for (const course of TOWN_TECH_COURSES) {
    for (const lesson of course.lessons) {
      assert.ok(lesson.example.length > 0);
      assert.ok(lesson.choices.some((choice) => choice.id === lesson.answerId));
    }
  }
});
