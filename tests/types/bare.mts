import { compileFlowModule } from "../../bridge/module_compiler.mjs";
import { createFlowRuntime } from "../../bridge/runtime.mjs";

// @ts-expect-error No ambient Node globals.
process;
// @ts-expect-error No synthetic Response.
type Missing = Response;
declare const source: Parameters<typeof compileFlowModule>[0];
// Without Response only Promise<never> remains.
const rejected: Promise<never> = source;
declare const module: Awaited<ReturnType<typeof compileFlowModule>>;
createFlowRuntime(module, {
  phases: ["a"], initial: "a", transitionDuration: 1, cooldown: 0,
});
