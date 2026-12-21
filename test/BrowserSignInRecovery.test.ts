/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const requestMock = vi.hoisted(() => vi.fn<(request: { url: string; method: string }) => Promise<unknown>>());
vi.mock('obsidian', () => ({ requestUrl: requestMock }));

import { authenticateInBrowser } from '../proton/auth/BrowserSignIn';

const APP_VERSION = 'external-drive-obsidiansync@0.3.2-beta.5';
const SELECTOR = 'dummy-selector';
const KEY_PASSWORD = 'dummy-key-password';
const forkCredentials = {
  UID: 'dummy-uid',
  AccessToken: 'dummy-access',
  RefreshToken: 'dummy-refresh',
  UserID: 'user-id'
};

async function encryptFixture(key: Uint8Array): Promise<string> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const cryptoKey = await crypto.subtle.importKey('raw', new Uint8Array(key), 'AES-GCM', false, ['encrypt']);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: new TextEncoder().encode('fork'), tagLength: 128 },
    cryptoKey,
    new TextEncoder().encode(JSON.stringify({ keyPassword: KEY_PASSWORD }))
  );
  return Buffer.concat([Buffer.from(nonce), Buffer.from(encrypted)]).toString('base64');
}

function getFragmentKey(url: string): Uint8Array {
  const payload = new URLSearchParams(new URL(url).hash.slice(1)).get('payload') ?? '';
  return new Uint8Array(Buffer.from(payload.split(':')[2], 'base64'));
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function setupRequests(
  options: {
    initFailure?: boolean;
    userFailure?: boolean;
    cleanupFailure?: boolean;
    pollPlan?: Array<'failure' | 'pending' | 'http' | 'malformed' | 'success'>;
  } = {}
) {
  let forkKey = new Uint8Array(32);
  let polls = 0;
  const onUrl = vi.fn((url: string) => {
    forkKey = getFragmentKey(url);
  });
  requestMock.mockImplementation(async (request: { url: string; method: string }) => {
    const path = new URL(request.url).pathname;
    if (request.method === 'DELETE') {
      if (options.cleanupFailure) {
        throw new Error('cleanup unavailable');
      }
      return { status: 200, json: { Code: 1000 } };
    }
    if (path === '/auth/v4/sessions/forks') {
      if (options.initFailure) {
        throw new Error('initialization unavailable');
      }
      return { status: 200, json: { Selector: SELECTOR, UserCode: 'TEST1234' } };
    }
    if (path === `/auth/v4/sessions/forks/${SELECTOR}`) {
      const behavior = options.pollPlan?.[polls] ?? (polls < 8 ? 'failure' : polls === 8 ? 'pending' : 'success');
      polls++;
      if (behavior === 'failure') {
        throw new Error('network unavailable');
      }
      if (behavior === 'http') {
        return { status: 500, json: { Error: 'terminal' } };
      }
      if (behavior === 'malformed') {
        return { status: 200, json: { Unexpected: true } };
      }
      if (behavior === 'pending') {
        return { status: 422, json: { Code: 2001 } };
      }
      return {
        status: 200,
        json: {
          ...forkCredentials,
          Scopes: ['full'],
          ExpiresIn: 3600,
          Payload: await encryptFixture(forkKey)
        }
      };
    }
    if (path === '/core/v4/users') {
      if (options.userFailure) {
        throw new Error('account request unavailable');
      }
      return {
        status: 200,
        json: {
          User: {
            ID: 'user-id',
            Email: 'dummy@example.test',
            Keys: [{ ID: 'primary-key', Primary: 1, Active: 1 }]
          }
        }
      };
    }
    throw new Error('Unexpected test request');
  });
  return onUrl;
}

async function advanceUntilUrl(onUrl: ReturnType<typeof vi.fn>): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
  expect(onUrl).toHaveBeenCalledOnce();
}

function pollRequests(): Array<{ url: string; method: string }> {
  return requestMock.mock.calls
    .map(([request]) => request)
    .filter(request => request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`));
}

describe('browser sign-in recovery', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    requestMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries transport failures with capped backoff and resets after a pending response', async () => {
    const onUrl = setupRequests({
      pollPlan: [
        'failure',
        'failure',
        'failure',
        'failure',
        'failure',
        'failure',
        'failure',
        'failure',
        'failure',
        'pending',
        'failure',
        'success'
      ]
    });
    const promise = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pollRequests()).toHaveLength(1);
    for (const [index, delay] of [1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000].entries()) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(pollRequests()).toHaveLength(index + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(pollRequests()).toHaveLength(index + 2);
    }
    await vi.advanceTimersByTimeAsync(29_999);
    expect(pollRequests()).toHaveLength(9);
    await vi.advanceTimersByTimeAsync(1);
    expect(pollRequests()).toHaveLength(10);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pollRequests()).toHaveLength(11);
    await vi.advanceTimersByTimeAsync(999);
    expect(pollRequests()).toHaveLength(11);
    await vi.advanceTimersByTimeAsync(1);
    expect(pollRequests()).toHaveLength(12);
    expect(await promise).toMatchObject({ accountName: 'dummy@example.test' });
    expect(onUrl).toHaveBeenCalledOnce();
  });

  it('cancels while a poll retry is waiting', async () => {
    const onUrl = setupRequests();
    const controller = new AbortController();
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, controller.signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pollRequests()).toHaveLength(1);
    controller.abort();
    expect(await outcome).toMatchObject({ reason: 'cancelled' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(pollRequests()).toHaveLength(1);
  });

  it('does not retry a synchronous requestUrl error', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    requestMock.mockImplementation(request => {
      if (request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`)) {
        throw new Error('synchronous runtime failure');
      }
      return normal(request);
    });
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await outcome).toMatchObject({ message: 'Check browser sign-in: network request failed.' });
    expect(pollRequests()).toHaveLength(1);
  });

  it('keeps a delayed rejection terminal after the request timeout', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    requestMock.mockImplementation(request =>
      request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`) ? pendingPoll.promise : normal(request)
    );
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    vi.setSystemTime(Date.now() + 30_000);
    pendingPoll.reject(new Error('late network failure'));
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Check browser sign-in: request timed out. Reconnect to try again.'
    });
    expect(pollRequests()).toHaveLength(1);
  });

  it('revokes a late session after the request timeout without starting another poll', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    requestMock.mockImplementation(request =>
      request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`) ? pendingPoll.promise : normal(request)
    );
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Check browser sign-in: request timed out. Reconnect to try again.'
    });
    pendingPoll.resolve({ status: 200, json: forkCredentials });
    await vi.waitFor(() =>
      expect(
        requestMock.mock.calls.some(([request]) => request.method === 'DELETE' && request.url.endsWith('/auth/v4'))
      ).toBe(true)
    );
    await vi.advanceTimersByTimeAsync(60_000);
    expect(pollRequests()).toHaveLength(1);
    expect(requestMock.mock.calls.some(([request]) => request.url.endsWith('/core/v4/users'))).toBe(false);
  });

  it('starts cleanup before settling a response-driven late response', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    const cleanup = deferred<unknown>();
    const events: Array<string> = [];
    requestMock.mockImplementation(request => {
      if (request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`)) {
        return pendingPoll.promise;
      }
      if (request.method === 'DELETE') {
        events.push('cleanup');
        return cleanup.promise;
      }
      return normal(request);
    });
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => {
      events.push('settled');
      return error;
    });
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    pendingPoll.resolve({ status: 200, json: forkCredentials });
    await vi.waitFor(() => expect(events).toEqual(['cleanup', 'cleanup', 'settled']));
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Browser sign-in expired after 10 minutes. Reconnect to try again.'
    });
    expect(requestMock.mock.calls.some(([request]) => request.url.endsWith('/core/v4/users'))).toBe(false);
    cleanup.resolve({ status: 200, json: { Code: 1000 } });
  });

  it('does not complete sign-in when a poll resolves after the absolute deadline', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    requestMock.mockImplementation(request =>
      request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`) ? pendingPoll.promise : normal(request)
    );
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    pendingPoll.resolve({ status: 200, json: forkCredentials });
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Browser sign-in expired after 10 minutes. Reconnect to try again.'
    });
    expect(requestMock.mock.calls.some(([request]) => request.url.endsWith('/core/v4/users'))).toBe(false);
  });

  it('prefers link expiration when an overdue request timer fires', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    requestMock.mockImplementation(request =>
      request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`) ? pendingPoll.promise : normal(request)
    );
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    await vi.runOnlyPendingTimersAsync();
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Browser sign-in expired after 10 minutes. Reconnect to try again.'
    });
    expect(pollRequests()).toHaveLength(1);
  });

  it('does not wait for late cleanup when cancelled', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    const cleanup = deferred<unknown>();
    requestMock.mockImplementation(request => {
      if (request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`)) {
        return pendingPoll.promise;
      }
      if (request.method === 'DELETE') {
        return cleanup.promise;
      }
      return normal(request);
    });
    const controller = new AbortController();
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, controller.signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    controller.abort();
    expect(await outcome).toMatchObject({ reason: 'cancelled' });
    pendingPoll.resolve({ status: 200, json: forkCredentials });
    await vi.waitFor(() => expect(requestMock.mock.calls.some(([request]) => request.method === 'DELETE')).toBe(true));
    expect(await outcome).toMatchObject({ reason: 'cancelled' });
    cleanup.resolve({ status: 200, json: { Code: 1000 } });
  });

  it('does not retry initialization transport failures', async () => {
    const onUrl = vi.fn();
    requestMock.mockRejectedValue(new Error('initialization unavailable'));
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await vi.advanceTimersByTimeAsync(0);
    expect(await outcome).toMatchObject({ message: 'Start browser sign-in: network request failed.' });
    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(onUrl).not.toHaveBeenCalled();
  });

  it('does not retry account-loading transport failures', async () => {
    const onUrl = setupRequests({ userFailure: true, pollPlan: ['success'] });
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await outcome).toMatchObject({ message: 'Load signed-in account: network request failed.' });
    expect(requestMock.mock.calls.filter(([request]) => request.url.endsWith('/core/v4/users'))).toHaveLength(1);
  });

  it('does not retry cleanup transport failures', async () => {
    const onUrl = setupRequests({ cleanupFailure: true, pollPlan: ['http'] });
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await outcome).toBeInstanceOf(Error);
    await vi.advanceTimersByTimeAsync(60_000);
    const cleanupRequests = requestMock.mock.calls.filter(([request]) => request.method === 'DELETE');
    expect(cleanupRequests).toHaveLength(1);
  });

  it.each(['http', 'malformed'] as const)('does not retry terminal poll %s responses', async behavior => {
    const onUrl = setupRequests({ pollPlan: [behavior] });
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await outcome).toBeInstanceOf(Error);
    expect(pollRequests()).toHaveLength(1);
  });

  it('cancels an in-flight retry without starting another poll', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const retry = deferred<unknown>();
    let polls = 0;
    requestMock.mockImplementation(request => {
      if (request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`)) {
        polls++;
        if (polls === 1) {
          return Promise.reject(new Error('network unavailable'));
        }
        return retry.promise;
      }
      return normal(request);
    });
    const controller = new AbortController();
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, controller.signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(pollRequests()).toHaveLength(2);
    controller.abort();
    expect(await outcome).toMatchObject({ reason: 'cancelled' });
    retry.resolve({ status: 200, json: forkCredentials });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(pollRequests()).toHaveLength(2);
    expect(
      requestMock.mock.calls.some(([request]) => request.method === 'DELETE' && request.url.endsWith('/auth/v4'))
    ).toBe(true);
    expect(
      requestMock.mock.calls.some(([request]) => request.method === 'DELETE' && request.url.includes(SELECTOR))
    ).toBe(true);
    expect(requestMock.mock.calls.some(([request]) => request.url.endsWith('/core/v4/users'))).toBe(false);
  });

  it('expires the link while a deferred retry is pending', async () => {
    const onUrl = setupRequests();
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pollRequests()).toHaveLength(1);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    await vi.runOnlyPendingTimersAsync();
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Browser sign-in expired after 10 minutes. Reconnect to try again.'
    });
    expect(pollRequests()).toHaveLength(1);
  });

  it('treats an actual request timer expiry as terminal', async () => {
    const onUrl = setupRequests();
    const normal = requestMock.getMockImplementation();
    if (!normal) {
      throw new Error('Expected the request fixture');
    }
    const pendingPoll = deferred<unknown>();
    requestMock.mockImplementation(request =>
      request.method === 'GET' && request.url.endsWith(`/${SELECTOR}`) ? pendingPoll.promise : normal(request)
    );
    const outcome = authenticateInBrowser(APP_VERSION, onUrl, new AbortController().signal).catch(error => error);
    await advanceUntilUrl(onUrl);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await outcome).toMatchObject({
      reason: 'timeout',
      message: 'Check browser sign-in: request timed out. Reconnect to try again.'
    });
    expect(pollRequests()).toHaveLength(1);
  });
});
