import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/context.mjs", import.meta.url));

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), "journey-context-"));
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

function runContext(cwd) {
  const res = spawnSync(process.execPath, [script], { cwd, encoding: "utf-8" });
  assert.equal(res.status, 0, res.stderr);
  return JSON.parse(res.stdout);
}

test("detects Next routes, middleware and auth signals", () => {
  const root = fixture({
    "package.json": JSON.stringify({ dependencies: { next: "15.0.0" } }),
    "app/page.tsx": "export default function Page() { return null; }",
    "app/dashboard/page.tsx": "export default function Page() { return null; }",
    "middleware.ts": "export function middleware() {}",
  });
  try {
    const out = runContext(root);
    assert.equal(out.framework, "next");
    assert.deepEqual(out.routes, ["/", "/dashboard"]);
    assert.equal(out.hasMiddleware, true);
    assert.equal(out.hasAuth, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("plain html site gets a root route and the no-auth warning", () => {
  const root = fixture({ "index.html": "<html></html>" });
  try {
    const out = runContext(root);
    assert.equal(out.framework, "unknown");
    assert.ok(out.routes.includes("/"));
    assert.ok(out.warnings.some((w) => w.includes("do not assume the app has no auth")));
    assert.ok(out.warnings.some((w) => w.includes("No README found")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
