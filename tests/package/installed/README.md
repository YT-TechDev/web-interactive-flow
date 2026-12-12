# Phase 1C installed package evidence

Local candidate for v0.3.0 against fixed main `336453f4ce76a9a7e1349f694c29827b737a66ea`, tree `f4f4474e935e2608e2a2cb42a422ddfd886d8142`. [Main CI](https://github.com/YT-TechDev/web-interactive-flow/actions/runs/49035570932) succeeded. Published v0.2.0 and its historical evidence remain separate.

## Reproduce

Use Linux x64, Node 22.14.0, npm 11.5.1, Chromium and matching ChromeDriver on PATH. Use the qualified MoonBit selector `0.10.14+7d59c7ec9` (moon and moonrun 0.1.20260920 914d7da, moonc v0.10.14+7d59c7ec9). From the repository root run

```sh
moon version --all
moon fmt --check
moon check --target wasm --deny-warn --frozen
moon test --target wasm --deny-warn --frozen
moon build --target wasm --deny-warn --frozen
node tools/abi/verify.mjs _build/wasm/debug/build/core/core.wasm
npm --prefix tests/types ci --ignore-scripts --no-audit --no-fund
npm --prefix tests/types test
node --experimental-strip-types tests/types/probe.mts
npm --prefix tests/r3f/fixture ci --ignore-scripts --no-audit --no-fund
node --test tests/{bridge,dom,research,browser,r3f/fixture,package}/*.test.mjs
node tests/package/installed/qualify.mjs
```

The last command stages with `stagePackageArtifact`, runs `npm pack --json --ignore-scripts`, logs hashes and installs in disposable directories. To test a prepacked file, append its path and exact version. The release workflow supplies both before registry checks and publication. Every installed file must match fresh staging. The browser harness retains its independent staging corruption controls and uses the supplied archive for the actual build. Fixture dependencies use locked npm ci installs. No package publication is required.

## R1 evidence correction

The previous candidate was `2ab1c0a7502cfd061f5f3f7ab7fb237923ce6396`, tree `5cda61670a70ddba9fd7d8d134da11f490f8ea25` ([CI](https://github.com/YT-TechDev/web-interactive-flow/actions/runs/49037341001)). R1 changes only this repository-only record and the package artifact test. Neither file ships. The previous and revised candidates share the same package inputs.

### WIF-1CQ-F01 — inventory

Fixed main packed **16 files**. The previous candidate changed **24 repository files** and packed **23 files**. The seven additions are exactly the seven `.d.mts` paths below. R1 retains 23 files. npm's entryCount, files array, tar entries, extracted paths and the corresponding source allowlists agree. Every file was compared with its staged bytes. The former transcript included a consumer status line outside the file list.

### WIF-1CQ-F02 — archive representation

Local reproduction used Debian 13 Linux x86-64, the official node-linux-x64 binaries, pinned npm CLIs, fresh source extractions and separate empty staging and pack directories per trial. Each row ran twice with identical archive bytes within the row. The labels identify byte sequences in the digest table. Modes are octal regular-file modes in the tar headers.

| Source | Node | npm | umask | Mode | Result |
| --- | --- | --- | --- | --- | --- |
| Fixed main | 22.14.0 | 11.5.1 | 0077 | 0600 | B |
| Previous | 22.14.0 | 11.5.1 | 0077 | 0600 | L |
| Previous | 22.23.5 | 10.9.9 | 0077 | 0600 | L |
| Previous | 22.14.0 | 10.9.9 | 0077 | 0600 | L |
| Previous | 22.23.5 | 11.5.1 | 0077 | 0600 | L |
| Previous | 22.14.0 | 11.5.1 | 0022 | 0644 | C |
| Previous | 22.23.5 | 10.9.9 | 0022 | 0644 | C |

L matches the previous local Node 22.14.0 result with npm 11.5.1 and 10.9.2. C matches the previous CI digest with Node 22.23.5 and npm 10.9.9. The R1 release-path reproduction uses L. C also applies to R1 under the tested 0644 conditions. Historical CI establishes the compressed digest and payload hashes. The tar-stream details below come from local reproduction. The original runner's umask was not independently observed.

| ID | gzip / tar / payload bytes | Archive SHA-256 | Decompressed tar SHA-256 | npm integrity |
| --- | --- | --- | --- | --- |
| B | 16,738 / 66,560 / 52,983 | `6410c57d8c88233e1151a15c2f9c2fdf5222df1e0b6268f6cde91fda7834dea5` | `4475804661b7369ee1888577e8a73256b4d15c9d4ad9c7f6f14308ee60e038eb` | `sha512-i/yBWKFCTCM0i5kzr0YfH8Cr85mGbjWb/fj4PRaMX2ht1z2xAqHTKjWgmhcSnPeNzMQkXNDfCaYOvIMAynKEaQ==` |
| L | 19,743 / 81,920 / 62,310 | `7bb532eb4206b163b26100b3497b70256697f7c3572b8ab569b488f8942bb2f4` | `b92c83b0daa9be3735fb37cc2fdaf013ed1e1a61a6a7797422037f5dadcfa294` | `sha512-n27tQBcQP/q7YA+ly2XNl9hN4OJ3djUlGrHKayVxdwRu4gNGnY/S02MqRh2G9DebqvNG6zwFQ3QGEkKB/rrU5w==` |
| C | 19,745 / 81,920 / 62,310 | `df76f99c866b21ef0c85ae133e92a9c04f4c851847e23cb1e7a35c9dbe6db3d1` | `65e0642bd8abf80ce9f78909e7116ef9066a8c4521f9077b778a7c5f0019fbe4` | `sha512-EkoTfPiP0TBzKeD0XgVzPJRMTSkCTW8WVH5CI9he8z+XSURdHKzDsi/tJ5HEgrtg2MiLI1HCawUC60DCbImyVQ==` |

The 81,920-byte L and C streams differ at 73 bytes, all in the mode and corresponding header checksum fields (zero-based offsets 104, 105, 151 and 152 within 512-byte headers). Entry order, positions, sizes, contents, mtime (499162500), UID/GID (0/0), empty owner/group names, zero alignment padding and 1,024 trailing zero bytes agree. The gzip headers match (`1f8b08000000000002ff`). The deflate bodies and CRC32 trailers differ, with equal uncompressed lengths.

Changing the file modes reproduced both historical digests with either toolchain. Changing only Node or npm at fixed 0600 did not change the digest. This establishes environment-dependent archive representation and identical extracted file bytes across the tested conditions. There is no general compressed-byte guarantee or packing policy change.

To repeat, set the row's umask **before** extracting a fresh `git archive` of the specified commit and building Wasm. Use the tool versions in that row. Run the following in the extraction after the build, with a new temporary directory each time. Compare the gzip and tar hashes, `tar -tvf` listings, `cmp -l` offsets and the sorted extracted hashes.

```sh
set -euo pipefail
export work="$(mktemp -d)"
export QUALIFICATION_VERSION=0.0.0-qualification
node --input-type=module <<'NODE'
import { stagePackageArtifact } from "./tools/package/stage_package.mjs";
await stagePackageArtifact({
  destination: process.env.work + "/stage", name: "web-interactive-flow",
  version: process.env.QUALIFICATION_VERSION, r3fPeerVersion: "9.8.0",
});
NODE
cmp "$work/stage/core.wasm" _build/wasm/debug/build/core/core.wasm
(cd "$work/stage" && npm pack --json --ignore-scripts --pack-destination "$work") >"$work/pack.json"
QUALIFICATION_TARBALL="$work/web-interactive-flow-$QUALIFICATION_VERSION.tgz"
gzip -dc "$QUALIFICATION_TARBALL" >"$work/stream.tar"
sha256sum "$QUALIFICATION_TARBALL" "$work/stream.tar" >"$work/before"
tar -tvf "$work/stream.tar"
mkdir "$work/extracted"
tar -xf "$work/stream.tar" -C "$work/extracted"
(cd "$work/extracted/package" && find . -type f -print0 | sort -z | xargs -0 sha256sum)
```

### G10 — non-publishing release path

On Node 22.14.0 and npm 11.5.1 we ran the staging and packing shell blocks from npm-release.yml in a disposable checkout with RELEASE_VERSION set to 0.0.0-qualification. The manifest checks covered name, version, repository, public access, both ordered conditions and the unchanged Wasm mapping. The packaged Wasm matched the verified build. For the candidate, supply the exact npm output from the preceding steps to the same prepublication interface.

```sh
node tests/package/installed/qualify.mjs "$QUALIFICATION_TARBALL" "$QUALIFICATION_VERSION"
sha256sum -c "$work/before"
```

The prepacked run passed. The headless npm tree resolved the supplied file. All five installs matched fresh staging, including the manifest. The compiler, private resolution, headless, renderer and production browser observations below held. The archive digest remained L. The package artifact test also passes an incorrect expected version (`0.0.0-wrong`) and separately packs a stage with an appended comment in `index.d.mts`. Both fail at installed file verification, respectively on `package.json` and `index.d.mts`. The original archive remains unchanged. This experiment excludes release authorization, registry operations, OIDC and publication. All workflow guards remain unchanged.

## Artifact comparison

Both stages used `web-interactive-flow@0.0.0-qualification` and optional peer `@react-three/fiber@9.8.0`. npm 11.5.1 produced 16,738 compressed / 52,983 unpacked bytes on fixed main and 19,743 / 62,310 on the candidate. npm 10.9.2 produced the same candidate digest. The PR workflow follows Node 22, so its bundled npm patch may vary.

The seven added declarations account for 4,937 unpacked bytes. The manifest adds 148 bytes for two facade file entries and ordered conditional exports. Documentation adds 4,242 bytes (README 314, public API 939, usage 2,989). The compressed size increases by 3,005 bytes from B to L. The seven production modules, two generated JS facades and Wasm compare byte for byte with fixed main. No source or binary change to Core. The scalar ABI verifier found zero imports and twelve functions.

```json
{
  ".": { "types": "./index.d.mts", "default": "./index.mjs" },
  "./r3f": { "types": "./r3f.d.mts", "default": "./r3f.mjs" },
  "./core.wasm": "./core.wasm"
}
```

Baseline SHA-256 `6410c57d8c88233e1151a15c2f9c2fdf5222df1e0b6268f6cde91fda7834dea5`.

For the complete 16-file baseline inventory, omit the seven declarations from the list below and replace these four rows. All remaining baseline entries have the same sizes and hashes.

```text
63b3b96d1a01796e5fdd19192ab1ee9544528e4a42e35a86c6d1d842c1dc2483 6762 README.md
b650eb9f4f0feeae137b8ac728299e65dc3b94c05fca770278d457999dd6d490 7543 docs/PUBLIC_API.md
03390df85abd024b4ea850eedee3b5391df361115863732b5f71cdc47ae4a5c0 10477 docs/USAGE.md
cfe29720c97b313dbf6488a5189b5c233eccb0fe17adc723b4d0b25d15f46f82 1018 package.json
```

Local archive L followed by SHA-256, size in bytes and path for all 23 extracted files shared by L and C, including R1

```text
web-interactive-flow 0.0.0-qualification v22.14.0 npm 11.5.1 7bb532eb4206b163b26100b3497b70256697f7c3572b8ab569b488f8942bb2f4 sha512-n27tQBcQP/q7YA+ly2XNl9hN4OJ3djUlGrHKayVxdwRu4gNGnY/S02MqRh2G9DebqvNG6zwFQ3QGEkKB/rrU5w== 19743
5abbce2859133f200af2dc3df90aea8dd6982f94abc2692845c0a302e8d0b748 1841 CHANGELOG.md
75d73ff55802875b0c3da3e9531c61d6858f9e63015b9e137c701e34d3b106df 1061 LICENSE
0dd61bcd04f5b0e14ea5b542d6f4f3ce11d5caa9ed01b53f9387bdccf1f4670f 7076 README.md
5b24dc4e40a44d35f6d80df49a4126ff41fda5ce9f682d2f24e52fc0f67f7656 357 adapters/r3f/use_flow_frame.d.mts
c0c12c88275af848d186595651ccde41c56146ea414a0c704b21e1f08c23fc6c 208 adapters/r3f/use_flow_frame.mjs
8ee4e3fb9ea9b2304e4a7e63ca889bb8d3d82e0fda8132ec9422f1c58c83a4fc 2281 bridge/clock.mjs
a6646ca0de77d696c1ab518ac1c07f5281232d0cbae694b1f9dc706122bb921b 710 bridge/frame_scheduler.d.mts
c92db1a406b6dd9728ad59d170ed38e099e15bad21c241add46b4822352bc87a 2137 bridge/frame_scheduler.mjs
6ce7e002e3c741d4798bb534ff206d8abdb456f1396126039c080bcf1c9ae029 5929 bridge/internal.mjs
0806a477c3283d8d9952cfca6d06a74fa1d21d1110940b52dadcd8b13589f2af 678 bridge/module_compiler.d.mts
6a7d30371349fc55168438651ae8806762896adcaefeddccd79a7cc6f1052c45 222 bridge/module_compiler.mjs
cb7c66b087cf68fa69995030908ae14f86bb156132403fe2cd618a33b6b0016a 1478 bridge/runtime.d.mts
81b69798188b69d3aa545c7f96e9b1f27790bcee7724b31e4b20640c73c3681e 385 bridge/runtime.mjs
7c54ca24495d4dd5db1e40f8ef03cefca38f63346952c17b7ed1913956e374ac 1129 bridge/wheel_ownership.d.mts
11f15088b31bf4a019eefcb57594e06d739d61f61467f6e6b043d1859245f932 1344 bridge/wheel_ownership.mjs
430cfc1549112427b5e3dfbe80e4c2634ad5cfe24b44fd12d8e6830b16f3a656 11441 core.wasm
2dea02571fd625a46a23a3f9cc7c6fa9628062776e8193a8f322ebcf25382a4e 8482 docs/PUBLIC_API.md
e2533b14467538c8176df90a9f3bf15015c642fcf1cf56004cd1ae41dccb1371 13466 docs/USAGE.md
6b50cdc07c86e618d8dd93b5a5f67d390e0473d99bdd1187eeb0a4d4d556d67e 519 index.d.mts
69e404014d5e57883372a0a95398f8ab5b5d66784f9a44dd66d57f2b3ae953c4 268 index.mjs
29b0c71e01ef77db9cd9145525ad5eb11ac960d318c5f76539adddd7587119bb 1166 package.json
d0e5ac2e1265c016f6b1ad0835f240963a4a78446bd0891f63b861e7a57f0cc8 66 r3f.d.mts
d0e5ac2e1265c016f6b1ad0835f240963a4a78446bd0891f63b861e7a57f0cc8 66 r3f.mjs
```

## Consumer observations

The matrix reuses the Phase 1A and 1B fixtures in temporary consumers, replacing relative imports with the two public package paths and resolving the Wasm asset with Node. Each passing compiler loads all seven declarations. Strict checking, exact optional properties, no emit and declaration checking remain enabled. Only 5.3 and 5.4 omit the unsupported noUncheckedSideEffectImports option. Compiler versions are individual observations. The 5.4 language floor comes from NoInfer. The minimum verified proposal is 5.4.5 without extrapolation to other patches or intermediate versions.

| TypeScript | Browser NodeNext / Bundler | ES2022 NodeNext with Node / bare |
| --- | --- | --- |
| 5.3.3 | Negative control only | Bare entry graph fails with six TS2304 diagnostics for NoInfer |
| 5.4.5 | PASS / PASS | PASS / PASS |
| 5.8.3 | PASS / PASS | PASS / PASS |
| 7.0.2 (npm dist-tags.latest observed during qualification) | PASS / PASS | PASS / PASS |

TS 5 uses @types/node 24.0.4 and undici-types 7.8.0. TS 7 reproduces TS2320 in that Node package at https.d.ts(25,15) for the inherited port property. The passing TS 7 configuration uses @types/node 24.19.5 and undici-types 7.24.6. Bare resolution does not establish streaming support.

- Root values are createFlowRuntime, compileFlowModule, createFrameScheduler and applyWheelNavigationIntent. Only useFlowFrame is exported at /r3f. Root type names are FlowRuntime, FlowRuntimeConfig, FlowSnapshot, PhaseIdentity, ActiveTransitionSnapshot, TransitionDirection, RequestDisposition and FlowModule. Scheduler IDs, response inference and wheel collaborator helpers stay internal.
- The installed tests retain the literal, variance, mutable snapshot, transition, acquisition, scheduler, R3F callback and seven intent cases. ADR29-Q-F01 gives TS2345 at negative.mts(218,7) on 5.8.3. Each pair, same-domain correlation and explicit narrowing pass. Cross-domain union representation remains limited. Mismatches and omitted collaborators remain errors. No semantic rejection follows from that diagnostic.
- Both browser modes produce TS2307 on 21 private imports. Node rejects those paths with ERR_PACKAGE_PATH_NOT_EXPORTED and rejects a FlowRuntime value import. The headless dependency tree contains only WIF. Native and streaming modules construct working Runtimes. The five historical headless cases include three matching 22-step traces. Only the historical Node version and registry provenance checks are replaced for replay.
- TS 5.8.3 checks JSX with React 19.3.0, Fiber 9.8.0, Three 0.186.1, @types/react 19.3.0 and @types/three 0.186.0. Test renderer 9.1.1 runs H01 through H09 via installed imports, including rerender, multiple observers, no semantic ticking and unmount without disposal.
- TS 5.8.3 checks vite/client in Bundler mode. Vite 7.3.6 and Rollup 4.59.0 emit one byte-identical Wasm asset. The Node loopback HTTP server serves only production build routes with application/wasm for the asset. Chromium and ChromeDriver 156.0.8078.79 observed acceptance, selection B, initial zero progress and subsequent progress. This qualifies only the tested Vite ?url path.

No CommonJS, legacy resolver, public DOM, wider peer range, universal asset loader or release readiness claim.
