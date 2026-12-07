import type {
  PhoneActionResponse,
  PhoneBootstrap,
  PhoneMessage,
  PhoneMessagesResponse,
} from '../shared/phone';

type PhoneView = 'post' | 'friends' | 'groups';

type ChatSelection =
  | { kind: 'post' }
  | { kind: 'dm'; peer: string }
  | { kind: 'group'; code: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isPhoneBootstrap(value: unknown): value is PhoneBootstrap {
  if (!isRecord(value)) return false;
  return (
    typeof value.username === 'string' &&
    (typeof value.postId === 'string' || value.postId === null) &&
    isStringArray(value.friends) &&
    isStringArray(value.friendRequests) &&
    isStringArray(value.blockedUsers) &&
    isStringArray(value.groupCodes)
  );
}

function isPhoneMessage(value: unknown): value is PhoneMessage {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.username === 'string' &&
    typeof value.text === 'string' &&
    typeof value.createdAt === 'number'
  );
}

function isPhoneMessagesResponse(value: unknown): value is PhoneMessagesResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.messages) &&
    value.messages.every(isPhoneMessage)
  );
}

function isPhoneActionResponse(value: unknown): value is PhoneActionResponse {
  return (
    isRecord(value) &&
    value.status === 'ok' &&
    (value.code === undefined || typeof value.code === 'string')
  );
}

function isErrorResponse(
  value: unknown
): value is { status: 'error'; message: string } {
  return (
    isRecord(value) &&
    value.status === 'error' &&
    typeof value.message === 'string'
  );
}

async function request(
  path: string,
  method: 'GET' | 'POST' = 'GET',
  body?: Record<string, string>
): Promise<unknown> {
  const options: RequestInit = { method };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path, options);
  const data: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      isErrorResponse(data) ? data.message : `Request failed (${response.status}).`
    );
  }
  return data;
}

const toggleButton = document.getElementById('phone-toggle');
const panel = document.getElementById('phone-panel');
const closeButton = document.getElementById('phone-close');
const statusElement = document.getElementById('phone-status');
const content = document.getElementById('phone-content');

if (
  !(toggleButton instanceof HTMLButtonElement) ||
  !(panel instanceof HTMLElement) ||
  !(closeButton instanceof HTMLButtonElement) ||
  !(statusElement instanceof HTMLElement) ||
  !(content instanceof HTMLElement)
) {
  throw new Error('The in-game phone UI is missing required elements.');
}

const phoneToggle = toggleButton;
const phonePanel = panel;
const phoneStatus = statusElement;
const phoneContent = content;

let bootstrap: PhoneBootstrap | undefined;
let activeView: PhoneView = 'post';
let activeChat: ChatSelection | undefined;
let activeMessages: HTMLElement | undefined;
let chatVersion = 0;
let activeLoadVersion: number | undefined;
let latestInviteCode: string | undefined;

function setStatus(message: string): void {
  phoneStatus.textContent = message;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tagName);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function actionButton(
  text: string,
  className: string,
  onClick: () => void
): HTMLButtonElement {
  const button = element('button', `phone-action ${className}`, text);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function setActiveTab(view: PhoneView): void {
  activeView = view;
  activeChat = undefined;
  activeMessages = undefined;
  chatVersion += 1;
  for (const button of document.querySelectorAll('button[data-phone-view]')) {
    if (!(button instanceof HTMLButtonElement)) continue;
    button.setAttribute('aria-pressed', String(button.dataset.phoneView === view));
  }
  setStatus(
    bootstrap ? `Signed in as u/${bootstrap.username}` : 'Connecting your phone…'
  );
}

function makeChatQuery(selection: ChatSelection): string {
  const query = new URLSearchParams({ kind: selection.kind });
  if (selection.kind === 'dm') query.set('peer', selection.peer);
  if (selection.kind === 'group') query.set('code', selection.code);
  return `/api/phone/messages?${query.toString()}`;
}

function makeMessageBody(
  selection: ChatSelection,
  text: string
): Record<string, string> {
  const body: Record<string, string> = { kind: selection.kind, text };
  if (selection.kind === 'dm') body.peer = selection.peer;
  if (selection.kind === 'group') body.code = selection.code;
  return body;
}

async function loadMessages(
  selection: ChatSelection,
  container: HTMLElement,
  version: number
): Promise<void> {
  if (activeLoadVersion === version) return;
  activeLoadVersion = version;
  try {
    const data = await request(makeChatQuery(selection));
    if (!isPhoneMessagesResponse(data)) {
      throw new Error('The server returned an invalid chat response.');
    }
    if (version !== chatVersion) return;

    const stickToBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 48;
    container.replaceChildren();
    if (data.messages.length === 0) {
      container.append(element('p', 'phone-copy', 'No messages yet. Say hello!'));
    }
    for (const message of data.messages) {
      const isOwnMessage =
        message.username.toLowerCase() === bootstrap?.username.toLowerCase();
      const wrapper = element(
        'article',
        `chat-message${isOwnMessage ? ' mine' : ''}`
      );
      const author = element('span', 'chat-message-author', `u/${message.username}`);
      const text = element('p', 'chat-message-text', message.text);
      const time = element(
        'time',
        'chat-message-time',
        new Date(message.createdAt).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })
      );
      time.dateTime = new Date(message.createdAt).toISOString();
      wrapper.append(author, text, time);
      if (!isOwnMessage) {
        wrapper.append(
          actionButton('Block', 'danger chat-message-block', () => {
            void request('/api/phone/friends/block', 'POST', {
              username: message.username,
            })
              .then(async (result) => {
                if (!isPhoneActionResponse(result)) {
                  throw new Error('The server returned an invalid response.');
                }
                await refreshBootstrap();
                setStatus(`u/${message.username} was blocked.`);
                await loadMessages(selection, container, version);
              })
              .catch((error: unknown) => {
                setStatus(
                  error instanceof Error ? error.message : 'Could not block this user.'
                );
              });
          })
        );
      }
      container.append(wrapper);
    }
    if (stickToBottom) container.scrollTop = container.scrollHeight;
  } catch (error) {
    if (version === chatVersion) {
      setStatus(error instanceof Error ? error.message : 'Could not load messages.');
    }
  } finally {
    if (activeLoadVersion === version) activeLoadVersion = undefined;
  }
}

function openChat(
  selection: ChatSelection,
  title: string,
  onBack?: () => void
): void {
  activeChat = selection;
  chatVersion += 1;
  const version = chatVersion;
  phoneContent.replaceChildren();

  if (onBack) {
    const back = actionButton('‹ Back', 'secondary chat-back', onBack);
    phoneContent.append(back);
  }
  phoneContent.append(element('h3', undefined, title));

  const messages = element('div', 'chat-messages');
  messages.setAttribute('role', 'log');
  messages.setAttribute('aria-live', 'polite');
  phoneContent.append(messages);
  activeMessages = messages;

  const form = element('form', 'phone-form');
  const input = element('textarea');
  input.name = 'message';
  input.maxLength = 280;
  input.rows = 2;
  input.placeholder = 'Write a message…';
  input.setAttribute('aria-label', 'Write a message');
  const send = element('button', undefined, 'Send');
  send.type = 'submit';
  form.append(input, send);
  phoneContent.append(form);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    send.disabled = true;
    void request('/api/phone/send', 'POST', makeMessageBody(selection, text))
      .then((data) => {
        if (!isPhoneActionResponse(data)) {
          throw new Error('The server returned an invalid send response.');
        }
        input.value = '';
        setStatus('Message sent.');
        return loadMessages(selection, messages, version);
      })
      .catch((error: unknown) => {
        setStatus(error instanceof Error ? error.message : 'Could not send message.');
      })
      .finally(() => {
        send.disabled = false;
        input.focus();
      });
  });

  void loadMessages(selection, messages, version);
}

async function refreshBootstrap(): Promise<void> {
  const data = await request('/api/phone/bootstrap');
  if (!isPhoneBootstrap(data)) {
    throw new Error('The server returned invalid phone data.');
  }
  bootstrap = data;
}

function appendListRow(
  list: HTMLElement,
  label: string,
  actions: HTMLButtonElement[]
): void {
  const row = element('div', 'phone-list-row');
  row.append(element('span', undefined, label));
  const actionContainer = element('div', 'phone-list-actions');
  actionContainer.append(...actions);
  row.append(actionContainer);
  list.append(row);
}

function copyInviteCode(code: string): void {
  if (!navigator.clipboard) {
    setStatus('Clipboard unavailable. Select and copy the invite code.');
    return;
  }
  void navigator.clipboard
    .writeText(code)
    .then(() => setStatus('Invite code copied.'))
    .catch(() => setStatus('Could not copy. Select and copy the invite code.'));
}

async function runAction(
  path: string,
  body: Record<string, string>,
  successMessage: string,
  onSuccess: () => void
): Promise<void> {
  try {
    const data = await request(path, 'POST', body);
    if (!isPhoneActionResponse(data)) {
      throw new Error('The server returned an invalid response.');
    }
    await refreshBootstrap();
    onSuccess();
    setStatus(successMessage);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'That action could not be completed.');
  }
}

function renderPostChat(): void {
  setActiveTab('post');
  phoneContent.replaceChildren();
  phoneContent.append(
    element('p', 'phone-copy', 'Everyone playing this Reddit post can see this chat.')
  );
  if (!bootstrap?.postId) {
    phoneContent.append(
      element('p', 'phone-copy', 'Town chat is available when you open a game post.')
    );
    return;
  }
  openChat({ kind: 'post' }, 'Town chat');
}

function renderFriends(): void {
  setActiveTab('friends');
  phoneContent.replaceChildren();
  phoneContent.append(
    element(
      'p',
      'phone-copy',
      'Add friends by Reddit username. Private messages are available after they accept.'
    )
  );

  const addForm = element('form', 'phone-form');
  const usernameInput = element('input');
  usernameInput.name = 'username';
  usernameInput.placeholder = 'Reddit username';
  usernameInput.autocomplete = 'off';
  usernameInput.setAttribute('aria-label', 'Reddit username');
  const addButton = element('button', undefined, 'Add');
  addButton.type = 'submit';
  addForm.append(usernameInput, addButton);
  phoneContent.append(addForm);
  addForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const username = usernameInput.value.trim();
    if (!username) return;
    void runAction(
      '/api/phone/friends/request',
      { username },
      'Friend request sent.',
      renderFriends
    );
  });

  const requestsHeading = element('h3', undefined, 'Requests');
  const requests = element('div', 'phone-list');
  phoneContent.append(requestsHeading, requests);
  if (bootstrap && bootstrap.friendRequests.length === 0) {
    requests.append(element('p', 'phone-copy', 'No pending requests.'));
  }
  for (const username of bootstrap?.friendRequests ?? []) {
    appendListRow(requests, `u/${username}`, [
      actionButton('Accept', '', () => {
        void runAction(
          '/api/phone/friends/accept',
          { username },
          `You and u/${username} are friends.`,
          renderFriends
        );
      }),
    ]);
  }

  const friendsHeading = element('h3', undefined, 'Friends');
  const friends = element('div', 'phone-list');
  phoneContent.append(friendsHeading, friends);
  if (bootstrap && bootstrap.friends.length === 0) {
    friends.append(element('p', 'phone-copy', 'Your contact list is empty for now.'));
  }
  for (const username of bootstrap?.friends ?? []) {
    appendListRow(friends, `u/${username}`, [
      actionButton('Message', '', () => {
        openChat(
          { kind: 'dm', peer: username },
          `u/${username}`,
          renderFriends
        );
      }),
      actionButton('Unfriend', 'secondary', () => {
        void runAction(
          '/api/phone/friends/remove',
          { username },
          `u/${username} was removed from your friends.`,
          renderFriends
        );
      }),
      actionButton('Block', 'danger', () => {
        void runAction(
          '/api/phone/friends/block',
          { username },
          `u/${username} was blocked.`,
          renderFriends
        );
      }),
    ]);
  }

  const blockedHeading = element('h3', undefined, 'Blocked');
  const blocked = element('div', 'phone-list');
  phoneContent.append(blockedHeading, blocked);
  if (bootstrap && bootstrap.blockedUsers.length === 0) {
    blocked.append(element('p', 'phone-copy', 'No blocked players.'));
  }
  for (const username of bootstrap?.blockedUsers ?? []) {
    appendListRow(blocked, `u/${username}`, [
      actionButton('Unblock', 'secondary', () => {
        void runAction(
          '/api/phone/friends/unblock',
          { username },
          `u/${username} was unblocked.`,
          renderFriends
        );
      }),
    ]);
  }
}

function renderGroups(): void {
  setActiveTab('groups');
  phoneContent.replaceChildren();
  phoneContent.append(
    element(
      'p',
      'phone-copy',
      'Create a private room and share its invite code with friends. Rooms expire after 30 days of inactivity.'
    )
  );

  if (latestInviteCode) {
    const invite = element('div', 'phone-invite');
    invite.append(
      element('span', 'phone-copy', 'Invite code'),
      element('code', 'phone-invite-code', latestInviteCode),
      actionButton('Copy code', 'secondary', () =>
        copyInviteCode(latestInviteCode ?? '')
      )
    );
    phoneContent.append(invite);
  }

  const createButton = actionButton('Create private room', '', () => {
    void request('/api/phone/groups/create', 'POST', {})
      .then(async (data) => {
        if (!isPhoneActionResponse(data) || !data.code) {
          throw new Error('The server did not return a room invite code.');
        }
        await refreshBootstrap();
        latestInviteCode = data.code;
        renderGroups();
        setStatus(`Room created. Share invite code: ${data.code}`);
      })
      .catch((error: unknown) => {
        setStatus(error instanceof Error ? error.message : 'Could not create a room.');
      });
  });
  phoneContent.append(createButton);

  const joinForm = element('form', 'phone-form');
  const codeInput = element('input');
  codeInput.name = 'code';
  codeInput.placeholder = '12-character invite code';
  codeInput.maxLength = 12;
  codeInput.autocomplete = 'off';
  codeInput.setAttribute('aria-label', 'Group invite code');
  const joinButton = element('button', undefined, 'Join');
  joinButton.type = 'submit';
  joinForm.append(codeInput, joinButton);
  phoneContent.append(joinForm);
  joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const code = codeInput.value.trim();
    if (!code) return;
    void runAction(
      '/api/phone/groups/join',
      { code },
      'Joined the private room.',
      renderGroups
    );
  });

  phoneContent.append(element('h3', undefined, 'Your rooms'));
  const rooms = element('div', 'phone-list');
  phoneContent.append(rooms);
  if (bootstrap && bootstrap.groupCodes.length === 0) {
    rooms.append(element('p', 'phone-copy', 'You have not joined a private room.'));
  }
  for (const code of bootstrap?.groupCodes ?? []) {
    appendListRow(rooms, `Room ${code.slice(0, 6)}…`, [
      actionButton('Copy', 'secondary', () => copyInviteCode(code)),
      actionButton('Open', '', () => {
        openChat({ kind: 'group', code }, 'Private room', renderGroups);
      }),
      actionButton('Leave', 'danger', () => {
        void runAction(
          '/api/phone/groups/leave',
          { code },
          'You left the private room.',
          renderGroups
        );
      }),
    ]);
  }
}

function showView(view: PhoneView): void {
  if (view === 'post') renderPostChat();
  if (view === 'friends') renderFriends();
  if (view === 'groups') renderGroups();
}

phoneToggle.addEventListener('click', () => {
  phonePanel.hidden = !phonePanel.hidden;
  phoneToggle.setAttribute('aria-expanded', String(!phonePanel.hidden));
  if (!phonePanel.hidden) {
    closeButton.focus();
    void refreshBootstrap()
      .then(() => {
        showView(activeView);
      })
      .catch((error: unknown) => {
        setStatus(error instanceof Error ? error.message : 'Could not connect your phone.');
      });
  }
});

closeButton.addEventListener('click', () => {
  phonePanel.hidden = true;
  phoneToggle.setAttribute('aria-expanded', 'false');
  phoneToggle.focus();
});

window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || phonePanel.hidden) return;
  phonePanel.hidden = true;
  phoneToggle.setAttribute('aria-expanded', 'false');
  phoneToggle.focus();
});

for (const button of document.querySelectorAll('button[data-phone-view]')) {
  if (!(button instanceof HTMLButtonElement)) continue;
  button.addEventListener('click', () => {
    const view = button.dataset.phoneView;
    if (view === 'post' || view === 'friends' || view === 'groups') showView(view);
  });
}

window.setInterval(() => {
  if (!phonePanel.hidden && activeChat && activeMessages) {
    void loadMessages(activeChat, activeMessages, chatVersion);
  }
}, 3000);

window.setInterval(() => {
  if (phonePanel.hidden || activeChat) return;
  void refreshBootstrap()
    .then(() => {
      if (activeView === 'friends') renderFriends();
      if (activeView === 'groups') renderGroups();
    })
    .catch((error: unknown) => {
      setStatus(error instanceof Error ? error.message : 'Could not refresh your phone.');
    });
}, 15000);

showView('post');
