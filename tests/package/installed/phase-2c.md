# Phase 2C qualification record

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
