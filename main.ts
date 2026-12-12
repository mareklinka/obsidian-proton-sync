import { Effect, Option } from 'effect';
import { getLanguage, normalizePath, Notice, Plugin } from 'obsidian';
import { type Subscription } from 'rxjs';

import { pullVault, pushVault } from './actions';
import { getI18n, initI18n } from './i18n';
import { getProtonSessionService, initProtonSessionService } from './proton/auth/ProtonSessionService';
import { getPersistentEntitiesCache, initPersistentEntitiesCache } from './proton/drive/PersistentEntitiesCache';
import { getLogger } from './services/ConsoleLogger';
import { getEncryptedSecretStore } from './services/EncryptedSecretStore';
import { initObsidianFileApi } from './services/ObsidianFileApi';
import { initObsidianSecretStore } from './services/ObsidianSecretStore';
import {
  DEFAULT_SYNC_CONTAINER_NAME,
  getObsidianSettingsStore,
  initObsidianSettingsStore
} from './services/ObsidianSettingsStore';
import { getSyncService, initSyncService } from './services/SyncService';
import { initVaultLogSink } from './services/VaultLogSink';
import { promptFromModal } from './ui/modal-prompt';
import { ProtonBrowserSignInModal } from './ui/modals/browser-sign-in-modal';
import { ProtonDriveCaptchaModal } from './ui/modals/captcha-modal';
import { ProtonDriveMailboxPasswordModal } from './ui/modals/mailbox-password-modal';
import { ProtonDriveMasterPasswordModal } from './ui/modals/master-password-modal';
import { type ConfigSyncAction, ProtonDriveSyncActionModal } from './ui/modals/sync-action-modal';
import { getSyncProgressModal, initSyncProgressModal } from './ui/modals/sync-progress-modal';
import { ProtonDriveTwoFactorModal } from './ui/modals/two-factor-modal';
import { ProtonDriveSyncSettingTab } from './ui/settings-tab';
import { createSyncStatusBar, type SyncStatusBarController } from './ui/status-bar';

const PUSH_CONFIG_COMMAND_ID = 'push-vault-config';
const PULL_CONFIG_COMMAND_ID = 'pull-vault-config';

export default class ProtonDriveSyncPlugin extends Plugin {
  readonly #logger = getLogger('Main');
  readonly #defaultRemoteVaultRootPath = normalizePath(`${DEFAULT_SYNC_CONTAINER_NAME}/${this.app.vault.getName()}`);
  #statusBarController: SyncStatusBarController | null = null;
  #browserLoginController: AbortController | null = null;
  #browserLoginModal: ProtonBrowserSignInModal | null = null;

  readonly #subscriptions: Array<Subscription> = [];

  public override async onload(): Promise<void> {
    initI18n(getLanguage());
    const { t } = getI18n();

    this.#logger.info('Loading Proton Drive Sync plugin', this.manifest.version);
    this.#logger.info('Obsidian language:', getLanguage());

    const settings = initObsidianSettingsStore(this.#defaultRemoteVaultRootPath, {
      save: this.saveData.bind(this),
      load: this.loadData.bind(this)
    });

    await settings.load();
    initObsidianSecretStore(this.app.secretStorage);
    initObsidianFileApi(this.app.vault);
    initVaultLogSink(this.app.vault);

    initProtonSessionService(`external-drive-obsidiansync@${this.manifest.version}`);

    initPersistentEntitiesCache(this.app.vault, settings.get('enablePersistentCache'));
    await this.#enforceCacheSessionBinding();

    const syncService = initSyncService(this.app.vault);
    initSyncProgressModal(this.app);

    this.#statusBarController = createSyncStatusBar(this, syncService.state$);

    this.addRibbonIcon('cloud-cog', t.ribbon.openSyncActions, () => {
      void this.#openSyncActionDialog();
    });

    this.addCommand({
      id: PUSH_CONFIG_COMMAND_ID,
      name: t.commands.pushVault,
      icon: 'cloud-upload',
      callback: async () => {
        await this.#executeRegisteredSyncAction('push');
      }
    });

    this.addCommand({
      id: PULL_CONFIG_COMMAND_ID,
      name: t.commands.pullVault,
      icon: 'cloud-download',
      callback: async () => {
        await this.#executeRegisteredSyncAction('pull');
      }
    });

    this.#setupSettingsTab(this);
  }

  public override async onunload(): Promise<void> {
    this.#browserLoginController?.abort();
    this.#browserLoginModal?.finish();
    this.#logger.info('Unloading Proton Drive Sync plugin');
    this.#subscriptions.forEach(subscription => subscription.unsubscribe());
    this.#subscriptions.length = 0;
    this.#statusBarController?.dispose();
    this.#statusBarController = null;
    getProtonSessionService().dispose();
  }

  public async signInWithBrowser(): Promise<void> {
    if (this.#browserLoginController) {
      return;
    }
    const { t } = getI18n();
    const controller = new AbortController();
    const modal = new ProtonBrowserSignInModal(this.app, controller);
    this.#browserLoginController = controller;
    this.#browserLoginModal = modal;
    modal.open();
    try {
      const service = getProtonSessionService();
      await Effect.runPromise(
        service
          .signInViaBrowser(
            url => modal.showSignInUrl(url),
            accountName =>
              promptFromModal(this.app, app => new ProtonDriveMasterPasswordModal(app, 'setup', { accountName })),
            () => modal.finish(),
            controller.signal
          )
          .pipe(
            Effect.tap(() =>
              Effect.sync(() => {
                const session = service.getCurrentSession();
                if (Option.isSome(session)) {
                  const settings = getObsidianSettingsStore();
                  settings.set('lastLoginAt', new Date());
                  settings.set('lastRefreshAt', session.value.lastRefreshAt);
                  settings.set('sessionExpiresAt', session.value.expiresAt);
                }
              })
            ),
            Effect.catchTags({
              BrowserSignInFailure: error =>
                Effect.sync(() => {
                  new Notice(error.message, 15000);
                }),
              MasterPasswordRequiredError: () =>
                Effect.sync(() => {
                  new Notice(t.main.notices.login.masterPasswordRequired);
                }),
              SecretEncryptionFailedError: () =>
                Effect.sync(() => {
                  new Notice(t.main.notices.login.secureStorageFailed);
                })
            })
          )
      );
    } finally {
      modal.finish();
      this.#browserLoginController = null;
      this.#browserLoginModal = null;
    }
  }

  public async signIn(credentials: { email: string; password: string }): Promise<void> {
    const { t } = getI18n();

    if (!credentials.email || !credentials.password) {
      new Notice(t.main.notices.login.credentialsRequired);
      return;
    }

    const app = this.app;

    await Effect.runPromise(
      Effect.gen(function* () {
        yield* getProtonSessionService().signIn(credentials.email.trim(), credentials.password, {
          requestTwoFactorCode: () => promptFromModal(app, _ => new ProtonDriveTwoFactorModal(_)),
          requestMailboxPassword: () => promptFromModal(app, _ => new ProtonDriveMailboxPasswordModal(_)),
          requestCaptchaChallenge: (captchaUrl: string) =>
            promptFromModal(app, _ => new ProtonDriveCaptchaModal(_, captchaUrl)),
          requestMasterPassword: () => promptFromModal(app, _ => new ProtonDriveMasterPasswordModal(_, 'setup'))
        });

        const sessionService = getProtonSessionService();
        const currentSession = sessionService.getCurrentSession();

        if (Option.isSome(currentSession)) {
          const settingsStore = getObsidianSettingsStore();
          settingsStore.set('lastLoginAt', new Date());
          settingsStore.set('lastRefreshAt', new Date());
          settingsStore.set('sessionExpiresAt', currentSession.value.expiresAt);
        }
      }).pipe(
        Effect.catchTags({
          CaptchaDataNotProvidedError: () => Effect.succeed(new Notice(t.main.notices.login.captchaDataNotProvided)),
          CaptchaRequiredError: () => Effect.succeed(new Notice(t.main.notices.login.captchaRequired)),
          TwoFactorCodeRequiredError: () => Effect.succeed(new Notice(t.main.notices.login.twoFactorRequired)),
          UnsupportedTwoFactorMethodError: () =>
            Effect.succeed(new Notice(t.main.notices.login.unsupportedTwoFactor, 15000)),
          EncryptionPasswordRequiredError: () =>
            Effect.succeed(new Notice(t.main.notices.login.mailboxPasswordRequired)),
          MasterPasswordRequiredError: () => Effect.succeed(new Notice(t.main.notices.login.masterPasswordRequired)),
          SecretEncryptionFailedError: () => Effect.succeed(new Notice(t.main.notices.login.secureStorageFailed)),
          ProtonApiCommunicationError: error =>
            Effect.succeed(new Notice(t.main.notices.login.protonApiCommunicationFailed(error.message))),
          CryptographyError: error =>
            Effect.succeed(new Notice(t.main.notices.login.protonApiCommunicationFailed(error.message)))
        })
      )
    );
  }

  public async signOut(): Promise<void> {
    const { t } = getI18n();

    this.#logger.info('Disconnecting from Proton Drive');

    // Local session state (and, via sessionCleared$, the entities cache) is torn down by the service.
    await Effect.runPromise(Effect.result(getProtonSessionService().signOut()));

    new Notice(t.main.notices.disconnected);
  }

  /**
   * The persisted entities cache is only ever allowed to exist alongside a session.
   * Anything else - a crash mid-disconnect, secrets cleared outside the plugin, a
   * logout path that predates this hook - is swept up on load.
   */
  async #enforceCacheSessionBinding(): Promise<void> {
    const encryptedSecretStore = getEncryptedSecretStore();

    this.#subscriptions.push(
      encryptedSecretStore.sessionCleared$.subscribe(() => {
        this.#logger.info('Session cleared, destroying persisted entities cache');
        void getPersistentEntitiesCache().destroy();
      })
    );

    if (!encryptedSecretStore.hasPersistedSessionData()) {
      await getPersistentEntitiesCache().destroy();
    }
  }

  public async changeMasterPassword(credentials: { currentPassword: string; newPassword: string }): Promise<void> {
    const { t } = getI18n();
    const encryptedSecretStore = getEncryptedSecretStore();

    if (!encryptedSecretStore.hasPersistedSessionData()) {
      new Notice(t.main.notices.changeMasterPassword.noPersistedSession);
      return;
    }

    await Effect.runPromise(
      encryptedSecretStore.changeMasterPassword(credentials.currentPassword.trim(), credentials.newPassword).pipe(
        Effect.tap(() => Effect.sync(() => new Notice(t.main.notices.changeMasterPassword.success))),
        Effect.catchTags({
          PersistedSecretsInvalidFormatError: () =>
            Effect.sync(() => new Notice(t.main.notices.changeMasterPassword.persistedDataInvalid)),
          SecretDecryptionFailedError: () =>
            Effect.sync(() => new Notice(t.main.notices.changeMasterPassword.currentPasswordInvalid)),
          SecretEncryptionFailedError: () =>
            Effect.sync(() => new Notice(t.main.notices.changeMasterPassword.updateFailed))
        })
      )
    );
  }

  async #openSyncActionDialog(): Promise<void> {
    const syncService = getSyncService();

    if (syncService.getState().state !== 'idle') {
      getSyncProgressModal().open();
      return;
    }

    const action = await Effect.runPromise(promptFromModal(this.app, app => new ProtonDriveSyncActionModal(app)));
    if (Option.isNone(action)) {
      return;
    }

    await this.#executeRegisteredSyncAction(action.value);
  }

  async #executeRegisteredSyncAction(action: ConfigSyncAction): Promise<void> {
    if (action === 'push') {
      await Effect.runPromise(pushVault(this.app));
    } else if (action === 'pull') {
      await Effect.runPromise(pullVault(this.app));
    }
  }

  #setupSettingsTab(plugin: ProtonDriveSyncPlugin): ProtonDriveSyncSettingTab {
    const settingTab = new ProtonDriveSyncSettingTab(plugin, getProtonSessionService().authState$);

    this.#subscriptions.push(
      settingTab.loggingChanged$.subscribe(() => {}),
      settingTab.disconnect$.subscribe(() => {
        this.signOut();
      }),
      settingTab.login$.subscribe(credentials => {
        this.signIn(credentials);
      }),
      settingTab.browserLogin$.subscribe(() => {
        void this.signInWithBrowser();
      }),
      settingTab.changeMasterPassword$.subscribe(credentials => {
        this.changeMasterPassword(credentials);
      })
    );

    this.addSettingTab(settingTab);

    return settingTab;
  }
}
