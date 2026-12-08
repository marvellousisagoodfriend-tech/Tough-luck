export type SimRole = 'policeman' | 'criminal' | 'entrepreneur' | 'kid';

export type SimWallet = {
  balance: number;
  dailyAllowance: number;
  monthlyAllowance: number;
};

export const ROLE_STARTING_BALANCE: Record<SimRole, number> = {
  entrepreneur: 10_000_000,
  policeman: 5_000_000,
  criminal: 2_000_000,
  kid: 100_000,
};

export const HOUSE_COLUMNS = 16;
export const HOUSE_ROW_SPACING = 40;
export const FIRST_HOUSE_ROW_Z = -8;
export const HOUSE_WORK_RADIUS = 6.5;
export const HOUSE_SIDE_OFFSET = 14;
export const HOUSE_SIZE_SCALE = 1.75;

const HOUSE_X_POSITIONS = [-60, -45, -30, -15, 15, 30, 45, 60];

export type SimWorldPoint = {
  x: number;
  z: number;
};

export function getHouseWorldPosition(lot: number): SimWorldPoint {
  const column = (lot - 1) % HOUSE_COLUMNS;
  const row = Math.floor((lot - 1) / HOUSE_COLUMNS);
  const streetSide = column < HOUSE_COLUMNS / 2 ? 1 : -1;
  const x = HOUSE_X_POSITIONS[column % (HOUSE_COLUMNS / 2)];
  if (x === undefined) throw new Error(`House lot ${lot} has no street location.`);
  return {
    x,
    z:
      FIRST_HOUSE_ROW_Z -
      row * HOUSE_ROW_SPACING +
      streetSide * HOUSE_SIDE_OFFSET,
  };
}

export function getHouseFacingRotation(lot: number): number {
  const column = (lot - 1) % HOUSE_COLUMNS;
  return column < HOUSE_COLUMNS / 2 ? Math.PI : 0;
}

export function isNearHouse(
  point: SimWorldPoint,
  lot: number,
  radius = HOUSE_WORK_RADIUS
): boolean {
  const house = getHouseWorldPosition(lot);
  return Math.hypot(point.x - house.x, point.z - house.z) <= radius;
}

export type SimPosition = {
  username: string;
  x: number;
  z: number;
  rotationY: number;
  watchingSunset: boolean;
  updatedAt: number;
  interiorPlaceId?: string | null;
  vehicles?: SimVehicle[];
  ridingIn?: SimVehicleRide | null;
};

export type SimVehicle = {
  itemId: string;
  x: number;
  z: number;
  rotationY: number;
  entered: boolean;
};

export type SimVehicleRide = {
  ownerUsername: string;
  vehicleId: string;
};

export type SimPlayer = SimPosition & {
  role: SimRole | null;
};

export type SimHouse = {
  owner: string;
  lot: number;
  style: number;
};

export type SimPlayersResponse = {
  selfUsername: string;
  players: SimPlayer[];
  houses: SimHouse[];
  wallet: SimWallet | null;
};

export type SimPositionResponse = {
  status: 'ok';
};

export type SimRoleResponse = {
  role: SimRole;
};

export type SimProfileResponse = {
  username: string;
  role: SimRole | null;
  wallet: SimWallet | null;
};
