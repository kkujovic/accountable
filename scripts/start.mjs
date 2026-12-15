// npm start (R5): builds the frontend, then runs one server on port 8000 that serves both the
// API and the built app, as on Render. The backend reads .env itself.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const shell = process.platform === "win32";

const build = spawnSync("npm", ["-w", "frontend", "run", "build"], {
  cwd: repoRoot,
  stdio: "inherit",
  shell,
});
if (build.status !== 0) process.exit(build.status ?? 1);

console.log("\nAccountable is at http://localhost:8000\n");
const server = spawn("uv", ["run", "uvicorn", "accountable.main:app", "--port", "8000"], {
  cwd: repoRoot,
  stdio: "inherit",
  shell,
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
