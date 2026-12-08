import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import {
  createTask,
  getUserPreferences,
  listUserTaskLists,
  listUserTasks,
} from "@/lib/db/repository";

const singleTaskSchema = z.object({
  listId: z.string().nullable().optional(),
  title: z.string().min(1).max(280),
  description: z.string().max(4000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  pinnedToday: z.boolean().optional(),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.number().int().min(1).max(720).nullable().optional(),
  tags: z.array(z.string().max(32)).max(12).optional(),
  aiGenerated: z.boolean().optional(),
  subtasks: z
    .array(
      z.object({
        title: z.string().min(1).max(240),
        completed: z.boolean().optional(),
      })
    )
    .max(25)
    .optional(),
});

const batchOrSingleSchema = z.union([
  singleTaskSchema,
  z.object({
    tasks: z.array(singleTaskSchema).min(1).max(12),
  }),
]);

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [tasks, lists, preferences] = await Promise.all([
    listUserTasks(user.id),
    listUserTaskLists(user.id),
    getUserPreferences(user.id),
  ]);

  return NextResponse.json({ tasks, lists, preferences });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = batchOrSingleSchema.parse(body);

    if ("tasks" in parsed) {
      const created = [];
      for (const item of parsed.tasks) {
        created.push(await createTask(user.id, item));
      }
      return NextResponse.json({ tasks: created }, { status: 201 });
    }

    const task = await createTask(user.id, parsed);
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid task payload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
