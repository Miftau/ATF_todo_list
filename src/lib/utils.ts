import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Priority } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function offsetIsoDate(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatEditorialDate(dateStr: string | null): string {
  if (!dateStr) return "";
  const today = todayIsoDate();
  const tomorrow = offsetIsoDate(1);
  const yesterday = offsetIsoDate(-1);
  const normalized = dateStr.slice(0, 10);

  if (normalized === today) return "Today";
  if (normalized === tomorrow) return "Tomorrow";
  if (normalized === yesterday) return "Yesterday";

  const parsed = new Date(`${normalized}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function isOverdue(dateStr: string | null, completed: boolean): boolean {
  if (!dateStr || completed) return false;
  return dateStr.slice(0, 10) < todayIsoDate();
}

export function isDueToday(dateStr: string | null): boolean {
  if (!dateStr) return false;
  return dateStr.slice(0, 10) === todayIsoDate();
}

export function getTimeOfDayGreeting(): { salutation: string; subtitle: string } {
  const hour = new Date().getHours();
  if (hour < 12) {
    return {
      salutation: "Good morning",
      subtitle: "Begin calmly with what matters most today.",
    };
  }
  if (hour < 17) {
    return {
      salutation: "Good afternoon",
      subtitle: "Keep a steady rhythm — one deliberate task at a time.",
    };
  }
  return {
    salutation: "Good evening",
    subtitle: "Wrap up today's loose ends or set gentle intentions for tomorrow.",
  };
}

/**
 * Deterministic human shorthand parser — works 100% offline/manually with ZERO AI!
 * Supports:
 * - `!urgent`, `!high`, `!medium`, `!low`
 * - `#tag` (e.g., `#design`, `#vultr`)
 * - `~30m` or `~1.5h` (estimated duration)
 * - `@today`, `@tomorrow`, `@nextweek`, or `@YYYY-MM-DD`
 */
export interface ParsedManualInput {
  title: string;
  priority: Priority | null;
  tags: string[];
  estimatedMinutes: number | null;
  dueDate: string | null;
}

export function parseManualShorthand(raw: string): ParsedManualInput {
  let text = raw.trim();
  let priority: Priority | null = null;
  const tags: string[] = [];
  let estimatedMinutes: number | null = null;
  let dueDate: string | null = null;

  // Priority tokens: !urgent, !high, !med / !medium, !low
  text = text.replace(/(?:^|\s)!(urgent|high|medium|med|low)\b/gi, (_, p: string) => {
    const lower = p.toLowerCase();
    priority = lower === "med" ? "medium" : (lower as Priority);
    return " ";
  });

  // Tags: #word
  text = text.replace(/(?:^|\s)#([a-zA-Z0-9_-]{1,24})\b/g, (_, tag: string) => {
    const clean = tag.toLowerCase();
    if (!tags.includes(clean)) tags.push(clean);
    return " ";
  });

  // Time estimate: ~25m, ~45min, ~1h, ~1.5h
  text = text.replace(/(?:^|\s)~(\d+(?:\.\d+)?)(m|min|mins|h|hr|hrs)\b/gi, (_, num: string, unit: string) => {
    const val = parseFloat(num);
    if (!Number.isNaN(val) && val > 0) {
      const isHours = unit.toLowerCase().startsWith("h");
      estimatedMinutes = Math.min(480, Math.round(isHours ? val * 60 : val));
    }
    return " ";
  });

  // Due date tokens: @today, @tomorrow, @tmrw, @nextweek, @YYYY-MM-DD
  text = text.replace(
    /(?:^|\s)@(today|tomorrow|tmrw|nextweek|\d{4}-\d{2}-\d{2})\b/gi,
    (_, token: string) => {
      const lower = token.toLowerCase();
      if (lower === "today") dueDate = todayIsoDate();
      else if (lower === "tomorrow" || lower === "tmrw") dueDate = offsetIsoDate(1);
      else if (lower === "nextweek") dueDate = offsetIsoDate(7);
      else dueDate = lower;
      return " ";
    }
  );

  const cleanTitle = text.replace(/\s+/g, " ").trim();

  return {
    title: cleanTitle || raw.trim(),
    priority,
    tags,
    estimatedMinutes,
    dueDate,
  };
}
