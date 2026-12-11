import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

const baseURL = "http://127.0.0.1:3181";

export default defineConfig({
  timeout: 90_000,
  expect: { timeout: 15_000 },
  globalSetup: "./tests/setup.ts",
  testDir: "./tests",
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
  webServer: {
    command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 3181",
    url: baseURL + "/api/health",
    timeout: 120_000,
    env: {
      NEXT_TEST_DIST_DIR: ".next-test",
      DATABASE_URL: "postgres://postgres@127.0.0.1:3183/postgres",
      NEON_AUTH_BASE_URL: "http://127.0.0.1:3178/auth",
      NEON_AUTH_COOKIE_SECRET: randomBytes(32).toString("hex"),
      GROQ_API_KEY: "",
    },
  },
});


