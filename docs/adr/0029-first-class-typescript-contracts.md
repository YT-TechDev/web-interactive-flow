# ADR-0029 — First-class TypeScript contracts preserve Runtime and host independence

Status: Accepted

Owner approved adoption after the R1 differential review of candidate `1351312c0edb91963bdde6a2caf2c0406020a520` (PR #217; CI run 49031066837). ADR29-Q-F01 was resolved at the design-contract level. The review was a same-session differential review, not a separate independent session. Acceptance establishes design authority upon integration; product type qualification remains required.

## Context

Baseline: `92c41059984da37562ca0c00841c67792ddffd7b`, tree `b1c4d90d895d36c3e8e66318cd3d8aa38c2d04da`.

The v0.2.0 package exposes four root functions, one R3F hook, and a Wasm asset. Its JavaScript ESM and copy-only distribution are already established. The v0.3.0 Owner direction is TypeScript first, followed by separately qualified public DOM integration in the same release. This ADR addresses only the existing v0.2.0 public surface. It neither selects nor publishes a DOM entry point.

Authority: I-01 through I-07, ADR-0004 through ADR-0011, ADR-0027 and ADR-0028; `docs/PUBLIC_API.md` summarizes the current implementation boundary. In particular, type checking does not own semantic acceptance or eligibility.

## Decision

1. Preserve production `.mjs` and Wasm bytes and existing runtime exports. Use audited handwritten `.d.mts` declarations with mandatory type-conformance tests. No transpilation or second semantic implementation. Expand the copy-only staging allowlist only for approved declarations and documentation; declare `types` before `default` in each existing JavaScript subpath's conditional export. Type-only names do not become runtime exports. No deep imports or `./dom` yet.
2. Infer phase identity from literal `phases` using a const type parameter; prevent `initial` and target arguments from broadening the domain using `NoInfer`. Accept mutable and readonly arrays; dynamic string arrays retain runtime validation. Reject an empty literal domain when no valid initial can be inferred. Do not promise static uniqueness, arbitrary array membership, integer/range checks, or temporal eligibility. Keep function-property syntax for `goTo` to avoid the method bivariance exception under strictFunctionTypes. Explicit type widening, assertions, any, mutable aliasing and non-strict configurations are not soundness guarantees.
3. Preserve exact snapshot fields and nullable transition; keep current mutable structural snapshot representation (no new readonly/frozen promise). Disposition remains accepted/rejected only; exceptions, disposal and validation are runtime contracts. Use `number` for time quanta and progress; document the existing numerical bounds. Do not invent brands for these numeric values or a public exception class.
4. Resolve the platform module/Response types through conditional types on `typeof globalThis`. Where a native Module declaration exists, accept its object-shaped type (including externally acquired modules). Else use an opaque declaration-only module token for the compiler result. Where no platform Response type exists, the Response value type resolves to `never`; no successful acquisition of a Response is modeled in that environment, and a rejected `Promise<never>` remains possible. The package can still be imported for type-only and other supported structural uses. This fallback does not invent a global WebAssembly or Response declaration. Native Module is structurally empty in the tested DOM library; `{}` can type-check, but platform/Runtime compatibility validation remains mandatory. Do not claim nominal authenticity, module ABI validation at compile time, or arbitrary untyped external module support. No required DOM or Node ambient type reference and no required React/R3F type import in the root.
5. Preserve minimal collaborators: scheduler uses tick/getSnapshot, R3F uses getSnapshot only. Scheduler IDs are opaque, with `null` excluded because it is the existing no-pending sentinel. Keep zero; explicit undefined currently reaches cancelFrame and is not newly prohibited. A synchronous frame delivery, broken cancellation, duplicate clock or invalid timestamps are not proven safe by types. Callback inference must not narrow the observed snapshot. Hook does not tick, dispose, expose RootState, or alter frame priority.
6. Wheel accepts adjacent and tagged direct-target intents, including phase identities next/previous/empty. Preserve the intent-specific minimum Runtime collaborator. For a union intent on one Runtime collaborator, require all methods that might be invoked. For a correlated union of complete option objects, preserve the correlation between the intent and its required collaborator within a single phase domain. A correlated union spanning distinct phase domains is not guaranteed by this initial declaration design; support for such unions requires separate type research. Callers may narrow each branch before invoking the helper. This limitation affects static representability only, not the set of valid JavaScript operations. Do not use `any`, unchecked assertions, or artificial phase-domain widening to make an invalid or unproven pairing compile. Allow explicit undefined for the defaulted prevention policy. Use structural event fields (cancelable/preventDefault), not mandatory DOM WheelEvent. Preserve exactly-one-call and accepted-only prevention, including validation and post-acceptance exceptions. The proposed typed union models the seven nonempty combinations of three operation families; no new behavior or public DOM listener. Custom collaborators are expected to implement the semantic disposition contract; permissive JS behavior is not an endorsement of arbitrary return strings.
7. Preserve `./core.wasm` as an asset subpath, without asserting a JavaScript default export or universal URL import. Vite `?url` is consumer-tooling-specific; qualify it separately using actual Vite and its type declarations. Do not add a broad ambient wildcard declaration in WIF.
8. Initial qualification target is strict TypeScript 5.8.3, NodeNext and Bundler, skipLibCheck false, exactOptionalPropertyTypes and noUncheckedSideEffectImports true in fixtures. The candidate uses features introduced in TS 5.0 and 5.4; 5.4 is a feature floor, not a verified support promise. Set a supported compiler floor/range only after real compiler matrix and artifact qualification.

## Alternatives and consequences

- Full TS rewrite: rejected for this frontier; no evidence justifies production byte transformation. JSDoc generation: not selected now; reconsider if declaration drift becomes costly.
- Unconditional DOM native types: rejected by TS2503 in a DOM-free Node fixture. Always opaque Module: rejected because it blocks typed external native Modules. Always object: rejected as unnecessarily broad for fallback environments. Conditional platform typing retains native interoperability with explicit residual structural limitations.
- Full Runtime required for every wheel intent: rejected; unnecessarily excludes existing minimal collaborators. Generic dispatcher or DOM facade: deferred.
- Readonly snapshot or branded time numbers: deferred; no new semantic promise justified by this study.

## Evidence

Phase 0B-R1 research used a synthetic packed declaration model, not the product. The model contained placeholder JavaScript and Wasm files, not executable WIF. Exact scheduler and clock source Git blobs were independently matched and executed with fake collaborators; native Module brand behavior was probed in Node 22.16.0. This is bounded research, not qualification of actual WIF Wasm, real R3F, Vite, or a TS version range.

The local research archive was identified by SHA-256 `63569e61ec04767cd4992a100be7b9f7ebc14312285ad78d30242e91621b9300`. It is not included in this docs-only PR. The following record preserves the observed results, not a claim that the full experiment is reproducible from this repository alone. Production conformance fixtures must be committed during Phase 1.

Environment: Node 22.16.0, npm 10.9.2, TypeScript 5.8.3, @types/node 24.0.4, undici-types 7.8.0 (local copies; registry/DNS access was unavailable during research). The four positive compiler configurations and native/scheduler probe were re-run before submitting this proposal.

| Experiment | Observed result |
| --- | --- |
| Browser / NodeNext | PASS |
| Browser / Bundler | PASS |
| ES2022 / Node types, no DOM | PASS |
| ES2022 / no ambient Node or DOM | PASS (type resolution/structural usage only) |
| Direct WebAssembly namespace reference with Node types and no DOM | Expected failure TS2503 observed |
| Literal phase inference, invalid initial/target, variance, nullable transition and callback checks | Positive and expected-rejection fixtures compiled as intended |
| Wheel intent-specific collaborators, including union intents | Candidate fixture compiled as intended |
| Native Module brand | Plain object rejected by native API; a genuine empty module passed native brand checking only |
| Scheduler request identifiers | 0, Symbol, object and undefined each reached cancelFrame once; null did not |

### Final review finding ADR29-Q-F01 (R1)

The Phase 0B-R1 synthetic declaration was additionally reviewed at candidate `387f004f28feaa557644b40c040b95f960889218`. A direct call with an options union of the following two correlated branches produced TS2345 under strict TypeScript 5.8.3 in the review. Each branch separately describes a valid Runtime/target pairing.

```ts
import { applyWheelNavigationIntent } from "web-interactive-flow";
import type { FlowRuntime } from "web-interactive-flow";

type Options =
  | { runtime: FlowRuntime<"home">;
      intent: { type: "target"; target: "home" } }
  | { runtime: FlowRuntime<"about">;
      intent: { type: "target"; target: "about" } };
declare const options: Options;
declare const event: { cancelable: boolean; preventDefault(): void };

// The original declaration candidate rejected the correlated union.
applyWheelNavigationIntent({ ...options, event });
```

A caller-owned outer discriminant or explicit control-flow branch may enable narrowing; this is not a new WIF option or public API field. Phase 1 must reproduce the original failure, test explicit branch narrowing, and verify that mismatched pairs still fail. The final-review result concerns the synthetic declarations only. R1 corrects the scope of the proposed architecture, not the declaration implementation or runtime behavior. No cross-domain direct-union support is claimed.

All positive configurations use strict mode, skipLibCheck false, exactOptionalPropertyTypes and noUncheckedSideEffectImports. Expected-error directives check negative cases; these are not exhaustive proofs of type soundness.

Exact source blob identities for the runtime probe:

- [bridge/frame_scheduler.mjs](../../bridge/frame_scheduler.mjs): `ecb72fc3083f2ac4713575f31ffa55cbf76cfab3`
- [bridge/clock.mjs](../../bridge/clock.mjs): `43feb519f7a7a9fdbc200f81cf0e217d1f642346`

References:
- https://github.com/YT-TechDev/web-interactive-flow/tree/92c41059984da37562ca0c00841c67792ddffd7b/docs/adr
- https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html
- https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-4.html
- https://www.typescriptlang.org/docs/handbook/modules/reference.html

## Acceptance and implementation gates

The Owner approved the above choices after the R1 differential review, including the conditional platform type, null sentinel and compiler support policy. Preserve the review record and the unresolved research limitations. Phase 1 must test actual staged npm tarball, all existing JS/runtime/browser/R3F tests, runtime export equivalence, unchanged production JS and Wasm bytes at the fixed toolchain, positive and negative compiler cases, native and compiler-produced modules, DOM-free Node consumer, no required framework peers at root, real R3F types and Vite asset import. Verify declaration/runtime parity, version floor and public/private package resolution. For the wheel contract, qualify all seven nonempty intent-family combinations, minimal collaborators, same-domain correlated options, branch-narrowed cross-domain options, and rejection of mismatched runtime/target pairs. Retain the distinct-domain correlated-union counterexample as a tracked research case: record whether direct support is established or remains outside the initial typed contract; do not misclassify a valid JavaScript pairing as a semantic rejection. CI green alone is not acceptance. DOM public design remains Phase 2 and requires new ADR authority for the closed export boundary.
