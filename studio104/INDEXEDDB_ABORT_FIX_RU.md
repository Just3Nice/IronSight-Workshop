# Workshop 0.104 — IndexedDB abort error handling

## Scope and base

- Repository: `Just3Nice/IronSight-Workshop`
- Exact base: `feature/studio-104` @ `3756b9abd03ca6e49be34a173b9ff215bc3a0b86`
- Isolated branch: `fix/studio104-indexeddb-abort-3756`
- Product fix: normalize a native IndexedDB transaction abort when `tx.error` is null, and make the project-operation error handler safe for null/non-Error rejection values.
- The implementation is restricted to the isolated fix branch. `main`, `feature/studio-104`, PR #16 and the QA evidence in PR #26 are not modified.

## Root cause

A real `IDBTransaction.abort()` can dispatch `abort` while `tx.error` is null. The previous `draftStore()` rejected its Promise with that null value. The project operation handler then evaluated `e.message`, causing a secondary `TypeError` rather than presenting the original storage failure.

## Changes

1. `studio104/build.py` now makes the generated `draftStore()` reject with the native transaction error or a named `AbortError` fallback.
2. `studio104/tabs.js` now constructs a safe error message when a caught value is null or is not an Error object; external callers receive an Error object for non-Error values.
3. `Workshop_104.html` is updated with the same generated changes and must pass the existing `prepare.py` build verification.
4. `studio104/storage-failure.cjs` reuses the real IndexedDB abort and native Blob/File export boundary scenarios from PR #26. It additionally asserts a normalized user-facing error message and zero new uncaught browser `pageerror` events after the abort.
5. The existing Chrome/Edge matrix runs the storage regression and uploads a browser-specific JSON result artifact.

## Reproduction

From a clean checkout of this branch:

```sh
python3 prepare.py
cd studio104
npm install --no-save --ignore-scripts --no-audit --no-fund playwright-core@1.55.0
WORKSHOP_BROWSER=chrome node storage-failure.cjs
WORKSHOP_BROWSER=msedge node storage-failure.cjs
```

The test uses a real IndexedDB `put()` and then invokes the native transaction `abort()`. It does not replace Blob, File, URL or IndexedDB. It checks the prior checkpoint, `dirty`, download count, successful 64 MiB download/re-import, and rejection of 64 MiB + 1 byte without overwriting the previous file.

## Validation status

CI results are pending at the time this report was authored. No PASS claim is made until the Chrome and Edge job logs and generated artifacts are reviewed.

Physical GPU: NOT RUN (headless CI uses SwiftShader).
Real user-owned projects near the size boundary: NOT RUN (the 64 MiB file is a generated QA fixture).
Private PCF/catalog assets: NOT RUN.
