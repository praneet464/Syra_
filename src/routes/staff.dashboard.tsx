import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Trophy,
  Clock,
  ListTodo,
  Sparkles,
  ArrowRight,
  LogOut,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Calendar,
} from "lucide-react";
import { RewardsLayout } from "@/components/RewardsLayout";
import { CoinIcon } from "@/components/CoinIcon";
import { useCurrentUser, getIsSignedIn, getCurrentUser, logoutUser } from "@/lib/auth-helpers";
import { staffHubService } from "@/lib/staffhub-service";
import { useTasksStore, isTaskAssignedToUser } from "@/lib/tasks-store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/staff/dashboard")({
  ssr: false,
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    if (!isAuthed) {
      throw redirect({
        to: "/auth",
        search: { redirect: "/staff/dashboard" },
      });
    }
    if (user?.role === "admin") {
      throw redirect({
        to: "/admin/dashboard",
      });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Staff Dashboard" },
      { name: "description", content: "Personal productivity, task tracker, and merit points." },
    ],
  }),
  component: StaffDashboardPage,
});

export default function StaffDashboardPage() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();
  const { tasks, getUserBalance } = useTasksStore();

  const userEmail = currentUser?.email || "";
  const userCoins = userEmail ? getUserBalance(userEmail) : 0;

  const topPerformer = useMemo(() => {
    const staffUsers = staffHubService.getUsers().filter((u) => u.role !== "admin");
    if (staffUsers.length === 0) return null;
    const ranked = staffUsers
      .map((u) => ({
        name: u.name,
        department: u.department || "Engineering",
        points: getUserBalance(u.email) || u.points || 0,
      }))
      .filter((u) => u.points > 0)
      .sort((a, b) => b.points - a.points);
    return ranked[0] ?? null;
  }, [getUserBalance]);

  // Filter tasks assigned to current employee (handles single or multi-assignee tasks)
  const myTasks = tasks.filter((t) => isTaskAssignedToUser(t, userEmail));

  const completedCount = myTasks.filter((t) => t.status === "Completed").length;
  const inProgressCount = myTasks.filter((t) => t.status === "In progress").length;
  const pendingCount = myTasks.filter((t) => t.status === "Pending").length;

  const handleLogout = () => {
    logoutUser();
    toast.success("Logged out successfully.");
    navigate({ to: "/" });
  };

  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <RewardsLayout>
      <div className="space-y-6 py-2">
        {/* Welcome Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                Staff Portal
              </span>
              <span className="text-xs font-mono font-bold text-slate-500">
                SID: {currentUser?.sid || "SH-MEMBER"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Welcome back, {currentUser?.name || "Staff Member"} 👋
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              {currentUser?.department || "Platform Engineering"} • {formattedDate}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-slate-700 border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-bold transition-all"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </Button>
          </div>
        </header>

        {/* Performer Banner — Multi-Tone Soft Pastel Card (Warm Peach + Soft Gold + Sky Blue) */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#ffedd5] via-[#fef9e7] to-[#dbeafe] border border-amber-200/90 p-6 text-slate-900 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border border-amber-300/80 text-orange-600 shadow-2xs">
                <Trophy className="h-7 w-7" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-700">
                  Performer of the Month
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                  {topPerformer ? topPerformer.name : "No performer yet"}
                </h2>
                <p className="text-xs text-slate-600 font-medium">
                  {topPerformer
                    ? topPerformer.department
                    : "Rankings update as tasks are completed and evaluated"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:text-right bg-white/85 backdrop-blur-xs border border-indigo-200/80 px-4 py-3 rounded-xl shadow-2xs">
              <div className="sm:hidden">
                <CoinIcon size={22} />
              </div>
              <div>
                <div className="flex items-center sm:justify-end gap-2">
                  <span className="text-2xl sm:text-3xl font-black text-indigo-700 tabular-nums tracking-tight">
                    {userCoins.toLocaleString()}
                  </span>
                  <div className="hidden sm:inline-block">
                    <CoinIcon size={22} />
                  </div>
                </div>
                <p className="text-[11px] font-bold text-orange-600 uppercase tracking-wider">
                  Merit Points Balance
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Stat Cards (4 Subtle Light Pastel Combinations) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 p-5 border border-amber-200/80 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800/80">
                Merit Balance
              </p>
              <div className="flex items-center gap-2 mt-2">
                <CoinIcon size={26} />
                <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                  {userCoins}
                </span>
              </div>
            </div>
            <Link
              to="/rewards"
              className="text-xs font-bold text-orange-600 hover:underline"
              title="Spend in Store"
            >
              Spend →
            </Link>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/50 p-5 border border-sky-200/80 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-sky-800/80">
                In Progress
              </p>
              <p className="text-2xl sm:text-3xl font-black text-indigo-600 mt-2">
                {inProgressCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-sky-100/80 text-indigo-600 border border-sky-200 flex items-center justify-center font-bold">
              <Clock className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-orange-50/90 via-white to-rose-50/40 p-5 border border-orange-200/80 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-orange-800/80">
                Pending Review
              </p>
              <p className="text-2xl sm:text-3xl font-black text-orange-600 mt-2">{pendingCount}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-orange-100/80 text-orange-600 border border-orange-200 flex items-center justify-center font-bold">
              <AlertCircle className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 p-5 border border-emerald-200/80 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800/80">Completed</p>
              <p className="text-2xl sm:text-3xl font-black text-teal-600 mt-2">
                {completedCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-100/80 text-teal-600 border border-emerald-200 flex items-center justify-center font-bold">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </section>

        {/* "How Points Work" Explanatory Card */}
        <section className="rounded-2xl bg-gradient-to-r from-teal-50/90 via-sky-50/80 to-indigo-50/70 border border-teal-200/80 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white shrink-0 mt-0.5 shadow-2xs">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div className="space-y-1 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">How Merit Points Work</h3>
              <p className="text-slate-700 leading-relaxed">
                Tasks assigned by administrators carry base merit points. Completing your deliverable <strong>on or before the deadline</strong> earns a <strong>+10 bonus points</strong> automatic reward upon approval. Late deliveries apply a <strong>-10 penalty</strong>. Points can also be awarded or adjusted manually by engineering leadership.
              </p>
            </div>
          </div>
        </section>

        {/* Quick Navigation Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/work"
            className="p-5 rounded-2xl bg-gradient-to-br from-white via-white to-sky-50/70 border border-sky-200/80 shadow-2xs hover:border-indigo-300 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-10 w-10 rounded-xl bg-sky-100/80 text-indigo-600 border border-sky-200 flex items-center justify-center font-black">
                <Clock className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
              Work & Hours Clock
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Start working session, clock billable hours, and monitor weekly progress.
            </p>
          </Link>

          <Link
            to="/tasksubmission"
            className="p-5 rounded-2xl bg-gradient-to-br from-white via-white to-amber-50/70 border border-amber-200/80 shadow-2xs hover:border-orange-300 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100/80 text-orange-600 border border-amber-200 flex items-center justify-center font-black">
                <ListTodo className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-orange-600 group-hover:translate-x-1 transition-all" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-orange-600 transition-colors">
              Task Deliverables
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Inspect your assigned deliverables and submit completed milestones for evaluation.
            </p>
          </Link>

          <Link
            to="/leaderboard"
            className="p-5 rounded-2xl bg-gradient-to-br from-white via-white to-violet-50/70 border border-violet-200/80 shadow-2xs hover:border-violet-300 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-10 w-10 rounded-xl bg-violet-100/80 text-violet-600 border border-violet-200 flex items-center justify-center font-black">
                <Trophy className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-violet-600 group-hover:translate-x-1 transition-all" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-violet-600 transition-colors">
              Leaderboard & Rankings
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Check team standings, sprint performers, and departmental merit ranks.
            </p>
          </Link>
        </section>

        {/* Assigned & Active Tasks List (Shows multi-assignee tasks & deadlines - Req 4) */}
        <section className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-900">Your Assigned Deliverables</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tasks assigned by administration with deadlines and reward merit coins.
              </p>
            </div>
            <Link
              to="/work"
              className="text-xs font-bold text-[#1f6fd1] hover:underline flex items-center gap-1"
            >
              <span>View In Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {myTasks.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs">
              No tasks currently assigned to your account.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myTasks.slice(0, 6).map((t) => {
                const isOverdue =
                  t.status !== "Completed" && new Date(t.deadline).getTime() < Date.now();

                return (
                  <div key={t.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{t.title}</p>
                        {isOverdue && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold uppercase border border-rose-200">
                            Overdue
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-600">{t.project}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-mono text-[11px] text-slate-500">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            Deadline:{" "}
                            {new Date(t.deadline).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-black text-amber-600 flex items-center gap-1">
                        <CoinIcon size={14} />
                        <span>+{t.rewardCoins}</span>
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase ${
                          t.status === "Completed"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : t.status === "In progress"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </RewardsLayout>
  );
}
