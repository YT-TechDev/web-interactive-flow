import { createFrameScheduler } from "../../bridge/frame_scheduler.mjs";
import { applyWheelNavigationIntent } from "../../bridge/wheel_ownership.mjs";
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

// Drive a fresh Runtime with a bounded host queue and a structural event.
const flow = createFlowRuntime(module, {
  phases: ["home", "about"], initial: "home", transitionDuration: 1000, cooldown: 0,
});
let prevented = 0;
const event = { cancelable: true, preventDefault() { prevented++; } };
const options = { runtime: flow, event };
assert.equal(applyWheelNavigationIntent({
  ...options, intent: { type: "target", target: "about" },
}), "accepted");
assert.equal(applyWheelNavigationIntent({ ...options, intent: "previous" }), "rejected");
assert.equal(prevented, 1);

const pending: Array<(time: number) => void> = [];
const observations: Array<number | undefined> = [];
const scheduler = createFrameScheduler({
  runtime: flow,
  requestFrame(callback) {
    pending.push(callback);
    return 0;
  },
  cancelFrame(id) {
    assert.equal(id, 0);
    pending.pop();
  },
  onFrame(snapshot) {
    assert.equal(snapshot.selected, "about");
    observations.push(snapshot.transition?.rawProgress);
  },
});
scheduler.start();
for (const time of [0, 0.5, 1]) {
  const deliver = pending.shift();
  assert.ok(deliver);
  deliver(time);
}
scheduler.stop();
assert.deepEqual(observations, [0, 0.5, undefined]);
assert.equal(pending.length, 0);
flow.dispose();
