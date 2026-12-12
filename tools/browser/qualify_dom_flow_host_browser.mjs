import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const CHROME_TIMEOUT_MS = 30_000;
const DRIVER_PORT = 9528;
const deadline = Date.now() + CHROME_TIMEOUT_MS;

const routes = new Map([
  ["/", "tests/browser/dom-flow-host-qualification/index.html"],
  ["/fixture/main.mjs", "tests/browser/dom-flow-host-qualification/main.mjs"],
  ["/adapters/dom/flow_host.mjs", "adapters/dom/flow_host.mjs"],
  ["/bridge/browser_frame_scheduler.mjs", "bridge/browser_frame_scheduler.mjs"],
  ["/adapters/dom/input_host.mjs", "adapters/dom/input_host.mjs"],
  ["/adapters/dom/keyboard_listener.mjs", "adapters/dom/keyboard_listener.mjs"],
  ["/adapters/dom/wheel_listener.mjs", "adapters/dom/wheel_listener.mjs"],
  ["/adapters/dom/pointer_listener.mjs", "adapters/dom/pointer_listener.mjs"],
  [
    "/adapters/dom/accepted_pointer_recognizer.mjs",
    "adapters/dom/accepted_pointer_recognizer.mjs",
  ],
  ["/bridge/frame_scheduler.mjs", "bridge/frame_scheduler.mjs"],
  ["/bridge/clock.mjs", "bridge/clock.mjs"],
  ["/bridge/wheel_ownership.mjs", "bridge/wheel_ownership.mjs"],
  ["/bridge/keyboard_ownership.mjs", "bridge/keyboard_ownership.mjs"],
  ["/bridge/module_compiler.mjs", "bridge/module_compiler.mjs"],
  ["/bridge/runtime.mjs", "bridge/runtime.mjs"],
  ["/bridge/internal.mjs", "bridge/internal.mjs"],
  ["/core.wasm", "_build/wasm/debug/build/core/core.wasm"],
]);
const server = createServer(async (request, response) => {
  const pathname = new URL(
    request.url,
    "http://localhost",
  ).pathname;
  const relative = routes.get(pathname);
  if (relative === undefined) return response.writeHead(404).end();
  const extension = path.extname(relative);
  const type = extension === ".wasm"
    ? "application/wasm"
    : extension === ".html"
      ? "text/html"
      : "text/javascript";
  response
    .writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-store",
    })
    .end(await readFile(path.join(root, relative)));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
let driver;
let driverExited;
let driverError;
let sessionId;

function remaining() {
  const ms = deadline - Date.now();
  if (ms <= 0) throw new Error("DOM flow host qualification timed out");
  return ms;
}

async function webdriver(method, route, body, timeout = remaining()) {
  const response = await fetch("http://127.0.0.1:" + DRIVER_PORT + route, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  const payload = await response.json();
  if (!response.ok || payload.value?.error) {
    throw new Error("WebDriver " + method + " " + route + ": " + JSON.stringify(payload));
  }
  return payload.value;
}

try {
  driver = spawn("chromedriver", ["--port=" + DRIVER_PORT], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  driver.stdout.on("data", (chunk) => process.stdout.write(chunk));
  driver.stderr.on("data", (chunk) => process.stderr.write(chunk));
  driverExited = new Promise((resolve) => {
    driver.once("error", (error) => { driverError = error; resolve(); });
    driver.once("close", resolve);
  });

  for (;;) {
    if (driverError) throw driverError;
    if (driver.exitCode !== null) throw new Error("ChromeDriver exited before session creation");
    const timeout = Math.min(remaining(), 1000);
    let ready = false;
    try {
      ready = (await webdriver("GET", "/status", undefined, timeout)).ready === true;
    } catch {
      // Startup connection refusal is expected until the driver listens.
    }
    if (ready) break;
    await delay(50);
  }

  const options = {
    args: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage"],
  };
  if (process.env.CHROME_BIN !== undefined) options.binary = process.env.CHROME_BIN;
  const session = await webdriver("POST", "/session", {
    capabilities: { alwaysMatch: { browserName: "chrome", "goog:chromeOptions": options } },
  });
  assert.equal(typeof session.sessionId, "string");
  sessionId = session.sessionId;
  console.log("DOM flow host Chrome", session.capabilities?.browserVersion,
    "ChromeDriver", session.capabilities?.chrome?.chromedriverVersion);

  await webdriver("POST", "/session/" + sessionId + "/url", {
    url: `http://127.0.0.1:${port}/`,
  });
  let result;
  for (;;) {
    const raw = await webdriver("POST", "/session/" + sessionId + "/execute/sync", {
      script: 'return document.getElementById("result")?.textContent ?? null;',
      args: [],
    });
    if (raw === "pending") {
      await delay(50);
      continue;
    }
    assert.equal(typeof raw, "string", "missing fixture result");
    result = JSON.parse(raw);
    break;
  }
  assert.equal(result.state, "pass", JSON.stringify(result));
  assert.deepEqual(result.decisions, [
    ["next", "accepted"],
    ["next", "rejected"],
    ["previous", "accepted"],
    ["previous", "rejected"],
    ["next", "accepted"],
  ]);
  assert.deepEqual(result.feedback, [["next", "accepted"]]);
  console.log("Production DOM flow host real-browser qualification PASS", result);
  assert.equal(result.frames, 1);
  assert.equal(result.disposed, false);
} finally {
  try {
    if (sessionId !== undefined) {
      await webdriver("DELETE", "/session/" + sessionId, undefined, 5_000);
    }
  } finally {
    if (driver !== undefined && driver.pid !== undefined && driver.exitCode === null) {
      driver.kill("SIGTERM");
      const timer = setTimeout(() => driver.kill("SIGKILL"), 2_000);
      try { await driverExited; } finally { clearTimeout(timer); }
    }
    await new Promise((resolve) => server.close(resolve));
  }
}
