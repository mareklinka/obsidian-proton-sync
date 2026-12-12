import { describe, expect, it } from 'vitest';

import { createOpenPgpCrypto } from '../proton/drive/ProtonOpenPgp';

describe('ProtonOpenPgp crypto adapter smoke test', () => {
  it('performs a full key/session/message round trip', async () => {
    const cryptoModule = createOpenPgpCrypto();

    // 1. Generate a drive key.
    const { privateKey, armoredKey } = await cryptoModule.generateKey('test-passphrase', { enableAead: false });
    expect(privateKey).toBeDefined();
    expect(armoredKey).toContain('BEGIN PGP PRIVATE KEY BLOCK');

    // 2. Decrypt (import) the key with passphrase.
    const imported = await cryptoModule.decryptKey(armoredKey, 'test-passphrase');
    expect(imported).toBeDefined();

    // 3. Generate a session key for the key.
    const sessionKey = await cryptoModule.generateSessionKey([imported], { enableAeadWithEncryptionKeys: false });
    expect(sessionKey.data.length).toBeGreaterThan(0);

    // 4. Encrypt session key with the key.
    const { keyPacket } = await cryptoModule.encryptSessionKey(sessionKey, imported);
    expect(keyPacket).toBeInstanceOf(Uint8Array);
    expect(keyPacket.length).toBeGreaterThan(0);

    // 5. Decrypt session key.
    const decryptedSessionKey = await cryptoModule.decryptSessionKey(keyPacket, imported);
    expect(decryptedSessionKey).toBeDefined();
    expect(Array.from(decryptedSessionKey.data)).toEqual(Array.from(sessionKey.data));

    // 6. Encrypt + decrypt a message with session key.
    const plaintext = new TextEncoder().encode('hello proton drive sync');
    const encrypted = await cryptoModule.encryptAndSign(plaintext, sessionKey, [imported], privateKey, {
      enableAeadWithEncryptionKeys: false
    });
    expect(encrypted.encryptedData).toBeInstanceOf(Uint8Array);

    const decrypted = await cryptoModule.decryptAndVerify(encrypted.encryptedData, sessionKey, [imported]);
    expect(new TextDecoder().decode(decrypted.data)).toBe('hello proton drive sync');

    // 7. Armored round trip.
    const armored = await cryptoModule.encryptArmored(plaintext, [imported], sessionKey, {
      enableAeadWithEncryptionKeys: false
    });
    expect(armored.armoredData).toContain('BEGIN PGP MESSAGE');
    const decryptedArmored = await cryptoModule.decryptArmored(armored.armoredData, [imported]);
    expect(new TextDecoder().decode(decryptedArmored)).toBe('hello proton drive sync');

    // 8. Sign + verify.
    const { signature } = await cryptoModule.sign(plaintext, privateKey, 'test-context');
    const verifyResult = await cryptoModule.verify(plaintext, signature, [imported], 'test-context');
    expect(verifyResult.verified).toBeDefined();
  });
});
