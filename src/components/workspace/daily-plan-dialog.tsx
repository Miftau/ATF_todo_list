"use client";

import { useId, useState } from "react";
import { Check, Clock, Loader2, Sparkles, Sun } from "lucide-react";
import { NativeDialog } from "@/components/native-dialog";
import type { DailyPlanSuggestion, Task } from "@/lib/types";

interface DailyPlanDialogProps {
  open: boolean;
  tasks: Task[];
  onClose: () => void;
  onApplyFocusIds: (taskIds: string[]) => Promise<void>;
}

export function DailyPlanDialog({
  open,
  tasks,
  onClose,
  onApplyFocusIds,
}: DailyPlanDialogProps) {
  const titleId = useId();
  const [availableMinutes, setAvailableMinutes] = useState(180);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [plan, setPlan] = useState<DailyPlanSuggestion | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const taskById = new Map(tasks.map((t) => [t.id, t]));

  async function generatePlan() {
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/ai/plan-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availableMinutes }),
      });
      const data = (await res.json()) as {
        plan?: DailyPlanSuggestion;
        notice?: string;
        error?: string;
      };
      if (!res.ok || !data.plan) {
        throw new Error(data.error || "Unable to generate daily plan.");
      }
      setPlan(data.plan);
      if (data.notice) setNotice(data.notice);
      setSelectedIds(
        new Set([...data.plan.topFocusTaskIds, ...data.plan.quickWinTaskIds])
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to plan day.");
    } finally {
      setLoading(false);
    }
  }

  function toggleTask(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleApply() {
    setApplying(true);
    try {
      await onApplyFocusIds(Array.from(selectedIds));
      onClose();
    } finally {
      setApplying(false);
    }
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title="Plan My Day"
      subtitle="Let Groq GPT-OSS 120B suggest a realistic, burnout-free daily focus."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            How much focused energy do you have today?
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {[
              { label: "Light · 1 hr", mins: 60 },
              { label: "Balanced · 2 hrs", mins: 120 },
              { label: "Deep · 3 hrs", mins: 180 },
              { label: "Full Day · 4.5 hrs", mins: 270 },
            ].map((opt) => (
              <button
                key={opt.mins}
                type="button"
                onClick={() => setAvailableMinutes(opt.mins)}
                className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-medium transition cursor-pointer ${
                  availableMinutes === opt.mins
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={generatePlan}
              disabled={loading}
              className="ml-auto inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-55 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Designing Plan...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{plan ? "Regenerate Plan" : "Generate Daily Plan"}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[var(--danger-primary)]/30 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger-primary)]">
            {error}
          </div>
        )}

        {plan && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--sage-primary)]/30 bg-[var(--sage-soft)]/50 p-4">
              <p className="font-editorial text-lg font-medium text-[var(--ink-primary)]">
                {plan.greeting}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {plan.rationale}
              </p>
              {notice && (
                <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">{notice}</p>
              )}
            </div>

            {plan.topFocusTaskIds.length > 0 && (
              <div>
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  Top Focus Priorities (check to pin to Today)
                </h2>
                <ul className="mt-2 space-y-2">
                  {plan.topFocusTaskIds.map((id) => {
                    const t = taskById.get(id);
                    if (!t) return null;
                    return (
                      <li
                        key={id}
                        className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(id)}
                          onChange={() => toggleTask(id)}
                          className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                        />
                        <span className="flex-1 text-sm font-medium text-[var(--ink-primary)]">
                          {t.title}
                        </span>
                        {t.estimatedMinutes && (
                          <span className="text-xs text-[var(--ink-muted)]">
                            ~{t.estimatedMinutes}m
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {plan.quickWinTaskIds.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--sage-primary)]">
                  Quick Momentum Wins
                </h2>
                <ul className="mt-2 space-y-2">
                  {plan.quickWinTaskIds.map((id) => {
                    const t = taskById.get(id);
                    if (!t) return null;
                    return (
                      <li
                        key={id}
                        className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(id)}
                          onChange={() => toggleTask(id)}
                          className="h-4 w-4 accent-[var(--sage-primary)] cursor-pointer"
                        />
                        <span className="flex-1 text-sm text-[var(--ink-primary)]">
                          {t.title}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {plan.scheduleBlocks.length > 0 && (
              <div>
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Suggested Flow Blocks
                </h2>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {plan.scheduleBlocks.map((block, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 p-3"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--accent-primary)]">
                        <span>{block.timeLabel}</span>
                        <span>{block.minutes}m</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[var(--ink-primary)]">
                        {block.title}
                      </p>
                      {block.note && (
                        <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                          {block.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl px-4 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={selectedIds.size === 0 || applying}
                onClick={handleApply}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--sage-primary)] px-5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pin Selected to Today ({selectedIds.size})</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
