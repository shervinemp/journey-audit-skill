# Trace Flow

The core of the journey audit. Run after Setup (routes mapped, framework detected, codebase explored).

## Step 1: Identify all roles and their entry points

Roles are specific to the application. Discover them by scanning:

- **Auth system**: Check for role enums, permission arrays, admin/mod checks, middleware, root `auth.ts`, Clerk/Supabase/better-auth config. Common roles: visitor, user, business_owner, moderator, admin, super_admin.
- **Route guards**: Middleware files, layout checks, `protectedProcedure` equivalents.
- **Business model**: If the app has listings/posts/events, there's likely an owner role.
- **Domain**: What parties naturally exist? Buyer/seller? Host/guest? Employer/job-seeker?

For each role, list every entry point (URL or trigger), including API routes and server actions that can start a journey.

## Step 2: Enumerate complete journeys per role

For each role, brainstorm every distinct complete end-to-end goal. **Target 8–12; stop when two consecutive roles yield no new goals.** Do not pad the list with invented journeys — an untraceable journey produces noise.

A valid journey is a **complete goal** from the user's perspective — not a partial action.

| Instead of | Use |
|---|---|
| "Search for products" | "Find a specific product, compare prices, read reviews, and add to cart" |
| "Submit a form" | "Register as a business owner, verify email, set up profile, and publish first listing" |
| "View dashboard" | "Check monthly revenue, see new leads, and export a report" |

Include, **where the app actually has distinct handling for them**:
- **Happy path** — always.
- **Empty/null state** — only if there is an empty-state branch or component.
- **Error state** — only if there is a catch, error boundary, or error UI.
- **Edge case** — only if there is a real permission check, expiry rule, or soft-delete filter.

Do not invent permutations for flows that have no such handling.

## Step 3: Trace each journey

Decompose into **task-sized steps** by default (e.g., "enter search query and submit", "open third result", "write a review while signed out"). Expand to atomic interactions — a navigation, click, keystroke, scroll, form submission — **only around a suspected finding**, so the report points to a precise action.

Example expansion around a problem:

```
navigate to /search
→ type "coffee" in search bar
→ press Enter
→ wait for results to load
→ observe loading skeleton
→ results appear
→ scroll to third result
→ click result
→ page navigates to /products/123
→ scroll to reviews
→ observe reviews section with zero results   ← finding: no empty state
```

For each **logged finding**, evaluate:

**Visual check** — only assert Pass/Fail from a rendered browser observation:
- Is the UI clear about what to do next? (affordance)
- Are there competing or confusing CTAs?
- Is the visual hierarchy right?
- Do loading/empty/error states exist and look intentional?
- Is text readable at common viewport widths?
- Are touch targets ≥44px on mobile?
- Is the state transition smooth (no layout shift)?

If you only read source, set `visual: "N/A"` and `verifiedBy: "unverified"`. Do not infer a visual verdict from class names or component names.

**Functional check** — verifiable from code, browser, or both:
- Does the action produce the correct result?
- Are there loading indicators for async operations?
- Are errors caught and surfaced to the user in plain language?
- Is the data correctly fetched, fresh, and displayed?
- Are there race conditions or stale data?
- Are soft-deleted/inactive items filtered out?
- Is authorization enforced (can a visitor access an owner-only page)?
- Are form validations helpful (specific, inline, actionable)?

**Safety:** browser traces are read-only. Never complete a purchase, delete data, or submit a real external form. If a step requires state mutation and no sandbox exists, mark it UNVERIFIED.

## Step 4: Classify every finding

Use the canonical schema in `schemas/finding.json` exactly. Every finding has:

| Field | Value |
|---|---|
| role | Which party / user type |
| journey | Which end-to-end goal |
| journeyContext | Optional: who, why, when |
| stepIndex | Index in the step sequence |
| step | The action |
| location | Route / component / file path |
| visual | Pass / Fail / N/A |
| functional | Pass / Fail / N/A |
| finding | Description of the issue |
| verifiedBy | code / browser / both / unverified |
| severity | P0 / P1 / P2 / P3 / S |
| component | Optional: shared component root cause (used to dedupe) |
| frequency | Optional: low / medium / high |
| reach | Optional: low / medium / high |
| fixEffort | Optional: quick / medium / large |
| status | open / fixed / accepted |

**Log only failures and suggestions.** A step that works is not a finding.

**Severity definitions:**
- **P0 — Blocking:** User cannot complete the goal. Showstopper.
- **P1 — Major:** Significant friction. User will struggle or may abandon.
- **P2 — Minor:** Annoyance with a workaround.
- **P3 — Polish:** Cosmetic or nice-to-fix.
- **S — Suggestion:** Missing feature or capability that would unlock a new journey.

## Step 5: Produce the Journey Audit Matrix

Persist findings to a session (`scripts/session.mjs add`), then render with `scripts/render.mjs`. The renderer groups by role and journey, dedupes shared components, and sorts by severity → reach → frequency → fix effort.

```
## [Role] — [N journeys, M findings total]

### Journey 1: [Concrete end-to-end goal]
[1-2 sentence context: who, why, what triggers this?]

**Entry point:** [route or trigger] → **Success state:** [what "done" looks like]

| # | Step | Visual | Functional | Finding | Verified | Severity |
|---|------|--------|------------|---------|----------|----------|

## Cross-Role Summary

### Critical (P0) — [count]
1. [Finding] — [role/journey]

### Major (P1) — [count]
...

### Common patterns
- [Pattern appearing across multiple roles/journeys, with occurrence count]

### Feature suggestions (S)
1. **Suggestion** — [rationale from trace findings]

### Recommended next commands
- `/journey-audit trace <role>` — deep-dive a specific journey
```

## Source verification methods

- **Code inspection:** Read source files to verify behavior, error handling, loading states. Sets `verifiedBy: "code"`.
- **Detector:** `node <skill-dir>/scripts/detect.mjs --json <target>` for static hints only. Never record a detector hint as a finding without verification.
- **Browser (required for visual verdicts):** Navigate the live app in a sandbox/staging environment, screenshot, inspect network and console. Sets `verifiedBy: "browser"` or `"both"`.
- **DevTools:** Check console errors, a11y tree, computed styles, viewport sizes.

When a step can only be verified via one method, note the method and mark anything uncertain as UNVERIFIED.
