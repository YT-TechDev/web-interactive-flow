import { createFlowRuntime, type FlowRuntime } from "../../bridge/runtime.mjs";
import { compileFlowModule, type FlowModule } from "../../bridge/module_compiler.mjs";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)
    ? true : false;
type Check<T extends true> = T;

declare const wasm: FlowModule;
const time = { transitionDuration: 10, cooldown: 0 };
const runtime = createFlowRuntime(wasm, {
  phases: ["", "next", "previous"], initial: "", ...time,
});
type Phase = "" | "next" | "previous";
type Disposition = "accepted" | "rejected";
const next = runtime.next();
const previous = runtime.previous();
const direct = runtime.goTo("next");
runtime.goTo("previous");
runtime.goTo("");
type Requests = [
  Check<Equal<typeof next, Disposition>>,
  Check<Equal<typeof previous, Disposition>>,
  Check<Equal<typeof direct, Disposition>>,
];

// @ts-expect-error Initial cannot add a phase.
createFlowRuntime(wasm, { phases: ["a"], initial: "b", ...time });
// @ts-expect-error Empty literal has no possible initial.
createFlowRuntime(wasm, { phases: [], initial: "", ...time });
// @ts-expect-error Target cannot add a phase.
runtime.goTo("other");
// @ts-expect-error Wider consumers could send unknown phases.
const unsafe: FlowRuntime<string> = runtime;

declare const tuple: readonly ["a", "b"];
const mutable: ("a" | "b")[] = ["a", "b"];
createFlowRuntime(wasm, { phases: tuple, initial: "b", ...time }).goTo("a");
const pair = createFlowRuntime(wasm, { phases: mutable, initial: "a", ...time });
// @ts-expect-error Mutable arrays retain their declared element domain.
pair.goTo("c");

// Membership, uniqueness, numeric bounds and temporal eligibility remain dynamic.
declare const phases: string[];
declare const identity: string;
const dynamic = createFlowRuntime(wasm, { phases, initial: identity, ...time });
dynamic.goTo(identity);
dynamic.tick(-1);

const snapshot = runtime.getSnapshot();
type Snapshot = Check<Equal<typeof snapshot, {
  selected: Phase;
  transition: { direction: "forward" | "reverse"; rawProgress: number } | null;
  cooldownActive: boolean;
  locked: boolean;
}>>;
snapshot.selected = "previous";
snapshot.locked = snapshot.cooldownActive;
// @ts-expect-error Progress is nested.
snapshot.rawProgress;
// @ts-expect-error Inactive transition is null.
snapshot.transition.direction;
if (snapshot.transition) {
  snapshot.transition.rawProgress = 0;
  snapshot.transition.direction = "reverse";
  // @ts-expect-error Invalid direction.
  snapshot.transition.direction = "backward";
}

compileFlowModule(Promise.reject(new Error()));
// @ts-expect-error The caller owns fetching.
compileFlowModule("core.wasm");
// @ts-expect-error No buffered overload.
compileFlowModule(new Uint8Array());
// @ts-expect-error Only promises of responses are supported.
compileFlowModule(Promise.resolve(42));
// @ts-expect-error Even structurally empty native modules must be objects.
createFlowRuntime(42, { phases, initial: identity, ...time });

import { createFrameScheduler } from "../../bridge/frame_scheduler.mjs";
import { useFlowFrame } from "../../adapters/r3f/use_flow_frame.mjs";
import { applyWheelNavigationIntent as wheel } from "../../bridge/wheel_ownership.mjs";
import type { FlowSnapshot, RequestDisposition } from "../../bridge/runtime.mjs";

const reader = { getSnapshot: pair.getSnapshot };
const clock = { ...reader, tick: pair.tick };
type PairSnapshot = FlowSnapshot<"a" | "b">;
const narrow = (snapshot: FlowSnapshot<"a">) => {};
const frames = {
  runtime: clock, requestFrame: () => 0, cancelFrame: (id: number) => {},
  onFrame: (snapshot: PairSnapshot) => {},
};
const scheduler = createFrameScheduler({
  runtime: clock,
  requestFrame: (deliver) => {
    type Delivery = Check<Equal<typeof deliver, (time: number) => void>>;
    return 0;
  },
  cancelFrame(id) {
    type Id = Check<Equal<typeof id, number>>;
  },
  onFrame(value) {
    type Observed = Check<Equal<typeof value, PairSnapshot>>;
  },
});
type Lifecycle = Check<Equal<typeof scheduler, { start(): void; stop(): void }>>;
createFrameScheduler({ ...frames, requestFrame: () => Symbol(), cancelFrame(id: symbol) {} });
createFrameScheduler({ ...frames, requestFrame: () => ({ key: 1 }), cancelFrame(id: { key: number }) {} });
createFrameScheduler({ ...frames, requestFrame: () => undefined, cancelFrame(id: undefined) {} });
declare const mixed: number | undefined;
createFrameScheduler({ ...frames, requestFrame: () => mixed, cancelFrame(id: unknown) {} });
// @ts-expect-error Cannot drop undefined from the cancellation domain.
createFrameScheduler({ ...frames, requestFrame: () => mixed });
// @ts-expect-error Cancellation cannot narrow number to zero.
createFrameScheduler({ ...frames, cancelFrame: (id: 0) => {} });
// @ts-expect-error Incompatible cancellation.
createFrameScheduler({ ...frames, cancelFrame: (id: string) => {} });
const broad = { ...frames, cancelFrame: (id: unknown) => {} };
declare const nullable: number | null;
// @ts-expect-error Null is the pending sentinel.
createFrameScheduler({ ...broad, requestFrame: () => null });
// @ts-expect-error A possible sentinel is also invalid.
createFrameScheduler({ ...broad, requestFrame: () => nullable });
// @ts-expect-error Missing tick.
createFrameScheduler({ ...frames, runtime: reader });
// @ts-expect-error Missing snapshot.
createFrameScheduler({ ...frames, runtime: { tick: pair.tick } });
// @ts-expect-error Both phases can be observed.
createFrameScheduler({ ...frames, onFrame: narrow });
// @ts-expect-error No timestamp argument.
createFrameScheduler({ ...frames, onFrame: (s: PairSnapshot, ms: number) => {} });

const result = useFlowFrame(reader, (value, delta) => {
  type Observed = Check<Equal<typeof value, PairSnapshot>>;
  type Delta = Check<Equal<typeof delta, number>>;
});
type HookReturn = Check<Equal<typeof result, void>>;
// @ts-expect-error Both phases can be observed.
useFlowFrame(reader, narrow);
// @ts-expect-error No third argument.
useFlowFrame(reader, (s: PairSnapshot, delta: number, state: unknown) => {});
// @ts-expect-error Snapshot reader required.
useFlowFrame({}, () => {});

const event = { cancelable: true, preventDefault() {} };
const n = { next: runtime.next };
const p = { previous: runtime.previous };
const t = { goTo: runtime.goTo };
const np = { ...n, ...p };
const nt = { ...n, ...t };
const pt = { ...p, ...t };
type Target<P> = { type: "target"; target: P };
declare const adjacent: "next" | "previous";
declare const forward: "next" | Target<Phase>;
declare const backward: "previous" | Target<Phase>;
declare const all: typeof adjacent | Target<Phase>;
const request = wheel({ event, runtime: n, intent: "next" });
type ResponseType = Check<Equal<typeof request, RequestDisposition>>;
wheel({ event, runtime: p, intent: "previous", preventDefault: false });
const targets: Phase[] = ["", "next", "previous"];
for (const target of targets) {
  wheel({ event, runtime: t, intent: { type: "target", target }, preventDefault: true });
}
wheel({ event, runtime: np, intent: adjacent, preventDefault: undefined });
wheel({ event, runtime: nt, intent: forward });
wheel({ event, runtime: pt, intent: backward });
wheel({ event, runtime: { ...np, ...t }, intent: all });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: p, intent: "next" });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: n, intent: "previous" });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: np, intent: { type: "target", target: "" } });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: n, intent: adjacent });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: p, intent: adjacent });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: n, intent: forward });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: t, intent: forward });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: p, intent: backward });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: t, intent: backward });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: np, intent: all });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: nt, intent: all });
// @ts-expect-error Missing a possible operation.
wheel({ event, runtime: pt, intent: all });
// @ts-expect-error No bare direct identity.
wheel({ event, runtime, intent: "" });
// @ts-expect-error Null does not select the default.
wheel({ event, runtime, intent: "next", preventDefault: null });
// @ts-expect-error Boolean policy only.
wheel({ event, runtime, intent: "next", preventDefault: 0 });
// @ts-expect-error Missing prevention operation.
wheel({ event: { cancelable: false }, runtime, intent: "next" });
// @ts-expect-error Missing cancelability.
wheel({ event: { preventDefault() {} }, runtime, intent: "next" });
// @ts-expect-error Only semantic dispositions.
wheel({ event, runtime: { next: () => "other" }, intent: "next" });

declare const correlated:
  | { runtime: typeof n; intent: "next" }
  | { runtime: typeof p; intent: "previous" }
  | { runtime: typeof t; intent: Target<Phase> };
wheel({ ...correlated, event });

type Options<P extends string> = { runtime: FlowRuntime<P>; intent: Target<P> };
declare const home: Options<"home">;
declare const about: Options<"about">;
wheel({ ...home, event });
wheel({ ...about, event });
declare const options: typeof home | typeof about;
// @ts-expect-error ADR29-Q-F01: valid JS, no shared static phase domain.
wheel({ ...options, event });
declare const branch: { page: "home" } & typeof home | { page: "about" } & typeof about;
if (branch.page === "home") {
  wheel({ ...branch, event });
} else {
  wheel({ ...branch, event });
}
// @ts-expect-error A target cannot expand the Runtime domain.
wheel({ event, runtime: home.runtime, intent: about.intent });
// @ts-expect-error The reverse pairing also fails.
wheel({ event, runtime: about.runtime, intent: home.intent });
// @ts-expect-error The union includes an unsupported target.
wheel({ event, runtime: home.runtime, intent: options.intent });
// @ts-expect-error A structural collaborator also limits the target.
wheel({ event, runtime: t, intent: { type: "target", target: "unknown" } });
// @ts-expect-error An adjacent alternative cannot hide an invalid target.
wheel({ event, runtime: home.runtime, intent: forward });

declare const sameDomain:
  | { runtime: typeof nt; intent: typeof forward }
  | { runtime: typeof pt; intent: typeof backward };
wheel({ ...sameDomain, event });
declare const ambiguous: Target<"home" | "about">;
// @ts-expect-error A single tag can also carry a wider union of identities.
wheel({ event, runtime: home.runtime, intent: ambiguous });

declare const opaque: bigint | false | "" | symbol | undefined;
createFrameScheduler({
  ...frames, requestFrame: () => opaque,
  cancelFrame(id) {
    type ExactId = Check<Equal<typeof id, typeof opaque>>;
  },
});
