import type { PhaseIdentity, RequestDisposition } from "./runtime.mjs";

type Next = { next(): RequestDisposition };
type Previous = { previous(): RequestDisposition };
type Direct<P extends PhaseIdentity> = {
  goTo: (phase: P) => RequestDisposition;
};
type Target<P extends PhaseIdentity> = { type: "target"; target: NoInfer<P> };

// Keep each intent set paired with every operation it can dispatch.
type Choice<I, R> = { intent: I; runtime: R };
type Navigation<P extends PhaseIdentity> =
  | Choice<"next", Next>
  | Choice<"previous", Previous>
  | Choice<Target<P>, Direct<P>>
  | Choice<"next" | "previous", Next & Previous>
  | Choice<"next" | Target<P>, Next & Direct<P>>
  | Choice<"previous" | Target<P>, Previous & Direct<P>>
  | Choice<"next" | "previous" | Target<P>, Next & Previous & Direct<P>>;

/** Issue one Runtime request. Only acceptance permits default prevention. */
export function applyWheelNavigationIntent<Phase extends PhaseIdentity>(
  options: Navigation<Phase> & {
    event: { cancelable: boolean; preventDefault(): void };
    preventDefault?: boolean | undefined;
  },
): RequestDisposition;
