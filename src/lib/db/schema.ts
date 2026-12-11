import {
  pgTable,
  primaryKey,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const userPreferences = pgTable("atf_user_preferences", {
  userId: text("user_id").primaryKey(),
  aiMode: text("ai_mode").notNull().default("partial"), // "off" | "partial" | "full"
  dailyFocusGoalMinutes: integer("daily_focus_goal_minutes").notNull().default(180),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const taskLists = pgTable(
  "atf_task_lists",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    color: text("color").notNull().default("#C85A32"),
    taskOrder: jsonb("task_order").$type<string[]>().notNull().default([]),
    icon: text("icon").notNull().default("folder"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("atf_task_lists_user_idx").on(table.userId)]
);

export const tasks = pgTable(
  "atf_tasks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    listId: text("list_id"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    priority: text("priority").notNull().default("medium"), // "low" | "medium" | "high" | "urgent"
    completed: boolean("completed").notNull().default(false),
    pinnedToday: boolean("pinned_today").notNull().default(false),
    dueDate: text("due_date"), // YYYY-MM-DD
    estimatedMinutes: integer("estimated_minutes"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    aiGenerated: boolean("ai_generated").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("atf_tasks_user_idx").on(table.userId),
    index("atf_tasks_user_completed_idx").on(table.userId, table.completed),
  ]
);

export const subtasks = pgTable(
  "atf_subtasks",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    title: text("title").notNull(),
    completed: boolean("completed").notNull().default(false),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    index("atf_subtasks_task_idx").on(table.taskId),
    index("atf_subtasks_user_idx").on(table.userId),
  ]
);

export const listShares = pgTable("atf_list_shares", {
  listId: text("list_id").notNull().references(() => taskLists.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
}, table => [primaryKey({ columns: [table.listId, table.email] })]);
