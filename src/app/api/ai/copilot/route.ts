import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { listUserTasks } from "@/lib/db/repository";
import { aiCopilotChat } from "@/lib/ai/groq";

const schema = z.object({
  message: z.string().min(1).max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1500),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { message, history } = schema.parse(body);
    const allTasks = await listUserTasks(user.id);
    const openTasks = allTasks.filter((t) => !t.completed);
    const result = await aiCopilotChat({ message, history, openTasks });
    return NextResponse.json(result);
  } catch (err) {
    const raw = err instanceof Error ? err.message : "AI Copilot request failed.";
    const friendly = raw.includes("429")
      ? "Groq free-tier rate limit reached. Please pause a few seconds before sending another message."
      : raw;
    return NextResponse.json({ error: friendly }, { status: 500 });
  }
}
