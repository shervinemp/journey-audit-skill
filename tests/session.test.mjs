import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createSession,
  loadSession,
  addFinding,
  checkpoint,
  listSessions,
  setFindingStatus,
} from "../scripts/session.mjs";

function withProject(fn) {
  const root = mkdtempSync(join(tmpdir(), "journey-audit-"));
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("createSession persists the session and gitignores sessions/", () => {
  withProject((root) => {
    const session = createSession(root, { currentRole: "Visitor" });
    const loaded = loadSession(root, session.id);
    assert.equal(loaded.currentRole, "Visitor");
    assert.deepEqual(loaded.findings, []);
    assert.equal(readFileSync(join(root, ".journey-audit", ".gitignore"), "utf-8"), "sessions/\n");
  });
});

test("addFinding stamps status and timestamp and persists", () => {
  withProject((root) => {
    const session = createSession(root);
    const finding = addFinding(root, session, { role: "Visitor", finding: "no empty state", severity: "P2" });
    assert.equal(finding.status, "open");
    assert.ok(finding.timestamp);
    assert.equal(loadSession(root, session.id).findings.length, 1);
  });
});

test("setFindingStatus updates a finding and rejects an unknown index", () => {
  withProject((root) => {
    const session = createSession(root);
    addFinding(root, session, { finding: "x", severity: "P1" });
    setFindingStatus(root, session, 0, "fixed");
    assert.equal(loadSession(root, session.id).findings[0].status, "fixed");
    assert.throws(() => setFindingStatus(root, session, 5, "fixed"), /No finding at index 5/);
  });
});

test("checkpoint records role, journey and finding count", () => {
  withProject((root) => {
    const session = createSession(root);
    session.currentRole = "Admin";
    session.currentJourney = "Manage users";
    addFinding(root, session, { finding: "x", severity: "P2" });
    checkpoint(root, session, "after-journey");
    const [cp] = loadSession(root, session.id).checkpoints;
    assert.equal(cp.label, "after-journey");
    assert.equal(cp.role, "Admin");
    assert.equal(cp.findingCount, 1);
  });
});

test("listSessions summarizes and sorts newest first", () => {
  withProject((root) => {
    createSession(root, { id: "older", createdAt: "2020-01-01T00:00:00.000Z" });
    createSession(root, { id: "newer", createdAt: "2026-01-01T00:00:00.000Z" });
    const list = listSessions(root);
    assert.deepEqual(list.map((s) => s.id), ["newer", "older"]);
    assert.equal(list[0].findingCount, 0);
  });
});
