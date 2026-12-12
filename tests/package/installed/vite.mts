import wasmUrl from "web-interactive-flow/core.wasm?url";
import { compileFlowModule, createFlowRuntime } from "web-interactive-flow";

const url: string = wasmUrl;
const runtime = createFlowRuntime(await compileFlowModule(fetch(url)), {
  phases: ["home", "about"], initial: "home", transitionDuration: 10, cooldown: 0,
});
runtime.goTo("about");
runtime.dispose();
