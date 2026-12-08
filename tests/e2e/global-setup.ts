import { execSync } from "node:child_process";

/** Her koşuda demo verisini sıfırdan kurar (yalnızca sentetik veri). */
export default function globalSetup() {
  process.env.SEED_DEMO_PASSWORD ??= "E2eDemoSifre123!";
  execSync("npm run db:seed", { stdio: "inherit", env: process.env });
}
