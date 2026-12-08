export type TownPlaceCategory =
  | 'bank'
  | 'school'
  | 'loan-office'
  | 'government'
  | 'court'
  | 'estate'
  | 'company'
  | 'hotel'
  | 'hackathon'
  | 'land-market'
  | 'car-dealer'
  | 'fresh-market'
  | 'shopping-mall'
  | 'utilities'
  | 'investment-office'
  | 'industry'
  | 'construction'
  | 'jail'
  | 'community';

export type TownPlace = {
  id: string;
  name: string;
  category: TownPlaceCategory;
  description: string;
  x: number;
  z: number;
  color: number;
  height: number;
  footprintScale?: number;
};

export const TOWN_ROW_SPACING = 40;
export const TOWN_WORLD_X_LIMIT = 110;
export const TOWN_WORLD_Z_MIN = -840;
export const TOWN_WORLD_Z_MAX = 12;
export const TOWN_ROAD_WIDTH = 14;
export const TOWN_MAIN_ROAD_WIDTH = 14;
export const TOWN_BUILDING_SIZE_SCALE = 1.8;
export const TOWN_BUILDING_HALF_WIDTH = 3.1;
export const TOWN_BUILDING_HALF_DEPTH = 2.4;
export const SIM_COLLISION_RADIUS = 0.7;

export type TownVehicleFootprint = {
  x: number;
  z: number;
  length: number;
  width: number;
};

export function isTownVehicleBlocked(
  x: number,
  z: number,
  vehicles: readonly TownVehicleFootprint[]
): boolean {
  return vehicles.some(
    (vehicle) =>
      Math.hypot(x - vehicle.x, z - vehicle.z) <=
      Math.max(vehicle.length, vehicle.width) / 2 + SIM_COLLISION_RADIUS
  );
}

export type TownItem = {
  id: string;
  name: string;
  category: 'land' | 'vehicle' | 'home-power' | 'food' | 'clothing' | 'household';
  price: number;
  description: string;
};

export type TownJob = {
  id: string;
  placeId: string;
  title: string;
  reward: number;
};

export type TownInvestment = {
  id: string;
  name: string;
  minimum: number;
  returnPercent: number;
  description: string;
};

const TOWN_PLACE_SEEDS: TownPlace[] = [
  { id: 'bank', name: 'Hearthlight Community Bank', category: 'bank', description: 'Deposit or withdraw your dollars.', x: -23, z: 2, color: 0x6889a0, height: 5 },
  { id: 'school', name: 'Hearthlight Academy', category: 'school', description: 'Learn, study, and prepare for the town tech fair.', x: 23, z: 2, color: 0xd5a64e, height: 4 },
  { id: 'loan-office', name: 'Civic Loan Office', category: 'loan-office', description: 'Apply for one small, clearly priced game loan.', x: -23, z: -4, color: 0x8a755e, height: 4 },
  { id: 'presidential-house', name: 'Presidential Residence', category: 'government', description: 'The ceremonial home of the town president.', x: 23, z: -4, color: 0xcbb988, height: 6 },
  { id: 'city-court', name: 'Civic Court', category: 'court', description: 'Hearings focus on fair, non-lethal outcomes.', x: -23, z: -10, color: 0x8d99a8, height: 5 },
  { id: 'high-court', name: 'High Court', category: 'court', description: 'A landmark courthouse for appeals and civic events.', x: 23, z: -10, color: 0xb8b4a7, height: 6 },
  { id: 'harbor-estates', name: 'Harborview Estates', category: 'estate', description: 'A leafy neighborhood of homes and plots.', x: -23, z: -16, color: 0x77936d, height: 4 },
  { id: 'sunrise-estates', name: 'Sunrise Estates', category: 'estate', description: 'A quiet residential district near town.', x: 23, z: -16, color: 0xc49070, height: 4 },
  { id: 'pixel-forge', name: 'Pixel Forge Studios', category: 'company', description: 'Build games and digital experiences.', x: -23, z: -22, color: 0x846bb1, height: 5 },
  { id: 'brightgrid-energy', name: 'BrightGrid Energy', category: 'company', description: 'Design clean energy for homes and shops.', x: 23, z: -22, color: 0x83a962, height: 5 },
  { id: 'town-media', name: 'Town Media House', category: 'company', description: 'Share local stories, events, and creative work.', x: -23, z: -26, color: 0x9b6e61, height: 5 },
  { id: 'green-market', name: 'Green Basket Market', category: 'company', description: 'Keep the neighborhood market running.', x: -23, z: -28, color: 0x8ca974, height: 4 },
  { id: 'town-transit', name: 'Town Transit Works', category: 'company', description: 'Help keep residents and visitors moving.', x: 23, z: -28, color: 0x637f9a, height: 5 },
  { id: 'cloud-nine', name: 'Cloud Nine Labs', category: 'company', description: 'A friendly software and technology studio.', x: -23, z: -34, color: 0x67a8b1, height: 5 },
  { id: 'comfortcare', name: 'ComfortCare Clinic', category: 'company', description: 'Support the health and wellbeing of neighbors.', x: 23, z: -34, color: 0x79a69d, height: 5 },
  { id: 'buildwell', name: 'BuildWell Construction', category: 'company', description: 'Build homes and improve the town.', x: 23, z: -34, color: 0xba8159, height: 5 },
  { id: 'harvest-farms', name: 'Harvest Farms Co-op', category: 'company', description: 'Grow fresh produce for the community.', x: -23, z: -36, color: 0x819752, height: 4 },
  { id: 'harbor-hotel', name: 'Harborlight Hotel', category: 'hotel', description: 'A welcoming place for visitors to stay.', x: -23, z: -40, color: 0xa86870, height: 6 },
  { id: 'garden-hotel', name: 'Gardenview Hotel', category: 'hotel', description: 'A bright hotel beside the town gardens.', x: 23, z: -40, color: 0x9b7da5, height: 6 },
  { id: 'tech-arena', name: 'Hearthlight Grand Event Center', category: 'hackathon', description: 'A landmark-sized venue for town hackathons, invention showcases, and community events.', x: -23, z: -46, color: 0x5099ad, height: 12, footprintScale: 2.5 },
  { id: 'land-registry', name: 'Land Registry & Market', category: 'land-market', description: 'Browse plots available to buy in town.', x: 23, z: -46, color: 0x8f9b63, height: 4 },
  { id: 'investment-exchange', name: 'Community Investment Exchange', category: 'investment-office', description: 'Browse fictional, virtual-only town investment funds.', x: -23, z: -50, color: 0x659183, height: 5 },
  { id: 'auto-plaza', name: 'Rebel Autos', category: 'car-dealer', description: "Buy a car for faster travel between Hearthlight's far-flung destinations.", x: -23, z: -52, color: 0x65727c, height: 5 },
  { id: 'power-works', name: 'Power Works Showroom', category: 'utilities', description: 'Shop for backup power and solar equipment.', x: 23, z: -52, color: 0xcea34f, height: 4 },
  { id: 'rehabilitation-center', name: 'Restorative Justice Center', category: 'jail', description: 'A secure, non-lethal jail with support and rehabilitation programs.', x: -23, z: -58, color: 0x737e88, height: 5 },
  { id: 'town-library', name: 'Town Library', category: 'community', description: 'A quiet place to read, learn, and meet neighbors.', x: 23, z: -58, color: 0x8c7188, height: 4 },
  { id: 'civic-transit-hotel', name: 'Civic Plaza Hotel', category: 'hotel', description: 'A lively downtown hotel with town events.', x: -23, z: -64, color: 0xb17953, height: 5 },
  { id: 'town-hall', name: 'Hearthlight Town Hall', category: 'government', description: 'Meet neighbors and take part in town decisions.', x: 23, z: -64, color: 0xc0ad8e, height: 5 },
  { id: 'civic-stadium', name: 'Civic Sports Grounds', category: 'community', description: 'Join friendly sports days, races, and seasonal events.', x: -23, z: -68, color: 0x688758, height: 4 },
  { id: 'presidential-guest-house', name: 'Presidential Guest House', category: 'government', description: 'A second official residence for visiting guests.', x: 23, z: -68, color: 0xc7a883, height: 5 },
  { id: 'foundry-works', name: 'Hearthlight Foundry Works', category: 'industry', description: 'A busy metalworks district supplying materials for local makers and builders.', x: -23, z: -74, color: 0x747c80, height: 8, footprintScale: 1.55 },
  { id: 'harvest-processing', name: 'Harvest Food Processing', category: 'industry', description: 'Turn local farm produce into fresh goods for the city.', x: 23, z: -74, color: 0x9b8659, height: 7, footprintScale: 1.5 },
  { id: 'evergreen-lumber', name: 'Evergreen Timber Mill', category: 'industry', description: 'Prepare responsibly sourced timber for homes and construction.', x: -23, z: -80, color: 0x7d6850, height: 7, footprintScale: 1.5 },
  { id: 'sunpower-factory', name: 'Sunpower Components Factory', category: 'industry', description: 'Manufacture solar and battery components for Hearthlight.', x: 23, z: -80, color: 0x718c83, height: 8, footprintScale: 1.55 },
  { id: 'riverfront-construction', name: 'Riverfront Tower Construction Site', category: 'construction', description: 'A major construction project where crews build a new city landmark.', x: -23, z: -86, color: 0xc78345, height: 12, footprintScale: 1.7 },
  { id: 'southside-construction', name: 'Southside Homes Construction Site', category: 'construction', description: 'Build new homes and public spaces for the growing community.', x: 23, z: -86, color: 0xd19a4f, height: 10, footprintScale: 1.7 },
  { id: 'fresh-market', name: 'Harvest Fresh Market', category: 'fresh-market', description: 'Pick up fresh produce, bread, and pantry essentials for your home.', x: -23, z: -92, color: 0x83a75a, height: 5, footprintScale: 1.5 },
  { id: 'hearthlight-mall', name: 'Hearthlight Shopping Mall', category: 'shopping-mall', description: 'Browse clothing and useful home goods at the town shopping mall.', x: 23, z: -92, color: 0x8c79a9, height: 8, footprintScale: 1.8 },
  { id: 'town-church', name: 'Hearthlight Community Church', category: 'community', description: 'A quiet place for community gatherings and reflection.', x: -23, z: -98, color: 0xd4c59c, height: 7, footprintScale: 1.35 },
  { id: 'town-bus-station', name: 'Hearthlight Bus Station', category: 'community', description: 'Catch a bus and meet neighbors at the town transit hub.', x: 23, z: -98, color: 0x69869b, height: 5, footprintScale: 1.4 },
  { id: 'hearthlight-farm', name: 'Hearthlight Farm', category: 'community', description: 'Visit the farmyard and meet its animals.', x: -23, z: -104, color: 0x9b6242, height: 5, footprintScale: 1.25 },
];

export const TOWN_PLACES: TownPlace[] = TOWN_PLACE_SEEDS.map((place, index) => ({
  ...place,
  x: index % 2 === 0 ? -70 : 70,
  z: 2 - Math.floor(index / 2) * TOWN_ROW_SPACING,
}));

export function isTownBuildingBlocked(x: number, z: number): boolean {
  return TOWN_PLACES.some(
    (place) => {
      const footprintScale =
        (place.footprintScale ?? 1) * TOWN_BUILDING_SIZE_SCALE;
      return (
        Math.abs(x - place.x) <
          TOWN_BUILDING_HALF_WIDTH * footprintScale + SIM_COLLISION_RADIUS &&
        Math.abs(z - place.z) <
          TOWN_BUILDING_HALF_DEPTH * footprintScale + SIM_COLLISION_RADIUS
      );
    }
  );
}

export function isTownPlaceInteriorPosition(
  x: number,
  z: number,
  place: TownPlace
): boolean {
  const scale = (place.footprintScale ?? 1) * TOWN_BUILDING_SIZE_SCALE;
  return (
    Math.abs(x - place.x) <
      (TOWN_BUILDING_HALF_WIDTH - 0.7) * scale &&
    Math.abs(z - place.z) <
      (TOWN_BUILDING_HALF_DEPTH - 0.6) * scale
  );
}

export function isTownPlaceDoorwayPosition(
  x: number,
  z: number,
  place: TownPlace
): boolean {
  const scale = (place.footprintScale ?? 1) * TOWN_BUILDING_SIZE_SCALE;
  const zOffset = z - place.z;
  return (
    Math.abs(x - place.x) < 0.5 * scale &&
    zOffset > (TOWN_BUILDING_HALF_DEPTH - 0.6) * scale &&
    zOffset <
      TOWN_BUILDING_HALF_DEPTH * scale + SIM_COLLISION_RADIUS + 1
  );
}

export function isTownPlaceAccessiblePosition(
  x: number,
  z: number,
  place: TownPlace
): boolean {
  return (
    isTownPlaceInteriorPosition(x, z, place) ||
    isTownPlaceDoorwayPosition(x, z, place)
  );
}

export const TOWN_ITEMS: TownItem[] = [
  { id: 'plot-small', name: 'Starter Land Plot', category: 'land', price: 1_500_000, description: 'A small personal plot in the estates.' },
  { id: 'plot-estate', name: 'Estate Land Plot', category: 'land', price: 3_000_000, description: 'A larger plot in a premium neighborhood.' },
  { id: 'town-car', name: 'Rebel Roadster', category: 'vehicle', price: 350_000, description: 'A dependable car that makes long trips across town much faster.' },
  { id: 'electric-car', name: 'Rebel Electric GT', category: 'vehicle', price: 900_000, description: 'A quiet, fast electric car for long trips across town.' },
  { id: 'generator', name: 'Portable Generator', category: 'home-power', price: 80_000, description: 'Backup power for your home.' },
  { id: 'solar-inverter', name: 'Solar Inverter Kit', category: 'home-power', price: 150_000, description: 'A solar inverter and home battery kit.' },
  { id: 'fresh-produce-basket', name: 'Fresh Produce Basket', category: 'food', price: 1_200, description: 'Seasonal fruit and vegetables for your kitchen.' },
  { id: 'bakery-bread', name: 'Bakery Bread', category: 'food', price: 650, description: 'A warm loaf from the neighborhood bakery.' },
  { id: 'pantry-essentials', name: 'Pantry Essentials', category: 'food', price: 1_800, description: 'Everyday staples for a well-stocked pantry.' },
  { id: 'everyday-outfit', name: 'Everyday Outfit', category: 'clothing', price: 4_500, description: 'A fresh, comfortable outfit for exploring town.' },
  { id: 'festival-outfit', name: 'Festival Outfit', category: 'clothing', price: 7_500, description: 'A colorful look for events at the Grand Event Center.' },
  { id: 'kitchen-set', name: 'Kitchen Starter Set', category: 'household', price: 6_000, description: 'A practical set of kitchen essentials for your home.' },
  { id: 'living-room-lamp', name: 'Living Room Lamp', category: 'household', price: 3_000, description: 'A warm lamp to make your home feel brighter.' },
];

export function isTownItemRepeatable(item: TownItem): boolean {
  return item.category === 'food';
}

export const TOWN_JOBS: TownJob[] = [
  { id: 'home-maintenance', placeId: 'home-projects', title: 'Help with a home repair or garden project', reward: 3_000 },
  { id: 'pixel-qa', placeId: 'pixel-forge', title: 'Test a new game level', reward: 4_000 },
  { id: 'pixel-art', placeId: 'pixel-forge', title: 'Create a pixel-art brief', reward: 5_000 },
  { id: 'solar-audit', placeId: 'brightgrid-energy', title: 'Audit a rooftop solar plan', reward: 5_500 },
  { id: 'local-news', placeId: 'town-media', title: 'Write a positive community story', reward: 3_500 },
  { id: 'market-stock', placeId: 'green-market', title: 'Restock the neighborhood market', reward: 3_000 },
  { id: 'transit-route', placeId: 'town-transit', title: 'Map a safer bus route', reward: 4_500 },
  { id: 'cloud-bug', placeId: 'cloud-nine', title: 'Solve a software bug', reward: 6_000 },
  { id: 'clinic-inventory', placeId: 'comfortcare', title: 'Organize the clinic supply room', reward: 3_500 },
  { id: 'build-survey', placeId: 'buildwell', title: 'Survey a home renovation', reward: 4_000 },
  { id: 'farm-delivery', placeId: 'harvest-farms', title: 'Prepare a fresh produce delivery', reward: 3_000 },
  { id: 'hotel-welcome', placeId: 'harbor-hotel', title: 'Help welcome hotel guests', reward: 2_500 },
  { id: 'garden-hospitality', placeId: 'garden-hotel', title: 'Prepare the garden lounge', reward: 2_500 },
  { id: 'hackathon', placeId: 'tech-arena', title: 'Complete a tech hackathon challenge', reward: 8_000 },
  { id: 'library-volunteer', placeId: 'town-library', title: 'Help at a community learning event', reward: 2_000 },
  { id: 'foundry-inspection', placeId: 'foundry-works', title: 'Inspect a metalworks production batch', reward: 5_000 },
  { id: 'food-quality', placeId: 'harvest-processing', title: 'Check a fresh food production line', reward: 4_000 },
  { id: 'timber-sort', placeId: 'evergreen-lumber', title: 'Sort timber for a housing project', reward: 4_500 },
  { id: 'solar-assembly', placeId: 'sunpower-factory', title: 'Assemble a solar equipment kit', reward: 5_500 },
  { id: 'tower-construction', placeId: 'riverfront-construction', title: 'Help build the riverfront tower', reward: 6_000 },
  { id: 'home-construction', placeId: 'southside-construction', title: 'Help build a new neighborhood home', reward: 5_000 },
];

export function getDailyTownJobs(gameDay: number): TownJob[] {
  if (!Number.isSafeInteger(gameDay) || gameDay < 0) {
    throw new RangeError('Game day must be a non-negative integer.');
  }

  const dailyJobCount = Math.min(6, TOWN_JOBS.length);
  const firstJobIndex = (gameDay * dailyJobCount) % TOWN_JOBS.length;
  return Array.from({ length: dailyJobCount }, (_, index) => {
    const job = TOWN_JOBS[(firstJobIndex + index) % TOWN_JOBS.length];
    if (!job) throw new Error('A daily town task is missing.');
    return job;
  });
}

export type TownTechLesson = {
  id: string;
  title: string;
  objective: string;
  example: string;
  question: string;
  choices: { id: string; label: string }[];
  answerId: string;
  explanation: string;
};

export type TownTechCourse = {
  id: string;
  language: string;
  description: string;
  lessons: TownTechLesson[];
};

export const TECH_CLASS_REWARD = 1_000;

export const TOWN_TECH_COURSES: TownTechCourse[] = [
  {
    id: 'html',
    language: 'HTML',
    description: 'Structure web pages with meaningful elements.',
    lessons: [
      {
        id: 'html-structure',
        title: 'Build a semantic page',
        objective: 'Use elements to describe what each part of a page means.',
        example: '<main>\n  <h1>Hearthlight</h1>\n  <p>Welcome to town.</p>\n</main>',
        question: 'Which element marks the primary content of a page?',
        choices: [
          { id: 'main', label: '<main>' },
          { id: 'paint', label: '<paint>' },
          { id: 'script', label: '<script>' },
        ],
        answerId: 'main',
        explanation: "<main> identifies the page's primary content; headings and paragraphs describe its structure.",
      },
    ],
  },
  {
    id: 'css',
    language: 'CSS',
    description: 'Style pages with selectors and declarations.',
    lessons: [
      {
        id: 'css-rules',
        title: 'Style a card',
        objective: 'A selector chooses elements; declarations set their visual properties.',
        example: '.card {\n  color: navy;\n  padding: 1rem;\n}',
        question: 'What does the selector .card target?',
        choices: [
          { id: 'class', label: 'Elements with class="card"' },
          { id: 'tag', label: 'Every <card> HTML element' },
          { id: 'id', label: 'Only the element with id="card"' },
        ],
        answerId: 'class',
        explanation: 'A dot selects a class. A hash selects an id, while a bare name selects an element type.',
      },
    ],
  },
  {
    id: 'javascript',
    language: 'JavaScript',
    description: 'Add behavior, logic, and interaction to web pages.',
    lessons: [
      {
        id: 'javascript-events',
        title: 'Respond to a click',
        objective: 'Use an event listener to run a function when a user interacts.',
        example: "button.addEventListener('click', () => {\n  console.log('Hello, town!');\n});",
        question: 'Which event name listens for a mouse or touch button press?',
        choices: [
          { id: 'click', label: "'click'" },
          { id: 'style', label: "'style'" },
          { id: 'compile', label: "'compile'" },
        ],
        answerId: 'click',
        explanation: 'The click event fires when a user activates an interactive element.',
      },
    ],
  },
  {
    id: 'java',
    language: 'Java',
    description: 'Learn typed variables and the Java application entry point.',
    lessons: [
      {
        id: 'java-entry',
        title: 'Start a Java program',
        objective: 'Java programs commonly begin running from a main method.',
        example: 'public class HelloTown {\n  public static void main(String[] args) {\n    System.out.println("Hello, town!");\n  }\n}',
        question: 'Which method is the standard entry point shown here?',
        choices: [
          { id: 'main', label: 'main' },
          { id: 'begin', label: 'begin' },
          { id: 'startPage', label: 'startPage' },
        ],
        answerId: 'main',
        explanation: 'The Java runtime calls public static void main(String[] args) to start this application.',
      },
    ],
  },
  {
    id: 'csharp',
    language: 'C#',
    description: 'Practice C# types, statements, and console output.',
    lessons: [
      {
        id: 'csharp-types',
        title: 'Use a typed variable',
        objective: 'A variable declaration names the type of value it stores.',
        example: 'int residents = 12;\nConsole.WriteLine(residents);',
        question: 'What does int tell C# about residents?',
        choices: [
          { id: 'integer', label: 'It stores an integer number' },
          { id: 'image', label: 'It stores an image file' },
          { id: 'method', label: 'It is a method that returns text' },
        ],
        answerId: 'integer',
        explanation: "int is C#'s built-in integer type; Console.WriteLine prints its value.",
      },
    ],
  },
  {
    id: 'python',
    language: 'Python',
    description: 'Write readable programs with functions and collections.',
    lessons: [
      {
        id: 'python-functions',
        title: 'Create a function',
        objective: 'Functions package reusable steps and can return a result.',
        example: 'def greet(name):\n    return f"Hello, {name}!"\n\nprint(greet("Mina"))',
        question: 'Which keyword begins a function definition in Python?',
        choices: [
          { id: 'def', label: 'def' },
          { id: 'function', label: 'function' },
          { id: 'make', label: 'make' },
        ],
        answerId: 'def',
        explanation: 'Python uses def, followed by the function name and parameters.',
      },
    ],
  },
  {
    id: 'sql',
    language: 'SQL',
    description: 'Read relational data with SELECT queries.',
    lessons: [
      {
        id: 'sql-select',
        title: 'Find matching residents',
        objective: 'SELECT chooses columns; WHERE filters rows.',
        example: "SELECT name\nFROM residents\nWHERE district = 'Harborview';",
        question: 'Which clause filters rows to a chosen district?',
        choices: [
          { id: 'where', label: 'WHERE' },
          { id: 'order', label: 'ORDER' },
          { id: 'print', label: 'PRINT' },
        ],
        answerId: 'where',
        explanation: 'WHERE keeps only rows whose condition is true.',
      },
    ],
  },
  {
    id: 'typescript',
    language: 'TypeScript',
    description: 'Add static types to JavaScript for safer programs.',
    lessons: [
      {
        id: 'typescript-aliases',
        title: 'Describe an object shape',
        objective: 'A type alias can document which properties an object should have.',
        example: 'type Player = {\n  name: string;\n  score: number;\n};',
        question: 'Which type should the score property use for whole-number points?',
        choices: [
          { id: 'number', label: 'number' },
          { id: 'boolean', label: 'boolean' },
          { id: 'element', label: 'HTMLElement' },
        ],
        answerId: 'number',
        explanation: 'TypeScript uses number for both whole and decimal numeric values.',
      },
    ],
  },
];

export const TOWN_INVESTMENTS: TownInvestment[] = [
  { id: 'solar-coop', name: 'Community Solar Co-op', minimum: 25_000, returnPercent: 8, description: 'Virtual-only game investment; matures after 30 game days.' },
  { id: 'hotel-renovation', name: 'Hotel Renovation Fund', minimum: 100_000, returnPercent: 12, description: 'Virtual-only game investment; matures after 30 game days.' },
  { id: 'tech-incubator', name: 'Tech Incubator Fund', minimum: 250_000, returnPercent: 16, description: 'Virtual-only game investment; matures after 30 game days.' },
];

export const GAME_DAY_LENGTH_MS = 48 * 60 * 1000;
export const INVESTMENT_TERM_GAME_DAYS = 30;

export type TownInvestmentHolding = {
  investmentId: string;
  principal: number;
  payout: number;
  maturesAtGameDay: number;
};

export type TownAccountState = {
  balance: number;
  savings: number;
  loanBalance: number;
  ownedItems: string[];
  investments: TownInvestmentHolding[];
  milestones: string[];
};

export type TownActionResponse = {
  state: TownAccountState;
  message: string;
};
