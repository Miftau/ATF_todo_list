import { offsetIsoDate, todayIsoDate } from "../utils";
import type { Priority } from "../types";

export interface SeedListDef {
  slug: string;
  name: string;
  color: string;
  icon: string;
}

export interface SeedTaskDef {
  listSlug: string;
  title: string;
  description: string;
  priority: Priority;
  completed: boolean;
  pinnedToday: boolean;
  dueDate: string | null;
  estimatedMinutes: number | null;
  tags: string[];
  subtasks: Array<{ title: string; completed: boolean }>;
}

export function buildDemoSeedData(): {
  lists: SeedListDef[];
  tasks: SeedTaskDef[];
} {
  const today = todayIsoDate();
  const tomorrow = offsetIsoDate(1);
  const inThreeDays = offsetIsoDate(3);
  const yesterday = offsetIsoDate(-1);

  const lists: SeedListDef[] = [
    { slug: "product", name: "Product & Engineering", color: "#C85A32", icon: "layers" },
    { slug: "deep-work", name: "Deep Work", color: "#3F6E58", icon: "compass" },
    { slug: "life", name: "Personal & Rituals", color: "#8C6D46", icon: "sun" },
  ];

  const tasks: SeedTaskDef[] = [
    {
      listSlug: "product",
      title: "Deploy PROGRESS Flow onto Vultr Cloud Compute",
      description:
        "Verify standalone Docker image, Caddy HTTPS reverse proxy, Neon pooled connection string, and health endpoint.",
      priority: "urgent",
      completed: false,
      pinnedToday: true,
      dueDate: today,
      estimatedMinutes: 45,
      tags: ["vultr", "devops", "launch"],
      subtasks: [
        { title: "Configure DATABASE_URL and NEON_AUTH_BASE_URL in .env", completed: true },
        { title: "Add production domain to Neon Auth trusted domains", completed: false },
        { title: "Run docker compose up -d --build on Ubuntu VPS", completed: false },
      ],
    },
    {
      listSlug: "deep-work",
      title: "Write design rationale for human-first optional AI UX",
      description:
        "Document how Manual Mode, Selective AI Assist, and Full Copilot empower different working styles without cognitive clutter.",
      priority: "high",
      completed: false,
      pinnedToday: true,
      dueDate: today,
      estimatedMinutes: 35,
      tags: ["ux", "writing"],
      subtasks: [
        { title: "Outline the three progressive AI comfort levels", completed: true },
        { title: "Capture light & dark Warm Editorial screenshots", completed: false },
      ],
    },
    {
      listSlug: "life",
      title: "Evening walk & 20-minute offline reading session",
      description: "Step away from screens before 7:30 PM to recharge focus for tomorrow.",
      priority: "medium",
      completed: false,
      pinnedToday: true,
      dueDate: today,
      estimatedMinutes: 30,
      tags: ["wellbeing", "ritual"],
      subtasks: [],
    },
    {
      listSlug: "product",
      title: "Audit mobile tap targets and keyboard navigation",
      description:
        "Ensure all interactive controls meet 48px touch targets and native <dialog> focus return works smoothly.",
      priority: "medium",
      completed: false,
      pinnedToday: false,
      dueDate: tomorrow,
      estimatedMinutes: 25,
      tags: ["a11y", "mobile"],
      subtasks: [
        { title: "Test iOS Safari input font-size >= 16px (no unwanted zoom)", completed: true },
        { title: "Verify Escape & light-dismiss on task editor modal", completed: true },
        { title: "Check bottom navigation safe-area padding", completed: false },
      ],
    },
    {
      listSlug: "deep-work",
      title: "Prepare Q1 engineering roadmap & milestone estimates",
      description:
        "Try clicking 'Suggest Steps' on this task to test Groq GPT-OSS 120B subtask breakdown, or edit manually!",
      priority: "high",
      completed: false,
      pinnedToday: false,
      dueDate: inThreeDays,
      estimatedMinutes: 60,
      tags: ["planning", "strategy"],
      subtasks: [],
    },
    {
      listSlug: "life",
      title: "Renew domain registration & review monthly cloud budget",
      description: "Quick administrative check before the end of the week.",
      priority: "low",
      completed: false,
      pinnedToday: false,
      dueDate: yesterday,
      estimatedMinutes: 15,
      tags: ["admin"],
      subtasks: [],
    },
    {
      listSlug: "product",
      title: "Set up Neon Lakebase Postgres schema & pooled connection",
      description: "Configured Drizzle ORM tables with user-scoped indexes and cascade subtask cleanup.",
      priority: "high",
      completed: true,
      pinnedToday: false,
      dueDate: yesterday,
      estimatedMinutes: 30,
      tags: ["neon", "database"],
      subtasks: [
        { title: "Define tasks, subtasks, lists, and preferences tables", completed: true },
        { title: "Enable pooled connection string for low-latency queries", completed: true },
      ],
    },
  ];

  return { lists, tasks };
}
