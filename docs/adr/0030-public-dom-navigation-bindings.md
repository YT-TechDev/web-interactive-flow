# ADR-0030 — Public DOM navigation bindings are isolated, explicit, and request-scoped

**Status: Accepted**  
**Research revision:** Phase 2B-R1 (Pointer fault lifecycle)  
**Target milestone:** v0.3.0  
**Baseline:** `f7eda45adcea48e2802b2c870c31044d0315f201` (tree `72a6e40defe124a3d6aa189ae1531494be318279`)

## Context

The current package exports a framework-neutral root, a read-only R3F entry, and a Wasm asset. The root wheel helper accepts three normalized intent forms after ADR-0028. Source-level wheel, keyboard, and pointer listeners are not public APIs. Keyboard and Pointer accept only adjacent intent in the current source; Pointer already has synchronous, originating-policy feedback. Existing TypeScript contracts preserve the runtime phase domain and do not impose DOM ambient types at the root.

WIF-UsagePage exercises explicit input targets, accepted-only wheel prevention, adjacent and direct-target requests in a consumer-owned grid, consumer-owned pointer preview and capture, and independent scheduling and rendering. It is evidence for small seams, not for standardizing those application policies or requiring a combined host.

The fixed source and scoped experiments demonstrate ordinary listener behavior, real Runtime requests through a disposable model, and the limits of exposing current internals directly. In particular, a structural target can throw after registering or fail to remove a listener; resolver-time cleanup can leave a request path live in the current source; and a nested PointerEvent can replace the active gesture before an earlier result is reported to its policy. These are distinct from semantic eligibility or a failure in the Wasm state machine.

Phase 2B-Q identified two additional counterexamples in the original research model: a policy exception on pointerup can leave gesture state active (F01), and a disposition callback can throw before completing commitment, allowing a later request even after an earlier acceptance (F02). Phase 2B-R1 reproduced both against the original model using the qualified Wasm Runtime. It also found that a successful abort call is not proof that an arbitrary caller policy has repaired all hidden or external state. This revision specifies terminal Pointer fault containment without widening the public export or semantic contract.

## Decision

### Scope and package boundary

Add one explicit public subpath, `web-interactive-flow/dom`, in the existing package. Its runtime exports are `bindWheelNavigation`, `bindKeyboardNavigation`, and `bindPointerNavigation`. Its named type exports are `NavigationIntent<Phase>` and `BindingCleanup`. Options may be inferred from the declarations; no named options, policy object, error class, or dispatcher is required as a separate export.

Use a copy-only stage and a paired handwritten facade declaration. The export-map entry uses `types: "./dom.d.mts"` before `default: "./dom.mjs"`. DOM ambient requirements are opt-in through this entry. A platform event is not guaranteed to have the claimed interface merely because its type string matches. Qualify the event interface at the public boundary, including same-origin cross-realm events; do not select a particular validation technique in this ADR. An unqualified event must not reach the typed policy as a valid input or issue a Runtime request. Document the supported browser and compiler configurations.

Keep the existing root, R3F and Wasm exports and their existing JavaScript and declaration contracts. Keep root import and root type resolution independent of DOM and framework peers. No DOM globals are needed to import the public facade; DOM capabilities are relevant when binding and processing input. Internal implementation files may be copied where needed but do not become package-name import paths. The accepted-only recognizer, input host, and flow host remain non-public. Do not add a CommonJS or SSR behavior guarantee.

### Binding contract

Each factory owns its own registration on a caller-supplied, fixed EventTarget and returns an idempotent synchronous cleanup function. The only event types are `wheel`, `keydown`, or `pointerdown` / `pointermove` / `pointerup` / `pointercancel`, respectively. No implicit document/window selection, capture-phase routing, native capture, or policy discovery is part of the contract.

Wheel and Keyboard accept a synchronous raw-event resolver, a qualifying Runtime collaborator, an optional synchronous `onDisposition(intent, disposition)`, and optional `preventDefault` (defaults to true, including when omitted or explicitly undefined). Pointer accepts a Runtime collaborator and one caller-owned exclusive policy session with a synchronous `handle(event)`, required `abort()`, and optional synchronous `onDisposition(intent, disposition)`. An omitted or undefined optional feedback callback is absent. Pointer does not suppress native defaults. Callers own non-Pointer resolver resources such as a wheel burst timer; they also own the scheduler, Runtime, application topology, and presentation.

The result of a resolver or policy is a decline (`null` or `undefined`), an adjacent intent (`"next"` or `"previous"`), or a tagged direct target (`{ type: "target", target: Phase }`). A bare phase name is not a direct target. The target value in a well-formed tagged intent is validated by the Runtime, including configured empty or reserved-string identities. Shape/admission errors, missing operations, invalid results of structural collaborators, and Runtime exceptions are not `rejected`. Record the operation and target value actually sent; feedback must identify that value, not an object later mutated by a caller. Do not guarantee proposal-object identity.

For a valid proposal that reaches Runtime, call exactly one compatible operation, with no eligibility prediction, retries, replay, async feedback, or synthetic intermediate requests. Do not use a Runtime snapshot to predict acceptance. A caller may read its semantic selection to resolve application topology but cannot use host-side guesses as a replacement for acceptance. Type intent families against the minimum collaborator that can implement them, infer the target domain from the Runtime, and use contravariant function properties and `NoInfer` where needed. Direct correlated unions across distinct phase domains are not guaranteed; branch before binding. Retain the ADR-0029 compiler floor and existing fallback behavior.

### Observable lifecycle and reentrancy

A new binding starts inert until every registration completes. A Pointer binding owns a single exclusive policy session when installation begins; failure before taking ownership does not transfer that session. On setup failure after ownership begins, close first, attempt to remove all attempted registrations, including one that may have registered before throwing, and attempt to abort the owned Pointer session once. Match listener identity and capture setting. Preserve the setup error even if release also fails.

#### Pointer session fault boundary

For an active Pointer delivery admitted to the policy path, any exception escaping policy resolution, normalized-intent validation, Runtime operation lookup or invocation, disposition validation, or originating feedback terminates that binding permanently. The rule includes exceptions before a visible mutation, after a partial mutation, and on down, move, up, or cancel. No universal rollback of caller policy state is possible. Do not attempt to reset and reuse the failed session.

A missing or non-callable Runtime operation, a throwing method accessor, a throwing operation (including a disposed Runtime or unknown configured target), and a return other than the two valid dispositions are terminal for this Pointer binding. They do not produce a disposition. A structural collaborator might mutate semantic state before throwing or returning an invalid value; the binding has no valid outcome to route and does not inspect, repair, dispose, or roll back the Runtime. An ordinary returned `rejected` is not a fault, nor is an ordinary returned `accepted`. Either may be followed by a later request under caller policy. An exception during feedback for either valid result is a host fault; commit progress inside the callback does not change closure or the returned disposition.

This rule targets Pointer's owned session. Wheel and Keyboard keep their existing resolver lifetime behavior: a resolver, invocation, or host-effect exception is reported without automatic binding termination on that basis alone. Callers own any reset, cleanup or replacement necessary for stateful resolvers, timers and other resources. Their feedback callbacks also remain synchronous and request-scoped; effect failure does not undo the Runtime result. This difference does not change normalized intent or package API symmetry.

#### Closing and draining

A Pointer binding transitions from Installing to Active, or from Installing or Active to Closing and then Closed. Closing is immediately inactive to all new deliveries, even if physical removal fails or removal itself executes caller code. There is no return to Active. A detached Element still requires explicit cleanup.

If closure starts before entering a Runtime operation, issue no request. Recheck logical activity after policy and potentially reentrant collaborator access and before entering Runtime. If a Runtime operation has already been entered, finish the existing synchronous transaction: route a valid returned disposition to the same originating feedback at most once, even if closing has begun; never replay it into a replacement session. No feedback is invented for an exception or invalid return. A callback already in progress cannot be undone. New deliveries do not call the policy or Runtime while the binding is closing.

Attempt every owned listener removal once when closing begins. After in-flight resolver, operation and feedback work has unwound, attempt Pointer policy abort exactly once, regardless of other failures. With no in-flight work, attempt it in cleanup itself. A throwing abort does not reactivate the binding or make the session reusable. Residual listeners remain logically inert. Subsequent cleanup is a no-op, including reentrant cleanup while closing. Replacement requires a fresh exclusive policy session that admits its own fresh gesture; stale tails and dispositions are not transferred. Independent bindings, unrelated listeners, scheduler and Runtime lifetime are not owned or changed by this closure.

#### Reentrancy and exception precedence

Wheel and Keyboard continue to drop same-binding nested deliveries without queuing. A Pointer delivery reentering the same active binding records a host fault and begins closure before processing the nested event. Report that fault once at the original synchronous listener boundary after draining and abort; the nested handler does not throw independently, enter policy or Runtime, or schedule work. If closure was already underway, residual nested deliveries are inert and do not add another fault. No other binding is arbitrated or inhibited by this rule.

The first failure observed within setup, external cleanup, or the owning synchronous listener transaction is the error that is reported. Explicitly track the presence of failure independently of the thrown value: `throw null` and `throw undefined` are real failures. Attempt every required removal, any still-owed feedback for a returned disposition, and the single abort; later failures never replace the first. If cleanup is called from within active Pointer work, it closes logically and attempts removals there, but reporting a removal or deferred-abort failure belongs to the owning synchronous listener boundary, not the nested cleanup caller. A removal failure recorded during such explicit cleanup can precede a callback failure that occurs later as the callback unwinds. Idle cleanup reports its first failure to its direct caller. Setup failure remains primary over rollback failures. An event listener entering its error boundary does not guarantee that an event dispatcher receives the exception: native DOM dispatch reports listener errors through its host mechanism; structural collaborators may propagate errors directly or otherwise define their own delivery semantics.

### Request-origin feedback and effect ordering

Process the raw event, resolve policy, validate the normalized form, invoke Runtime, and obtain its disposition, in that order. On `accepted`, Wheel or Keyboard may request default prevention only when enabled and cancelable; Wheel must use an explicitly non-passive registration when prevention is enabled. Then attempt the originating feedback once when provided, for either disposition. If prevention fails, still attempt that feedback. If feedback or cleanup also fails, report the first failure without converting a returned disposition or undoing Runtime state. If Runtime returns no valid disposition, do not prevent or call disposition feedback. For Pointer, a feedback fault terminates the session as defined above; a valid result that was passed to the failed callback remains a fact of the original transaction. The binding makes no promise that the customer's commitment completed. An accepted-only policy can enforce its own conditional gesture commitment; neither optional feedback nor the one-request-per-proposal rule guarantees at most one accepted request per gesture for every policy. A valid disposition is not a guarantee about actual browser cancellation or successful presentation. A structural Runtime that mutates and then throws has not reported a disposition; do not guess the outcome.

Keep feedback synchronous, scoped to the request issued by that binding, and limited to the intent and disposition. Do not await a returned value or use global Runtime decorators. The caller may decide whether to project state, log, or notify after the applicable effect; there is no second presentation callback. Preserve ADR-0015: do not deduplicate across independent bindings, use `defaultPrevented` as arbitration, stop propagation, or decide that a nearer target is the winner.

## Compatibility and relationship to accepted decisions

This decision is deliberately narrower than making repository source modules public. It extends the authorized v0.3.0 export inventory in ADR-0011, ADR-0027, and ADR-0029 by the single explicit `./dom` entry, and the generic public Keyboard/Pointer intent inventory beyond the initial adjacent-only scope of ADR-0013/0014 and ADR-0017/0019. ADR-0028's existing root helper is unchanged. ADR-0006 scheduling, ADR-0008 prevention ownership, ADR-0015 independence, ADR-0016 host ownership, ADR-0017 teardown, ADR-0018/0019 originating commitment, and ADR-0020–0026 recognizer rules remain in force. This accepted decision authorizes the scoped design for a separately approved implementation. Until that implementation is integrated and qualified, the actual package export inventory and current-source restrictions in AGENTS.md and the public documentation remain unchanged: there is no public DOM subpath. Update those documents and the package/release checks explicitly in the implementation PR. Acceptance is not implementation, integration, or release authorization.

## Alternatives considered

- **Re-export the existing DOM modules.** Rejected for this proposal: source-level APIs are not yet safe public contracts under partial registration, structural cleanup failure, and Pointer reentrancy.
- **Expose DOM at the root.** Rejected: increases compatibility surface and risks leaking DOM ambient requirements into unrelated consumers.
- **Compose inputs by default.** Deferred: application topology and ownership are diverse, and the public contract would need partial setup, replacement, and cross-binding error semantics before there is demonstrated demand.
- **Combine inputs and the frame scheduler.** Deferred: couples two independent lifetimes, obscures clock epoch ownership, and raises duplicate-clock risks.
- **Use an AbortSignal-only contract.** Deferred: native listeners can use it internally, but it does not itself handle a running callback, arbitrary collaborator failures, or policy abort.
- **Allow nested input, queue it, or drop all nested events without termination.** Not selected: immediate nesting can misroute feedback, queuing changes dispatch-time cancellation and ordering, and silent Pointer terminal loss can leave stale state.
- **Use global, asynchronous, or acceptance-only feedback.** Not selected: these can mutate an unrelated gesture or lose necessary rejection facts.
- **Propagate Pointer policy or feedback exceptions without closing.** Not selected: F01 and F02 each allow a later real Runtime operation in the original model.
- **Abort the current gesture and keep the same Pointer session active.** Not selected: abort can throw or return without repairing hidden caller state. Terminal containment makes no recovery or reset theorem for arbitrary policy code.

## Consequences and non-goals

Hosts gain explicit, independent binding lifetimes and a shared intent/result vocabulary. They must still provide policies and compose their own inputs, lifetime, scheduling, and rendering. Same-binding Pointer reentrancy and active processing faults are terminal for the binding. A new session is required to resume, and it receives neither feedback replay nor old gesture state. An application that needs to issue another operation may use its separately held Runtime access or an independently owned binding, subject to the existing no-arbitration rules.

No thresholds, coordinates, axes, gesture algorithm, default keys, touch-action styles, accessibility conformance, pointer capture, focus management, topology, animations, React hooks, or bundler behavior outside qualified paths is decided here. No MoonBit, Wasm ABI, scheduling, renderer, or release behavior is changed by this proposal.

## Qualification before public shipment

1. Qualify each intent and effect with the actual Wasm Runtime, including empty/reserved targets, known rejections, malformed inputs, and programmatic calls that must not reach a binding's feedback.
2. Run the R1 differential matrix against production-shaped inputs and the real packaged Runtime. Reproduce F01 terminal-event faults before and after mutation and F02 feedback faults before, during and after commitment with the old witness; prove containment in the implementation. Include every Pointer event type, intent and operation accessors, missing/invalid operations, actual unknown target and disposed Runtime, structural mutation before throw or invalid return, and legitimate rejection followed by acceptance. Verify valid disposition preservation, at-most-once originating routing, no replay, and replacement with a fresh policy.
3. Re-run structural fault cases and native DOM cases: partial add, physical removal failure, residual callbacks, abort failure, both cleanup cut points, nested cleanup, Pointer reentrancy at resolver/Runtime/feedback, and combinations with null/undefined throws. Prove logical closure first, all removals attempted, deferred abort exactly once after policy work, and one reporting boundary. Keep detached-target, native input cancellation, independent scheduler lifetime, active gesture replacement, and unrelated binding overlap gates. Include exact order and distinguish structural propagation from browser error reporting.
4. Add a negative scope gate: Wheel/Keyboard errors must not inherit Pointer session termination solely for API symmetry; stateful resolver resource ownership stays with the caller.
5. Qualify the explicit public tarball, its allowlist and byte compatibility, root without DOM/framework peers, R3F, Wasm asset resolution, supported TypeScript modes/versions, `ADR29-Q-F01` limits, and real-browser imported consumers. Do not infer release qualification from the research stub.
6. Validate at least one external consumer trace against WIF-UsagePage with the Wheel listener replaced, not duplicated. Keep a separate keyboard/pointer test surface where a production consumer still owns its capture, previews, accessibility, or framework lifecycle. Record unresolved browsers, trusted input paths, and migration constraints.
7. Record independent evidence and preserve explicit Owner decision gates for adoption, implementation integration, and release. A green baseline or research harness does not satisfy these gates.

## Acceptance record

The Owner approved the Phase 2B-R1 design on 2026-12-13 after differential design review. The supplied research record reports 49 passing differential tests and five native Chromium observations using the qualified Wasm Runtime and disposable binding models. F01 and F02 were resolved at the research-model boundary. The review did not independently rebuild Wasm or repeat the full browser suite. Production implementation, installed artifact qualification, external consumer migration, and broader browser coverage remain outstanding. All qualification requirements above remain mandatory.

Research input: `ADR-0030-Proposed-R1.md` (SHA-256 `a9e5b67b25959ad3721b0bed8c436f59cc97dec3f661056a66a7659d8e5a0b78`); `WIF-Phase-2B-R1-Evidence.zip` (SHA-256 `b0289655d38c2a2f7850b057a6242fe7e7b5763d6e03ff552a390d7ca3ed42d3`). These supplied research artifacts are not part of this documentation-only change or the package payload.

## References

- [Fixed WIF source and accepted ADRs](https://github.com/YT-TechDev/web-interactive-flow/tree/f7eda45adcea48e2802b2c870c31044d0315f201/docs/adr)
- [Fixed-main CI 49039900500](https://github.com/YT-TechDev/web-interactive-flow/actions/runs/49039900500)
- [WIF-UsagePage consumer source](https://github.com/YT-TechDev/WIF-UsagePage/tree/2739491ea4611ae18c9d0723c3dfa4a05555fbdc)
- [WHATWG DOM: Events](https://dom.spec.whatwg.org/#events)
- [W3C Pointer Events Level 3, Recommendation of 30 June 2026](https://www.w3.org/TR/2026/REC-pointerevents3-20260630/)
- [TypeScript modules reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html#packagejson-exports), [strict function types](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-6.html#strict-function-types), and [NoInfer](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-4.html#the-noinfer-utility-type)
- [Node.js package entry points](https://nodejs.org/api/packages.html#package-entry-points)
