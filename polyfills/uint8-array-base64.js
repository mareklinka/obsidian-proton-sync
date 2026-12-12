/**
 * Polyfill for the ES2024 `Uint8Array.prototype.toBase64` and
 * `Uint8Array.fromBase64` methods.
 *
 * The @protontech/drive-sdk relies on these methods in its crypto and upload
 * code paths. They are not available in all runtimes Obsidian supports, so we
 * provide a minimal standard-compliant implementation.
 */

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const lookup = new Uint8Array(256).fill(255);
for (let i = 0; i < BASE64_CHARS.length; i++) {
  lookup[BASE64_CHARS.charCodeAt(i)] = i;
}
// Base64url alphabet is accepted as well, matching the WHATWG spec.
lookup['-'.charCodeAt(0)] = 62;
lookup['_'.charCodeAt(0)] = 63;

function encodeBase64(bytes) {
  let result = '';
  const length = bytes.length;
  let i = 0;

  for (; i + 2 < length; i += 3) {
    const triplet = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    result +=
      BASE64_CHARS[(triplet >> 18) & 63] +
      BASE64_CHARS[(triplet >> 12) & 63] +
      BASE64_CHARS[(triplet >> 6) & 63] +
      BASE64_CHARS[triplet & 63];
  }

  const remaining = length - i;
  if (remaining === 1) {
    const triplet = bytes[i] << 16;
    result += BASE64_CHARS[(triplet >> 18) & 63] + BASE64_CHARS[(triplet >> 12) & 63] + '==';
  } else if (remaining === 2) {
    const triplet = (bytes[i] << 16) | (bytes[i + 1] << 8);
    result +=
      BASE64_CHARS[(triplet >> 18) & 63] + BASE64_CHARS[(triplet >> 12) & 63] + BASE64_CHARS[(triplet >> 6) & 63] + '=';
  }

  return result;
}

function decodeBase64(base64) {
  // Strip padding and whitespace; tolerate both padding styles.
  const cleaned = base64.replace(/[\s=]/g, '');
  const padding = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned + '='.repeat(padding);

  const byteLength = Math.floor((padded.length * 3) / 4) - (padded.endsWith('==') ? 2 : padded.endsWith('=') ? 1 : 0);
  const bytes = new Uint8Array(byteLength);

  let byteIndex = 0;
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = lookup[padded.charCodeAt(i)];
    const c1 = lookup[padded.charCodeAt(i + 1)];
    const c2 = lookup[padded.charCodeAt(i + 2)];
    const c3 = lookup[padded.charCodeAt(i + 3)];

    const triplet = (c0 << 18) | (c1 << 12) | ((c2 === 255 ? 0 : c2) << 6) | (c3 === 255 ? 0 : c3);

    if (byteIndex < byteLength) {
      bytes[byteIndex++] = (triplet >> 16) & 255;
    }
    if (byteIndex < byteLength) {
      bytes[byteIndex++] = (triplet >> 8) & 255;
    }
    if (byteIndex < byteLength) {
      bytes[byteIndex++] = triplet & 255;
    }
  }

  return bytes;
}

if (typeof Uint8Array.prototype.toBase64 !== 'function') {
  // eslint-disable-next-line no-extend-native
  Object.defineProperty(Uint8Array.prototype, 'toBase64', {
    value: function toBase64() {
      return encodeBase64(this);
    },
    writable: true,
    configurable: true
  });
}

if (typeof Uint8Array.fromBase64 !== 'function') {
  // eslint-disable-next-line no-extend-native
  Uint8Array.fromBase64 = function fromBase64(base64) {
    return decodeBase64(String(base64));
  };
}

export {};
