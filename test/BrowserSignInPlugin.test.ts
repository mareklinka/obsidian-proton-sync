/* eslint-disable @typescript-eslint/explicit-function-return-type */
/* eslint-disable @typescript-eslint/naming-convention */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  modalOpen: vi.fn(),
  modalFinish: vi.fn(),
  notice: vi.fn(),
  modalControllers: [] as Array<AbortController>
}));

vi.mock('obsidian', () => ({
  Plugin: class {
    public app: unknown;
    public manifest: unknown;
    public constructor(app: unknown, manifest: unknown) {
      this.app = app;
      this.manifest = manifest;
    }
  },
  Notice: class {
    public constructor(message: string, timeout?: number) {
      mocks.notice(message, timeout);
    }
  },
  getLanguage: () => 'en',
  normalizePath: (path: string) => path,
  requestUrl: mocks.request
}));

vi.mock('../ui/modals/browser-sign-in-modal', () => ({
  ProtonBrowserSignInModal: class {
    public constructor(_app: unknown, controller: AbortController) {
      mocks.modalControllers.push(controller);
    }
    public open(): void {
      mocks.modalOpen();
    }
    public showSignInUrl(_url: string): void {}
    public finish(): void {
      mocks.modalFinish();
    }
  }
}));

vi.mock('../ui/modal-prompt', () => ({ promptFromModal: vi.fn() }));
vi.mock('../services/ConsoleLogger', () => ({ getLogger: () => ({ info: vi.fn() }) }));
vi.mock('../services/ObsidianSettingsStore', () => ({
  DEFAULT_SYNC_CONTAINER_NAME: 'obsidian-notes',
  getObsidianSettingsStore: () => ({ set: vi.fn() })
}));
vi.mock('../services/EncryptedSecretStore', () => ({
  getEncryptedSecretStore: () => ({
    persistSessionData: vi.fn(),
    clearSessionData: vi.fn(),
    cancelScheduledLock: vi.fn(),
    getUnlockedSessionData: vi.fn()
  })
}));

vi.mock('../actions', () => ({ pullVault: vi.fn(), pushVault: vi.fn() }));
vi.mock('../services/ObsidianFileApi', () => ({ initObsidianFileApi: vi.fn() }));
vi.mock('../services/ObsidianSecretStore', () => ({ initObsidianSecretStore: vi.fn() }));
vi.mock('../services/SyncService', () => ({ getSyncService: vi.fn(), initSyncService: vi.fn() }));
vi.mock('../services/VaultLogSink', () => ({ initVaultLogSink: vi.fn() }));
vi.mock('../proton/drive/PersistentEntitiesCache', () => ({
  getPersistentEntitiesCache: vi.fn(),
  initPersistentEntitiesCache: vi.fn()
}));
vi.mock('../ui/modals/captcha-modal', () => ({ ProtonDriveCaptchaModal: vi.fn() }));
vi.mock('../ui/modals/mailbox-password-modal', () => ({ ProtonDriveMailboxPasswordModal: vi.fn() }));
vi.mock('../ui/modals/master-password-modal', () => ({ ProtonDriveMasterPasswordModal: vi.fn() }));
vi.mock('../ui/modals/sync-action-modal', () => ({ ProtonDriveSyncActionModal: vi.fn() }));
vi.mock('../ui/modals/sync-progress-modal', () => ({ getSyncProgressModal: vi.fn(), initSyncProgressModal: vi.fn() }));
vi.mock('../ui/modals/two-factor-modal', () => ({ ProtonDriveTwoFactorModal: vi.fn() }));
vi.mock('../ui/settings-tab', () => ({ ProtonDriveSyncSettingTab: vi.fn() }));
vi.mock('../ui/status-bar', () => ({ createSyncStatusBar: vi.fn() }));

import ProtonDriveSyncPlugin from '../main.ts';

const APP_VERSION = 'external-drive-obsidiansync@1.0.0';
const SELECTOR = 'dummy-selector';

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('browser sign-in plugin recovery integration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.modalControllers.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the modal open with no terminal notice through a real poll retry', async () => {
    const pendingPoll = deferred<unknown>();
    let polls = 0;
    mocks.request.mockImplementation((request: { url: string; method: string }) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'DELETE') {
        return Promise.resolve({ status: 200, json: { Code: 1000 } });
      }
      if (path === '/auth/v4/sessions/forks') {
        return Promise.resolve({ status: 200, json: { Selector: SELECTOR, UserCode: 'TEST1234' } });
      }
      if (path === `/auth/v4/sessions/forks/${SELECTOR}`) {
        polls++;
        if (polls === 1) {
          return Promise.reject(new Error('network unavailable'));
        }
        return pendingPoll.promise;
      }
      return Promise.reject(new Error('Unexpected test request'));
    });

    const { initProtonSessionService } = await import('../proton/auth/ProtonSessionService.ts');
    initProtonSessionService(APP_VERSION);
    const plugin = new ProtonDriveSyncPlugin({ vault: { getName: () => 'vault' } }, { version: '1.0.0' });

    const signInPromise = plugin.signInWithBrowser();
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.modalOpen).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(0);
    expect(polls).toBe(1);

    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(0);
    expect(polls).toBe(2);
    expect(mocks.modalFinish).not.toHaveBeenCalled();
    expect(mocks.notice).not.toHaveBeenCalled();

    expect(mocks.modalControllers).toHaveLength(1);
    mocks.modalControllers[0].abort();
    await vi.advanceTimersByTimeAsync(0);
    await signInPromise;
    expect(mocks.modalFinish).toHaveBeenCalledOnce();
  });
});
