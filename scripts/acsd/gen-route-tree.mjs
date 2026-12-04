// ACSD - regenerate src/routeTree.gen.ts without a full build. The sync
// workflow runs this when an upstream merge clashes only on that file.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";

const require = createRequire(import.meta.url);
const pluginDir = dirname(
  require.resolve("@tanstack/react-start/package.json"),
);
const startRequire = createRequire(`${pluginDir}/package.json`);
const routerPluginRequire = createRequire(
  startRequire.resolve("@tanstack/router-plugin/package.json"),
);
const { Generator, getConfig } = await import(
  routerPluginRequire.resolve("@tanstack/router-generator")
);
const root = process.cwd();
const config = getConfig(
  {
    routesDirectory: "./src/routes",
    generatedRouteTree: "./src/routeTree.gen.ts",
  },
  root,
);
await new Generator({ config, root }).run();

// The Start vite plugin appends this block; the bare generator doesn't.
const file = "src/routeTree.gen.ts";
const startRegister = `
import type { getRouter } from './router.tsx'
import type { startInstance } from './start.ts'
declare module '@tanstack/react-start' {
  interface Register {
    ssr: true
    router: Awaited<ReturnType<typeof getRouter>>
    config: Awaited<ReturnType<typeof startInstance.getOptions>>
  }
}
`;
const generated = readFileSync(file, "utf8");
if (!generated.includes("declare module '@tanstack/react-start'"))
  writeFileSync(file, generated + startRegister);
console.log("routeTree.gen.ts regenerated");
