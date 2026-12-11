"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Compass,
  Feather,
  FolderPlus,
  Inbox,
  Layers,
  LogOut,
  MessageSquare,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserPlus,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import {
  getTimeOfDayGreeting,
  isDueToday,
  isOverdue,
  todayIsoDate,
} from "@/lib/utils";
import type {
  AiMode,
  Priority,
  Task,
  TaskList,
  UserIdentity,
  UserPreferences,
  WorkspaceView,
} from "@/lib/types";
import type { CreateTaskInput, UpdateTaskInput } from "@/lib/db/repository";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteFooter } from "@/components/site-footer";
import { NativeDialog } from "@/components/native-dialog";
import { QuickCapture } from "./quick-capture";
import { TaskCard } from "./task-card";
import { TaskEditorDialog } from "./task-editor-dialog";
import { FocusTimerDialog } from "./focus-timer-dialog";
import { DailyPlanDialog } from "./daily-plan-dialog";
import { AiCopilotDrawer } from "./ai-copilot-drawer";

interface WorkspaceShellProps {
  user: UserIdentity;
  initialTasks: Task[];
  initialLists: TaskList[];
  sharedLists: Array<{ id: string; name: string }>;
  initialPreferences: UserPreferences;
  capabilities: {
    databaseConfigured: boolean;
    neonAuthConfigured: boolean;
    groqConfigured: boolean;
    groqModel: string;
  };
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <div className="relative h-[88px] w-[88px] shrink-0" role="img" aria-label={`${Math.round(pct)} percent of today's tasks done`}>
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle cx="44" cy="44" r={r} fill="none" strokeWidth="9" className="ring-track" />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="ring-value"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-editorial text-xl font-semibold">
        {Math.round(pct)}%
      </span>
    </div>
  );
}

const LIST_COLORS = ["#C2532B", "#2F6B52", "#8C6D46", "#3B6998", "#7C4D8B"];

export function WorkspaceShell({
  user,
  initialTasks,
  initialLists,
  sharedLists,
  initialPreferences,
  capabilities,
}: WorkspaceShellProps) {
  const router = useRouter();
  const mobileCollectionsDialogId = useId();

  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [lists, setLists] = useState<TaskList[]>(initialLists);
  const [aiMode, setAiMode] = useState<AiMode>(initialPreferences.aiMode);

  const [activeView, setActiveView] = useState<WorkspaceView>("today");
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "all">("all");

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [dailyPlanOpen, setDailyPlanOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [mobileCollectionsOpen, setMobileCollectionsOpen] = useState(false);

  const [listFilter, setListFilter] = useState<"All" | "Open" | "Done">("All");
  const [listMessage, setListMessage] = useState("");
  const [savingList, setSavingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListColor, setNewListColor] = useState(LIST_COLORS[0]);
  const [resettingDemo, setResettingDemo] = useState(false);

  const greeting = useMemo(() => getTimeOfDayGreeting(), []);
  const listById = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  // View counts
  const counts = useMemo(() => {
    let today = 0;
    let upcoming = 0;
    let allOpen = 0;
    let completed = 0;
    const todayStr = todayIsoDate();

    for (const t of tasks) {
      if (t.completed) {
        completed++;
        continue;
      }
      allOpen++;
      if (t.pinnedToday || isDueToday(t.dueDate) || isOverdue(t.dueDate, false)) {
        today++;
      }
      if (t.dueDate && t.dueDate.slice(0, 10) > todayStr) {
        upcoming++;
      }
    }

    return { today, upcoming, allOpen, completed };
  }, [tasks]);

  // Filtered tasks for main canvas
  const visibleTasks = useMemo(() => {
    const todayStr = todayIsoDate();
    const q = searchQuery.trim().toLowerCase();

    const order = selectedListId ? listById.get(selectedListId)?.taskOrder ?? [] : [];
    const ranks = new Map(order.map((id, index) => [id, index]));
    return tasks
      .filter((t) => {
        if (selectedListId) {
          if (t.listId !== selectedListId) return false;
          if (listFilter === "Open" && t.completed) return false;
          if (listFilter === "Done" && !t.completed) return false;
        } else if (activeView === "completed") {
          if (!t.completed) return false;
        } else {
          if (t.completed) return false;
          if (activeView === "today") {
            const belongsToday =
              t.pinnedToday || isDueToday(t.dueDate) || isOverdue(t.dueDate, false);
            if (!belongsToday) return false;
          } else if (activeView === "upcoming") {
            if (!t.dueDate || t.dueDate.slice(0, 10) <= todayStr) return false;
          }
        }

        if (priorityFilter !== "all" && t.priority !== priorityFilter) {
          return false;
        }

        if (q) {
          const hay = `${t.title} ${t.description} ${t.tags.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (selectedListId) {
          return (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
        }
        if (activeView === "upcoming" && a.dueDate && b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        const pRank: Record<Priority, number> = {
          urgent: 0,
          high: 1,
          medium: 2,
          low: 3,
        };
        if (a.pinnedToday !== b.pinnedToday) return a.pinnedToday ? -1 : 1;
        return pRank[a.priority] - pRank[b.priority];
      });
  }, [tasks, activeView, selectedListId, priorityFilter, searchQuery, listFilter, listById]);

  const dayProgress = useMemo(() => {
    const todayStr = todayIsoDate();
    const doneToday = tasks.filter(
      (t) => t.completed && t.updatedAt.slice(0, 10) === todayStr
    ).length;
    const total = doneToday + counts.today;
    return { doneToday, total, pct: total === 0 ? 0 : (doneToday / total) * 100 };
  }, [tasks, counts.today]);

  const completedTodayMinutes = useMemo(
    () =>
      tasks
        .filter((t) => t.completed)
        .reduce((acc, t) => acc + (t.estimatedMinutes ?? 20), 0),
    [tasks]
  );

  async function handleChangeAiMode(nextMode: AiMode) {
    setAiMode(nextMode);
    if (nextMode !== "full") {
      setCopilotOpen(false);
    }
    await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aiMode: nextMode }),
    }).catch(() => {});
  }

  async function handleCreateTask(input: CreateTaskInput) {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { task?: Task };
    if (res.ok && data.task) {
      setTasks((prev) => [data.task!, ...prev]);
    }
  }

  async function handleCreateBatch(inputs: CreateTaskInput[]) {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks: inputs }),
    });
    const data = (await res.json()) as { tasks?: Task[] };
    if (res.ok && data.tasks) {
      setTasks((prev) => [...data.tasks!, ...prev]);
    }
  }

  async function handleUpdateTask(taskId: string, updates: UpdateTaskInput) {
    // Optimistic UI update for snappy tactile feel
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          ...updates,
          subtasks: updates.subtasks
            ? updates.subtasks.map((s, idx) => ({
                id: s.id || `temp-${idx}`,
                taskId,
                title: s.title,
                completed: s.completed,
                position: idx,
              }))
            : t.subtasks,
        };
      })
    );

    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = (await res.json()) as { task?: Task };
    if (res.ok && data.task) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? data.task! : t)));
      if (focusTask?.id === taskId) setFocusTask(data.task);
    }
  }

  async function handleDeleteTask(taskId: string) {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
  }

  async function handleApplyFocusIds(taskIds: string[]) {
    const idSet = new Set(taskIds);
    for (const t of tasks) {
      if (!t.completed && idSet.has(t.id) && !t.pinnedToday) {
        await handleUpdateTask(t.id, { pinnedToday: true });
      }
    }
    setActiveView("today");
    setSelectedListId(null);
  }

  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (!newListName.trim()) return;
    const res = await fetch("/api/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newListName.trim(), color: newListColor }),
    });
    const data = (await res.json()) as { list?: TaskList };
    if (res.ok && data.list) {
      setLists((prev) => [...prev, data.list!]);
      setNewListName("");
    }
  }

  async function handleDeleteList(listId: string) {
    const list = listById.get(listId);
    if (!list || !window.confirm(`Delete “${list.name}”? Its tasks will stay in your workspace.`)) return;
    try {
      const res = await fetch(`/api/lists/${listId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
    } catch {
      window.alert("Could not delete this collection. Please try again.");
      return;
    }
    setLists((prev) => prev.filter((l) => l.id !== listId));
    if (selectedListId === listId) setSelectedListId(null);
    setTasks((prev) =>
      prev.map((t) => (t.listId === listId ? { ...t, listId: null } : t))
    );
  }

  async function handleResetDemo() {
    setResettingDemo(true);
    try {
      await fetch("/api/demo-auth", { method: "PUT" });
      const res = await fetch("/api/tasks");
      const data = (await res.json()) as { tasks?: Task[]; lists?: TaskList[] };
      if (data.tasks) setTasks(data.tasks);
      if (data.lists) setLists(data.lists);
    } finally {
      setResettingDemo(false);
    }
  }

  async function handleSignOut() {
    try {
      if (user.isDemo) {
        const res = await fetch("/api/demo-auth", { method: "DELETE" });
        if (!res.ok) throw new Error();
      } else {
        const result = await authClient.signOut();
        if (result.error) throw new Error();
      }
    } catch {
      window.alert("Sign-out failed. Please try again.");
      return;
    }
    router.replace("/auth/sign-in");
    router.refresh();
  }

  const activeCollection = selectedListId ? listById.get(selectedListId) : null;

  async function changeCollection(change: Record<string, unknown>) {
    if (!activeCollection || savingList) return;
    setSavingList(true);
    setListMessage("");
    try {
      const res = await fetch(`/api/lists/${activeCollection.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update the collection.");
      if (data.list) setLists(prev => prev.map(list => list.id === data.list.id ? data.list : list));
      if (data.removed) {
        const removed = new Set<string>(data.removed);
        setTasks(prev => prev.filter(task => !removed.has(task.id)));
      }
      if (change.action === "share") setListMessage(`Shared with ${change.email}. They can view it in their workspace.`);
    } catch (err) {
      setListMessage(err instanceof Error ? err.message : "Could not update the collection.");
    } finally {
      setSavingList(false);
    }
  }

  function reorderTask(source: string, target: string) {
    if (!activeCollection || source === target) return;
    const items = tasks.filter(t => t.listId === activeCollection.id);
    const ranks = new Map(activeCollection.taskOrder?.map((id, i) => [id, i]));
    items.sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity)
      || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const ids = items.map(t => t.id);
    const from = ids.indexOf(source);
    const to = ids.indexOf(target);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, source);
    void changeCollection({ action: "order", taskOrder: ids });
  }

  function renderCollectionsPanel() {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between px-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Collections
          </p>
        </div>

        <ul className="space-y-1">
          {lists.map((l) => {
            const isSelected = selectedListId === l.id;
            const openCount = tasks.filter(
              (t) => !t.completed && t.listId === l.id
            ).length;
            return (
              <li key={l.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setListMessage("");
                    setListFilter("All");
                    setSelectedListId(isSelected ? null : l.id);
                    if (activeView === "completed") setActiveView("all");
                    setMobileCollectionsOpen(false);
                  }}
                  className={`flex min-h-[40px] flex-1 items-center justify-between rounded-xl px-3 py-1.5 text-left text-sm transition cursor-pointer ${
                    isSelected
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: l.color }}
                    />
                    <span className="truncate">{l.name}</span>
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">{openCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteList(l.id)}
                  aria-label={`Delete collection ${l.name}`}
                  className="opacity-70 lg:opacity-0 group-hover:opacity-100 rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-[var(--danger-primary)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        {sharedLists.length > 0 && (
          <section className="space-y-1 px-2"><h2 className="text-sm font-semibold">Shared with you</h2>
            {sharedLists.map(list => <Link key={list.id} href={`/shared/${list.id}`} className="block underline">{list.name}</Link>)}
          </section>
        )}
        {/* Add Collection Mini Form */}
        <form onSubmit={handleCreateList} className="mt-3 space-y-2 px-1 pt-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New collection..."
              aria-label="New collection name"
              className="min-h-[38px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            <button
              type="submit"
              disabled={!newListName.trim()}
              aria-label="Create collection"
              className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {newListName.trim().length > 0 && (
            <div className="flex items-center gap-1.5 px-1">
              {LIST_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewListColor(c)}
                  aria-label={`Select color ${c}`}
                  className={`h-5 w-5 rounded-full transition cursor-pointer ${
                    newListColor === c ? "ring-2 ring-[var(--ink-primary)] ring-offset-1" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-svh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Demo Workspace Notice Bar */}
      {user.isDemo && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft)]/70 px-4 py-2 text-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[var(--ink-primary)]">
              <span className="rounded-md bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Demo Mode
              </span>
              <span>
                You are exploring an isolated Demo Workspace. All manual and AI features are unlocked.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resettingDemo}
                className="inline-flex items-center gap-1 font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{resettingDemo ? "Resetting..." : "Reset Sample Data"}</span>
              </button>
              <Link
                href="/auth/sign-up"
                onClick={async () => {
                  await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});
                }}
                className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <UserPlus className="h-3 w-3" aria-hidden="true" />
                <span>Create Real Account</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[var(--ink-primary)] no-underline"
            >
              <span className="flex h-9 w-9 -rotate-6 items-center justify-center rounded-2xl bg-[var(--accent-primary)] font-editorial text-lg font-semibold text-white shadow-[var(--shadow-card)]">
                P
              </span>
              <span className="font-editorial text-lg font-medium tracking-tight">
                PROGRESS Flow
              </span>
            </Link>
          </div>

          {/* Signature 3-Way AI Comfort Switcher (Manual / Selective AI / Full AI) */}
          <div
            role="group"
            aria-label="AI assistance level"
            className="order-3 flex w-full items-center justify-between rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-[11px] font-medium sm:order-2 sm:w-auto sm:text-xs"
          >
            <button
              type="button"
              onClick={() => handleChangeAiMode("off")}
              aria-pressed={aiMode === "off"}
              title="100% Manual Mode — hides all AI buttons for pure distraction-free work"
              className={`flex-1 sm:flex-initial inline-flex h-8 items-center justify-center gap-1 rounded-full px-2.5 transition cursor-pointer sm:h-9 sm:gap-1.5 sm:px-3.5 ${
                aiMode === "off"
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Feather className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Manual</span>
            </button>

            <button
              type="button"
              onClick={() => handleChangeAiMode("partial")}
              aria-pressed={aiMode === "partial"}
              title="Selective AI — shows non-intrusive opt-in Structure & Subtask previews"
              className={`flex-1 sm:flex-initial inline-flex h-8 items-center justify-center gap-1 rounded-full px-2.5 transition cursor-pointer sm:h-9 sm:gap-1.5 sm:px-3.5 ${
                aiMode === "partial"
                  ? "bg-[var(--bg-surface)] text-[var(--sage-primary)] shadow-2xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Selective AI</span>
            </button>

            <button
              type="button"
              onClick={() => handleChangeAiMode("full")}
              aria-pressed={aiMode === "full"}
              title="Full AI Flow — unlocks Plan My Day & conversational PROGRESS Copilot"
              className={`flex-1 sm:flex-initial inline-flex h-8 items-center justify-center gap-1 rounded-full px-2.5 transition cursor-pointer sm:h-9 sm:gap-1.5 sm:px-3.5 ${
                aiMode === "full"
                  ? "bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-2xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Full AI</span>
            </button>
          </div>

          {/* Right Utilities */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            {aiMode === "full" && (
              <>
                <button
                  type="button"
                  onClick={() => setDailyPlanOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-primary)] transition hover:border-[var(--accent-primary)] cursor-pointer"
                >
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Plan My Day</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCopilotOpen((o) => !o)}
                  aria-expanded={copilotOpen}
                  className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--ink-primary)] px-3.5 text-xs font-semibold text-[var(--bg-canvas)] transition hover:opacity-90 cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copilot</span>
                </button>
              </>
            )}

            <ThemeToggle />

            <button
              type="button"
              onClick={handleSignOut}
              title={`Sign out (${user.name})`}
              aria-label="Sign out"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout Grid */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-8 px-4 pb-8 pt-6 sm:px-6 lg:grid-cols-12 lg:pb-12">
        {/* Desktop Editorial Sidebar */}
        <aside className="hidden lg:col-span-3 lg:flex lg:flex-col lg:gap-6">
          <nav aria-label="Workspace views" className="space-y-1">
            {[
              {
                id: "today" as WorkspaceView,
                label: "Today's Focus",
                icon: Sun,
                count: counts.today,
              },
              {
                id: "upcoming" as WorkspaceView,
                label: "Upcoming",
                icon: CalendarDays,
                count: counts.upcoming,
              },
              {
                id: "all" as WorkspaceView,
                label: "All Open Tasks",
                icon: Inbox,
                count: counts.allOpen,
              },
              {
                id: "completed" as WorkspaceView,
                label: "Completed Journal",
                icon: CheckCircle2,
                count: counts.completed,
              },
            ].map((item) => {
              const Icon = item.icon;
              const isCurrent = activeView === item.id && !selectedListId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setSelectedListId(null);
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
                    isCurrent
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-subtle)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        isCurrent ? "text-[var(--accent-primary)]" : ""
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--ink-muted)]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[var(--border-subtle)] pt-5">
            {renderCollectionsPanel()}
          </div>

          {/* Daily Rhythm Summary Card */}
          <div className="mt-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Signed in as
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-[var(--ink-primary)]">
              {user.name}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <div>
                <p className="text-[var(--ink-muted)]">Completed</p>
                <p className="font-mono-code text-base font-semibold text-[var(--sage-primary)]">
                  {counts.completed}
                </p>
              </div>
              <div>
                <p className="text-[var(--ink-muted)]">Focus logged</p>
                <p className="font-mono-code text-base font-semibold text-[var(--ink-primary)]">
                  {completedTodayMinutes}m
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Editorial Canvas */}
        <main className="lg:col-span-9 space-y-6">
          {/* Editorial Heading */}
          <div className="paper rise-in flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="font-hand text-2xl text-[var(--accent-primary)]">
                {greeting.salutation}, {user.name.split(" ")[0]} ♡
              </p>
              <h1 className="mt-1 font-editorial text-3xl font-medium sm:text-4xl">
                {activeCollection ? (
                  <span className="inline-flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: activeCollection.color }}
                    />
                    {activeCollection.name}
                  </span>
                ) : (
                  <>
                    {activeView === "today" && "One gentle step at a time"}
                    {activeView === "upcoming" && "Coming up"}
                    {activeView === "all" && "Everything on your plate"}
                    {activeView === "completed" && "Look what you've done"}
                  </>
                )}
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {aiMode === "off" &&
                  "Just you and your list. Quiet, simple, yours."}
                {aiMode === "partial" &&
                  "Write it your way. Ask for a hand only when you want one."}
                {aiMode === "full" && greeting.subtitle}
              </p>
            </div>

            {activeView === "today" && !activeCollection && (
              <div className="flex items-center gap-4 sm:flex-col sm:gap-1.5">
                <ProgressRing pct={dayProgress.pct} />
                <p className="text-xs font-medium text-[var(--ink-secondary)]">
                  {dayProgress.doneToday} of {dayProgress.total} done today
                </p>
              </div>
            )}

            {aiMode === "full" && counts.allOpen > 0 && (
              <button
                type="button"
                onClick={() => setDailyPlanOpen(true)}
                className="btn btn-sm self-start sm:hidden !border-[var(--accent-primary)]/40 !bg-[var(--accent-soft)] !text-[var(--accent-primary)]"
              >
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Plan My Day</span>
              </button>
            )}
          </div>

          {activeCollection && (
            <section aria-label="Collection controls" className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {(["All", "Open", "Done"] as const).map(filter => (
                  <button key={filter} type="button" className="btn btn-sm aria-pressed:underline" aria-pressed={filter === listFilter}
                    onClick={() => setListFilter(filter)}>{filter}</button>
                ))}
                <button type="button" className="btn btn-sm" disabled={savingList} onClick={() => {
                  const name = window.prompt("Collection name (up to 60 characters)", activeCollection.name)?.trim();
                  if (name) void changeCollection({ action: "rename", name });
                }}>Rename</button>
                <button type="button" className="btn btn-sm" disabled={savingList || !tasks.some(t => t.listId === selectedListId && t.completed)}
                  onClick={() => {
                    if (window.confirm(`Delete all completed items in “${activeCollection.name}”?`)) void changeCollection({ action: "clear-completed" });
                  }}>Clear completed</button>
                {!user.isDemo && <button type="button" className="btn btn-sm" disabled={savingList} onClick={() => {
                  const email = window.prompt("Share view-only access with this email address")?.trim();
                  if (email) void changeCollection({ action: "share", email });
                }}>Share</button>}
              </div>
              <p role="status" className="text-sm">{listMessage}</p>
            </section>
          )}
          {/* Quick Capture Bar */}
          {activeView !== "completed" && (
            <QuickCapture
              key={selectedListId ?? activeView}
              aiMode={aiMode}
              lists={lists}
              defaultListId={selectedListId}
              defaultPinToday={!selectedListId && activeView === "today"}
              onCreateTask={handleCreateTask}
              onCreateBatch={handleCreateBatch}
            />
          )}

          {/* Semantic <search> and Priority Filter Bar (Modern Web Guidance) */}
          <search aria-label="Filter tasks" className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoCorrect="off"
                spellCheck={false}
                placeholder="Search tasks or #tags..."
                aria-label="Search tasks"
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "urgent", "high", "medium", "low"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(p)}
                  aria-pressed={priorityFilter === p}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-medium capitalize transition cursor-pointer ${
                    priorityFilter === p
                      ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {p === "all" ? "All priorities" : p}
                </button>
              ))}
            </div>
          </search>

          {/* Tasks List */}
          {visibleTasks.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 px-5 py-9 text-center sm:py-12">
              <p className="font-editorial text-2xl text-[var(--ink-primary)]">
                {activeView === "completed"
                  ? "No completed tasks yet"
                  : searchQuery || priorityFilter !== "all"
                    ? "No tasks match your current filter"
                    : "A clear, quiet page"}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">
                {activeView === "today"
                  ? "Add a commitment above or pin an open task from All Tasks to bring it into Today’s Focus."
                  : "Capture your next task above at your own pace."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleTasks.map((task, index) => (
                <div key={task.id} onDragOver={activeCollection ? e => e.preventDefault() : undefined}
                  onDrop={activeCollection ? e => {
                    e.preventDefault();
                    reorderTask(e.dataTransfer.getData("text/plain"), task.id);
                  } : undefined}>
                  {activeCollection && <div className="flex items-center gap-2 pb-1 text-xs">
                    <span draggable={!savingList} onDragStart={e => e.dataTransfer.setData("text/plain", task.id)}
                      className="cursor-grab px-2" title="Drag to reorder">⠿ Drag</span>
                    <button type="button" disabled={savingList || index === 0} aria-label={`Move ${task.title} up`}
                      onClick={() => reorderTask(task.id, visibleTasks[index - 1].id)}>↑</button>
                    <button type="button" disabled={savingList || index === visibleTasks.length - 1} aria-label={`Move ${task.title} down`}
                      onClick={() => reorderTask(task.id, visibleTasks[index + 1].id)}>↓</button>
                  </div>}
                  <TaskCard
                  task={task}
                  list={task.listId ? listById.get(task.listId) : undefined}
                  aiMode={aiMode}
                  onUpdate={handleUpdateTask}
                  onDelete={handleDeleteTask}
                  onOpenEdit={setEditingTask}
                  onOpenFocus={setFocusTask}
                />
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Thumb-Friendly Bottom Navigation */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 pb-1.5 shadow-[var(--shadow-float)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 pt-1.5">
          {[
            { id: "today" as WorkspaceView, label: "Today", icon: Sun },
            { id: "upcoming" as WorkspaceView, label: "Upcoming", icon: CalendarDays },
            { id: "all" as WorkspaceView, label: "All", icon: Inbox },
            { id: "completed" as WorkspaceView, label: "Done", icon: CheckCircle2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id && !selectedListId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setSelectedListId(null);
                }}
                className={`flex min-h-[48px] min-w-[56px] flex-col items-center justify-center rounded-2xl px-2 text-[11px] font-medium cursor-pointer ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileCollectionsOpen(true)}
            className={`flex min-h-[48px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-medium cursor-pointer ${
              selectedListId
                ? "text-[var(--accent-primary)]"
                : "text-[var(--ink-secondary)]"
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span className="mt-0.5">Lists</span>
          </button>

          {aiMode === "full" && (
            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              className="flex min-h-[48px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-semibold text-[var(--accent-primary)] cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span className="mt-0.5">Copilot</span>
            </button>
          )}
        </div>
      </nav>

      <SiteFooter />

      {/* Modals & Drawers */}
      <NativeDialog
        open={mobileCollectionsOpen}
        onClose={() => setMobileCollectionsOpen(false)}
        titleId={mobileCollectionsDialogId}
        title="Collections"
        subtitle="Filter tasks by project or create a custom collection."
      >
        {renderCollectionsPanel()}
      </NativeDialog>

      <TaskEditorDialog
        task={editingTask}
        lists={lists}
        onClose={() => setEditingTask(null)}
        onSave={handleUpdateTask}
      />

      <FocusTimerDialog
        task={focusTask}
        onClose={() => setFocusTask(null)}
        onUpdate={handleUpdateTask}
      />

      <DailyPlanDialog
        open={dailyPlanOpen}
        tasks={tasks.filter((t) => !t.completed)}
        onClose={() => setDailyPlanOpen(false)}
        onApplyFocusIds={handleApplyFocusIds}
      />

      <AiCopilotDrawer
        open={copilotOpen && aiMode === "full"}
        onClose={() => setCopilotOpen(false)}
        onCreateTask={handleCreateTask}
      />
    </div>
  );
}
