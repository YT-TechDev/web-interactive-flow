import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { compileFlowModule } from "../../bridge/module_compiler.mjs";
import { createFlowRuntime } from "../../bridge/runtime.mjs";

const path = new URL("../../_build/wasm/debug/build/core/core.wasm", import.meta.url);
const response = new Response(await readFile(path), {
  headers: { "Content-Type": "application/wasm" },
});
const promised: Parameters<typeof compileFlowModule>[0] = Promise.resolve(response);
const module = await compileFlowModule(promised);
const runtime = createFlowRuntime(module, {
  phases: ["", "next"], initial: "", transitionDuration: 2, cooldown: 0,
});
runtime.lock();
assert.equal(runtime.next(), "rejected");
runtime.unlock();
assert.equal(runtime.goTo("next"), "accepted");
runtime.tick(1);
assert.deepEqual(runtime.getSnapshot(), {
  selected: "next", transition: { direction: "forward", rawProgress: 0.5 },
  locked: false, cooldownActive: false,
});
runtime.tick(1);
assert.equal(runtime.getSnapshot().transition, null);
runtime.dispose();
assert.throws(() => runtime.previous());
