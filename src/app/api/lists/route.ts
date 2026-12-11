import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { createTaskList, listUserTaskLists } from "@/lib/db/repository";

const createListSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().max(24).optional(),
  icon: z.string().max(24).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const lists = await listUserTaskLists(user.id);
  return NextResponse.json({ lists });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createListSchema.parse(body);
    const list = await createTaskList(user.id, parsed);
    return NextResponse.json({ list }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid list data.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
