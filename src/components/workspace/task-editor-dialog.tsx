"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { NativeDialog } from "@/components/native-dialog";
import type { Priority, Task, TaskList } from "@/lib/types";
import type { UpdateTaskInput } from "@/lib/db/repository";

interface TaskEditorDialogProps {
  task: Task | null;
  lists: TaskList[];
  onClose: () => void;
  onSave: (taskId: string, updates: UpdateTaskInput) => Promise<void>;
}

export function TaskEditorDialog({
  task,
  lists,
  onClose,
  onSave,
}: TaskEditorDialogProps) {
  const titleId = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [listId, setListId] = useState<string | null>(null);
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [pinnedToday, setPinnedToday] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setListId(task.listId);
    setPriority(task.priority);
    setDueDate(task.dueDate ?? "");
    setEstimatedMinutes(task.estimatedMinutes ? String(task.estimatedMinutes) : "");
    setTagsInput(task.tags.join(", "));
    setPinnedToday(task.pinnedToday);
  }, [task]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !title.trim()) return;

    setSaving(true);
    try {
      const mins = estimatedMinutes.trim() ? parseInt(estimatedMinutes, 10) : null;
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim().replace(/^#/, "").toLowerCase())
        .filter(Boolean);

      await onSave(task.id, {
        title: title.trim(),
        description,
        listId,
        priority,
        dueDate: dueDate || null,
        estimatedMinutes: mins && !Number.isNaN(mins) ? mins : null,
        tags,
        pinnedToday,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <NativeDialog
      open={Boolean(task)}
      onClose={onClose}
      titleId={titleId}
      title="Edit task"
      subtitle="Refine details, schedule, or priority."
    >
      {task && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="edit-task-title"
              className="block text-sm font-medium text-[var(--ink-primary)]"
            >
              Title <span aria-hidden="true" className="text-[var(--accent-primary)]">*</span>
            </label>
            <input
              id="edit-task-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="edit-task-desc"
              className="block text-sm font-medium text-[var(--ink-primary)]"
            >
              Notes
            </label>
            <textarea
              id="edit-task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional context or notes..."
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-task-list"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Collection
              </label>
              <select
                id="edit-task-list"
                value={listId ?? ""}
                onChange={(e) => setListId(e.target.value || null)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value="">Inbox</option>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-task-due"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Due date
              </label>
              <input
                id="edit-task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-task-mins"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Time estimate (minutes)
              </label>
              <input
                id="edit-task-mins"
                type="number"
                min={5}
                max={720}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                placeholder="30"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-task-tags"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Tags (comma-separated)
              </label>
              <input
                id="edit-task-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="vultr, launch, ux"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <fieldset className="border-0 p-0 m-0">
            <legend className="text-sm font-medium text-[var(--ink-primary)] mb-1.5">
              Priority
            </legend>
            <div className="flex flex-wrap gap-2">
              {(["low", "medium", "high", "urgent"] as Priority[]).map((p) => (
                <label
                  key={p}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                    priority === p
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="edit-priority"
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

          <label className="flex items-center gap-2.5 pt-1 text-sm text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={pinnedToday}
              onChange={(e) => setPinnedToday(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            <span>Pin to Today&apos;s Focus</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-4 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      )}
    </NativeDialog>
  );
}
