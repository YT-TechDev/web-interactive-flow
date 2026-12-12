import type { FlowModule } from "./module_compiler.mjs";

export type PhaseIdentity = string;
export type RequestDisposition = "accepted" | "rejected";
export type TransitionDirection = "forward" | "reverse";

/** Runtime checks uniqueness, membership and integer quanta in [0, 2147483647]. */
export interface FlowRuntimeConfig<Phases extends readonly PhaseIdentity[]> {
  /** 1 through 2147483647 unique primitive strings. */
  phases: Phases;
  initial: NoInfer<Phases[number]>;
  transitionDuration: number;
  cooldown: number;
}

export interface ActiveTransitionSnapshot {
  direction: TransitionDirection;
  /** Finite and in [0, 1) while active. */
  rawProgress: number;
}

export interface FlowSnapshot<Phase extends PhaseIdentity> {
  selected: Phase;
  transition: ActiveTransitionSnapshot | null;
  cooldownActive: boolean;
  locked: boolean;
}

/** Runtime decides eligibility. Invalid inputs and use after disposal throw. */
export interface FlowRuntime<Phase extends PhaseIdentity> {
  next(): RequestDisposition;
  previous(): RequestDisposition;
  goTo: (phase: NoInfer<Phase>) => RequestDisposition;
  lock(): void;
  unlock(): void;
  /** Integer quanta in [0, 2147483647], validated at runtime. */
  tick(dt: number): void;
  getSnapshot(): FlowSnapshot<Phase>;
  dispose(): void;
}

export function createFlowRuntime<const Phases extends readonly PhaseIdentity[]>(
  module: FlowModule,
  config: FlowRuntimeConfig<Phases>,
): FlowRuntime<Phases[number]>;
