# AutoRouter Beta

Unofficial frontend for T3 Code. Неофициальный фронтенд для T3 Code. Not affiliated with, maintained or endorsed by T3 Tools, Inc. No upstream installers or accounts bundled.

## Candidate ZIP

- README.txt: this notice, compatible stock T3 Code Desktop v0.1.17 on Windows x64, install/rollback, local-only feedback scope and limitations verified for the candidate. Keep the unpacked folder until rollback.
- frontend/: current public flavor, release build with T3CODE_WEB_SOURCEMAP=0; keep index.html, runtime assets incl workers/wasm, stylesheet/font/icon assets, manifest and third-party-licenses.json. Exclude the four original soundbox MP3s (bark_fart, bonk, bruh, xp_orb): redistribution rights have not been verified. Disable these options or substitute cleared, originally produced sounds and test offline. Do not copy upstream mobile-domain association files, build metadata or sourcemaps. Verify no JS/CSS sourceMappingURL links to local maps, personal paths, account data, provider secrets, quota snapshots, backups, logs, local config or telemetry endpoints added by the mod. Preserve dependency notices and any applicable asset licenses.
- LICENSE, TRADEMARK.md: copy unchanged from upstream. Include dependency notices for shipped assets.
- SOURCE.md: exact base SHA and reproducible build instructions; provide the matching audited patch/new files with the beta or point to a source tag matching this specific artifact when released. Do not ship an old patch from the publication staging folder. No executable, desktop installer, dependency cache, AutoRouter training data or private installer is required. Compute SHA-256 after freezing the ZIP; communicate separately.

## Smoke test for clean stock Windows (not implied by developer-machine tests)

1. On a clean Windows profile/VM install official upstream v0.1.17; start stock, note its appearance and any pre-existing settings. Unpack beta under a user-writable folder with spaces and Cyrillic. No administrator privileges for selecting the frontend.
2. Ctrl+K > Custom Frontend > Configure (or desktop View menu), select the unpacked frontend folder directly containing index.html; reload. Check no missing chunks/fonts/icons in developer console, own identity visible even after restarting the app.
3. In a new chat, type (do not send) short/quoted/repeated RU and EN drafts, then a constrained optimization request. Inspect actual route vs diagnostic V3; never count a shadow prediction as active. Exercise manual override, missing provider, confirmation and cancellation; no provider requests merely for preview or rating. Confirm the chosen route at the dispatch boundary using a mock or a separately approved live send.
4. Check feedback discoverability and honest explanation of storage or sharing; dismiss/reopen, submit without personal text or secrets. Check idle activity, offline preview, keyboard navigation and readable RU/EN notices. If not verified, label as untested rather than passed.
5. Ctrl+K > Custom Frontend > Restore Bundled Frontend; reload and restart; stock identity and existing chats/settings remain. Only then remove the extracted beta folder. Document failures before inviting 5–10 testers. No public release by this procedure.
