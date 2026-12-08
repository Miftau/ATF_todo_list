import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { listUserTasks } from "@/lib/db/repository";
import { aiPlanDay } from "@/lib/ai/groq";

const schema = z.object({
  availableMinutes: z.number().int().min(30).max(720).optional().default(180),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let availableMinutes = 180;
    try {
      const body = await request.json();
      availableMinutes = schema.parse(body).availableMinutes;
    } catch {
      // default 180m
    }

    const allTasks = await listUserTasks(user.id);
    const openTasks = allTasks.filter((t) => !t.completed);
    if (openTasks.length === 0) {
      return NextResponse.json(
        { error: "Add at least one open task before planning your day." },
        { status: 400 }
      );
    }

    const result = await aiPlanDay(openTasks, availableMinutes);
    return NextResponse.json(result);
  } catch (err) {
    const raw = err instanceof Error ? err.message : "AI daily planner failed.";
    const friendly = raw.includes("429")
      ? "Groq free-tier rate limit reached. Please try again in a few seconds."
      : raw;
    return NextResponse.json({ error: friendly }, { status: 500 });
  }
}
