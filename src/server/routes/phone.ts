import { randomBytes, randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  PhoneActionResponse,
  PhoneBootstrap,
  PhoneMessage,
  PhoneMessagesResponse,
} from '../../shared/phone';

type ErrorResponse = {
  status: 'error';
  message: string;
};

type ChatKind = 'post' | 'dm' | 'group';

const MAX_MESSAGE_LENGTH = 280;
const MAX_MESSAGES_PER_CHAT = 200;
const MAX_GROUP_MEMBERS = 8;
const CHAT_TTL_SECONDS = 60 * 60 * 24 * 30;

export const phone = new Hono();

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

const userKey = (collection: string, username: string): string =>
  `phone:${collection}:${username.toLowerCase()}`;

const groupMembersKey = (code: string): string => `phone:group:${code}:members`;

const messageKey = (conversationId: string): string =>
  `phone:messages:${conversationId}`;

function normalizeUsername(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const username = value.trim().replace(/^u\//i, '');
  return /^[A-Za-z0-9_-]{3,20}$/.test(username)
    ? username.toLowerCase()
    : undefined;
}

function isChatKind(value: unknown): value is ChatKind {
  return value === 'post' || value === 'dm' || value === 'group';
}

function containsDisallowedControl(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return (
      code <= 8 ||
      (code >= 11 && code <= 12) ||
      (code >= 14 && code <= 31) ||
      code === 127
    );
  });
}

function isPhoneMessage(value: unknown): value is PhoneMessage {
  if (typeof value !== 'object' || value === null) return false;
  if (!('id' in value) || !('username' in value) || !('text' in value)) {
    return false;
  }
  if (!('createdAt' in value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.username === 'string' &&
    typeof value.text === 'string' &&
    typeof value.createdAt === 'number'
  );
}

function errorResponse(
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 429 | 500,
  message: string
) {
  return c.json<ErrorResponse>({ status: 'error', message }, status);
}

async function getUsername(): Promise<string | undefined> {
  const username = await reddit.getCurrentUsername();
  return normalizeUsername(username);
}

async function areFriends(first: string, second: string): Promise<boolean> {
  const [firstFriend, secondFriend] = await Promise.all([
    redis.global.hGet(userKey('friends', first), second),
    redis.global.hGet(userKey('friends', second), first),
  ]);
  return firstFriend !== undefined && secondFriend !== undefined;
}

async function isBlockedEitherWay(
  first: string,
  second: string
): Promise<boolean> {
  const [firstBlocked, secondBlocked] = await Promise.all([
    redis.global.hGet(userKey('blocked', first), second),
    redis.global.hGet(userKey('blocked', second), first),
  ]);
  return firstBlocked !== undefined || secondBlocked !== undefined;
}

async function resolveConversation(
  kind: ChatKind,
  username: string,
  peerValue: unknown,
  codeValue: unknown
): Promise<{ id: string } | { error: string; status: 400 | 403 | 404 }> {
  if (kind === 'post') {
    if (!context.postId) {
      return { error: 'This chat is only available from a game post.', status: 400 };
    }
    return { id: `post:${context.postId}` };
  }

  if (kind === 'dm') {
    const peer = normalizeUsername(peerValue);
    if (!peer || peer === username) {
      return { error: 'Choose a valid friend to message.', status: 400 };
    }
    if (await isBlockedEitherWay(username, peer)) {
      return { error: 'This conversation is unavailable.', status: 403 };
    }
    if (!(await areFriends(username, peer))) {
      return { error: 'You must be mutual friends to start a private chat.', status: 403 };
    }
    const participants = [username, peer].sort();
    return { id: `dm:${participants[0]}:${participants[1]}` };
  }

  if (typeof codeValue !== 'string' || !/^[a-f0-9]{12}$/i.test(codeValue)) {
    return { error: 'Enter a valid group invite code.', status: 400 };
  }
  const code = codeValue.toLowerCase();
  const member = await redis.global.hGet(groupMembersKey(code), username);
  if (member === undefined) {
    return { error: 'You are not a member of this group.', status: 403 };
  }
  await redis.global.expire(groupMembersKey(code), CHAT_TTL_SECONDS);
  return { id: `group:${code}` };
}

phone.get('/bootstrap', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');

  const [friends, friendRequests, blockedUsers, indexedGroups] = await Promise.all([
    redis.global.hGetAll(userKey('friends', username)),
    redis.global.hGetAll(userKey('requests', username)),
    redis.global.hGetAll(userKey('blocked', username)),
    redis.global.hGetAll(userKey('groups', username)),
  ]);
  const groupCodes = Object.keys(indexedGroups);
  const validGroups: string[] = [];
  const staleGroups: string[] = [];

  for (const code of groupCodes) {
    const member = await redis.global.hGet(groupMembersKey(code), username);
    if (member !== undefined) validGroups.push(code);
    else staleGroups.push(code);
  }
  if (staleGroups.length > 0) {
    await redis.global.hDel(userKey('groups', username), staleGroups);
  }

  return c.json<PhoneBootstrap>({
    username,
    postId: context.postId ?? null,
    friends: Object.values(friends),
    friendRequests: Object.values(friendRequests),
    blockedUsers: Object.values(blockedUsers),
    groupCodes: validGroups,
  });
});

phone.get('/messages', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');

  const kind = c.req.query('kind');
  if (!isChatKind(kind)) return errorResponse(c, 400, 'Choose a valid chat.');

  const conversation = await resolveConversation(
    kind,
    username,
    c.req.query('peer'),
    c.req.query('code')
  );
  if ('error' in conversation) {
    return errorResponse(c, conversation.status, conversation.error);
  }

  const [records, blockedUsers] = await Promise.all([
    redis.global.zRange(messageKey(conversation.id), -50, -1),
    redis.global.hKeys(userKey('blocked', username)),
  ]);

  try {
    const messages = records.map(({ member }) => {
      const parsed: unknown = JSON.parse(member);
      if (!isPhoneMessage(parsed)) {
        throw new Error('Stored chat message has an invalid shape.');
      }
      return parsed;
    });
    const blocked = new Set(blockedUsers);
    return c.json<PhoneMessagesResponse>({
      messages: messages.filter(
        (message) => !blocked.has(message.username.toLowerCase())
      ),
    });
  } catch (error) {
    console.error('Phone chat read failed:', error);
    return errorResponse(c, 500, 'Could not load messages.');
  }
});

phone.post('/send', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');

  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  if (!isChatKind(body.kind)) return errorResponse(c, 400, 'Choose a valid chat.');
  if (typeof body.text !== 'string') {
    return errorResponse(c, 400, 'Write a message before sending.');
  }
  const text = body.text.trim();
  if (
    text.length === 0 ||
    text.length > MAX_MESSAGE_LENGTH ||
    containsDisallowedControl(text)
  ) {
    return errorResponse(
      c,
      400,
      `Messages must be 1-${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const conversation = await resolveConversation(
    body.kind,
    username,
    body.peer,
    body.code
  );
  if ('error' in conversation) {
    return errorResponse(c, conversation.status, conversation.error);
  }

  const minuteBucket = Math.floor(Date.now() / 60_000);
  const rateKey = `phone:rate:${username}:${minuteBucket}`;
  const messageCount = await redis.global.incrBy(rateKey, 1);
  if (messageCount === 1) await redis.global.expire(rateKey, 120);
  if (messageCount > 20) {
    return errorResponse(c, 429, 'You are sending messages too quickly. Try again shortly.');
  }

  const message: PhoneMessage = {
    id: randomUUID(),
    username,
    text,
    createdAt: Date.now(),
  };
  const key = messageKey(conversation.id);
  await redis.global.zAdd(key, {
    member: JSON.stringify(message),
    score: message.createdAt,
  });
  const storedCount = await redis.global.zCard(key);
  if (storedCount > MAX_MESSAGES_PER_CHAT) {
    await redis.global.zRemRangeByRank(
      key,
      0,
      storedCount - MAX_MESSAGES_PER_CHAT - 1
    );
  }
  await redis.global.expire(key, CHAT_TTL_SECONDS);

  return c.json<PhoneActionResponse>({ status: 'ok' });
});

phone.post('/friends/request', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  const target = normalizeUsername(body.username);
  if (!target || target === username) {
    return errorResponse(c, 400, 'Enter a valid username other than your own.');
  }

  const user = await reddit.getUserByUsername(target);
  if (!user) return errorResponse(c, 404, 'That Reddit user could not be found.');
  if (await isBlockedEitherWay(username, target)) {
    return errorResponse(c, 403, 'A friend request cannot be sent to this user.');
  }
  if (await areFriends(username, target)) {
    return errorResponse(c, 409, 'You are already friends.');
  }

  const pendingRequest = await redis.global.hGet(
    userKey('requests', target),
    username
  );
  if (pendingRequest !== undefined) {
    return errorResponse(c, 409, 'That user has already sent you a request.');
  }
  await redis.global.hSet(userKey('requests', target), {
    [username]: username,
  });
  return c.json<PhoneActionResponse>({ status: 'ok' });
});

phone.post('/friends/accept', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  const requester = normalizeUsername(body.username);
  if (!requester || requester === username) {
    return errorResponse(c, 400, 'Choose a valid friend request.');
  }

  const pendingRequest = await redis.global.hGet(
    userKey('requests', username),
    requester
  );
  if (pendingRequest === undefined) {
    return errorResponse(c, 404, 'That friend request is no longer available.');
  }
  if (await isBlockedEitherWay(username, requester)) {
    return errorResponse(c, 403, 'This friend request cannot be accepted.');
  }

  await Promise.all([
    redis.global.hSet(userKey('friends', username), { [requester]: requester }),
    redis.global.hSet(userKey('friends', requester), { [username]: username }),
    redis.global.hDel(userKey('requests', username), [requester]),
  ]);
  return c.json<PhoneActionResponse>({ status: 'ok' });
});

phone.post('/friends/remove', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  const target = normalizeUsername(body.username);
  if (!target || target === username) {
    return errorResponse(c, 400, 'Choose a valid friend to remove.');
  }
  if (!(await areFriends(username, target))) {
    return errorResponse(c, 404, 'That friend is no longer in your contacts.');
  }

  await Promise.all([
    redis.global.hDel(userKey('friends', username), [target]),
    redis.global.hDel(userKey('friends', target), [username]),
  ]);
  return c.json<PhoneActionResponse>({ status: 'ok' });
});

phone.post('/friends/block', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  const target = normalizeUsername(body.username);
  if (!target || target === username) {
    return errorResponse(c, 400, 'Choose a valid user to block.');
  }

  await Promise.all([
    redis.global.hSet(userKey('blocked', username), { [target]: target }),
    redis.global.hDel(userKey('friends', username), [target]),
    redis.global.hDel(userKey('friends', target), [username]),
    redis.global.hDel(userKey('requests', username), [target]),
    redis.global.hDel(userKey('requests', target), [username]),
  ]);
  return c.json<PhoneActionResponse>({ status: 'ok' });
});

phone.post('/friends/unblock', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  const target = normalizeUsername(body.username);
  if (!target) return errorResponse(c, 400, 'Choose a valid user to unblock.');

  await redis.global.hDel(userKey('blocked', username), [target]);
  return c.json<PhoneActionResponse>({ status: 'ok' });
});

phone.post('/groups/create', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const code = randomBytes(6).toString('hex');
  const key = groupMembersKey(code);

  await Promise.all([
    redis.global.hSet(key, { [username]: username }),
    redis.global.hSet(userKey('groups', username), { [code]: code }),
  ]);
  await redis.global.expire(key, CHAT_TTL_SECONDS);
  return c.json<PhoneActionResponse>({ status: 'ok', code });
});

phone.post('/groups/join', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  if (typeof body.code !== 'string' || !/^[a-f0-9]{12}$/i.test(body.code)) {
    return errorResponse(c, 400, 'Enter a valid group invite code.');
  }

  const code = body.code.toLowerCase();
  const key = groupMembersKey(code);
  const members = await redis.global.hGetAll(key);
  if (Object.keys(members).length === 0) {
    return errorResponse(c, 404, 'That group could not be found.');
  }
  if (members[username] === undefined && Object.keys(members).length >= MAX_GROUP_MEMBERS) {
    return errorResponse(c, 409, 'That group is full.');
  }

  await Promise.all([
    redis.global.hSet(key, { [username]: username }),
    redis.global.hSet(userKey('groups', username), { [code]: code }),
  ]);
  await redis.global.expire(key, CHAT_TTL_SECONDS);
  return c.json<PhoneActionResponse>({ status: 'ok', code });
});

phone.post('/groups/leave', async (c) => {
  const username = await getUsername();
  if (!username) return errorResponse(c, 401, 'Sign in to use the in-game phone.');
  const body = await readRequestBody(c);
  if (!body) return errorResponse(c, 400, 'Send a valid JSON request.');
  if (typeof body.code !== 'string' || !/^[a-f0-9]{12}$/i.test(body.code)) {
    return errorResponse(c, 400, 'Choose a valid group room.');
  }

  const code = body.code.toLowerCase();
  const key = groupMembersKey(code);
  const member = await redis.global.hGet(key, username);
  if (member === undefined) {
    return errorResponse(c, 404, 'You are not in that group room.');
  }

  await Promise.all([
    redis.global.hDel(key, [username]),
    redis.global.hDel(userKey('groups', username), [code]),
  ]);
  if ((await redis.global.hLen(key)) === 0) {
    await Promise.all([
      redis.global.del(key),
      redis.global.del(messageKey(`group:${code}`)),
    ]);
  } else {
    await redis.global.expire(key, CHAT_TTL_SECONDS);
  }
  return c.json<PhoneActionResponse>({ status: 'ok' });
});
