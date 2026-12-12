import type {
  FlowRuntime, FlowModule, FlowRuntimeConfig, FlowSnapshot, RequestDisposition,
  PhaseIdentity, ActiveTransitionSnapshot, TransitionDirection,
} from "web-interactive-flow";
import { createFlowRuntime } from "web-interactive-flow";

type Page = "home" | "about";
declare const config: FlowRuntimeConfig<readonly ["home", "about"]>;
declare const module: FlowModule;
const runtime: FlowRuntime<Page> = createFlowRuntime(module, config);
const result: RequestDisposition = runtime.next();
const snapshot: FlowSnapshot<Page> = runtime.getSnapshot();
const selected: PhaseIdentity = snapshot.selected;
const transition: ActiveTransitionSnapshot | null = snapshot.transition;
if (transition) {
  const direction: TransitionDirection = transition.direction;
}
// @ts-expect-error No hook at root.
import { useFlowFrame } from "web-interactive-flow";
// @ts-expect-error No Runtime constructor at the adapter entry point.
import { createFlowRuntime as misplaced } from "web-interactive-flow/r3f";
// @ts-expect-error Type-only exports have no value.
void FlowRuntime;
