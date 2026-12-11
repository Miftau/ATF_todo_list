import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { z } from "zod";
import { clearCompleted, shareTaskList, updateTaskList, deleteTaskList } from "@/lib/db/repository";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: Request, ctx: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  await deleteTaskList(user.id, id);
  return NextResponse.json({ ok: true });
}

const listChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rename"), name: z.string().trim().min(1).max(60) }),
  z.object({ action: z.literal("order"), taskOrder: z.array(z.string().uuid()) }),
  z.object({ action: z.literal("share"), email: z.email().toLowerCase() }),
  z.object({ action: z.literal("clear-completed") }),
]);

export async function PATCH(request: Request, ctx: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = listChange.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid collection details." }, { status: 400 });
  const change = parsed.data;
  if (change.action === "clear-completed") {
    return NextResponse.json({ removed: await clearCompleted(user.id, id) });
  }
  if (change.action === "share") {
    if (user.isDemo) return NextResponse.json({ error: "Sign in to share a collection." }, { status: 403 });
    if (await shareTaskList(user.id, id, change.email)) return NextResponse.json({ ok: true });
  } else {
    const list = await updateTaskList(user.id, id, change.action === "rename"
      ? { name: change.name } : { taskOrder: [...new Set(change.taskOrder)] });
    if (list) return NextResponse.json({ list });
  }
  return NextResponse.json({ error: "Collection not found." }, { status: 404 });
}
