export type Priority = "low" | "medium" | "high" | "urgent";

export type AiMode = "off" | "partial" | "full";

export type WorkspaceView = "today" | "upcoming" | "all" | "completed";

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  position: number;
}

export interface TaskList {
  taskOrder?: string[];
  id: string;
  userId: string;
  name: string;
  color: string;
  icon: string;
  position: number;
}

export interface Task {
  id: string;
  userId: string;
  listId: string | null;
  title: string;
  description: string;
  priority: Priority;
  completed: boolean;
  pinnedToday: boolean;
  dueDate: string | null; // ISO date string YYYY-MM-DD or full ISO
  estimatedMinutes: number | null;
  tags: string[];
  aiGenerated: boolean;
  subtasks: Subtask[];
  createdAt: string;
  updatedAt: string;
}

export interface UserIdentity {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  emailVerified?: boolean;
}

export interface UserPreferences {
  userId: string;
  aiMode: AiMode;
  dailyFocusGoalMinutes: number;
}

export interface DraftTaskSuggestion {
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
  estimatedMinutes: number | null;
  tags: string[];
  subtasks: string[];
}

export interface DailyPlanSuggestion {
  greeting: string;
  rationale: string;
  topFocusTaskIds: string[];
  quickWinTaskIds: string[];
  deferTaskIds: string[];
  scheduleBlocks: Array<{
    timeLabel: string;
    taskId: string | null;
    title: string;
    minutes: number;
    note: string;
  }>;
}

export interface CopilotProposal {
  action: "create_task";
  task: DraftTaskSuggestion;
}
