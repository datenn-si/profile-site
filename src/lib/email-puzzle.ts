import { leadingZeroBits, sha256 } from '@/lib/sha256';

export const EMAIL_POW_DIFFICULTY = 19;

export type EmailPuzzle = {
  salt: string;
  iv: string;
  ciphertext: string;
  difficulty: number;
};

const cache = new Map<string, Promise<EmailPuzzle>>();

function base64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

/** Encrypt the address under a key that takes proof-of-work to find, so
 *  harvesting it costs the same computation for every visitor. The first
 *  counter whose hash meets the difficulty is the key, which makes the
 *  search deterministic between build time and the browser. */
export function createEmailPuzzle(email: string): Promise<EmailPuzzle> {
  const cached = cache.get(email);
  if (cached) return cached;
  const puzzle = (async () => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const input = new Uint8Array(20);
    input.set(salt);
    const view = new DataView(input.buffer);
    let keyBytes: Uint8Array<ArrayBuffer> | undefined;
    for (let counter = 0; ; counter++) {
      view.setUint32(16, counter);
      const hash = sha256(input);
      if (leadingZeroBits(hash) >= EMAIL_POW_DIFFICULTY) {
        keyBytes = hash;
        break;
      }
    }
    const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(email)),
    );
    return {
      salt: base64(salt),
      iv: base64(iv),
      ciphertext: base64(ciphertext),
      difficulty: EMAIL_POW_DIFFICULTY,
    };
  })();
  cache.set(email, puzzle);
  return puzzle;
}
