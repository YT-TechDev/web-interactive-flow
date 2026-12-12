import type { FlowSnapshot, PhaseIdentity } from "../../bridge/runtime.mjs";

/** Observe one semantic snapshot per R3F frame without advancing Runtime time. */
export function useFlowFrame<Phase extends PhaseIdentity>(
  runtime: { getSnapshot(): FlowSnapshot<Phase> },
  callback: (snapshot: FlowSnapshot<NoInfer<Phase>>, delta: number) => void,
): void;
