import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const WORKFLOW = new URL(
  "../../.github/workflows/npm-release.yml",
  import.meta.url,
);

test("npm release workflow preserves the qualified publication boundary", async () => {
  const source = await readFile(WORKFLOW, "utf8");

  assert.match(source, /release:\s*\n\s*types:\s*\n\s*- published/);
  assert.doesNotMatch(source, /\n\s*push:\s*(?:\n|$)/);
  assert.match(source, /permissions: \{\}/);
  assert.match(
    source,
    /concurrency:\s*\n\s*group: npm-release\s*\n\s*cancel-in-progress: false/,
  );
  assert.match(source, /if: github\.event\.release\.prerelease == false/);

  assert.match(source, /permissions:\s*\n\s*contents: read\s*\n\s*id-token: write/);
  assert.match(
    source,
    /actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1/,
  );
  assert.match(
    source,
    /actions\/setup-node@820762786026740c76f36085b0efc47a31fe5020/,
  );
  assert.match(source, /node-version: 22\.14\.0/);
  assert.match(source, /npm install --global npm@11\.5\.1/);

  assert.match(source, /INPUT_TAG: \$\{\{ github\.event\.release\.tag_name \}\}/);
  assert.match(source, /tag="\$INPUT_TAG"/);
  assert.doesNotMatch(
    source,
    /tag="\$\{\{ github\.event\.release\.tag_name \}\}"/,
  );
  assert.match(source, /\^v\[0-9\]\+\\\.\[0-9\]\+\\\.\[0-9\]\+\$/);
  assert.match(source, /grep -Fx "version = \\"\$version\\""/);
  assert.match(source, /tag_commit="\$\(git rev-parse HEAD\)"/);
  assert.match(source, /main_commit="\$\(git rev-parse origin\/main\)"/);
  assert.match(source, /\[\[ "\$tag_commit" != "\$main_commit" \]\]/);
  assert.match(source, /release tag must point at the current main commit/);
  assert.doesNotMatch(source, /git merge-base --is-ancestor HEAD origin\/main/);

  assert.match(source, /stagePackageArtifact\(\{/);
  assert.match(source, /name: "web-interactive-flow"/);
  assert.match(source, /r3fPeerVersion: "9\.8\.0"/);
  assert.match(
    source,
    /cmp \.release-stage\/core\.wasm _build\/wasm\/debug\/build\/core\/core\.wasm/,
  );

  assert.match(
    source,
    /\.release-pack\/web-interactive-flow-\$RELEASE_VERSION\.tgz/,
  );
  assert.match(
    source,
    /npm view "web-interactive-flow@\$RELEASE_VERSION" version --json/,
  );
  assert.match(source, /grep -Eq 'E404\|404 Not Found'/);
  assert.match(source, /npm registry identity lookup failed/);
  assert.match(source, /npm registry version lookup failed/);
  assert.match(
    source,
    /npm publish "\$RELEASE_TARBALL" --access public --provenance/,
  );
  assert.match(source, /registry-url: https:\/\/registry\.npmjs\.org/);
  assert.doesNotMatch(source, /NODE_AUTH_TOKEN/);
  assert.doesNotMatch(source, /NPM_TOKEN/);

  assert.doesNotMatch(source, /npm publish\s+\.\s/);
  assert.doesNotMatch(source, /permissions:\s*write-all/);
});

test("CI and npm release install the same qualified MoonBit version", async () => {
  const installer =
    "curl -fsSL https://cli.moonbitlang.com/install/unix.sh | bash -s -- '0.10.14+7d59c7ec9'";
  const expectedVersions = [
    'grep -F "moon 0.1.20260920 (914d7da" <<< "$versions"',
    'grep -F "moonc v0.10.14+7d59c7ec9" <<< "$versions"',
    'grep -F "moonrun 0.1.20260920 (914d7da" <<< "$versions"',
  ];

  for (const filename of ["moonbit-wasm.yml", "npm-release.yml"]) {
    const source = await readFile(
      new URL("../../.github/workflows/" + filename, import.meta.url),
      "utf8",
    );
    const lines = source.split("\n").map((line) => line.trim());
    assert.deepEqual(
      lines.filter((line) => line.includes("cli.moonbitlang.com/install/unix.sh")),
      [installer],
      filename + ": install the exact qualified release, never a moving channel",
    );
    assert.ok(lines.includes('versions="$(moon version --all)"'), filename);
    for (const expected of expectedVersions) {
      assert.ok(lines.includes(expected), filename + ": " + expected);
    }
  }
});

test("Both workflows qualify installed declarations before publication", async () => {
  const release = await readFile(WORKFLOW, "utf8");
  const ci = await readFile(new URL("../../.github/workflows/moonbit-wasm.yml", import.meta.url), "utf8");
  const command = "node tests/package/installed/qualify.mjs";
  assert.ok(ci.includes("run: " + command + "\n"));
  for (const entry of ["index", "r3f", "dom"]) {
    assert.ok(release.includes(`{ types: "./${entry}.d.mts", default: "./${entry}.mjs" }`));
  }
  assert.ok(release.includes('assert.deepEqual(Object.keys(manifest.exports[key]), ["types", "default"])'));
  const qualify = release.indexOf(command + ' "$RELEASE_TARBALL" "$RELEASE_VERSION"');
  assert.ok(qualify > release.indexOf("npm pack") && qualify < release.indexOf("npm publish"));
});

test("final publication step fails closed when remote main changes or cannot be fetched", async () => {
  const { mkdtemp, mkdir, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join, delimiter } = await import("node:path");
  const { execFileSync, spawnSync } = await import("node:child_process");
  const source = await readFile(WORKFLOW, "utf8");
  const marker = "      - name: Publish exact qualified tarball\n";
  const step = source.slice(source.indexOf(marker));
  assert.ok(source.includes(marker));
  assert.ok(step.includes("        shell: bash\n        run: |\n"));
  const script = step.split("        run: |\n")[1].split("\n").map(line => line.slice(10)).join("\n");
  assert.ok(script.startsWith("set -euo pipefail\n"));
  assert.ok(script.trimEnd().endsWith('npm publish "$RELEASE_TARBALL" --access public --provenance'));
  const root = await mkdtemp(join(tmpdir(), "wif-release-guard-"));
  try {
    const remote = join(root, "origin.git");
    const writer = join(root, "writer");
    const checkout = join(root, "checkout");
    const bin = join(root, "bin");
    const trace = join(root, "publish.txt");
    const git = (...args) => execFileSync("git", args, { stdio: "pipe" });
    git("init", "--bare", "--initial-branch=main", remote);
    git("clone", remote, writer);
    git("-C", writer, "-c", "user.name=Qualification", "-c", "user.email=qualification@example.invalid", "commit", "--allow-empty", "-m", "release candidate");
    git("-C", writer, "push", "origin", "main");
    git("clone", remote, checkout);
    git("-C", checkout, "checkout", "--detach", "HEAD");
    await mkdir(bin);
    await writeFile(join(bin, "npm"), '#!/bin/sh\nprintf "%s\\n" "$@" > "$PUBLISH_TRACE"\n', { mode: 0o700 });
    const invoke = async () => {
      await rm(trace, { force: true });
      return spawnSync("bash", ["-c", script], {
        cwd: checkout, encoding: "utf8", timeout: 10000,
        env: { ...process.env, PATH: bin + delimiter + process.env.PATH,
          PUBLISH_TRACE: trace, RELEASE_TARBALL: "qualified.tgz" },
      });
    };
    const expectBlocked = async () => {
      const result = await invoke();
      assert.ifError(result.error);
      assert.ok(Number.isInteger(result.status) && result.status > 0, result.stderr);
      await assert.rejects(readFile(trace), { code: "ENOENT" });
      return result;
    };
    const initial = await invoke();
    assert.ifError(initial.error);
    assert.equal(initial.status, 0, initial.stderr);
    assert.equal(await readFile(trace, "utf8"), "publish\nqualified.tgz\n--access\npublic\n--provenance\n");
    git("-C", writer, "-c", "user.name=Qualification", "-c", "user.email=qualification@example.invalid", "commit", "--allow-empty", "-m", "advance main during qualification");
    git("-C", writer, "push", "origin", "main");
    assert.match((await expectBlocked()).stderr, /main changed during release qualification/);
    git("-C", checkout, "update-ref", "refs/remotes/origin/main", "HEAD");
    git("-C", checkout, "remote", "set-url", "origin", join(root, "missing.git"));
    await expectBlocked();
    git("-C", checkout, "remote", "set-url", "origin", remote);
    git("--git-dir", remote, "update-ref", "-d", "refs/heads/main");
    await expectBlocked();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
