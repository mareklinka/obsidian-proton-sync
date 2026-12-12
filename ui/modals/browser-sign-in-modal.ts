import type { App } from 'obsidian';
import { Modal, Setting } from 'obsidian';

import { getI18n } from '../../i18n';

export class ProtonBrowserSignInModal extends Modal {
  #finished = false;
  #opened = false;
  #urlInput: HTMLTextAreaElement | null = null;

  public constructor(
    app: App,
    private readonly controller: AbortController
  ) {
    super(app);
  }

  public override onOpen(): void {
    const { t } = getI18n();
    this.#opened = true;
    this.#urlInput = null;
    this.contentEl.empty();
    this.contentEl.createEl('h2', { text: t.modals.browserSignIn.title });
    this.contentEl.createEl('p', { text: t.modals.browserSignIn.preparing });
    this.#addCancel();
  }

  public showSignInUrl(url: string): void {
    if (!this.#opened || this.controller.signal.aborted) {
      return;
    }
    const target = new URL(url);
    if (target.origin !== 'https://account.proton.me' || target.pathname !== '/desktop/login') {
      this.controller.abort();
      return;
    }
    const { t } = getI18n();
    this.contentEl.empty();
    this.contentEl.createEl('h2', { text: t.modals.browserSignIn.title });
    this.contentEl.createEl('p', { text: t.modals.browserSignIn.help });
    this.contentEl.createEl('a', {
      text: t.modals.browserSignIn.openBrowser,
      cls: 'external-link',
      attr: { href: url, target: '_blank', rel: 'noopener noreferrer' }
    });

    // Read-only fallback so the link is always reachable even if clipboard access
    // is unavailable or denied.
    const inputRow = this.contentEl.createEl('div', { cls: 'proton-sync-signin-url-row' });
    this.#urlInput = inputRow.createEl('textarea', {
      cls: 'proton-sync-signin-url',
      attr: { readonly: 'readonly', spellcheck: 'false' }
    });
    this.#urlInput.setAttribute('aria-label', t.modals.browserSignIn.copyLink);
    this.#urlInput.value = url;

    const statusEl = this.contentEl.createEl('p', { cls: 'proton-sync-signin-status' });

    new Setting(this.contentEl).addButton(button => {
      button.setButtonText(t.modals.browserSignIn.copyLink).onClick(() => {
        void this.#copyUrl(url, statusEl);
      });
    });

    this.contentEl.createEl('p', { text: t.modals.browserSignIn.waiting });
    this.#addCancel();
  }

  async #copyUrl(url: string, statusEl: HTMLElement): Promise<void> {
    const { t } = getI18n();
    const input = this.#urlInput;
    try {
      await navigator.clipboard.writeText(url);
      statusEl.setText(t.modals.browserSignIn.copied);
    } catch {
      // Clipboard API unavailable or denied (e.g. non-secure context): select the
      // read-only field so the user can copy with Ctrl/Cmd+C.
      statusEl.setText(t.modals.browserSignIn.copyFailed);
      if (input) {
        input.focus();
        input.select();
      }
    }
  }

  public finish(): void {
    this.#finished = true;
    this.close();
  }

  public override onClose(): void {
    this.#opened = false;
    this.#urlInput = null;
    if (!this.#finished) {
      this.controller.abort();
    }
    this.contentEl.empty();
  }

  #addCancel(): void {
    new Setting(this.contentEl).addButton(button =>
      button.setButtonText(getI18n().t.common.cancel).onClick(() => this.close())
    );
  }
}
