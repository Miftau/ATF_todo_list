import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { aiParseNaturalLanguageTasks } from "@/lib/ai/groq";

const schema = z.object({
  input: z.string().min(2).max(2000),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { input } = schema.parse(body);
    const result = await aiParseNaturalLanguageTasks(input);
    return NextResponse.json(result);
  } catch (err) {
    const raw = err instanceof Error ? err.message : "AI parsing failed.";
    const friendly = raw.includes("429")
      ? "Groq free-tier rate limit reached. Please wait a few seconds or add the task manually."
      : raw;
    return NextResponse.json({ error: friendly }, { status: 500 });
  }
}
