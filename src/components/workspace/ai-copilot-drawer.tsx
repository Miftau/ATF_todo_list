"use client";

import { useState } from "react";
import { Check, Loader2, MessagesSquare, Plus, Send, X } from "lucide-react";
import type { CopilotProposal, DraftTaskSuggestion } from "@/lib/types";
import type { CreateTaskInput } from "@/lib/db/repository";
import { todayIsoDate } from "@/lib/utils";

interface CopilotMessage {
  role: "user" | "assistant";
  content: string;
  proposals?: CopilotProposal[];
}

interface AiCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  onCreateTask: (input: CreateTaskInput) => Promise<void>;
}

const STARTER_PROMPTS = [
  "What should I tackle first if I have 45 minutes right now?",
  "Draft a 4-step checklist for launching our app on Vultr",
  "Help me simplify an overwhelming workload today",
];

export function AiCopilotDrawer({
  open,
  onClose,
  onCreateTask,
}: AiCopilotDrawerProps) {
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm PROGRESS Copilot, powered by Groq GPT-OSS 120B. Ask me to plan a project, prioritize your open tasks, or turn rough ideas into actionable checklists—you always choose which suggestions to add.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [addedKeys, setAddedKeys] = useState<Set<string>>(new Set());

  if (!open) return null;

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const historyPayload = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        proposals?: CopilotProposal[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "Copilot could not respond right now.");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply!,
          proposals: data.proposals ?? [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Something went wrong reaching Groq Copilot.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleAcceptProposal(key: string, draft: DraftTaskSuggestion) {
    if (addedKeys.has(key)) return;
    await onCreateTask({
      title: draft.title,
      description: draft.description,
      priority: draft.priority,
      dueDate: draft.dueDate,
      estimatedMinutes: draft.estimatedMinutes,
      tags: draft.tags,
      pinnedToday: draft.dueDate === todayIsoDate(),
      aiGenerated: true,
      subtasks: draft.subtasks.map((s) => ({ title: s, completed: false })),
    });
    setAddedKeys((prev) => new Set(prev).add(key));
  }

  return (
    <aside
      aria-label="PROGRESS AI Copilot"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <MessagesSquare className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-editorial text-lg font-medium leading-none">
              PROGRESS Copilot
            </h2>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
              Groq GPT-OSS 120B · Opt-in task proposals
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Copilot"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Conversation History */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.map((msg, mIdx) => (
          <div
            key={mIdx}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-[var(--accent-primary)] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--ink-primary)]"
              }`}
            >
              {msg.content}
            </div>

            {msg.proposals && msg.proposals.length > 0 && (
              <div className="mt-2.5 w-full max-w-[92%] space-y-2">
                {msg.proposals.map((p, pIdx) => {
                  const key = `${mIdx}-${pIdx}`;
                  const added = addedKeys.has(key);
                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-[var(--sage-primary)]/35 bg-[var(--bg-canvas)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[var(--ink-primary)]">
                            {p.task.title}
                          </p>
                          {p.task.description && (
                            <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                              {p.task.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => handleAcceptProposal(key, p.task)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            added
                              ? "bg-[var(--sage-soft)] text-[var(--sage-primary)]"
                              : "bg-[var(--sage-primary)] text-white hover:opacity-95"
                          }`}
                        >
                          {added ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {messages.length === 1 && (
          <div className="pt-2">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Try asking:
            </p>
            <div className="mt-2 flex flex-col gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendPrompt(prompt)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-xs text-[var(--ink-secondary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  &ldquo;{prompt}&rdquo;
                </button>
              ))}
            </div>
          </div>
        )}

        {sending && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>Thinking with GPT-OSS 120B...</span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="border-t border-[var(--border-subtle)] p-4 pb-safe"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // IME-safe Enter handling per Modern Web Guidance
              if (e.key === "Enter" && e.nativeEvent.isComposing) {
                e.preventDefault();
              }
            }}
            placeholder="Ask Copilot or describe a goal..."
            aria-label="Message PROGRESS Copilot"
            className="min-h-[46px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            aria-label="Send message"
            className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 cursor-pointer"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );
}
