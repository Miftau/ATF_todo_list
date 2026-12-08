"use client";

import { useId, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  ListChecks,
  ListPlus,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { parseManualShorthand, todayIsoDate } from "@/lib/utils";
import type {
  AiMode,
  DraftTaskSuggestion,
  Priority,
  TaskList,
} from "@/lib/types";
import type { CreateTaskInput } from "@/lib/db/repository";

interface QuickCaptureProps {
  aiMode: AiMode;
  lists: TaskList[];
  defaultListId: string | null;
  defaultPinToday: boolean;
  onCreateTask: (input: CreateTaskInput) => Promise<void>;
  onCreateBatch: (inputs: CreateTaskInput[]) => Promise<void>;
}

export function QuickCapture({
  aiMode,
  lists,
  defaultListId,
  defaultPinToday,
  onCreateTask,
  onCreateBatch,
}: QuickCaptureProps) {
  const inputId = useId();
  const [rawText, setRawText] = useState("");
  const [expanded, setExpanded] = useState(false);

  const [listId, setListId] = useState<string | null>(defaultListId);
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState<string>(defaultPinToday ? todayIsoDate() : "");
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>("");
  const [description, setDescription] = useState("");
  const [pinnedToday, setPinnedToday] = useState(defaultPinToday);

  const [isSaving, setIsSaving] = useState(false);
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Array<DraftTaskSuggestion & { selected: boolean }>>([]);

  const parsedShorthand = useMemo(() => parseManualShorthand(rawText), [rawText]);
  const hasShorthandTokens =
    Boolean(parsedShorthand.priority) ||
    parsedShorthand.tags.length > 0 ||
    Boolean(parsedShorthand.estimatedMinutes) ||
    Boolean(parsedShorthand.dueDate);

  function resetForm() {
    setRawText("");
    setDescription("");
    setPriority("medium");
    setEstimatedMinutes("");
    setDueDate(defaultPinToday ? todayIsoDate() : "");
    setPinnedToday(defaultPinToday);
    setAiError(null);
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rawText.trim() || isSaving) return;

    setIsSaving(true);
    setAiError(null);
    try {
      const manual = parseManualShorthand(rawText);
      const minsFromField = estimatedMinutes ? parseInt(estimatedMinutes, 10) : null;

      await onCreateTask({
        title: manual.title,
        description,
        listId: listId ?? defaultListId,
        priority: manual.priority ?? priority,
        dueDate: manual.dueDate ?? (dueDate || null),
        estimatedMinutes:
          manual.estimatedMinutes ??
          (minsFromField && !Number.isNaN(minsFromField) ? minsFromField : null),
        tags: manual.tags,
        pinnedToday,
        aiGenerated: false,
      });
      resetForm();
      setExpanded(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAiParse() {
    if (!rawText.trim() || isAiParsing) return;
    setIsAiParsing(true);
    setAiError(null);
    setAiNotice(null);

    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: rawText.trim() }),
      });
      const data = (await res.json()) as {
        tasks?: DraftTaskSuggestion[];
        notice?: string;
        error?: string;
      };
      if (!res.ok || !data.tasks) {
        throw new Error(data.error || "Could not structure tasks with AI.");
      }
      setDrafts(data.tasks.map((t) => ({ ...t, selected: true })));
      if (data.notice) setAiNotice(data.notice);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI structuring failed.");
    } finally {
      setIsAiParsing(false);
    }
  }

  async function handleConfirmDrafts() {
    const chosen = drafts.filter((d) => d.selected && d.title.trim());
    if (chosen.length === 0) return;

    setIsSaving(true);
    try {
      await onCreateBatch(
        chosen.map((d) => ({
          title: d.title.trim(),
          description: d.description,
          listId: listId ?? defaultListId,
          priority: d.priority,
          dueDate: d.dueDate,
          estimatedMinutes: d.estimatedMinutes,
          tags: d.tags,
          pinnedToday: defaultPinToday || d.dueDate === todayIsoDate(),
          aiGenerated: true,
          subtasks: d.subtasks.map((st) => ({ title: st, completed: false })),
        }))
      );
      setDrafts([]);
      setAiNotice(null);
      resetForm();
    } finally {
      setIsSaving(false);
    }
  }

  const selectedCount = drafts.filter((d) => d.selected).length;

  return (
    <div
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 transition"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <form onSubmit={handleManualSubmit}>
        <label htmlFor={inputId} className="visually-hidden">
          Add a new task or brain dump
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <input
              id={inputId}
              name="quickTask"
              type="text"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.nativeEvent.isComposing) {
                  e.preventDefault();
                }
              }}
              placeholder={
                aiMode === "off"
                  ? "Write a task... (try !high @tomorrow #work ~30m)"
                  : "Write a task manually, or paste messy notes and click AI Structure..."
              }
              className="min-h-[48px] w-full rounded-xl border border-transparent bg-[var(--bg-subtle)]/75 px-4 py-2.5 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition focus:border-[var(--accent-primary)] focus:bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              title="Manual task details (list, priority, date, duration)"
              className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${
                expanded
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Details</span>
            </button>

            {aiMode !== "off" && (
              <button
                type="button"
                onClick={handleAiParse}
                disabled={!rawText.trim() || isAiParsing || isSaving}
                title="Preview structured task suggestions with Groq GPT-OSS 120B (you approve before saving)"
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[var(--sage-primary)]/40 bg-[var(--sage-soft)] px-3.5 text-xs font-semibold text-[var(--sage-primary)] transition hover:border-[var(--sage-primary)] disabled:opacity-45 cursor-pointer"
              >
                {isAiParsing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>AI Structure</span>
              </button>
            )}

            <button
              type="submit"
              disabled={!rawText.trim() || isSaving}
              className="inline-flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-xs sm:text-sm font-semibold text-white shadow-2xs transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Live deterministic shorthand token feedback (works even with AI completely off!) */}
        {rawText.trim() && hasShorthandTokens && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
            <span className="text-[var(--ink-muted)]">Detected shorthands:</span>
            {parsedShorthand.priority && (
              <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-medium text-[var(--accent-primary)]">
                Priority: {parsedShorthand.priority}
              </span>
            )}
            {parsedShorthand.dueDate && (
              <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-medium">
                Due: {parsedShorthand.dueDate}
              </span>
            )}
            {parsedShorthand.estimatedMinutes && (
              <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-medium">
                ~{parsedShorthand.estimatedMinutes}m
              </span>
            )}
            {parsedShorthand.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-[var(--sage-soft)] px-2 py-0.5 font-medium text-[var(--sage-primary)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Expandable 100% Manual Options Panel */}
        {expanded && (
          <div className="mt-3.5 space-y-3 border-t border-[var(--border-subtle)] pt-3.5">
            <div>
              <label
                htmlFor={`${inputId}-notes`}
                className="block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Notes (optional)
              </label>
              <textarea
                id={`${inputId}-notes`}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Context, links, or acceptance criteria..."
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* Collection / List */}
              <div>
                <label
                  htmlFor={`${inputId}-list`}
                  className="block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Collection
                </label>
                <select
                  id={`${inputId}-list`}
                  value={listId ?? ""}
                  onChange={(e) => setListId(e.target.value || null)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--ink-primary)]"
                >
                  <option value="">Inbox (No collection)</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label
                  htmlFor={`${inputId}-due`}
                  className="block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  <Calendar className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Due date
                </label>
                <input
                  id={`${inputId}-due`}
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--ink-primary)]"
                />
              </div>

              {/* Duration */}
              <div>
                <label
                  htmlFor={`${inputId}-mins`}
                  className="block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  <Clock className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Estimate (mins)
                </label>
                <input
                  id={`${inputId}-mins`}
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(e.target.value)}
                  placeholder="30"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--ink-primary)]"
                />
              </div>

              {/* Pin to Today */}
              <div className="flex items-end">
                <label className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinnedToday}
                    onChange={(e) => setPinnedToday(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  <Sun className="h-4 w-4 text-[var(--amber-primary)]" aria-hidden="true" />
                  <span>Pin to Today</span>
                </label>
              </div>
            </div>

            {/* Priority radio group (Modern Web Guidance: 4 options -> visible radio choices!) */}
            <fieldset className="border-0 p-0 m-0">
              <legend className="text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                Priority
              </legend>
              <div className="flex flex-wrap gap-2">
                {(["low", "medium", "high", "urgent"] as Priority[]).map((p) => (
                  <label
                    key={p}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                      priority === p
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="quick-priority"
                      value={p}
                      checked={priority === p}
                      onChange={() => setPriority(p)}
                      className="accent-[var(--accent-primary)]"
                    />
                    <span>{p}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </form>

      {/* AI Error Banner */}
      {aiError && (
        <div
          role="status"
          className="mt-3 rounded-xl border border-[var(--danger-primary)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs text-[var(--danger-primary)]"
        >
          {aiError}
        </div>
      )}

      {/* Selective AI Drafts Preview Tray (User reviews, checks/unchecks, or edits before saving!) */}
      {drafts.length > 0 && (
        <div className="mt-4 rounded-2xl border border-[var(--sage-primary)]/40 bg-[var(--sage-soft)]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-[var(--sage-primary)]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                AI Draft Preview — select or edit what you want to keep
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrafts([])}
              aria-label="Discard AI suggestions"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {aiNotice && (
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">{aiNotice}</p>
          )}

          <div className="mt-3 space-y-2.5">
            {drafts.map((draft, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <input
                  type="checkbox"
                  checked={draft.selected}
                  aria-label={`Select suggested task ${draft.title}`}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, selected: e.target.checked } : item
                      )
                    )
                  }
                  className="mt-1.5 h-4 w-4 accent-[var(--sage-primary)] cursor-pointer"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <input
                    type="text"
                    value={draft.title}
                    aria-label="Edit suggested task title"
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        )
                      )
                    }
                    className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--border-strong)] focus:bg-[var(--bg-canvas)]"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 px-1.5 text-[11px] text-[var(--ink-secondary)]">
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-medium capitalize">
                      {draft.priority}
                    </span>
                    {draft.dueDate && (
                      <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
                        Due {draft.dueDate}
                      </span>
                    )}
                    {draft.estimatedMinutes && (
                      <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
                        ~{draft.estimatedMinutes}m
                      </span>
                    )}
                    {draft.subtasks.length > 0 && (
                      <span className="rounded-md bg-[var(--sage-soft)] px-2 py-0.5 text-[var(--sage-primary)]">
                        +{draft.subtasks.length} steps
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrafts([])}
              className="min-h-[40px] rounded-xl px-3.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={selectedCount === 0 || isSaving}
              onClick={handleConfirmDrafts}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--sage-primary)] px-4 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Add Selected ({selectedCount})
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
