# Phase 2C qualification record

See [Phase 2C-R1](#phase-2c-r1-differential-qualification) for the revised evidence. The initial record below is historical.

Baseline main `b65684ff37a2be0261bc6ac1e839d5efeef6e7aa`, tree `98367b9aed6ff2cd2552fc1b9a31e63b52108d74`, integrated #222, [successful main CI](https://github.com/YT-TechDev/web-interactive-flow/actions/runs/49085112323). ADR-0030 is Accepted. This is local implementation evidence. Independent review, integration, external migration and publication require separate decisions.

## Reproduction

Use the [Phase 1C toolchain and commands](README.md#reproduce) with Linux x64, Node 22.14.0, npm 11.5.1 and umask 0077. The pinned selector produced moon and moonrun 0.1.20260920 (914d7da) and moonc v0.10.14+7d59c7ec9. Formatting, frozen check, 100 MoonBit tests, frozen build and scalar ABI verification passed. Regeneration with `node tools/differential/generate.mjs` left both generated files unchanged. With the workflow's generated test copied into a disposable checkout of reference 9c1e1d7b4dee026f4e5724435315f72eb11974ce, `pnpm install --frozen-lockfile` and `pnpm exec vitest run packages/r3f-interactive-flow/src/core/web-interactive-flow.differential.generated.test.ts` passed 13 tests using pnpm 11.5.0.

The combined Node command in Phase 1C passed 430 tests, including 56 in `tests/dom/public_navigation.test.mjs`. The structural doubles deliberately propagate exceptions. They do not establish Web IDL behavior. Run each `node tools/browser/research_*.mjs` file separately and the six browser qualification commands in moonbit-wasm.yml. Local Chromium 156.0.8078.79 with ChromeDriver 156.0.8078.80 exercised the installed Vite 7.3.6 build. Same-origin frame events, overlapping listeners, prevention, detached delivery and native error reporting used synthetic input. WebDriver touch produced trusted down, move, cancel and then abort. The separate DOM wheel research dump returned no result with Debian Chromium. Chrome Headless Shell 156.0.8078.80 passed that script. No physical device, other engine, mobile OS, pen or accessibility claim.

Use `node tests/package/installed/qualify.mjs` and repeat with the prepacked archive as described below. Keep the existing TypeScript and ambient constraints in [Usage](../../../docs/USAGE.md#typescript-candidate). The extra DOM inventory check caught implicit exports of declaration helpers before an explicit empty export list made them private. The fixture also requires a missing WheelEvent diagnostic without DOM declarations.

## Research differential

The supplied archive matched SHA-256 `b0289655d38c2a2f7850b057a6242fe7e7b5763d6e03ff552a390d7ca3ed42d3`. No separate proposed R1 Markdown was supplied. With the qualified build at the archive's wif path, compare the extracted original model with model-2b using cmp. Run `node --test prior/probes/model.test.mjs probes/faults.test.mjs` from the extracted directory. All 15 prior and 49 differential cases passed, including the unsafe witnesses.

| Witness | Original disposable model | Installed candidate |
| --- | --- | --- |
| F01 down, throwing up, stale move | A to B | A, abort once |
| F02 move accepted, feedback fails before or during commitment, settle and move | B to C | B, abort once |
| F02 failure after commitment | B, session still active | B, abort once |

For the installed replay use the original fixture's stalePolicy and commitPolicy with a structural target delivering private-field branded Pointer doubles. Use the installed root and Wasm with A/B/C, initial A, duration 100 and cooldown 20. Tick 100 then 20 before the final move. No research implementation ships. The committed tests independently cover partial mutations, rejection, release ordering and session replacement.

## Non-publishing package experiment

Run the stage, manifest checks, pack and installed qualification steps of npm-release.yml locally with RELEASE_VERSION=0.0.0-qualification. Stop before registry operations. Both packs use the same qualification identity. Archive compression and mode metadata can vary across environments. Only README.md, docs/PUBLIC_API.md, docs/USAGE.md and the manifest change among prior entries. The manifest adds the ordered DOM conditions and both DOM files. All earlier JavaScript, declarations, Wasm, license and changelog match byte for byte. The inventory below is from the actual tar members.

Base (23 files, 19743 compressed bytes, 62310 unpacked bytes)

- SHA-256 `7bb532eb4206b163b26100b3497b70256697f7c3572b8ab569b488f8942bb2f4`
- npm integrity `sha512-n27tQBcQP/q7YA+ly2XNl9hN4OJ3djUlGrHKayVxdwRu4gNGnY/S02MqRh2G9DebqvNG6zwFQ3QGEkKB/rrU5w==`

Candidate (25 files, 23599 compressed bytes, 75067 unpacked bytes)

- SHA-256 `5ae29b5dab20c10f168b3629b4bc661350ad7105eb7bf4546620ac33b0735515`
- npm integrity `sha512-IdldJvJDNFmAgDeORY0xtRu6eJEzgUrvH+iriahG7WV3jrRviykCSiGpAnSDZ6KTgyCRqtElj9kFrVDx73UTkw==`

~~~text
SHA-256                                                           Bytes  Candidate path
5abbce2859133f200af2dc3df90aea8dd6982f94abc2692845c0a302e8d0b748   1841  CHANGELOG.md
75d73ff55802875b0c3da3e9531c61d6858f9e63015b9e137c701e34d3b106df   1061  LICENSE
ddea0979d95bef24ecf130d1f2976862a6274a366b82b4557381864a9a9e7061   7288  README.md
5b24dc4e40a44d35f6d80df49a4126ff41fda5ce9f682d2f24e52fc0f67f7656    357  adapters/r3f/use_flow_frame.d.mts
c0c12c88275af848d186595651ccde41c56146ea414a0c704b21e1f08c23fc6c    208  adapters/r3f/use_flow_frame.mjs
8ee4e3fb9ea9b2304e4a7e63ca889bb8d3d82e0fda8132ec9422f1c58c83a4fc   2281  bridge/clock.mjs
a6646ca0de77d696c1ab518ac1c07f5281232d0cbae694b1f9dc706122bb921b    710  bridge/frame_scheduler.d.mts
c92db1a406b6dd9728ad59d170ed38e099e15bad21c241add46b4822352bc87a   2137  bridge/frame_scheduler.mjs
6ce7e002e3c741d4798bb534ff206d8abdb456f1396126039c080bcf1c9ae029   5929  bridge/internal.mjs
0806a477c3283d8d9952cfca6d06a74fa1d21d1110940b52dadcd8b13589f2af    678  bridge/module_compiler.d.mts
6a7d30371349fc55168438651ae8806762896adcaefeddccd79a7cc6f1052c45    222  bridge/module_compiler.mjs
cb7c66b087cf68fa69995030908ae14f86bb156132403fe2cd618a33b6b0016a   1478  bridge/runtime.d.mts
81b69798188b69d3aa545c7f96e9b1f27790bcee7724b31e4b20640c73c3681e    385  bridge/runtime.mjs
7c54ca24495d4dd5db1e40f8ef03cefca38f63346952c17b7ed1913956e374ac   1129  bridge/wheel_ownership.d.mts
11f15088b31bf4a019eefcb57594e06d739d61f61467f6e6b043d1859245f932   1344  bridge/wheel_ownership.mjs
430cfc1549112427b5e3dfbe80e4c2634ad5cfe24b44fd12d8e6830b16f3a656  11441  core.wasm
9aab991cf6083971e9c21bbf7de60235c00a698b6536e6c944fd263e860fbffb  11835  docs/PUBLIC_API.md
989b1bacf491eb0206a9b6476bd8e7dbc2c20449d84e94c44ec5a49daae31959  15742  docs/USAGE.md
bbf0ec201c8a47252c0a7eb6e9efcb872966f9443b93894a24a62cebe699a9e0   1712  dom.d.mts
71c40d881d342bc51589a19d49ee7e09f2d93bcfd3b9e7051c407d007b0238f8   5091  dom.mjs
6b50cdc07c86e618d8dd93b5a5f67d390e0473d99bdd1187eeb0a4d4d556d67e    519  index.d.mts
69e404014d5e57883372a0a95398f8ab5b5d66784f9a44dd66d57f2b3ae953c4    268  index.mjs
2e2632f3ed61aa9c4a0dd0b660877b683a7c27710d26bb3df80447465130c28e   1279  package.json
d0e5ac2e1265c016f6b1ad0835f240963a4a78446bd0891f63b861e7a57f0cc8     66  r3f.d.mts
d0e5ac2e1265c016f6b1ad0835f240963a4a78446bd0891f63b861e7a57f0cc8     66  r3f.mjs
~~~

## Phase 2C-R1 differential qualification

This section supersedes the Phase 2C evidence for target validation, trusted default actions and package identity. The earlier tables describe candidate `9821b3c7b91364bd785d060cf3dac71655259f27`, tree `3999051399ff6ac7e818fd6c0dffc8d5f9d411ae`, [CI 49086852716](https://github.com/YT-TechDev/web-interactive-flow/actions/runs/49086852716). The fixed main and accepted ADR-0030 are unchanged.

### WIF-2CQ-F01

ADR-0028 and ADR-0030 separate representation from target validation. Both the root helper and the Phase 2B witness require an own target property. A missing property and an explicit undefined value are different. The binding now checks the shape, reads the value once and forwards it unchanged. Only Runtime tests primitive identity and membership.

The ADRs do not explicitly classify arrays bearing named properties. The research model excludes arrays. The existing root helper and previous candidate both accept an object with the correct tag and an own target, including an array bearing those fields. R1 preserves this edge behavior without adding a special array rule or making arrays a recommended input form. The root helper is unchanged.

Each row below applied to Wheel, Keyboard and Pointer. The real Runtime started at A. The instrumented operation forwarded to the Wasm-backed Runtime and recorded arguments before validation.

| Input | Previous goTo calls | R1 goTo calls | R1 outcome |
| --- | ---: | ---: | --- |
| Number 42, null, explicit undefined, object | 0 | 1 | Exact value received, Runtime exception, A, no feedback |
| Unknown string | 1 | 1 | Runtime exception, A, no feedback |
| Inherited target B | 1 | 0 | Shape failure, A, no feedback |
| Missing target, invalid tag or throwing accessor | 0 | 0 | Exception, A, no feedback |
| Empty string, next or previous as tagged identities | 1 | 1 | Accepted, exact destination |
| Same target A | 1 | 1 | Rejected, A |
| Tagged array with own target B | 1 | 1 | Accepted, B |

Run `node --test tests/dom/public_navigation.test.mjs` after the Wasm build. The same 119 cases passed on R1 and 21 failed on the previous source with the new suite. Each binding accounted for four value-validation discrepancies, one inherited target and two structural dispositions after proposal mutation. Those last two controls use a structural operation that returns a valid disposition for an object argument to isolate snapshot and feedback behavior. Additional controls exercise getter cleanup, nested delivery and Pointer termination.

The installed differential repeated the same 98/119 and 119/119 results. For each tarball install with `npm install --offline --ignore-scripts --no-audit --no-fund /absolute/path/to/package.tgz` in a separate empty private consumer. Copy the revised test, replacing just the two bridge imports with the package root, the DOM import with `web-interactive-flow/dom` and the Wasm URL with `new URL(import.meta.resolve("web-interactive-flow/core.wasm"))`. Run `node installed.test.mjs`. Both installations used real npm tarballs.

### WIF-2CQ-F02

Run `node tools/browser/qualify_package_browser.mjs` or the installed qualification below. The Vite 7.3.6 build uses installed public imports and packaged Wasm. The WebDriver trace below comes from the exact prepacked run in Chromium 156.0.8078.79 with ChromeDriver 156.0.8078.80. Each action targets a fresh focused 300 by 240 px surface, 2160 px available range, overflow-y scroll, scroll-behavior auto and overscroll containment. Positive Wheel delta (160) and PageDown resolve to next. A passive observer records the single trusted event. Enabled Wheel registration is explicitly non-passive. Rejection uses a locked Runtime. Cleanup removes the enabled binding before input.

The initial snapshot has selected A, no transition, cooldown inactive and lock only for rejection. An accepted snapshot has selected B, forward progress 0, unlocked and cooldown inactive. All other snapshots are unchanged. No event was prevented at entry or on Runtime return. Feedback observed the final prevention flag for every returned result. Cleanup produced no feedback.

| Input | Mode | Trusted | Focus | Cancelable | Calls | Result | Prevented | Selected | Scroll px |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- | --- |
| wheel | rejected | True | True | True | 1 | rejected | False | A to A | 0 to 160 |
| wheel | accepted | True | True | True | 1 | accepted | True | A to B | 0 to 0 |
| wheel | disabled | True | True | True | 1 | accepted | False | A to B | 0 to 160 |
| wheel | cleanup | True | True | False | 0 | None | False | A to A | 0 to 160 |
| keydown | rejected | True | True | True | 1 | rejected | False | A to A | 0 to 210 |
| keydown | accepted | True | True | True | 1 | accepted | True | A to B | 0 to 0 |
| keydown | disabled | True | True | True | 1 | accepted | False | A to B | 0 to 210 |
| keydown | cleanup | True | True | True | 0 | None | False | A to A | 0 to 210 |

The fixture waits at least 400 ms with 150 ms of stable scroll position and a four-second bound. Unsuppressed controls must move. The suppressed case must remain stationary. Post-cleanup Wheel cancelability can vary by browser. WebDriver trusted input establishes automation behavior only. The synthetic cross-realm, generic-event, overlapping listener and native fault probes remain separate. Trusted touch still produced down, move, cancel and abort.

### Regression and package comparison

Use the commands and versions above. The frozen build produced the expected 11,441-byte Wasm. Formatting, check, ABI verification, regeneration, 100 MoonBit tests, 13 reference tests and 493 combined Node tests passed. The public transaction suite contributes 119 of the 493. The 11 browser research scripts and six qualification scripts ran, including the legacy wheel dump with Chrome Headless Shell. Installed qualification retained the five headless and five renderer checks, strict NodeNext and Bundler cases on 5.4.5, 5.8.3 and 7.0.2, expected 5.3.3 failure, TS2320 ambient control, negative imports and Vite asset provenance.

Run the non-publishing steps above with Node 22.14.0, npm 11.5.1 and umask 0077. The exact archive command was `node tests/package/installed/qualify.mjs .release-pack/web-interactive-flow-0.0.0-qualification.tgz 0.0.0-qualification`. The independently packed run had the same SHA-256. Both archive inventories contain 25 files. Comparing extracted bytes against the earlier local pack found only dom.mjs changed. The compressed difference is 41 bytes and the payload difference is 67 bytes. Archive identity is specific to the local packing conditions.

- Packed bytes 23640, unpacked bytes 75134
- SHA-256 `fc8fa06ead495df5e00132d14a8d2d2d1b88e15f3ad1b4aaaa55fbba6e6c1076`
- npm integrity `sha512-ARq7igy3rYPjrdP1xYAIXZJ2rx7RRblxX1IusEFo8t0pKn+5U/wb9NQaWge8Tb+A6n+5Gmb9p66HA0Z6Ime3pw==`

~~~text
SHA-256                                                           Bytes  R1 path
5abbce2859133f200af2dc3df90aea8dd6982f94abc2692845c0a302e8d0b748   1841  CHANGELOG.md
75d73ff55802875b0c3da3e9531c61d6858f9e63015b9e137c701e34d3b106df   1061  LICENSE
ddea0979d95bef24ecf130d1f2976862a6274a366b82b4557381864a9a9e7061   7288  README.md
5b24dc4e40a44d35f6d80df49a4126ff41fda5ce9f682d2f24e52fc0f67f7656    357  adapters/r3f/use_flow_frame.d.mts
c0c12c88275af848d186595651ccde41c56146ea414a0c704b21e1f08c23fc6c    208  adapters/r3f/use_flow_frame.mjs
8ee4e3fb9ea9b2304e4a7e63ca889bb8d3d82e0fda8132ec9422f1c58c83a4fc   2281  bridge/clock.mjs
a6646ca0de77d696c1ab518ac1c07f5281232d0cbae694b1f9dc706122bb921b    710  bridge/frame_scheduler.d.mts
c92db1a406b6dd9728ad59d170ed38e099e15bad21c241add46b4822352bc87a   2137  bridge/frame_scheduler.mjs
6ce7e002e3c741d4798bb534ff206d8abdb456f1396126039c080bcf1c9ae029   5929  bridge/internal.mjs
0806a477c3283d8d9952cfca6d06a74fa1d21d1110940b52dadcd8b13589f2af    678  bridge/module_compiler.d.mts
6a7d30371349fc55168438651ae8806762896adcaefeddccd79a7cc6f1052c45    222  bridge/module_compiler.mjs
cb7c66b087cf68fa69995030908ae14f86bb156132403fe2cd618a33b6b0016a   1478  bridge/runtime.d.mts
81b69798188b69d3aa545c7f96e9b1f27790bcee7724b31e4b20640c73c3681e    385  bridge/runtime.mjs
7c54ca24495d4dd5db1e40f8ef03cefca38f63346952c17b7ed1913956e374ac   1129  bridge/wheel_ownership.d.mts
11f15088b31bf4a019eefcb57594e06d739d61f61467f6e6b043d1859245f932   1344  bridge/wheel_ownership.mjs
430cfc1549112427b5e3dfbe80e4c2634ad5cfe24b44fd12d8e6830b16f3a656  11441  core.wasm
9aab991cf6083971e9c21bbf7de60235c00a698b6536e6c944fd263e860fbffb  11835  docs/PUBLIC_API.md
989b1bacf491eb0206a9b6476bd8e7dbc2c20449d84e94c44ec5a49daae31959  15742  docs/USAGE.md
bbf0ec201c8a47252c0a7eb6e9efcb872966f9443b93894a24a62cebe699a9e0   1712  dom.d.mts
2c868c3c4e01e3cd3f804892f6da8104bb58f2a9b4df1e04273decc8265ad8c5   5158  dom.mjs
6b50cdc07c86e618d8dd93b5a5f67d390e0473d99bdd1187eeb0a4d4d556d67e    519  index.d.mts
69e404014d5e57883372a0a95398f8ab5b5d66784f9a44dd66d57f2b3ae953c4    268  index.mjs
2e2632f3ed61aa9c4a0dd0b660877b683a7c27710d26bb3df80447465130c28e   1279  package.json
d0e5ac2e1265c016f6b1ad0835f240963a4a78446bd0891f63b861e7a57f0cc8     66  r3f.d.mts
d0e5ac2e1265c016f6b1ad0835f240963a4a78446bd0891f63b861e7a57f0cc8     66  r3f.mjs
~~~
