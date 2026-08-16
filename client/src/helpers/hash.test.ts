import { afterEach, describe, expect, it, vi } from 'vitest';
import { sha256Hex } from './hash';

const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

afterEach(() => {
    if (originalCryptoDescriptor) {
        Object.defineProperty(globalThis, 'crypto', originalCryptoDescriptor);
    } else {
        delete (globalThis as Partial<typeof globalThis>).crypto;
    }
});

describe('sha256Hex', () => {
    it('uses the SHA-256 fallback when Web Crypto is unavailable', async () => {
        Object.defineProperty(globalThis, 'crypto', {
            configurable: true,
            value: {},
        });

        const input = new TextEncoder().encode('abc');

        const result = await sha256Hex(input);

        expect(result).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
        expect(result).toMatch(/^[a-f0-9]{64}$/);
    });

    it('uses Web Crypto when subtle.digest is available', async () => {
        const digest = vi.fn().mockResolvedValue(new Uint8Array(32).fill(0xab).buffer);
        Object.defineProperty(globalThis, 'crypto', {
            configurable: true,
            value: { subtle: { digest } },
        });
        const input = new TextEncoder().encode('abc');

        const result = await sha256Hex(input);

        expect(result).toBe('ab'.repeat(32));
        expect(digest).toHaveBeenCalledWith('SHA-256', input);
    });
});
