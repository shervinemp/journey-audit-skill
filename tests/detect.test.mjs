import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/detect.mjs", import.meta.url));

test("reports static hints as json", () => {
  const root = mkdtempSync(join(tmpdir(), "journey-detect-"));
  try {
    writeFileSync(join(root, "page.html"), '<img src="a.png"><a href="/x" target="_blank">x</a>');
    const res = spawnSync(process.execPath, [script, "--json", "page.html"], { cwd: root, encoding: "utf-8" });
    assert.equal(res.status, 0, res.stderr);
    const hints = JSON.parse(res.stdout);
    const names = hints.map((h) => h.antipattern);
    assert.ok(names.includes("img-missing-alt"));
    assert.ok(names.includes("link-blank-no-rel"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("prints usage and exits 0 with no targets", () => {
  const root = mkdtempSync(join(tmpdir(), "journey-detect-"));
  try {
    const res = spawnSync(process.execPath, [script], { cwd: root, encoding: "utf-8" });
    assert.equal(res.status, 0);
    assert.match(res.stdout, /Usage: node detect\.mjs/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
