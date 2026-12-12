import { existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";

const CONFIG_FILES = {
  next: ["next.config.ts", "next.config.mjs", "next.config.mts", "next.config.js"],
  nuxt: ["nuxt.config.ts", "nuxt.config.js", "nuxt.config.mjs"],
  sveltekit: ["svelte.config.js", "svelte.config.mjs", "svelte.config.ts"],
  astro: ["astro.config.mjs", "astro.config.ts", "astro.config.js"],
  vite: ["vite.config.ts", "vite.config.mjs", "vite.config.mts", "vite.config.js"],
};

const DEP_HINTS = [
  ["next", "next"],
  ["nuxt", "nuxt"],
  ["sveltekit", "@sveltejs/kit"],
  ["astro", "astro"],
  ["vite", "vite"],
];

export function detectFramework(projectRoot) {
  for (const [framework, files] of Object.entries(CONFIG_FILES)) {
    if (files.some((f) => existsSync(join(projectRoot, f)))) return framework;
  }

  const pkgPath = join(projectRoot, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      for (const [framework, dep] of DEP_HINTS) {
        if (deps[dep]) return framework;
      }
      const dev = typeof pkg.scripts?.dev === "string" ? pkg.scripts.dev : "";
      for (const [framework, keyword] of DEP_HINTS) {
        const cmd = framework === "sveltekit" ? "svelte" : keyword;
        if (dev.includes(cmd)) return framework;
      }
    } catch {
      // Malformed package.json — fall through to unknown.
    }
  }
  return "unknown";
}

export function findRoutes(projectRoot, framework) {
  const all = [];
  for (const dir of routeDirs(framework)) {
    const full = join(projectRoot, dir);
    if (existsSync(full)) walk(full, "", framework, all);
  }
  // Plain HTML sites often keep their only page at the root.
  if (["index.html", "index.htm"].some((f) => existsSync(join(projectRoot, f)))) all.push("/");
  return [...new Set(all)].sort();
}

function routeDirs(framework) {
  switch (framework) {
    case "next": return ["src/app", "app", "src/pages", "pages"];
    case "sveltekit": return ["src/routes"];
    case "nuxt": return ["pages", "src/pages", "app/pages"];
    case "astro": return ["src/pages"];
    // No convention to rely on: look only in well-known page folders.
    // Never treat arbitrary .tsx component/test files as routes.
    case "vite":
    case "unknown": return ["src/pages", "src/routes", "app/routes", "pages", "public"];
    default: return [];
  }
}

function normalizeSegment(name) {
  return name
    .replace(/^\[\[\.\.\.(.+)\]\]$/, ":$1?")     // optional catch-all
    .replace(/^\[\.\.\.(.+)\]$/, ":$1*")         // catch-all
    .replace(/^\[(.+)\]$/, ":$1")                // dynamic
    .replace(/^\((.+)\)$/, "")                    // route group: no URL segment
    .replace(/\.(tsx?|jsx?|vue|svelte|astro|html?)$/, "");
}

function isPage(name, framework) {
  switch (framework) {
    case "next": return /^page\.(tsx?|jsx?)$/.test(name);
    case "sveltekit": return /^\+page\.(svelte|tsx?|jsx?)$/.test(name);
    case "nuxt": return /\.vue$/.test(name);
    case "astro": return /\.astro$/.test(name);
    case "vite":
    case "unknown": return /^(index|page|\+page|404)\.(html?|tsx?|jsx?|vue|svelte|astro)$/.test(name);
    default: return false;
  }
}

function walk(dir, base, framework, routes) {
  try {
    const items = readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      if (item.name.startsWith(".") || ["node_modules", ".next", ".svelte-kit", ".nuxt", "dist", "build"].includes(item.name)) continue;
      const full = join(dir, item.name);
      const segment = normalizeSegment(item.name);
      const childBase = segment ? `${base}/${segment}` : base;
      if (item.isDirectory()) {
        walk(full, childBase, framework, routes);
      } else if (isPage(item.name, framework)) {
        // The page file itself is not a URL segment — its directory is the route.
        routes.push(base || "/");
      }
    }
  } catch {
    // Unreadable directory — skip.
  }
}

const AUTH_PATHS = [
  "src/server/auth", "src/app/api/auth", "pages/api/auth", "src/routes/auth",
  "src/auth", "server/auth", "auth", "src/lib/auth", "lib/auth",
];

const AUTH_ROOT_FILES = ["auth.ts", "auth.js", "auth.mjs", "middleware.ts", "middleware.js"];

export function findAuthDir(projectRoot) {
  for (const p of AUTH_PATHS) {
    if (existsSync(join(projectRoot, p))) return p;
  }
  for (const f of AUTH_ROOT_FILES) {
    if (existsSync(join(projectRoot, f))) return f;
    if (existsSync(join(projectRoot, "src", f))) return join("src", f);
  }
  return null;
}

export function hasMiddleware(projectRoot) {
  return AUTH_ROOT_FILES.filter((f) => f.startsWith("middleware"))
    .some((f) => existsSync(join(projectRoot, f)) || existsSync(join(projectRoot, "src", f)));
}
