import { leadingZeroBits, sha256 } from '@/lib/sha256';

function bytes(base64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

const container = document.querySelector<HTMLElement>('[data-email-pow]');
const button = container?.querySelector<HTMLButtonElement>('[data-email-reveal]');
const output = container?.querySelector<HTMLElement>('[data-email-output]');
const text = container?.querySelector<HTMLElement>('[data-email-text]');

if (container && button && output && text) {
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = container.dataset.revealingLabel ?? '';
    const difficulty = Number(container.dataset.difficulty);
    const input = new Uint8Array(20);
    input.set(bytes(container.dataset.salt ?? ''));
    const view = new DataView(input.buffer);
    let keyBytes: Uint8Array<ArrayBuffer> | undefined;
    for (let counter = 0; ; counter++) {
      view.setUint32(16, counter);
      const hash = sha256(input);
      if (leadingZeroBits(hash) >= difficulty) {
        keyBytes = hash;
        break;
      }
      // Yield regularly so the page stays responsive while computing.
      if (counter % 4096 === 4095) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(container.dataset.iv ?? '') },
      key,
      bytes(container.dataset.ciphertext ?? ''),
    );
    text.textContent = new TextDecoder().decode(plain);
    button.remove();
    output.classList.remove('hidden!');
  });
}
