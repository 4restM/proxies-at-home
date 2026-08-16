import { sha256 } from '@noble/hashes/sha2.js';

function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(data: Uint8Array<ArrayBuffer>): Promise<string> {
    const subtle = globalThis.crypto?.subtle;

    if (subtle) {
        const digest = await subtle.digest('SHA-256', data);
        return bytesToHex(new Uint8Array(digest));
    }

    return bytesToHex(sha256(data));
}
