import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { aiBreakdownTask } from "@/lib/ai/groq";

const schema = z.object({
  title: z.string().min(2).max(280),
  description: z.string().max(2000).optional(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = schema.parse(body);
    const result = await aiBreakdownTask(parsed);
    return NextResponse.json(result);
  } catch (err) {
    const raw = err instanceof Error ? err.message : "AI subtask breakdown failed.";
    const friendly = raw.includes("429")
      ? "Groq free-tier rate limit reached. Please wait a moment or add subtasks manually."
      : raw;
    return NextResponse.json({ error: friendly }, { status: 500 });
  }
}
