import { navigateTo, requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';
import { PLAYTEST_URL } from '../shared/links';

function requireElement<T extends HTMLElement>(
  id: string,
  elementType: { new (): T }
): T {
  const element = document.getElementById(id);
  if (!(element instanceof elementType)) {
    throw new Error(`The sign-up page is missing ${id}.`);
  }
  return element;
}

const docsLink = requireElement('docs-link', HTMLDivElement);
const playtestLink = requireElement('playtest-link', HTMLDivElement);
const discordLink = requireElement('discord-link', HTMLDivElement);
const startButton = requireElement('start-button', HTMLButtonElement);
const signInButton = requireElement('sign-in-button', HTMLButtonElement);
const retryAuthButton = requireElement('retry-auth', HTMLButtonElement);
const loginStatus = requireElement('login-status', HTMLParagraphElement);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isInitResponse(value: unknown): value is InitResponse {
  return (
    isRecord(value) &&
    value.type === 'init' &&
    typeof value.postId === 'string' &&
    typeof value.count === 'number' &&
    Number.isFinite(value.count) &&
    typeof value.username === 'string' &&
    typeof value.loginUrl === 'string'
  );
}

let loginUrl = 'https://www.reddit.com/login/';

async function checkRedditSignIn(): Promise<void> {
  loginStatus.textContent = 'Checking your Reddit sign-in…';
  signInButton.hidden = true;
  retryAuthButton.hidden = true;
  startButton.hidden = true;

  try {
    const response = await fetch('/api/init');
    const responseText = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error(
        response.ok
          ? 'The sign-in service returned an invalid response.'
          : `Sign-in check failed with status ${response.status}.`
      );
    }
    if (!response.ok || !isInitResponse(payload)) {
      const message =
        isRecord(payload) && typeof payload.message === 'string'
          ? payload.message
          : `Sign-in check failed with status ${response.status}.`;
      throw new Error(message);
    }

    loginUrl = payload.loginUrl;
    if (payload.username === 'anonymous') {
      loginStatus.textContent =
        'Sign in to Reddit, then return here to enter your town.';
      signInButton.hidden = false;
      retryAuthButton.hidden = false;
      return;
    }

    loginStatus.textContent = `Signed in as u/${payload.username}.`;
    startButton.textContent = `Continue as u/${payload.username}`;
    startButton.hidden = false;
  } catch (error) {
    loginStatus.textContent =
      error instanceof Error
        ? `Could not check your Reddit sign-in: ${error.message}`
        : 'Could not check your Reddit sign-in.';
    signInButton.hidden = false;
    retryAuthButton.hidden = false;
  }
}

startButton.addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

signInButton.addEventListener('click', () => {
  navigateTo(loginUrl);
});

retryAuthButton.addEventListener('click', () => {
  void checkRedditSignIn();
});

docsLink.addEventListener('click', () => {
  navigateTo('https://developers.reddit.com/docs');
});

playtestLink.addEventListener('click', () => {
  navigateTo(PLAYTEST_URL);
});

discordLink.addEventListener('click', () => {
  navigateTo('https://discord.com/invite/R7yu2wh9Qz');
});

void checkRedditSignIn();
