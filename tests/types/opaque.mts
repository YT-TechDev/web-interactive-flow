import type { FlowModule } from "../../bridge/module_compiler.mjs";

// @ts-expect-error No native Module declaration in either DOM-free fixture.
type Native = WebAssembly.Module;
// @ts-expect-error Opaque compiler output cannot be replaced with a plain object.
const fake: FlowModule = {};
// @ts-expect-error DOM globals must stay absent.
document;
