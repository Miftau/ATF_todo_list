import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { deleteTask, updateTask } from "@/lib/db/repository";

const updateTaskSchema = z.object({
  listId: z.string().nullable().optional(),
  title: z.string().min(1).max(280).optional(),
  description: z.string().max(4000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  completed: z.boolean().optional(),
  pinnedToday: z.boolean().optional(),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.number().int().min(1).max(720).nullable().optional(),
  tags: z.array(z.string().max(32)).max(12).optional(),
  subtasks: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(1).max(240),
        completed: z.boolean(),
      })
    )
    .max(30)
    .optional(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, ctx: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = updateTaskSchema.parse(body);
    const updated = await updateTask(user.id, id, parsed);
    if (!updated) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }
    return NextResponse.json({ task: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update task.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_request: Request, ctx: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  await deleteTask(user.id, id);
  return NextResponse.json({ ok: true });
}
