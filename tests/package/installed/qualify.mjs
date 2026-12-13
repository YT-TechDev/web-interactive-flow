import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stagePackageArtifact } from "../../../tools/package/stage_package.mjs";
import { qualifyPackageBrowser } from "../../../tools/browser/qualify_package_browser.mjs";
import { DECLARATIONS, EXPECTED_PACKED_FILES } from "../inventory.mjs";

const here = import.meta.dirname;
const root = resolve(here, "../../..");
const temp = mkdtempSync(join(tmpdir(), "wif-installed-"));
const name = "web-interactive-flow";
const version = process.argv[3] ?? "0.0.0-qualification";
const types = join(temp, "types");
const tsc = join(types, "node_modules/typescript/bin/tsc");
const read = file => readFileSync(file, "utf8");
const json = file => JSON.parse(read(file));
const hash = (file, algorithm = "sha256", format = "hex") =>
  createHash(algorithm).update(readFileSync(file)).digest(format);
const flags = ["--ignore-scripts", "--no-audit", "--no-fund"];
function run(cwd, command, ...args) {
  return execFileSync(command, args, { cwd, encoding: "utf8", timeout: 180000, stdio: "pipe" });
}

function fixture(dir, source) {
  mkdirSync(dir);
  for (const file of ["package.json", "package-lock.json"]) {
    copyFileSync(join(source, file), join(dir, file));
  }
  run(dir, "npm", "ci", ...flags);
}

const stage = join(temp, "stage");
function checkFiles(dir) {
  const files = readdirSync(dir, { recursive: true })
    .filter(file => statSync(join(dir, file)).isFile()).sort();
  assert.deepEqual(files, EXPECTED_PACKED_FILES);
  for (const file of files) {
    assert.equal(hash(join(dir, file)), hash(join(stage, file)), file);
  }
}

function verify(dir) {
  const installed = join(dir, "node_modules", name);
  assert.equal(realpathSync(installed), installed);
  checkFiles(installed);
  const pkg = json(join(installed, "package.json"));
  assert.equal(pkg.name, name);
  assert.equal(pkg.version, version);
  for (const key of [".", "./r3f", "./dom"]) {
    assert.deepEqual(Object.keys(pkg.exports[key]), ["types", "default"]);
  }
  console.log("Verified", dir, name, version);
}

function install(dir, tarball) {
  run(dir, "npm", "install", ...flags, "--offline", "--no-save", tarball);
  verify(dir);
}

const denied = [
  "dom.mjs", "dom/policy", "package.json", "index.mjs", "r3f.mjs", "core/abi", "bridge/abi.mjs",
  "adapters/dom/wheel_listener.mjs", ...DECLARATIONS,
  ...EXPECTED_PACKED_FILES.filter(file => file.includes("/") && file.endsWith(".mjs")),
];

function headless(tarball) {
  const dir = join(temp, "headless");
  mkdirSync(dir);
  writeFileSync(join(dir, "package.json"), '{"private":true}');
  run(dir, "npm", "install", ...flags, "--offline", tarball);
  verify(dir);
  const tree = run(dir, "npm", "ls", "--all", "--json");
  assert.equal(JSON.parse(tree).dependencies[name].resolved, "file:" + tarball);
  console.log(tree);
  assert.deepEqual(readdirSync(join(dir, "node_modules")).filter(f => !f.startsWith(".")), [name]);
  const history = read(join(here, "../headless-host-qualification-v0.2.0/qualification.test.mjs"));
  // Retain the historical trace oracle. Registry identity belongs to v0.2.0 only.
  const replay = history.replace('assert.equal(process.versions.node, EXPECTED_NODE);', '')
    .replace(/  const lock = JSON.parse\([\s\S]*?(?=  const runtime = api.createFlowRuntime)/, "")
    .replace("exact published package", "installed candidate");
  assert.ok(replay.includes("same 22-step semantic trace"));
  writeFileSync(join(dir, "replay.mjs"), replay + `
for (const path of ${JSON.stringify(denied)}) {
  assert.throws(() => import.meta.resolve("web-interactive-flow/" + path),
    { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
}
const { packageRoot: api, wasmBytes: bytes } = await loadPublicArtifact();
assert.deepEqual(Object.keys(await import("web-interactive-flow/dom")),
  ["bindKeyboardNavigation", "bindPointerNavigation", "bindWheelNavigation"]);
const native = await WebAssembly.compile(bytes);
const external = api.createFlowRuntime(native, CONFIG);
external.dispose();
assert.throws(() => api.createFlowRuntime({}, CONFIG));
`);
  console.log(run(dir, process.execPath, "--test", "replay.mjs"));
  writeFileSync(join(dir, "invalid.mjs"), 'import { FlowRuntime } from "web-interactive-flow";');
  assert.throws(() => run(dir, process.execPath, "invalid.mjs"),
    /does not provide an export named 'FlowRuntime'/);
}

function compile(dir, file, options) {
  const config = json(join(root, "tests/types/base.json"));
  Object.assign(config.compilerOptions, { lib: ["ES2022", "DOM", "DOM.Iterable"] }, options);
  config.files = [file];
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify(config));
  run(dir, process.execPath, tsc, "-p", "tsconfig.json");
}

function renderer(tarball) {
  const dir = join(temp, "renderer");
  fixture(dir, join(here, "renderer"));
  install(dir, tarball);
  copyFileSync(join(here, "renderer/Scene.tsx"), join(dir, "Scene.tsx"));
  compile(dir, "Scene.tsx", { jsx: "react-jsx", module: "ESNext", moduleResolution: "Bundler" });
  const source = read(join(root, "tests/r3f/fixture/production_hook.test.mjs"));
  const cases = source.slice(source.indexOf("const modulePromise"), source.indexOf('test("H10'));
  assert.ok(cases.includes('test("H09'));
  writeFileSync(join(dir, "renderer.mjs"), `
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import React from "react";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { createFlowRuntime } from "web-interactive-flow";
import * as adapter from "web-interactive-flow/r3f";
assert.deepEqual(Object.keys(adapter), ["useFlowFrame"]);
const { useFlowFrame } = adapter;
const artifactUrl = new URL(import.meta.resolve("web-interactive-flow/core.wasm"));
` + cases);
  console.log(run(dir, process.execPath, "--test", "renderer.mjs"));
}

function diagnostics(dir, compiler, config) {
  try {
    run(dir, process.execPath, compiler, "-p", config, "--pretty", "false");
  } catch (error) {
    assert.ok([1, 2].includes(error.status), error.stdout);
    return error.stdout;
  }
  assert.fail("Negative control unexpectedly compiled");
}

function matrix(tarball) {
  const compilers = join(temp, "compilers");
  fixture(compilers, join(here, "compilers"));
  install(compilers, tarball);
  const compiler = alias => join(compilers, "node_modules", alias, "bin/tsc");
  const source = join(root, "tests/types");
  for (const file of readdirSync(source).filter(f => f.endsWith(".mts"))) {
    const contents = read(join(source, file))
      .replaceAll("../../dom.mjs", name + "/dom")
      .replaceAll("../../adapters/r3f/use_flow_frame.mjs", name + "/r3f")
      .replaceAll(/\.\.\/\.\.\/bridge\/\w+\.mjs/g, name)
      .replace('new URL("../../_build/wasm/debug/build/core/core.wasm", import.meta.url)',
        'new URL(import.meta.resolve("web-interactive-flow/core.wasm"))');
    assert.ok(!contents.includes("../"));
    writeFileSync(join(types, file), contents);
  }
  copyFileSync(join(here, "public.mts"), join(types, "public.mts"));
  // Check type-only names as well as values, including accidental re-exports.
  writeFileSync(join(types, "exports.mjs"), `
import assert from "node:assert/strict";
import ts from "typescript";
const file = "node_modules/web-interactive-flow/dom.d.mts";
const program = ts.createProgram([file], { module: ts.ModuleKind.NodeNext });
const checker = program.getTypeChecker();
const entry = checker.getSymbolAtLocation(program.getSourceFile(file));
assert.deepEqual(checker.getExportsOfModule(entry).map(s => s.name).sort(), [
  "BindingCleanup", "NavigationIntent",
  "bindKeyboardNavigation", "bindPointerNavigation", "bindWheelNavigation",
]);
`);
  run(types, process.execPath, "exports.mjs");
  const base = json(join(source, "base.json"));
  for (const mode of ["browser", "bundler", "node", "bare"]) {
    const config = json(join(source, mode + ".json"));
    config.files?.push("public.mts");
    writeFileSync(join(types, mode + ".json"), JSON.stringify(config));
  }
  const contracts = read(join(types, "contracts.mts"));
  const line = contracts.split("\n").findIndex(s => s.includes("ADR29-Q-F01")) + 2;
  writeFileSync(join(types, "negative.mts"),
    contracts.replace(/\/\/ @ts-expect-error ADR29-Q-F01.*/, "") + "\n" +
    denied.map((path, i) => 'import * as blocked' + i +
      ' from "web-interactive-flow/' + path + '";').join("\n"));
  for (const bin of [tsc, compiler("ts53"), compiler("ts70"), compiler("ts54")]) {
    const v = run(types, process.execPath, bin, "-v").trim();
    console.log(v);
    const config = structuredClone(base);
    if (/Version 5\.[34]\./.test(v)) delete config.compilerOptions.noUncheckedSideEffectImports;
    writeFileSync(join(types, "base.json"), JSON.stringify(config));
    if (v === "Version 5.3.3") {
      config.files = ["public.mts"];
      writeFileSync(join(types, "floor.json"), JSON.stringify(config));
      const errors = diagnostics(types, bin, "floor.json");
      console.log(errors);
      assert.match(errors, /bridge\/runtime.d.mts.*TS2304: Cannot find name 'NoInfer'/);
      continue;
    }
    // TS 7 reports TS2320 inside @types/node 24.0.4. Keep the original
    // dependency set for TS 5 and isolate the TS 7 ambient update.
    const dir = v === "Version 7.0.2" ? compilers : types;
    if (dir === compilers) {
      const ambient = diagnostics(types, bin, "node.json");
      assert.match(ambient, /@types\/node\/https.d.ts.*TS2320/);
      assert.match(ambient, /Named property 'port'/);
      console.log("Reproduced TS2320 with @types/node 24.0.4");
      for (const file of readdirSync(types).filter(f => f.endsWith(".mts") ||
        (f.endsWith(".json") && !f.startsWith("package")))) {
        copyFileSync(join(types, file), join(dir, file));
      }
    }
    writeFileSync(join(dir, "missing-dom.json"), JSON.stringify({
      extends: "./bare.json", files: ["dom.mts"],
    }));
    assert.match(diagnostics(dir, bin, "missing-dom.json"),
      /dom.d.mts.*TS2304: Cannot find name 'WheelEvent'/);
    for (const mode of ["browser", "bundler", "node", "bare"]) {
      const files = run(dir, process.execPath, bin, "-p", mode + ".json", "--listFiles");
      for (const file of DECLARATIONS) {
        if (file === "dom.d.mts" && ["node", "bare"].includes(mode)) {
          assert.ok(!files.includes(join(dir, "node_modules", name, file)));
          continue;
        }
        assert.ok(files.includes(join(dir, "node_modules", name, file)), file);
      }
      console.log(mode, "PASS");
      if (["browser", "bundler"].includes(mode)) {
        const negative = { compilerOptions: { resolveJsonModule: true }, extends: "./" + mode + ".json", files: ["negative.mts"] };
        writeFileSync(join(dir, "negative.json"), JSON.stringify(negative));
        const errors = diagnostics(dir, bin, "negative.json");
        const first = contracts.split("\n").length + 1;
        const messages = errors.split("\n");
        assert.ok(messages.some(s => s.startsWith("negative.mts(" + line + ",") && s.includes("TS2345")), errors);
        denied.forEach((path, i) => {
          assert.ok(messages.some(s => s.startsWith("negative.mts(" + (first+i) + ",")
            && s.includes("TS2307") && s.includes(name + "/" + path + "'")), errors);
        });
        console.log("TS2345 at", line, "and", denied.length, "private TS2307 diagnostics");
      }
    }
  }
  writeFileSync(join(types, "base.json"), JSON.stringify(base));
  run(types, process.execPath, "--experimental-strip-types", "probe.mts");
}

try {
  await stagePackageArtifact({ destination: stage, name, version, r3fPeerVersion: "9.8.0" });
  checkFiles(stage);
  const tarball = process.argv[2] ? resolve(process.argv[2]) : join(temp,
    JSON.parse(run(stage, "npm", "pack", "--json", "--ignore-scripts", "--pack-destination", temp))[0].filename);
  const entries = run(temp, "tar", "-tzf", tarball).trim().split("\n");
  assert.deepEqual(entries.sort(), EXPECTED_PACKED_FILES.map(f => "package/" + f));
  assert.equal(statSync(join(stage, "core.wasm")).size, 11441);
  assert.equal(hash(join(stage, "core.wasm")),
    "430cfc1549112427b5e3dfbe80e4c2634ad5cfe24b44fd12d8e6830b16f3a656");
  const digest = hash(tarball);
  console.log(name, version, process.version, "npm", run(temp, "npm", "-v").trim(),
    digest, "sha512-" + hash(tarball, "sha512", "base64"), statSync(tarball).size);
  console.log("Unpacked bytes", EXPECTED_PACKED_FILES.reduce(
    (total, file) => total + statSync(join(stage, file)).size, 0));
  for (const file of EXPECTED_PACKED_FILES) {
    console.log(hash(join(stage, file)), statSync(join(stage, file)).size, file);
  }
  headless(tarball);
  fixture(types, join(root, "tests/types"));
  install(types, tarball);
  matrix(tarball);
  renderer(tarball);
  await qualifyPackageBrowser(tarball, dir => {
    verify(dir);
    copyFileSync(join(here, "vite.mts"), join(dir, "vite.mts"));
    compile(dir, "vite.mts", { types: ["vite/client"], module: "ESNext", moduleResolution: "Bundler" });
  });
  assert.equal(hash(tarball), digest);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
