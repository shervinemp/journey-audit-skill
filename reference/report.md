# Report Flow

Generate a markdown summary from existing trace findings. Use when you've already traced one or more journeys and want a compiled report.

## Step 1: Gather findings

Load the session with `scripts/session.mjs show <id>` (or `list` to find it), or read a findings JSON array exported from a trace. Every entry must conform to `schemas/finding.json` — in particular the field is `finding`, not `description`.

## Step 2: Normalize and dedupe

- Group findings by `component` where present; otherwise by normalized `finding` text.
- Merge duplicates into one entry with an `occurrences` count and the union of their locations/roles/journeys.
- A repeated issue across several roles is a **cross-cutting pattern** — report it once, with the count, not once per role.

## Step 3: Prioritize

Sort by, in order:
1. **Severity** — P0 → P1 → P2 → P3 → S.
2. **Reach** — high → medium → low (how many users/roles are affected).
3. **Frequency** — high → medium → low (how often the step occurs).
4. **Fix effort** — quick → medium → large, so quick wins surface *within* a severity band.

Do not sort by effort alone; that optimizes for easy fixes rather than risk.

## Step 4: Generate the report

Render deterministically:

```
node <skill-dir>/scripts/render.mjs <findings.json>
node <skill-dir>/scripts/render.mjs --session <id> [projectRoot]
```

The renderer emits the matrix, critical/suggestion sections, cross-cutting patterns, and an executive summary. Review it and add:

- A concrete fix recommendation for each P0/P1 (code change or command).
- A rationale grounded in trace evidence for each `S`.
- Any UNVERIFIED findings that need browser or staging verification before they can be acted on.

## Output

```
# Journey Audit Report

## Executive Summary
- Roles traced: [N]
- Journeys traced: [N]
- Total findings: [N] (P0: N, P1: N, P2: N, P3: N, S: N)
- Unverified: [N]

## Critical (P0)
1. [Finding] → Fix: [command or code change]

## Cross-cutting patterns
- [Pattern] — occurs [N] times across [roles]

## Feature suggestions
- [Suggestion] — [rationale from trace findings]

## Recommended next commands
1. `/journey-audit trace <role>` — deep dive
2. `/impeccable critique <page>` — design review
```
