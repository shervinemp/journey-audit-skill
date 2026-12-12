# Journey Audit Skill

A comprehensive user journey mapper and auditor for web applications. Discovers user roles, enumerates complete end-to-end journeys, and flags visual and functional problems at each step.

## Requirements

- Node.js 18+ (the helper scripts are plain ESM, no dependencies).

## Installation (OpenCode)

Clone or copy into OpenCode's skills directory and register the command:

```bash
git clone https://github.com/shervinemp/journey-audit-skill.git ~/.config/opencode/skills/journey-audit
```

Then add `~/.config/opencode/command/journey-audit.md`:

```markdown
---
description: Map user roles and trace end-to-end journeys for visual/functional gaps (journey-audit skill)
---

Use the skill tool to load the `journey-audit` skill, then follow it exactly on this request:

$ARGUMENTS
```

Invoke as `/journey-audit init|scan|trace|report`. In Claude-style harnesses the skill can also live in `~/.agents/skills/` and be invoked as `$journey-audit`.

## Commands

| Command | Description |
|---------|-------------|
| `/journey-audit init` | Set up project context (PRODUCT.md) |
| `/journey-audit scan` | Quick role/route discovery without deep tracing |
| `/journey-audit trace [role]` | Journey trace for one or all roles |
| `/journey-audit report` | Render a markdown report from session findings |

## How it works

1. **Discover** — detect framework, map routes, identify auth boundaries (verify by reading source).
2. **Enumerate** — list every distinct complete goal per role (typically 8–12; stop at saturation).
3. **Trace** — task-sized steps by default; expand to atomic actions only around a suspected finding.
4. **Classify** — one canonical finding schema, severity P0–S, explicit verification method.
5. **Dedupe & report** — group shared components, sort by severity × reach × frequency × effort.

Visual Pass/Fail requires a rendered browser observation; source-only findings are marked `N/A` / `unverified`. Browser traces are read-only — no purchases, deletes, or real form submissions.

## Output

```
## [Role] — N journeys, M findings

### Journey 1: Concrete end-to-end goal
| # | Step | Visual | Functional | Finding | Verified | Severity |
|---|---|---|---|---|---|---|

## Cross-Role Summary
- P0 (blocks task)
- P1 (major friction)
- Cross-cutting patterns
- Feature suggestions
```

## Scripts

```
node <skill-dir>/scripts/context.mjs                      # framework/routes/auth hints
node <skill-dir>/scripts/detect.mjs --json <target>        # static hints (verify in browser)
node <skill-dir>/scripts/session.mjs list|create|show|add|resolve|checkpoint
node <skill-dir>/scripts/render.mjs <findings.json>
node <skill-dir>/scripts/render.mjs --session <id> [root]
```

Sessions live in `<project-root>/.journey-audit/sessions/` and are gitignored automatically.

## License

MIT
