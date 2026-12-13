// Use platform brand checks across realms. A type string, prototype chain or
// caller-provided constructor alone cannot establish the event interface.
function eventGetter(constructor, attribute) {
  return Object.getOwnPropertyDescriptor(
    globalThis[constructor]?.prototype ?? {}, attribute,
  )?.get;
}

function admits(getter, event) {
  if (!getter) return false;
  try {
    Reflect.apply(getter, event, []);
    return true;
  } catch {
    return false;
  }
}

function proposal(value) {
  if (value === "next" || value === "previous") return value;
  if (value && typeof value === "object" && value.type === "target" &&
      Object.hasOwn(value, "target")) {
    // Match the root helper's shape check. Runtime.goTo validates the value.
    return { type: "target", target: value.target };
  }
  throw new TypeError("Invalid navigation intent");
}

function failures() {
  let failed = false;
  let first;
  return {
    record(error) {
      if (!failed) first = error;
      failed = true;
    },
    attempt(action) {
      try {
        action();
      } catch (error) {
        this.record(error);
      }
    },
    report() {
      if (failed) throw first;
    },
  };
}

function install({
  target, runtime, types, getter, resolve, feedback, prevent, policy, abort,
}) {
  // Snapshot callable identities before ownership, including rollback methods.
  const add = target?.addEventListener;
  const remove = target?.removeEventListener;
  if (typeof add !== "function" || typeof remove !== "function" ||
      !runtime || typeof runtime !== "object" || typeof resolve !== "function" ||
      (feedback !== undefined && typeof feedback !== "function") ||
      typeof prevent !== "boolean" || (policy && typeof abort !== "function")) {
    throw new TypeError("Invalid navigation binding");
  }

  const attempted = [];
  let state = "installing";
  let transaction;

  function finish(errors) {
    state = "closed";
    if (policy) errors.attempt(() => Reflect.apply(abort, policy, []));
  }

  function close(errors) {
    state = "closing";
    for (const type of attempted) {
      errors.attempt(() => Reflect.apply(remove, target, [type, listen, false]));
    }
    if (!transaction) finish(errors);
  }

  function cleanup() {
    if (state !== "active") return;
    const errors = transaction ?? failures();
    close(errors);
    if (!transaction) errors.report();
  }

  function deliver(event, errors) {
    const value = Reflect.apply(resolve, policy, [event]);
    if (state !== "active" || value === null || value === undefined) return;
    const intent = proposal(value);
    if (state !== "active") return;
    const direct = typeof intent === "object";
    const operation = runtime[direct ? "goTo" : intent];
    if (state !== "active") return;

    // From entry onward, even synchronous closure must drain this request.
    const result = Reflect.apply(operation, runtime, direct ? [intent.target] : []);
    if (result !== "accepted" && result !== "rejected") {
      throw new TypeError("Invalid navigation disposition");
    }
    if (result === "accepted" && prevent) {
      errors.attempt(() => {
        if (event.cancelable) event.preventDefault();
      });
    }
    if (feedback) Reflect.apply(feedback, policy, [intent, result]);
  }

  function listen(event) {
    if (state !== "active" || !admits(getter, event)) return;
    if (transaction) {
      if (policy) {
        transaction.record(new Error("Reentrant pointer delivery"));
        close(transaction);
      }
      return;
    }
    const errors = failures();
    transaction = errors;
    try {
      deliver(event, errors);
    } catch (error) {
      errors.record(error);
      if (policy && state === "active") close(errors);
    } finally {
      transaction = undefined;
      if (state === "closing") finish(errors);
    }
    errors.report();
  }

  try {
    for (const type of types) {
      attempted.push(type);
      const options = type === "wheel" && prevent ? { passive: false } : false;
      Reflect.apply(add, target, [type, listen, options]);
    }
    state = "active";
    return cleanup;
  } catch (error) {
    close(failures());
    throw error;
  }
}

export function bindWheelNavigation({
  target, runtime, resolveIntent, onDisposition, preventDefault = true,
}) {
  return install({
    target, runtime, types: ["wheel"], getter: eventGetter("WheelEvent", "deltaY"),
    resolve: resolveIntent, feedback: onDisposition, prevent: preventDefault,
  });
}

export function bindKeyboardNavigation({
  target, runtime, resolveIntent, onDisposition, preventDefault = true,
}) {
  return install({
    target, runtime, types: ["keydown"], getter: eventGetter("KeyboardEvent", "key"),
    resolve: resolveIntent, feedback: onDisposition, prevent: preventDefault,
  });
}

export function bindPointerNavigation({ target, runtime, policy }) {
  return install({
    target, runtime, types: ["pointerdown", "pointermove", "pointerup", "pointercancel"],
    getter: eventGetter("PointerEvent", "pointerId"), prevent: false,
    policy, resolve: policy.handle, feedback: policy.onDisposition, abort: policy.abort,
  });
}
