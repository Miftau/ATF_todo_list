import Groq from "groq-sdk";
import { z } from "zod";
import { offsetIsoDate, parseManualShorthand, todayIsoDate } from "../utils";
import type {
  CopilotProposal,
  DailyPlanSuggestion,
  DraftTaskSuggestion,
  Task,
} from "../types";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";

export function getGroqModel(): string {
  return process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
}

export function isGroqConfigured(): boolean {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return false;
  if (key === "gsk_your_groq_api_key_here" || key.startsWith("replace-")) return false;
  return key.length > 12;
}

function getGroqClient(): Groq {
  return new Groq({
    apiKey: process.env.GROQ_API_KEY!.trim(),
  });
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  // Strip optional markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Model response did not contain valid JSON.");
  }
}

const draftTaskSchema = z.object({
  title: z.string().min(1).max(240),
  description: z.string().optional().default(""),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
  dueDate: z.string().nullable().optional().default(null),
  estimatedMinutes: z.number().int().min(5).max(480).nullable().optional().default(null),
  tags: z.array(z.string()).optional().default([]),
  subtasks: z.array(z.string()).optional().default([]),
});

const parseResponseSchema = z.object({
  tasks: z.array(draftTaskSchema).min(1).max(10),
});

const breakdownResponseSchema = z.object({
  subtasks: z.array(z.string().min(1).max(200)).min(2).max(8),
  estimatedMinutes: z.number().int().min(5).max(480).nullable().optional().default(null),
  refinedDescription: z.string().optional().default(""),
});

const dailyPlanSchema = z.object({
  greeting: z.string().default("Here is a balanced, realistic plan for today."),
  rationale: z.string().default("Focused on urgent commitments while leaving breathing room."),
  topFocusTaskIds: z.array(z.string()).max(4).default([]),
  quickWinTaskIds: z.array(z.string()).max(5).default([]),
  deferTaskIds: z.array(z.string()).max(6).default([]),
  scheduleBlocks: z
    .array(
      z.object({
        timeLabel: z.string(),
        taskId: z.string().nullable().optional().default(null),
        title: z.string(),
        minutes: z.number().int().min(5).max(240).default(30),
        note: z.string().optional().default(""),
      })
    )
    .max(8)
    .default([]),
});

const copilotResponseSchema = z.object({
  reply: z.string().min(1),
  proposals: z
    .array(
      z.object({
        action: z.literal("create_task").default("create_task"),
        task: draftTaskSchema,
      })
    )
    .max(6)
    .optional()
    .default([]),
});

/**
 * 1. Natural-language smart capture -> returns previewable draft tasks
 *    so the user can accept all, pick partially, or edit before saving.
 */
export async function aiParseNaturalLanguageTasks(rawInput: string): Promise<{
  tasks: DraftTaskSuggestion[];
  provider: "groq" | "local-fallback";
  model: string;
  notice?: string;
}> {
  const today = todayIsoDate();
  const tomorrow = offsetIsoDate(1);

  if (!isGroqConfigured()) {
    // Clean deterministic fallback when GROQ_API_KEY isn't set yet
    const segments = rawInput
      .split(/\n|;|(?:\s+and\s+(?=[A-Z]|[a-z]{3,}\s))/g)
      .map((s) => s.trim())
      .filter((s) => s.length > 2)
      .slice(0, 6);

    const parsed: DraftTaskSuggestion[] = (segments.length > 0 ? segments : [rawInput]).map(
      (seg) => {
        const p = parseManualShorthand(seg);
        const lower = seg.toLowerCase();
        const inferredDue =
          p.dueDate ||
          (lower.includes("tomorrow")
            ? tomorrow
            : lower.includes("today") || lower.includes("tonight")
              ? today
              : null);
        const inferredPriority =
          p.priority ||
          (lower.includes("urgent") || lower.includes("asap")
            ? "urgent"
            : lower.includes("important") || lower.includes("deadline")
              ? "high"
              : "medium");

        return {
          title: p.title.charAt(0).toUpperCase() + p.title.slice(1),
          description: "",
          priority: inferredPriority,
          dueDate: inferredDue,
          estimatedMinutes: p.estimatedMinutes ?? 30,
          tags: p.tags,
          subtasks: [],
        };
      }
    );

    return {
      tasks: parsed,
      provider: "local-fallback",
      model: "deterministic-parser",
      notice:
        "GROQ_API_KEY is not set yet — used smart local parser. Add GROQ_API_KEY in .env.local to activate Groq GPT-OSS 120B.",
    };
  }

  const client = getGroqClient();
  const model = getGroqModel();

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.25,
    max_completion_tokens: 1800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a calm, precise human productivity editor. Today's date is ${today} (tomorrow is ${tomorrow}).
Extract 1 to 8 clear, actionable tasks from the user's freeform input.
Return STRICT JSON matching this exact shape:
{
  "tasks": [
    {
      "title": "Clear action-oriented task title",
      "description": "Brief helpful context if mentioned, otherwise empty string",
      "priority": "low" | "medium" | "high" | "urgent",
      "dueDate": "YYYY-MM-DD" | null,
      "estimatedMinutes": number (10-240) | null,
      "tags": ["lowercase-tag"],
      "subtasks": ["Optional concrete step if task is multi-part"]
    }
  ]
}`,
      },
      {
        role: "user",
        content: rawInput.slice(0, 2000),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content || "{}";
  const parsed = parseResponseSchema.parse(extractJsonObject(content));

  return {
    tasks: parsed.tasks.map((t) => ({
      ...t,
      dueDate: t.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) ? t.dueDate : null,
      tags: t.tags.map((tag) => tag.toLowerCase().replace(/[^a-z0-9_-]/g, "")).filter(Boolean),
    })),
    provider: "groq",
    model,
  };
}

/**
 * 2. 1-Click Task Breakdown -> returns suggested subtasks & estimate
 *    so the user can selectively check the subtasks they want.
 */
export async function aiBreakdownTask(input: {
  title: string;
  description?: string;
}): Promise<{
  subtasks: string[];
  estimatedMinutes: number | null;
  refinedDescription: string;
  provider: "groq" | "local-fallback";
  model: string;
  notice?: string;
}> {
  if (!isGroqConfigured()) {
    return {
      subtasks: [
        `Clarify the scope and desired outcome for "${input.title}"`,
        "Complete the core draft or primary action step",
        "Review details, polish edge cases, and mark complete",
      ],
      estimatedMinutes: 45,
      refinedDescription: input.description || "",
      provider: "local-fallback",
      model: "deterministic-parser",
      notice:
        "GROQ_API_KEY is not set yet — showing template steps. Add GROQ_API_KEY to activate Groq GPT-OSS 120B.",
    };
  }

  const client = getGroqClient();
  const model = getGroqModel();

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.3,
    max_completion_tokens: 1200,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Break the given task into 3 to 6 concrete, bite-sized, human-friendly subtasks that reduce procrastination.
Return STRICT JSON:
{
  "subtasks": ["Step 1...", "Step 2..."],
  "estimatedMinutes": 45,
  "refinedDescription": "One concise sentence clarifying what 'done' looks like"
}`,
      },
      {
        role: "user",
        content: `Task: ${input.title}\nNotes: ${input.description || "(none)"}`.slice(0, 1200),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content || "{}";
  const parsed = breakdownResponseSchema.parse(extractJsonObject(content));

  return {
    ...parsed,
    provider: "groq",
    model,
  };
}

/**
 * 3. "Plan My Day" Focus Architect -> proposes Top 3 Focus, Quick Wins, and Deferrals.
 */
export async function aiPlanDay(
  openTasks: Task[],
  availableMinutes = 180
): Promise<{
  plan: DailyPlanSuggestion;
  provider: "groq" | "local-fallback";
  model: string;
  notice?: string;
}> {
  const today = todayIsoDate();
  const compactTasks = openTasks.slice(0, 25).map((t) => ({
    id: t.id,
    title: t.title,
    priority: t.priority,
    dueDate: t.dueDate,
    estimatedMinutes: t.estimatedMinutes ?? 30,
    pinnedToday: t.pinnedToday,
    subtaskCount: t.subtasks.length,
  }));

  if (!isGroqConfigured()) {
    const priorityRank: Record<string, number> = {
      urgent: 0,
      high: 1,
      medium: 2,
      low: 3,
    };
    const sorted = [...compactTasks].sort(
      (a, b) => (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2)
    );
    const topFocus = sorted.slice(0, 3);
    const quickWins = compactTasks
      .filter((t) => !topFocus.some((f) => f.id === t.id) && t.estimatedMinutes <= 25)
      .slice(0, 3);

    return {
      plan: {
        greeting: "A calm, realistic focus plan built from your priorities.",
        rationale:
          "Prioritized urgent and high-impact items first while keeping total deep-work load humane.",
        topFocusTaskIds: topFocus.map((t) => t.id),
        quickWinTaskIds: quickWins.map((t) => t.id),
        deferTaskIds: sorted.slice(5, 8).map((t) => t.id),
        scheduleBlocks: topFocus.map((t, idx) => ({
          timeLabel: idx === 0 ? "Focus Block 1" : idx === 1 ? "Focus Block 2" : "Focus Block 3",
          taskId: t.id,
          title: t.title,
          minutes: t.estimatedMinutes,
          note: "Single-task with notifications muted.",
        })),
      },
      provider: "local-fallback",
      model: "deterministic-planner",
      notice:
        "GROQ_API_KEY is not set yet — generated heuristic plan. Add GROQ_API_KEY to activate Groq GPT-OSS 120B.",
    };
  }

  const client = getGroqClient();
  const model = getGroqModel();

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.3,
    max_completion_tokens: 1800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a humane executive focus coach. Today is ${today}. The user has ~${availableMinutes} minutes of focused energy today.
Given their open tasks JSON, craft a realistic, burnout-free daily plan using ONLY task IDs present in the input.
Return STRICT JSON:
{
  "greeting": "Warm 1-sentence editorial greeting",
  "rationale": "1-2 sentences explaining why these tasks were chosen",
  "topFocusTaskIds": ["id1", "id2", "id3"],
  "quickWinTaskIds": ["id4"],
  "deferTaskIds": ["id5"],
  "scheduleBlocks": [
    {
      "timeLabel": "Morning Deep Work",
      "taskId": "id1",
      "title": "Task title",
      "minutes": 45,
      "note": "Brief tactical tip"
    }
  ]
}`,
      },
      {
        role: "user",
        content: JSON.stringify(compactTasks),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content || "{}";
  const parsed = dailyPlanSchema.parse(extractJsonObject(content));
  const validIds = new Set(compactTasks.map((t) => t.id));

  return {
    plan: {
      ...parsed,
      topFocusTaskIds: parsed.topFocusTaskIds.filter((id) => validIds.has(id)),
      quickWinTaskIds: parsed.quickWinTaskIds.filter((id) => validIds.has(id)),
      deferTaskIds: parsed.deferTaskIds.filter((id) => validIds.has(id)),
      scheduleBlocks: parsed.scheduleBlocks.map((b) => ({
        ...b,
        taskId: b.taskId && validIds.has(b.taskId) ? b.taskId : null,
      })),
    },
    provider: "groq",
    model,
  };
}

/**
 * 4. Conversational AI Copilot -> answers questions, advises on workload,
 *    and proposes optional 1-click draft tasks the user can approve.
 */
export async function aiCopilotChat(input: {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  openTasks: Task[];
}): Promise<{
  reply: string;
  proposals: CopilotProposal[];
  provider: "groq" | "local-fallback";
  model: string;
  notice?: string;
}> {
  const today = todayIsoDate();
  const taskSnapshot = input.openTasks.slice(0, 20).map((t) => ({
    title: t.title,
    priority: t.priority,
    dueDate: t.dueDate,
    pinnedToday: t.pinnedToday,
    estimatedMinutes: t.estimatedMinutes,
  }));

  if (!isGroqConfigured()) {
    return {
      reply: `You currently have ${input.openTasks.length} active task${input.openTasks.length === 1 ? "" : "s"}. Once you add your free GROQ_API_KEY in .env.local, I'll respond live via Groq's GPT-OSS 120B model to plan projects, draft task lists, and coach your schedule. Meanwhile, you can use every manual feature, Quick Capture shorthands (!high #tag @tomorrow ~30m), and the Focus Timer seamlessly!`,
      proposals: [],
      provider: "local-fallback",
      model: "offline-assistant",
      notice: "Add GROQ_API_KEY in .env.local to enable live GPT-OSS 120B conversations.",
    };
  }

  const client = getGroqClient();
  const model = getGroqModel();

  const recentHistory = input.history.slice(-6).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 800),
  }));

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.4,
    max_completion_tokens: 2000,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are PROGRESS Copilot, a thoughtful, concise productivity partner inside PROGRESS Flow. Today is ${today}.
Current open tasks snapshot: ${JSON.stringify(taskSnapshot)}

Respond warmly and concisely. Never force actions; if the user asks to plan a goal, create tasks, or break something down, include 1-5 proposed tasks in "proposals" so the user can approve them with one click. Otherwise return "proposals": [].
Return STRICT JSON:
{
  "reply": "Concise helpful markdown-free or plain readable reply",
  "proposals": [
    {
      "action": "create_task",
      "task": {
        "title": "Actionable task title",
        "description": "Optional brief context",
        "priority": "low" | "medium" | "high" | "urgent",
        "dueDate": "YYYY-MM-DD" | null,
        "estimatedMinutes": 30,
        "tags": ["tag"],
        "subtasks": ["Subtask 1"]
      }
    }
  ]
}`,
      },
      ...recentHistory,
      {
        role: "user",
        content: input.message.slice(0, 1500),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content || "{}";
  const parsed = copilotResponseSchema.parse(extractJsonObject(content));

  return {
    reply: parsed.reply,
    proposals: parsed.proposals.map((p) => ({
      action: "create_task",
      task: {
        ...p.task,
        dueDate:
          p.task.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(p.task.dueDate)
            ? p.task.dueDate
            : null,
      },
    })),
    provider: "groq",
    model,
  };
}
