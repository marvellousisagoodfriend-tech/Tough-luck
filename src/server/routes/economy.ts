import { Hono, type Context } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import {
  GAME_DAY_LENGTH_MS,
  INVESTMENT_TERM_GAME_DAYS,
  TECH_CLASS_REWARD,
  TOWN_INVESTMENTS,
  TOWN_ITEMS,
  TOWN_JOBS,
  TOWN_PLACES,
  TOWN_TECH_COURSES,
  isTownItemRepeatable,
  type TownAccountState,
  type TownActionResponse,
  type TownInvestmentHolding,
} from '../../shared/town';
import {
  isNearHouse,
  ROLE_STARTING_BALANCE,
  type SimRole,
} from '../../shared/sims';

type ErrorResponse = {
  status: 'error';
  message: string;
};

type EconomyAction =
  | { type: 'purchase'; itemId: string; placeId: string }
  | { type: 'deposit' | 'withdraw'; amount: number; placeId: string }
  | { type: 'request-loan' | 'repay-loan'; placeId: string }
  | { type: 'invest'; investmentId: string; placeId: string }
  | {
      type: 'study';
      placeId: string;
      courseId: string;
      lessonId: string;
      answerId: string;
    }
  | {
      type: 'rehabilitation' | 'civic-meeting' | 'hotel-stay';
      placeId: string;
    };

type AccountChange = {
  balanceDelta?: number;
  savingsDelta?: number;
  loanBalance?: number;
  ownedItems?: string[];
  investments?: TownInvestmentHolding[];
  milestones?: string[];
};

type MutationResult = {
  state: TownAccountState;
  message: string;
};

class EconomyError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 401 | 404 | 409 | 429
  ) {
    super(message);
  }
}

const WALLET_KEY = 'sims:currency:balances';
const SAVINGS_KEY = 'sims:economy:savings';
const LOANS_KEY = 'sims:economy:loans';
const INVENTORY_KEY = 'sims:economy:inventory';
const INVESTMENTS_KEY = 'sims:economy:investments';
const MILESTONES_KEY = 'sims:economy:milestones';
const HOUSE_ASSIGNMENTS_KEY = 'sims:houses:assignments';
const WORK_COOLDOWN_MS = 60_000;
const LOAN_PRINCIPAL = 250_000;
const LOAN_REPAYMENT = 300_000;
const MAX_TRANSACTION_ATTEMPTS = 5;
const ACCOUNT_KEYS = [
  WALLET_KEY,
  SAVINGS_KEY,
  LOANS_KEY,
  INVENTORY_KEY,
  INVESTMENTS_KEY,
  MILESTONES_KEY,
];

export const economy = new Hono();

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

async function currentUsername(): Promise<string | undefined> {
  return normalizeUsername(await reddit.getCurrentUsername());
}

function errorResponse(
  c: Context,
  status: 400 | 401 | 404 | 409 | 429 | 500,
  message: string
) {
  return c.json<ErrorResponse>({ status: 'error', message }, status);
}

async function assertAtPlace(
  username: string,
  placeId: string
): Promise<void> {
  const place = TOWN_PLACES.find((candidate) => candidate.id === placeId);
  if (!place) throw new EconomyError('Choose a valid town destination.', 400);
  if (!context.postId) {
    throw new EconomyError('Open the game from a post to use town services.', 400);
  }

  const position = await getRecentPosition(username);

  if (Math.hypot(position.x - place.x, position.z - (place.z + 4.5)) > 8) {
    throw new EconomyError(`Walk up to ${place.name} before using its services.`, 409);
  }
}

async function getRecentPosition(username: string): Promise<{ x: number; z: number }> {
  const postId = context.postId;
  if (!postId) {
    throw new EconomyError('Open the game from a post to use town services.', 400);
  }
  const stored = await redis.hGet(`sims:positions:${postId}`, username);
  if (!stored) throw new EconomyError('Visit the destination before using it.', 409);

  let position: unknown;
  try {
    position = JSON.parse(stored);
  } catch (error) {
    throw new Error(`Stored Sim position for ${username} is invalid.`, {
      cause: error,
    });
  }
  if (
    !isRecord(position) ||
    typeof position.x !== 'number' ||
    !Number.isFinite(position.x) ||
    typeof position.z !== 'number' ||
    !Number.isFinite(position.z) ||
    typeof position.username !== 'string' ||
    position.username.toLowerCase() !== username ||
    typeof position.updatedAt !== 'number' ||
    !Number.isFinite(position.updatedAt) ||
    Date.now() - position.updatedAt > 20_000
  ) {
    throw new EconomyError('Visit the destination before using it.', 409);
  }
  return { x: position.x, z: position.z };
}

async function assertAtAnyHouse(username: string): Promise<void> {
  const position = await getRecentPosition(username);
  const assignments = await redis.hGetAll(HOUSE_ASSIGNMENTS_KEY);
  for (const [owner, stored] of Object.entries(assignments)) {
    let assignment: unknown;
    try {
      assignment = JSON.parse(stored);
    } catch (error) {
      throw new Error(`Stored house assignment for ${owner} is invalid.`, {
        cause: error,
      });
    }
    if (
      !isRecord(assignment) ||
      typeof assignment.lot !== 'number' ||
      !Number.isSafeInteger(assignment.lot) ||
      assignment.lot < 1
    ) {
      throw new Error(`Stored house assignment for ${owner} is invalid.`);
    }
    if (isNearHouse(position, assignment.lot)) return;
  }
  throw new EconomyError('Walk inside any town home to start a home project.', 409);
}

function parseRole(value: string | undefined): SimRole | undefined {
  if (
    value === 'policeman' ||
    value === 'criminal' ||
    value === 'entrepreneur' ||
    value === 'kid'
  ) {
    return value;
  }
  return undefined;
}

function parseAmount(value: string | undefined, field: string): number {
  if (value === undefined) return 0;
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`Stored ${field} is invalid.`);
  }
  return amount;
}

function parseStringList(value: string | undefined, field: string): string[] {
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (
    !Array.isArray(parsed) ||
    !parsed.every((item) => typeof item === 'string')
  ) {
    throw new Error(`Stored ${field} is invalid.`);
  }
  return parsed;
}

function isInvestmentHolding(value: unknown): value is TownInvestmentHolding {
  return (
    isRecord(value) &&
    typeof value.investmentId === 'string' &&
    typeof value.principal === 'number' &&
    Number.isSafeInteger(value.principal) &&
    value.principal > 0 &&
    typeof value.payout === 'number' &&
    Number.isSafeInteger(value.payout) &&
    value.payout >= value.principal &&
    typeof value.maturesAtGameDay === 'number' &&
    Number.isSafeInteger(value.maturesAtGameDay)
  );
}

function parseInvestments(value: string | undefined): TownInvestmentHolding[] {
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (
    !Array.isArray(parsed) ||
    !parsed.every(isInvestmentHolding)
  ) {
    throw new Error('Stored investments are invalid.');
  }
  return parsed;
}

async function getAccount(
  username: string,
  role: SimRole
): Promise<TownAccountState> {
  await redis.hSetNX(
    WALLET_KEY,
    username,
    String(ROLE_STARTING_BALANCE[role])
  );
  const currentGameDay = Math.floor(Date.now() / GAME_DAY_LENGTH_MS);
  const mutation = await mutateAccount(username, (account) => {
    const matured = account.investments.filter(
      (holding) => holding.maturesAtGameDay <= currentGameDay
    );
    if (matured.length === 0) return { change: {}, message: '' };
    return {
      change: {
        balanceDelta: matured.reduce((sum, holding) => sum + holding.payout, 0),
        investments: account.investments.filter(
          (holding) => holding.maturesAtGameDay > currentGameDay
        ),
      },
      message: `Investment matured: ${matured.length} payout${matured.length === 1 ? '' : 's'} added.`,
    };
  });
  return mutation.state;
}

async function mutateAccount(
  username: string,
  changeAccount: (
    account: TownAccountState
  ) => { change: AccountChange; message: string }
): Promise<MutationResult> {
  for (let attempt = 0; attempt < MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
    const transaction = await redis.watch(...ACCOUNT_KEYS);
    let account: TownAccountState;
    try {
      const [
        balanceText,
        savingsText,
        loanText,
        ownedText,
        investmentsText,
        milestonesText,
      ] =
        await Promise.all([
          redis.hGet(WALLET_KEY, username),
          redis.hGet(SAVINGS_KEY, username),
          redis.hGet(LOANS_KEY, username),
          redis.hGet(INVENTORY_KEY, username),
          redis.hGet(INVESTMENTS_KEY, username),
          redis.hGet(MILESTONES_KEY, username),
        ]);

      account = {
        balance: parseAmount(balanceText, 'wallet balance'),
        savings: parseAmount(savingsText, 'savings balance'),
        loanBalance: parseAmount(loanText, 'loan balance'),
        ownedItems: parseStringList(ownedText, 'inventory'),
        investments: parseInvestments(investmentsText),
        milestones: parseStringList(milestonesText, 'milestones'),
      };
    } catch (error) {
      await transaction.unwatch();
      throw error;
    }

    let result: ReturnType<typeof changeAccount>;
    try {
      result = changeAccount(account);
    } catch (error) {
      await transaction.unwatch();
      throw error;
    }

    const { change } = result;
    const nextBalance = account.balance + (change.balanceDelta ?? 0);
    const nextSavings = account.savings + (change.savingsDelta ?? 0);
    if (
      !Number.isSafeInteger(nextBalance) ||
      nextBalance < 0 ||
      !Number.isSafeInteger(nextSavings) ||
      nextSavings < 0
    ) {
      await transaction.unwatch();
      throw new EconomyError('There are not enough available dollars.', 409);
    }

    const commands: Array<Promise<unknown>> = [];
    await transaction.multi();
    if (change.balanceDelta) {
      commands.push(
        transaction.hIncrBy(WALLET_KEY, username, change.balanceDelta)
      );
    }
    if (change.savingsDelta) {
      commands.push(
        transaction.hIncrBy(SAVINGS_KEY, username, change.savingsDelta)
      );
    }
    if (change.loanBalance !== undefined) {
      commands.push(
        transaction.hSet(LOANS_KEY, {
          [username]: String(change.loanBalance),
        })
      );
    }
    if (change.ownedItems !== undefined) {
      commands.push(
        transaction.hSet(INVENTORY_KEY, {
          [username]: JSON.stringify(change.ownedItems),
        })
      );
    }
    if (change.investments !== undefined) {
      commands.push(
        transaction.hSet(INVESTMENTS_KEY, {
          [username]: JSON.stringify(change.investments),
        })
      );
    }
    if (change.milestones !== undefined) {
      commands.push(
        transaction.hSet(MILESTONES_KEY, {
          [username]: JSON.stringify(change.milestones),
        })
      );
    }
    if (commands.length === 0) {
      await transaction.discard();
      return { state: account, message: result.message };
    }

    await Promise.all(commands);
    const results = await transaction.exec();
    if (results.length === commands.length) {
      return {
        state: {
          ...account,
          balance: nextBalance,
          savings: nextSavings,
          loanBalance: change.loanBalance ?? account.loanBalance,
          ownedItems: change.ownedItems ?? account.ownedItems,
          investments: change.investments ?? account.investments,
          milestones: change.milestones ?? account.milestones,
        },
        message: result.message,
      };
    }
    if (results.length !== 0) {
      throw new Error('Economy transaction returned an unexpected result.');
    }
  }
  throw new EconomyError('Your account changed at the same time. Please retry.', 409);
}

async function authenticatedRole(
  c: Context
): Promise<{ username: string; role: SimRole } | Response> {
  const username = await currentUsername();
  if (!username) {
    return errorResponse(c, 401, 'Sign in to use town services.');
  }
  const role = parseRole(
    await redis.hGet('sims:roles:assignments', username)
  );
  if (!role) {
    return errorResponse(c, 400, 'Choose a role before using town services.');
  }
  return { username, role };
}

function isAuthenticatedRole(
  value: { username: string; role: SimRole } | Response
): value is { username: string; role: SimRole } {
  return !(value instanceof Response);
}

function parseAction(body: Record<string, unknown> | undefined): EconomyAction {
  if (
    !body ||
    typeof body.type !== 'string' ||
    typeof body.placeId !== 'string'
  ) {
    throw new EconomyError('Choose a valid town service.', 400);
  }
  if (body.type === 'purchase' && typeof body.itemId === 'string') {
    return { type: 'purchase', itemId: body.itemId, placeId: body.placeId };
  }
  if (
    (body.type === 'deposit' || body.type === 'withdraw') &&
    typeof body.amount === 'number' &&
    Number.isSafeInteger(body.amount) &&
    body.amount > 0 &&
    body.amount <= 1_000_000
  ) {
    return { type: body.type, amount: body.amount, placeId: body.placeId };
  }
  if (body.type === 'request-loan' || body.type === 'repay-loan') {
    return { type: body.type, placeId: body.placeId };
  }
  if (
    body.type === 'study' &&
    typeof body.courseId === 'string' &&
    typeof body.lessonId === 'string' &&
    typeof body.answerId === 'string'
  ) {
    return {
      type: 'study',
      placeId: body.placeId,
      courseId: body.courseId,
      lessonId: body.lessonId,
      answerId: body.answerId,
    };
  }
  if (
    body.type === 'rehabilitation' ||
    body.type === 'civic-meeting' ||
    body.type === 'hotel-stay'
  ) {
    return { type: body.type, placeId: body.placeId };
  }
  if (body.type === 'invest' && typeof body.investmentId === 'string') {
    return {
      type: 'invest',
      investmentId: body.investmentId,
      placeId: body.placeId,
    };
  }
  throw new EconomyError('Choose a valid town service.', 400);
}

function performAction(
  account: TownAccountState,
  action: EconomyAction
): { change: AccountChange; message: string } {
  if (action.type === 'study') {
    const course = TOWN_TECH_COURSES.find(
      (candidate) => candidate.id === action.courseId
    );
    const lesson = course?.lessons.find(
      (candidate) => candidate.id === action.lessonId
    );
    if (!course || !lesson) {
      throw new EconomyError('Choose a valid programming lesson.', 400);
    }
    if (action.answerId !== lesson.answerId) {
      throw new EconomyError('Answer the lesson check correctly to earn credit.', 400);
    }
    const milestone = `tech-class-${lesson.id}`;
    if (account.milestones.includes(milestone)) {
      throw new EconomyError('You have already completed this class.', 409);
    }
    return {
      change: {
        balanceDelta: TECH_CLASS_REWARD,
        milestones: [...account.milestones, milestone],
      },
      message: `${course.language} class complete! You earned a certificate and $${TECH_CLASS_REWARD.toLocaleString('en-US')}.`,
    };
  }

  if (action.type === 'rehabilitation') {
    if (account.milestones.includes('restorative-program')) {
      throw new EconomyError('You have already completed this program.', 409);
    }
    return {
      change: {
        balanceDelta: 1_500,
        milestones: [...account.milestones, 'restorative-program'],
      },
      message: 'Restorative program complete. You earned $1,500 for the community project.',
    };
  }

  if (action.type === 'civic-meeting') {
    if (account.milestones.includes('town-meeting')) {
      throw new EconomyError('You have already attended the town meeting.', 409);
    }
    return {
      change: {
        balanceDelta: 2_000,
        milestones: [...account.milestones, 'town-meeting'],
      },
      message: 'Thanks for taking part in town life. You earned $2,000.',
    };
  }

  if (action.type === 'hotel-stay') {
    if (account.balance < 2_500) {
      throw new EconomyError('A hotel stay costs $2,500.', 409);
    }
    return {
      change: { balanceDelta: -2_500 },
      message: 'Checked in for a relaxing night at the hotel.',
    };
  }

  if (action.type === 'purchase') {
    const item = TOWN_ITEMS.find((candidate) => candidate.id === action.itemId);
    if (!item) throw new EconomyError('That item is not available.', 404);
    if (!isTownItemRepeatable(item) && account.ownedItems.includes(item.id)) {
      throw new EconomyError('You already own this item.', 409);
    }
    if (account.balance < item.price) {
      throw new EconomyError('You do not have enough dollars for this purchase.', 409);
    }
    return {
      change: {
        balanceDelta: -item.price,
        ownedItems: [...account.ownedItems, item.id],
      },
      message: `Purchased ${item.name}.`,
    };
  }

  if (action.type === 'deposit') {
    if (account.balance < action.amount) {
      throw new EconomyError('You do not have enough wallet dollars to deposit.', 409);
    }
    return {
      change: { balanceDelta: -action.amount, savingsDelta: action.amount },
      message: `Deposited $${action.amount.toLocaleString('en-US')}.`,
    };
  }

  if (action.type === 'withdraw') {
    if (account.savings < action.amount) {
      throw new EconomyError('Your savings balance is too low for that withdrawal.', 409);
    }
    return {
      change: { balanceDelta: action.amount, savingsDelta: -action.amount },
      message: `Withdrew $${action.amount.toLocaleString('en-US')}.`,
    };
  }

  if (action.type === 'request-loan') {
    if (account.loanBalance > 0) {
      throw new EconomyError('Repay your current loan before applying for another.', 409);
    }
    return {
      change: {
        balanceDelta: LOAN_PRINCIPAL,
        loanBalance: LOAN_REPAYMENT,
      },
      message: `Loan approved: $${LOAN_PRINCIPAL.toLocaleString('en-US')}. Repayment is $${LOAN_REPAYMENT.toLocaleString('en-US')}.`,
    };
  }

  if (action.type === 'repay-loan') {
    if (account.loanBalance === 0) {
      throw new EconomyError('You do not have an active loan.', 409);
    }
    if (account.balance < account.loanBalance) {
      throw new EconomyError('Your wallet does not cover the full loan repayment.', 409);
    }
    return {
      change: { balanceDelta: -account.loanBalance, loanBalance: 0 },
      message: 'Loan repaid in full.',
    };
  }

  if (action.type !== 'invest') {
    throw new EconomyError('Choose a valid town service.', 400);
  }
  const investment = TOWN_INVESTMENTS.find(
    (candidate) => candidate.id === action.investmentId
  );
  if (!investment) throw new EconomyError('That investment is not available.', 404);
  if (
    account.investments.some(
      (holding) => holding.investmentId === investment.id
    )
  ) {
    throw new EconomyError('You already have an active investment in this fund.', 409);
  }
  if (account.balance < investment.minimum) {
    throw new EconomyError('Your wallet does not cover this investment.', 409);
  }
  const principal = investment.minimum;
  const payout =
    principal + Math.floor((principal * investment.returnPercent) / 100);
  const currentGameDay = Math.floor(Date.now() / GAME_DAY_LENGTH_MS);
  return {
    change: {
      balanceDelta: -principal,
      investments: [
        ...account.investments,
        {
          investmentId: investment.id,
          principal,
          payout,
          maturesAtGameDay: currentGameDay + INVESTMENT_TERM_GAME_DAYS,
        },
      ],
    },
    message: `${investment.name} purchased for $${principal.toLocaleString('en-US')}. It matures in 30 game days for $${payout.toLocaleString('en-US')}.`,
  };
}

economy.get('/state', async (c) => {
  try {
    const auth = await authenticatedRole(c);
    if (!isAuthenticatedRole(auth)) return auth;
    const state = await getAccount(auth.username, auth.role);
    return c.json(state);
  } catch (error) {
    console.error('Economy state read failed:', error);
    return errorResponse(c, 500, 'Could not load your town account.');
  }
});

economy.post('/work', async (c) => {
  const auth = await authenticatedRole(c);
  if (!isAuthenticatedRole(auth)) return auth;
  const body = await readRequestBody(c);
  const job = TOWN_JOBS.find(
    (candidate) => candidate.id === body?.jobId
  );
  if (!job) return errorResponse(c, 400, 'Choose an available town job.');
  if (body?.placeId !== job.placeId) {
    return errorResponse(c, 400, 'Choose the company offering this job.');
  }

  const cooldownKey = `sims:economy:work-cooldown:${auth.username}`;
  let cooldownClaimed = false;
  try {
    if (job.placeId === 'home-projects') {
      await assertAtAnyHouse(auth.username);
    } else {
      await assertAtPlace(auth.username, job.placeId);
    }
    await redis.hSetNX(
      WALLET_KEY,
      auth.username,
      String(ROLE_STARTING_BALANCE[auth.role])
    );
    const claimed = await redis.set(cooldownKey, '1', {
      nx: true,
      expiration: new Date(Date.now() + WORK_COOLDOWN_MS),
    });
    if (claimed !== 'OK') {
      return errorResponse(c, 429, 'Take a short break before starting another job.');
    }
    cooldownClaimed = true;
    const result = await mutateAccount(auth.username, () => ({
      change: { balanceDelta: job.reward },
      message: `Completed "${job.title}" and earned $${job.reward.toLocaleString('en-US')}.`,
    }));
    return c.json<TownActionResponse>({
      state: result.state,
      message: result.message,
    });
  } catch (error) {
    if (cooldownClaimed) {
      try {
        await redis.del(cooldownKey);
      } catch (cleanupError) {
        console.error(`Could not release job cooldown for ${auth.username}:`, cleanupError);
      }
    }
    if (error instanceof EconomyError) {
      return errorResponse(c, error.status, error.message);
    }
    console.error(`Town job failed for ${auth.username}:`, error);
    return errorResponse(c, 500, 'Could not complete this job.');
  }
});

economy.post('/action', async (c) => {
  const auth = await authenticatedRole(c);
  if (!isAuthenticatedRole(auth)) return auth;

  try {
    const body = await readRequestBody(c);
    const action = parseAction(body);
    const item =
      action.type === 'purchase'
        ? TOWN_ITEMS.find((candidate) => candidate.id === action.itemId)
        : undefined;
    if (action.type === 'purchase' && !item) {
      throw new EconomyError('That item is not available.', 404);
    }

    const place = TOWN_PLACES.find(
      (candidate) => candidate.id === action.placeId
    );
    if (!place) throw new EconomyError('Choose a valid town destination.', 400);
    const validPlace =
      (action.type === 'deposit' || action.type === 'withdraw'
        ? place.category === 'bank'
        : action.type === 'request-loan' || action.type === 'repay-loan'
          ? place.category === 'loan-office'
          : action.type === 'invest'
            ? place.category === 'investment-office'
            : action.type === 'purchase'
              ? item?.category === 'land'
                ? place.category === 'land-market'
                : item?.category === 'vehicle'
                  ? place.category === 'car-dealer'
                  : item?.category === 'home-power'
                    ? place.category === 'utilities'
                    : item?.category === 'food'
                      ? place.category === 'fresh-market'
                      : place.category === 'shopping-mall'
              : action.type === 'study'
                ? place.category === 'school' || place.id === 'town-library'
                : action.type === 'rehabilitation'
                  ? place.category === 'jail'
                  : action.type === 'civic-meeting'
                    ? place.category === 'government'
                    : place.category === 'hotel');
    if (!validPlace) {
      throw new EconomyError('That service is not available at this destination.', 400);
    }
    await assertAtPlace(auth.username, action.placeId);
    await redis.hSetNX(
      WALLET_KEY,
      auth.username,
      String(ROLE_STARTING_BALANCE[auth.role])
    );
    const result = await mutateAccount(auth.username, (account) =>
      performAction(account, action)
    );
    return c.json<TownActionResponse>({
      state: result.state,
      message: result.message,
    });
  } catch (error) {
    if (error instanceof EconomyError) {
      return errorResponse(c, error.status, error.message);
    }
    console.error(`Town economy action failed for ${auth.username}:`, error);
    return errorResponse(c, 500, 'Could not complete this town service.');
  }
});
