import type { FlowSnapshot, PhaseIdentity } from "./runtime.mjs";

// Only null denotes no pending request. Even undefined is passed to cancelFrame.
type RequestId = NonNullable<unknown> | undefined;

/** The host owns asynchronous delivery, cancellation and a single monotonic clock. */
export function createFrameScheduler<Phase extends PhaseIdentity, Id extends RequestId>(
  options: {
    runtime: {
      tick: (dt: number) => void;
      getSnapshot(): FlowSnapshot<Phase>;
    };
    requestFrame: (callback: (timestampMs: number) => void) => Id;
    cancelFrame: (requestId: NoInfer<Id>) => void;
    onFrame: (snapshot: FlowSnapshot<NoInfer<Phase>>) => void;
  },
): { start(): void; stop(): void };
