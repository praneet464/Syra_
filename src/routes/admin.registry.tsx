import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import {
  ClipboardCheck,
  Calendar,
  Trash2,
  Award,
  CheckCircle2,
  AlertCircle,
  Shield,
  Layers,
  Check,
  Github,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { RewardsLayout } from "@/components/RewardsLayout";
import { CoinIcon } from "@/components/CoinIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { getCurrentUser, getIsSignedIn } from "@/lib/auth-helpers";
import { useTasksStore, type TaskItem } from "@/lib/tasks-store";

export const Route = createFileRoute("/admin/registry")({
  ssr: false,
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    if (!isAuthed) {
      throw redirect({
        to: "/auth",
        search: { redirect: "/admin/registry" },
      });
    }
    if (user?.role !== "admin") {
      throw redirect({
        to: "/staff/dashboard",
      });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Task Registry & Evaluations" },
      {
        name: "description",
        content: "Review deliverables, inspect assignee list, and evaluate completed tasks.",
      },
    ],
  }),
  component: AdminRegistryPage,
});

function AdminRegistryPage() {
  const currentUser = getCurrentUser();
  const { tasks, updateStatus, updateTask, deleteTask, evaluateTask } = useTasksStore();

  // Edit Deadline Modal State
  const [editTask, setEditTask] = useState<TaskItem | null>(null);
  const [newDeadline, setNewDeadline] = useState("");

  const handleEvaluate = (taskId: string) => {
    const res = evaluateTask(taskId);
    if (res) {
      const { breakdown, awardedUsers } = res;
      const timingLabel = breakdown.isOnTime
        ? "On-time delivery (+10 pts bonus)"
        : "Late delivery (-10 pts penalty)";

      toast.success(`Task evaluated: ${timingLabel}`, {
        description: `Awarded ${breakdown.totalAwarded} pts to ${awardedUsers.map((u) => u.name).join(", ")}.`,
      });
    }
  };

  const handleSaveDeadline = () => {
    if (!editTask || !newDeadline) return;
    updateTask(editTask.id, { deadline: newDeadline });
    toast.success("Task deadline updated successfully.");
    setEditTask(null);
  };

  const isOverdue = (deadlineStr: string, status: string) => {
    if (status === "Completed") return false;
    return new Date(deadlineStr).getTime() < Date.now();
  };

  const getTaskAssigneeNames = (task: TaskItem) => {
    if (task.assignees && task.assignees.length > 0) {
      return task.assignees.map((a) => a.name).join(", ");
    }
    return task.assignedToName || task.assignedTo;
  };

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "Completed").length;
  const pendingTasks = tasks.filter((t) => t.status === "Pending").length;
  const inProgressTasks = tasks.filter((t) => t.status === "In progress").length;

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3 shadow-2xs">
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>Admin Management</span>
              <span className="text-amber-700/80 font-mono text-[10px]">
                ({currentUser?.sid || "ADM-001"})
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Task Registry & Evaluations
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Review deliverables, inspect assignee list, and approve completed tasks to trigger automatic bonus/penalty points.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">
              Total: {totalTasks}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              Completed: {completedTasks}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200">
              Pending: {pendingTasks}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
              In Progress: {inProgressTasks}
            </span>
          </div>
        </div>

        {/* Task Registry & Status Table */}
        <section className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Task Registry & Evaluations</h2>
              <p className="text-xs text-slate-500 font-medium">
                Review deliverables, inspect assignee list, and approve completed tasks to trigger automatic bonus/penalty points.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-400">Total: {tasks.length} tasks</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3">Task & Project</th>
                  <th className="py-3 px-3">Assigned Employees</th>
                  <th className="py-3 px-3">Deadline</th>
                  <th className="py-3 px-3">Base Coins</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No tasks found in registry. Create one from the Tasks page.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => {
                    const overdue = isOverdue(task.deadline, task.status);
                    const isCompleted = task.status === "Completed";
                    const assigneeNames = getTaskAssigneeNames(task);

                    return (
                      <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-3 max-w-[260px]">
                          <p className="font-bold text-slate-900 truncate">{task.title}</p>
                          <p className="text-[11px] text-slate-400 truncate">{task.project}</p>
                          {task.githubUrl && (
                            <a
                              href={task.githubUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold hover:underline max-w-full truncate"
                              title={task.githubUrl}
                            >
                              <Github className="w-3 h-3 shrink-0" />
                              <span className="truncate">GitHub Deliverable</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            </a>
                          )}
                          {task.submissionDescription && (
                            <p
                              className="mt-1 text-[11px] text-slate-600 line-clamp-2"
                              title={task.submissionDescription}
                            >
                              {task.submissionDescription}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-3 max-w-[200px]">
                          <div className="flex flex-wrap gap-1">
                            {task.assignees && task.assignees.length > 0 ? (
                              task.assignees.map((a) => (
                                <span
                                  key={a.email}
                                  className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold"
                                >
                                  {a.name}
                                </span>
                              ))
                            ) : (
                              <span className="font-semibold text-slate-700">{assigneeNames}</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1.5 font-medium">
                            {overdue ? (
                              <span className="text-rose-600 font-bold flex items-center gap-1 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Overdue (Late)
                              </span>
                            ) : (
                              <span className="text-slate-600 font-mono text-[11px]">
                                {new Date(task.deadline).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1 font-extrabold text-slate-900">
                            <CoinIcon size={14} />
                            <span>+{task.rewardCoins}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <Select
                            value={task.status}
                            onValueChange={(val: string) =>
                              updateStatus(task.id, val as TaskItem["status"])
                            }
                          >
                            <SelectTrigger className="h-7 w-[130px] text-[11px] font-bold bg-slate-50 border-slate-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white border-slate-200 text-xs">
                              <SelectItem value="Pending">Pending</SelectItem>
                              <SelectItem value="In progress">In progress</SelectItem>
                              <SelectItem value="Completed">Completed</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isCompleted && !task.isEvaluated && (
                              <Button
                                size="sm"
                                onClick={() => handleEvaluate(task.id)}
                                className="h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] rounded-lg shadow-2xs cursor-pointer"
                                title="Approve completed task and award points"
                              >
                                <Award className="w-3.5 h-3.5 mr-1" />
                                Evaluate
                              </Button>
                            )}

                            {task.isEvaluated && (
                              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Evaluated ({task.pointsBreakdown?.totalAwarded ?? task.rewardCoins} pts)
                              </span>
                            )}

                            <button
                              onClick={() => {
                                setEditTask(task);
                                setNewDeadline(task.deadline);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                              title="Edit Deadline"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (confirm(`Delete task "${task.title}"?`)) {
                                  deleteTask(task.id);
                                  toast.info("Task deleted.");
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete Task"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Edit Deadline Modal */}
        {editTask && (
          <Dialog open={!!editTask} onOpenChange={(open) => !open && setEditTask(null)}>
            <DialogContent className="sm:max-w-md bg-white border-slate-200 text-slate-900">
              <DialogHeader>
                <DialogTitle className="text-base font-extrabold">Adjust Task Deadline</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-3">
                <p className="text-xs text-slate-600 font-medium">
                  Modifying delivery timeline for:{" "}
                  <strong className="text-slate-900">{editTask.title}</strong>
                </p>
                <div className="space-y-1">
                  <Label htmlFor="edit-deadline" className="text-xs font-bold text-slate-700">
                    New Deadline (Date & Time)
                  </Label>
                  <Input
                    id="edit-deadline"
                    type="datetime-local"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="bg-slate-50 border-slate-200 text-xs"
                  />
                </div>
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditTask(null)}
                  className="text-xs border-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveDeadline}
                  className="text-xs bg-[#1f6fd1] hover:bg-[#1a5eb2] text-white font-bold"
                >
                  Save New Deadline
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </RewardsLayout>
  );
}
