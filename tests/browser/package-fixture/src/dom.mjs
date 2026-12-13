import {
  bindKeyboardNavigation, bindPointerNavigation, bindWheelNavigation,
} from "web-interactive-flow/dom";

function check(condition, label) {
  if (!condition) throw new Error(label);
}

export function exerciseBindings(createRuntime) {
  window.prepareScroll = (type, mode) => prepareScroll(createRuntime, type, mode);
  const runtime = createRuntime({
    phases: ["A", "B", "C"], initial: "A", transitionDuration: 10, cooldown: 0,
  });
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const other = frame.contentWindow;
  const target = document.createElement("div");
  document.body.append(target);

  for (const [bind, type, EventClass, intent, selected] of [
    [bindWheelNavigation, "wheel", other.WheelEvent, { type: "target", target: "C" }, "C"],
    [bindKeyboardNavigation, "keydown", other.KeyboardEvent, "previous", "B"],
  ]) {
    const trace = [];
    const options = {
      target, runtime, preventDefault: undefined,
      resolveIntent(event) {
        check(!event.isTrusted && event instanceof EventClass, "cross-realm input");
        trace.push(type);
        return intent;
      },
      onDisposition(_, result) { trace.push(result); },
    };
    const stop = bind(options);
    const overlap = bind(options);
    target.dispatchEvent(new Event(type));
    target.dispatchEvent(new MouseEvent(type));
    check(!trace.length, "unbranded input reached policy");
    const emit = () => target.dispatchEvent(new EventClass(type, { cancelable: true }));
    check(!emit() && runtime.getSnapshot().selected === selected, "accepted suppression");
    check(trace.join() === [type, "accepted", type, "rejected"].join(), "independent overlap");
    overlap();
    check(emit() && trace.at(-1) === "rejected", "rejection must preserve defaults");
    stop();
    runtime.tick(10);
  }

  const fault = new Error("native report sentinel");
  const trace = [];
  function report(event) {
    if (event.error === fault) {
      trace.push("reported");
      event.preventDefault();
    }
  }
  window.addEventListener("error", report);
  const stop = bindPointerNavigation({
    target, runtime, policy: {
      handle(event) {
        trace.push(event.type);
        if (event.type === "pointerup") throw fault;
        return "next";
      },
      onDisposition(_, result) { trace.push(result); },
      abort() { trace.push("abort"); },
    },
  });
  target.remove();
  target.dispatchEvent(new Event("pointerdown"));
  target.dispatchEvent(new MouseEvent("pointerdown"));
  for (const type of ["pointerdown", "pointerup", "pointermove"]) {
    check(target.dispatchEvent(new other.PointerEvent(type, { cancelable: true })), "pointer default");
  }
  stop();
  window.removeEventListener("error", report);
  check(trace.join() === "pointerdown,accepted,pointerup,abort,reported", "native fault: " + trace);
  frame.remove();
  runtime.dispose();
}

// WebDriver touch panning lets the browser cancel the pointer stream.
export function awaitTouch(createRuntime) {
  const runtime = createRuntime({
    phases: ["A", "B"], initial: "A", transitionDuration: 10, cooldown: 0,
  });
  const scroller = document.createElement("div");
  scroller.style.cssText = "position:fixed;inset:0;overflow:auto;z-index:10";
  const content = document.createElement("div");
  content.style.height = "300vh";
  scroller.append(content);
  document.body.append(scroller);
  const trace = [];
  const stop = bindPointerNavigation({
    target: scroller, runtime, policy: {
      handle(event) {
        trace.push(event.isTrusted ? event.type : "synthetic");
        if (event.type === "pointercancel") stop();
      },
      abort() { trace.push("abort"); },
    },
  });
  window.readTouch = () => {
    scroller.dispatchEvent(new PointerEvent("pointermove"));
    scroller.remove();
    runtime.dispose();
    return trace;
  };
}

// Each WebDriver action gets a fresh scroll range and a real, unticked Runtime.
async function prepareScroll(createRuntime, type, mode) {
  const surface = document.createElement("div");
  surface.tabIndex = 0;
  surface.style.cssText = "position:fixed;left:0;top:0;width:300px;height:240px;" +
    "overflow-y:scroll;scroll-behavior:auto;overscroll-behavior:contain;z-index:20";
  const content = document.createElement("div");
  content.style.height = "2400px";
  surface.append(content);
  document.body.append(surface);
  surface.focus({ preventScroll: true });

  const runtime = createRuntime({
    phases: ["A", "B"], initial: "A", transitionDuration: 100, cooldown: 0,
  });
  if (mode === "rejected") runtime.lock();
  const preventDefault = mode !== "disabled";
  const trace = {
    type, mode, preventDefault, before: runtime.getSnapshot(),
    events: [], requests: [], feedback: [],
  };
  let input;
  // Passive observation must leave native scrolling available after cleanup.
  surface.addEventListener(type, event => {
    input = event;
    trace.events.push({
      isTrusted: event.isTrusted, cancelable: event.cancelable,
      focused: document.activeElement === surface, initialPrevented: event.defaultPrevented,
      action: type === "wheel" ? event.deltaY : event.key,
    });
  }, { passive: true });
  const bind = type === "wheel" ? bindWheelNavigation : bindKeyboardNavigation;
  const stop = bind({
    target: surface, preventDefault,
    runtime: {
      next() {
        const result = runtime.next();
        trace.requests.push({ result, preventedAtReturn: input.defaultPrevented });
        return result;
      },
    },
    resolveIntent(event) {
      const forward = type === "wheel" ? event.deltaY > 0 : event.key === "PageDown";
      return forward ? "next" : null;
    },
    onDisposition(intent, result) {
      trace.feedback.push({ intent, result, prevented: input.defaultPrevented });
    },
  });
  if (mode === "cleanup") stop();

  // Let registration and the new hit-test region reach the compositor.
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  await frame();
  await frame();
  trace.start = surface.scrollTop;
  trace.range = surface.scrollHeight - surface.clientHeight;
  check(surface.contains(document.elementFromPoint(90, 90)) &&
    document.activeElement === surface && trace.start === 0 && trace.range >= 480,
    "Invalid scroll control");
  window.finishScroll = async () => {
    const start = performance.now();
    let previous = trace.start;
    let changed = start;
    let moved = false;
    while (performance.now() - start < 4000) {
      await frame();
      const now = performance.now();
      const current = surface.scrollTop;
      if (current !== previous) {
        changed = now;
        moved = true;
        previous = current;
      }
      if (input && (mode === "accepted" || moved) &&
          now - start >= 400 && now - changed >= 150) {
        trace.end = current;
        trace.moved = moved;
        trace.defaultPrevented = input.defaultPrevented;
        trace.after = runtime.getSnapshot();
        stop();
        runtime.dispose();
        surface.remove();
        return trace;
      }
    }
    throw new Error("Scroll did not settle: " + JSON.stringify(trace));
  };
}
