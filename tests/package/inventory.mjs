export const DECLARATIONS = [
  "index.d.mts",
  "r3f.d.mts",
  "bridge/runtime.d.mts",
  "bridge/module_compiler.d.mts",
  "bridge/frame_scheduler.d.mts",
  "bridge/wheel_ownership.d.mts",
  "adapters/r3f/use_flow_frame.d.mts",
];

export const EXPECTED_PACKED_FILES = [
  ...DECLARATIONS,
  "CHANGELOG.md",
  "LICENSE",
  "README.md",
  "adapters/r3f/use_flow_frame.mjs",
  "bridge/clock.mjs",
  "bridge/frame_scheduler.mjs",
  "bridge/internal.mjs",
  "bridge/module_compiler.mjs",
  "bridge/runtime.mjs",
  "bridge/wheel_ownership.mjs",
  "core.wasm",
  "docs/PUBLIC_API.md",
  "docs/USAGE.md",
  "index.mjs",
  "package.json",
  "r3f.mjs",
].sort();
