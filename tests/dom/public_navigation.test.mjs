import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createFlowRuntime } from "../../bridge/runtime.mjs";
import { createFrameScheduler } from "../../bridge/frame_scheduler.mjs";
import {
  bindKeyboardNavigation, bindPointerNavigation, bindWheelNavigation,
} from "../../dom.mjs";

const module = await WebAssembly.compile(await readFile(
  new URL("../../_build/wasm/debug/build/core/core.wasm", import.meta.url),
));
function flow(phases = ["A", "B", "C"]) {
  return createFlowRuntime(module, {
    phases, initial: phases[0], transitionDuration: 100, cooldown: 0,
  });
}

// Structural fault injection only. Native Web IDL checks run in the Vite fixture.
globalThis.PointerEvent = class extends Event {
  #id = 1;
  get pointerId() { return this.#id; }
};
globalThis.WheelEvent = class extends Event {
  #delta = 1;
  get deltaY() { return this.#delta; }
};
globalThis.KeyboardEvent = class extends Event {
  #key = "x";
  get key() { return this.#key; }
};

const types = ["pointerdown", "pointermove", "pointerup", "pointercancel"];
class Target {
  listeners = new Map();
  removed = [];
  addEventListener(type, fn, options) {
    this.listeners.set(type, fn);
    this.add?.(type, fn, options);
  }
  removeEventListener(type, fn, capture) {
    assert.equal(capture, false);
    assert.equal(this.listeners.get(type), fn);
    this.removed.push(type);
    this.remove?.(type);
    this.listeners.delete(type);
  }
  send(type = "pointermove", event = new PointerEvent(type)) {
    this.listeners.get(type)?.(event);
  }
}

function throws(action, expected) {
  try { action(); } catch (value) {
    assert.equal(value, expected);
    return;
  }
  assert.fail("Expected a thrown value");
}

for (const type of types) {
  for (const mutate of [false, true]) {
    test(`F01: ${type} failure, partial mutation = ${mutate}`, () => {
      const target = new Target();
      const runtime = flow();
      let armed = false;
      let aborts = 0;
      let failed = false;
      const stop = bindPointerNavigation({ target, runtime, policy: {
        handle(event) {
          if (!failed && event.type === type) {
            failed = true;
            if (mutate) armed = true;
            throw null;
          }
          if (event.type === "pointerdown") armed = true;
          if (armed && event.type === "pointermove") return "next";
        },
        abort() { aborts++; }, // Deliberately leaves hidden state intact.
      } });
      if (type !== "pointerdown") target.send("pointerdown");
      throws(() => target.send(type), null);
      target.send();
      stop();
      assert.equal(runtime.getSnapshot().selected, "A");
      assert.deepEqual(target.removed, types);
      assert.equal(aborts, 1);
    });
  }
}

for (const result of ["accepted", "rejected"]) {
  for (const progress of [0, 1, 2]) {
    test(`F02: ${result} feedback fault at commitment step ${progress}`, () => {
      const runtime = flow();
      if (result === "rejected") runtime.lock();
      const target = new Target();
      const trace = [];
      let committed = 0;
      bindPointerNavigation({ target, runtime, policy: {
        handle() { return committed === 2 ? null : "next"; },
        onDisposition(_, disposition) {
          trace.push(disposition);
          while (committed < progress) committed++;
          throw undefined;
        },
        abort() { trace.push("abort"); },
      } });
      throws(() => target.send(), undefined);
      runtime.unlock();
      runtime.tick(100);
      target.send();
      assert.equal(runtime.getSnapshot().selected, result === "accepted" ? "B" : "A");
      assert.deepEqual(trace, [result, "abort"]);
    });
  }
}

for (const [label, make] of Object.entries({
  malformed: () => ["A", {}],
  "wrong target type": () => [{ type: "target", target: 1 }, flow()],
  "type getter": () => [{ get type() { throw null; } }, flow()],
  "target getter": () => [{ type: "target", get target() { throw undefined; } }, flow()],
  missing: () => ["next", {}],
  noncallable: () => ["next", { next: 1 }],
  "method getter": () => ["next", { get next() { throw null; } }],
  disposed() { const r = flow(); r.dispose(); return ["previous", r]; },
  unknown: () => [{ type: "target", target: "missing" }, flow()],
})) {
  test("terminal without feedback: " + label, () => {
    const [intent, runtime] = make();
    const target = new Target();
    const trace = [];
    const stop = bindPointerNavigation({ target, runtime, policy: {
      handle() { trace.push("handle"); return intent; },
      abort() { trace.push("abort"); },
      onDisposition() { trace.push("feedback"); },
    } });
    assert.throws(() => target.send());
    target.send();
    stop();
    assert.deepEqual(trace, ["handle", "abort"]);
  });
}

for (const invalid of [true, false]) {
  test("unknown outcome after mutation, invalid return = " + invalid, () => {
    const target = new Target();
    const real = flow();
    const trace = [];
    bindPointerNavigation({ target, runtime: {
      next() {
        trace.push(real.next());
        if (invalid) return "maybe";
        throw new Error("after mutation");
      },
    }, policy: {
      handle: () => "next",
      onDisposition() { trace.push("feedback"); },
      abort() { trace.push("abort"); },
    } });
    assert.throws(() => target.send());
    real.tick(100);
    target.send();
    assert.equal(real.getSnapshot().selected, "B");
    assert.deepEqual(trace, ["accepted", "abort"]);
  });
}

test("preflight retains caller ownership, add-then-throw releases all attempts", () => {
  const target = new Target();
  const trace = [];
  const policy = {
    handle() { trace.push("unexpected"); },
    abort() { trace.push("abort"); throw null; },
  };
  const runtime = flow();
  assert.throws(() => bindPointerNavigation({ runtime, policy }));
  assert.deepEqual(trace, []);
  target.add = type => {
    target.send(type);
    if (type === "pointerup") throw undefined;
  };
  target.remove = type => { target.send(type); throw "remove"; };
  throws(() => bindPointerNavigation({ target, runtime, policy }), undefined);
  target.send();
  assert.deepEqual(target.removed, types.slice(0, 3));
  assert.deepEqual(trace, ["abort"]);
});

for (const nested of [false, true]) {
  for (const point of ["handle", "intent", "getter", "operation", "feedback"]) {
    test(`${nested ? "reentry" : "cleanup"} during ${point}`, () => {
      const target = new Target();
      const trace = [];
      const boundary = label => {
        trace.push(label);
        if (point === label) {
          if (nested) target.send("pointercancel");
          else stop();
          trace.push("returned");
        }
      };
      const stop = bindPointerNavigation({ target, runtime: {
        get goTo() {
          boundary("getter");
          return () => { boundary("operation"); return "accepted"; };
        },
      }, policy: {
        handle() {
          boundary("handle");
          return { type: "target", get target() { boundary("intent"); return "B"; } };
        },
        onDisposition() { boundary("feedback"); },
        abort() { trace.push("abort"); stop(); },
      } });
      target.remove = type => { stop(); target.send(type); };
      if (nested) assert.throws(() => target.send(), /Reentrant/);
      else target.send();
      target.send();
      const steps = ["handle", "intent", "getter", "operation", "feedback"];
      const expected = steps.slice(0, steps.indexOf(point) + 1);
      expected.push("returned");
      if (point === "operation") expected.push("feedback");
      assert.deepEqual(trace, [...expected, "abort"]);
      assert.deepEqual(target.removed, types);
    });
  }
}

for (const first of [null, undefined]) {
  for (const point of ["idle", "operation", "feedback", "policy"]) {
    test(`first failure ${first} during ${point}, residual delivery inert`, () => {
      const trace = [];
      const target = new Target();
      target.remove = type => {
        if (type === "pointerdown") throw first;
        throw "later removal";
      };
      const stop = bindPointerNavigation({ target, runtime: {
        next() {
          if (point === "operation") stop();
          return "accepted";
        },
      }, policy: {
        handle() {
          trace.push("handle");
          if (point === "policy") throw first;
          return "next";
        },
        onDisposition(_, result) {
          stop();
          trace.push(result);
          throw "feedback";
        },
        abort() { trace.push("abort"); throw "abort"; },
      } });
      throws(point === "idle" ? stop : () => target.send(), first);
      target.send();
      stop();
      assert.deepEqual(target.removed, types);
      assert.deepEqual(trace, point === "idle" ? ["abort"] :
        point === "policy" ? ["handle", "abort"] : ["handle", "accepted", "abort"]);
    });
  }
}

test("replacement sees neither original disposition nor stale tail, clock survives", () => {
  const runtime = flow();
  const target = new Target();
  const trace = [];
  let frame;
  const scheduler = createFrameScheduler({
    runtime, requestFrame(fn) { frame = fn; return 0; }, cancelFrame() {},
    onFrame(snapshot) { trace.push(snapshot.selected); },
  });
  scheduler.start();
  frame(0);
  let replacement;
  let fresh = false;
  const stop = bindPointerNavigation({ target, runtime: {
    next() {
      stop();
      replacement = bindPointerNavigation({ target, runtime, policy: {
        handle(e) {
          if (e.type === "pointerdown") fresh = true;
          return fresh ? "next" : null;
        },
        onDisposition(_, d) { trace.push("new " + d); },
        abort() {},
      } });
      return runtime.next();
    },
  }, policy: {
    handle: () => "next",
    onDisposition(_, d) { trace.push("old " + d); throw null; },
    abort() { trace.push("abort"); },
  } });
  throws(() => target.send(), null);
  target.send("pointerup");
  target.send("pointerdown");
  frame(1);
  target.send();
  replacement();
  frame(2);
  scheduler.stop();
  assert.deepEqual(trace, ["A", "old accepted", "abort", "new rejected", "B", "new accepted", "C"]);
});

for (const [bind, type, Input] of [
  [bindWheelNavigation, "wheel", WheelEvent],
  [bindKeyboardNavigation, "keydown", KeyboardEvent],
]) {
  test(type + " nested delivery drops, failures preserve resolver lifetime and feedback", () => {
    const target = new Target();
    const trace = [];
    const event = new Input(type, { cancelable: true });
    event.preventDefault = () => { trace.push("prevent"); throw undefined; };
    target.add = (_, fn, options) => {
      if (type === "wheel") assert.equal(options.passive, false);
      fn(event);
    };
    const emit = () => target.send(type, event);
    let first = true;
    const stop = bind({ target, preventDefault: undefined, runtime: {
      next() { trace.push("request"); emit(); return "accepted"; },
    }, resolveIntent() {
      emit();
      if (first) { first = false; throw null; }
      return "next";
    }, onDisposition(_, d) { trace.push(d); emit(); throw "later"; } });
    target.send(type, new Event(type));
    target.send(type, Object.create(Input.prototype));
    throws(emit, null);
    throws(emit, undefined);
    throws(emit, undefined);
    stop();
    assert.deepEqual(trace, ["request", "prevent", "accepted", "request", "prevent", "accepted"]);
  });

  test(type + " cleanup in operation getter suppresses entry", () => {
    const target = new Target();
    const stop = bind({ target, resolveIntent: () => "next", runtime: {
      get next() { stop(); return assert.fail; },
    } });
    target.send(type, new Input(type));
    assert.deepEqual(target.removed, [type]);
  });
}

test("one actual direct request per proposal, no feedback for external calls", () => {
  const runtime = flow(["A", "", "next", "previous"]);
  const target = new Target();
  const trace = [];
  const proposal = { type: "target" };
  const stop = bindPointerNavigation({ target, runtime: {
    goTo(value) {
      proposal.target = "mutated";
      return runtime.goTo(value);
    },
  }, policy: {
    handle: () => proposal,
    abort() {},
    onDisposition(i, d) { trace.push([i.target, d]); },
  } });
  for (const phase of ["", "next", "previous"]) {
    proposal.target = phase;
    target.send();
    assert.equal(runtime.getSnapshot().selected, phase);
    runtime.tick(100);
  }
  runtime.previous();
  stop();
  assert.deepEqual(trace, ["", "next", "previous"].map(p => [p, "accepted"]));
});

test("unsupported interface never reaches the policy", () => {
  const target = new Target();
  const original = globalThis.PointerEvent;
  try {
    globalThis.PointerEvent = undefined;
    const stop = bindPointerNavigation({ target, runtime: flow(), policy: {
      handle: assert.fail, abort() {},
    } });
    target.send("pointermove", new original("pointermove"));
    stop();
  } finally {
    globalThis.PointerEvent = original;
  }
});

test("deferred abort failure belongs to outer boundary even after feedback", () => {
  const target = new Target();
  const trace = [];
  const stop = bindPointerNavigation({ target, runtime: {
    next() { stop(); trace.push("return"); return "accepted"; },
  }, policy: {
    handle: () => "next",
    onDisposition(_, d) { trace.push(d); },
    abort() { trace.push("abort"); throw undefined; },
  } });
  throws(() => target.send(), undefined);
  stop();
  assert.deepEqual(trace, ["return", "accepted", "abort"]);
});

for (const [bind, type, Input] of [
  [bindWheelNavigation, "wheel", WheelEvent],
  [bindKeyboardNavigation, "keydown", KeyboardEvent],
]) {
  test(type + " closes inside Runtime, still drains accepted host effects", () => {
    const target = new Target();
    const trace = [];
    const event = new Input(type, { cancelable: true });
    const stop = bind({
      target, runtime: { previous() { stop(); return "accepted"; } },
      resolveIntent: () => "previous",
      onDisposition(i, d) { trace.push(i, d, event.defaultPrevented); },
    });
    target.send(type, event);
    target.send(type, event);
    assert.deepEqual(trace, ["previous", "accepted", true]);
  });

  test(type + " disabled prevention and invalid result recovery", () => {
    const target = new Target();
    const trace = [];
    let result = null;
    const event = new Input(type, { cancelable: true });
    const stop = bind({
      target, preventDefault: false, runtime: { next: () => result },
      resolveIntent: () => "next", onDisposition(_, d) { trace.push(d); },
    });
    assert.throws(() => target.send(type, event));
    result = "accepted";
    target.send(type, event);
    assert.deepEqual(trace, ["accepted"]);
    assert.equal(event.defaultPrevented, false);
    stop();
  });
}

// WIF-2CQ-F01: count at the operation boundary. An exception alone cannot
// distinguish an invalid shape from Runtime validation of an invalid value.
for (const [type, Input, bind] of [
  ["wheel", WheelEvent, bindWheelNavigation],
  ["keydown", KeyboardEvent, bindKeyboardNavigation],
  ["pointermove", PointerEvent, bindPointerNavigation],
]) {
  const pointer = type === "pointermove";

  function observe(intent, goTo) {
    const target = new Target();
    const calls = [];
    const feedback = [];
    let aborts = 0;
    let resolutions = 0;
    const event = new Input(type, { cancelable: true });
    const resolve = () => { resolutions++; return intent; };
    const onDisposition = (proposal, result) => feedback.push([proposal, result]);
    const runtime = {
      goTo(...args) {
        calls.push(args);
        return goTo(...args);
      },
    };
    const stop = pointer
      ? bind({ target, runtime, policy: {
        handle: resolve, onDisposition, abort() { aborts++; },
      } })
      : bind({ target, runtime, resolveIntent: resolve, onDisposition });
    return {
      calls, feedback, stop,
      send() { target.send(type, event); },
      checkLifetime(fault, closed = pointer && fault) {
        assert.equal(event.defaultPrevented, !pointer && feedback[0]?.[1] === "accepted");
        assert.equal(aborts, Number(pointer && fault));
        assert.equal(target.listeners.has(type), !closed);
        assert.equal(resolutions, 1);
        stop();
        assert.equal(aborts, Number(pointer));
      },
    };
  }

  for (const value of ["", "next", "previous", "A", "unknown", 42, null, undefined, {}]) {
    test(`${type} passes one exact argument to Runtime for ${JSON.stringify(value)}`, () => {
      const phases = ["A", "", "next", "previous"];
      const real = flow(phases);
      const before = real.getSnapshot();
      const intent = { type: "target", target: value };
      const binding = observe(intent, real.goTo);
      const invalid = !phases.includes(value);
      if (invalid) {
        assert.throws(binding.send, /unknown phase identity/);
        assert.deepEqual(real.getSnapshot(), before);
        assert.deepEqual(binding.feedback, []);
      } else {
        binding.send();
        assert.equal(real.getSnapshot().selected, value);
        assert.deepEqual(binding.feedback, [[intent, value === "A" ? "rejected" : "accepted"]]);
      }
      assert.deepEqual(binding.calls, [[value]]);
      assert.equal(binding.calls[0][0], value);
      binding.checkLifetime(invalid);
      real.dispose();
    });
  }

  for (const [label, intent, failure] of [
    ["absent", { type: "target" }, TypeError],
    ["inherited", Object.assign(Object.create({ target: "B" }), { type: "target" }), TypeError],
    ["invalid tag", { type: "other", get target() { throw null; } }, TypeError],
    ["throwing tag", { get type() { throw null; }, target: "B" }, null],
    ["throwing target", { type: "target", get target() { throw undefined; } }, undefined],
  ]) {
    test(`${type} shape failure before entry: ${label}`, () => {
      const binding = observe(intent, assert.fail);
      if (failure === TypeError) assert.throws(binding.send, TypeError);
      else throws(binding.send, failure);
      assert.deepEqual(binding.calls, []);
      assert.deepEqual(binding.feedback, []);
      binding.checkLifetime(true);
    });
  }

  test(type + " tagged array with an own target follows the root object check", () => {
    const intent = Object.assign([], { type: "target", target: "B" });
    const binding = observe(intent, () => "accepted");
    binding.send();
    assert.deepEqual(binding.calls, [["B"]]);
    assert.deepEqual(binding.feedback, [[{ type: "target", target: "B" }, "accepted"]]);
    binding.checkLifetime(false);
  });

  for (const result of ["accepted", "rejected"]) {
    test(`${type} snapshots the argument once for structural ${result}`, () => {
      const original = {};
      let reads = 0;
      const intent = { type: "target", get target() { reads++; return original; } };
      const binding = observe(intent, () => {
        Object.defineProperty(intent, "target", { value: "changed" });
        intent.type = "other";
        return result;
      });
      binding.send();
      assert.equal(reads, 1);
      assert.deepEqual(binding.calls, [[original]]);
      assert.equal(binding.calls[0][0], original);
      assert.deepEqual(binding.feedback, [[{ type: "target", target: original }, result]]);
      assert.equal(binding.feedback[0][0].target, original);
      binding.checkLifetime(false);
    });
  }

  for (const property of ["type", "target"]) {
    for (const nested of [false, true]) {
      test(`${type} ${nested ? "nesting" : "cleanup"} in ${property} getter`, () => {
        const intent = { type: "target", target: "B" };
        let returned = false;
        Object.defineProperty(intent, property, {
          get() {
            if (nested) binding.send();
            else binding.stop();
            returned = true;
            return property === "type" ? "target" : "B";
          },
        });
        const binding = observe(intent, () => "accepted");
        if (nested && pointer) assert.throws(binding.send, /Reentrant/);
        else binding.send();
        assert.equal(returned, true);
        const entered = nested && !pointer;
        assert.deepEqual(binding.calls, entered ? [["B"]] : []);
        assert.deepEqual(binding.feedback, entered ?
          [[{ type: "target", target: "B" }, "accepted"]] : []);
        binding.checkLifetime(!entered, !entered);
      });
    }
  }
}
