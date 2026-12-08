import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createDemoSessionToken,
  DEMO_COOKIE_NAME,
  getDemoCookieOptions,
  getDemoSessionFromCookies,
} from "@/lib/auth/demo-session";
import { seedDemoWorkspace } from "@/lib/db/repository";

export async function POST(request: Request) {
  try {
    let customName: string | undefined;
    try {
      const body = (await request.json()) as { name?: string };
      customName = body?.name;
    } catch {
      // Optional JSON body
    }

    // Reuse an existing active demo session if present so reloads don't lose work
    const existing = await getDemoSessionFromCookies();
    if (existing) {
      await seedDemoWorkspace(existing.userId, false);
      return NextResponse.json({
        user: {
          id: existing.userId,
          name: existing.name,
          email: existing.email,
          isDemo: true,
        },
      });
    }

    const { token, payload } = createDemoSessionToken(customName);
    await seedDemoWorkspace(payload.userId, false);

    const cookieStore = await cookies();
    cookieStore.set(DEMO_COOKIE_NAME, token, getDemoCookieOptions());

    return NextResponse.json({
      user: {
        id: payload.userId,
        name: payload.name,
        email: payload.email,
        isDemo: true,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initialize demo workspace.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT() {
  const demo = await getDemoSessionFromCookies();
  if (!demo) {
    return NextResponse.json({ error: "No active demo session." }, { status: 401 });
  }

  await seedDemoWorkspace(demo.userId, true);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_COOKIE_NAME);
  return NextResponse.json({ ok: true });
}
