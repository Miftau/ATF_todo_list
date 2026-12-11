import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { getEffectiveCookieSecret } from "./server";

export const DEMO_COOKIE_NAME = "atf_demo_session";
const DEMO_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface DemoSessionPayload {
  userId: string;
  name: string;
  email: string;
  exp: number;
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getEffectiveCookieSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createDemoSessionToken(customName?: string): {
  token: string;
  payload: DemoSessionPayload;
} {
  const sessionId = randomUUID();
  const payload: DemoSessionPayload = {
    userId: `demo_${sessionId}`,
    name: customName?.trim() || "Guest Explorer",
    email: `demo-${sessionId}@progressflow.demo`,
    exp: Math.floor(Date.now() / 1000) + DEMO_TTL_SECONDS,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return {
    token: `${encoded}.${sig}`,
    payload,
  };
}

export function verifyDemoSessionToken(token: string | undefined): DemoSessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  const expectedSig = signPayload(encoded);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as DemoSessionPayload;

    if (!decoded.userId?.startsWith("demo_") || !Number.isFinite(decoded.exp)) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function getDemoSessionFromCookies(): Promise<DemoSessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEMO_COOKIE_NAME)?.value;
  return verifyDemoSessionToken(raw);
}

export function getDemoCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_COOKIES !== "true",
    path: "/",
    maxAge: DEMO_TTL_SECONDS,
  };
}
