import { createFlowRuntime } from "../../bridge/runtime.mjs";
import { compileFlowModule } from "../../bridge/module_compiler.mjs";

declare const native: WebAssembly.Module;
declare const response: Response;
const config = { phases: ["a"], initial: "a", transitionDuration: 1, cooldown: 0 };
const compiled: WebAssembly.Module = await compileFlowModule(response);
createFlowRuntime(native, config);
createFlowRuntime(compiled, config);
createFlowRuntime(await compileFlowModule(fetch("core.wasm")), config);
// DOM Module is structurally empty. Platform validation rejects this at runtime.
createFlowRuntime({}, config);

import { applyWheelNavigationIntent } from "../../bridge/wheel_ownership.mjs";
import { createFrameScheduler } from "../../bridge/frame_scheduler.mjs";

declare const event: WheelEvent;
const runtime = createFlowRuntime(native, config);
applyWheelNavigationIntent({ runtime, event, intent: "next" });
createFrameScheduler({
  runtime, requestFrame: requestAnimationFrame, cancelFrame: cancelAnimationFrame,
  onFrame(snapshot) { snapshot.selected.toUpperCase(); },
});
