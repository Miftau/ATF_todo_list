import { getAuth, isNeonAuthConfigured } from "./server";
import { getDemoSessionFromCookies } from "./demo-session";
import type { UserIdentity } from "../types";

/**
 * Resolves the active authenticated user from either:
 * 1. Neon Managed Better Auth (`@neon/auth` session cookie)
 * 2. Signed isolated Demo Workspace session (`atf_demo_session` HttpOnly cookie)
 */
export async function getSessionUser(): Promise<UserIdentity | null> {
  if (isNeonAuthConfigured()) {
    try {
      const { data: session } = await getAuth().getSession();
      if (session?.user?.id) {
        if (session.user.emailVerified !== true) return null;
        return {
          id: session.user.id,
          email: session.user.email || "",
          name: session.user.name || session.user.email?.split("@")[0] || "Member",
          isDemo: false,
          emailVerified: Boolean(session.user.emailVerified),
        };
      }
    } catch {
      // Fall through to demo session check if Neon Auth session is absent or unreachable
    }
  }

  const demo = await getDemoSessionFromCookies();
  if (demo) {
    return {
      id: demo.userId,
      email: demo.email,
      name: demo.name,
      isDemo: true,
      emailVerified: true,
    };
  }

  return null;
}
