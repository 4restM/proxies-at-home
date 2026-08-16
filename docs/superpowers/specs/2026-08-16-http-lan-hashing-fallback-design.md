# Plain-HTTP LAN Hashing Fallback Design

## Problem

The Vite development server listens on the local network over HTTP. Browsers treat an address such as `http://192.168.1.174:5173` as an insecure origin, so Firefox does not expose `crypto.subtle` there. Upload hashing currently calls `crypto.subtle.digest` directly, causing uploads to fail before they reach IndexedDB. Project sharing has three equivalent direct calls and can fail for the same reason.

## Goals

- Support image uploads and project-sharing hashes from plain-HTTP LAN clients.
- Produce the same lowercase SHA-256 hex value on HTTP, HTTPS, localhost, and Electron.
- Preserve existing image IDs, deduplication, and stored share hashes.
- Keep native Web Crypto as the fast path where it is available.

## Non-goals

- Enabling secure-context-only browser features other than SHA-256 hashing.
- Adding HTTPS certificate management to the development server.
- Changing database schemas, hash formats, or existing records.

## Design

Add a focused client helper that accepts a `Uint8Array` and returns a promise for its lowercase SHA-256 hex digest. It will:

1. Use `globalThis.crypto.subtle.digest` when `crypto.subtle` exists.
2. Otherwise use the browser-compatible SHA-256 function from `@noble/hashes`.
3. Convert either implementation's 32-byte result through one shared hex formatter.

The fallback is a real SHA-256 implementation rather than a UUID or non-cryptographic hash, so the same input retains the same 64-character ID in every runtime. `@noble/hashes` will be added as a client dependency using its SHA-2 submodule import.

`hashBlob` will convert the blob's `ArrayBuffer` to a `Uint8Array` and delegate to the shared helper. The three project-sharing hash calculations will encode their JSON as they do today and delegate to the same helper. No caller will access `crypto.subtle` directly.

## Error Handling

Absence of `crypto.subtle` selects the fallback and is not an error. If native Web Crypto exists but rejects a valid SHA-256 operation, the helper will propagate that error rather than silently masking an unexpected runtime failure. Errors from reading a blob or persisting an upload remain handled by their existing callers.

## Testing

- Verify a known SHA-256 test vector and the 64-character lowercase hex format.
- Verify the native path is used when `crypto.subtle.digest` is available.
- Remove `crypto.subtle` in a test and verify the fallback returns the same digest.
- Exercise `hashBlob` with `crypto.subtle` unavailable to reproduce the reported LAN condition.
- Run the relevant client unit tests, the full client test suite, and the production client build.

## Acceptance Criteria

- Uploading a PNG from a client using a plain-HTTP LAN URL no longer throws because `crypto.subtle` is missing.
- The same blob receives the same image ID through native Web Crypto and the fallback.
- Project hashing has no remaining direct dependency on `crypto.subtle`.
- Existing secure-context and Electron behavior remains unchanged.
