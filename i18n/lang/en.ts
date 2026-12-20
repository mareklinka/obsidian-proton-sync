/* eslint-disable max-len */
export const en = {
  common: {
    cancel: 'Cancel'
  },
  commands: {
    pushVault: 'Push vault to Proton Drive',
    pullVault: 'Pull vault from Proton Drive'
  },
  ribbon: {
    openSyncActions: 'Proton Drive Sync'
  },
  main: {
    notices: {
      login: {
        credentialsRequired: 'Email and password are required to connect.',
        captchaDataNotProvided: 'Captcha data was not provided. Login aborted.',
        captchaRequired: 'Captcha is required to login. Login aborted.',
        twoFactorRequired: 'Two-factor code is required to login. Login aborted.',
        unsupportedTwoFactor:
          'Password-based sign-in supports authenticator codes. For security keys, use browser sign-in. ' +
          'Keep your security key enabled and use Sign in in browser instead.',
        mailboxPasswordRequired: 'Mailbox password is required to login. Login aborted.',
        masterPasswordRequired: 'Master password is required to protect your session. Login aborted.',
        secureStorageFailed: 'Failed to securely persist encrypted credentials. Login aborted.',
        protonApiCommunicationFailed: (message: string): string =>
          `Failed to communicate with Proton API: ${message}. Login aborted.`
      },
      invalidFolderName: 'Invalid folder name.',
      folderAlreadyExists: 'Folder already exists.',
      myFilesRootNotFound: 'The "My Files" root folder was not found in Proton Drive.',
      setupVaultRootFailed:
        'An error occurred while setting up the vault root folder in Proton Drive. Please try again later.',
      protonApiError: 'Failed to communicate with Proton API.',
      ambiguousSharedPath: 'The specified shared folder path is ambiguous.',
      sharedFolderNotFound: 'The specified shared folder was not found.',
      invalidSharedPath: 'The specified shared folder path is invalid.',
      treeSubscriptionFailed:
        'Failed to subscribe to remote file tree updates. Remote changes may not be detected until you restart Obsidian.',
      disconnected: 'Disconnected from Proton Drive.',
      changeMasterPassword: {
        noPersistedSession: 'No saved encrypted session data found.',
        currentPasswordInvalid: 'Current master password is invalid.',
        persistedDataInvalid: 'Saved session data is invalid. Please sign in again.',
        updateFailed: 'Failed to update master password. Please try again.',
        success: 'Master password updated successfully.'
      }
    }
  },
  actions: {
    notices: {
      pushingStarted: 'Pushing vault to Proton Drive...',
      pushCompleted: 'Push completed.',
      pullStarted: 'Pulling vault data from Proton Drive...',
      pullCompleted: 'Pull completed.',
      signInRequired: 'Please sign in to Proton Drive before syncing.',
      sessionActivationFailed: 'Saved session could not be activated. Please sign in again.',
      sessionInvalidated: 'Your Proton session is no longer valid and has been signed out. Please sign in again.',
      sessionDataInvalid: 'Saved session data is invalid and has been cleared. Please sign in again.',
      masterPasswordRequired: 'Master password is required to activate the saved session.',
      masterPasswordInvalid: 'Master password is invalid or saved encrypted data is corrupted.',
      syncCancelled: 'Sync cancelled.',
      syncAlreadyInProgress: 'A sync is already in progress. Please wait for it to complete.',
      vaultRootUnavailable: 'Vault root ID is not available. Please ensure your Proton account is connected correctly.',
      permissionError:
        'You do not have permission to perform this action. Please check your Proton Drive folder permissions.',
      pushFailed: 'Push failed. Please try again.',
      pullFailed: 'Pull failed. Please try again.'
    },
    confirmation: {
      pushTitle: 'Push vault to Proton Drive',
      pullTitle: 'Pull vault from Proton Drive',
      pushLabel: 'Push',
      pullLabel: 'Pull',
      pruneRemoteLabel: 'Prune remote vault',
      pruneLocalLabel: 'Prune local vault',
      pruneRemoteDescription: 'This will remove all remote files not present locally.',
      pruneLocalDescription: 'This will remove all local files not present in Proton Drive.'
    }
  },
  statusBar: {
    prefix: 'Proton Drive Sync:',
    titles: {
      idle: 'Idle',
      pulling: 'Pull in progress',
      pushing: 'Push in progress',
      auth: 'Authentication in progress'
    }
  },
  auth: {
    labels: {
      connected: 'Connected',
      connecting: 'Connecting',
      error: 'Error',
      disconnected: 'Disconnected'
    }
  },
  settings: {
    title: 'Proton Drive Sync',
    disclaimerTitle: '⚠️ Disclaimer',
    disclaimerBody: 'This plugin is an unofficial, third-party integration with Proton Drive.',
    disclosureCredentials:
      'You will be asked to enter your credentials into this plugin. Passwords or other sensitive information are never stored or logged.',
    connectionStatus: {
      browserButton: 'Browser sign-in',
      name: 'Connection status',
      connectButton: 'Connect',
      connectingButton: 'Connecting...',
      disconnectButton: 'Disconnect',
      changeMasterPasswordButton: 'Change master password'
    },
    remoteVaultRoot: {
      name: 'Remote vault root',
      description1: 'The root folder in Proton Drive where your vault will be synced.',
      description2: 'To use a folder shared with you, use the format:',
      description3: '$shared$/[shared folder name]/[rest of path]',
      placeholder: 'e.g. obsidian-notes/my-vault'
    },
    persistentCache: {
      name: 'Cache remote metadata on this device',
      description:
        'Speeds up repeated syncs by keeping Proton Drive file metadata on disk instead of re-fetching and re-decrypting it every time.',
      warning:
        '⚠️ The cache stores your remote folder structure, file names, authors, sizes and timestamps unencrypted inside your vault. Only enable this on a device you trust.',
      lifecycle:
        'The cache is never uploaded to Proton Drive, and it is destroyed whenever you are signed out or you turn this setting off.'
    },
    fileLogging: {
      name: 'File logging',
      description:
        'When enabled, logs are written to both the developer console and a rotating vault log file (.obsidian/plugins/proton-drive-sync/logs/proton-drive-sync.log).'
    },
    logLevel: {
      name: 'Log level',
      description: 'Minimum log severity for both developer console and file logging.',
      options: {
        debug: 'Debug',
        info: 'Info',
        warn: 'Warn',
        error: 'Error'
      }
    },
    ignoredPaths: {
      name: 'Ignored paths',
      description: 'One glob pattern per line. Paths are relative to vault root and ignored by both push and pull.',
      placeholder: '.obsidian/workspace*\ntemplates/**\n**/*.tmp'
    },
    statusLabels: {
      status: 'Status',
      account: 'Account',
      lastLogin: 'Last login',
      lastRefresh: 'Last refresh',
      expires: 'Expires',
      error: 'Error'
    },
    contributors: {
      title: 'Contributors',
      thankYou: 'Thank you to everyone who has contributed to this project.',
      linkLabel: 'View project contributors'
    }
  },
  modals: {
    browserSignIn: {
      title: 'Sign in with Proton in your browser',
      preparing: 'Preparing a private sign-in link…',
      help:
        'Open Proton Account and sign in with your security key or passkey. ' +
        'Your Proton password and security-key verification stay on Proton’s website.',
      openBrowser: 'Open Proton sign-in',
      copyLink: 'Copy link',
      copied: 'Link copied to clipboard',
      copyFailed: 'Could not copy automatically. Select the link text below and copy it manually.',
      waiting:
        'Keep this dialog and Obsidian open. After you approve sign-in, return here. ' +
        'The plugin will ask for a local master password to protect your saved session. ' +
        'This link expires after 10 minutes. Do not share or copy it into chat.'
    },
    shared: {
      credentialsDisclosure: '⚠️ Your credentials are never stored or logged.'
    },
    login: {
      title: 'Connect to Proton Drive',
      emailName: 'Email',
      emailDescription: 'Your Proton account email address.',
      emailPlaceholder: 'john.shepard@proton.me',
      passwordName: 'Password',
      passwordDescription: 'Never stored. Used only for this login attempt.',
      submit: 'Connect'
    },
    twoFactor: {
      title: 'Two-factor authentication required',
      codeName: '2FA code',
      codeDescription: 'Enter the current code from your authenticator app.',
      codePlaceholder: '123456',
      submit: 'Submit'
    },
    mailboxPassword: {
      title: 'Mailbox password required',
      passwordName: 'Mailbox password',
      passwordDescription: 'Required for Proton accounts that use a separate mailbox password.',
      submit: 'Submit'
    },
    masterPassword: {
      unlockTitle: 'Unlock Proton Drive session',
      setupTitle: 'Set up master password',
      sessionRefreshTitle: 'Re-encrypt refreshed session',
      description: 'A master password is used to protect your Proton Drive session data. Never stored or logged.',
      sessionRefreshDescription:
        'Your session was refreshed and must be securely stored before syncing can continue. Please enter your master password.',
      passwordName: 'Master password',
      passwordDescription:
        'This can be your regular Proton account password or a separate password used only for this purpose.',
      sessionRefreshPasswordDescription:
        'Enter a password to protect your saved Proton Drive session data. This can be your current master password or a new one, if you want to use a different master password from now on.',
      identityTitle: 'Check the account',
      identityAccount: 'You are logging in as',
      identityWarning: 'If this is not your Proton account, do not proceed. Cancel and start the sign-in again.',
      unlockButton: 'Unlock',
      setupButton: 'Continue',
      sessionRefreshButton: 'Continue',
      processingButton: 'Processing...'
    },
    changeMasterPassword: {
      title: 'Change master password',
      description: 'Re-encrypts your saved Proton session locally with a new master password. No re-login required.',
      currentPasswordName: 'Current master password',
      newPasswordName: 'New master password',
      newPasswordDescription:
        'Use a strong password. This password protects your saved session data on this device only.',
      confirmPasswordName: 'Confirm new master password',
      submitButton: 'Change password',
      processingButton: 'Updating...',
      validationRequired: 'Please fill in all password fields.',
      validationMismatch: 'New password and confirmation do not match.',
      validationSamePassword: 'New password must be different from current password.'
    },
    captcha: {
      title: 'CAPTCHA verification required',
      help:
        'Open Proton verification in your browser and complete the CAPTCHA there. ' +
        'Then return to Obsidian and choose Continue. Keep this dialog open while verifying.',
      openBrowser: 'Open CAPTCHA in browser',
      continueButton: 'I completed verification — Continue',
      invalidUrl:
        'Proton did not provide a supported verification link. Cancel and reconnect to request a fresh challenge.',
      iframeTitle: 'Proton CAPTCHA challenge',
      reload: 'Reload CAPTCHA'
    },
    syncAction: {
      title: 'Proton Drive Sync',
      description:
        'Choose whether to push your local vault data to Proton Drive, or pull remote data to local. This operation synchronizes both notes and vault configuration.',
      pushButton: 'Push',
      pullButton: 'Pull'
    },
    syncProgress: {
      title: 'Proton Drive Sync',
      initialMessage: 'No sync operations are currently running.',
      initialDetails: '',
      cancellingMessage: 'Cancelling...',
      cancellingDetails: 'Waiting for the current operation to complete.',
      cancelledMessage: 'Operation cancelled.',
      closeHint: 'You can close this dialog at any time. The sync will continue in the background.',
      completedMessage: 'Operation complete.',
      failedMessage: 'Operation failed.',
      autoCloseMessage: (secondsRemaining: number): string =>
        `All changes have been processed. This dialog will close in ${secondsRemaining} ${secondsRemaining === 1 ? 'second' : 'seconds'}.`
    },
    conflictResolution: {
      title: 'Sync conflict detected',
      affectedPathLabel: 'Affected path',
      conflictingPathLabel: 'Conflicting path',
      applyToAllLabel: 'Apply to all subsequent conflicts',
      applyToAllDescription: 'Reuse this decision for the rest of the current sync operation.',
      skipButton: 'Skip',
      overwriteRemoteButton: 'Overwrite remote',
      overwriteLocalButton: 'Overwrite local',
      contentChangedPush: 'The local file and the remote file both changed since the last sync.',
      contentChangedPull: 'The remote file and the local file both changed since the last sync.',
      missingSnapshotBaselinePush:
        'The remote file differs from the local file, but the last synced remote baseline is unavailable.',
      missingSnapshotBaselinePull:
        'The remote file differs from the local file, but the last synced remote baseline is unavailable.',
      localFolderRemoteFileTypeMismatch: 'A local folder conflicts with a remote file at the same path.',
      localFileRemoteFolderTypeMismatch: 'A local file conflicts with a remote folder at the same path.',
      remoteFolderLocalFileTypeMismatch: 'A remote folder conflicts with a local file at the same path.',
      remoteFileLocalFolderTypeMismatch: 'A remote file conflicts with a local folder at the same path.',
      pruneFileChangedPush: 'The remote file is missing locally, but the remote version changed since the last sync.',
      pruneFileChangedPull: 'The local file is missing remotely, but the local version changed since the last sync.',
      pruneFileMissingSnapshotBaselinePush:
        'The remote file is missing locally, but the last synced remote baseline is unavailable.',
      pruneFileMissingSnapshotBaselinePull:
        'The local file is missing remotely, but the last synced remote baseline is unavailable.',
      pruneFolderChangedPush:
        'The remote folder is missing locally, but an item inside it changed since the last sync.',
      pruneFolderChangedPull:
        'The local folder is missing remotely, but an item inside it changed since the last sync.',
      pruneRemoteFolderLocalFileTypeMismatch:
        'A remote folder conflicts with a local file at the same path while pruning.',
      pruneRemoteFileLocalFolderTypeMismatch:
        'A remote file conflicts with a local folder at the same path while pruning.'
    },
    confirm: {
      cancelTooltip: 'Cancel'
    }
  },
  syncProgressState: {
    idle: {
      message: 'No sync operations are currently running.',
      details: ''
    },
    localTreeBuild: {
      message: 'Scanning local files...',
      details: 'Building local file tree.'
    },
    remoteTreeBuild: {
      message: 'Scanning remote files...',
      details: 'Building remote file tree.'
    },
    diffComputation: {
      message: 'Comparing files...',
      details: 'Determining files to synchronize.'
    },
    applyingChanges: {
      downloading: 'Downloading notes...',
      uploading: 'Uploading notes...',
      details: (processed: number, total: number): string => `Processed ${processed} of ${total} items.`
    },
    fallback: {
      message: 'Synchronizing...'
    }
  }
};

export type TranslationCatalog = typeof en;
