"use client";

import { useEffect, useId, useState } from "react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";
import { NativeDialog } from "@/components/native-dialog";
import type { Task } from "@/lib/types";
import type { UpdateTaskInput } from "@/lib/db/repository";

interface FocusTimerDialogProps {
  task: Task | null;
  onClose: () => void;
  onUpdate: (taskId: string, updates: UpdateTaskInput) => Promise<void>;
}

export function FocusTimerDialog({
  task,
  onClose,
  onUpdate,
}: FocusTimerDialogProps) {
  const titleId = useId();
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!task) {
      setRunning(false);
      return;
    }
    const mins = task.estimatedMinutes && task.estimatedMinutes <= 90 ? task.estimatedMinutes : 25;
    setTotalSeconds(mins * 60);
    setRemainingSeconds(mins * 60);
    setRunning(false);
  }, [task]);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [running]);

  function selectPreset(minutes: number) {
    setRunning(false);
    setTotalSeconds(minutes * 60);
    setRemainingSeconds(minutes * 60);
  }

  const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const ss = String(remainingSeconds % 60).padStart(2, "0");
  const progressPct =
    totalSeconds > 0
      ? Math.round(((totalSeconds - remainingSeconds) / totalSeconds) * 100)
      : 0;

  return (
    <NativeDialog
      open={Boolean(task)}
      onClose={() => {
        setRunning(false);
        onClose();
      }}
      titleId={titleId}
      title="Calm Focus Session"
      subtitle="Single-task deliberately. Mute distractions until the bell."
    >
      {task && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Current Task
            </p>
            <p className="mt-1 font-editorial text-xl font-normal text-[var(--ink-primary)]">
              {task.title}
            </p>
          </div>

          {/* Preset pills */}
          <div className="flex flex-wrap justify-center gap-2">
            {[15, 25, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => selectPreset(m)}
                className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-medium transition cursor-pointer ${
                  totalSeconds === m * 60
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                }`}
              >
                {m} min
              </button>
            ))}
          </div>

          {/* Editorial Timer Readout */}
          <div className="text-center">
            <div
              aria-live="off"
              className="font-mono-code text-6xl font-semibold tracking-tight text-[var(--ink-primary)]"
            >
              {mm}:{ss}
            </div>
            <div className="mx-auto mt-4 h-2 max-w-xs overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Timer Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-[var(--accent-primary-hover)] cursor-pointer"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>{remainingSeconds < totalSeconds ? "Resume" : "Begin Focus"}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setRemainingSeconds(totalSeconds);
              }}
              aria-label="Reset timer"
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          {/* Inline Subtasks */}
          {task.subtasks.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Session Steps
              </p>
              <ul className="mt-2.5 space-y-2">
                {task.subtasks.map((st) => (
                  <li key={st.id}>
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.completed}
                        onChange={() => {
                          const next = task.subtasks.map((item) =>
                            item.id === st.id
                              ? { ...item, completed: !item.completed }
                              : item
                          );
                          onUpdate(task.id, { subtasks: next });
                        }}
                        className="h-4 w-4 accent-[var(--sage-primary)]"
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
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={async () => {
                setRunning(false);
                await onUpdate(task.id, { completed: true });
                onClose();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--sage-primary)] px-4 text-sm font-semibold text-white transition hover:opacity-95 cursor-pointer"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Mark Task Complete</span>
            </button>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
