import {
  bindWheelNavigation, bindKeyboardNavigation, bindPointerNavigation,
  type BindingCleanup, type NavigationIntent,
} from "../../dom.mjs";
import type { FlowRuntime, RequestDisposition } from "../../bridge/runtime.mjs";

type Page = "" | "next" | "previous";
declare const runtime: FlowRuntime<Page>;
declare const target: EventTarget;
const { next, previous, goTo } = runtime;
const direct: NavigationIntent<Page> = { type: "target", target: "" };
const cleanup: BindingCleanup = bindWheelNavigation({
  target, runtime, preventDefault: undefined,
  resolveIntent: e => e.deltaY ? "next" : { type: "target", target: "previous" },
  onDisposition(intent, result) {
    const i: NavigationIntent<Page> = intent;
    const d: RequestDisposition = result;
    // @ts-expect-error Feedback retains the full disposition union.
    const accepted: "accepted" = result;
  },
});
bindKeyboardNavigation({
  target, runtime: { previous }, onDisposition: undefined,
  resolveIntent: e => e.key ? "previous" : undefined,
});
bindPointerNavigation({
  target, runtime: { goTo }, policy: {
    handle: e => e.pointerId ? { type: "target", target: "next" } : null,
    abort: cleanup,
    onDisposition(i, d) {
      const phase: Page = i.target;
      const result: RequestDisposition = d;
    },
  },
});
bindWheelNavigation({ target, runtime: { next }, resolveIntent: () => "next" });
bindKeyboardNavigation({ target, runtime: { next, previous },
  resolveIntent: e => e.repeat ? "next" : "previous" });
bindWheelNavigation({ target, runtime: { next, goTo },
  resolveIntent: e => e.deltaX ? "next" : direct });
bindPointerNavigation({ target, runtime: { previous, goTo }, policy: {
  handle: e => e.pressure ? "previous" : direct, abort: cleanup,
} });
// @ts-expect-error No direct operation.
bindWheelNavigation({ target, runtime: { next, previous }, resolveIntent: () => direct });
// @ts-expect-error Missing previous for one branch.
bindKeyboardNavigation({ target, runtime: { next }, resolveIntent: e => e.repeat ? "next" : "previous" });
// @ts-expect-error Resolver must not widen the phase domain.
bindWheelNavigation({ target, runtime, resolveIntent: () => ({ type: "target", target: "other" }) });
// @ts-expect-error Policy must not widen the phase domain.
bindPointerNavigation({ target, runtime, policy: { handle: () => ({ type: "target", target: "other" }), abort: cleanup } });
// @ts-expect-error Pointer requires session teardown.
bindPointerNavigation({ target, runtime, policy: { handle: () => "next" } });
// @ts-expect-error Keyboard receives a KeyboardEvent.
bindKeyboardNavigation({ target, runtime, resolveIntent: e => e.deltaY ? "next" : null });
// @ts-expect-error Feedback cannot assume only acceptance.
bindWheelNavigation({ target, runtime, resolveIntent: () => "next", onDisposition: (_, d: "accepted") => {} });
// @ts-expect-error Internal recognizer stays private.
import { createAcceptedPointerRecognizer } from "../../dom.mjs";

declare const pair:
  | { id: "a"; runtime: FlowRuntime<"a">; resolveIntent: () => { type: "target"; target: "a" } }
  | { id: "b"; runtime: FlowRuntime<"b">; resolveIntent: () => { type: "target"; target: "b" } };
// @ts-expect-error Distinct phase domains require branch narrowing (ADR29-Q-F01).
bindWheelNavigation({ target, ...pair });
if (pair.id === "a") bindWheelNavigation({ target, ...pair });
else bindWheelNavigation({ target, ...pair });
bindKeyboardNavigation({
  target, runtime: { next: () => "accepted" }, resolveIntent: () => "next",
  onDisposition(i, d) {
    const intent: "next" = i;
    const disposition: RequestDisposition = d;
  },
});
// @ts-expect-error Declaration helpers are private.
import type { Options } from "../../dom.mjs";
