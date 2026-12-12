import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";

// Static HINTS only. These are cheap regex checks for UX/a11y smells that are
// worth verifying in a browser. They are never findings on their own.
const LINE_RULES = [
  { name: "img-missing-alt", re: /<img\b(?![^>]*\balt\s*=)/, sev: "warning" },
  { name: "link-blank-no-rel", re: /<a\b(?=[^>]*\btarget\s*=\s*["']_blank)(?![^>]*\brel\s*=)/, sev: "warning" },
  { name: "clickable-noninteractive", re: /<(div|span|li|section)\b[^>]*\bonClick\s*=/, sev: "warning" },
  { name: "input-without-label", re: /<input\b(?![^>]*\b(aria-label|aria-labelledby|id|placeholder)\s*=)/, sev: "info" },
  { name: "console-log", re: /console\.(log|debug)\s*\(/, sev: "info" },
];

const FILE_RULES = [
  {
    name: "loading-without-indicator",
    sev: "info",
    test: (c) => /\b(isLoading|loading|isPending|pending)\b/.test(c) && !/(Skeleton|Spinner|Loading|aria-busy|progress|pending ui)/i.test(c),
  },
  {
    name: "empty-state-missing",
    sev: "info",
    test: (c) => /\b(isEmpty|length\s*===\s*0|count\s*===\s*0)\b/.test(c) && !/(EmptyState|empty-state|No results|Nothing here|no results)/i.test(c),
  },
  {
    name: "error-state-missing",
    sev: "info",
    test: (c) => /\b(catch\s*\(|ErrorBoundary|fetch\()/.test(c) && !/(ErrorState|error\.message|toast\(|alert\(|ErrorBoundary|setError|error:)/.test(c),
  },
  { name: "dangerously-set-inner-html", sev: "warning", test: (c) => /dangerouslySetInnerHTML/.test(c) },
];

const projectRoot = process.cwd();

function scanFile(filePath) {
  const findings = [];
  const relPath = relative(projectRoot, filePath);
  try {
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split("\n");
    lines.forEach((line, i) => {
      const num = i + 1;
      for (const rule of LINE_RULES) {
        if (rule.re.test(line)) findings.push({ antipattern: rule.name, file: relPath, line: num, severity: rule.sev });
      }
    });
    for (const rule of FILE_RULES) {
      if (rule.test(content)) findings.push({ antipattern: rule.name, file: relPath, line: 1, severity: rule.sev });
    }
  } catch {
    // Unreadable file — skip.
  }
  return findings;
}

function scanDir(dir) {
  let findings = [];
  try {
    const items = readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      if (item.name.startsWith(".") || ["node_modules", ".next", ".svelte-kit", ".nuxt", "dist", "build"].includes(item.name)) continue;
      const full = join(dir, item.name);
      if (item.isDirectory()) findings.push(...scanDir(full));
      else if (/\.(tsx?|jsx?|vue|svelte|astro|html?)$/.test(item.name)) findings.push(...scanFile(full));
    }
  } catch {
    // Unreadable directory — skip.
  }
  return findings;
}

const targets = process.argv.slice(2).filter((a) => !a.startsWith("--json"));
const useJson = process.argv.includes("--json");
let allFindings = [];

if (targets.length === 0) {
  console.log(useJson ? "[]" : "Usage: node detect.mjs [--json] <file-or-dir> [...]");
  process.exit(0);
}

for (const target of targets) {
  const fullPath = join(projectRoot, target);
  if (!existsSync(fullPath)) continue;
  allFindings.push(...(statSync(fullPath).isDirectory() ? scanDir(fullPath) : scanFile(fullPath)));
}

if (useJson) {
  console.log(JSON.stringify(allFindings, null, 2));
} else {
  console.log("Static hints only — verify each in the running app before recording a finding.");
  for (const f of allFindings) console.log(`[${f.severity}] ${f.antipattern} at ${f.file}:${f.line}`);
  if (allFindings.length === 0) console.log("(no hints)");
}
