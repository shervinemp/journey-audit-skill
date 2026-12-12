import { test } from "node:test";
import assert from "node:assert/strict";
import { findingsToMarkdown, findingsToJson } from "../scripts/render.mjs";

const findings = [
  {
    role: "Admin", journey: "Manage users", stepIndex: 2, step: "Open list", location: "/admin/users",
    visual: "Fail", functional: "Pass", finding: "Table overflows on mobile", verifiedBy: "browser", severity: "P2",
  },
  {
    role: "Visitor", journey: "Find product", stepIndex: 1, step: "Search", location: "/search",
    visual: "N/A", functional: "Fail", finding: "Empty query crashes", verifiedBy: "code", severity: "P0", component: "SearchBox",
  },
  {
    role: "Visitor", journey: "Find product", stepIndex: 2, step: "Search again", location: "/search",
    visual: "N/A", functional: "Fail", finding: "Empty query crashes", verifiedBy: "code", severity: "P0", component: "SearchBox",
  },
  {
    role: "Visitor", journey: "Find product", stepIndex: 3, step: "Wish", location: "/p",
    visual: "Pass", functional: "Pass", finding: "Add wishlist", verifiedBy: "browser", severity: "S",
  },
];

test("renders the summary, dedupes findings and counts roles/journeys", () => {
  const md = findingsToMarkdown(findings);
  assert.match(md, /# Journey Audit Report/);
  assert.match(md, /Roles traced:\*\* 2/);
  assert.match(md, /Journeys traced:\*\* 2/);
  assert.match(md, /P0: 1/);
  assert.match(md, /×2/);
});

test("sorts findings by severity (P0 before P2)", () => {
  const md = findingsToMarkdown(findings);
  assert.ok(md.indexOf("Empty query crashes") < md.indexOf("Table overflows"));
});

test("escapes pipes and newlines in table cells", () => {
  const md = findingsToMarkdown([{ ...findings[0], finding: "a | b\nc" }]);
  assert.match(md, /a \\\| b<br>c/);
});

test("lists unverified findings in their own section", () => {
  const md = findingsToMarkdown([{ ...findings[0], verifiedBy: "unverified" }]);
  assert.match(md, /Needs verification \(1\)/);
});

test("rejects a non-array payload", () => {
  assert.throws(() => findingsToMarkdown({}), /Findings must be a JSON array/);
});

test("json output round-trips", () => {
  assert.deepEqual(JSON.parse(findingsToJson(findings)), findings);
});
