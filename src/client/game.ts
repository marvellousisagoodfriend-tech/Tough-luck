import * as THREE from 'three';
import { navigateTo } from '@devvit/web/client';
import { createFarm } from './farm';
import { NaturalDisasterAlerts } from './naturalDisasters';
import { VehicleRadio } from './vehicleRadio';
import {
  getHouseFacingRotation,
  getHouseWorldPosition,
  HOUSE_WORK_RADIUS,
  isNearHouse,
  HOUSE_SIZE_SCALE,
} from '../shared/sims';
import { PLAYTEST_URL } from '../shared/links';
import type {
  SimHouse,
  SimPlayer,
  SimPlayersResponse,
  SimPositionResponse,
  SimProfileResponse,
  SimRole,
  SimRoleResponse,
  SimVehicle,
  SimVehicleRide,
  SimWallet,
} from '../shared/sims';
import {
  SIM_COLLISION_RADIUS,
  TOWN_BUILDING_HALF_DEPTH,
  TOWN_BUILDING_SIZE_SCALE,
  TOWN_MAIN_ROAD_WIDTH,
  TOWN_ROAD_WIDTH,
  TOWN_ROW_SPACING,
  TOWN_WORLD_X_LIMIT,
  TOWN_WORLD_Z_MAX,
  TOWN_WORLD_Z_MIN,
  TOWN_INVESTMENTS,
  TOWN_ITEMS,
  TOWN_JOBS,
  GAME_DAY_LENGTH_MS,
  TOWN_PLACES,
  TOWN_TECH_COURSES,
  TECH_CLASS_REWARD,
  getDailyTownJobs,
  isTownBuildingBlocked,
  isTownVehicleBlocked,
  isTownPlaceAccessiblePosition,
  isTownPlaceDoorwayPosition,
  isTownPlaceInteriorPosition,
  isTownItemRepeatable,
  type TownAccountState,
  type TownActionResponse,
  type TownPlace,
} from '../shared/town';

const titleElement = document.getElementById('title');
const canvas = document.getElementById('bg');
const gameClockElement = document.getElementById('game-clock');
const simStatusElement = document.getElementById('sim-status');
const houseStatusElement = document.getElementById('house-status');
const roleStatusElement = document.getElementById('role-status');
const roleNameElement = document.getElementById('role-name');
const walletBalanceElement = document.getElementById('wallet-balance');
const walletAllowanceElement = document.getElementById('wallet-allowance');
const roleSelectionElement = document.getElementById('role-selection');
const roleMessageElement = document.getElementById('role-message');
const interiorStatusElement = document.getElementById('interior-status');
const watchSunsetButton = document.getElementById('watch-sunset');
const phonePanelElement = document.getElementById('phone-panel');
const townPanelElement = document.getElementById('town-panel');
const movementJoystickElement = document.getElementById('movement-joystick');
const townDirectoryElement = document.getElementById('town-directory');
const townDetailElement = document.getElementById('town-detail');
const townLayoutElement = document.getElementById('town-layout');
const townMapElement = document.getElementById('town-map');
const cityMapElement = document.getElementById('city-map');
const townPlacesTabElement = document.getElementById('town-places-tab');
const townMapTabElement = document.getElementById('town-map-tab');
const townTasksTabElement = document.getElementById('town-tasks-tab');
const townStatusElement = document.getElementById('town-status');
const townTasksElement = document.getElementById('town-tasks');
const townTaskListElement = document.getElementById('town-task-list');
const townTasksTitleElement = document.getElementById('town-tasks-title');
const townToggleElement = document.getElementById('town-toggle');
const townCloseElement = document.getElementById('town-close');
const enterBuildingButtonElement = document.getElementById('enter-building');
const disasterAlertElement = document.getElementById('disaster-alert');
const vehicleRadioElement = document.getElementById('vehicle-radio');
const radioToggleElement = document.getElementById('radio-toggle');
const radioNextElement = document.getElementById('radio-next');
if (!(titleElement instanceof HTMLHeadingElement) || !(canvas instanceof HTMLCanvasElement)) {
  throw new Error('The game view is missing required elements.');
}
if (!(gameClockElement instanceof HTMLTimeElement)) {
  throw new Error('The game clock is missing from the game view.');
}
if (
  !(simStatusElement instanceof HTMLElement) ||
  !(houseStatusElement instanceof HTMLElement) ||
  !(roleStatusElement instanceof HTMLElement) ||
  !(roleNameElement instanceof HTMLElement) ||
  !(walletBalanceElement instanceof HTMLElement) ||
  !(walletAllowanceElement instanceof HTMLElement) ||
  !(roleSelectionElement instanceof HTMLElement) ||
  !(roleMessageElement instanceof HTMLElement) ||
  !(interiorStatusElement instanceof HTMLElement) ||
  !(watchSunsetButton instanceof HTMLButtonElement) ||
  !(phonePanelElement instanceof HTMLElement) ||
  !(townPanelElement instanceof HTMLElement) ||
  !(movementJoystickElement instanceof HTMLDivElement) ||
  !(townDirectoryElement instanceof HTMLElement) ||
  !(townDetailElement instanceof HTMLElement) ||
  !(townLayoutElement instanceof HTMLElement) ||
  !(townMapElement instanceof HTMLElement) ||
  !(cityMapElement instanceof SVGSVGElement) ||
  !(townPlacesTabElement instanceof HTMLButtonElement) ||
  !(townMapTabElement instanceof HTMLButtonElement) ||
  !(townTasksTabElement instanceof HTMLButtonElement) ||
  !(townStatusElement instanceof HTMLElement) ||
  !(townTasksElement instanceof HTMLElement) ||
  !(townTaskListElement instanceof HTMLElement) ||
  !(townTasksTitleElement instanceof HTMLHeadingElement) ||
  !(townToggleElement instanceof HTMLButtonElement) ||
  !(townCloseElement instanceof HTMLButtonElement) ||
  !(enterBuildingButtonElement instanceof HTMLButtonElement) ||
  !(disasterAlertElement instanceof HTMLElement) ||
  !(vehicleRadioElement instanceof HTMLElement) ||
  !(radioToggleElement instanceof HTMLButtonElement) ||
  !(radioNextElement instanceof HTMLButtonElement)
) {
  throw new Error('The Sim controls are missing from the game view.');
}
const gameClock = gameClockElement;
const watchButton = watchSunsetButton;
const simStatus = simStatusElement;
const houseStatus = houseStatusElement;
const roleStatus = roleStatusElement;
const roleName = roleNameElement;
const walletBalance = walletBalanceElement;
const walletAllowance = walletAllowanceElement;
const roleSelection = roleSelectionElement;
const roleMessage = roleMessageElement;
const interiorStatus = interiorStatusElement;
const phonePanel = phonePanelElement;
const townPanel = townPanelElement;
const movementJoystick = movementJoystickElement;
const townDirectory = townDirectoryElement;
const townDetail = townDetailElement;
const townLayout = townLayoutElement;
const townMap = townMapElement;
const cityMap = cityMapElement;
const townPlacesTab = townPlacesTabElement;
const townMapTab = townMapTabElement;
const townTasksTab = townTasksTabElement;
const townStatus = townStatusElement;
const townTasks = townTasksElement;
const townTaskList = townTaskListElement;
const townTasksTitle = townTasksTitleElement;
const townToggle = townToggleElement;
const townClose = townCloseElement;
const enterBuildingButton = enterBuildingButtonElement;
const disasterAlert = disasterAlertElement;
const vehicleRadioPanel = vehicleRadioElement;
const radioToggleButton = radioToggleElement;
const radioNextButton = radioNextElement;
const disasterAlerts = new NaturalDisasterAlerts(disasterAlert);
const vehicleRadio = new VehicleRadio();

type SimAvatar = {
  root: THREE.Group;
  label: THREE.Sprite;
  arms: THREE.Mesh[];
  legs: THREE.Mesh[];
  targetX: number;
  targetZ: number;
  targetRotation: number;
  watchingSunset: boolean;
  local: boolean;
  role: SimRole | null;
  vehicles: SimVehicle[];
  ridingIn: SimVehicleRide | null;
};

type HouseVisual = {
  root: THREE.Group;
  label: THREE.Sprite;
  roof: THREE.Mesh;
  windowMaterial: THREE.MeshStandardMaterial;
  nightLight: TownNightLight;
  lot: number;
  style: number;
};

type TownPlaceVisual = {
  root: THREE.Group;
  label: THREE.Sprite;
  place: TownPlace;
  roofMeshes: THREE.Mesh[];
  frontWallMeshes: THREE.Mesh[];
};

type TownNightLight = {
  light: THREE.PointLight;
  x: number;
  z: number;
  intensity: number;
  kind: 'street' | 'building' | 'home';
  glowMaterial?: THREE.SpriteMaterial;
};

type TownEnvironment = {
  groundMaterial: THREE.MeshLambertMaterial;
  streetlightMaterials: THREE.MeshBasicMaterial[];
  windowMaterials: THREE.MeshStandardMaterial[];
  nightLights: TownNightLight[];
  trafficVehicles: TrafficVehicle[];
  clouds: CloudVisual[];
  birdFlocks: BirdFlock[];
};

type TrafficVehicle = {
  root: THREE.Group;
  direction: -1 | 1;
  speed: number;
  length: number;
  width: number;
  isBus: boolean;
};

type VehicleVisual = {
  root: THREE.Group;
  targetX: number;
  targetZ: number;
  targetRotation: number;
  local: boolean;
};

type CloudVisual = {
  root: THREE.Group;
  speed: number;
  materials: THREE.MeshBasicMaterial[];
};

type BirdFlock = {
  root: THREE.Group;
  speed: number;
  phase: number;
};

const docsLink = document.getElementById('docs-link');
const playtestLink = document.getElementById('playtest-link');
const discordLink = document.getElementById('discord-link');

docsLink?.addEventListener('click', () =>
  navigateTo('https://developers.reddit.com/docs')
);
playtestLink?.addEventListener('click', () =>
  navigateTo(PLAYTEST_URL)
);
discordLink?.addEventListener('click', () =>
  navigateTo('https://discord.com/invite/R7yu2wh9Qz')
);

titleElement.textContent = 'Tough Luck';

const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x080d20);
scene.background = skyColor;
const townFog = new THREE.Fog(0x9baf9c, 320, 1050);
scene.fog = townFog;
const exteriorSceneBackground = scene.background;
const exteriorSceneFog = scene.fog;
let savedExteriorVisibility: Map<THREE.Object3D, boolean> | null = null;

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, -4, 24);

const renderer = new THREE.WebGLRenderer({ antialias: true, canvas });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
camera.lookAt(0, -12, 0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const ambientLight = new THREE.HemisphereLight(0xcbe5ff, 0x273128, 0.45);
scene.add(ambientLight);

const sunlight = new THREE.DirectionalLight(0xffd693, 0);
sunlight.position.set(0, 12, -20);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(1024, 1024);
sunlight.shadow.camera.left = -110;
sunlight.shadow.camera.right = 110;
sunlight.shadow.camera.top = 110;
sunlight.shadow.camera.bottom = -110;
sunlight.shadow.camera.near = 0.1;
sunlight.shadow.camera.far = 250;
scene.add(sunlight);
scene.add(sunlight.target);

const moonlight = new THREE.DirectionalLight(0x9eafff, 0);
moonlight.position.set(0, 10, -20);
scene.add(moonlight);

const horizonShape = new THREE.Shape();
horizonShape.moveTo(-55, -28);
horizonShape.lineTo(-55, -13);
horizonShape.lineTo(-44, -11);
horizonShape.lineTo(-32, -14);
horizonShape.lineTo(-20, -10);
horizonShape.lineTo(-7, -13);
horizonShape.lineTo(8, -9);
horizonShape.lineTo(23, -13);
horizonShape.lineTo(37, -10);
horizonShape.lineTo(47, -14);
horizonShape.lineTo(55, -12);
horizonShape.lineTo(55, -28);
horizonShape.closePath();

const dayHorizon = new THREE.Color(0x31564f);
const duskHorizon = new THREE.Color(0x52384b);
const nightHorizon = new THREE.Color(0x101b2c);
const horizonMaterial = new THREE.MeshBasicMaterial({ color: nightHorizon });
const horizon = new THREE.Mesh(
  new THREE.ShapeGeometry(horizonShape),
  horizonMaterial
);
horizon.position.z = -45;
horizon.scale.set(2, 1.1, 1);
horizon.renderOrder = -8;
scene.add(horizon);

const starPositions = new Float32Array(360 * 3);
for (let index = 0; index < 360; index += 1) {
  const offset = index * 3;
  starPositions[offset] = THREE.MathUtils.randFloatSpread(260);
  starPositions[offset + 1] = THREE.MathUtils.randFloat(4, 115);
  starPositions[offset + 2] = -THREE.MathUtils.randFloat(70, 190);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute(
  'position',
  new THREE.Float32BufferAttribute(starPositions, 3)
);
const starMaterial = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.75,
  sizeAttenuation: true,
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const starField = new THREE.Points(starGeometry, starMaterial);
scene.add(starField);

function createGlowTexture(): THREE.CanvasTexture {
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const glowContext = glowCanvas.getContext('2d');
  if (!glowContext) throw new Error('Could not create the sky glow texture.');

  const gradient = glowContext.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,0.52)');
  gradient.addColorStop(0.48, 'rgba(255,255,255,0.14)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  glowContext.fillStyle = gradient;
  glowContext.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(glowCanvas);
}

const glowTexture = createGlowTexture();
const sunGlowMaterial = new THREE.SpriteMaterial({
  map: glowTexture,
  color: 0xffc45b,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const sunGlow = new THREE.Sprite(sunGlowMaterial);
sunGlow.scale.set(13, 13, 1);
scene.add(sunGlow);

const sun = new THREE.Mesh(
  new THREE.SphereGeometry(2.2, 32, 24),
  new THREE.MeshBasicMaterial({ color: 0xffd978 })
);
scene.add(sun);

const moonGlowMaterial = new THREE.SpriteMaterial({
  map: glowTexture,
  color: 0x829aff,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const moonGlow = new THREE.Sprite(moonGlowMaterial);
moonGlow.scale.set(9, 9, 1);
scene.add(moonGlow);

const moon = new THREE.Mesh(
  new THREE.SphereGeometry(1.3, 32, 24),
  new THREE.MeshBasicMaterial({ color: 0xe9edff })
);
scene.add(moon);

const dayLengthMilliseconds = GAME_DAY_LENGTH_MS;
const skyKeyframes: { hour: number; color: number }[] = [
  { hour: 0, color: 0x080d20 },
  { hour: 5, color: 0x111a31 },
  { hour: 5.5, color: 0xbe7770 },
  { hour: 6.5, color: 0x83bce3 },
  { hour: 17, color: 0x78b5df },
  { hour: 18, color: 0xf28a55 },
  { hour: 18.5, color: 0x62405e },
  { hour: 19.5, color: 0x080d20 },
  { hour: 24, color: 0x080d20 },
];

const skyStartColor = new THREE.Color();
const skyEndColor = new THREE.Color();

function smoothstep(start: number, end: number, value: number): number {
  const normalized = THREE.MathUtils.clamp((value - start) / (end - start), 0, 1);
  return normalized * normalized * (3 - 2 * normalized);
}

function getSkyColor(hour: number): THREE.Color {
  for (let index = 0; index < skyKeyframes.length - 1; index += 1) {
    const start = skyKeyframes[index];
    const end = skyKeyframes[index + 1];
    if (!start || !end || hour < start.hour || hour > end.hour) continue;

    const progress = (hour - start.hour) / (end.hour - start.hour);
    return skyStartColor
      .setHex(start.color)
      .lerp(skyEndColor.setHex(end.color), progress);
  }
  return skyStartColor.setHex(0x080d20);
}

function updateSun(hour: number, duskLevel: number): void {
  if (hour >= 6 && hour <= 18) {
    const progress = (hour - 6) / 12;
    const angle = Math.PI * progress;
    sun.position.set(
      localX - 18 * Math.cos(angle),
      -7 + 29 * Math.sin(angle),
      localZ - 40
    );
    sun.visible = true;
  } else if (hour > 18 && hour < 18.5) {
    const progress = (hour - 18) / 0.5;
    sun.position.set(
      localX + 18 + progress * 2,
      -7 - progress * 4.5,
      localZ - 40
    );
    sun.visible = true;
  } else {
    sun.visible = false;
  }

  sunGlow.position.set(sun.position.x, sun.position.y, sun.position.z - 1);
  sunGlow.visible = sun.visible;
  sunGlowMaterial.opacity = sun.visible ? 0.7 + duskLevel * 0.25 : 0;
  sunlight.position.copy(sun.position);
  sunlight.target.position.set(localX, -12, localZ);
}

function updateMoon(hour: number, nightLevel: number): void {
  const isNight = hour >= 18.5 || hour < 6;
  moon.visible = isNight;
  moonGlow.visible = isNight;
  moonGlowMaterial.opacity = isNight ? nightLevel * 0.8 : 0;
  if (!isNight) return;

  const nightProgress =
    hour >= 18.5 ? (hour - 18.5) / 11.5 : (hour + 24 - 18.5) / 11.5;
  const angle = Math.PI * nightProgress;
  moon.position.set(
    localX + 18 * Math.cos(angle),
    -7 + 25 * Math.sin(angle),
    localZ - 38
  );
  moonGlow.position.set(moon.position.x, moon.position.y, moon.position.z - 1);
  moonlight.position.copy(moon.position);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSimPlayer(value: unknown): value is SimPlayer {
  if (!isRecord(value)) return false;
  const player = value;
  return (
    typeof player.username === 'string' &&
    typeof player.x === 'number' &&
    Number.isFinite(player.x) &&
    typeof player.z === 'number' &&
    Number.isFinite(player.z) &&
    typeof player.rotationY === 'number' &&
    Number.isFinite(player.rotationY) &&
    typeof player.watchingSunset === 'boolean' &&
    typeof player.updatedAt === 'number' &&
    Number.isFinite(player.updatedAt) &&
    (player.interiorPlaceId === undefined ||
      player.interiorPlaceId === null ||
      typeof player.interiorPlaceId === 'string') &&
    (player.vehicles === undefined ||
      (Array.isArray(player.vehicles) && player.vehicles.every(isSimVehicle))) &&
    (player.ridingIn === undefined ||
      player.ridingIn === null ||
      isSimVehicleRide(player.ridingIn)) &&
    (player.role === null || isSimRole(player.role))
  );
}

function isSimVehicle(value: unknown): value is SimVehicle {
  if (!isRecord(value)) return false;
  return (
    typeof value.itemId === 'string' &&
    TOWN_ITEMS.some(
      (item) => item.id === value.itemId && item.category === 'vehicle'
    ) &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    typeof value.z === 'number' &&
    Number.isFinite(value.z) &&
    typeof value.rotationY === 'number' &&
    Number.isFinite(value.rotationY) &&
    typeof value.entered === 'boolean'
  );
}

function isSimVehicleRide(value: unknown): value is SimVehicleRide {
  return (
    isRecord(value) &&
    typeof value.ownerUsername === 'string' &&
    typeof value.vehicleId === 'string' &&
    TOWN_ITEMS.some(
      (item) => item.id === value.vehicleId && item.category === 'vehicle'
    )
  );
}

function isSimRole(value: unknown): value is SimRole {
  return (
    value === 'policeman' ||
    value === 'criminal' ||
    value === 'entrepreneur' ||
    value === 'kid'
  );
}

function isSimRoleResponse(value: unknown): value is SimRoleResponse {
  return isRecord(value) && isSimRole(value.role);
}

function isSimProfileResponse(value: unknown): value is SimProfileResponse {
  return (
    isRecord(value) &&
    typeof value.username === 'string' &&
    (value.role === null || isSimRole(value.role)) &&
    (value.wallet === null || isSimWallet(value.wallet))
  );
}

function isSimPlayersResponse(value: unknown): value is SimPlayersResponse {
  if (!isRecord(value)) return false;
  const response = value;
  return (
    typeof response.selfUsername === 'string' &&
    Array.isArray(response.players) &&
    response.players.every(isSimPlayer) &&
    Array.isArray(response.houses) &&
    response.houses.every(isSimHouse) &&
    (response.wallet === null || isSimWallet(response.wallet))
  );
}

function isSimWallet(value: unknown): value is SimWallet {
  if (!isRecord(value)) return false;
  return (
    typeof value.balance === 'number' &&
    Number.isSafeInteger(value.balance) &&
    value.balance >= 0 &&
    typeof value.dailyAllowance === 'number' &&
    Number.isSafeInteger(value.dailyAllowance) &&
    value.dailyAllowance >= 0 &&
    typeof value.monthlyAllowance === 'number' &&
    Number.isSafeInteger(value.monthlyAllowance) &&
    value.monthlyAllowance >= 0
  );
}

function isTownAccountState(value: unknown): value is TownAccountState {
  if (!isRecord(value)) return false;
  return (
    typeof value.balance === 'number' &&
    Number.isSafeInteger(value.balance) &&
    value.balance >= 0 &&
    typeof value.savings === 'number' &&
    Number.isSafeInteger(value.savings) &&
    value.savings >= 0 &&
    typeof value.loanBalance === 'number' &&
    Number.isSafeInteger(value.loanBalance) &&
    value.loanBalance >= 0 &&
    Array.isArray(value.ownedItems) &&
    value.ownedItems.every((item) => typeof item === 'string') &&
    Array.isArray(value.investments) &&
    value.investments.every(
      (holding) =>
        isRecord(holding) &&
        typeof holding.investmentId === 'string' &&
        typeof holding.principal === 'number' &&
        Number.isSafeInteger(holding.principal) &&
        typeof holding.payout === 'number' &&
        Number.isSafeInteger(holding.payout) &&
        typeof holding.maturesAtGameDay === 'number' &&
        Number.isSafeInteger(holding.maturesAtGameDay)
    ) &&
    Array.isArray(value.milestones) &&
    value.milestones.every((milestone) => typeof milestone === 'string')
  );
}

function isTownActionResponse(value: unknown): value is TownActionResponse {
  return (
    isRecord(value) &&
    isTownAccountState(value.state) &&
    typeof value.message === 'string'
  );
}

function isSimHouse(value: unknown): value is SimHouse {
  if (!isRecord(value)) return false;
  return (
    typeof value.owner === 'string' &&
    typeof value.lot === 'number' &&
    Number.isInteger(value.lot) &&
    value.lot > 0 &&
    typeof value.style === 'number' &&
    Number.isInteger(value.style) &&
    value.style >= 0 &&
    value.style < 5
  );
}

function isSimPositionResponse(value: unknown): value is SimPositionResponse {
  return (
    isRecord(value) &&
    value.status === 'ok'
  );
}

function getRoleLabel(role: SimRole): string {
  switch (role) {
    case 'policeman':
      return 'Policeman';
    case 'criminal':
      return 'Criminal';
    case 'entrepreneur':
      return 'Entrepreneur';
    case 'kid':
      return 'Kid';
  }
}

function hashUsername(username: string): number {
  let hash = 0;
  for (const character of username) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function createNameTexture(
  username: string,
  watchingSunset: boolean,
  role: SimRole | null
): THREE.CanvasTexture {
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 88;
  const labelContext = labelCanvas.getContext('2d');
  if (!labelContext) throw new Error('Could not create a Sim name label.');

  labelContext.fillStyle = watchingSunset
    ? 'rgba(95, 48, 30, 0.94)'
    : 'rgba(13, 20, 31, 0.88)';
  labelContext.fillRect(8, 5, 240, 78);
  labelContext.fillStyle = '#f7f5ef';
  labelContext.font = 'bold 23px Arial, sans-serif';
  labelContext.textAlign = 'center';
  labelContext.textBaseline = 'alphabetic';
  labelContext.fillText(username, 128, 35, 228);
  labelContext.fillStyle = watchingSunset ? '#ffd4a2' : '#c6d6d1';
  labelContext.font = 'bold 15px Arial, sans-serif';
  const roleText = role
    ? `${getRoleLabel(role).toUpperCase()}${watchingSunset ? ' | SUNSET' : ''}`
    : 'CHOOSING ROLE';
  labelContext.fillText(roleText, 128, 64, 228);

  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function updateNameLabel(avatar: SimAvatar, username: string): void {
  avatar.label.material.map?.dispose();
  avatar.label.material.map = createNameTexture(
    username,
    avatar.watchingSunset,
    avatar.role
  );
  avatar.label.material.needsUpdate = true;
}

function addAvatarMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: THREE.Vector3,
  scale = new THREE.Vector3(1, 1, 1)
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.scale.copy(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const textureContext = canvas.getContext('2d');
  if (!textureContext) throw new Error('Could not create the grass texture.');
  textureContext.fillStyle = '#e5ead9';
  textureContext.fillRect(0, 0, canvas.width, canvas.height);

  let seed = 8917;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const bladeColors = [
    'rgba(77, 104, 55, 0.18)',
    'rgba(255, 255, 255, 0.15)',
    'rgba(139, 119, 78, 0.12)',
  ];
  for (let blade = 0; blade < 1800; blade += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    textureContext.strokeStyle =
      bladeColors[Math.floor(random() * bladeColors.length)] ??
      'rgba(77, 104, 55, 0.18)';
    textureContext.lineWidth = random() > 0.8 ? 2 : 1;
    textureContext.beginPath();
    textureContext.moveTo(x, y);
    textureContext.lineTo(x + random() * 3 - 1.5, y - 2 - random() * 5);
    textureContext.stroke();
  }
  for (let patch = 0; patch < 36; patch += 1) {
    textureContext.fillStyle =
      random() > 0.5
        ? 'rgba(113, 142, 83, 0.08)'
        : 'rgba(193, 174, 123, 0.06)';
    textureContext.beginPath();
    textureContext.ellipse(
      random() * canvas.width,
      random() * canvas.height,
      8 + random() * 18,
      5 + random() * 12,
      random() * Math.PI,
      0,
      Math.PI * 2
    );
    textureContext.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(32, 96);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const textureContext = canvas.getContext('2d');
  if (!textureContext) throw new Error('Could not create the asphalt texture.');
  textureContext.fillStyle = '#454b49';
  textureContext.fillRect(0, 0, canvas.width, canvas.height);

  let seed = 3911;
  for (let speck = 0; speck < 2400; speck += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = (seed / 0x100000000) * canvas.width;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = (seed / 0x100000000) * canvas.height;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const lightness = seed % 2 === 0 ? 255 : 0;
    textureContext.fillStyle = `rgba(${lightness}, ${lightness}, ${lightness}, 0.1)`;
    textureContext.fillRect(x, y, 1, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createTownEnvironment(): TownEnvironment {
  const groundMaterial = new THREE.MeshLambertMaterial({
    color: 0x6f915d,
    map: createGrassTexture(),
  });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 900), groundMaterial);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(0, -12.48, -390);
  grass.receiveShadow = true;
  scene.add(grass);

  const roadMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a4141,
    map: createAsphaltTexture(),
    roughness: 0.96,
  });
  const sidewalkMaterial = new THREE.MeshStandardMaterial({
    color: 0xc3b99e,
    roughness: 0.88,
  });
  const markingMaterial = new THREE.MeshBasicMaterial({
    color: 0xf1dfae,
    depthTest: false,
    depthWrite: false,
  });
  const parkMaterial = new THREE.MeshBasicMaterial({
    color: 0x789863,
    depthTest: false,
    depthWrite: false,
  });
  const streetlightMaterials: THREE.MeshBasicMaterial[] = [];
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const nightLights: TownNightLight[] = [];
  const trafficVehicles: TrafficVehicle[] = [];
  const clouds: CloudVisual[] = [];
  const birdFlocks: BirdFlock[] = [];

  function addFlat(
    width: number,
    depth: number,
    x: number,
    z: number,
    y: number,
    material: THREE.Material,
    renderOrder: number
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.renderOrder = renderOrder;
    scene.add(mesh);
    return mesh;
  }

  const roadRows = Math.ceil(TOWN_PLACES.length / 2);
  for (let row = 0; row < roadRows; row += 1) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    addFlat(240, TOWN_ROAD_WIDTH, 0, streetZ, -12.38, roadMaterial, 0);
    addFlat(240, 1.8, 0, streetZ - 8.2, -12.36, sidewalkMaterial, 1);
    addFlat(240, 1.8, 0, streetZ + 8.2, -12.36, sidewalkMaterial, 1);

    for (let x = -112; x <= 112; x += 14) {
      if (Math.abs(x) < 5) continue;
      addFlat(2.8, 0.16, x, streetZ, -12.33, markingMaterial, 2);
    }

    for (let stripe = 0; stripe < 8; stripe += 1) {
      addFlat(
        0.65,
        1.4,
        -6.3 + stripe * 1.8,
        streetZ,
        -12.32,
        markingMaterial,
        2
      );
    }
  }

  const lastStreetZ = -8 - (roadRows - 1) * TOWN_ROW_SPACING;
  const mainRoadLength = TOWN_WORLD_Z_MAX - lastStreetZ + 26;
  const mainRoadCenter = (TOWN_WORLD_Z_MAX + lastStreetZ) / 2;
  addFlat(
    TOWN_MAIN_ROAD_WIDTH,
    mainRoadLength,
    0,
    mainRoadCenter,
    -12.37,
    roadMaterial,
    0
  );
  addFlat(1.8, mainRoadLength, -8.2, mainRoadCenter, -12.36, sidewalkMaterial, 1);
  addFlat(1.8, mainRoadLength, 8.2, mainRoadCenter, -12.36, sidewalkMaterial, 1);
  for (let z = lastStreetZ - 10; z <= TOWN_WORLD_Z_MAX + 10; z += 14) {
    addFlat(0.16, 2.8, -0.22, z, -12.32, markingMaterial, 2);
    addFlat(0.16, 2.8, 0.22, z, -12.32, markingMaterial, 2);
  }

  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x202426,
    roughness: 0.94,
  });
  const windowMaterial = new THREE.MeshStandardMaterial({
    color: 0x9cc8d0,
    metalness: 0.15,
    roughness: 0.3,
  });
  const headlightMaterial = new THREE.MeshBasicMaterial({ color: 0xffe6a3 });
  const taillightMaterial = new THREE.MeshBasicMaterial({ color: 0xb7443c });

  function createTrafficVehicle(
    x: number,
    streetZ: number,
    direction: -1 | 1,
    color: number,
    speed: number,
    isBus = false
  ): void {
    const root = new THREE.Group();
    const length = isBus ? 7 : 3.8;
    const width = isBus ? 2 : 1.8;
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.08,
    });
    const laneZ = streetZ + (direction === 1 ? -2.35 : 2.35);
    root.position.set(x, -12.35, laneZ);
    root.rotation.y = direction === 1 ? 0 : Math.PI;

    function addVehiclePart(
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      position: THREE.Vector3
    ): THREE.Mesh {
      const mesh = addAvatarMesh(root, geometry, material, position);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      return mesh;
    }

    addVehiclePart(
      new THREE.BoxGeometry(length, isBus ? 1.2 : 0.66, width),
      bodyMaterial,
      new THREE.Vector3(0, isBus ? 0.88 : 0.62, 0)
    );
    if (isBus) {
      for (let index = 0; index < 5; index += 1) {
        const xOffset = -2.35 + index * 1.15;
        for (const side of [-1, 1]) {
          addVehiclePart(
            new THREE.BoxGeometry(0.82, 0.47, 0.035),
            windowMaterial,
            new THREE.Vector3(xOffset, 1.15, side * (width / 2 + 0.02))
          );
        }
      }
    } else {
      addVehiclePart(
        new THREE.BoxGeometry(1.8, 0.66, 1.38),
        windowMaterial,
        new THREE.Vector3(-0.12, 1.13, 0)
      );
    }

    const wheelXs = isBus ? [-2.5, 2.5] : [-1.15, 1.15];
    for (const wheelX of wheelXs) {
      for (const side of [-1, 1]) {
        const wheel = addVehiclePart(
          new THREE.CylinderGeometry(0.3, 0.3, 0.16, 10),
          tireMaterial,
          new THREE.Vector3(wheelX, 0.3, side * (width / 2))
        );
        wheel.rotation.z = Math.PI / 2;
      }
    }
    for (const side of [-1, 1]) {
      addVehiclePart(
        new THREE.BoxGeometry(0.12, 0.18, 0.28),
        headlightMaterial,
        new THREE.Vector3(length / 2 - 0.12, 0.66, side * 0.52)
      );
      addVehiclePart(
        new THREE.BoxGeometry(0.12, 0.18, 0.28),
        taillightMaterial,
        new THREE.Vector3(-length / 2 + 0.12, 0.66, side * 0.52)
      );
    }

    scene.add(root);
    trafficVehicles.push({ root, direction, speed, length, width, isBus });
  }

  const trafficColors = [0x547f9d, 0xd5a64e, 0x7d9d69, 0x9d6d67, 0xeee7d6];
  for (let row = 0; row < roadRows; row += 2) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    const direction: -1 | 1 = row % 4 === 0 ? 1 : -1;
    const color = trafficColors[(row / 2) % trafficColors.length] ?? 0x547f9d;
    createTrafficVehicle(
      direction === 1 ? -100 + row * 2 : 100 - row * 2,
      streetZ,
      direction,
      color,
      4.2 + (row % 3) * 0.6
    );
    if (row === 6 || row === 14) {
      createTrafficVehicle(
        direction === 1 ? 92 : -92,
        streetZ,
        direction === 1 ? -1 : 1,
        0x5e8b78,
        3.6,
        true
      );
    }
  }

  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x76513a,
    roughness: 1,
  });
  const leafMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x4c7550, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x66884e, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x7d9957, roughness: 1 }),
  ];

  function createTree(x: number, z: number, scale: number): void {
    const tree = new THREE.Group();
    tree.position.set(x, -12.35, z);
    tree.scale.setScalar(scale);
    addAvatarMesh(
      tree,
      new THREE.CylinderGeometry(0.16, 0.24, 1.5, 6),
      trunkMaterial,
      new THREE.Vector3(0, 0.75, 0)
    );
    addAvatarMesh(
      tree,
      new THREE.ConeGeometry(1.18, 2.05, 7),
      leafMaterials[0] ?? trunkMaterial,
      new THREE.Vector3(0, 1.85, 0)
    );
    addAvatarMesh(
      tree,
      new THREE.ConeGeometry(0.92, 1.65, 7),
      leafMaterials[1] ?? trunkMaterial,
      new THREE.Vector3(0, 2.72, 0)
    );
    addAvatarMesh(
      tree,
      new THREE.ConeGeometry(0.63, 1.3, 7),
      leafMaterials[2] ?? trunkMaterial,
      new THREE.Vector3(0, 3.5, 0)
    );
    scene.add(tree);
  }

  for (let row = 0; row < roadRows; row += 1) {
    const z = -1 - row * TOWN_ROW_SPACING;
    createTree(-95, z, row % 2 === 0 ? 1 : 0.85);
    createTree(95, z - 4.5, row % 2 === 0 ? 0.9 : 1);
  }

  const lampPostMaterial = new THREE.MeshStandardMaterial({
    color: 0x35404a,
    metalness: 0.35,
    roughness: 0.65,
  });
  function createStreetlight(
    x: number,
    z: number,
    roadAxis: 'x' | 'z',
    side: -1 | 1
  ): void {
    const lamp = new THREE.Group();
    lamp.position.set(x, -12.35, z);
    addAvatarMesh(
      lamp,
      new THREE.CylinderGeometry(0.1, 0.17, 4.6, 8),
      lampPostMaterial,
      new THREE.Vector3(0, 2.3, 0)
    );
    const directionX = roadAxis === 'z' ? -side : 0;
    const directionZ = roadAxis === 'x' ? -side : 0;
    addAvatarMesh(
      lamp,
      new THREE.BoxGeometry(
        roadAxis === 'z' ? 1.15 : 0.14,
        0.14,
        roadAxis === 'x' ? 1.15 : 0.14
      ),
      lampPostMaterial,
      new THREE.Vector3(directionX * 0.5, 4.48, directionZ * 0.5)
    );
    const bulbMaterial = new THREE.MeshBasicMaterial({ color: 0x504839 });
    streetlightMaterials.push(bulbMaterial);
    addAvatarMesh(
      lamp,
      new THREE.SphereGeometry(0.24, 12, 10),
      bulbMaterial,
      new THREE.Vector3(directionX * 1.02, 4.32, directionZ * 1.02)
    );
    const lightX = directionX * 1.02;
    const lightZ = directionZ * 1.02;
    const light = new THREE.PointLight(0xffd995, 0, 30, 1.6);
    light.position.set(lightX, 4.18, lightZ);
    light.visible = false;
    lamp.add(light);
    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffd995,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Sprite(glowMaterial);
    glow.position.set(lightX, 4.18, lightZ);
    glow.scale.set(3.2, 3.2, 1);
    lamp.add(glow);
    nightLights.push({
      light,
      x: x + lightX,
      z: z + lightZ,
      intensity: 520,
      kind: 'street',
      glowMaterial,
    });
    scene.add(lamp);
  }

  for (let row = 0; row < roadRows; row += 1) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    for (const x of [-96, -72, 72, 96]) {
      createStreetlight(x, streetZ - 10, 'x', -1);
      createStreetlight(x, streetZ + 10, 'x', 1);
    }
    const betweenStreetsZ = streetZ - TOWN_ROW_SPACING / 2;
    createStreetlight(-10.5, betweenStreetsZ, 'z', -1);
    createStreetlight(10.5, betweenStreetsZ, 'z', 1);
  }

  addFlat(10, 10, -87, -20, -12.35, parkMaterial, -2);
  const fountain = new THREE.Group();
  fountain.position.set(-87, -12.32, -20);
  addAvatarMesh(
    fountain,
    new THREE.CylinderGeometry(1.35, 1.55, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0xbcb7a9, roughness: 0.9 }),
    new THREE.Vector3(0, 0.21, 0)
  );
  addAvatarMesh(
    fountain,
    new THREE.CylinderGeometry(1.05, 1.05, 0.08, 12),
    new THREE.MeshBasicMaterial({ color: 0x70b9c9 }),
    new THREE.Vector3(0, 0.45, 0)
  );
  addAvatarMesh(
    fountain,
    new THREE.CylinderGeometry(0.16, 0.28, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0xd5cdbb, roughness: 0.8 }),
    new THREE.Vector3(0, 0.88, 0)
  );
  addAvatarMesh(
    fountain,
    new THREE.SphereGeometry(0.32, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xb7d8db, roughness: 0.45 }),
    new THREE.Vector3(0, 1.42, 0)
  );
  scene.add(fountain);

  const stallWood = new THREE.MeshStandardMaterial({
    color: 0x8c5939,
    roughness: 0.92,
  });
  const stallCanopy = new THREE.MeshStandardMaterial({
    color: 0xd8a856,
    roughness: 0.9,
  });
  const benchMetal = new THREE.MeshStandardMaterial({
    color: 0x46534c,
    roughness: 0.86,
  });
  const produceMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x77a84f, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0xd9923b, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0xb85248, roughness: 0.9 }),
  ];
  const indexVendorColors = [0x668078, 0x9b6b57, 0x675f8e, 0x738a55];
  let stallIndex = 0;

  function addStreetProp(
    parent: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: THREE.Vector3
  ): void {
    const mesh = addAvatarMesh(parent, geometry, material, position);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  }

  function createRoadsideStall(x: number, z: number, vendorColor: number): void {
    const stall = new THREE.Group();
    stall.position.set(x, -12.35, z);
    addStreetProp(
      stall,
      new THREE.BoxGeometry(2.5, 0.18, 1.2),
      stallWood,
      new THREE.Vector3(0, 0.95, 0)
    );
    for (const supportX of [-1, 1]) {
      for (const supportZ of [-0.42, 0.42]) {
        addStreetProp(
          stall,
          new THREE.BoxGeometry(0.12, 0.9, 0.12),
          stallWood,
          new THREE.Vector3(supportX, 0.46, supportZ)
        );
      }
    }
    addStreetProp(
      stall,
      new THREE.BoxGeometry(2.8, 0.12, 1.6),
      stallCanopy,
      new THREE.Vector3(0, 2.25, 0)
    );
    for (let index = 0; index < 3; index += 1) {
      const produceMaterial = produceMaterials[index];
      if (!produceMaterial) continue;
      addStreetProp(
        stall,
        new THREE.SphereGeometry(0.24, 8, 6),
        produceMaterial,
        new THREE.Vector3(-0.65 + index * 0.65, 1.2, 0)
      );
    }
    const clothing = new THREE.MeshStandardMaterial({
      color: vendorColor,
      roughness: 0.9,
    });
    addStreetProp(
      stall,
      new THREE.BoxGeometry(0.52, 0.9, 0.34),
      clothing,
      new THREE.Vector3(0, 1.38, -1.05)
    );
    addStreetProp(
      stall,
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x986c4c, roughness: 0.9 }),
      new THREE.Vector3(0, 2.02, -1.05)
    );
    scene.add(stall);
  }

  function createVendorStall(x: number, z: number): void {
    const vendorColor =
      indexVendorColors[stallIndex % indexVendorColors.length] ?? 0x668078;
    stallIndex += 1;
    createRoadsideStall(x, z, vendorColor);
  }

  function createBench(x: number, z: number): void {
    const bench = new THREE.Group();
    bench.position.set(x, -12.35, z);
    addStreetProp(
      bench,
      new THREE.BoxGeometry(2.2, 0.16, 0.54),
      stallWood,
      new THREE.Vector3(0, 0.72, 0)
    );
    addStreetProp(
      bench,
      new THREE.BoxGeometry(2.2, 0.7, 0.14),
      stallWood,
      new THREE.Vector3(0, 1.08, -0.22)
    );
    for (const supportX of [-0.82, 0.82]) {
      addStreetProp(
        bench,
        new THREE.BoxGeometry(0.12, 0.66, 0.14),
        benchMetal,
        new THREE.Vector3(supportX, 0.34, 0)
      );
    }
    scene.add(bench);
  }

  for (let row = 1; row < roadRows; row += 4) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    const side = row % 8 === 1 ? 1 : -1;
    createVendorStall(side * 13.5, streetZ + 3);
    createBench(-side * 13.5, streetZ - 4.5);
  }

  const cloudGeometry = new THREE.SphereGeometry(1, 10, 7);
  for (let row = 0; row < roadRows; row += 2) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    const cloud = new THREE.Group();
    cloud.position.set((row % 4) * 13 - 20, -1.6, streetZ - 55);
    const material = new THREE.MeshBasicMaterial({
      color: 0xf3f5ef,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const cloudPuffs = [
      { x: -1.6, y: 0, scaleX: 1.7 },
      { x: 0, y: 0.35, scaleX: 2.1 },
      { x: 1.65, y: 0.05, scaleX: 1.5 },
    ];
    for (const { x, y, scaleX } of cloudPuffs) {
      const puff = new THREE.Mesh(cloudGeometry, material);
      puff.position.set(x, y, 0);
      puff.scale.set(scaleX, 0.75, 0.72);
      cloud.add(puff);
    }
    scene.add(cloud);
    clouds.push({ root: cloud, speed: row % 4 === 0 ? 1.5 : -1.1, materials: [material] });
  }

  const birdMaterial = new THREE.LineBasicMaterial({
    color: 0x3f4b4b,
    transparent: true,
    opacity: 0.9,
  });
  const birdGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.45, 0, 0),
    new THREE.Vector3(0, 0.28, 0),
    new THREE.Vector3(0.45, 0, 0),
  ]);
  for (let row = 0; row < roadRows; row += 2) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    const flock = new THREE.Group();
    flock.position.set(row % 3 === 0 ? -22 : 24, -6.5, streetZ - 28);
    for (let bird = 0; bird < 4; bird += 1) {
      const visual = new THREE.Line(birdGeometry, birdMaterial);
      visual.position.set(bird * 1.2, (bird % 2) * 0.45, 0);
      flock.add(visual);
    }
    scene.add(flock);
    birdFlocks.push({ root: flock, speed: row % 4 === 0 ? 2.3 : -1.8, phase: row });
  }

  return {
    groundMaterial,
    streetlightMaterials,
    windowMaterials,
    nightLights,
    trafficVehicles,
    clouds,
    birdFlocks,
  };
}

const townEnvironment = createTownEnvironment();
const daytimeGrassColor = new THREE.Color(0x5b9b45);
const nighttimeGrassColor = new THREE.Color(0x263936);
const daytimeLampColor = new THREE.Color(0x504839);
const nighttimeLampColor = new THREE.Color(0xffd995);
const daytimeWindowGlow = new THREE.Color(0x274353);
const nighttimeWindowGlow = new THREE.Color(0xffc777);

function getHousePosition(lot: number): THREE.Vector3 {
  const position = getHouseWorldPosition(lot);
  return new THREE.Vector3(position.x, -12.35, position.z);
}

function createHouseLabel(owner: string): THREE.CanvasTexture {
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const labelContext = labelCanvas.getContext('2d');
  if (!labelContext) throw new Error('Could not create a house name label.');
  labelContext.fillStyle = 'rgba(24, 28, 31, 0.9)';
  labelContext.fillRect(8, 6, 240, 52);
  labelContext.fillStyle = '#fff1d2';
  labelContext.font = 'bold 22px Arial, sans-serif';
  labelContext.textAlign = 'center';
  labelContext.textBaseline = 'middle';
  labelContext.fillText(`${owner}'s home`, 128, 32, 228);

  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createHouse(house: SimHouse, local: boolean): HouseVisual {
  const bodyColors = [0xf1dfc2, 0xe9c5a5, 0xc9d9c1, 0xd8d1e8, 0xf0d6a4];
  const roofColors = [0x9a5142, 0x536b83, 0x526d55, 0x765276, 0x9a7046];
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: bodyColors.at(house.style) ?? 0xf1dfc2,
    roughness: 0.92,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    color: roofColors.at(house.style) ?? 0x9a5142,
    roughness: 0.86,
  });
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0xf8ead1,
    roughness: 0.8,
  });
  const windowMaterial = new THREE.MeshStandardMaterial({
    color: 0x9bd4e2,
    emissive: 0x274353,
    roughness: 0.4,
  });
  townEnvironment.windowMaterials.push(windowMaterial);
  const root = new THREE.Group();
  root.position.copy(getHousePosition(house.lot));
  root.rotation.y = getHouseFacingRotation(house.lot);
  root.scale.setScalar(HOUSE_SIZE_SCALE);
  const houseLight = new THREE.PointLight(0xffd995, 0, 22, 1.6);
  houseLight.position.set(0, 2.7, 0);
  houseLight.visible = false;
  root.add(houseLight);
  const nightLight: TownNightLight = {
    light: houseLight,
    x: root.position.x,
    z: root.position.z,
    intensity: 190,
    kind: 'home',
  };
  townEnvironment.nightLights.push(nightLight);

  const plot = addAvatarMesh(
    root,
    new THREE.CircleGeometry(2.6, 32),
    new THREE.MeshBasicMaterial({
      color: local ? 0xf4bd69 : 0x758c78,
      transparent: true,
      opacity: local ? 0.25 : 0.12,
      depthWrite: false,
    }),
    new THREE.Vector3(0, 0.02, 0)
  );
  plot.rotation.x = -Math.PI / 2;
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(3.05, 0.08, 2.65),
    trimMaterial,
    new THREE.Vector3(0, 0.04, 0)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(3.2, 3.8, 0.14),
    bodyMaterial,
    new THREE.Vector3(0, 1.9, -1.33)
  );
  for (const side of [-1, 1]) {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.14, 3.8, 2.8),
      bodyMaterial,
      new THREE.Vector3(side * 1.53, 1.9, 0)
    );
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.6, 3.8, 0.14),
      bodyMaterial,
      new THREE.Vector3(side * 1.3, 1.9, 1.33)
    );
  }
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(2, 0.2, 0.14),
    bodyMaterial,
    new THREE.Vector3(0, 3.8, 1.33)
  );
  const roof = addAvatarMesh(
    root,
    new THREE.ConeGeometry(2.55, 1.8, 4),
    roofMaterial,
    new THREE.Vector3(0, 4, 0)
  );
  roof.rotation.y = Math.PI / 4;
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.1, 3.7, 0.18),
    trimMaterial,
    new THREE.Vector3(-0.73, 1.85, 1.41)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.1, 3.7, 0.18),
    trimMaterial,
    new THREE.Vector3(0.73, 1.85, 1.41)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(2.05, 0.1, 0.18),
    trimMaterial,
    new THREE.Vector3(0, 3.75, 1.41)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.9, 0.08, 0.8),
    trimMaterial,
    new THREE.Vector3(0, 0.05, 1.75)
  );
  for (const side of [-1, 1]) {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.72, 0.62, 0.08),
      trimMaterial,
      new THREE.Vector3(side * 1.3, 2.15, 1.43)
    );
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.54, 0.44, 0.1),
      windowMaterial,
      new THREE.Vector3(side * 1.3, 2.15, 1.48)
    );
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.08, 0.54, 0.04),
      trimMaterial,
      new THREE.Vector3(side * 1.3, 2.15, 1.54)
    );
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.62, 0.07, 0.04),
      trimMaterial,
      new THREE.Vector3(side * 1.3, 2.15, 1.54)
    );
  }
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.48, 1.05, 0.48),
    roofMaterial,
    new THREE.Vector3(0.98, 4.4, -0.55)
  );

  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createHouseLabel(house.owner),
      transparent: true,
      depthWrite: false,
    })
  );
  label.position.set(0, 5.7, 0);
  label.scale.set(3.25, 0.82, 1);
  root.add(label);
  scene.add(root);
  return {
    root,
    label,
    roof,
    windowMaterial,
    nightLight,
    lot: house.lot,
    style: house.style,
  };
}

function disposeHouse(house: HouseVisual): void {
  const nightLightIndex = townEnvironment.nightLights.indexOf(house.nightLight);
  if (nightLightIndex !== -1) {
    townEnvironment.nightLights.splice(nightLightIndex, 1);
  }
  const windowMaterialIndex = townEnvironment.windowMaterials.indexOf(
    house.windowMaterial
  );
  if (windowMaterialIndex !== -1) {
    townEnvironment.windowMaterials.splice(windowMaterialIndex, 1);
  }
  house.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    if (Array.isArray(object.material)) {
      object.material.forEach((material) => material.dispose());
    } else {
      object.material.dispose();
    }
  });
  house.label.material.map?.dispose();
  house.label.material.dispose();
  scene.remove(house.root);
}

function createTownPlaceLabel(name: string): THREE.CanvasTexture {
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 320;
  labelCanvas.height = 72;
  const labelContext = labelCanvas.getContext('2d');
  if (!labelContext) throw new Error('Could not create a town landmark label.');
  labelContext.fillStyle = 'rgba(17, 25, 32, 0.9)';
  labelContext.fillRect(6, 5, 308, 62);
  labelContext.fillStyle = '#fff4d9';
  labelContext.font = 'bold 22px Arial, sans-serif';
  labelContext.textAlign = 'center';
  labelContext.textBaseline = 'middle';
  labelContext.fillText(name, 160, 36, 294);
  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

type InteriorMaterials = {
  wood: THREE.Material;
  metal: THREE.Material;
  screen: THREE.Material;
};

function addInteriorSeat(
  root: THREE.Group,
  x: number,
  z: number,
  material: THREE.Material,
  metal: THREE.Material
): void {
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.55, 0.12, 0.55),
    material,
    new THREE.Vector3(x, 0.72, z)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.55, 0.62, 0.1),
    material,
    new THREE.Vector3(x, 1.03, z - 0.22)
  );
  for (const side of [-1, 1]) {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.08, 0.48, 0.08),
      metal,
      new THREE.Vector3(x + side * 0.2, 0.48, z + side * 0.18)
    );
  }
}

function addInteriorTable(
  root: THREE.Group,
  x: number,
  z: number,
  width: number,
  depth: number,
  materials: InteriorMaterials
): void {
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(width, 0.12, depth),
    materials.wood,
    new THREE.Vector3(x, 1.02, z)
  );
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.08, 0.56, 0.08),
        materials.metal,
        new THREE.Vector3(
          x + sideX * (width / 2 - 0.12),
          0.68,
          z + sideZ * (depth / 2 - 0.12)
        )
      );
    }
  }
}

function addInteriorDesk(
  root: THREE.Group,
  x: number,
  z: number,
  materials: InteriorMaterials
): void {
  addInteriorTable(root, x, z, 1.15, 0.68, materials);
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.58, 0.4, 0.08),
    materials.screen,
    new THREE.Vector3(x, 1.28, z - 0.2)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.4, 0.04, 0.2),
    materials.metal,
    new THREE.Vector3(x, 1.08, z - 0.2)
  );
  addInteriorSeat(root, x, z + 0.72, materials.wood, materials.metal);
}

function addInteriorCounter(
  root: THREE.Group,
  materials: InteriorMaterials
): void {
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(3.2, 0.9, 0.55),
    materials.wood,
    new THREE.Vector3(0, 0.92, -1.05)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(3.35, 0.12, 0.7),
    materials.metal,
    new THREE.Vector3(0, 1.43, -1.05)
  );
  for (const x of [-1, 1]) {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.52, 0.34, 0.06),
      materials.screen,
      new THREE.Vector3(x, 1.66, -1.05)
    );
  }
}

function addInteriorShelf(
  root: THREE.Group,
  x: number,
  z: number,
  wood: THREE.Material,
  metal: THREE.Material
): void {
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(0.42, 1.85, 1.25),
    wood,
    new THREE.Vector3(x, 1.35, z)
  );
  for (const y of [0.72, 1.2, 1.68, 2.05]) {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.48, 0.08, 1.3),
      metal,
      new THREE.Vector3(x, y, z)
    );
  }
}

function furnishTownPlace(
  root: THREE.Group,
  place: TownPlace,
  materials: InteriorMaterials
): void {
  const floor = new THREE.MeshStandardMaterial({
    color: 0xc3b99e,
    roughness: 0.96,
  });
  const rug = new THREE.MeshStandardMaterial({
    color: new THREE.Color(place.color).multiplyScalar(0.72),
    roughness: 0.98,
  });
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(5, 0.12, 3.6),
    floor,
    new THREE.Vector3(0, 0.38, 0)
  );
  addAvatarMesh(
    root,
    new THREE.BoxGeometry(3.1, 0.035, 2.2),
    rug,
    new THREE.Vector3(0, 0.46, 0)
  );

  if (place.category === 'school' || place.id === 'town-library') {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(2.4, 1.25, 0.12),
      materials.screen,
      new THREE.Vector3(0, 2.1, -1.72)
    );
    for (const x of [-1.25, 0, 1.25]) {
      addInteriorDesk(root, x, -0.85, materials);
    }
    addInteriorShelf(root, -2.12, -0.55, materials.wood, materials.metal);
    addInteriorShelf(root, 2.12, -0.55, materials.wood, materials.metal);
    return;
  }

  if (place.category === 'hackathon') {
    for (const z of [-1.05, 0.65]) {
      for (const x of [-1.35, 0, 1.35]) {
        addInteriorDesk(root, x, z, materials);
      }
    }
    return;
  }

  if (place.category === 'hotel') {
    for (const x of [-1.2, 1.2]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.45, 0.42, 1.65),
        materials.wood,
        new THREE.Vector3(x, 0.75, -0.4)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.42, 0.16, 1.2),
        floor,
        new THREE.Vector3(x, 1.04, -0.58)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.5, 1.25, 0.18),
        materials.wood,
        new THREE.Vector3(x, 1.1, -1.22)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.55, 0.62, 0.5),
        materials.wood,
        new THREE.Vector3(x, 0.78, 1.2)
      );
    }
    return;
  }

  if (place.id === 'comfortcare') {
    for (const x of [-1.2, 1.2]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1, 0.38, 1.65),
        floor,
        new THREE.Vector3(x, 0.7, -0.55)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.05, 0.12, 0.45),
        materials.wood,
        new THREE.Vector3(x, 0.96, -1.05)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.08, 0.9, 0.08),
        materials.metal,
        new THREE.Vector3(x + 0.55, 0.86, 0)
      );
    }
    addInteriorCounter(root, materials);
    return;
  }

  if (place.category === 'industry' || place.category === 'construction') {
    for (const x of [-1.4, 0, 1.4]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.85, 1.1, 0.9),
        materials.metal,
        new THREE.Vector3(x, 1.02, -0.65)
      );
      addAvatarMesh(
        root,
        new THREE.CylinderGeometry(0.22, 0.28, 0.2, 8),
        materials.wood,
        new THREE.Vector3(x, 1.68, -0.65)
      );
    }
    addInteriorTable(root, 0, 1.15, 2.6, 0.55, materials);
    return;
  }

  if (place.category === 'fresh-market') {
    addInteriorCounter(root, materials);
    for (const x of [-1.4, 0, 1.4]) {
      addInteriorTable(root, x, 0.35, 0.95, 0.8, materials);
      const produceColors = [0x73a94a, 0xe6a43b, 0xc85f52];
      produceColors.forEach((color, index) => {
        const produce = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
        addAvatarMesh(
          root,
          new THREE.BoxGeometry(0.28, 0.24, 0.3),
          produce,
          new THREE.Vector3(x + (index - 1) * 0.24, 1.25, 0.2 + index * 0.2)
        );
      });
    }
    return;
  }

  if (place.category === 'shopping-mall') {
    addInteriorCounter(root, materials);
    const clothingColors = [0x6593b8, 0xb45f68, 0xd0a44c];
    for (const x of [-1.45, 1.45]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.08, 1.55, 0.08),
        materials.metal,
        new THREE.Vector3(x, 1.2, 0.25)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.1, 0.08, 0.08),
        materials.metal,
        new THREE.Vector3(x, 1.85, 0.25)
      );
      clothingColors.forEach((color, index) => {
        const clothing = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
        addAvatarMesh(
          root,
          new THREE.BoxGeometry(0.24, 0.58, 0.18),
          clothing,
          new THREE.Vector3(x - 0.32 + index * 0.32, 1.48, 0.25)
        );
      });
    }
    addInteriorShelf(root, 0, 0.65, materials.wood, materials.metal);
    return;
  }

  if (place.category === 'car-dealer' || place.id === 'auto-plaza') {
    addInteriorCounter(root, materials);
    for (const x of [-1.35, 1.35]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.1, 0.38, 1.5),
        materials.metal,
        new THREE.Vector3(x, 0.68, 0.5)
      );
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.64, 0.25, 0.75),
        materials.screen,
        new THREE.Vector3(x, 0.96, 0.5)
      );
    }
    return;
  }

  if (place.category === 'land-market' || place.category === 'utilities') {
    addInteriorCounter(root, materials);
    addInteriorShelf(root, -2.12, 0.45, materials.wood, materials.metal);
    addInteriorShelf(root, 2.12, 0.45, materials.wood, materials.metal);
    return;
  }

  if (place.category === 'government' || place.category === 'court') {
    addInteriorTable(root, 0, -0.2, 2.8, 0.95, materials);
    for (const x of [-1.7, 1.7]) {
      for (const z of [-0.65, 0.5]) {
        addInteriorSeat(root, x, z, materials.wood, materials.metal);
      }
    }
    return;
  }

  if (place.category === 'bank' || place.category === 'loan-office' ||
      place.category === 'investment-office') {
    addInteriorCounter(root, materials);
    for (const x of [-1.2, 0, 1.2]) {
      addInteriorSeat(root, x, 0.75, materials.wood, materials.metal);
    }
    return;
  }

  if (place.category === 'jail') {
    addInteriorCounter(root, materials);
    for (const x of [-1.4, -0.95, 0.95, 1.4]) {
      addAvatarMesh(
        root,
        new THREE.CylinderGeometry(0.035, 0.035, 2.1, 6),
        materials.metal,
        new THREE.Vector3(x, 1.5, -0.1)
      );
    }
    return;
  }

  if (place.category === 'estate') {
    addInteriorTable(root, 0, 0, 1.2, 0.75, materials);
    for (const x of [-1.45, 1.45]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.75, 0.65, 1.7),
        materials.wood,
        new THREE.Vector3(x, 0.82, 0)
      );
    }
    return;
  }

  if (place.id === 'town-church') {
    for (const z of [-0.75, 0.05, 0.85]) {
      for (const x of [-1.05, 1.05]) {
        addInteriorSeat(root, x, z, materials.wood, materials.metal);
      }
    }
    addInteriorTable(root, 0, -1.25, 1.5, 0.45, materials);
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.16, 1.1, 0.12),
      materials.wood,
      new THREE.Vector3(0, 2.05, -1.72)
    );
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.68, 0.16, 0.12),
      materials.wood,
      new THREE.Vector3(0, 2.25, -1.72)
    );
    return;
  }

  if (place.id === 'town-bus-station') {
    addInteriorCounter(root, materials);
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(1.8, 0.9, 0.12),
      materials.screen,
      new THREE.Vector3(0, 2.15, -1.72)
    );
    for (const x of [-1.45, 1.45]) {
      addInteriorSeat(root, x, 0.7, materials.wood, materials.metal);
    }
    return;
  }

  if (place.category === 'community' && place.id === 'civic-stadium') {
    for (const z of [-1.1, -0.4, 0.3]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(3.6, 0.25, 0.3),
        materials.wood,
        new THREE.Vector3(0, 0.75 + (z + 1.1) * 0.6, z)
      );
    }
    return;
  }

  for (const x of [-1.3, 1.3]) {
    addInteriorDesk(root, x, -0.45, materials);
  }
  addInteriorShelf(root, 2.12, -0.6, materials.wood, materials.metal);
}

const townPlaceVisuals = new Map<string, TownPlaceVisual>();

function createTownPlace(place: TownPlace): TownPlaceVisual {
  const root = new THREE.Group();
  root.position.set(place.x, -12.35, place.z);
  const footprintScale = place.footprintScale ?? 1;
  root.scale.set(
    footprintScale * TOWN_BUILDING_SIZE_SCALE,
    TOWN_BUILDING_SIZE_SCALE,
    footprintScale * TOWN_BUILDING_SIZE_SCALE
  );
  const roofMeshes: THREE.Mesh[] = [];
  const frontWallMeshes: THREE.Mesh[] = [];
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: place.color,
    roughness: 0.88,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(place.color).multiplyScalar(0.65),
    roughness: 0.9,
  });
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0xe7d8b8,
    roughness: 0.82,
  });
  const windowMaterial = new THREE.MeshStandardMaterial({
    color: 0xa5d9e5,
    emissive: 0x294653,
    roughness: 0.4,
  });
  townEnvironment.windowMaterials.push(windowMaterial);
  const foundationMaterial = new THREE.MeshStandardMaterial({
    color: 0x777a72,
    roughness: 0.98,
  });
  const metalMaterial = new THREE.MeshStandardMaterial({
    color: 0x687579,
    metalness: 0.58,
    roughness: 0.48,
  });
  const hazardMaterial = new THREE.MeshStandardMaterial({
    color: 0xe7a83e,
    roughness: 0.75,
  });
  const interiorMaterials: InteriorMaterials = {
    wood: trimMaterial,
    metal: metalMaterial,
    screen: windowMaterial,
  };
  const buildingLight = new THREE.PointLight(0xffd995, 0, 24, 1.6);
  buildingLight.position.set(0, 2.7, 0);
  buildingLight.visible = false;
  root.add(buildingLight);
  townEnvironment.nightLights.push({
    light: buildingLight,
    x: place.x,
    z: place.z,
    intensity: 220,
    kind: 'building',
  });

  addAvatarMesh(
    root,
    new THREE.BoxGeometry(6.1, 0.32, 4.8),
    foundationMaterial,
    new THREE.Vector3(0, 0.16, 0)
  );
  if (place.category === 'construction') {
    const floorCount = Math.max(3, Math.floor(place.height / 2.5));
    for (let floor = 0; floor < floorCount; floor += 1) {
      const floorY = 1.1 + floor * 2.5;
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(5.5, 0.28, 4.2),
        foundationMaterial,
        new THREE.Vector3(0, floorY, 0)
      );
      for (const x of [-2.4, 2.4]) {
        for (const z of [-1.75, 1.75]) {
          addAvatarMesh(
            root,
            new THREE.BoxGeometry(0.24, 2.5, 0.24),
            metalMaterial,
            new THREE.Vector3(x, floorY + 1.25, z)
          );
        }
      }
    }

    const crane = new THREE.Group();
    addAvatarMesh(
      crane,
      new THREE.BoxGeometry(0.28, place.height + 8, 0.28),
      hazardMaterial,
      new THREE.Vector3(0, (place.height + 8) / 2, 0)
    );
    addAvatarMesh(
      crane,
      new THREE.BoxGeometry(12, 0.24, 0.24),
      hazardMaterial,
      new THREE.Vector3(3.2, place.height + 7, 0)
    );
    addAvatarMesh(
      crane,
      new THREE.BoxGeometry(4, 0.2, 0.2),
      metalMaterial,
      new THREE.Vector3(-4.2, place.height + 7, 0)
    );
    addAvatarMesh(
      crane,
      new THREE.CylinderGeometry(0.12, 0.16, 0.8, 8),
      metalMaterial,
      new THREE.Vector3(1, place.height + 6.45, 0)
    );
    crane.position.set(-3.2, 0, -0.5);
    root.add(crane);

    const scaffold = new THREE.Group();
    for (const x of [-3.1, 3.1]) {
      addAvatarMesh(
        scaffold,
        new THREE.CylinderGeometry(0.07, 0.07, place.height + 2, 6),
        hazardMaterial,
        new THREE.Vector3(x, (place.height + 2) / 2, 2.45)
      );
    }
    for (let level = 1; level <= Math.ceil(place.height / 2); level += 1) {
      addAvatarMesh(
        scaffold,
        new THREE.BoxGeometry(6.2, 0.1, 0.1),
        metalMaterial,
        new THREE.Vector3(0, level * 2, 2.45)
      );
    }
    root.add(scaffold);
  } else {
    for (const side of [-1, 1]) {
      frontWallMeshes.push(addAvatarMesh(
        root,
        new THREE.BoxGeometry(1.7, place.height, 0.18),
        bodyMaterial,
        new THREE.Vector3(side * 1.75, place.height / 2 + 0.28, 1.81)
      ));
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.18, place.height, 3.8),
        bodyMaterial,
        new THREE.Vector3(side * 2.51, place.height / 2 + 0.28, 0)
      );
    }
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(5.2, place.height, 0.18),
      bodyMaterial,
      new THREE.Vector3(0, place.height / 2 + 0.28, -1.81)
    );
    const lintelHeight = Math.max(0.15, place.height - 2.4);
    frontWallMeshes.push(addAvatarMesh(
      root,
      new THREE.BoxGeometry(1.8, lintelHeight, 0.18),
      bodyMaterial,
      new THREE.Vector3(
        0,
        0.28 + 2.4 + lintelHeight / 2,
        1.81
      )
    ));
    roofMeshes.push(addAvatarMesh(
      root,
      new THREE.BoxGeometry(5.8, 0.32, 4.35),
      roofMaterial,
      new THREE.Vector3(0, place.height + 0.45, 0)
    ));
    for (const side of [-1, 1]) {
      addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.18, place.height - 0.3, 0.2),
        trimMaterial,
        new THREE.Vector3(side * 2.48, (place.height - 0.3) / 2 + 0.28, 1.98)
      );
    }
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(1.3, 0.22, 0.6),
      foundationMaterial,
      new THREE.Vector3(0, 0.43, 2.18)
    );
    if (place.category === 'industry') {
      roofMeshes.push(addAvatarMesh(
        root,
        new THREE.BoxGeometry(4.2, 0.28, 3.3),
        roofMaterial,
        new THREE.Vector3(0, place.height + 0.75, 0)
      ));
      for (const x of [-1.55, 1.55]) {
        addAvatarMesh(
          root,
          new THREE.CylinderGeometry(0.34, 0.44, 2.8, 10),
          metalMaterial,
          new THREE.Vector3(x, place.height + 2.2, -0.7)
        );
        addAvatarMesh(
          root,
          new THREE.CylinderGeometry(0.48, 0.48, 0.18, 10),
          hazardMaterial,
          new THREE.Vector3(x, place.height + 3.65, -0.7)
        );
      }
      for (const x of [-1.6, 0, 1.6]) {
        frontWallMeshes.push(addAvatarMesh(
          root,
          new THREE.BoxGeometry(0.84, 0.72, 0.14),
          windowMaterial,
          new THREE.Vector3(x, 2.5, 1.97)
        ));
      }
    } else {
      for (const side of [-1, 1]) {
        frontWallMeshes.push(addAvatarMesh(
          root,
          new THREE.BoxGeometry(1.05, 0.92, 0.12),
          windowMaterial,
          new THREE.Vector3(side * 1.55, Math.min(place.height - 1, 2.45), 1.96)
        ));
      }
    }
  }
  furnishTownPlace(root, place, interiorMaterials);
  if (place.category !== 'construction') {
    for (const side of [-1, 1]) {
      frontWallMeshes.push(addAvatarMesh(
        root,
        new THREE.BoxGeometry(0.1, 2.4, 0.12),
        trimMaterial,
        new THREE.Vector3(side * 0.92, 1.48, 1.96)
      ));
    }
  }
  for (const side of [-1, 1]) {
    if (place.category === 'government' || place.category === 'court') {
      addAvatarMesh(
        root,
        new THREE.CylinderGeometry(0.16, 0.2, place.height - 0.3, 8),
        trimMaterial,
        new THREE.Vector3(side * 2.05, (place.height - 0.3) / 2, 2.12)
      );
    }
  }
  const sign = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createTownPlaceLabel(place.name),
      transparent: true,
      depthWrite: false,
    })
  );
  sign.position.set(0, place.height + 1.55, 0);
  sign.scale.set(5.8, 1.3, 1);
  root.add(sign);
  scene.add(root);
  return { root, label: sign, place, roofMeshes, frontWallMeshes };
}

for (const place of TOWN_PLACES) {
  const visual = createTownPlace(place);
  townPlaceVisuals.set(place.id, visual);
}

const farmPlace = TOWN_PLACES.find((place) => place.id === 'hearthlight-farm');
if (!farmPlace) throw new Error('The farm destination is missing from the town map.');
const farmScene = createFarm(farmPlace.x, farmPlace.z);
scene.add(farmScene.root);

function createAvatar(
  username: string,
  local: boolean,
  role: SimRole | null
): SimAvatar {
  const hash = hashUsername(username);
  const root = new THREE.Group();
  const skinColors = [0xf2c9a5, 0xdca67e, 0xb97c58, 0x8c5a43, 0x684332];
  const hairColors = [0x34251f, 0x171719, 0x6a4328, 0x9a6a37, 0x704d65];
  const shirtColors: Record<SimRole, number> = {
    policeman: 0x385b88,
    criminal: 0x383740,
    entrepreneur: 0x39725d,
    kid: 0xd6814e,
  };
  const pantsColors: Record<SimRole, number> = {
    policeman: 0x293950,
    criminal: 0x292a30,
    entrepreneur: 0x3e4148,
    kid: 0x4c597a,
  };
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: skinColors.at(hash % skinColors.length) ?? 0xf2c9a5,
    roughness: 0.85,
  });
  const hairMaterial = new THREE.MeshStandardMaterial({
    color: hairColors.at((hash >>> 4) % hairColors.length) ?? 0x34251f,
    roughness: 0.9,
  });
  const clothingColor = role
    ? new THREE.Color(shirtColors[role])
    : new THREE.Color().setHSL(((hash >>> 8) % 360) / 360, 0.55, 0.56);
  const shirtMaterial = new THREE.MeshStandardMaterial({
    color: clothingColor,
    roughness: 0.82,
  });
  const pantsMaterial = new THREE.MeshStandardMaterial({
    color: role
      ? pantsColors[role]
      : new THREE.Color().setHSL(((hash >>> 16) % 360) / 360, 0.3, 0.32),
    roughness: 0.9,
  });
  const shoeMaterial = new THREE.MeshStandardMaterial({
    color: 0x292a30,
    roughness: 0.95,
  });
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0xf6eee2 });
  const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x29221e });

  addAvatarMesh(
    root,
    new THREE.CapsuleGeometry(0.34, 0.58, 4, 8),
    shirtMaterial,
    new THREE.Vector3(0, 1.48, 0)
  );
  if (role === 'policeman') {
    addAvatarMesh(
      root,
      new THREE.CircleGeometry(0.13, 6),
      new THREE.MeshBasicMaterial({ color: 0xf3cb73 }),
      new THREE.Vector3(0.19, 1.62, 0.34)
    );
  } else if (role === 'entrepreneur') {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.12, 0.48, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf3cb73, roughness: 0.7 }),
      new THREE.Vector3(0, 1.48, 0.35)
    );
  }
  addAvatarMesh(
    root,
    new THREE.CylinderGeometry(0.11, 0.12, 0.2, 8),
    skinMaterial,
    new THREE.Vector3(0, 2.02, 0)
  );
  addAvatarMesh(
    root,
    new THREE.SphereGeometry(0.34, 16, 12),
    skinMaterial,
    new THREE.Vector3(0, 2.38, 0)
  );
  addAvatarMesh(
    root,
    new THREE.SphereGeometry(0.35, 16, 10),
    hairMaterial,
    new THREE.Vector3(0, 2.53, -0.035),
    new THREE.Vector3(1.02, 0.68, 0.98)
  );
  if (role === 'policeman') {
    addAvatarMesh(
      root,
      new THREE.CylinderGeometry(0.29, 0.35, 0.16, 8),
      shirtMaterial,
      new THREE.Vector3(0, 2.77, -0.01)
    );
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.64, 0.07, 0.42),
      shirtMaterial,
      new THREE.Vector3(0, 2.75, 0.08)
    );
  }

  const eyeGeometry = new THREE.SphereGeometry(0.055, 8, 8);
  const pupilGeometry = new THREE.SphereGeometry(0.025, 8, 8);
  for (const side of [-1, 1]) {
    addAvatarMesh(
      root,
      eyeGeometry,
      eyeMaterial,
      new THREE.Vector3(side * 0.12, 2.39, 0.3)
    );
    addAvatarMesh(
      root,
      pupilGeometry,
      pupilMaterial,
      new THREE.Vector3(side * 0.12, 2.39, 0.347)
    );
  }

  const arms = [-1, 1].map((side) => {
    const arm = addAvatarMesh(
      root,
      new THREE.CapsuleGeometry(0.12, 0.58, 4, 8),
      shirtMaterial,
      new THREE.Vector3(side * 0.43, 1.5, 0)
    );
    arm.rotation.z = side * -0.08;
    return arm;
  });
  const legs = [-1, 1].map((side) =>
    addAvatarMesh(
      root,
      new THREE.CapsuleGeometry(0.14, 0.48, 4, 8),
      pantsMaterial,
      new THREE.Vector3(side * 0.16, 0.63, 0)
    )
  );
  for (const side of [-1, 1]) {
    addAvatarMesh(
      root,
      new THREE.BoxGeometry(0.28, 0.15, 0.42),
      shoeMaterial,
      new THREE.Vector3(side * 0.16, 0.17, 0.06)
    );
  }

  addAvatarMesh(
    root,
    new THREE.RingGeometry(0.48, 0.61, 32),
    new THREE.MeshBasicMaterial({
      color: local ? 0xffc56e : 0x89d7d0,
      transparent: true,
      opacity: local ? 0.9 : 0.48,
      side: THREE.DoubleSide,
    }),
    new THREE.Vector3(0, 0.035, 0)
  );

  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createNameTexture(username, false, role),
      transparent: true,
      depthWrite: false,
    })
  );
  label.position.set(0, 3.25, 0);
  label.scale.set(3.2, 1.1, 1);
  root.add(label);
  root.position.set(0, -12.35, 0);
  root.scale.setScalar(1.25);
  scene.add(root);

  return {
    root,
    label,
    arms,
    legs,
    targetX: 0,
    targetZ: 0,
    targetRotation: 0,
    watchingSunset: false,
    local,
    role,
    vehicles: [],
    ridingIn: null,
  };
}

function disposeAvatar(avatar: SimAvatar): void {
  avatar.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    if (Array.isArray(object.material)) {
      object.material.forEach((material) => material.dispose());
    } else {
      object.material.dispose();
    }
  });
  avatar.label.material.map?.dispose();
  avatar.label.material.dispose();
  scene.remove(avatar.root);
}

const avatars = new Map<string, SimAvatar>();
const vehicleVisuals = new Map<string, VehicleVisual>();
const houses = new Map<string, HouseVisual>();
const worldXLimit = TOWN_WORLD_X_LIMIT;
const worldZMinimum = TOWN_WORLD_Z_MIN;
const worldZMaximum = TOWN_WORLD_Z_MAX;
const movementKeys = new Set<string>();
const joystickMovement = { x: 0, z: 0 };
let activeJoystickPointer: number | null = null;
const houseWallBounds = [
  { x: 0, z: -1.33, halfWidth: 1.6, halfDepth: 0.08 },
  { x: -1.53, z: 0, halfWidth: 0.08, halfDepth: 1.4 },
  { x: 1.53, z: 0, halfWidth: 0.08, halfDepth: 1.4 },
  { x: -1.3, z: 1.33, halfWidth: 0.3, halfDepth: 0.08 },
  { x: 1.3, z: 1.33, halfWidth: 0.3, halfDepth: 0.08 },
];
let selfUsername: string | undefined;
let localX = 0;
let localZ = 0;
let localVehicles: SimVehicle[] = [];
let localRide: SimVehicleRide | null = null;
let localInteriorPlaceId: string | null = null;
let localRotationY = 0;
let localStateInitialized = false;
let localHouseAssigned = false;
let localRole: SimRole | null = null;
let rolePickerOpen = true;
let roleSaving = false;
let roleProfileLoaded = false;
let homeSpawnPending = false;
let localWatchingSunset = false;
let positionRevision = 0;
let positionDirty = false;
let positionRequestInProgress = false;
let lastPositionRequestAt = 0;
let nextPositionRetryAt = 0;
let playersRequestInProgress = false;
let profileRequestInProgress = false;
let townPresenceUnavailable = false;
let profileLoadFailed = false;

function overlapsExpandedBox(
  x: number,
  z: number,
  centerX: number,
  centerZ: number,
  halfWidth: number,
  halfDepth: number
): boolean {
  return (
    Math.abs(x - centerX) < halfWidth + SIM_COLLISION_RADIUS &&
    Math.abs(z - centerZ) < halfDepth + SIM_COLLISION_RADIUS
  );
}

function isBlockedByHouse(x: number, z: number, house: HouseVisual): boolean {
  const houseX = house.root.position.x;
  const houseZ = house.root.position.z;
  const cosine = Math.cos(house.root.rotation.y);
  const sine = Math.sin(house.root.rotation.y);
  const scale = house.root.scale.x;
  return houseWallBounds.some((wall) =>
    overlapsExpandedBox(
      x,
      z,
      houseX + (wall.x * cosine + wall.z * sine) * scale,
      houseZ + (-wall.x * sine + wall.z * cosine) * scale,
      wall.halfWidth * scale,
      wall.halfDepth * scale
    )
  );
}

function isInsideTownPlace(x: number, z: number, place: TownPlace): boolean {
  return isTownPlaceInteriorPosition(x, z, place);
}

function shouldCutAwayTownPlace(
  x: number,
  z: number,
  place: TownPlace
): boolean {
  const scale = (place.footprintScale ?? 1) * TOWN_BUILDING_SIZE_SCALE;
  const zOffset = z - place.z;
  return (
    isInsideTownPlace(x, z, place) ||
    (Math.abs(x - place.x) < 0.5 * scale &&
      zOffset > (TOWN_BUILDING_HALF_DEPTH - 0.6) * scale &&
      zOffset <
        TOWN_BUILDING_HALF_DEPTH * scale + SIM_COLLISION_RADIUS + 1)
  );
}

function isInTownPlaceDoorway(x: number, z: number, place: TownPlace): boolean {
  return isTownPlaceDoorwayPosition(x, z, place);
}

function getTownPlaceAtInteriorPosition(
  x: number,
  z: number
): TownPlace | undefined {
  return TOWN_PLACES.find(
    (place) =>
      isInsideTownPlace(x, z, place) || isInTownPlaceDoorway(x, z, place)
  );
}

function isBlockedPosition(x: number, z: number): boolean {
  const activeInterior = TOWN_PLACES.find(
    (place) => place.id === localInteriorPlaceId
  );
  const walkingInside =
    activeInterior !== undefined &&
    (isInsideTownPlace(x, z, activeInterior) ||
      isInTownPlaceDoorway(x, z, activeInterior));
  return (
    (isTownBuildingBlocked(x, z) && !walkingInside) ||
    Array.from(houses.values()).some((house) => isBlockedByHouse(x, z, house))
  );
}

function getVehicleVisualKey(username: string, itemId: string): string {
  return `${username.toLowerCase()}:${itemId}`;
}

function getVehicleFootprints(
  ignoredKey?: string
): Array<{ x: number; z: number; length: number; width: number }> {
  const vehicles = townEnvironment.trafficVehicles.map((vehicle) => ({
    x: vehicle.root.position.x,
    z: vehicle.root.position.z,
    length: vehicle.length,
    width: vehicle.width,
  }));
  for (const [username, avatar] of avatars) {
    const playerVehicles = avatar.local ? localVehicles : avatar.vehicles;
    for (const vehicle of playerVehicles) {
      if (getVehicleVisualKey(username, vehicle.itemId) === ignoredKey) continue;
      vehicles.push({
        x: vehicle.x,
        z: vehicle.z,
        length: 3.8,
        width: 1.8,
      });
    }
  }
  return vehicles;
}

function isVehicleBlocked(x: number, z: number, ignoredKey?: string): boolean {
  return isTownVehicleBlocked(x, z, getVehicleFootprints(ignoredKey));
}

function hasClearMovementPath(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  ignoredVehicleKey?: string
): boolean {
  const distance = Math.hypot(endX - startX, endZ - startZ);
  const steps = Math.max(1, Math.ceil(distance / 0.18));
  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    if (
      isBlockedPosition(
        THREE.MathUtils.lerp(startX, endX, progress),
        THREE.MathUtils.lerp(startZ, endZ, progress)
      ) ||
      isVehicleBlocked(
        THREE.MathUtils.lerp(startX, endX, progress),
        THREE.MathUtils.lerp(startZ, endZ, progress),
        ignoredVehicleKey
      )
    ) {
      return false;
    }
  }
  return true;
}

function updateRoleUI(): void {
  roleSelection.hidden = !rolePickerOpen;
  roleStatus.hidden = localRole === null || rolePickerOpen;
  roleName.textContent = localRole ? `Role: ${getRoleLabel(localRole)}` : '';
  roleOptionButtons.forEach((button) => {
    button.disabled =
      roleSaving ||
      localRole !== null ||
      (!roleProfileLoaded && !profileLoadFailed);
    button.setAttribute('aria-pressed', String(button.dataset.role === localRole));
  });
}

function updateWalletUI(wallet: SimWallet | null): void {
  if (!wallet) {
    walletBalance.textContent = 'Choose a role';
    walletAllowance.textContent = 'Your starting balance appears here';
    return;
  }

  walletBalance.textContent = `$${wallet.balance.toLocaleString('en-US')}`;
  walletAllowance.textContent = wallet.dailyAllowance > 0
    ? `+$${wallet.dailyAllowance.toLocaleString('en-US')} daily · +$${wallet.monthlyAllowance.toLocaleString('en-US')} monthly`
    : 'No automatic allowance';
}

let townAccount: TownAccountState | null = null;
let selectedTownPlace: TownPlace | null = null;
let cityMapPlayerMarker: SVGGElement | null = null;
let homeWorkSelected = false;
let townTasksSelected = false;
type TownView = 'places' | 'map' | 'tasks';
let townActionInProgress = false;

function formatDollars(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

function updateTownWallet(): void {
  if (!townAccount) return;
  walletBalance.textContent = formatDollars(townAccount.balance);
  if (localRole === 'kid') {
    walletAllowance.textContent = '+$1,000 daily · +$100,000 every 30 game days';
  } else {
    walletAllowance.textContent = 'Earn dollars through town jobs';
  }
}

function getNearbyTownPlace(): TownPlace | undefined {
  return TOWN_PLACES.find((place) => {
    const scale =
      (place.footprintScale ?? 1) * TOWN_BUILDING_SIZE_SCALE;
    const entranceZ = place.z + 1.93 * scale;
    return (
      !isInsideTownPlace(localX, localZ, place) &&
      Math.hypot(localX - place.x, localZ - entranceZ) <= 5
    );
  });
}

function enterTownPlace(place: TownPlace): void {
  localX = place.x;
  localZ = place.z + 0.2;
  localInteriorPlaceId = place.id;
  localRotationY = 0;
  localStateInitialized = true;
  markPositionDirty();
  updateInteriorStatus();
  townPanel.hidden = true;
  townToggle.setAttribute('aria-expanded', 'false');
}

function leaveTownPlace(): void {
  const place = TOWN_PLACES.find(
    (candidate) => candidate.id === localInteriorPlaceId
  );
  if (!place) return;
  const scale = (place.footprintScale ?? 1) * TOWN_BUILDING_SIZE_SCALE;
  localX = place.x;
  localZ =
    place.z +
    (TOWN_BUILDING_HALF_DEPTH + SIM_COLLISION_RADIUS + 0.3) * scale;
  localInteriorPlaceId = null;
  localRotationY = 0;
  markPositionDirty();
  updateInteriorStatus();
}

function updateInteriorStatus(): void {
  const place = TOWN_PLACES.find(
    (candidate) => candidate.id === localInteriorPlaceId
  );
  interiorStatus.hidden = place === undefined;
  if (!place) {
    interiorStatus.textContent = '';
    return;
  }
  const task = TOWN_JOBS.find((job) => job.placeId === place.id);
  const details = task
    ? `Task here: ${task.title}.`
    : 'Check Town tasks for more work opportunities.';
  interiorStatus.textContent = `You walked into ${place.name}. ${details} Tap Leave building to exit.`;
}

function getLocalDrivenVehicle(): SimVehicle | undefined {
  return localVehicles.find((vehicle) => vehicle.entered);
}

function findNearbyOwnedVehicle(): SimVehicle | undefined {
  return localVehicles
    .filter((vehicle) => !vehicle.entered)
    .map((vehicle) => ({
      vehicle,
      distance: Math.hypot(vehicle.x - localX, vehicle.z - localZ),
    }))
    .filter(({ distance }) => distance <= 5)
    .sort((left, right) => left.distance - right.distance)
    .at(0)?.vehicle;
}

function findNearbyFriendVehicle():
  | { ownerUsername: string; vehicle: SimVehicle }
  | undefined {
  for (const [ownerUsername, avatar] of avatars) {
    if (avatar.local) continue;
    const vehicle = avatar.vehicles.find(
      (candidate) =>
        candidate.entered &&
        Math.hypot(candidate.x - localX, candidate.z - localZ) <= 5.5
    );
    if (vehicle) return { ownerUsername, vehicle };
  }
  return undefined;
}

function findVehicleParkingSpot(slot: number): { x: number; z: number } | undefined {
  const directions = [
    { x: 1, z: 0 },
    { x: 0, z: 1 },
    { x: -1, z: 0 },
    { x: 0, z: -1 },
    { x: 0.7, z: 0.7 },
    { x: -0.7, z: 0.7 },
    { x: -0.7, z: -0.7 },
    { x: 0.7, z: -0.7 },
  ];
  for (const radius of [5, 8, 11, 14, 17]) {
    for (let offset = 0; offset < directions.length; offset += 1) {
      const direction = directions[(offset + slot) % directions.length];
      if (!direction) continue;
      const x = localX + direction.x * radius;
      const z = localZ + direction.z * radius;
      if (
        x < -worldXLimit ||
        x > worldXLimit ||
        z < worldZMinimum ||
        z > worldZMaximum ||
        isTownBuildingBlocked(x, z) ||
        Array.from(houses.values()).some((house) => isBlockedByHouse(x, z, house)) ||
        isVehicleBlocked(x, z)
      ) {
        continue;
      }
      return { x, z };
    }
  }
  return undefined;
}

function syncOwnedVehicles(): boolean {
  if (!townAccount || !selfUsername || !localStateInitialized) return true;
  const ownedVehicleIds = townAccount.ownedItems.filter((itemId) =>
    TOWN_ITEMS.some((item) => item.id === itemId && item.category === 'vehicle')
  );
  const missingVehicles = ownedVehicleIds.filter(
    (itemId) => !localVehicles.some((vehicle) => vehicle.itemId === itemId)
  );
  let addedVehicle = false;
  for (const [index, itemId] of missingVehicles.entries()) {
    const spot = findVehicleParkingSpot(index);
    if (!spot) return false;
    localVehicles = [
      ...localVehicles,
      {
        itemId,
        x: spot.x,
        z: spot.z,
        rotationY: 0,
        entered: false,
      },
    ];
    addedVehicle = true;
  }
  if (addedVehicle) markPositionDirty();
  return true;
}

function findVehicleExitPosition(
  vehicle: SimVehicle,
  ignoredVehicleKey: string
): { x: number; z: number } | undefined {
  for (let index = 0; index < 8; index += 1) {
    const angle = (index * Math.PI) / 4;
    const x = vehicle.x + Math.cos(angle) * 3.2;
    const z = vehicle.z + Math.sin(angle) * 3.2;
    if (
      x < -worldXLimit ||
      x > worldXLimit ||
      z < worldZMinimum ||
      z > worldZMaximum ||
      isTownBuildingBlocked(x, z) ||
      Array.from(houses.values()).some((house) => isBlockedByHouse(x, z, house)) ||
      isVehicleBlocked(x, z, ignoredVehicleKey)
    ) {
      continue;
    }
    return { x, z };
  }
  return undefined;
}

function enterOwnedVehicle(vehicle: SimVehicle): void {
  localVehicles = localVehicles.map((candidate) =>
    candidate.itemId === vehicle.itemId
      ? { ...candidate, entered: true }
      : { ...candidate, entered: false }
  );
  localRide = null;
  localX = vehicle.x;
  localZ = vehicle.z;
  localRotationY = vehicle.rotationY;
  localInteriorPlaceId = null;
  markPositionDirty();
  updateInteriorStatus();
}

function exitOwnedVehicle(): void {
  const vehicle = getLocalDrivenVehicle();
  if (!vehicle || !selfUsername) return;
  const key = getVehicleVisualKey(selfUsername, vehicle.itemId);
  const exitPosition = findVehicleExitPosition(vehicle, key);
  if (!exitPosition) {
    simStatus.textContent = 'There is no safe space beside the car to get out.';
    return;
  }
  localVehicles = localVehicles.map((candidate) =>
    candidate.itemId === vehicle.itemId
      ? { ...candidate, entered: false }
      : candidate
  );
  localX = exitPosition.x;
  localZ = exitPosition.z;
  localRotationY = vehicle.rotationY;
  markPositionDirty();
}

function rideWithFriend(
  ownerUsername: string,
  vehicle: SimVehicle
): void {
  localRide = { ownerUsername, vehicleId: vehicle.itemId };
  localX = vehicle.x;
  localZ = vehicle.z;
  localRotationY = vehicle.rotationY;
  localInteriorPlaceId = null;
  markPositionDirty();
}

function leaveFriendVehicle(): void {
  if (!localRide) return;
  const ownerAvatar = avatars.get(localRide.ownerUsername);
  const vehicle = ownerAvatar?.vehicles.find(
    (candidate) =>
      candidate.itemId === localRide?.vehicleId && candidate.entered
  );
  if (!vehicle) {
    localRide = null;
    markPositionDirty();
    return;
  }
  const key = getVehicleVisualKey(localRide.ownerUsername, vehicle.itemId);
  const exitPosition = findVehicleExitPosition(vehicle, key);
  if (!exitPosition) {
    simStatus.textContent = 'There is no safe space beside the car to leave.';
    return;
  }
  localRide = null;
  localX = exitPosition.x;
  localZ = exitPosition.z;
  localRotationY = vehicle.rotationY;
  markPositionDirty();
}

function updateEnterBuildingButton(): void {
  if (localRide) {
    const visible = canUseMovementControls();
    enterBuildingButton.hidden = !visible;
    enterBuildingButton.textContent = 'Leave car';
    enterBuildingButton.setAttribute('aria-label', "Leave your friend's car");
    return;
  }
  const drivenVehicle = getLocalDrivenVehicle();
  if (drivenVehicle) {
    const visible = canUseMovementControls();
    enterBuildingButton.hidden = !visible;
    enterBuildingButton.textContent = 'Exit car';
    enterBuildingButton.setAttribute('aria-label', 'Exit your car');
    return;
  }
  if (localInteriorPlaceId) {
    const place = TOWN_PLACES.find(
      (candidate) => candidate.id === localInteriorPlaceId
    );
    const visible = place !== undefined && canUseMovementControls();
    enterBuildingButton.hidden = !visible;
    enterBuildingButton.textContent = 'Leave building';
    enterBuildingButton.setAttribute(
      'aria-label',
      place ? `Leave ${place.name}` : 'Leave building'
    );
    return;
  }
  const ownedVehicle = findNearbyOwnedVehicle();
  if (ownedVehicle) {
    const visible = canUseMovementControls();
    enterBuildingButton.hidden = !visible;
    enterBuildingButton.textContent = 'Enter your car';
    enterBuildingButton.setAttribute('aria-label', 'Enter your personal car');
    return;
  }
  const friendVehicle = findNearbyFriendVehicle();
  if (friendVehicle) {
    const visible = canUseMovementControls();
    enterBuildingButton.hidden = !visible;
    enterBuildingButton.textContent = `Ride with ${friendVehicle.ownerUsername}`;
    enterBuildingButton.setAttribute(
      'aria-label',
      `Ride in ${friendVehicle.ownerUsername}'s car`
    );
    return;
  }
  const place = getNearbyTownPlace();
  const visible = place !== undefined && canUseMovementControls();
  enterBuildingButton.hidden = !visible;
  if (place) {
    enterBuildingButton.textContent = 'Enter this building';
    enterBuildingButton.setAttribute('aria-label', `Enter ${place.name}`);
  }
}

function updateVehicleRadioUI(): void {
  const inVehicle = localRide !== null || getLocalDrivenVehicle() !== undefined;
  vehicleRadioPanel.hidden = !inVehicle;
  if (!inVehicle && vehicleRadio.playing) vehicleRadio.toggle();
  radioToggleButton.textContent = vehicleRadio.playing
    ? `Radio: ${vehicleRadio.trackName}`
    : 'Radio: Off';
  radioToggleButton.setAttribute(
    'aria-pressed',
    String(vehicleRadio.playing)
  );
  radioNextButton.textContent = `Next: ${vehicleRadio.nextTrackName}`;
}

function createTownButton(
  label: string,
  endpoint: '/action' | '/work',
  body: Record<string, unknown>
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'town-action-button';
  button.textContent = label;
  button.disabled = townActionInProgress || !townAccount;
  button.addEventListener('click', () =>
    void performTownAction(button, endpoint, {
      ...body,
      placeId:
        typeof body.placeId === 'string'
          ? body.placeId
          : selectedTownPlace?.id,
    })
  );
  return button;
}

function addTownSection(title: string): HTMLDivElement {
  const section = document.createElement('div');
  section.className = 'town-action-list';
  const heading = document.createElement('h4');
  heading.textContent = title;
  townDetail.append(heading, section);
  return section;
}

function addTownText(parent: HTMLElement, text: string): void {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  parent.append(paragraph);
}

function renderTownPlace(place: TownPlace): void {
  homeWorkSelected = false;
  townTasksSelected = false;
  selectedTownPlace = place;
  for (const button of townDirectory.querySelectorAll<HTMLButtonElement>(
    '.town-place-button'
  )) {
    button.setAttribute('aria-current', String(button.dataset.placeId === place.id));
  }

  townDetail.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = place.name;
  townDetail.append(heading);
  addTownText(townDetail, place.description);

  const visitButton = document.createElement('button');
  visitButton.type = 'button';
  visitButton.className = 'town-action-button';
  visitButton.textContent = 'Enter this building';
  visitButton.addEventListener('click', () => enterTownPlace(place));
  townDetail.append(visitButton);

  if (place.category === 'bank') {
    addTownText(
      townDetail,
      `Savings balance: ${formatDollars(townAccount?.savings ?? 0)}. Deposits are secure and have no game interest.`
    );
    const deposits = addTownSection('Deposit into savings');
    const withdrawals = addTownSection('Withdraw to wallet');
    for (const amount of [10_000, 50_000, 100_000]) {
      deposits.append(
        createTownButton(
          `Deposit ${formatDollars(amount)}`,
          '/action',
          { type: 'deposit', amount }
        )
      );
      withdrawals.append(
        createTownButton(
          `Withdraw ${formatDollars(amount)}`,
          '/action',
          { type: 'withdraw', amount }
        )
      );
    }
  } else if (place.category === 'loan-office') {
    addTownText(
      townDetail,
      `Current loan balance: ${formatDollars(townAccount?.loanBalance ?? 0)}. One loan at a time; borrow $250,000 and repay $300,000.`
    );
    const actions = addTownSection('Loan services');
    actions.append(
      createTownButton('Apply for $250,000', '/action', {
        type: 'request-loan',
      }),
      createTownButton('Repay current loan', '/action', { type: 'repay-loan' })
    );
  } else if (
    place.category === 'land-market' ||
    place.category === 'car-dealer' ||
    place.category === 'fresh-market' ||
    place.category === 'shopping-mall' ||
    place.category === 'utilities'
  ) {
    const categories =
      place.category === 'land-market'
        ? ['land']
        : place.category === 'car-dealer'
          ? ['vehicle']
          : place.category === 'fresh-market'
            ? ['food']
            : place.category === 'shopping-mall'
              ? ['clothing', 'household']
              : ['home-power'];
    const products = TOWN_ITEMS.filter((item) =>
      categories.includes(item.category)
    );
    const section = addTownSection(
      place.category === 'fresh-market'
        ? 'Fresh food'
        : place.category === 'shopping-mall'
          ? 'Clothing and home goods'
          : 'Available to buy'
    );
    for (const item of products) {
      const ownedCount =
        townAccount?.ownedItems.filter((ownedItem) => ownedItem === item.id)
          .length ?? 0;
      const repeatable = isTownItemRepeatable(item);
      const alreadyOwned = ownedCount > 0;
      section.append(
        createTownButton(
          repeatable
            ? `${item.name} · ${formatDollars(item.price)} · Owned: ${ownedCount}`
            : `${alreadyOwned ? 'Owned' : item.name} · ${formatDollars(item.price)}`,
          '/action',
          { type: 'purchase', itemId: item.id }
        )
      );
      if (alreadyOwned && !repeatable) {
        const lastButton = section.lastElementChild;
        if (lastButton instanceof HTMLButtonElement) lastButton.disabled = true;
      }
      addTownText(townDetail, item.description);
    }
  } else if (place.category === 'investment-office') {
    addTownText(
      townDetail,
      'These are fictional, virtual-only game investments. Each is a fixed-return offer that matures after 30 accelerated game days.'
    );
    const section = addTownSection('Community funds');
    for (const investment of TOWN_INVESTMENTS) {
      const active = townAccount?.investments.some(
        (holding) => holding.investmentId === investment.id
      );
      const estimatedPayout =
        investment.minimum +
        Math.floor((investment.minimum * investment.returnPercent) / 100);
      section.append(
        createTownButton(
          `${active ? 'Active' : 'Invest'} · ${investment.name} · ${formatDollars(investment.minimum)}`,
          '/action',
          { type: 'invest', investmentId: investment.id }
        )
      );
      if (active) {
        const lastButton = section.lastElementChild;
        if (lastButton instanceof HTMLButtonElement) lastButton.disabled = true;
      }
      addTownText(
        townDetail,
        `${investment.description} Fixed game payout: ${formatDollars(estimatedPayout)}.`
      );
    }
    if (townAccount && townAccount.investments.length > 0) {
      addTownText(
        townDetail,
        `Active investments: ${townAccount.investments
          .map(
            (holding) =>
              `${holding.investmentId} matures on game day ${holding.maturesAtGameDay}`
          )
          .join('; ')}.`
      );
    }
  } else if (
    place.category === 'company' ||
    place.category === 'hackathon' ||
    place.category === 'industry' ||
    place.category === 'construction'
  ) {
    const jobs = TOWN_JOBS.filter((job) => job.placeId === place.id);
    if (jobs.length > 0) {
      const section = addTownSection('Work and earn');
      for (const job of jobs) {
        section.append(
          createTownButton(
            `${job.title} · ${formatDollars(job.reward)}`,
            '/work',
            { jobId: job.id }
          )
        );
      }
      addTownText(townDetail, 'One paid shift is available each minute.');
    } else {
      addTownText(townDetail, 'More work opportunities are coming soon.');
    }
  } else if (place.category === 'school' || place.id === 'town-library') {
    addTownText(
      townDetail,
      `Learn HTML, CSS, JavaScript, Java, C#, Python, SQL, and TypeScript with short examples and knowledge checks. Complete each class once to earn a certificate and ${formatDollars(TECH_CLASS_REWARD)}.`
    );
    const section = addTownSection('Programming classes');
    for (const course of TOWN_TECH_COURSES) {
      for (const lesson of course.lessons) {
        const milestone = `tech-class-${lesson.id}`;
        const completed = townAccount?.milestones.includes(milestone) ?? false;
        const details = document.createElement('details');
        details.className = 'tech-course';
        details.open = course.id === 'html' && !completed;
        const summary = document.createElement('summary');
        summary.textContent = `${course.language} · ${lesson.title}${completed ? ' · Certificate earned' : ''}`;
        details.append(summary);

        const objective = document.createElement('p');
        objective.textContent = `${course.description} ${lesson.objective}`;
        details.append(objective);

        const example = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = lesson.example;
        example.append(code);
        details.append(example);

        const question = document.createElement('p');
        question.className = 'tech-question';
        question.textContent = lesson.question;
        details.append(question);

        const answers = document.createElement('div');
        answers.className = 'tech-answers';
        const feedback = document.createElement('p');
        feedback.className = 'tech-feedback';
        feedback.setAttribute('role', 'status');
        feedback.setAttribute('aria-live', 'polite');
        if (completed) {
          feedback.textContent = `Class complete. ${lesson.explanation}`;
        }

        for (const choice of lesson.choices) {
          const answer = document.createElement('button');
          answer.type = 'button';
          answer.className = 'tech-answer-button';
          answer.textContent = choice.label;
          answer.disabled = completed || !townAccount;
          answer.addEventListener('click', () => {
            if (choice.id !== lesson.answerId) {
              feedback.textContent = `Not quite. ${lesson.explanation}`;
              return;
            }
            feedback.textContent = `Correct. ${lesson.explanation}`;
            void performTownAction(answer, '/action', {
              type: 'study',
              placeId: place.id,
              courseId: course.id,
              lessonId: lesson.id,
              answerId: choice.id,
            });
          });
          answers.append(answer);
        }
        details.append(answers, feedback);
        section.append(details);
      }
    }
    const communityJobs = TOWN_JOBS.filter((job) => job.placeId === place.id);
    if (communityJobs.length > 0) {
      const jobsSection = addTownSection('Community work');
      for (const job of communityJobs) {
        jobsSection.append(
          createTownButton(
            `${job.title} · ${formatDollars(job.reward)}`,
            '/work',
            { jobId: job.id }
          )
        );
      }
    }
  } else if (place.category === 'jail') {
    addTownText(
      townDetail,
      'The jail is a non-lethal, secure facility. Its justice program emphasizes safety, fair hearings, and rehabilitation.'
    );
    const section = addTownSection('Restorative program');
    section.append(
      createTownButton('Help with a rehabilitation project · $1,500', '/action', {
        type: 'rehabilitation',
      })
    );
    if (townAccount?.milestones.includes('restorative-program')) {
      const lastButton = section.lastElementChild;
      if (lastButton instanceof HTMLButtonElement) {
        lastButton.disabled = true;
        lastButton.textContent = 'Community program completed';
      }
    }
  } else if (place.category === 'government') {
    const section = addTownSection('Civic life');
    section.append(
      createTownButton('Attend a town meeting · $2,000', '/action', {
        type: 'civic-meeting',
      })
    );
    if (townAccount?.milestones.includes('town-meeting')) {
      const lastButton = section.lastElementChild;
      if (lastButton instanceof HTMLButtonElement) {
        lastButton.disabled = true;
        lastButton.textContent = 'Town meeting attended';
      }
    }
  } else if (place.category === 'hotel') {
    addTownText(townDetail, 'Book a quiet in-game stay for $2,500, or take a shift with the hotel team.');
    const section = addTownSection('Guest services');
    section.append(
      createTownButton('Check in · $2,500', '/action', {
        type: 'hotel-stay',
      })
    );
  } else if (place.category === 'court') {
    addTownText(
      townDetail,
      'Civic Court and the High Court host hearings, appeals, and community mediation. Outcomes are non-lethal and handled through due process.'
    );
  } else if (place.category === 'estate') {
    addTownText(
      townDetail,
      'Explore the neighborhood, visit residents, and browse new plots at the Land Registry & Market.'
    );
  } else {
    addTownText(
      townDetail,
      'A community destination for friendly events, learning, and meeting other Sims.'
    );
  }
}

function renderTownDirectory(): void {
  townDirectory.replaceChildren();
  for (const place of TOWN_PLACES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'town-place-button';
    button.dataset.placeId = place.id;
    button.textContent = place.name;
    button.addEventListener('click', () => renderTownPlace(place));
    townDirectory.append(button);
  }
  const homeProjects = document.createElement('button');
  homeProjects.type = 'button';
  homeProjects.className = 'town-place-button';
  homeProjects.dataset.placeId = 'home-projects';
  homeProjects.textContent = 'Residential home projects';
  homeProjects.addEventListener('click', renderHomeWorkDirectory);
  townDirectory.append(homeProjects);
  const firstPlace = TOWN_PLACES[0];
  if (firstPlace) renderTownPlace(firstPlace);
}

function renderHomeWorkDirectory(): void {
  homeWorkSelected = true;
  townTasksSelected = false;
  selectedTownPlace = null;
  for (const button of townDirectory.querySelectorAll<HTMLButtonElement>(
    '.town-place-button'
  )) {
    button.setAttribute(
      'aria-current',
      String(button.dataset.placeId === 'home-projects')
    );
  }
  townDetail.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = 'Residential home projects';
  townDetail.append(heading);
  addTownText(
    townDetail,
    'Help with a repair, cleaning, or garden project at any town home. Walk inside a home first, then start a shift here.'
  );
  const section = addTownSection('Work at any home');
  const job = TOWN_JOBS.find((candidate) => candidate.id === 'home-maintenance');
  if (!job) throw new Error('The residential home job is missing.');
  section.append(
    createTownButton(
      `${job.title} · ${formatDollars(job.reward)}`,
      '/work',
      { jobId: job.id, placeId: job.placeId }
    )
  );
}

function isAtTownJobLocation(job: (typeof TOWN_JOBS)[number]): boolean {
  if (job.placeId === 'home-projects') {
    const ownHouse = selfUsername ? houses.get(selfUsername)?.lot : undefined;
    return ownHouse !== undefined &&
      isNearHouse({ x: localX, z: localZ }, ownHouse, HOUSE_WORK_RADIUS);
  }
  const place = TOWN_PLACES.find((candidate) => candidate.id === job.placeId);
  return (
    place !== undefined &&
    Math.hypot(localX - place.x, localZ - (place.z + 4.5)) <= 8
  );
}

function renderTownTasks(): void {
  homeWorkSelected = false;
  townTasksSelected = true;
  selectedTownPlace = null;
  townTasksTitle.textContent = `Today's Town Tasks · Day ${Math.floor(Date.now() / dayLengthMilliseconds) + 1}`;
  townTaskList.replaceChildren();

  const jobs = getDailyTownJobs(Math.floor(Date.now() / dayLengthMilliseconds));
  for (const job of jobs) {
    const place = TOWN_PLACES.find((candidate) => candidate.id === job.placeId);
    const locationName =
      job.placeId === 'home-projects'
        ? 'Any town home'
        : place?.name ?? 'Unknown destination';
    const task = document.createElement('article');
    task.className = 'town-task-card';
    const title = document.createElement('h4');
    title.textContent = job.title;
    const location = document.createElement('p');
    location.textContent = `Location: ${locationName}`;
    const reward = document.createElement('p');
    reward.className = 'town-task-reward';
    reward.textContent = `Reward: ${formatDollars(job.reward)}`;
    const availableHere = isAtTownJobLocation(job);
    const action = createTownButton(
      availableHere ? 'Complete task' : `Travel to ${locationName}`,
      '/work',
      { jobId: job.id, placeId: job.placeId }
    );
    action.disabled = !townAccount || !availableHere || townActionInProgress;
    task.append(title, location, reward, action);
    townTaskList.append(task);
  }
  townStatus.textContent =
    'Complete town tasks at their listed destinations. The task lineup changes each game day.';
}

type CityMapPoint = { x: number; y: number };

function getCityMapPoint(x: number, z: number): CityMapPoint {
  return {
    x: 50 + ((x + TOWN_WORLD_X_LIMIT) / (TOWN_WORLD_X_LIMIT * 2)) * 700,
    y:
      40 +
      ((TOWN_WORLD_Z_MAX - z) / (TOWN_WORLD_Z_MAX - TOWN_WORLD_Z_MIN)) * 1170,
  };
}

function appendCityMapPath(
  pathData: string,
  color: string,
  width: number,
  dashArray?: string
): void {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', pathData);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', color);
  path.setAttribute('stroke-width', String(width));
  path.setAttribute('stroke-linecap', 'round');
  if (dashArray) path.setAttribute('stroke-dasharray', dashArray);
  cityMap.append(path);
}

function setTownView(view: TownView): void {
  townTasksSelected = view === 'tasks';
  townLayout.hidden = view !== 'places';
  townMap.hidden = view !== 'map';
  townTasks.hidden = view !== 'tasks';
  townPlacesTab.setAttribute('aria-selected', String(view === 'places'));
  townMapTab.setAttribute('aria-selected', String(view === 'map'));
  townTasksTab.setAttribute('aria-selected', String(view === 'tasks'));
  if (view === 'map') {
    townStatus.textContent =
      'All destinations are marked. Select a marker to see services and visit it.';
    updateCityMapPlayerMarker();
  } else if (view === 'places') {
    townStatus.textContent = 'Choose a place to see its services and activities.';
  } else {
    renderTownTasks();
  }
}

function openMapPlace(place: TownPlace): void {
  renderTownPlace(place);
  setTownView('places');
  townDirectory
    .querySelector<HTMLButtonElement>(`[data-place-id="${place.id}"]`)
    ?.scrollIntoView({ block: 'nearest' });
}

function createCityMap(): void {
  const background = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'rect'
  );
  background.setAttribute('x', '12');
  background.setAttribute('y', '12');
  background.setAttribute('width', '776');
  background.setAttribute('height', '1226');
  background.setAttribute('rx', '22');
  background.setAttribute('fill', '#718b5b');
  background.setAttribute('stroke', '#c4b995');
  background.setAttribute('stroke-width', '4');
  cityMap.append(background);

  for (let row = 0; row < Math.ceil(TOWN_PLACES.length / 2); row += 1) {
    const streetZ = -8 - row * TOWN_ROW_SPACING;
    const streetY = getCityMapPoint(0, streetZ).y;
    appendCityMapPath(`M 34 ${streetY} H 766`, '#c8bea0', 60);
    appendCityMapPath(`M 34 ${streetY} H 766`, '#4d5552', 44);
  }
  appendCityMapPath('M 400 28 V 1222', '#c8bea0', 60);
  appendCityMapPath('M 400 28 V 1222', '#4d5552', 44);
  appendCityMapPath('M 400 28 V 1222', '#e7d89e', 2, '12 18');

  const park = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const parkPoint = getCityMapPoint(-87, -20);
  park.setAttribute('cx', String(parkPoint.x));
  park.setAttribute('cy', String(parkPoint.y));
  park.setAttribute('r', '24');
  park.setAttribute('fill', '#4e7951');
  park.setAttribute('stroke', '#c1d69b');
  park.setAttribute('stroke-width', '3');
  cityMap.append(park);

  for (const place of TOWN_PLACES) {
    const point = getCityMapPoint(place.x, place.z);
    const marker = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'g'
    );
    marker.setAttribute('class', 'city-map-place');
    marker.setAttribute('role', 'button');
    marker.setAttribute('tabindex', '0');
    marker.setAttribute('aria-label', `Open ${place.name}`);
    marker.setAttribute('transform', `translate(${point.x} ${point.y})`);

    const dot = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'circle'
    );
    dot.setAttribute('r', place.footprintScale ? '14' : '10');
    dot.setAttribute('fill', `#${place.color.toString(16).padStart(6, '0')}`);
    dot.setAttribute('stroke', '#f4f0dc');
    dot.setAttribute('stroke-width', '3');
    marker.append(dot);

    const label = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'text'
    );
    label.setAttribute('x', place.x < 0 ? '16' : '-16');
    label.setAttribute('y', '5');
    label.setAttribute('text-anchor', place.x < 0 ? 'start' : 'end');
    label.setAttribute('fill', '#fff8e6');
    label.setAttribute('stroke', '#26352b');
    label.setAttribute('stroke-width', '4');
    label.setAttribute('stroke-linejoin', 'round');
    label.setAttribute('paint-order', 'stroke');
    label.setAttribute('font-size', '17');
    label.setAttribute('font-weight', '700');
    label.textContent = place.name;
    marker.append(label);

    marker.addEventListener('click', () => openMapPlace(place));
    marker.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openMapPlace(place);
    });
    cityMap.append(marker);
  }

  cityMapPlayerMarker = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'g'
  );
  cityMapPlayerMarker.setAttribute('class', 'city-map-player');
  cityMapPlayerMarker.setAttribute('aria-label', 'Your Sim location');
  const playerGlow = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'circle'
  );
  playerGlow.setAttribute('r', '17');
  playerGlow.setAttribute('fill', '#ffe083');
  playerGlow.setAttribute('opacity', '0.35');
  cityMapPlayerMarker.append(playerGlow);
  const playerDot = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'circle'
  );
  playerDot.setAttribute('r', '8');
  playerDot.setAttribute('fill', '#ffe083');
  playerDot.setAttribute('stroke', '#30291c');
  playerDot.setAttribute('stroke-width', '3');
  cityMapPlayerMarker.append(playerDot);
  const playerLabel = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'text'
  );
  playerLabel.setAttribute('y', '-13');
  playerLabel.setAttribute('text-anchor', 'middle');
  playerLabel.setAttribute('fill', '#fff4c9');
  playerLabel.setAttribute('stroke', '#26352b');
  playerLabel.setAttribute('stroke-width', '4');
  playerLabel.setAttribute('paint-order', 'stroke');
  playerLabel.setAttribute('font-size', '16');
  playerLabel.setAttribute('font-weight', '800');
  playerLabel.textContent = 'YOU';
  cityMapPlayerMarker.append(playerLabel);
  cityMap.append(cityMapPlayerMarker);
}

function updateCityMapPlayerMarker(): void {
  if (!cityMapPlayerMarker) return;
  const point = getCityMapPoint(localX, localZ);
  cityMapPlayerMarker.setAttribute(
    'transform',
    `translate(${point.x} ${point.y})`
  );
}

townPlacesTab.addEventListener('click', () => setTownView('places'));
townMapTab.addEventListener('click', () => setTownView('map'));
townTasksTab.addEventListener('click', () => setTownView('tasks'));

async function loadTownAccount(): Promise<void> {
  try {
    const response = await fetch('/api/economy/state');
    const payload: unknown = await response.json();
    if (!response.ok || !isTownAccountState(payload)) {
      const message =
        isRecord(payload) && typeof payload.message === 'string'
          ? payload.message
          : `Account request failed with status ${response.status}.`;
      throw new Error(message);
    }
    townAccount = payload;
    const vehiclesReady = syncOwnedVehicles();
    updateTownWallet();
    if (townTasksSelected) renderTownTasks();
    else if (homeWorkSelected) renderHomeWorkDirectory();
    else if (selectedTownPlace) renderTownPlace(selectedTownPlace);
    if (!townTasksSelected) {
      townStatus.textContent = vehiclesReady
        ? 'Your account and services are ready.'
        : 'Your car is saved. Move to an open road and reopen the town panel to park it.';
    }
  } catch (error) {
    townStatus.textContent =
      error instanceof Error ? error.message : 'Could not load your town account.';
  }
}

async function performTownAction(
  button: HTMLButtonElement,
  endpoint: '/action' | '/work',
  body: Record<string, unknown>
): Promise<void> {
  if (townActionInProgress) return;
  townActionInProgress = true;
  button.disabled = true;
  try {
    const response = await fetch(`/api/economy${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload: unknown = await response.json();
    if (!response.ok || !isTownActionResponse(payload)) {
      const message =
        isRecord(payload) && typeof payload.message === 'string'
          ? payload.message
          : `Town service failed with status ${response.status}.`;
      throw new Error(message);
    }
    townAccount = payload.state;
    const vehiclesReady = syncOwnedVehicles();
    updateTownWallet();
    townStatus.textContent = vehiclesReady
      ? payload.message
      : `${payload.message} Your car is saved, but there is no safe parking spot nearby.`;
    if (townTasksSelected) renderTownTasks();
    else if (homeWorkSelected) renderHomeWorkDirectory();
    else if (selectedTownPlace) renderTownPlace(selectedTownPlace);
  } catch (error) {
    townStatus.textContent =
      error instanceof Error ? error.message : 'Could not complete this action.';
  } finally {
    townActionInProgress = false;
    if (townTasksSelected) renderTownTasks();
    else if (homeWorkSelected) renderHomeWorkDirectory();
    else if (selectedTownPlace) renderTownPlace(selectedTownPlace);
  }
}

function openTownPanel(): void {
  phonePanel.hidden = true;
  townPanel.hidden = false;
  setTownView('places');
  townToggle.setAttribute('aria-expanded', 'true');
  void loadTownAccount();
}

townToggle.addEventListener('click', () => {
  if (townPanel.hidden) openTownPanel();
  else {
    townPanel.hidden = true;
    townToggle.setAttribute('aria-expanded', 'false');
  }
});
townClose.addEventListener('click', () => {
  townPanel.hidden = true;
  townToggle.setAttribute('aria-expanded', 'false');
});
enterBuildingButton.addEventListener('click', () => {
  if (!canUseMovementControls()) return;
  if (localRide) {
    leaveFriendVehicle();
    return;
  }
  if (getLocalDrivenVehicle()) {
    exitOwnedVehicle();
    return;
  }
  if (localInteriorPlaceId && canUseMovementControls()) {
    leaveTownPlace();
    return;
  }
  const ownedVehicle = findNearbyOwnedVehicle();
  if (ownedVehicle) {
    enterOwnedVehicle(ownedVehicle);
    return;
  }
  const friendVehicle = findNearbyFriendVehicle();
  if (friendVehicle) {
    rideWithFriend(friendVehicle.ownerUsername, friendVehicle.vehicle);
    return;
  }
  const place = getNearbyTownPlace();
  if (place) enterTownPlace(place);
});
radioToggleButton.addEventListener('click', () => {
  if (vehicleRadioPanel.hidden) return;
  const started = vehicleRadio.toggle();
  if (!started && !vehicleRadio.playing) {
    simStatus.textContent = 'Audio is not available in this browser.';
  }
  updateVehicleRadioUI();
});
radioNextButton.addEventListener('click', () => {
  if (vehicleRadioPanel.hidden) return;
  vehicleRadio.nextTrack();
  updateVehicleRadioUI();
});
renderTownDirectory();
createCityMap();

function getGameHour(): number {
  return ((Date.now() % dayLengthMilliseconds) / dayLengthMilliseconds) * 24;
}

function isSunsetViewingTime(hour: number): boolean {
  return hour >= 17.5 && hour <= 18.5;
}

function markPositionDirty(): void {
  positionRevision += 1;
  positionDirty = true;
}

function initializeFallbackLocalState(): void {
  if (!selfUsername || localStateInitialized) return;
  const hash = hashUsername(selfUsername);
  localX = (hash % 1500) / 100 - 7.5;
  localZ = -9 + ((hash >>> 8) % 1200) / 100;
  localInteriorPlaceId = null;
  localRotationY = 0;
  localWatchingSunset = false;
  localStateInitialized = true;
  markPositionDirty();
}

function setLocalWatchingSunset(watching: boolean): void {
  if (localWatchingSunset === watching) return;
  localWatchingSunset = watching;
  const avatar = selfUsername ? avatars.get(selfUsername) : undefined;
  if (avatar) {
    avatar.watchingSunset = watching;
    updateNameLabel(avatar, selfUsername ?? '');
  }
  if (watching && sun.visible) {
    localRotationY = Math.atan2(sun.position.x - localX, sun.position.z - localZ);
  }
  markPositionDirty();
}

function updateWatchButton(hour: number): void {
  const available = isSunsetViewingTime(hour);
  if (!available && localWatchingSunset) setLocalWatchingSunset(false);
  watchButton.hidden = !available;
  watchButton.textContent = localWatchingSunset
    ? 'Stop watching sunset'
    : 'Watch sunset';
  watchButton.setAttribute(
    'aria-pressed',
    String(localWatchingSunset)
  );
}

watchButton.addEventListener('click', () => {
  if (!isSunsetViewingTime(getGameHour())) return;
  setLocalWatchingSunset(!localWatchingSunset);
});

function updateAvatarFromPlayer(
  avatar: SimAvatar,
  player: SimPlayer,
  hour: number
): void {
  const watchingSunset = player.watchingSunset && isSunsetViewingTime(hour);
  if (avatar.watchingSunset !== watchingSunset) {
    avatar.watchingSunset = watchingSunset;
    updateNameLabel(avatar, player.username);
  }
  avatar.targetX = player.x;
  avatar.targetZ = player.z;
  avatar.targetRotation = watchingSunset
    ? Math.atan2(sun.position.x - player.x, sun.position.z - player.z)
    : player.rotationY;
  avatar.vehicles = player.vehicles ?? [];
  avatar.ridingIn = player.ridingIn ?? null;
}

function getVehicleVisual(username: string, vehicle: SimVehicle): VehicleVisual {
  const key = getVehicleVisualKey(username, vehicle.itemId);
  const existing = vehicleVisuals.get(key);
  if (existing) return existing;

  const template = townEnvironment.trafficVehicles.find(
    (candidate) => !candidate.isBus
  );
  if (!template) throw new Error('A car model is unavailable for player vehicles.');
  const root = template.root.clone(true);
  root.position.set(vehicle.x, -12.35, vehicle.z);
  root.rotation.y = vehicle.rotationY;
  scene.add(root);
  const visual = {
    root,
    targetX: vehicle.x,
    targetZ: vehicle.z,
    targetRotation: vehicle.rotationY,
    local: username.toLowerCase() === selfUsername,
  };
  vehicleVisuals.set(key, visual);
  return visual;
}

function updateAvatarVehicleVisuals(
  username: string,
  avatar: SimAvatar,
  deltaSeconds: number
): void {
  const vehicles = avatar.local ? localVehicles : avatar.vehicles;
  const activeKeys = new Set<string>();
  for (const vehicle of vehicles) {
    const key = getVehicleVisualKey(username, vehicle.itemId);
    activeKeys.add(key);
    const visual = getVehicleVisual(username, vehicle);
    visual.targetX = vehicle.x;
    visual.targetZ = vehicle.z;
    visual.targetRotation = vehicle.rotationY;
    const interpolation = visual.local ? 1 : 1 - Math.exp(-deltaSeconds * 9);
    visual.root.position.x = THREE.MathUtils.lerp(
      visual.root.position.x,
      visual.targetX,
      interpolation
    );
    visual.root.position.z = THREE.MathUtils.lerp(
      visual.root.position.z,
      visual.targetZ,
      interpolation
    );
    const turn = Math.atan2(
      Math.sin(visual.targetRotation - visual.root.rotation.y),
      Math.cos(visual.targetRotation - visual.root.rotation.y)
    );
    visual.root.rotation.y += turn * Math.min(1, deltaSeconds * 9);
  }

  for (const [key, visual] of vehicleVisuals) {
    if (!key.startsWith(`${username.toLowerCase()}:`) || activeKeys.has(key)) {
      continue;
    }
    scene.remove(visual.root);
    vehicleVisuals.delete(key);
  }
}

async function refreshPlayers(): Promise<void> {
  if (playersRequestInProgress) return;
  playersRequestInProgress = true;
  try {
    const response = await fetch('/api/sims/players');
    if (!response.ok) {
      throw new Error(`Town request failed with status ${response.status}.`);
    }
    const payload: unknown = await response.json();
    if (!isSimPlayersResponse(payload)) {
      throw new Error('The town returned invalid player data.');
    }
    townPresenceUnavailable = false;

    selfUsername = payload.selfUsername;
    const ownPlayer = payload.players.find(
      (player) => player.username.toLowerCase() === selfUsername
    );
    if (!ownPlayer) throw new Error('Your Sim was not returned by the town.');
    const ownHouse = payload.houses.find(
      (house) => house.owner.toLowerCase() === selfUsername
    );
    if (!ownHouse) throw new Error('Your house assignment was not returned.');
    const firstProfileLoad = !roleProfileLoaded;
    roleProfileLoaded = true;
    profileLoadFailed = false;
    localRole = ownPlayer.role;
    updateWalletUI(payload.wallet);
    if (firstProfileLoad) rolePickerOpen = localRole === null;
    else if (localRole === null) rolePickerOpen = true;
    if (firstProfileLoad) roleMessage.textContent = '';
    updateRoleUI();

    const activeUsernames = new Set<string>();
    const hour = getGameHour();
    for (const player of payload.players) {
      const username = player.username.toLowerCase();
      activeUsernames.add(username);
      const isLocal = username === selfUsername;
      if (isLocal && homeSpawnPending) {
        const homePosition = getHouseWorldPosition(ownHouse.lot);
        localX = homePosition.x;
        localZ = homePosition.z;
        localVehicles = (player.vehicles ?? []).map((vehicle) => ({
          ...vehicle,
          entered: false,
        }));
        localRide = null;
        localInteriorPlaceId = null;
        localRotationY = 0;
        localWatchingSunset = false;
        localStateInitialized = true;
        homeSpawnPending = false;
        markPositionDirty();
      } else if (isLocal && !localStateInitialized) {
        localX = player.x;
        localZ = player.z;
        localVehicles = player.vehicles ?? [];
        localRide = player.ridingIn ?? null;
        localInteriorPlaceId =
          player.interiorPlaceId ??
          getTownPlaceAtInteriorPosition(player.x, player.z)?.id ??
          null;
        localRotationY = player.rotationY;
        localWatchingSunset =
          player.watchingSunset && isSunsetViewingTime(hour);
        localStateInitialized = true;
      }

      let avatar = avatars.get(username);
      if (avatar && avatar.role !== player.role) {
        disposeAvatar(avatar);
        avatars.delete(username);
        avatar = undefined;
      }
      if (!avatar) {
        avatar = createAvatar(username, isLocal, player.role);
        avatars.set(username, avatar);
      }
      if (isLocal) {
        avatar.vehicles = localVehicles;
        avatar.ridingIn = localRide;
        avatar.root.visible =
          localInteriorPlaceId === null &&
          localRide === null &&
          !localVehicles.some((vehicle) => vehicle.entered);
        if (avatar.watchingSunset !== localWatchingSunset) {
          avatar.watchingSunset = localWatchingSunset;
          updateNameLabel(avatar, username);
        }
        avatar.targetX = localX;
        avatar.targetZ = localZ;
        avatar.targetRotation = localRotationY;
      } else {
        updateAvatarFromPlayer(avatar, player, hour);
        avatar.root.visible =
          player.interiorPlaceId == null &&
          player.ridingIn == null &&
          !(player.vehicles ?? []).some((vehicle) => vehicle.entered);
      }
    }

    for (const [username, avatar] of avatars) {
      if (activeUsernames.has(username)) continue;
      disposeAvatar(avatar);
      avatars.delete(username);
      for (const [key, visual] of vehicleVisuals) {
        if (!key.startsWith(`${username}:`)) continue;
        scene.remove(visual.root);
        vehicleVisuals.delete(key);
      }
    }

    if (localRide) {
      const owner = payload.players.find(
        (player) => player.username.toLowerCase() === localRide?.ownerUsername
      );
      const driver = owner?.vehicles?.find(
        (vehicle) => vehicle.itemId === localRide?.vehicleId && vehicle.entered
      );
      if (!driver) {
        localRide = null;
        localX = ownPlayer.x;
        localZ = ownPlayer.z;
        localRotationY = ownPlayer.rotationY;
        markPositionDirty();
        const localAvatar = avatars.get(selfUsername);
        if (localAvatar) {
          localAvatar.ridingIn = null;
          localAvatar.root.visible = localInteriorPlaceId === null;
        }
      } else {
        const moved =
          Math.hypot(driver.x - localX, driver.z - localZ) > 0.05;
        localX = driver.x;
        localZ = driver.z;
        localRotationY = driver.rotationY;
        if (moved) markPositionDirty();
      }
    }

    const activeHouseOwners = new Set<string>();
    for (const house of payload.houses) {
      const owner = house.owner.toLowerCase();
      activeHouseOwners.add(owner);
      const currentHouse = houses.get(owner);
      if (
        currentHouse &&
        currentHouse.lot === house.lot &&
        currentHouse.style === house.style
      ) {
        continue;
      }
      if (currentHouse) disposeHouse(currentHouse);
      houses.set(owner, createHouse(house, owner === selfUsername));
    }
    for (const [owner, house] of houses) {
      if (activeHouseOwners.has(owner)) continue;
      disposeHouse(house);
      houses.delete(owner);
    }

    updateInteriorStatus();
    if (townAccount) syncOwnedVehicles();
    houseStatus.textContent = `Your home is ready · Lot ${ownHouse.lot}`;
    localHouseAssigned = true;
    simStatus.textContent = `${payload.players.length} ${
      payload.players.length === 1 ? 'Sim' : 'Sims'
    } in this town`;
    updateWatchButton(hour);
  } catch (error) {
    townPresenceUnavailable = true;
    if (localRole !== null) initializeFallbackLocalState();
    simStatus.textContent =
      error instanceof Error
        ? `Could not connect to town: ${error.message}`
        : 'Could not connect to town.';
    if (!roleProfileLoaded && !profileLoadFailed) {
      roleMessage.textContent = 'Could not load your profile. Retrying…';
    }

    if (!localHouseAssigned) houseStatus.textContent = 'Could not load your home.';
  } finally {
    playersRequestInProgress = false;
  }
}

async function refreshProfile(): Promise<void> {
  if (profileRequestInProgress || roleProfileLoaded) return;
  profileRequestInProgress = true;
  try {
    const response = await fetch('/api/sims/profile');
    const payload: unknown = await response.json();
    if (!response.ok || !isSimProfileResponse(payload)) {
      const message =
        isRecord(payload) && typeof payload.message === 'string'
          ? payload.message
          : `Profile request failed with status ${response.status}.`;
      throw new Error(message);
    }

    if (!roleProfileLoaded) {
      selfUsername = payload.username.toLowerCase();
      localRole = payload.role;
      roleProfileLoaded = true;
      profileLoadFailed = false;
      rolePickerOpen = localRole === null;
      updateWalletUI(payload.wallet);
      roleMessage.textContent = '';
      updateRoleUI();
    }
  } catch (error) {
    if (!roleProfileLoaded) {
      profileLoadFailed = true;
      roleMessage.textContent =
        error instanceof Error
          ? `Could not load your profile: ${error.message}. Retrying; you can choose a role if you have not selected one yet.`
          : 'Could not load your profile. Retrying; you can choose a role if you have not selected one yet.';
      updateRoleUI();
    }
  } finally {
    profileRequestInProgress = false;
  }
}

const roleOptionButtons = document.querySelectorAll<HTMLButtonElement>(
  '.role-option[data-role]'
);

async function saveRole(role: SimRole): Promise<void> {
  if (roleSaving || localRole !== null) return;
  roleSaving = true;
  roleMessage.textContent = 'Saving your role…';
  roleOptionButtons.forEach((button) => {
    button.disabled = true;
  });

  try {
    const response = await fetch('/api/sims/role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    const responseText = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(responseText);
    } catch {
      if (!response.ok) {
        throw new Error(`Role update failed with status ${response.status}.`);
      }
      throw new Error('The server returned an invalid role response.');
    }

    if (!response.ok) {
      const message =
        isRecord(payload) && typeof payload.message === 'string'
          ? payload.message
          : `request failed with status ${response.status}`;
      throw new Error(message);
    }
    if (!isSimRoleResponse(payload) || payload.role !== role) {
      throw new Error('The server returned an invalid role response.');
    }

    localRole = payload.role;
    roleProfileLoaded = true;
    profileLoadFailed = false;
    homeSpawnPending = true;
    if (townPresenceUnavailable) initializeFallbackLocalState();
    rolePickerOpen = false;
    roleMessage.textContent = '';
    updateRoleUI();
    await refreshPlayers();
  } catch (error) {
    roleMessage.textContent =
      error instanceof Error
        ? `Could not save your role: ${error.message}`
        : 'Could not save your role.';
  } finally {
    roleSaving = false;
    updateRoleUI();
  }
}

for (const button of roleOptionButtons) {
  const role = button.dataset.role;
  if (!isSimRole(role)) continue;
  button.addEventListener('click', () => void saveRole(role));
}

async function saveLocalPosition(): Promise<void> {
  if (
    !selfUsername ||
    !localStateInitialized ||
    !positionDirty ||
    positionRequestInProgress
  ) {
    return;
  }
  positionRequestInProgress = true;
  const savedRevision = positionRevision;
  try {
    const response = await fetch('/api/sims/position', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        x: localX,
        z: localZ,
        rotationY: localRotationY,
        watchingSunset: localWatchingSunset,
        interiorPlaceId: localInteriorPlaceId,
        vehicles: localVehicles,
        ridingIn: localRide,
      }),
    });
    const payload: unknown = await response.json();
    if (!response.ok || !isSimPositionResponse(payload)) {
      const message =
        isRecord(payload) && typeof payload.message === 'string'
          ? payload.message
          : `Position update failed with status ${response.status}.`;
      if (response.status === 409 && localRide) {
        localRide = null;
        const avatar = selfUsername ? avatars.get(selfUsername) : undefined;
        if (avatar) avatar.ridingIn = null;
        markPositionDirty();
        simStatus.textContent = `Ride ended: ${message}`;
        nextPositionRetryAt = Date.now() + 500;
        return;
      }
      throw new Error(message);
    }
    if (savedRevision === positionRevision) positionDirty = false;
    simStatus.textContent = `${avatars.size} ${
      avatars.size === 1 ? 'Sim' : 'Sims'
    } in this town`;
    nextPositionRetryAt = 0;
  } catch (error) {
    simStatus.textContent =
      error instanceof Error
        ? `Could not sync your Sim: ${error.message}`
        : 'Could not sync your Sim.';
    nextPositionRetryAt = Date.now() + 2000;
  } finally {
    positionRequestInProgress = false;
  }
}

function updateLocalMovement(deltaSeconds: number): void {
  if (
    !phonePanel.hidden ||
    !townPanel.hidden ||
    !roleSelection.hidden ||
    localRole === null
  ) {
    movementKeys.clear();
    resetMovementJoystick();
    return;
  }
  if (!selfUsername || !localStateInitialized) return;
  if (localRide) {
    movementKeys.clear();
    resetMovementJoystick();
    return;
  }

  const up = movementKeys.has('w') || movementKeys.has('arrowup');
  const down = movementKeys.has('s') || movementKeys.has('arrowdown');
  const left = movementKeys.has('a') || movementKeys.has('arrowleft');
  const right = movementKeys.has('d') || movementKeys.has('arrowright');
  let moveX = Number(right) - Number(left) + joystickMovement.x;
  let moveZ = Number(down) - Number(up) + joystickMovement.z;
  const magnitude = Math.hypot(moveX, moveZ);
  if (magnitude < 0.08) return;

  const intensity = Math.min(1, magnitude);
  moveX /= magnitude;
  moveZ /= magnitude;
  const drivenVehicle = getLocalDrivenVehicle();
  const speed = (drivenVehicle ? 13 : 5) * deltaSeconds * intensity;
  const nextX = THREE.MathUtils.clamp(localX + moveX * speed, -worldXLimit, worldXLimit);
  const nextZ = THREE.MathUtils.clamp(
    localZ + moveZ * speed,
    worldZMinimum,
    worldZMaximum
  );
  if (nextX === localX && nextZ === localZ) return;
  const ignoredVehicleKey =
    drivenVehicle && selfUsername
      ? getVehicleVisualKey(selfUsername, drivenVehicle.itemId)
      : undefined;
  if (
    !hasClearMovementPath(localX, localZ, nextX, nextZ, ignoredVehicleKey)
  ) {
    return;
  }

  localX = nextX;
  localZ = nextZ;
  if (drivenVehicle) {
    const carRotation = Math.atan2(-moveZ, moveX);
    localVehicles = localVehicles.map((vehicle) =>
      vehicle.itemId === drivenVehicle.itemId
        ? { ...vehicle, x: nextX, z: nextZ, rotationY: carRotation }
        : vehicle
    );
  }
  const activeInterior = TOWN_PLACES.find(
    (place) => place.id === localInteriorPlaceId
  );
  if (
    activeInterior &&
    !isTownPlaceAccessiblePosition(nextX, nextZ, activeInterior)
  ) {
    localInteriorPlaceId = null;
    updateInteriorStatus();
  }
  localRotationY = Math.atan2(moveX, moveZ);
  if (localWatchingSunset) setLocalWatchingSunset(false);
  markPositionDirty();
}

function updateAvatars(deltaSeconds: number): void {
  const now = performance.now();
  for (const house of houses.values()) {
    const isInsideHouse =
      Math.abs(localX - house.root.position.x) < 1.65 * HOUSE_SIZE_SCALE &&
      Math.abs(localZ - house.root.position.z) < 1.45 * HOUSE_SIZE_SCALE;
    house.roof.visible = !isInsideHouse;
  }

  for (const [username, avatar] of avatars) {
    if (avatar.local) {
      avatar.targetX = localX;
      avatar.targetZ = localZ;
      avatar.targetRotation = localWatchingSunset && sun.visible
        ? Math.atan2(sun.position.x - localX, sun.position.z - localZ)
        : localRotationY;
      avatar.vehicles = localVehicles;
      avatar.ridingIn = localRide;
      avatar.root.visible =
        localInteriorPlaceId === null &&
        localRide === null &&
        !localVehicles.some((vehicle) => vehicle.entered);
    }

    const previousX = avatar.root.position.x;
    const previousZ = avatar.root.position.z;
    const interpolation = avatar.local ? 1 : 1 - Math.exp(-deltaSeconds * 9);
    const x = THREE.MathUtils.lerp(previousX, avatar.targetX, interpolation);
    const z = THREE.MathUtils.lerp(previousZ, avatar.targetZ, interpolation);
    const turn = Math.atan2(
      Math.sin(avatar.targetRotation - avatar.root.rotation.y),
      Math.cos(avatar.targetRotation - avatar.root.rotation.y)
    );
    avatar.root.position.x = x;
    avatar.root.position.z = z;
    avatar.root.rotation.y += turn * Math.min(1, deltaSeconds * 9);

    const moving = Math.hypot(x - previousX, z - previousZ) > 0.002;
    const swing = moving ? Math.sin(now * 0.012) * 0.42 : 0;
    const leftArm = avatar.arms[0];
    const rightArm = avatar.arms[1];
    const leftLeg = avatar.legs[0];
    const rightLeg = avatar.legs[1];
    if (leftArm) leftArm.rotation.x = swing;
    if (rightArm) rightArm.rotation.x = -swing;
    if (leftLeg) leftLeg.rotation.x = -swing;
    if (rightLeg) rightLeg.rotation.x = swing;
    avatar.root.position.y = -12.35 + (moving ? Math.abs(swing) * 0.12 : 0);
    avatar.label.position.y = 3.25;
    if (username === selfUsername && localWatchingSunset) {
      avatar.targetRotation = Math.atan2(
        sun.position.x - localX,
        sun.position.z - localZ
      );
    }
    updateAvatarVehicleVisuals(username, avatar, deltaSeconds);
  }

  for (const visual of townPlaceVisuals.values()) {
    const occupied = Array.from(avatars.values()).some((avatar) =>
      shouldCutAwayTownPlace(
        avatar.root.position.x,
        avatar.root.position.z,
        visual.place
      )
    );
    for (const roof of visual.roofMeshes) {
      roof.visible = !occupied;
    }
    for (const wall of visual.frontWallMeshes) {
      wall.visible = !occupied;
    }
  }
}

function updateCamera(deltaSeconds: number): void {
  if (!localStateInitialized) return;
  horizon.position.set(localX, 0, localZ - 45);
  starField.position.set(localX, 0, localZ);
  const desiredPosition = localInteriorPlaceId
    ? new THREE.Vector3(localX, -7.5, localZ + 5.5)
    : new THREE.Vector3(localX, -2.5, localZ + 24);
  camera.position.lerp(desiredPosition, 1 - Math.exp(-deltaSeconds * 5));
  camera.lookAt(
    localX,
    localInteriorPlaceId ? -11.8 : -12,
    localInteriorPlaceId ? localZ - 0.3 : localZ
  );
}

function updateInteriorWorldVisibility(): void {
  const activePlace = TOWN_PLACES.find(
    (place) => place.id === localInteriorPlaceId
  );
  if (!activePlace) {
    if (!savedExteriorVisibility) return;
    for (const [object, wasVisible] of savedExteriorVisibility) {
      object.visible = wasVisible;
    }
    savedExteriorVisibility = null;
    scene.background = exteriorSceneBackground;
    scene.fog = exteriorSceneFog;
    return;
  }

  if (!savedExteriorVisibility) {
    savedExteriorVisibility = new Map();
    scene.background = new THREE.Color(0x30271f);
    scene.fog = new THREE.Fog(0x30271f, 24, 90);
  }
  const building = townPlaceVisuals.get(activePlace.id)?.root;
  const localAvatar = selfUsername
    ? avatars.get(selfUsername)?.root
    : undefined;
  for (const object of scene.children) {
    if (!savedExteriorVisibility.has(object)) {
      savedExteriorVisibility.set(object, object.visible);
    }
    object.visible =
      object === building || object === localAvatar || object === ambientLight;
  }
}

function canUseMovementControls(): boolean {
  return (
    phonePanel.hidden &&
    townPanel.hidden &&
    roleSelection.hidden &&
    localRole !== null
  );
}

function resetMovementJoystick(): void {
  joystickMovement.x = 0;
  joystickMovement.z = 0;
  activeJoystickPointer = null;
  movementJoystick.querySelector<HTMLElement>('.sim-joystick-thumb')?.style.setProperty(
    'transform',
    'translate(0, 0)'
  );
}

function updateMovementJoystick(event: PointerEvent): void {
  const bounds = movementJoystick.getBoundingClientRect();
  const thumb = movementJoystick.querySelector<HTMLElement>('.sim-joystick-thumb');
  if (!thumb) throw new Error('The movement joystick thumb is missing.');
  const maximumOffset = Math.min(bounds.width, bounds.height) / 2 - thumb.offsetWidth / 2;
  const deltaX = event.clientX - (bounds.left + bounds.width / 2);
  const deltaY = event.clientY - (bounds.top + bounds.height / 2);
  const distance = Math.hypot(deltaX, deltaY);
  const scale = distance > maximumOffset ? maximumOffset / distance : 1;
  const offsetX = deltaX * scale;
  const offsetY = deltaY * scale;

  joystickMovement.x = offsetX / maximumOffset;
  joystickMovement.z = offsetY / maximumOffset;
  thumb.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
}

movementJoystick.addEventListener('pointerdown', (event) => {
  if (!canUseMovementControls() || activeJoystickPointer !== null) return;
  event.preventDefault();
  activeJoystickPointer = event.pointerId;
  movementJoystick.setPointerCapture(event.pointerId);
  updateMovementJoystick(event);
});
movementJoystick.addEventListener('pointermove', (event) => {
  if (event.pointerId !== activeJoystickPointer) return;
  if (!canUseMovementControls()) {
    resetMovementJoystick();
    return;
  }
  event.preventDefault();
  updateMovementJoystick(event);
});
function releaseMovementJoystick(event: PointerEvent): void {
  if (event.pointerId === activeJoystickPointer) resetMovementJoystick();
}
movementJoystick.addEventListener('pointerup', releaseMovementJoystick);
movementJoystick.addEventListener('pointercancel', releaseMovementJoystick);
movementJoystick.addEventListener('lostpointercapture', releaseMovementJoystick);

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !townPanel.hidden) {
    townPanel.hidden = true;
    townToggle.setAttribute('aria-expanded', 'false');
    return;
  }
  if (
    phonePanel.hidden &&
    townPanel.hidden &&
    roleSelection.hidden &&
    localRole !== null &&
    !event.repeat
  ) {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
      event.preventDefault();
      movementKeys.add(key);
    }
  }
});
window.addEventListener('keyup', (event) => {
  movementKeys.delete(event.key.toLowerCase());
});
window.addEventListener('blur', () => {
  movementKeys.clear();
  resetMovementJoystick();
});

void refreshProfile();
void refreshPlayers();
window.setInterval(() => void refreshPlayers(), 1500);
window.setInterval(() => {
  if (!roleProfileLoaded) void refreshProfile();
}, 3000);

function updateNearbyNightLights(nightLevel: number): void {
  const isNight = nightLevel > 0.08;
  const nearbyLights = townEnvironment.nightLights
    .map((source) => ({
      source,
      distanceSquared:
        (source.x - localX) ** 2 + (source.z - localZ) ** 2,
    }))
    .filter(
      ({ source, distanceSquared }) =>
        distanceSquared < source.light.distance ** 2
    )
    .sort((left, right) => left.distanceSquared - right.distanceSquared);
  const selectedLights = [
    ...nearbyLights.filter(({ source }) => source.kind === 'street').slice(0, 6),
    ...nearbyLights.filter(({ source }) => source.kind !== 'street').slice(0, 4),
  ];
  const selectedSet = new Set(
    selectedLights.map(({ source }) => source.light)
  );
  const activeLights = new Set([
    ...selectedLights.map(({ source }) => source.light),
    ...nearbyLights
      .filter(({ source }) => !selectedSet.has(source.light))
      .slice(0, Math.max(0, 10 - selectedLights.length))
      .map(({ source }) => source.light),
  ]);

  for (const source of townEnvironment.nightLights) {
    const enabled = isNight && activeLights.has(source.light);
    source.light.visible = enabled;
    source.light.intensity = enabled ? source.intensity * nightLevel : 0;
    if (source.glowMaterial) {
      source.glowMaterial.opacity = enabled ? Math.min(1, nightLevel * 0.9) : 0;
    }
  }
}

function updateTownAmbience(deltaSeconds: number): void {
  for (const vehicle of townEnvironment.trafficVehicles) {
    vehicle.root.position.x += vehicle.direction * vehicle.speed * deltaSeconds;
    if (vehicle.root.position.x > 124) vehicle.root.position.x = -124;
    if (vehicle.root.position.x < -124) vehicle.root.position.x = 124;
  }

  for (const cloud of townEnvironment.clouds) {
    cloud.root.position.x += cloud.speed * deltaSeconds;
    if (cloud.root.position.x > 140) cloud.root.position.x = -140;
    if (cloud.root.position.x < -140) cloud.root.position.x = 140;
  }

  const elapsedSeconds = performance.now() / 1000;
  for (const flock of townEnvironment.birdFlocks) {
    flock.root.position.x += flock.speed * deltaSeconds;
    if (flock.root.position.x > 132) flock.root.position.x = -132;
    if (flock.root.position.x < -132) flock.root.position.x = 132;
    flock.root.position.y = -6.5 + Math.sin(elapsedSeconds + flock.phase) * 0.22;
  }
}

function updateWorld(): void {
  const cycleProgress = (Date.now() % dayLengthMilliseconds) / dayLengthMilliseconds;
  const gameMinutes = cycleProgress * 1440;
  const hour = gameMinutes / 60;
  const hourOfDay = Math.floor(hour);
  const minute = Math.floor(gameMinutes % 60);
  const displayHour = hourOfDay % 12 || 12;
  const period = hourOfDay < 12 ? 'AM' : 'PM';
  gameClock.textContent = `${displayHour}:${String(minute).padStart(2, '0')} ${period}`;

  const duskLevel =
    smoothstep(17.5, 19, hour) * (1 - smoothstep(19, 20, hour));
  const dawnLevel = 1 - smoothstep(5, 6.5, hour);
  const nightLevel = Math.max(duskLevel, dawnLevel);
  const daylight = Math.max(0, Math.sin((Math.PI * (hour - 6)) / 12));

  skyColor.copy(getSkyColor(hour));
  townFog.color.copy(skyColor);
  horizonMaterial.color
    .copy(dayHorizon)
    .lerp(nightHorizon, nightLevel)
    .lerp(duskHorizon, duskLevel);
  starMaterial.opacity = nightLevel;
  ambientLight.intensity = 0.12 + daylight * 0.5 + nightLevel * 0.24;
  sunlight.intensity = daylight * 1.15;
  moonlight.intensity = nightLevel * 0.28;
  updateNearbyNightLights(nightLevel);
  townEnvironment.groundMaterial.color
    .copy(daytimeGrassColor)
    .lerp(nighttimeGrassColor, nightLevel);
  for (const cloud of townEnvironment.clouds) {
    for (const material of cloud.materials) {
      material.opacity = 0.58 * (1 - nightLevel * 0.72);
    }
  }
  for (const material of townEnvironment.streetlightMaterials) {
    material.color
      .copy(daytimeLampColor)
      .lerp(nighttimeLampColor, nightLevel);
  }
  for (const material of townEnvironment.windowMaterials) {
    material.emissive
      .copy(daytimeWindowGlow)
      .lerp(nighttimeWindowGlow, nightLevel);
    material.emissiveIntensity = nightLevel * 2.4;
  }

  updateSun(hour, duskLevel);
  updateMoon(hour, nightLevel);
  updateWatchButton(hour);
  disasterAlerts.update(
    Date.now(),
    localInteriorPlaceId !== null
  );
  if (!isSunsetViewingTime(hour)) {
    for (const [username, avatar] of avatars) {
      if (avatar.local || !avatar.watchingSunset) continue;
      avatar.watchingSunset = false;
      updateNameLabel(avatar, username);
    }
  }
}

const frameClock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  const deltaSeconds = Math.min(frameClock.getDelta(), 0.05);
  updateWorld();
  updateTownAmbience(deltaSeconds);
  farmScene.update(deltaSeconds);
  updateLocalMovement(deltaSeconds);
  updateEnterBuildingButton();
  updateVehicleRadioUI();
  updateAvatars(deltaSeconds);
  updateCamera(deltaSeconds);
  updateInteriorWorldVisibility();
  if (
    positionDirty &&
    Date.now() >= nextPositionRetryAt &&
    Date.now() - lastPositionRequestAt >= 250
  ) {
    lastPositionRequestAt = Date.now();
    void saveLocalPosition();
  }
  starField.rotation.y += 0.00004;
  renderer.render(scene, camera);
}

animate();
