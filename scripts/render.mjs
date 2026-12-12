import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { pathToFileURL } from "url";
import { loadSession } from "./session.mjs";

const SEVERITY_RANK = { P0: 0, P1: 1, P2: 2, P3: 3, S: 4 };
const REACH_RANK = { high: 0, medium: 1, low: 2 };
const FREQUENCY_RANK = { high: 0, medium: 1, low: 2 };
const EFFORT_RANK = { quick: 0, medium: 1, large: 2 };

const rank = (map, value) => (value in map ? map[value] : 99);

function escapeCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

function dedupe(findings) {
  const groups = new Map();
  for (const f of findings) {
    const key = `${f.component ? `${f.component}::` : ""}${String(f.finding ?? "").trim().toLowerCase()}`;
    if (!groups.has(key)) {
      groups.set(key, { ...f, occurrences: 0, locations: new Set(), roles: new Set(), journeys: new Set() });
    }
    const g = groups.get(key);
    g.occurrences += 1;
    if (f.location) g.locations.add(f.location);
    if (f.role) g.roles.add(f.role);
    if (f.journey) g.journeys.add(f.journey);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    locations: [...g.locations],
    roles: [...g.roles],
    journeys: [...g.journeys],
  }));
}

function sortFindings(findings) {
  return [...findings].sort((a, b) =>
    rank(SEVERITY_RANK, a.severity) - rank(SEVERITY_RANK, b.severity) ||
    rank(REACH_RANK, a.reach) - rank(REACH_RANK, b.reach) ||
    rank(FREQUENCY_RANK, a.frequency) - rank(FREQUENCY_RANK, b.frequency) ||
    rank(EFFORT_RANK, a.fixEffort) - rank(EFFORT_RANK, b.fixEffort) ||
    (a.stepIndex ?? 0) - (b.stepIndex ?? 0)
  );
}

export function findingsToMarkdown(rawFindings) {
  if (!Array.isArray(rawFindings)) throw new Error("Findings must be a JSON array");
  const findings = sortFindings(dedupe(rawFindings.filter((f) => f && f.severity)));

  const counts = { P0: 0, P1: 0, P2: 0, P3: 0, S: 0 };
  for (const f of findings) if (f.severity in counts) counts[f.severity] += 1;
  const roles = new Set(findings.map((f) => f.role));
  const journeys = new Set(findings.map((f) => `${f.role}::${f.journey}`));
  const unverified = findings.filter((f) => f.verifiedBy === "unverified");
  const deferred = findings.filter((f) => f.status && f.status !== "open");

  let md = "# Journey Audit Report\n\n## Executive Summary\n\n";
  md += `- **Roles traced:** ${roles.size}\n`;
  md += `- **Journeys traced:** ${journeys.size}\n`;
  md += `- **Total findings:** ${findings.length} (P0: ${counts.P0}, P1: ${counts.P1}, P2: ${counts.P2}, P3: ${counts.P3}, S: ${counts.S})\n`;
  md += `- **Unverified:** ${unverified.length}\n`;
  if (deferred.length) md += `- **Already triaged:** ${deferred.length}\n`;
  md += "\n";

  const byRole = {};
  for (const f of findings) (byRole[f.role] ??= []).push(f);

  for (const [role, items] of Object.entries(byRole)) {
    const p0 = items.filter((f) => f.severity === "P0").length;
    const p1 = items.filter((f) => f.severity === "P1").length;
    md += `## ${escapeCell(role)} — ${items.length} findings (P0: ${p0}, P1: ${p1})\n\n`;

    const byJourney = {};
    for (const f of items) (byJourney[f.journey] ??= []).push(f);

    for (const [journey, steps] of Object.entries(byJourney)) {
      md += `### ${escapeCell(journey)}\n\n`;
      const context = steps.find((f) => f.journeyContext)?.journeyContext;
      if (context) md += `${escapeCell(context)}\n\n`;
      md += "| # | Step | Visual | Functional | Finding | Verified | Severity |\n|---|---|---|---|---|---|---|\n";
      for (const f of steps) {
        const detail = [f.finding, f.location && `at ${f.location}`, f.occurrences > 1 && `×${f.occurrences}`]
          .filter(Boolean).join(" — ");
        md += `| ${f.stepIndex ?? 0} | ${escapeCell(f.step)} | ${escapeCell(f.visual)} | ${escapeCell(f.functional)} | ${escapeCell(detail)} | ${escapeCell(f.verifiedBy)} | ${escapeCell(f.severity)} |\n`;
      }
      md += "\n";
    }
  }

  const critical = findings.filter((f) => f.severity === "P0");
  if (critical.length) {
    md += "## Critical (P0)\n\n";
    critical.forEach((f, i) => {
      md += `${i + 1}. **${escapeCell(f.finding)}** — ${escapeCell(f.role)}/${escapeCell(f.journey)} (${escapeCell(f.location)})\n`;
    });
    md += "\n";
  }

  const patterns = findings.filter((f) => f.occurrences > 1);
  if (patterns.length) {
    md += "## Cross-cutting patterns\n\n";
    patterns.forEach((f) => {
      md += `- **${escapeCell(f.finding)}** — ${f.occurrences} occurrences across ${escapeCell(f.roles.join(", "))}${f.component ? ` (component: ${escapeCell(f.component)})` : ""}\n`;
    });
    md += "\n";
  }

  const suggestions = findings.filter((f) => f.severity === "S");
  if (suggestions.length) {
    md += "## Feature Suggestions\n\n";
    suggestions.forEach((f, i) => {
      md += `${i + 1}. **${escapeCell(f.finding)}** — ${escapeCell(f.role)}/${escapeCell(f.journey)}\n`;
    });
    md += "\n";
  }

  if (unverified.length) {
    md += `## Needs verification (${unverified.length})\n\n`;
    md += "These findings were inferred from code only. Confirm in a browser before acting.\n\n";
  }

  md += "## Recommended next commands\n\n";
  md += "- `/journey-audit trace <role>` — deep-dive a specific role\n";
  md += "- `/impeccable critique <page>` — design review\n";
  return md;
}

export function findingsToJson(findings) {
  return JSON.stringify(findings, null, 2);
}

function main() {
  const [first, ...rest] = process.argv.slice(2);
  if (!first || first === "--help" || first === "-h") {
    console.log("Usage:\n  node render.mjs <findings.json>\n  node render.mjs --session <id> [projectRoot]");
    return;
  }

  let findings;
  if (first === "--session") {
    const id = rest[0];
    const root = resolve(rest[1] ?? ".");
    if (!id) throw new Error("Missing session id");
    const session = loadSession(root, id);
    if (!session) throw new Error(`Session not found: ${id}`);
    findings = session.findings;
  } else {
    const path = resolve(first);
    if (!existsSync(path)) throw new Error(`File not found: ${path}`);
    findings = JSON.parse(readFileSync(path, "utf-8"));
  }
  console.log(findingsToMarkdown(findings));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  }
}
