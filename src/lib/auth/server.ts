import { createNeonAuth } from "@neon/auth/next/server";

const BUILD_FALLBACK_AUTH_URL =
  "https://ep-placeholder.neonauth.us-east-2.aws.neon.tech/neondb/auth";
const BUILD_FALLBACK_SECRET =
  "atelier-flow-dev-fallback-cookie-secret-minimum-32-chars";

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
  return BUILD_FALLBACK_SECRET;
}

export const auth = createNeonAuth({
  baseUrl: isNeonAuthConfigured()
    ? process.env.NEON_AUTH_BASE_URL!.trim()
    : BUILD_FALLBACK_AUTH_URL,
  cookies: {
    secret: getEffectiveCookieSecret(),
    sessionDataTtl: 300,
  },
  logLevel: "warn",
});
