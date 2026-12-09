import { useState, useEffect } from "react";
import { getIsAdmin } from "./auth-helpers";
import { addUserCoins, addPointHistoryEntry, isValidGithubUrl } from "./tasks-store";

export interface ProblemStatement {
  id: string;
  title: string;
  description: string;
  department: string;
  rewardCoins: number;
  assignedTo?: string | undefined; // Email
  assignedToName?: string | undefined;
  status: "Open" | "Assigned" | "In Review" | "Resolved";
  createdAt: string;
  githubUrl?: string | undefined;
  projectDescription?: string | undefined;
  submittedAt?: string | undefined;
  submittedBy?: string | undefined;
}

const STORAGE_KEY = "staffhub_problem_statements_v2";

const INITIAL_PROBLEM_STATEMENTS: ProblemStatement[] = [];

const LEGACY_SAMPLE_IDS = new Set(["prob-1", "prob-2", "prob-3"]);

function dispatchSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("staffhub-problem-statements-changed"));
  }
}

export function getProblemStatements(): ProblemStatement[] {
  if (typeof window === "undefined") return INITIAL_PROBLEM_STATEMENTS;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PROBLEM_STATEMENTS));
    return INITIAL_PROBLEM_STATEMENTS;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item: ProblemStatement) => !LEGACY_SAMPLE_IDS.has(item.id));
    }
    return INITIAL_PROBLEM_STATEMENTS;
  } catch {
    return INITIAL_PROBLEM_STATEMENTS;
  }
}

export function saveProblemStatements(items: ProblemStatement[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  dispatchSync();
}

export function createProblemStatement(
  statement: Omit<ProblemStatement, "id" | "createdAt" | "status"> & { status?: ProblemStatement["status"] },
): { success: boolean; item?: ProblemStatement; error?: string } {
  if (!getIsAdmin()) {
    return { success: false, error: "Unauthorized: Only administrators can create problem statements." };
  }

  const items = getProblemStatements();
  const newItem: ProblemStatement = {
    ...statement,
    id: `prob-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    status: statement.status || (statement.assignedTo ? "Assigned" : "Open"),
    createdAt: new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }),
  };

  saveProblemStatements([newItem, ...items]);
  return { success: true, item: newItem };
}

export function assignProblemStatement(
  id: string,
  assigneeEmail: string,
  assigneeName: string,
): { success: boolean; error?: string } {
  if (!getIsAdmin()) {
    return { success: false, error: "Unauthorized: Only administrators can assign problem statements." };
  }

  const items = getProblemStatements();
  const updated = items.map((item) =>
    item.id === id
      ? {
          ...item,
          assignedTo: assigneeEmail,
          assignedToName: assigneeName,
          status: "Assigned" as const,
        }
      : item,
  );

  saveProblemStatements(updated);
  return { success: true };
}

export function updateProblemStatementStatus(
  id: string,
  status: ProblemStatement["status"],
): { success: boolean; error?: string } {
  const items = getProblemStatements();
  const updated = items.map((item) => (item.id === id ? { ...item, status } : item));
  saveProblemStatements(updated);
  return { success: true };
}

export function submitProblemStatementSolution(
  id: string,
  payload: {
    githubUrl: string;
    projectDescription: string;
    submittedBy?: string | undefined;
  },
): { success: boolean; error?: string } {
  const cleanUrl = payload.githubUrl.trim();
  const cleanDesc = payload.projectDescription.trim();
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
      error: "Please enter a project description explaining your solution.",
    };
  }

  const submittedAt = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const items = getProblemStatements();
  const updated = items.map((item) =>
    item.id === id
      ? {
          ...item,
          githubUrl: cleanUrl,
          projectDescription: cleanDesc,
          submittedAt,
          submittedBy: payload.submittedBy || item.assignedToName || item.assignedTo,
          status: "In Review" as const,
        }
      : item,
  );
  saveProblemStatements(updated);
  return { success: true };
}

export function approveProblemStatement(id: string): {
  success: boolean;
  error?: string;
  newBalance?: number | undefined;
} {
  if (!getIsAdmin()) {
    return { success: false, error: "Unauthorized: Only administrators can approve solutions." };
  }
  const items = getProblemStatements();
  const target = items.find((item) => item.id === id);
  if (!target) {
    return { success: false, error: "Problem statement not found." };
  }
  if (target.status === "Resolved") {
    return { success: false, error: "This problem statement is already resolved." };
  }

  const updated = items.map((item) =>
    item.id === id ? { ...item, status: "Resolved" as const } : item,
  );
  saveProblemStatements(updated);

  let newBalance: number | undefined;
  if (target.assignedTo) {
    const pts = Number(target.rewardCoins) || 0;
    newBalance = addUserCoins(target.assignedTo, pts);
    addPointHistoryEntry({
      email: target.assignedTo,
      name: target.assignedToName || target.assignedTo,
      amount: pts,
      type: "task_completion",
      reason: `Problem Statement Resolved: "${target.title}"`,
      balanceAfter: newBalance,
      taskId: target.id,
      taskTitle: target.title,
    });
  }

  return { success: true, newBalance };
}

export function deleteProblemStatement(id: string): { success: boolean; error?: string } {
  if (!getIsAdmin()) {
    return { success: false, error: "Unauthorized: Only administrators can delete problem statements." };
  }
  const items = getProblemStatements();
  saveProblemStatements(items.filter((i) => i.id !== id));
  return { success: true };
}

export function useProblemStatementsStore() {
  const [problemStatements, setProblemStatements] = useState<ProblemStatement[]>(getProblemStatements);

  useEffect(() => {
    const handleSync = () => {
      setProblemStatements(getProblemStatements());
    };
    window.addEventListener("staffhub-problem-statements-changed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("staffhub-problem-statements-changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  return {
    problemStatements,
    createProblemStatement,
    assignProblemStatement,
    updateStatus: updateProblemStatementStatus,
    submitSolution: submitProblemStatementSolution,
    approveProblemStatement,
    deleteProblemStatement,
  };
}
