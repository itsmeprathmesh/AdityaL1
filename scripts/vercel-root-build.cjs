const { cpSync, existsSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");

const root = process.cwd();
const frontendDir = join(root, "frontend");
function run(args, cwd) {
  const command = process.platform === "win32" ? "cmd.exe" : "npm";
  const commandArgs = process.platform === "win32" ? ["/c", "npm", ...args] : args;
  const result = spawnSync(command, commandArgs, {
    cwd,
    stdio: "inherit",
    shell: false
  });

  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (!existsSync(join(frontendDir, "package.json"))) {
  console.error("Expected frontend/package.json but it was not found.");
  process.exit(1);
}

run(["ci"], frontendDir);
run(["run", "build"], frontendDir);

const source = join(frontendDir, ".next");
const destination = join(root, ".next");

if (!existsSync(source)) {
  console.error("Expected frontend/.next after build but it was not found.");
  process.exit(1);
}

rmSync(destination, { recursive: true, force: true });
cpSync(source, destination, { recursive: true });
