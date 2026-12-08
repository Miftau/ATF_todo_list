"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  ListTree,
  Loader2,
  Pencil,
  Plus,
  Sun,
  Timer,
  Trash2,
} from "lucide-react";
import { formatEditorialDate, isOverdue } from "@/lib/utils";
import type { AiMode, Priority, Task, TaskList } from "@/lib/types";
import type { UpdateTaskInput } from "@/lib/db/repository";

interface TaskCardProps {
  task: Task;
  list?: TaskList;
  aiMode: AiMode;
  onUpdate: (taskId: string, updates: UpdateTaskInput) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
  onOpenEdit: (task: Task) => void;
  onOpenFocus: (task: Task) => void;
}

const priorityMeta: Record<
  Priority,
  { label: string; className: string }
> = {
  urgent: {
    label: "Urgent",
    className: "bg-[var(--danger-soft)] text-[var(--danger-primary)]",
  },
  high: {
    label: "High",
    className: "bg-[var(--accent-soft)] text-[var(--accent-primary)]",
  },
  medium: {
    label: "Medium",
    className: "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
  },
  low: {
    label: "Low",
    className: "bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
  },
};

export function TaskCard({
  task,
  list,
  aiMode,
  onUpdate,
  onDelete,
  onOpenEdit,
  onOpenFocus,
}: TaskCardProps) {
  const [showSteps, setShowSteps] = useState(task.subtasks.length > 0 && !task.completed);
  const [newStepTitle, setNewStepTitle] = useState("");
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestedSteps, setSuggestedSteps] = useState<
    Array<{ title: string; selected: boolean }>
  >([]);
  const [suggestedMinutes, setSuggestedMinutes] = useState<number | null>(null);
  const [suggestNotice, setSuggestNotice] = useState<string | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const overdue = isOverdue(task.dueDate, task.completed);
  const completedSteps = task.subtasks.filter((s) => s.completed).length;
  const pStyle = priorityMeta[task.priority] || priorityMeta.medium;
  const ribbonColor =
    task.priority === "urgent"
      ? "var(--danger-primary)"
      : task.priority === "high"
        ? "var(--accent-primary)"
        : task.priority === "medium"
          ? "var(--amber-primary)"
          : "var(--sage-primary)";

  async function handleToggleSubtask(subtaskId: string) {
    const updatedSubtasks = task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    await onUpdate(task.id, { subtasks: updatedSubtasks });
  }

  async function handleAddManualStep(e: React.FormEvent) {
    e.preventDefault();
    if (!newStepTitle.trim()) return;
    const next = [
      ...task.subtasks.map((s) => ({ id: s.id, title: s.title, completed: s.completed })),
      { title: newStepTitle.trim(), completed: false },
    ];
    setNewStepTitle("");
    setShowSteps(true);
    await onUpdate(task.id, { subtasks: next });
  }

  async function handleRemoveStep(subtaskId: string) {
    const next = task.subtasks
      .filter((s) => s.id !== subtaskId)
      .map((s) => ({ id: s.id, title: s.title, completed: s.completed }));
    await onUpdate(task.id, { subtasks: next });
  }

  async function handleSuggestSubtasks() {
    setIsSuggesting(true);
    setSuggestError(null);
    setSuggestNotice(null);

    try {
      const res = await fetch("/api/ai/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: task.title,
          description: task.description,
        }),
      });
      const data = (await res.json()) as {
        subtasks?: string[];
        estimatedMinutes?: number | null;
        notice?: string;
        error?: string;
      };
      if (!res.ok || !data.subtasks) {
        throw new Error(data.error || "Could not suggest steps.");
      }
      setSuggestedSteps(data.subtasks.map((s) => ({ title: s, selected: true })));
      setSuggestedMinutes(data.estimatedMinutes ?? null);
      if (data.notice) setSuggestNotice(data.notice);
      setShowSteps(true);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Failed to suggest subtasks.");
    } finally {
      setIsSuggesting(false);
    }
  }

  async function handleApplySuggestedSteps() {
    const chosen = suggestedSteps.filter((s) => s.selected && s.title.trim());
    if (chosen.length === 0) {
      setSuggestedSteps([]);
      return;
    }

    const merged = [
      ...task.subtasks.map((s) => ({ id: s.id, title: s.title, completed: s.completed })),
      ...chosen.map((c) => ({ title: c.title.trim(), completed: false })),
    ];

    await onUpdate(task.id, {
      subtasks: merged,
      estimatedMinutes: task.estimatedMinutes ?? suggestedMinutes,
    });
    setSuggestedSteps([]);
    setSuggestNotice(null);
  }

  return (
    <article
      style={{
        boxShadow: task.completed ? "none" : "var(--shadow-card)",
        ["--ribbon" as string]: ribbonColor,
      }}
      className={`group relative overflow-hidden rounded-[1.4rem] border transition duration-200 ${
        task.completed
          ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 opacity-75"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
      }`}
    >
      {!task.completed && <span className="task-ribbon" aria-hidden="true" />}
      <div className="flex items-start gap-3 p-4">
        {/* Accessible Completion Toggle (44x44 touch target padding) */}
        <button
          type="button"
          onClick={() => onUpdate(task.id, { completed: !task.completed })}
          aria-label={
            task.completed
              ? `Mark "${task.title}" as incomplete`
              : `Mark "${task.title}" as complete`
          }
          aria-pressed={task.completed}
          className=" -ml-1.5 -mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl cursor-pointer"
        >
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
              task.completed
                ? "check-pop border-[var(--sage-primary)] bg-[var(--sage-primary)] text-white"
                : "border-[var(--border-strong)] bg-[var(--bg-canvas)] group-hover:border-[var(--accent-primary)]"
            }`}
          >
            {task.completed && <Check className="h-3 w-3" aria-hidden="true" />}
          </span>
        </button>

        {/* Main Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3
              className={`text-sm sm:text-base font-medium leading-snug ${
                task.completed
                  ? "line-through text-[var(--ink-secondary)]"
                  : "text-[var(--ink-primary)]"
              }`}
            >
              {task.title}
            </h3>

            {/* Right Quick Controls */}
            <div className="flex items-center gap-1">
              {!task.completed && (
                <>
                  <button
                    type="button"
                    onClick={() => onUpdate(task.id, { pinnedToday: !task.pinnedToday })}
                    aria-pressed={task.pinnedToday}
                    aria-label={task.pinnedToday ? "Unpin from Today" : "Pin to Today"}
                    title={task.pinnedToday ? "Pinned to Today's Focus" : "Pin to Today's Focus"}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer ${
                      task.pinnedToday
                        ? "bg-[var(--amber-soft)] text-[var(--amber-primary)]"
                        : "text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenFocus(task)}
                    aria-label={`Start focus timer for ${task.title}`}
                    title="Start calm Focus Timer"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onOpenEdit(task)}
                aria-label={`Edit ${task.title}`}
                title="Edit task"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onDelete(task.id)}
                aria-label={`Delete ${task.title}`}
                title="Delete task"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-[var(--danger-soft)] hover:text-[var(--danger-primary)] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {task.description && (
            <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
              {task.description}
            </p>
          )}

          {/* Metadata Pills Row */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${pStyle.className}`}
            >
              <Flag className="h-3 w-3" aria-hidden="true" />
              {pStyle.label}
            </span>

            {list && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[var(--ink-secondary)]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: list.color }}
                />
                {list.name}
              </span>
            )}

            {task.dueDate && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                  overdue
                    ? "bg-[var(--danger-soft)] text-[var(--danger-primary)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                {overdue ? (
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                )}
                {overdue ? `Overdue · ${formatEditorialDate(task.dueDate)}` : formatEditorialDate(task.dueDate)}
              </span>
            )}

            {task.estimatedMinutes && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {task.estimatedMinutes}m
              </span>
            )}

            {task.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-muted)]"
              >
                #{tag}
              </span>
            ))}

            {/* Subtasks toggle button */}
            <button
              type="button"
              onClick={() => setShowSteps((s) => !s)}
              aria-expanded={showSteps}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <span>
                {task.subtasks.length > 0
                  ? `${completedSteps}/${task.subtasks.length} steps`
                  : "+ Steps"}
              </span>
              {showSteps ? (
                <ChevronUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              )}
            </button>

            {/* Optional Selective AI Subtask Breakdown Trigger (Hidden when AI is Off!) */}
            {aiMode !== "off" && !task.completed && (
              <button
                type="button"
                onClick={handleSuggestSubtasks}
                disabled={isSuggesting}
                className="ml-auto inline-flex items-center gap-1 rounded-md bg-[var(--sage-soft)] px-2.5 py-0.5 font-semibold text-[var(--sage-primary)] transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {isSuggesting ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <ListTree className="h-3 w-3" aria-hidden="true" />
                )}
                <span>Suggest Steps</span>
              </button>
            )}
          </div>

          {suggestError && (
            <p className="mt-2 text-xs text-[var(--danger-primary)]">{suggestError}</p>
          )}

          {/* Selective AI Suggested Steps Preview */}
          {suggestedSteps.length > 0 && (
            <div className="mt-3 rounded-xl border border-[var(--sage-primary)]/35 bg-[var(--sage-soft)]/50 p-3">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Suggested steps — uncheck any step you don&apos;t need:
              </p>
              {suggestNotice && (
                <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{suggestNotice}</p>
              )}
              <ul className="mt-2 space-y-1.5">
                {suggestedSteps.map((step, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={step.selected}
                      onChange={(e) =>
                        setSuggestedSteps((prev) =>
                          prev.map((item, idx) =>
                            idx === i ? { ...item, selected: e.target.checked } : item
                          )
                        )
                      }
                      className="h-3.5 w-3.5 accent-[var(--sage-primary)] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={step.title}
                      aria-label="Edit suggested subtask"
                      onChange={(e) =>
                        setSuggestedSteps((prev) =>
                          prev.map((item, idx) =>
                            idx === i ? { ...item, title: e.target.value } : item
                          )
                        )
                      }
                      className="flex-1 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-[var(--ink-primary)] focus:border-[var(--border-strong)] focus:bg-[var(--bg-surface)]"
                    />
                  </li>
                ))}
              </ul>
              <div className="mt-2.5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSuggestedSteps([])}
                  className="rounded-lg px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={handleApplySuggestedSteps}
                  className="rounded-lg bg-[var(--sage-primary)] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Keep Selected Steps
                </button>
              </div>
            </div>
          )}

          {/* Expandable Subtasks Checklist + Always-Available Manual Step Input */}
          {showSteps && (
            <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
              {task.subtasks.length > 0 && (
                <ul className="space-y-1.5">
                  {task.subtasks.map((st) => (
                    <li
                      key={st.id}
                      className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-[var(--bg-subtle)]/55"
                    >
                      <label className="flex flex-1 items-center gap-2.5 text-xs sm:text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={st.completed}
                          onChange={() => handleToggleSubtask(st.id)}
                          className="h-4 w-4 accent-[var(--sage-primary)] cursor-pointer"
                        />
                        <span
                          className={
                            st.completed
                              ? "line-through text-[var(--ink-muted)]"
                              : "text-[var(--ink-primary)]"
                          }
                        >
                          {st.title}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(st.id)}
                        aria-label={`Remove step ${st.title}`}
                        className="rounded p-1 text-[var(--ink-muted)] hover:text-[var(--danger-primary)] cursor-pointer"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {!task.completed && (
                <form onSubmit={handleAddManualStep} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newStepTitle}
                    onChange={(e) => setNewStepTitle(e.target.value)}
                    placeholder="Add a manual step..."
                    aria-label="Add a manual step"
                    className="min-h-[38px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                  />
                  <button
                    type="submit"
                    disabled={!newStepTitle.trim()}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-medium text-[var(--ink-primary)] disabled:opacity-45 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
