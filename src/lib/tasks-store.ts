import { useState, useEffect } from "react";
import { staffHubService } from "./staffhub-service";
import { getIsAdmin } from "./auth-helpers";

export interface TaskAssignee {
  email: string;
  name: string;
}

export interface TaskPointsBreakdown {
  basePoints: number;
  bonusPoints: number;
  penaltyPoints: number;
  totalAwarded: number;
  isOnTime: boolean;
}

export interface TaskItem {
  id: string;
  project: string;
  title: string;
  description: string;
  assignedTo: string; // Primary email or comma-separated emails
  assignedToName: string;
  assignees?: TaskAssignee[];
  deadline: string; // ISO string e.g. "2026-10-30T17:00"
  status: "Pending" | "In progress" | "Completed";
  rewardCoins: number;
  isEvaluated: boolean;
  evaluatedAt?: string;
  pointsBreakdown?: TaskPointsBreakdown;
  githubUrl?: string | undefined;
  submissionDescription?: string | undefined;
  submittedAt?: string | undefined;
  submittedBy?: string | undefined;
}

export function isValidGithubUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname.split("/").filter(Boolean);
    const isGithubHost =
      host === "github.com" || host === "www.github.com" || host === "gist.github.com";
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      isGithubHost &&
      segments.length >= 2
    );
  } catch {
    return false;
  }
}

export interface PointHistoryItem {
  id: string;
  email: string;
  name: string;
  amount: number;
  type: "task_completion" | "on_time_bonus" | "late_penalty" | "manual_adjustment";
  reason: string;
  date: string;
  balanceAfter: number;
  taskId?: string;
  taskTitle?: string;
}

const TASKS_STORAGE_KEY = "staffhub_shared_tasks_v2";
const BALANCES_STORAGE_KEY = "staffhub_user_balances_v2";
const POINT_HISTORY_STORAGE_KEY = "staffhub_point_history_v2";

const DEMO_EMAILS = [
  "gokul.p@staffhub.enterprise",
  "priya.s@staffhub.enterprise",
  "alex.morgan@staffhub.internal",
  "emma.watson@staffhub.internal",
  "marcus.chen@staffhub.internal",
  "sophia.rodriguez@staffhub.internal",
  "david.miller@staffhub.internal",
  "ananya@staffhub.com",
];

const INITIAL_TASKS: TaskItem[] = [];

const INITIAL_BALANCES: Record<string, number> = {};

const INITIAL_POINT_HISTORY: PointHistoryItem[] = [];

function dispatchSyncEvent() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("staffhub-tasks-changed"));
  }
}

export function isTaskAssignedToUser(task: TaskItem, userEmail: string): boolean {
  if (!userEmail) return false;
  const target = userEmail.toLowerCase().trim();
  if (task.assignedTo && task.assignedTo.toLowerCase().includes(target)) {
    return true;
  }
  if (task.assignees && task.assignees.some((a) => a.email.toLowerCase().trim() === target)) {
    return true;
  }
  return false;
}

export function getTaskAssigneeNames(task: TaskItem): string {
  if (task.assignees && task.assignees.length > 0) {
    return task.assignees.map((a) => a.name).join(", ");
  }
  return task.assignedToName || task.assignedTo || "Unassigned";
}

export function getSharedTasks(): TaskItem[] {
  if (typeof window === "undefined") return INITIAL_TASKS;
  const raw = localStorage.getItem(TASKS_STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(INITIAL_TASKS));
    return INITIAL_TASKS;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (t: TaskItem) =>
          !DEMO_EMAILS.some(
            (demo) =>
              t.assignedTo?.toLowerCase().includes(demo) ||
              t.assignees?.some((a) => a.email.toLowerCase() === demo),
          ),
      );
    }
    return INITIAL_TASKS;
  } catch {
    return INITIAL_TASKS;
  }
}

export function saveSharedTasks(tasks: TaskItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  dispatchSyncEvent();
}

export function getUserBalances(): Record<string, number> {
  if (typeof window === "undefined") return INITIAL_BALANCES;
  const raw = localStorage.getItem(BALANCES_STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(BALANCES_STORAGE_KEY, JSON.stringify(INITIAL_BALANCES));
    return INITIAL_BALANCES;
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const cleaned: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (!DEMO_EMAILS.includes(k.toLowerCase()) && typeof v === "number") {
          cleaned[k] = v;
        }
      }
      return cleaned;
    }
    return INITIAL_BALANCES;
  } catch {
    return INITIAL_BALANCES;
  }
}

export function getUserBalance(email: string): number {
  const balances = getUserBalances();
  const normalized = email.toLowerCase().trim();
  return balances[normalized] ?? balances[email] ?? 0;
}

export function addUserCoins(email: string, coinsToAdd: number): number {
  const balances = getUserBalances();
  const normalized = email.toLowerCase().trim();
  const current = balances[normalized] ?? balances[email] ?? 0;
  const next = Math.max(0, current + coinsToAdd);
  balances[normalized] = next;
  balances[email] = next;
  if (typeof window !== "undefined") {
    localStorage.setItem(BALANCES_STORAGE_KEY, JSON.stringify(balances));
    localStorage.setItem("staffhub_rewards_coins_v1", String(next));
    dispatchSyncEvent();
  }
  return next;
}

export function getPointHistory(): PointHistoryItem[] {
  if (typeof window === "undefined") return INITIAL_POINT_HISTORY;
  const raw = localStorage.getItem(POINT_HISTORY_STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(POINT_HISTORY_STORAGE_KEY, JSON.stringify(INITIAL_POINT_HISTORY));
    return INITIAL_POINT_HISTORY;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((h: PointHistoryItem) => !DEMO_EMAILS.includes(h.email.toLowerCase()));
    }
    return INITIAL_POINT_HISTORY;
  } catch {
    return INITIAL_POINT_HISTORY;
  }
}

export function savePointHistory(history: PointHistoryItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(POINT_HISTORY_STORAGE_KEY, JSON.stringify(history));
  dispatchSyncEvent();
}

export function addPointHistoryEntry(
  entry: Omit<PointHistoryItem, "id" | "date" | "balanceAfter"> & { date?: string; balanceAfter?: number },
): PointHistoryItem {
  const history = getPointHistory();
  const balanceAfter = entry.balanceAfter ?? getUserBalance(entry.email);
  const formattedDate =
    entry.date ||
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const newEntry: PointHistoryItem = {
    ...entry,
    id: `pt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    date: formattedDate,
    balanceAfter,
  };

  savePointHistory([newEntry, ...history]);
  return newEntry;
}

export function adjustUserPoints(
  email: string,
  name: string,
  amount: number,
  reason: string,
): { newBalance: number; entry: PointHistoryItem } {
  const newBalance = addUserCoins(email, amount);
  const entry = addPointHistoryEntry({
    email,
    name,
    amount,
    type: "manual_adjustment",
    reason: reason.trim() || (amount >= 0 ? "Manual points award by leadership" : "Manual points deduction"),
    balanceAfter: newBalance,
  });
  return { newBalance, entry };
}

export function createSharedTask(
  taskData: Omit<TaskItem, "id" | "isEvaluated">,
  requireAdmin: boolean = false,
): { success: boolean; task?: TaskItem; error?: string } {
  if (requireAdmin && !getIsAdmin()) {
    return { success: false, error: "Only administrators can assign new tasks." };
  }

  const tasks = getSharedTasks();
  const assignees = taskData.assignees && taskData.assignees.length > 0
    ? taskData.assignees
    : [{ email: taskData.assignedTo, name: taskData.assignedToName }];

  const newTask: TaskItem = {
    ...taskData,
    assignees,
    assignedTo: assignees.map((a) => a.email).join(", "),
    assignedToName: assignees.map((a) => a.name).join(", "),
    id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    isEvaluated: false,
  };

  saveSharedTasks([newTask, ...tasks]);
  return { success: true, task: newTask };
}

export function updateSharedTaskStatus(id: string, status: TaskItem["status"]): void {
  const tasks = getSharedTasks();
  const updated = tasks.map((t) => (t.id === id ? { ...t, status } : t));
  saveSharedTasks(updated);
}

export function updateSharedTask(id: string, updates: Partial<TaskItem>): void {
  const tasks = getSharedTasks();
  const updated = tasks.map((t) => (t.id === id ? { ...t, ...updates } : t));
  saveSharedTasks(updated);
}

export function submitSharedTaskDeliverable(
  id: string,
  payload: {
    githubUrl: string;
    submissionDescription: string;
    submittedBy?: string | undefined;
  },
): { success: boolean; error?: string } {
  const cleanUrl = payload.githubUrl.trim();
  const cleanDesc = payload.submissionDescription.trim();
  if (!isValidGithubUrl(cleanUrl)) {
    return {
      success: false,
      error:
        "The given link is not acceptable. Please enter a valid GitHub link (e.g. https://github.com/username/repo).",
    };
  }
  if (!cleanDesc) {
    return {
      success: false,
      error: "Please provide a project description for your submission.",
    };
  }

  const tasks = getSharedTasks();
  const submittedAt = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const updated = tasks.map((t) =>
    t.id === id
      ? {
          ...t,
          githubUrl: cleanUrl,
          submissionDescription: cleanDesc,
          submittedAt,
          submittedBy: payload.submittedBy || t.submittedBy,
          status: "Completed" as const,
        }
      : t,
  );
  saveSharedTasks(updated);
  return { success: true };
}

export function deleteSharedTask(id: string): void {
  const tasks = getSharedTasks();
  const updated = tasks.filter((t) => t.id !== id);
  saveSharedTasks(updated);
}

export function evaluateSharedTask(id: string): {
  task: TaskItem;
  breakdown: TaskPointsBreakdown;
  awardedUsers: Array<{ email: string; name: string; newBalance: number }>;
} | null {
  const tasks = getSharedTasks();
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;

  // Determine on-time vs late delivery
  const deadlineTime = new Date(task.deadline).getTime();
  const now = Date.now();
  const isOnTime = !isNaN(deadlineTime) ? now <= deadlineTime : true;

  const basePoints = Number(task.rewardCoins) || 30;
  const bonusPoints = isOnTime ? 10 : 0;
  const penaltyPoints = isOnTime ? 0 : 10;
  const netPoints = Math.max(5, basePoints + bonusPoints - penaltyPoints);

  const breakdown: TaskPointsBreakdown = {
    basePoints,
    bonusPoints,
    penaltyPoints,
    totalAwarded: netPoints,
    isOnTime,
  };

  const evalDate = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const updated = tasks.map((t) =>
    t.id === id
      ? {
          ...t,
          status: "Completed" as const,
          isEvaluated: true,
          evaluatedAt: evalDate,
          pointsBreakdown: breakdown,
        }
      : t,
  );
  saveSharedTasks(updated);

  // Award to all assigned employees
  const targetAssignees = task.assignees && task.assignees.length > 0
    ? task.assignees
    : [{ email: task.assignedTo, name: task.assignedToName }];

  const awardedUsers: Array<{ email: string; name: string; newBalance: number }> = [];

  for (const assignee of targetAssignees) {
    const newBal = addUserCoins(assignee.email, netPoints);
    awardedUsers.push({ email: assignee.email, name: assignee.name, newBalance: newBal });

    const reason = isOnTime
      ? `Task approved: "${task.title}" (Base: ${basePoints} pts + On-Time Bonus: +10 pts)`
      : `Task approved: "${task.title}" (Base: ${basePoints} pts - Late Penalty: -10 pts)`;

    addPointHistoryEntry({
      email: assignee.email,
      name: assignee.name,
      amount: netPoints,
      type: "task_completion",
      reason,
      date: evalDate,
      balanceAfter: newBal,
      taskId: task.id,
      taskTitle: task.title,
    });
  }

  return {
    task: {
      ...task,
      status: "Completed",
      isEvaluated: true,
      evaluatedAt: evalDate,
      pointsBreakdown: breakdown,
    },
    breakdown,
    awardedUsers,
  };
}

export function useTasksStore() {
  const [tasks, setTasks] = useState<TaskItem[]>(getSharedTasks);
  const [balances, setBalances] = useState<Record<string, number>>(getUserBalances);
  const [pointHistory, setPointHistory] = useState<PointHistoryItem[]>(getPointHistory);

  useEffect(() => {
    const handleSync = () => {
      setTasks(getSharedTasks());
      setBalances(getUserBalances());
      setPointHistory(getPointHistory());
    };

    window.addEventListener("staffhub-tasks-changed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("staffhub-tasks-changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  return {
    tasks,
    balances,
    pointHistory,
    getTasksForStaff: (email: string) => tasks.filter((t) => isTaskAssignedToUser(t, email)),
    createTask: createSharedTask,
    updateStatus: updateSharedTaskStatus,
    updateTask: updateSharedTask,
    submitTaskDeliverable: submitSharedTaskDeliverable,
    deleteTask: deleteSharedTask,
    evaluateTask: evaluateSharedTask,
    getUserBalance,
    adjustUserPoints,
  };
}
