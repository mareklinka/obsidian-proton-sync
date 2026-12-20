import { describe, expect, it } from 'vitest';

import { initI18n } from '../i18n';

describe('i18n fallback resolution', () => {
  it('falls back from region locale to base locale and English', () => {
    const service = initI18n('fr-CA');

    expect(service.t.commands.pushVault).toBe('Push vault to Proton Drive');
    expect(service.t.actions.notices.pushCompleted).toBe('Push completed.');
    expect(service.t.settings.disclaimerBody).toBe(
      'This plugin is an unofficial, third-party integration with Proton Drive.'
    );
    expect(service.t.settings.disclosureCredentials).toBe(
      'Password sign-in will require you to enter your Proton credentials. These are never stored or logged.'
    );
    expect(service.t.settings.connectionStatus.browserButton).toBe('Browser sign-in');
    expect(service.t.settings.connectionStatus.connectButton).toBe('Password sign-in');
  });

  it('falls back to English for unknown locales', () => {
    const service = initI18n('xx-ZZ');

    expect(service.t.commands.pullVault).toBe('Pull vault from Proton Drive');
    expect(service.t.modals.login.title).toBe('Sign into Proton Drive');
  });
});
