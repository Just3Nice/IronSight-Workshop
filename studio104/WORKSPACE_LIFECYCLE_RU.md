# Workshop 0.104 — workspace lifecycle QA

## Scope

This QA-only branch checks Stage 4 lifecycle acceptance criteria not asserted by the existing smoke and browser suites:

1. Closing a dirty tab must ask for confirmation.
2. Dismissing confirmation must preserve the tab and its dirty marker.
3. Accepting confirmation must remove only the active dirty tab and activate its neighbour.
4. A committed IndexedDB tab checkpoint must survive abrupt Chrome process termination.
5. After restart, Restore must recreate the saved tabs and saved active selection.
6. An edit made after the last explicit checkpoint must not be reported as restored or saved.

## Exact base and environment

- Runtime branch: feature/studio-104
- Runtime base SHA: 8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d
- Browser: Google Chrome on ubuntu-latest
- Rendering: SwiftShader; this is lifecycle/storage QA, not physical GPU QA.
- Storage: Chrome persistent profile and the application's native IndexedDB store workspace104.

## Run

From repository root:

~~~sh
python3 prepare.py
cd studio104
npm install --no-save --ignore-scripts playwright-core@1.55.0
node workspace-lifecycle.cjs
~~~

The test writes workspace-lifecycle-results.json.

## Important interpretation

This verifies recovery of the last explicitly saved tab checkpoint after SIGKILL of Chrome processes for the isolated test profile. It deliberately does not claim that unsaved edits made after the last checkpoint are recoverable. The test kills only Chrome processes whose command line contains the unique temporary user-data directory created by the script; it does not target any other browser profile.

The script does not alter Workshop_104.html, application modules, user projects or source assets. It is test-only. The browser uses a disposable temporary profile, which is removed after the test.
