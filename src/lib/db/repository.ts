import { randomUUID } from "crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { ensureDatabaseSchema, getDb, isDatabaseConfigured } from "./index";
import { listShares, subtasks, taskLists, tasks, userPreferences } from "./schema";
import { buildDemoSeedData } from "./demo-seed";
import type {
  AiMode,
  Priority,
  Subtask,
  Task,
  TaskList,
  UserPreferences,
} from "../types";

interface MemoryStore {
  preferences: Map<string, UserPreferences>;
  lists: Map<string, TaskList[]>;
  tasks: Map<string, Task[]>;
}

declare global {
  // eslint-disable-next-line no-var
  var __atfMemoryStore: MemoryStore | undefined;
}

function getMemoryStore(userId: string): MemoryStore {
  if (!userId.startsWith("demo_")) {
    throw new Error("Configure DATABASE_URL to store registered users’ lists.");
  }
  if (!globalThis.__atfMemoryStore) {
    globalThis.__atfMemoryStore = {
      preferences: new Map(),
      lists: new Map(),
      tasks: new Map(),
    };
  }
  return globalThis.__atfMemoryStore;
}

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    return (
      store.preferences.get(userId) ?? {
        userId,
        aiMode: "partial",
        dailyFocusGoalMinutes: 180,
      }
    );
  }

  await ensureDatabaseSchema();
  const db = getDb();
  const rows = await db
    .select({
      userId: userPreferences.userId,
      aiMode: userPreferences.aiMode,
      dailyFocusGoalMinutes: userPreferences.dailyFocusGoalMinutes,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  if (rows.length === 0) {
    return { userId, aiMode: "partial", dailyFocusGoalMinutes: 180 };
  }

  return {
    userId: rows[0].userId,
    aiMode: (rows[0].aiMode as AiMode) || "partial",
    dailyFocusGoalMinutes: rows[0].dailyFocusGoalMinutes,
  };
}

export async function upsertUserPreferences(
  userId: string,
  updates: { aiMode?: AiMode; dailyFocusGoalMinutes?: number }
): Promise<UserPreferences> {
  const current = await getUserPreferences(userId);
  const next: UserPreferences = {
    userId,
    aiMode: updates.aiMode ?? current.aiMode,
    dailyFocusGoalMinutes: updates.dailyFocusGoalMinutes ?? current.dailyFocusGoalMinutes,
  };

  if (!isDatabaseConfigured()) {
    getMemoryStore(userId).preferences.set(userId, next);
    return next;
  }

  await ensureDatabaseSchema();
  const db = getDb();
  await db
    .insert(userPreferences)
    .values({
      userId,
      aiMode: next.aiMode,
      dailyFocusGoalMinutes: next.dailyFocusGoalMinutes,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: {
        aiMode: next.aiMode,
        dailyFocusGoalMinutes: next.dailyFocusGoalMinutes,
        updatedAt: new Date(),
      },
    });

  return next;
}

export async function listUserTaskLists(userId: string): Promise<TaskList[]> {
  if (!isDatabaseConfigured()) {
    return getMemoryStore(userId).lists.get(userId) ?? [];
  }

  await ensureDatabaseSchema();
  const db = getDb();
  const rows = await db
    .select({
      id: taskLists.id,
      userId: taskLists.userId,
      name: taskLists.name,
      color: taskLists.color,
      icon: taskLists.icon,
      position: taskLists.position,
      taskOrder: taskLists.taskOrder,
    })
    .from(taskLists)
    .where(eq(taskLists.userId, userId))
    .orderBy(asc(taskLists.position), asc(taskLists.createdAt));

  return rows;
}

export async function createTaskList(
  userId: string,
  input: { name: string; color?: string; icon?: string }
): Promise<TaskList> {
  const currentLists = await listUserTaskLists(userId);
  const newList: TaskList = {
    id: randomUUID(),
    userId,
    name: input.name.trim(),
    color: input.color || "#C85A32",
    icon: input.icon || "folder",
    position: currentLists.length,
  };

  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    store.lists.set(userId, [...currentLists, newList]);
    return newList;
  }

  await ensureDatabaseSchema();
  const db = getDb();
  await db.insert(taskLists).values(newList);
  return newList;
}

export async function updateTaskList(userId: string, listId: string, changes: { name?: string; taskOrder?: string[] }) {
  if (!isDatabaseConfigured()) {
    const lists = getMemoryStore(userId).lists.get(userId) ?? [];
    const index = lists.findIndex(list => list.id === listId);
    if (index < 0) return null;
    lists[index] = { ...lists[index], ...changes };
    return lists[index];
  }
  await ensureDatabaseSchema();
  const [list] = await getDb().update(taskLists).set(changes)
    .where(and(eq(taskLists.userId, userId), eq(taskLists.id, listId))).returning();
  return list ?? null;
}

export async function shareTaskList(userId: string, listId: string, email: string) {
  await ensureDatabaseSchema();
  const db = getDb();
  const [owned] = await db.select({ id: taskLists.id }).from(taskLists)
    .where(and(eq(taskLists.id, listId), eq(taskLists.userId, userId)));
  if (!owned) return false;
  await db.insert(listShares).values({ listId, email }).onConflictDoNothing();
  return true;
}

export async function getSharedLists(email: string) {
  if (!isDatabaseConfigured()) return [];
  await ensureDatabaseSchema();
  return getDb().select({ id: taskLists.id, name: taskLists.name }).from(listShares)
    .innerJoin(taskLists, eq(taskLists.id, listShares.listId))
    .where(eq(listShares.email, email.toLowerCase())).orderBy(asc(taskLists.name));
}

export async function getSharedItems(email: string, listId: string) {
  await ensureDatabaseSchema();
  return getDb().select({ id: tasks.id, title: tasks.title, completed: tasks.completed, dueDate: tasks.dueDate })
    .from(listShares).innerJoin(taskLists, eq(listShares.listId, taskLists.id))
    .innerJoin(tasks, and(eq(tasks.listId, taskLists.id), eq(tasks.userId, taskLists.userId)))
    .where(and(eq(listShares.email, email.toLowerCase()), eq(listShares.listId, listId)))
    .orderBy(asc(tasks.completed), desc(tasks.createdAt));
}

export async function clearCompleted(userId: string, listId: string) {
  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    const items = store.tasks.get(userId) ?? [];
    store.tasks.set(userId, items.filter(t => !(t.listId === listId && t.completed)));
    return items.filter(t => t.listId === listId && t.completed).map(t => t.id);
  }
  await ensureDatabaseSchema();
  const removed = await getDb().delete(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.listId, listId), eq(tasks.completed, true)))
    .returning({ id: tasks.id });
  return removed.map(t => t.id);
}

export async function deleteTaskList(userId: string, listId: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    const lists = store.lists.get(userId) ?? [];
    store.lists.set(
      userId,
      lists.filter((l) => l.id !== listId)
    );
    const userTasks = store.tasks.get(userId) ?? [];
    store.tasks.set(
      userId,
      userTasks.map((t) => (t.listId === listId ? { ...t, listId: null } : t))
    );
    return true;
  }

  await ensureDatabaseSchema();
  const db = getDb();
  await db
    .update(tasks)
    .set({ listId: null, updatedAt: new Date() })
    .where(and(eq(tasks.userId, userId), eq(tasks.listId, listId)));
  await db
    .delete(taskLists)
    .where(and(eq(taskLists.id, listId), eq(taskLists.userId, userId)));
  return true;
}

export async function listUserTasks(userId: string): Promise<Task[]> {
  if (!isDatabaseConfigured()) {
    return getMemoryStore(userId).tasks.get(userId) ?? [];
  }

  await ensureDatabaseSchema();
  const db = getDb();

  // Select explicit columns (egress optimization best practice)
  const [taskRows, subtaskRows] = await Promise.all([
    db
      .select({
        id: tasks.id,
        userId: tasks.userId,
        listId: tasks.listId,
        title: tasks.title,
        description: tasks.description,
        priority: tasks.priority,
        completed: tasks.completed,
        pinnedToday: tasks.pinnedToday,
        dueDate: tasks.dueDate,
        estimatedMinutes: tasks.estimatedMinutes,
        tags: tasks.tags,
        aiGenerated: tasks.aiGenerated,
        createdAt: tasks.createdAt,
        updatedAt: tasks.updatedAt,
      })
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(asc(tasks.completed), desc(tasks.pinnedToday), desc(tasks.createdAt)),
    db
      .select({
        id: subtasks.id,
        taskId: subtasks.taskId,
        title: subtasks.title,
        completed: subtasks.completed,
        position: subtasks.position,
      })
      .from(subtasks)
      .where(eq(subtasks.userId, userId))
      .orderBy(asc(subtasks.position)),
  ]);

  const subtasksByTask = new Map<string, Subtask[]>();
  for (const st of subtaskRows) {
    const arr = subtasksByTask.get(st.taskId) ?? [];
    arr.push(st);
    subtasksByTask.set(st.taskId, arr);
  }

  return taskRows.map((row) => ({
    id: row.id,
    userId: row.userId,
    listId: row.listId,
    title: row.title,
    description: row.description,
    priority: (row.priority as Priority) || "medium",
    completed: row.completed,
    pinnedToday: row.pinnedToday,
    dueDate: row.dueDate,
    estimatedMinutes: row.estimatedMinutes,
    tags: Array.isArray(row.tags) ? row.tags : [],
    aiGenerated: row.aiGenerated,
    subtasks: subtasksByTask.get(row.id) ?? [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export interface CreateTaskInput {
  listId?: string | null;
  title: string;
  description?: string;
  priority?: Priority;
  pinnedToday?: boolean;
  dueDate?: string | null;
  estimatedMinutes?: number | null;
  tags?: string[];
  aiGenerated?: boolean;
  subtasks?: Array<{ title: string; completed?: boolean }>;
}

async function requireOwnedList(userId: string, listId: string) {
  if (!(await listUserTaskLists(userId)).some(list => list.id === listId)) {
    throw new Error("Collection not found.");
  }
}

export async function createTask(userId: string, input: CreateTaskInput): Promise<Task> {
  if (input.listId != null) await requireOwnedList(userId, input.listId);
  const now = new Date();
  const taskId = randomUUID();
  const cleanSubtasks: Subtask[] = (input.subtasks ?? [])
    .filter((s) => s.title.trim().length > 0)
    .map((s, idx) => ({
      id: randomUUID(),
      taskId,
      title: s.title.trim(),
      completed: Boolean(s.completed),
      position: idx,
    }));

  const newTask: Task = {
    id: taskId,
    userId,
    listId: input.listId ?? null,
    title: input.title.trim(),
    description: (input.description ?? "").trim(),
    priority: input.priority ?? "medium",
    completed: false,
    pinnedToday: Boolean(input.pinnedToday),
    dueDate: input.dueDate || null,
    estimatedMinutes: input.estimatedMinutes ?? null,
    tags: (input.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean),
    aiGenerated: Boolean(input.aiGenerated),
    subtasks: cleanSubtasks,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    const existing = store.tasks.get(userId) ?? [];
    store.tasks.set(userId, [newTask, ...existing]);
    return newTask;
  }

  await ensureDatabaseSchema();
  const db = getDb();
  await db.insert(tasks).values({
    id: newTask.id,
    userId: newTask.userId,
    listId: newTask.listId,
    title: newTask.title,
    description: newTask.description,
    priority: newTask.priority,
    completed: newTask.completed,
    pinnedToday: newTask.pinnedToday,
    dueDate: newTask.dueDate,
    estimatedMinutes: newTask.estimatedMinutes,
    tags: newTask.tags,
    aiGenerated: newTask.aiGenerated,
    createdAt: now,
    updatedAt: now,
  });

  if (cleanSubtasks.length > 0) {
    await db.insert(subtasks).values(
      cleanSubtasks.map((st) => ({
        id: st.id,
        taskId: st.taskId,
        userId,
        title: st.title,
        completed: st.completed,
        position: st.position,
      }))
    );
  }

  return newTask;
}

export interface UpdateTaskInput {
  listId?: string | null;
  title?: string;
  description?: string;
  priority?: Priority;
  completed?: boolean;
  pinnedToday?: boolean;
  dueDate?: string | null;
  estimatedMinutes?: number | null;
  tags?: string[];
  subtasks?: Array<{ id?: string; title: string; completed: boolean }>;
}

export async function updateTask(
  userId: string,
  taskId: string,
  updates: UpdateTaskInput
): Promise<Task | null> {
  if (updates.listId != null) await requireOwnedList(userId, updates.listId);
  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    const list = store.tasks.get(userId) ?? [];
    const idx = list.findIndex((t) => t.id === taskId);
    if (idx === -1) return null;

    const current = list[idx];
    const nextSubtasks: Subtask[] = updates.subtasks
      ? updates.subtasks
          .filter((s) => s.title.trim().length > 0)
          .map((s, i) => ({
            id: s.id || randomUUID(),
            taskId,
            title: s.title.trim(),
            completed: Boolean(s.completed),
            position: i,
          }))
      : current.subtasks;

    const updated: Task = {
      ...current,
      listId: updates.listId !== undefined ? updates.listId : current.listId,
      title: updates.title !== undefined ? updates.title.trim() : current.title,
      description:
        updates.description !== undefined ? updates.description.trim() : current.description,
      priority: updates.priority ?? current.priority,
      completed: updates.completed !== undefined ? updates.completed : current.completed,
      pinnedToday:
        updates.pinnedToday !== undefined ? updates.pinnedToday : current.pinnedToday,
      dueDate: updates.dueDate !== undefined ? updates.dueDate : current.dueDate,
      estimatedMinutes:
        updates.estimatedMinutes !== undefined
          ? updates.estimatedMinutes
          : current.estimatedMinutes,
      tags:
        updates.tags !== undefined
          ? updates.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
          : current.tags,
      subtasks: nextSubtasks,
      updatedAt: new Date().toISOString(),
    };

    const nextList = [...list];
    nextList[idx] = updated;
    store.tasks.set(userId, nextList);
    return updated;
  }

  await ensureDatabaseSchema();
  const db = getDb();

  const existing = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .limit(1);

  if (existing.length === 0) return null;

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (updates.listId !== undefined) patch.listId = updates.listId;
  if (updates.title !== undefined) patch.title = updates.title.trim();
  if (updates.description !== undefined) patch.description = updates.description.trim();
  if (updates.priority !== undefined) patch.priority = updates.priority;
  if (updates.completed !== undefined) patch.completed = updates.completed;
  if (updates.pinnedToday !== undefined) patch.pinnedToday = updates.pinnedToday;
  if (updates.dueDate !== undefined) patch.dueDate = updates.dueDate;
  if (updates.estimatedMinutes !== undefined)
    patch.estimatedMinutes = updates.estimatedMinutes;
  if (updates.tags !== undefined) {
    patch.tags = updates.tags.map((t) => t.trim().toLowerCase()).filter(Boolean);
  }

  await db
    .update(tasks)
    .set(patch)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));

  if (updates.subtasks !== undefined) {
    await db
      .delete(subtasks)
      .where(and(eq(subtasks.taskId, taskId), eq(subtasks.userId, userId)));

    const cleanSubtasks = updates.subtasks
      .filter((s) => s.title.trim().length > 0)
      .map((s, idx) => ({
        id: s.id || randomUUID(),
        taskId,
        userId,
        title: s.title.trim(),
        completed: Boolean(s.completed),
        position: idx,
      }));

    if (cleanSubtasks.length > 0) {
      await db.insert(subtasks).values(cleanSubtasks);
    }
  }

  const all = await listUserTasks(userId);
  return all.find((t) => t.id === taskId) ?? null;
}

export async function deleteTask(userId: string, taskId: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    const list = store.tasks.get(userId) ?? [];
    store.tasks.set(
      userId,
      list.filter((t) => t.id !== taskId)
    );
    return true;
  }

  await ensureDatabaseSchema();
  const db = getDb();
  await db.delete(tasks).where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));
  return true;
}

/**
 * Seeds or resets an isolated Demo Workspace with realistic tasks, subtasks, and lists.
 */
export async function seedDemoWorkspace(userId: string, reset = false): Promise<void> {
  const seed = buildDemoSeedData();

  if (!isDatabaseConfigured()) {
    const store = getMemoryStore(userId);
    if (!reset && (store.tasks.get(userId)?.length ?? 0) > 0) return;

    const listMap = new Map<string, string>();
    const createdLists: TaskList[] = seed.lists.map((l, idx) => {
      const id = randomUUID();
      listMap.set(l.slug, id);
      return { id, userId, name: l.name, color: l.color, icon: l.icon, position: idx };
    });
    store.lists.set(userId, createdLists);

    const nowIso = new Date().toISOString();
    const createdTasks: Task[] = seed.tasks.map((t) => {
      const taskId = randomUUID();
      return {
        id: taskId,
        userId,
        listId: listMap.get(t.listSlug) ?? null,
        title: t.title,
        description: t.description,
        priority: t.priority,
        completed: t.completed,
        pinnedToday: t.pinnedToday,
        dueDate: t.dueDate,
        estimatedMinutes: t.estimatedMinutes,
        tags: t.tags,
        aiGenerated: false,
        subtasks: t.subtasks.map((st, idx) => ({
          id: randomUUID(),
          taskId,
          title: st.title,
          completed: st.completed,
          position: idx,
        })),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });
    store.tasks.set(userId, createdTasks);
    return;
  }

  await ensureDatabaseSchema();
  const db = getDb();

  if (reset) {
    await db.delete(tasks).where(eq(tasks.userId, userId));
    await db.delete(taskLists).where(eq(taskLists.userId, userId));
  } else {
    const existing = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .limit(1);
    if (existing.length > 0) return;
  }

  const listMap = new Map<string, string>();
  const listValues = seed.lists.map((l, idx) => {
    const id = randomUUID();
    listMap.set(l.slug, id);
    return {
      id,
      userId,
      name: l.name,
      color: l.color,
      icon: l.icon,
      position: idx,
    };
  });
  await db.insert(taskLists).values(listValues);

  const now = new Date();
  const taskValues: Array<typeof tasks.$inferInsert> = [];
  const subtaskValues: Array<typeof subtasks.$inferInsert> = [];

  for (const t of seed.tasks) {
    const taskId = randomUUID();
    taskValues.push({
      id: taskId,
      userId,
      listId: listMap.get(t.listSlug) ?? null,
      title: t.title,
      description: t.description,
      priority: t.priority,
      completed: t.completed,
      pinnedToday: t.pinnedToday,
      dueDate: t.dueDate,
      estimatedMinutes: t.estimatedMinutes,
      tags: t.tags,
      aiGenerated: false,
      createdAt: now,
      updatedAt: now,
    });

    t.subtasks.forEach((st, idx) => {
      subtaskValues.push({
        id: randomUUID(),
        taskId,
        userId,
        title: st.title,
        completed: st.completed,
        position: idx,
      });
    });
  }

  if (taskValues.length > 0) await db.insert(tasks).values(taskValues);
  if (subtaskValues.length > 0) await db.insert(subtasks).values(subtaskValues);
}
