# Contributors

This project would not be where it is without the people below. Thank you!

## Philipp Frenzel (@PhilippFrenzel2005)

Philipp contributed the browser sign-in flow for Proton security keys and
passkeys, the CAPTCHA login fixes, and the associated hardening, originally
proposed in [pull request #2](https://github.com/mareklinka/obsidian-proton-sync/pull/2)
(resolves [issue #1](https://github.com/mareklinka/obsidian-proton-sync/issues/1)):

- **Browser sign-in for security keys** — protocol-v3 encrypted session-fork
  flow (`proton/auth/BrowserSignIn.ts`), letting accounts that rely on FIDO2
  security keys or passkeys sign in without the plugin handling their password
  or WebAuthn ceremony.
- **CAPTCHA login fixes** — external-browser verification on
  `verify.proton.me` with strict origin validation (`proton/auth/CaptchaChallenge.ts`),
  bounded to a single challenge and one login retry, replacing the embedded
  iframe that failed on Windows and could loop indefinitely on iPad.
- **Login hardening** — rejection of security-key-only accounts before account
  key loading, 30-second auth request timeouts, sanitized error diagnostics
  (`proton/drive/SafeApiDiagnostic.ts`) that never copy server messages or
  account data, and thorough session revocation on cancellation, timeout, and
  failure.

The changes were adapted onto the current codebase (including the Effect v4
upgrade) and extended with an account-identity confirmation in the master
password prompt, per review feedback on the original PR.

If you use this plugin and find it useful, consider supporting Proton itself:
<https://proton.me/support>
