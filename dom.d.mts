import type { RequestDisposition } from "./index.mjs";

export type NavigationIntent<Phase extends string> =
  | "next"
  | "previous"
  | { type: "target"; target: Phase };

export type BindingCleanup = () => void;

type Next = { next: () => RequestDisposition };
type Previous = { previous: () => RequestDisposition };
type Direct<P extends string> = { goTo: (phase: P) => RequestDisposition };
type Runtime = Next | Previous | Direct<never>;

// Test the whole collaborator, so a union only permits shared operations.
type Available<R> =
  | ([R] extends [Next] ? "next" : never)
  | ([R] extends [Previous] ? "previous" : never)
  | ([R] extends [Direct<infer P>] ? { type: "target"; target: P } : never);

type Resolve<E, I> = (event: E) => I | null | undefined;
type Feedback<R> = (intent: Available<NoInfer<R>>, result: RequestDisposition) => void;
type Options<E, R, I> = {
  target: EventTarget;
  runtime: R;
  resolveIntent: Resolve<E, I>;
  onDisposition?: Feedback<R> | undefined;
  preventDefault?: boolean | undefined;
};

export function bindWheelNavigation<R extends Runtime, const I extends Available<NoInfer<R>>>(
  options: Options<WheelEvent, R, I>,
): BindingCleanup;

export function bindKeyboardNavigation<R extends Runtime, const I extends Available<NoInfer<R>>>(
  options: Options<KeyboardEvent, R, I>,
): BindingCleanup;

export function bindPointerNavigation<R extends Runtime, const I extends Available<NoInfer<R>>>(options: {
  target: EventTarget;
  runtime: R;
  policy: {
    handle: Resolve<PointerEvent, I>;
    abort: () => void;
    onDisposition?: Feedback<R> | undefined;
  };
}): BindingCleanup;

// Keep auxiliary declarations private in this ambient module.
export {};
