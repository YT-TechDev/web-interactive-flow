import {
  bindKeyboardNavigation, bindPointerNavigation, bindWheelNavigation,
} from "web-interactive-flow/dom";

function check(condition, label) {
  if (!condition) throw new Error(label);
}

export function exerciseBindings(createRuntime) {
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
    runtime.dispose();
    return trace;
  };
}
