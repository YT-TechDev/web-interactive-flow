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
