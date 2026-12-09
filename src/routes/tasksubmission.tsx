import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ListTodo,
  CheckCircle2,
  ClipboardX,
  FolderCheck,
  Plus,
  Send,
  CalendarDays,
  Clock,
  Award,
  AlertCircle,
  Shield,
  Github,
  ExternalLink,
  Edit3,
} from "lucide-react";
import { toast } from "sonner";
import { CoinIcon } from "@/components/CoinIcon";
import { RewardsLayout } from "@/components/RewardsLayout";
import { TaskDeliverableModal } from "@/components/TaskDeliverableModal";
import { Button } from "@/components/ui/button";
import { useCurrentUser, useIsSignedIn, getIsSignedIn, getCurrentUser } from "@/lib/auth-helpers";
import { useTasksStore, isTaskAssignedToUser, type TaskItem } from "@/lib/tasks-store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/tasksubmission")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({ to: "/auth", search: { redirect: "/tasksubmission" } });
    }
    const user = getCurrentUser();
    if (user?.role === "admin") {
      throw redirect({ to: "/admin/tasks" });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Tasks & Deliverables" },
      {
        name: "description",
        content: "View task assignments, update deliverable progress, and track evaluated submissions.",
      },
    ],
  }),
  component: TaskSubmissionPage,
});

function TaskSubmissionPage() {
  const navigate = useNavigate();
  const isSignedIn = useIsSignedIn();
  const currentUser = useCurrentUser();
  const currentEmail = currentUser?.email || "";

  const { tasks, updateStatus } = useTasksStore();
  const [submitModalTask, setSubmitModalTask] = useState<TaskItem | null>(null);

  // View tasks assigned to employee
  const visibleTasks = tasks.filter((t) => isTaskAssignedToUser(t, currentEmail));
  const activeTasks = visibleTasks.filter((t) => t.status !== "Completed");
  const completedTasks = visibleTasks.filter((t) => t.status === "Completed");

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold mb-3 shadow-2xs">
              <ListTodo className="w-3.5 h-3.5" />
              <span>Deliverables Tracker</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Tasks & Deliverables
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              View your assigned tasks, meet deadlines, and submit completed progress for evaluation.
            </p>
          </div>
        </div>

        {/* Two Columns: "Tasks" and "Evaluated" */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Column 1: Active Tasks */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <ListTodo className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-extrabold text-slate-900">Active Tasks</h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200/80 text-slate-700">
                {activeTasks.length} Assigned
              </span>
            </div>

            {activeTasks.length === 0 ? (
              /* Empty State Card */
              <div className="rounded-2xl bg-white border border-slate-200/90 p-8 sm:p-12 text-center shadow-sm flex flex-col items-center justify-center min-h-[300px]">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-4">
                  <ClipboardX className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No active tasks pending</h3>
                <p className="text-xs text-slate-500 mt-1.5 max-w-xs leading-relaxed">
                  You are all caught up! When new tasks or sprint milestones are assigned by administration, they will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeTasks.map((task) => {
                  const isOverdue = new Date(task.deadline).getTime() < Date.now();

                  return (
                    <div
                      key={task.id}
                      className={`rounded-2xl bg-white p-5 border shadow-sm space-y-3 transition-all ${
                        isOverdue ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-extrabold text-slate-900">{task.title}</h4>
                            {isOverdue && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 font-extrabold text-[9px] uppercase border border-rose-200">
                                Overdue
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-slate-400">
                            {task.project}
                          </span>
                        </div>

                        <div className="inline-flex items-center gap-1 font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                          <CoinIcon size={14} />
                          <span className="text-xs">+{task.rewardCoins}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500 leading-relaxed">{task.description}</p>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            Deadline:{" "}
                            {new Date(task.deadline).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </span>

                        {/* Status update control + Submit Deliverable button */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <Select
                            value={task.status}
                            onValueChange={(val: string) => {
                              if (!isSignedIn) {
                                navigate({ to: "/auth", search: { redirect: "/tasksubmission" } });
                                return;
                              }
                              const newStatus = val as TaskItem["status"];
                              if (newStatus === "Completed") {
                                setSubmitModalTask(task);
                                return;
                              }
                              updateStatus(task.id, newStatus);
                              toast.success(`Task status updated to ${newStatus}`);
                            }}
                          >
                            <SelectTrigger className="h-7 text-xs bg-slate-50 border-slate-200 font-bold min-w-[125px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white border-slate-200">
                              <SelectItem value="Pending">Pending</SelectItem>
                              <SelectItem value="In progress">In progress</SelectItem>
                              <SelectItem value="Completed">Submit Completed</SelectItem>
                            </SelectContent>
                          </Select>

                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              if (!isSignedIn) {
                                navigate({ to: "/auth", search: { redirect: "/tasksubmission" } });
                                return;
                              }
                              setSubmitModalTask(task);
                            }}
                            className="h-7 px-2.5 bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-[11px] gap-1 cursor-pointer"
                          >
                            <Github className="w-3 h-3" />
                            <span>Submit Link</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Column 2: Evaluated Deliverables */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-extrabold text-slate-900">Evaluated Deliverables</h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                {completedTasks.length} Completed
              </span>
            </div>

            {completedTasks.length === 0 ? (
              /* Empty State Card */
              <div className="rounded-2xl bg-white border border-slate-200/90 p-8 sm:p-12 text-center shadow-sm flex flex-col items-center justify-center min-h-[300px]">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-500 mb-4">
                  <FolderCheck className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No evaluated deliverables</h3>
                <p className="text-xs text-slate-500 mt-1.5 max-w-xs leading-relaxed">
                  When you complete a task and it undergoes administrator evaluation, final awarded points will be logged here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {completedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-2xl bg-white p-5 border border-emerald-200 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900">{task.title}</h4>
                        <span className="text-[10px] font-bold text-slate-400">{task.project}</span>
                      </div>

                      <div className="inline-flex items-center gap-1 font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                        <CoinIcon size={14} />
                        <span className="text-xs">
                          {task.pointsBreakdown?.totalAwarded
                            ? `+${task.pointsBreakdown.totalAwarded}`
                            : `+${task.rewardCoins}`}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">{task.description}</p>

                    {(task.githubUrl || task.submissionDescription) && (
                      <div className="p-3 rounded-xl bg-sky-50/70 border border-indigo-100 space-y-1.5 text-xs">
                        {task.githubUrl && (
                          <a
                            href={task.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-bold text-indigo-700 hover:underline break-all"
                          >
                            <Github className="w-3.5 h-3.5 shrink-0" />
                            <span>{task.githubUrl}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        )}
                        {task.submissionDescription && (
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {task.submissionDescription}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs gap-2 flex-wrap">
                      {task.isEvaluated ? (
                        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-[11px]">
                          <Award className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            Evaluated ✓{" "}
                            {task.pointsBreakdown?.isOnTime
                              ? "(On-Time Bonus +10)"
                              : task.pointsBreakdown?.penaltyPoints
                                ? "(Late Penalty -10)"
                                : ""}
                          </span>
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 text-[11px]">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Submitted for Admin Evaluation</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSubmitModalTask(task)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </div>
                      )}

                      <span className="text-[10px] text-slate-400 font-mono">
                        Deadline:{" "}
                        {new Date(task.deadline).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <TaskDeliverableModal
        open={Boolean(submitModalTask)}
        onOpenChange={(open) => {
          if (!open) setSubmitModalTask(null);
        }}
        task={submitModalTask}
        submittedBy={currentUser?.name || currentEmail}
      />
    </RewardsLayout>
  );
}
