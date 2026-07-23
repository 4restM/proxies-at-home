# Cardback Bleed Detection and Existing-Data Repair Design

## Problem

Cardback uploads currently bypass bleed detection. `FileUploader` stores every custom cardback with `hasBuiltInBleed: true`, so a standard-size or transparent-padded image is sent through the existing-bleed path. That path makes the output opaque and can turn transparent RGB-black padding into the large black border visible in the supplied PDF screenshot.

Two cache behaviors can preserve or reintroduce the bad output:

- Legacy custom-cardback records and their linked back cards retain the incorrect `true` value.
- PDF export inserts `db.images` into its lookup map and then overwrites matching entries with `db.cardbacks`. It can therefore discard the freshly processed cache and accepts any cardback `exportBlob` without checking its DPI or generation metadata.

Built-in cardbacks also use an immutable HTTP URL even when their database version is bumped. A stale HTTP or derived-image cache can therefore survive a database refresh.

## Goals

- Detect bleed for new custom-cardback uploads instead of assuming it.
- Repair existing custom-cardback records and the linked back cards that inherited the old assumption.
- Invalidate stale derived images while preserving every original upload, display name, source URL, and library entry.
- Make preview and PDF export resolve the same processed cardback and reject incompatible cached output.
- Refresh stale built-in assets without deleting user data.
- Keep repair automatic, idempotent, and non-blocking.

## Non-goals

- Replace the existing aspect-ratio bleed detector with image-content or machine-vision analysis.
- Change the WebGL shaders or the visual bleed-generation algorithm.
- Reclassify MPC library cardbacks, which are already supplied with bleed metadata.
- Add new cardback-management UI.

## Selected Approach

Use a versioned, one-time metadata repair plus deterministic export-cache resolution. This repairs saved projects as well as future uploads and leaves the rendering algorithm unchanged.

The rejected alternatives are:

- Detecting on every preview and export. This repeats image decoding, creates asynchronous races between preview and export, and never establishes authoritative persisted metadata.
- Clearing caches without repairing metadata. This may improve one export, but regeneration uses the same incorrect `true` value and recreates the defect.

## Components

### 1. Shared cardback classification

Add focused cardback-ingestion helpers alongside the cardback library code:

- Decode a `Blob` once with `createImageBitmap`.
- Call the existing `detectBleed(width, height)` aspect-ratio detector.
- Calculate the export DPI with `bucketDpiFromHeight(height)`.
- Return both values and always close the bitmap.

`FileUploader` will use this helper for cardback mode and persist the detected boolean, including `false`. A new numeric `bleedDetectionVersion` field on `Cardback` marks records classified by the corrected flow. If decoding fails, the upload remains usable with the conservative no-built-in-bleed value and the normal 300 DPI fallback; generated bleed is safer than treating transparent or undersized padding as printable bleed.

### 2. Existing custom-cardback migration

At Proxy Builder startup, after the built-in library is ensured, run an idempotent repair over records that meet all of these conditions:

- The ID uses the custom `cardback_` prefix.
- The ID is not a `cardback_builtin_` or `cardback_mpc_` ID.
- The record has an `originalBlob`.
- `bleedDetectionVersion` is older than the current detector version.

For each record, decode the original, detect bleed, and atomically:

- Store the detected `hasBuiltInBleed`, DPI, and current detection version.
- Remove derived display/export/darkened/base fields from the cardback record.
- Delete the matching processed-only entry from `db.images`; the authoritative original remains in `db.cardbacks`.
- Update linked back cards whose value is still the legacy automatic `true` assumption when the repaired value is `false`.

Legacy data has no provenance field that distinguishes an automatically stored `true` from a user manually choosing `true`. The migration therefore treats `true` on a card linked to an affected custom-cardback ID as the old automatic value. Existing explicit `false` values are preserved. Once the library record is repaired, subsequent cardback assignment uses its authoritative value.

Each successfully repaired record receives the current version, so later starts are no-ops. A record that cannot be decoded is logged and left unversioned so a later start can retry. One corrupt upload must not block application startup or the repair of other records.

### 3. Built-in self-healing

Bump the built-in display version and append that version to built-in image fetch URLs. Fetch refreshes must use the versioned URL, which bypasses the server's immutable response cache. When a built-in version changes, clear its matching processed entry in `db.images` so the preview and export are regenerated from the refreshed original.

This operation only restores canonical built-in IDs. It does not modify custom uploads or MPC cardbacks.

### 4. Deterministic export image resolution

Extract construction of the PDF image lookup map into a pure helper. For a cardback ID:

- The `db.cardbacks` record remains authoritative for `originalBlob`, `sourceUrl`, display name, and intrinsic bleed metadata.
- If a matching `db.images` record exists, its processed display/export fields take precedence.
- If no processed record exists, the pristine cardback record remains available as the source for regeneration.

The PDF worker must not treat every cardback blob as valid. A processed cardback cache is valid only when all applicable metadata matches the export request:

- `exportDpi` equals the requested DPI.
- `exportBleedWidth` equals the target bleed within the existing tolerance.
- `generatedHasBuiltInBleed` equals the linked card's repaired value.
- `generatedBleedMode` equals the effective bleed mode.

Legacy cardback blobs that lack this metadata take the regeneration path. Normal front-image cache behavior remains unchanged by this repair.

## Data Flow

For a new upload:

1. The user selects Cardback mode and an image.
2. The image is decoded and classified.
3. The pristine blob plus detection metadata is stored in `db.cardbacks`.
4. Selecting that cardback copies the detected boolean to linked back cards.
5. Preview processing writes derived output to `db.images`.
6. PDF export merges the pristine record with the compatible processed record and uses the processed output.

For existing data:

1. Startup ensures versioned built-ins.
2. The repair scans only unversioned legacy custom cardbacks.
3. It updates metadata and linked cards, then removes derived caches for affected IDs.
4. The normal preview or export path regenerates output on demand.

## Error Handling and Safety

- Repairs operate per cardback and continue after individual failures.
- Originals are never rewritten or deleted by the migration.
- The migration is idempotent through `bleedDetectionVersion`.
- Built-in repair is limited to known canonical built-in IDs.
- Cache invalidation deletes only reproducible derived records.
- No unrelated project settings, card fronts, user-image library entries, or package lockfiles are changed.

## Testing

Use test-driven development with focused regressions:

- Cardback classification returns `false` for standard card dimensions and `true` for bleed dimensions, persists `false`, computes DPI, and closes the bitmap.
- A future Cardback-mode upload stores detected metadata instead of hardcoded `true`.
- Migration repairs an unversioned custom cardback, invalidates its derived cache, updates legacy linked `true` values, and preserves linked `false` values.
- Migration skips current-version, built-in, MPC, and undecodable records as specified and remains safe on a second run.
- Built-in refresh uses a cache-busting version and invalidates its processed entry.
- Export-map merging preserves the pristine original while selecting processed export fields.
- PDF cardback-cache validation rejects mismatched DPI, bleed width, generation mode, and bleed classification.

After focused tests pass, run the client test suite, client production build, and a final diff review. If the local app can be run without altering the user's saved profile, perform a smoke export with a standard-ratio transparent-padded cardback.

## Success Criteria

- Reopening the app automatically repairs legacy uploaded cardbacks without requiring re-upload.
- The cardback shown in preview is the same processed source used by PDF export.
- A standard-ratio uploaded back receives generated bleed instead of a forced opaque black perimeter.
- MPC-ready uploaded backs continue through the existing-bleed path.
- Repeated application starts do not repeatedly decode or mutate already repaired records.
