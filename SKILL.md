---
name: journey-audit
description: Comprehensive user journey mapper and auditor. Use to discover every user role, enumerate all end-to-end journeys, and trace each atomic step for visual and functional shortcomings. Works on any web app — e-commerce, SaaS, marketplace, dashboard, content site. Produces a full role-journey-finding matrix with severity ratings and feature suggestions.
version: 1.2.0
---

Systematically discover every reason any party would use the application, trace their complete end-to-end journey, and flag every shortcoming, hurdle, bug, or feature gap.

## Commands

In OpenCode, invoke as `/journey-audit <subcommand>`. In Claude-style harnesses, `$journey-audit` is also understood.

| Command | Flow |
|---------|------|
| `/journey-audit` (no arg) | Show this menu contextually |
| `/journey-audit init` | Set up project context — run `reference/init.md` |
| `/journey-audit scan` | Quick role discovery — run `reference/scan.md` |
| `/journey-audit trace [role]` | Full journey trace — run `reference/trace.md` |
| `/journey-audit report` | Generate summary from existing findings — run `reference/report.md` |

## Setup

1. Run `node <skill-dir>/scripts/context.mjs` from the project root. It detects the framework, maps routes, and reports auth/docs signals as JSON. `<skill-dir>` is this skill's install directory (the README's Installation section lists the per-harness locations).
2. If the user invoked a sub-command (`scan`, `trace`, `report`, `init`), read `reference/<command>.md` next.
3. **Discover routes and structure.** Map every accessible URL from routing config. Treat the script's route list as a lead, not ground truth — read the routing files yourself.
4. **Read project docs.** Check for README, PRODUCT.md, docs/. Understand the domain.
5. **Identify auth boundaries.** Check middleware, route guards, role enums, permission checks. A tool-reported `hasAuth: false` is *not* proof there is no auth.

## Global rules

### Every party, every reason
Exhaustively enumerate reasons someone would use the app. "Browse products" is too coarse — split into: search by keyword, filter by category, sort by price, view product details, read reviews, add to cart, etc.

### Complete goals, not partial actions
A journey is a complete goal from the user's perspective: "find a product, compare, read reviews, add to cart" — not "click search."

### Budgeted tracing (prevents combinatorial explosion)
- Enumerate **all distinct complete goals** per role — typically 8–12, not a mandatory 10+. Stop when two consecutive roles produce no new goals.
- Trace the **happy path for every goal**. Add empty / error / edge permutations **only where the code or UI has distinct handling** for them (an actual empty-state branch, an error boundary, a permission check). Do not fabricate permutations for flows with no such handling.
- Cap a single audit at roughly **20–30 traced journeys**. If more are needed, checkpoint the session and continue in a later run.
- Trace at **task-step granularity** by default. Expand into individual clicks/keystrokes/scrolls only around a suspected finding.

### Log findings, not step transcripts
Record only **failures and suggestions**. A step that works is not a finding and must not appear in the matrix. `visual` and `functional` record which dimension failed (or `N/A`); they are not a pass/fail score for every step.

### Visual + functional, with honest evidence
For every logged finding, evaluate both dimensions:
- **Visual:** Is the UI clear and accessible? Do loading/empty/error states exist and look intentional? Touch targets ≥44px? No layout shift?
- **Functional:** Does the action produce the right result? Loading indicators? Errors surfaced in plain language? Fresh, correctly filtered data? Authorization enforced?

**A visual Pass or Fail may only be asserted from a rendered browser observation** (screenshot, DOM/computed style, or DevTools). From source alone, set `visual: "N/A"` and `verifiedBy: "unverified"` — never guess a visual verdict from Tailwind classes or component names. Set `verifiedBy` to `code`, `browser`, `both`, or `unverified` on every finding.

### Trace every *relevant* permutation
Happy path; empty/null state; error state (network failure, 500, validation); edge case (banned user, expired content, soft-deleted item, permission denied, rate limited). Apply only where such a state actually exists in the app.

### No assumptions
If you can't verify something, mark it **UNVERIFIED** and explain what evidence is missing.

### Safety
Browser traces must be **read-only**. Never complete a purchase, delete a record, submit a real form, or mutate production state to test a journey. If no staging/sandbox exists, mark the affected step UNVERIFIED rather than performing it.

### New features from gaps
Every missing capability or painful step is a feature opportunity (`S`).

## Output

```
## [Role] — [N journeys, M findings]

### Journey 1: [Concrete end-to-end goal]
[Context: who, why, when]

**Entry:** [route or trigger] → **Exit:** [success or dead-end]

| # | Step | Visual | Functional | Finding | Verified | Severity |
|---|------|--------|------------|---------|----------|----------|
| 3 | Click search result | N/A | Fail | Reviews section has no empty state | code | P2 |
```

One row per logged finding; passing steps are not listed. `Visual`/`Functional` record which dimension failed (or `N/A`), not a score for every step.

Followed by a **Cross-Role Summary**:
- Top P0 findings (blocks task completion)
- Common failure patterns across roles
- New feature suggestions (S items)
- Recommended next commands

Severity: P0 = blocks task, P1 = major friction, P2 = minor, P3 = polish, S = new feature suggestion.

## Persistence

Findings are persisted to `<project-root>/.journey-audit/sessions/*.json`. The skill writes a `.journey-audit/.gitignore` containing `sessions/` on first use, so session data is never committed to the audited repo.

CLI (all commands accept an optional project root as the last argument, defaulting to the current directory):
```
node <skill-dir>/scripts/session.mjs list [projectRoot]
node <skill-dir>/scripts/session.mjs create [projectRoot]
node <skill-dir>/scripts/session.mjs show <id> [projectRoot]
node <skill-dir>/scripts/session.mjs add <id> <finding.json> [projectRoot]
node <skill-dir>/scripts/session.mjs resolve <id> <findingIndex> [projectRoot]
node <skill-dir>/scripts/render.mjs <findings.json>
node <skill-dir>/scripts/render.mjs --session <id> [projectRoot]
```

Sessions track completed roles/journeys, all findings (with timestamps and `status`), and checkpoints for resume. Findings can be marked `fixed`, `accepted`, or reopened with `open`.

## Parallel tracing

For large audits (5+ roles), launch one sub-agent per role. Each agent returns a JSON findings array conforming to `schemas/finding.json`. Merge, dedupe, and render with `scripts/render.mjs`.

## Schema

One canonical finding shape is defined in `schemas/finding.json`. Every artifact (agent prompt, flows, renderer) uses it:

```json
{
  "role": "Visitor",
  "journey": "Find a restaurant and book",
  "journeyContext": "First-time visitor with no account",
  "stepIndex": 3,
  "step": "Click search result",
  "location": "/directory/123",
  "visual": "N/A",
  "functional": "Fail",
  "finding": "Reviews section has no empty state",
  "verifiedBy": "code",
  "severity": "P2",
  "component": "ReviewsList",
  "frequency": "high",
  "reach": "high",
  "fixEffort": "quick",
  "status": "open",
  "timestamp": "2026-06-27T00:00:00Z"
}
```

Required: `role`, `journey`, `stepIndex`, `step`, `location`, `visual`, `functional`, `finding`, `severity`, `verifiedBy`. All others are optional.
