import { Hono, type Context } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import {
  ROLE_STARTING_BALANCE,
  type SimHouse,
  type SimPlayer,
  type SimPosition,
  type SimVehicle,
  type SimVehicleRide,
  type SimPlayersResponse,
  type SimPositionResponse,
  type SimProfileResponse,
  type SimRole,
  type SimRoleResponse,
  type SimWallet,
} from '../../shared/sims';
import {
  GAME_DAY_LENGTH_MS,
  TOWN_ITEMS,
  TOWN_PLACES,
  TOWN_WORLD_X_LIMIT,
  TOWN_WORLD_Z_MAX,
  TOWN_WORLD_Z_MIN,
  isTownBuildingBlocked,
  isTownPlaceAccessiblePosition,
} from '../../shared/town';

type ErrorResponse = {
  status: 'error';
  message: string;
};

const PRESENCE_WINDOW_MS = 20_000;
const MAX_VISIBLE_PLAYERS = 24;
const HOUSE_STYLE_COUNT = 5;
const GAME_DAYS_PER_MONTH = 30;
const DAILY_KID_ALLOWANCE = 1_000;
const MONTHLY_KID_ALLOWANCE = 100_000;
const CLAIM_RETENTION_SECONDS = 7 * 24 * 60 * 60;
const HOUSE_ASSIGNMENTS_KEY = 'sims:houses:assignments';
const HOUSE_SEQUENCE_KEY = 'sims:houses:sequence';
const ROLE_ASSIGNMENTS_KEY = 'sims:roles:assignments';
const WALLET_BALANCES_KEY = 'sims:currency:balances';
const INVENTORY_KEY = 'sims:economy:inventory';

type HouseAssignment = Pick<SimHouse, 'lot' | 'style'>;

export const sims = new Hono();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readRequestBody(
  c: Context
): Promise<Record<string, unknown> | undefined> {
  let value: unknown;
  try {
    value = await c.req.json<unknown>();
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
  return isRecord(value) ? value : undefined;
}

function normalizeUsername(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const username = value.trim().replace(/^u\//i, '');
  return /^[A-Za-z0-9_-]{3,20}$/.test(username)
    ? username.toLowerCase()
    : undefined;
}

function errorResponse(
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 500,
  message: string
) {
  return c.json<ErrorResponse>({ status: 'error', message }, status);
}

function positionKey(postId: string): string {
  return `sims:positions:${postId}`;
}

function presenceKey(postId: string): string {
  return `sims:presence:${postId}`;
}

function hashUsername(username: string): number {
  let hash = 0;
  for (const character of username) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function isSimRole(value: unknown): value is SimRole {
  return (
    value === 'policeman' ||
    value === 'criminal' ||
    value === 'entrepreneur' ||
    value === 'kid'
  );
}

function parseSimRole(
  value: string | null | undefined,
  username: string
): SimRole | null {
  if (value === null || value === undefined) return null;
  if (!isSimRole(value)) {
    throw new Error(`Stored role for ${username} is invalid.`);
  }
  return value;
}

function parseHouseAssignment(value: string, username: string): HouseAssignment {
  const parsed: unknown = JSON.parse(value);
  if (
    !isRecord(parsed) ||
    typeof parsed.lot !== 'number' ||
    !Number.isInteger(parsed.lot) ||
    parsed.lot < 1 ||
    typeof parsed.style !== 'number' ||
    !Number.isInteger(parsed.style) ||
    parsed.style < 0 ||
    parsed.style >= HOUSE_STYLE_COUNT
  ) {
    throw new Error(`Stored house assignment for ${username} is invalid.`);
  }
  return { lot: parsed.lot, style: parsed.style };
}

async function initializeWallet(username: string, role: SimRole): Promise<void> {
  await redis.hSetNX(
    WALLET_BALANCES_KEY,
    username,
    String(ROLE_STARTING_BALANCE[role])
  );
}

async function claimAllowance(
  username: string,
  claimKey: string,
  amount: number
): Promise<void> {
  const claimed = await redis.hSetNX(claimKey, username, '1');
  if (claimed === 0) return;

  try {
    await redis.hIncrBy(WALLET_BALANCES_KEY, username, amount);
  } catch (error) {
    try {
      await redis.hDel(claimKey, [username]);
    } catch (cleanupError) {
      console.error(`Could not release currency claim for ${username}:`, cleanupError);
    }
    throw error;
  }

  await redis.expire(claimKey, CLAIM_RETENTION_SECONDS);
}

async function getWallet(username: string, role: SimRole): Promise<SimWallet> {
  await initializeWallet(username, role);

  const gameDay = Math.floor(Date.now() / GAME_DAY_LENGTH_MS);
  if (role === 'kid') {
    const gameMonth = Math.floor(gameDay / GAME_DAYS_PER_MONTH);
    await claimAllowance(
      username,
      `sims:currency:daily:${gameDay}`,
      DAILY_KID_ALLOWANCE
    );
    await claimAllowance(
      username,
      `sims:currency:monthly:${gameMonth}`,
      MONTHLY_KID_ALLOWANCE
    );
  }

  const storedBalance = await redis.hGet(WALLET_BALANCES_KEY, username);
  const balance = Number(storedBalance);
  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new Error(`Stored currency balance for ${username} is invalid.`);
  }

  return {
    balance,
    dailyAllowance: role === 'kid' ? DAILY_KID_ALLOWANCE : 0,
    monthlyAllowance: role === 'kid' ? MONTHLY_KID_ALLOWANCE : 0,
  };
}

async function getHouseAssignment(username: string): Promise<HouseAssignment> {
  const existing = await redis.hGet(HOUSE_ASSIGNMENTS_KEY, username);
  if (existing) return parseHouseAssignment(existing, username);

  const lot = await redis.incrBy(HOUSE_SEQUENCE_KEY, 1);
  const assignment = {
    lot,
    style: hashUsername(username) % HOUSE_STYLE_COUNT,
  };
  const claimed = await redis.hSetNX(
    HOUSE_ASSIGNMENTS_KEY,
    username,
    JSON.stringify(assignment)
  );
  if (claimed === 1) return assignment;

  const winner = await redis.hGet(HOUSE_ASSIGNMENTS_KEY, username);
  if (!winner) {
    throw new Error(`Could not load the house assignment for ${username}.`);
  }
  return parseHouseAssignment(winner, username);
}

function defaultPosition(username: string): SimPosition {
  const hash = hashUsername(username);
  return {
    username,
    x: (hash % 1500) / 100 - 7.5,
    z: -9 + ((hash >>> 8) % 1200) / 100,
    rotationY: 0,
    watchingSunset: false,
    updatedAt: Date.now(),
    interiorPlaceId: null,
    vehicles: [],
    ridingIn: null,
  };
}

function isSimVehicle(value: unknown): value is SimVehicle {
  return (
    isRecord(value) &&
    typeof value.itemId === 'string' &&
    TOWN_ITEMS.some(
      (item) => item.id === value.itemId && item.category === 'vehicle'
    ) &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    value.x >= -TOWN_WORLD_X_LIMIT &&
    value.x <= TOWN_WORLD_X_LIMIT &&
    typeof value.z === 'number' &&
    Number.isFinite(value.z) &&
    value.z >= TOWN_WORLD_Z_MIN &&
    value.z <= TOWN_WORLD_Z_MAX &&
    typeof value.rotationY === 'number' &&
    Number.isFinite(value.rotationY) &&
    typeof value.entered === 'boolean'
  );
}

function isSimVehicleRide(value: unknown): value is SimVehicleRide {
  return (
    isRecord(value) &&
    typeof value.ownerUsername === 'string' &&
    normalizeUsername(value.ownerUsername) !== undefined &&
    typeof value.vehicleId === 'string' &&
    TOWN_ITEMS.some(
      (item) => item.id === value.vehicleId && item.category === 'vehicle'
    )
  );
}

function isSimPosition(value: unknown): value is SimPosition {
  if (!isRecord(value)) return false;
  const interiorPlace =
    typeof value.interiorPlaceId === 'string'
      ? TOWN_PLACES.find((place) => place.id === value.interiorPlaceId)
      : undefined;
  return (
    typeof value.username === 'string' &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    typeof value.z === 'number' &&
    Number.isFinite(value.z) &&
    typeof value.rotationY === 'number' &&
    Number.isFinite(value.rotationY) &&
    typeof value.watchingSunset === 'boolean' &&
    typeof value.updatedAt === 'number' &&
    Number.isFinite(value.updatedAt) &&
    (value.interiorPlaceId === undefined ||
      value.interiorPlaceId === null ||
      (interiorPlace !== undefined &&
        isTownPlaceAccessiblePosition(value.x, value.z, interiorPlace))) &&
    (value.vehicles === undefined ||
      (Array.isArray(value.vehicles) &&
        value.vehicles.every(isSimVehicle) &&
        new Set(value.vehicles.map((vehicle) => vehicle.itemId)).size ===
          value.vehicles.length)) &&
    (value.ridingIn === undefined ||
      value.ridingIn === null ||
      isSimVehicleRide(value.ridingIn))
  );
}

async function currentUsername(): Promise<string | undefined> {
  return normalizeUsername(await reddit.getCurrentUsername());
}

async function writePlayer(postId: string, player: SimPosition): Promise<void> {
  await Promise.all([
    redis.hSet(positionKey(postId), {
      [player.username]: JSON.stringify(player),
    }),
    redis.zAdd(presenceKey(postId), {
      member: player.username,
      score: player.updatedAt,
    }),
  ]);
}

async function readPlayer(
  postId: string,
  username: string
): Promise<SimPosition> {
  const stored = await redis.hGet(positionKey(postId), username);
  if (!stored) {
    const player = defaultPosition(username);
    await writePlayer(postId, player);
    return player;
  }

  const value: unknown = JSON.parse(stored);
  if (!isSimPosition(value)) {
    throw new Error(`Stored Sim position for ${username} is invalid.`);
  }
  const player = {
    ...value,
    updatedAt: Date.now(),
    vehicles: value.vehicles ?? [],
    ridingIn: value.ridingIn ?? null,
  };
  await writePlayer(postId, player);
  return player;
}

sims.get('/players', async (c) => {
  const postId = context.postId;
  if (!postId) return errorResponse(c, 400, 'Open the game from a post to join its town.');
  const username = await currentUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to enter the town.');

  try {
    const ownPosition = await readPlayer(postId, username);
    const entries = await redis.zRange(presenceKey(postId), 0, -1);
    const activeSince = Date.now() - PRESENCE_WINDOW_MS;
    const stalePlayers = entries
      .filter((entry) => entry.score < activeSince)
      .map((entry) => entry.member);
    if (stalePlayers.length > 0) {
      await Promise.all([
        redis.zRem(presenceKey(postId), stalePlayers),
        redis.hDel(positionKey(postId), stalePlayers),
      ]);
    }

    const activePlayers = entries
      .filter((entry) => entry.score >= activeSince)
      .slice(-MAX_VISIBLE_PLAYERS);
    const usernames = activePlayers.map((entry) => entry.member);
    if (!usernames.includes(username)) {
      if (usernames.length >= MAX_VISIBLE_PLAYERS) usernames.shift();
      usernames.push(username);
    }
    const activeUsernames = new Set(activePlayers.map((entry) => entry.member));
    if (
      ownPosition.ridingIn &&
      activeUsernames.has(ownPosition.ridingIn.ownerUsername) &&
      !usernames.includes(ownPosition.ridingIn.ownerUsername)
    ) {
      if (usernames.length >= MAX_VISIBLE_PLAYERS) {
        const removableIndex = usernames.findIndex((player) => player !== username);
        if (removableIndex >= 0) usernames.splice(removableIndex, 1);
      }
      usernames.push(ownPosition.ridingIn.ownerUsername);
    }
    const [storedPlayers, storedRoles] = await Promise.all([
      redis.hMGet(positionKey(postId), usernames),
      redis.hMGet(ROLE_ASSIGNMENTS_KEY, usernames),
    ]);
    const players: SimPlayer[] = [];

    for (const [index, stored] of storedPlayers.entries()) {
      if (!stored) continue;
      const value: unknown = JSON.parse(stored);
      if (!isSimPosition(value)) {
        throw new Error('Stored Sim data has an invalid shape.');
      }
      players.push({
        ...value,
        vehicles: value.vehicles ?? [],
        ridingIn: value.ridingIn ?? null,
        role: parseSimRole(storedRoles[index], value.username),
      });
    }

    const houses: SimHouse[] = await Promise.all(
      players.map(async (player) => ({
        owner: player.username,
        ...(await getHouseAssignment(player.username)),
      }))
    );

    const ownPlayer = players.find(
      (player) => player.username.toLowerCase() === username
    );
    if (!ownPlayer) throw new Error('Your Sim was not returned by the town.');
    const wallet = ownPlayer.role
      ? await getWallet(username, ownPlayer.role)
      : null;

    return c.json<SimPlayersResponse>({
      selfUsername: username,
      players,
      houses,
      wallet,
    });
  } catch (error) {
    console.error(`Sim presence read failed for post ${postId}:`, error);
    return errorResponse(c, 500, 'Could not load players in this town.');
  }
});

sims.get('/profile', async (c) => {
  let username: string | undefined;
  try {
    username = await currentUsername();
  } catch (error) {
    console.error('Sim profile identity lookup failed:', error);
    return errorResponse(c, 500, 'Could not identify your Reddit account.');
  }
  if (!username) {
    return errorResponse(c, 401, 'Sign in to load your game profile.');
  }

  let storedRole: string | undefined;
  try {
    storedRole = await redis.hGet(ROLE_ASSIGNMENTS_KEY, username);
  } catch (error) {
    console.error(`Sim role read failed for ${username}:`, error);
    return errorResponse(c, 500, 'Could not read your saved game role.');
  }
  if (storedRole !== undefined && !isSimRole(storedRole)) {
    console.error(`Stored role for ${username} is invalid: ${storedRole}`);
    return errorResponse(
      c,
      500,
      'Your saved role data is invalid. Contact the moderators for help.'
    );
  }

  return c.json<SimProfileResponse>({
    username,
    role: storedRole ?? null,
    wallet: null,
  });
});

sims.post('/position', async (c) => {
  const postId = context.postId;
  if (!postId) return errorResponse(c, 400, 'Open the game from a post to join its town.');
  const username = await currentUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to enter the town.');

  const body = await readRequestBody(c);
  if (
    !body ||
    typeof body.x !== 'number' ||
    !Number.isFinite(body.x) ||
    typeof body.z !== 'number' ||
    !Number.isFinite(body.z) ||
    typeof body.rotationY !== 'number' ||
    !Number.isFinite(body.rotationY) ||
    typeof body.watchingSunset !== 'boolean'
  ) {
    return errorResponse(c, 400, 'Send a valid Sim position.');
  }

  if (
    body.interiorPlaceId !== undefined &&
    body.interiorPlaceId !== null &&
    typeof body.interiorPlaceId !== 'string'
  ) {
    return errorResponse(c, 400, 'Send a valid building interior.');
  }
  const interiorPlace =
    typeof body.interiorPlaceId === 'string'
      ? TOWN_PLACES.find((place) => place.id === body.interiorPlaceId)
      : undefined;
  if (typeof body.interiorPlaceId === 'string' && !interiorPlace) {
    return errorResponse(c, 400, 'Choose a valid building interior.');
  }
  const requestedVehicles =
    body.vehicles === undefined
      ? undefined
      : Array.isArray(body.vehicles) &&
          body.vehicles.every(isSimVehicle) &&
          new Set(body.vehicles.map((vehicle) => vehicle.itemId)).size ===
            body.vehicles.length
        ? body.vehicles
        : null;
  if (requestedVehicles === null) {
    return errorResponse(c, 400, 'Send valid personal vehicle data.');
  }
  if (
    body.ridingIn !== undefined &&
    body.ridingIn !== null &&
    !isSimVehicleRide(body.ridingIn)
  ) {
    return errorResponse(c, 400, 'Send a valid passenger ride.');
  }
  const requestedRide =
    body.ridingIn === undefined
      ? undefined
      : body.ridingIn === null
        ? null
        : isSimVehicleRide(body.ridingIn)
          ? body.ridingIn
          : null;

  try {
    const storedPosition = await redis.hGet(positionKey(postId), username);
    let existingPosition: SimPosition | undefined;
    if (storedPosition) {
      const value: unknown = JSON.parse(storedPosition);
      if (!isSimPosition(value)) {
        throw new Error(`Stored Sim position for ${username} is invalid.`);
      }
      existingPosition = value;
    }

    const vehicles: SimVehicle[] =
      requestedVehicles === undefined
        ? existingPosition?.vehicles ?? []
        : requestedVehicles;
    const ridingIn: SimVehicleRide | null =
      requestedRide === undefined
        ? existingPosition?.ridingIn ?? null
        : requestedRide === null
          ? null
          : {
              ...requestedRide,
              ownerUsername:
                normalizeUsername(requestedRide.ownerUsername) ??
                requestedRide.ownerUsername,
            };
    if (vehicles.some((vehicle) => vehicle.entered) && ridingIn) {
      return errorResponse(c, 409, 'Passengers cannot drive another car.');
    }
    if (vehicles.length > 0) {
      const ownedItemsJson = await redis.hGet(INVENTORY_KEY, username);
      const ownedItems: unknown = ownedItemsJson
        ? JSON.parse(ownedItemsJson)
        : [];
      if (
        !Array.isArray(ownedItems) ||
        !ownedItems.every((item) => typeof item === 'string')
      ) {
        throw new Error(`Stored vehicle inventory for ${username} is invalid.`);
      }
      if (vehicles.some((vehicle) => !ownedItems.includes(vehicle.itemId))) {
        return errorResponse(c, 403, 'Only your cars can be registered here.');
      }
    }

    let positionX = Math.max(
      -TOWN_WORLD_X_LIMIT,
      Math.min(TOWN_WORLD_X_LIMIT, body.x)
    );
    let positionZ = Math.max(
      TOWN_WORLD_Z_MIN,
      Math.min(TOWN_WORLD_Z_MAX, body.z)
    );
    let positionRotation = Math.atan2(
      Math.sin(body.rotationY),
      Math.cos(body.rotationY)
    );

    if (ridingIn) {
      if (ridingIn.ownerUsername === username) {
        return errorResponse(c, 400, 'You cannot ride in your own car.');
      }
      const ownerStored = await redis.hGet(
        positionKey(postId),
        ridingIn.ownerUsername
      );
      if (!ownerStored) {
        return errorResponse(c, 409, 'That driver is no longer in this town.');
      }
      const ownerValue: unknown = JSON.parse(ownerStored);
      if (!isSimPosition(ownerValue)) {
        throw new Error(
          `Stored Sim position for ${ridingIn.ownerUsername} is invalid.`
        );
      }
      if (Date.now() - ownerValue.updatedAt > PRESENCE_WINDOW_MS) {
        return errorResponse(c, 409, 'That driver is no longer in this town.');
      }
      const drivenVehicle = (ownerValue.vehicles ?? []).find(
        (vehicle) =>
          vehicle.itemId === ridingIn.vehicleId && vehicle.entered
      );
      if (!drivenVehicle) {
        return errorResponse(c, 409, 'That car is not being driven right now.');
      }
      const alreadyRiding =
        existingPosition?.ridingIn?.ownerUsername === ridingIn.ownerUsername &&
        existingPosition.ridingIn.vehicleId === ridingIn.vehicleId;
      if (
        !alreadyRiding &&
        Math.hypot(body.x - drivenVehicle.x, body.z - drivenVehicle.z) > 6
      ) {
        return errorResponse(c, 409, 'Move closer to the car before riding.');
      }
      positionX = drivenVehicle.x;
      positionZ = drivenVehicle.z;
      positionRotation = drivenVehicle.rotationY;
    }

    const player: SimPosition = {
      username,
      x: positionX,
      z: positionZ,
      rotationY: positionRotation,
      watchingSunset: body.watchingSunset,
      updatedAt: Date.now(),
      interiorPlaceId: interiorPlace?.id ?? null,
      vehicles,
      ridingIn,
    };
    if (
      (interiorPlace &&
        !isTownPlaceAccessiblePosition(player.x, player.z, interiorPlace)) ||
      (!interiorPlace && isTownBuildingBlocked(player.x, player.z))
    ) {
      return errorResponse(c, 409, 'Your Sim cannot walk through a building.');
    }
    await getHouseAssignment(username);
    await writePlayer(postId, player);
    return c.json<SimPositionResponse>({ status: 'ok' });
  } catch (error) {
    console.error(`Sim position write failed for post ${postId}:`, error);
    return errorResponse(c, 500, 'Could not save your Sim position.');
  }
});

sims.post('/role', async (c) => {
  let username: string | undefined;
  try {
    username = await currentUsername();
    if (!username) return errorResponse(c, 401, 'Sign in to choose a role.');

    const body = await readRequestBody(c);
    if (!body || !isSimRole(body.role)) {
      return errorResponse(c, 400, 'Choose one of the available roles.');
    }

    const assigned = await redis.hSetNX(
      ROLE_ASSIGNMENTS_KEY,
      username,
      body.role
    );
    if (assigned === 0) {
      const savedRole = await redis.hGet(ROLE_ASSIGNMENTS_KEY, username);
      if (!isSimRole(savedRole)) {
        throw new Error(`Stored role for ${username} is invalid.`);
      }
      if (savedRole !== body.role) {
        return errorResponse(c, 409, 'Your role is permanent once selected.');
      }
    }
    return c.json<SimRoleResponse>({ role: body.role });
  } catch (error) {
    console.error(
      `Sim role update failed${username ? ` for ${username}` : ''}:`,
      error
    );
    return errorResponse(c, 500, 'Could not save your role.');
  }
});
