import { existsSync } from "fs";
import { join } from "path";
import { detectFramework, findRoutes, findAuthDir, hasMiddleware } from "./framework.mjs";

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log("Usage: node <path>/context.mjs");
  console.log("Detects the project framework, maps likely routes, and prints JSON.");
  console.log("Route/auth signals are leads only — verify by reading the source.");
  process.exit(0);
}

const projectRoot = process.cwd();
const framework = detectFramework(projectRoot);
const routes = findRoutes(projectRoot, framework);
const auth = findAuthDir(projectRoot);
const middleware = hasMiddleware(projectRoot);
const readme = ["README.md", "README.mdx", "readme.md"].find((f) => existsSync(join(projectRoot, f)));
const warnings = [];

if (framework === "unknown") warnings.push("Framework not detected; only well-known page folders were scanned.");
if (!auth && !middleware) warnings.push("No auth implementation detected by path heuristics; do not assume the app has no auth.");
if (!readme) warnings.push("No README found; domain context must come from source and the user.");

console.log(JSON.stringify({
  framework,
  routes,
  hasAuth: !!auth || middleware,
  authDir: auth,
  hasMiddleware: middleware,
  hasReadme: !!readme,
  hasProductMd: existsSync(join(projectRoot, "PRODUCT.md")),
  hasDocsDir: existsSync(join(projectRoot, "docs")),
  warnings,
  projectRoot,
}, null, 2));
