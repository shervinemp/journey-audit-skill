import { writeFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "fs";
import { join, resolve as resolvePath } from "path";
import { pathToFileURL } from "url";

const BASE_DIR = ".journey-audit";
const SESSION_SUBDIR = "sessions";

function sessionDir(projectRoot) {
  const base = join(projectRoot, BASE_DIR);
  const dir = join(base, SESSION_SUBDIR);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    const ignore = join(base, ".gitignore");
    if (!existsSync(ignore)) writeFileSync(ignore, "sessions/\n");
  }
  return dir;
}

export function createSession(projectRoot, metadata = {}) {
  const id = new Date().toISOString().replace(/[:.]/g, "-");
  const session = {
    id,
    createdAt: new Date().toISOString(),
    status: "in_progress",
    currentRole: null,
    currentJourney: null,
    completedRoles: [],
    findings: [],
    checkpoints: [],
    ...metadata,
  };
  writeFileSync(join(sessionDir(projectRoot), `${id}.json`), JSON.stringify(session, null, 2));
  return session;
}

export function loadSession(projectRoot, id) {
  const path = join(sessionDir(projectRoot), `${id}.json`);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf-8")) : null;
}

export function saveSession(projectRoot, session) {
  writeFileSync(join(sessionDir(projectRoot), `${session.id}.json`), JSON.stringify(session, null, 2));
}

export function addFinding(projectRoot, session, finding) {
  session.findings.push({ status: "open", ...finding, timestamp: new Date().toISOString() });
  saveSession(projectRoot, session);
  return session.findings[session.findings.length - 1];
}

export function checkpoint(projectRoot, session, label) {
  session.checkpoints.push({
    label,
    role: session.currentRole,
    journey: session.currentJourney,
    findingCount: session.findings.length,
    timestamp: new Date().toISOString(),
  });
  saveSession(projectRoot, session);
}

export function listSessions(projectRoot) {
  try {
    return readdirSync(sessionDir(projectRoot))
      .filter((f) => f.endsWith(".json"))
      .map((f) => {
        const d = JSON.parse(readFileSync(join(sessionDir(projectRoot), f), "utf-8"));
        return { id: d.id, status: d.status, createdAt: d.createdAt, findingCount: d.findings.length, completedRoles: d.completedRoles };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function setFindingStatus(projectRoot, session, index, status) {
  if (!session.findings[index]) throw new Error(`No finding at index ${index}`);
  session.findings[index].status = status;
  saveSession(projectRoot, session);
  return session.findings[index];
}

function usage() {
  console.log(`Usage:
  node session.mjs list [projectRoot]
  node session.mjs create [projectRoot]
  node session.mjs show <id> [projectRoot]
  node session.mjs add <id> <finding.json> [projectRoot]
  node session.mjs resolve <id> <findingIndex> [projectRoot]
  node session.mjs checkpoint <id> <label> [projectRoot]`);
}

function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === "--help" || command === "-h") return usage();

  if (command === "list") {
    const root = resolvePath(args[0] ?? ".");
    console.log(JSON.stringify(listSessions(root), null, 2));
    return;
  }

  if (command === "create") {
    const root = resolvePath(args[0] ?? ".");
    console.log(JSON.stringify(createSession(root), null, 2));
    return;
  }

  const id = args.shift();
  if (!id) return usage();
  const positionalCount = { add: 1, resolve: 1, checkpoint: 1 }[command] ?? 0;
  const root = resolvePath(args.length > positionalCount ? args[args.length - 1] : ".");
  const session = loadSession(root, id);
  if (!session) throw new Error(`Session not found: ${id}`);

  switch (command) {
    case "show":
      console.log(JSON.stringify(session, null, 2));
      break;
    case "add": {
      const findingPath = resolvePath(args[0]);
      const parsed = JSON.parse(readFileSync(findingPath, "utf-8"));
      const findings = Array.isArray(parsed) ? parsed : [parsed];
      findings.forEach((f) => addFinding(root, session, f));
      console.log(JSON.stringify({ added: findings.length, total: session.findings.length }, null, 2));
      break;
    }
    case "resolve": {
      const index = Number(args[0]);
      const updated = setFindingStatus(root, session, index, args[1] === "accepted" ? "accepted" : "fixed");
      console.log(JSON.stringify(updated, null, 2));
      break;
    }
    case "checkpoint":
      checkpoint(root, session, args[0] ?? "manual");
      console.log(JSON.stringify({ checkpoints: session.checkpoints.length }, null, 2));
      break;
    default:
      usage();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  }
}
