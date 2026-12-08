import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { upsertUserPreferences } from "@/lib/db/repository";

const updatePrefsSchema = z.object({
  aiMode: z.enum(["off", "partial", "full"]).optional(),
  dailyFocusGoalMinutes: z.number().int().min(30).max(720).optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updatePrefsSchema.parse(body);
    const preferences = await upsertUserPreferences(user.id, parsed);
    return NextResponse.json({ preferences });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid preferences payload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
