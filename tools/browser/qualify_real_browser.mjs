import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

import { createQualificationServer } from "./qualification_server.mjs";
import { findBuildOutputRoutes } from "./package_qualification_support.mjs";

const QUALIFICATION_TIMEOUT_MS = 90_000;
const WEBDRIVER_REQUEST_TIMEOUT_MS = 45_000;
const CLEANUP_REQUEST_TIMEOUT_MS = 10_000;
const DRIVER_PORT = 9515;
const FIRST_DOM_OUTPUT_ID = "qualification-first-snapshot";
const LATEST_DOM_OUTPUT_ID = "qualification-latest-snapshot";

function parseProjectedSnapshot(value, label) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`missing ${label} DOM projection`);
  }

  let snapshot;
  try {
    snapshot = JSON.parse(value);
  } catch (error) {
    throw new Error(`invalid ${label} DOM projection JSON: ${String(error)}`);
  }

  if (snapshot === null || typeof snapshot !== "object") {
    throw new Error(`invalid ${label} DOM projection snapshot`);
  }

  return snapshot;
}

function assertDomQualificationEvidence(dom) {
  if (dom === null || typeof dom !== "object") {
    throw new Error("missing DOM qualification evidence");
  }

  const first = parseProjectedSnapshot(dom.first, "first");
  const latest = parseProjectedSnapshot(dom.latest, "latest");

  if (first.selected !== "B") {
    throw new Error("first DOM projection did not expose selected target B");
  }
  if (
    first.transition === null ||
    typeof first.transition !== "object" ||
    first.transition.rawProgress !== 0
  ) {
    throw new Error("first DOM projection did not expose active zero progress");
  }

  if (latest.selected !== "B") {
    throw new Error("latest DOM projection did not preserve selected target B");
  }

  const advanced =
    latest.transition === null ||
    (
      typeof latest.transition === "object" &&
      typeof latest.transition.rawProgress === "number" &&
      latest.transition.rawProgress > 0
    );

  if (!advanced) {
    throw new Error("latest DOM projection did not prove lifecycle advancement");
  }

  return { first, latest };
}

function driverUrl(pathname) {
  return `http://127.0.0.1:${DRIVER_PORT}${pathname}`;
}

function remainingRequestTimeout(deadline) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    throw new Error("real-browser qualification exceeded overall timeout");
  }

  return Math.min(WEBDRIVER_REQUEST_TIMEOUT_MS, remaining);
}

async function webdriverRequest(
  method,
  pathname,
  body,
  timeoutMs = WEBDRIVER_REQUEST_TIMEOUT_MS,
) {
  const response = await fetch(driverUrl(pathname), {
    method,
    headers: body === undefined
      ? undefined
      : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const payload = await response.json();
  if (!response.ok || payload.value?.error) {
    throw new Error(
      `WebDriver ${method} ${pathname} failed: ${JSON.stringify(payload.value ?? payload)}`,
    );
  }

  return payload.value;
}

async function qualifyNativeScroll(sessionId, deadline) {
  const post = (route, body) => webdriverRequest("POST", `/session/${sessionId}/${route}`,
    body, remainingRequestTimeout(deadline));
  for (const type of ["wheel", "keydown"]) {
    for (const mode of ["rejected", "accepted", "disabled", "cleanup"]) {
      await post("execute/sync", {
        script: "return window.prepareScroll(...arguments);", args: [type, mode],
      });
      const action = type === "wheel" ? {
        type: "wheel", id: "wheel", actions: [
          { type: "scroll", x: 90, y: 90, deltaX: 0, deltaY: 160, duration: 0 },
        ],
      } : {
        type: "key", id: "keyboard", actions: [
          { type: "keyDown", value: "\uE00F" }, { type: "keyUp", value: "\uE00F" },
        ],
      };
      await post("actions", { actions: [action] });
      const trace = await post("execute/sync", {
        script: "return window.finishScroll();", args: [],
      });
      console.log("Trusted native scroll", JSON.stringify(trace));
      const suppressed = mode === "accepted";
      const result = mode === "rejected" ? "rejected" : "accepted";
      const inactive = mode === "cleanup";
      assert.equal(trace.type, type);
      assert.equal(trace.mode, mode);
      assert.equal(trace.preventDefault, mode !== "disabled");
      assert.equal(trace.events.length, 1);
      const [event] = trace.events;
      assert.equal(event.isTrusted, true);
      assert.equal(event.focused, true);
      assert.equal(event.action, type === "wheel" ? 160 : "PageDown");
      assert.equal(event.initialPrevented, false);
      if (suppressed) assert.equal(event.cancelable, true);
      assert.deepEqual(trace.requests, inactive ? [] : [{ result, preventedAtReturn: false }]);
      assert.deepEqual(trace.feedback, inactive ? [] : [
        { intent: "next", result, prevented: suppressed },
      ]);
      assert.equal(trace.defaultPrevented, suppressed);
      assert.equal(trace.before.selected, "A");
      assert.equal(trace.before.locked, mode === "rejected");
      if (inactive || result === "rejected") assert.deepEqual(trace.after, trace.before);
      else assert.equal(trace.after.selected, "B");
      assert.equal(trace.moved, !suppressed);
      assert.ok(suppressed ? trace.end === trace.start : trace.end > trace.start);
    }
  }
}

async function waitForDriver(deadline) {
  let lastError = null;

  while (Date.now() < deadline) {
    try {
      await webdriverRequest(
        "GET",
        "/status",
        undefined,
        remainingRequestTimeout(deadline),
      );
      return;
    } catch (error) {
      lastError = error;

      if (Date.now() >= deadline) {
        break;
      }

      await delay(100);
    }
  }

  throw lastError ?? new Error("ChromeDriver did not become ready");
}

async function createWebDriverSession(deadline) {
  const value = await webdriverRequest(
    "POST",
    "/session",
    {
      capabilities: {
        alwaysMatch: {
          browserName: "chrome",
          "goog:chromeOptions": {
            args: [
              "--headless=new",
              "--no-sandbox",
              "--disable-dev-shm-usage",
              "--no-first-run",
              "--no-default-browser-check",
            ],
          },
        },
      },
    },
    remainingRequestTimeout(deadline),
  );

  if (typeof value.sessionId !== "string") {
    throw new Error("WebDriver session did not return a session id");
  }

  return value;
}

async function deleteWebDriverSession(sessionId) {
  try {
    await webdriverRequest(
      "DELETE",
      `/session/${sessionId}`,
      undefined,
      CLEANUP_REQUEST_TIMEOUT_MS,
    );
  } catch (error) {
    console.error("WebDriver session cleanup failed:", error);
  }
}

async function terminateDriver(driver) {
  if (driver.exitCode !== null) {
    return;
  }

  driver.kill("SIGTERM");

  const exited = once(driver, "exit");
  const forceKill = delay(2_000).then(() => {
    if (driver.exitCode === null) {
      driver.kill("SIGKILL");
    }
  });

  await Promise.race([exited, forceKill]);
}

async function main() {
  const outputRoot = process.argv[2];
  if (outputRoot === undefined) {
    throw new Error("usage: qualify_real_browser.mjs <absolute-build-output>");
  }
  const qualificationDeadline = Date.now() + QUALIFICATION_TIMEOUT_MS;
  const allowedRoutes = await findBuildOutputRoutes(outputRoot);
  const server = createQualificationServer(outputRoot, allowedRoutes);
  let baseUrl = null;
  let driver = null;
  let sessionId = null;

  try {
    baseUrl = await server.start();

    driver = spawn("chromedriver", [`--port=${DRIVER_PORT}`], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    driver.stdout.on("data", (chunk) => {
      process.stdout.write(`[chromedriver] ${chunk}`);
    });
    driver.stderr.on("data", (chunk) => {
      process.stderr.write(`[chromedriver] ${chunk}`);
    });

    await waitForDriver(qualificationDeadline);

    const session = await createWebDriverSession(qualificationDeadline);
    sessionId = session.sessionId;

    const browserVersion = session.capabilities?.browserVersion ?? "unknown";
    const driverVersion =
      session.capabilities?.chrome?.chromedriverVersion ?? "unknown";

    console.log(`Qualification browser: Chrome ${browserVersion}`);
    console.log(`Qualification driver: ${driverVersion}`);

    await webdriverRequest(
      "POST",
      `/session/${sessionId}/url`,
      { url: `${baseUrl}/` },
      remainingRequestTimeout(qualificationDeadline),
    );

    while (Date.now() < qualificationDeadline) {
      const observed = await webdriverRequest(
        "POST",
        `/session/${sessionId}/execute/sync`,
        {
          script: `
            const readOutput = (id) =>
              document.getElementById(id)?.textContent ?? null;

            return {
              qualification: window.__WIF_QUALIFICATION__ ?? null,
              dom: {
                first: readOutput("${FIRST_DOM_OUTPUT_ID}"),
                latest: readOutput("${LATEST_DOM_OUTPUT_ID}"),
              },
            };
          `,
          args: [],
        },
        remainingRequestTimeout(qualificationDeadline),
      );

      const status = observed?.qualification;

      if (status?.state === "pass") {
        await webdriverRequest("POST", `/session/${sessionId}/actions`, {
          actions: [{
            type: "pointer", id: "finger", parameters: { pointerType: "touch" },
            actions: [
              { type: "pointerMove", x: 90, y: 260, duration: 0 },
              { type: "pointerDown", button: 0 },
              { type: "pointerMove", x: 90, y: 80, duration: 250 },
              { type: "pointerUp", button: 0 },
            ],
          }],
        }, remainingRequestTimeout(qualificationDeadline));
        const touch = await webdriverRequest("POST", `/session/${sessionId}/execute/sync`, {
          script: "return window.readTouch();",
          args: [],
        }, remainingRequestTimeout(qualificationDeadline));
        if (touch[0] !== "pointerdown" || touch.slice(-2).join() !== "pointercancel,abort") {
          throw new Error("Missing trusted touch cancellation or teardown: " + touch);
        }
        console.log("Installed DOM bindings PASS, trusted touch:", touch);
        await qualifyNativeScroll(sessionId, qualificationDeadline);
        const domEvidence = assertDomQualificationEvidence(observed?.dom);
        console.log(
          "Real-browser WIF qualification PASS:",
          JSON.stringify({
            ...status.details,
            domEvidence,
          }),
        );
        return;
      }

      if (status?.state === "fail") {
        throw new Error(
          `real-browser qualification failed: ${JSON.stringify(status.details)}`,
        );
      }

      await delay(100);
    }

    throw new Error(
      `real-browser qualification timed out after ${QUALIFICATION_TIMEOUT_MS} ms`,
    );
  } finally {
    if (sessionId !== null) {
      await deleteWebDriverSession(sessionId);
    }

    if (driver !== null) {
      await terminateDriver(driver);
    }

    await server.close();
  }
}

await main();
