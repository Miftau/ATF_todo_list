import { randomBytes } from "node:crypto";
import { createNeonAuth } from "@neon/auth/next/server";

const ephemeralSecret = randomBytes(32).toString("hex");

export function isNeonAuthConfigured(): boolean {
  const url = process.env.NEON_AUTH_BASE_URL?.trim();
  if (!url) return false;
  if (url.includes("ep-example") || url.includes("ep-placeholder")) return false;
  return url.startsWith("https://") || url.startsWith("http://");
}

export function getEffectiveCookieSecret(): string {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET?.trim();
  if (secret && secret.length >= 32 && !secret.startsWith("replace-with-")) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Set NEON_AUTH_COOKIE_SECRET to a random secret of at least 32 characters.");
  }
  return ephemeralSecret;
}

let auth: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (!auth) {
    auth = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!.trim(),
      cookies: { secret: getEffectiveCookieSecret(), sessionDataTtl: 300 },
      logLevel: "warn",
    });
  }
  return auth;
}
