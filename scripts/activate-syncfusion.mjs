import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

function readLocalEnvironment() {
  if (!existsSync(".env")) return new Map();

  const values = new Map();
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values.set(match[1], value);
  }
  return values;
}

const localEnvironment = readLocalEnvironment();
const license =
  process.env.SYNCFUSION_LICENSE ??
  localEnvironment.get("SYNCFUSION_LICENSE") ??
  // Temporary compatibility with an existing local .env. New setups should
  // use only the private SYNCFUSION_LICENSE name.
  localEnvironment.get("NEXT_PUBLIC_SYNCFUSION_LICENCE");

if (!license) {
  console.error(
    "SYNCFUSION_LICENSE is required to activate the scheduler dependency.",
  );
  process.exit(1);
}

const activation = spawnSync(
  process.execPath,
  ["node_modules/@syncfusion/ej2-base/bin/syncfusion-license.js", "activate"],
  {
    env: { ...process.env, SYNCFUSION_LICENSE: license },
    stdio: "inherit",
  },
);

process.exit(activation.status ?? 1);
