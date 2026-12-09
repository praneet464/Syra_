import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  HelpCircle,
  Shield,
  LogOut,
  BarChart3,
  CheckCircle2,
  Users,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import { toast } from "sonner";
import { RewardsLayout } from "@/components/RewardsLayout";
import { CoinIcon } from "@/components/CoinIcon";
import { Button } from "@/components/ui/button";
import { getCurrentUser, getIsAdmin, getIsSignedIn, logoutUser } from "@/lib/auth-helpers";
import { staffHubService, type StaffUser } from "@/lib/staffhub-service";
import { useTasksStore } from "@/lib/tasks-store";

export const Route = createFileRoute("/admin/dashboard")({
  ssr: false,
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    if (!isAuthed) {
      throw redirect({
        to: "/auth",
        search: { redirect: "/admin/dashboard" },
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
      { title: "StaffHub Rewards — Admin Dashboard" },
      {
        name: "description",
        content: "Administrator management, engineering staff overview, and task completion metrics.",
      },
    ],
  }),
  component: AdminDashboardPage,
});

function AdminDashboardPage() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const isAdmin = getIsAdmin();

  useEffect(() => {
    if (!isAdmin) {
      toast.error("Access restricted: Administrators only.");
      navigate({ to: "/staff/dashboard", replace: true });
    }
  }, [isAdmin, navigate]);

  // Load real staff members from staffHubService (excluding admin)
  const [staffMembers, setStaffMembers] = useState<StaffUser[]>([]);

  useEffect(() => {
    const allUsers = staffHubService.getUsers();
    const employees = allUsers.filter((u) => u.role !== "admin");
    setStaffMembers(employees);
  }, []);

  const { tasks, getUserBalance } = useTasksStore();

  const handleLogout = () => {
    logoutUser();
    toast.success("Signed out successfully.");
    navigate({ to: "/" });
  };

  // Real-time data for "Tasks Completed by Employee" Bar Chart
  const chartData = useMemo(() => {
    return staffMembers.map((staff) => {
      const completedCount = tasks.filter((t) => {
        const isAssigned =
          t.assignedTo.includes(staff.email) ||
          (t.assignees && t.assignees.some((a) => a.email === staff.email));
        return isAssigned && (t.status === "Completed" || t.isEvaluated);
      }).length;

      return {
        name: staff.name,
        shortName: staff.name.split(" ")[0],
        email: staff.email,
        department: staff.department,
        completedTasks: completedCount,
      };
    });
  }, [staffMembers, tasks]);

  const totalCompleted = chartData.reduce((acc, curr) => acc + curr.completedTasks, 0);

  // Custom Chart Tooltip
  const CustomChartTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white text-slate-900 p-3 rounded-xl shadow-md border border-stone-200 text-xs">
          <p className="font-extrabold text-sm text-slate-900">{data.name}</p>
          <p className="text-[11px] text-slate-500 font-medium">{data.department}</p>
          <div className="mt-2 pt-2 border-t border-stone-100 flex items-center justify-between gap-4">
            <span className="text-slate-500">Completed Deliverables:</span>
            <span className="font-black text-blue-600 text-sm">{data.completedTasks}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Header with Admin Shield & Logout Button */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3 shadow-2xs">
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>Admin Management Portal</span>
              <span className="text-amber-700/80 font-mono text-[10px]">
                ({currentUser?.sid || "ADM-001"})
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Admin Dashboard
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Monitor engineering workforce, review performance metrics, and track completed task distribution.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-slate-700 border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-bold transition-all cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </Button>
          </div>
        </div>

        {/* SECTION 1: "How Points Work" Card — Multi-Tone Pastel Card */}
        <div className="rounded-2xl bg-gradient-to-r from-sky-50/90 via-indigo-50/50 to-amber-50/85 p-5 text-slate-900 shadow-2xs border border-indigo-200/80">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500 to-teal-500 text-white shrink-0 mt-0.5 shadow-2xs">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="space-y-2 text-xs flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-black text-slate-900">How Points Work</h3>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-gradient-to-r from-amber-50 to-orange-50 text-orange-700 border border-amber-200">
                  Rules & Calculations
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Points reward deliverable quality and accountability across the engineering workforce:
              </p>
              {/* 3 rules in a clean 3-column row of equal size */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-[11px]">
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-white to-sky-50/80 border border-sky-200/80 flex flex-col justify-between">
                  <div>
                    <span className="font-extrabold text-indigo-700 block text-xs mb-1">
                      1. Base Points
                    </span>
                    <p className="text-slate-600 leading-relaxed">
                      Assigned per task by the administrator based on milestone complexity.
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-white to-emerald-50/80 border border-emerald-200/80 flex flex-col justify-between">
                  <div>
                    <span className="font-extrabold text-teal-700 block text-xs mb-1">
                      2. On-Time Bonus (+10 pts)
                    </span>
                    <p className="text-slate-600 leading-relaxed">
                      Automatically awarded when completed on or before the deadline.
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-white to-amber-50/80 border border-amber-200/80 flex flex-col justify-between">
                  <div>
                    <span className="font-extrabold text-orange-700 block text-xs mb-1">
                      3. Late Penalty (-10 pts)
                    </span>
                    <p className="text-slate-600 leading-relaxed">
                      Automatically deducted if approved after the deadline (min 5 pts floor).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: Active Engineering Staff (Even grid: 3 per row on desktop, 2 on tablet, 1 on mobile) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1f6fd1]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Engineering Staff ({staffMembers.length} Members)
              </h2>
            </div>
            <span className="text-xs text-slate-400">Live system accounts</span>
          </div>

          {staffMembers.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 border border-slate-200/90 shadow-sm text-center">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">No staff members registered yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Registered employees will appear here with their live task and points counts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {staffMembers.map((staff) => {
              const staffTasks = tasks.filter(
                (t) =>
                  t.assignedTo.includes(staff.email) ||
                  (t.assignees && t.assignees.some((a) => a.email === staff.email)),
              );
              const pendingCount = staffTasks.filter((t) => t.status !== "Completed").length;
              const completedCount = staffTasks.filter((t) => t.status === "Completed").length;
              const balance = getUserBalance(staff.email);

              return (
                <div
                  key={staff.email}
                  className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  {/* Top: Avatar, Name, Email, Department */}
                  <div>
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 font-extrabold flex items-center justify-center text-xs shrink-0">
                        {staff.avatar || staff.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-extrabold text-slate-900 truncate" title={staff.name}>
                          {staff.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 truncate" title={staff.email}>
                          {staff.email}
                        </p>
                        <span className="inline-block mt-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 truncate max-w-full">
                          {staff.department}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Even 3-Column Stats Row (Pending, Done, Points - Nothing cut off!) */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100">
                    <div className="px-2 py-1.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-center">
                      <p className="text-xs font-black text-amber-800 tabular-nums">
                        {pendingCount}
                      </p>
                      <p className="text-[9px] uppercase font-bold text-amber-600">Pending</p>
                    </div>

                    <div className="px-2 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-center">
                      <p className="text-xs font-black text-emerald-800 tabular-nums">
                        {completedCount}
                      </p>
                      <p className="text-[9px] uppercase font-bold text-emerald-600">Done</p>
                    </div>

                    <div className="px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <div className="flex items-center justify-center gap-1 text-slate-900">
                        <CoinIcon size={12} />
                        <span className="text-xs font-black tabular-nums whitespace-nowrap">
                          {balance.toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[9px] uppercase font-bold text-slate-500">Points</p>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </section>

        {/* SECTION 3: "Tasks Completed by Employee" Bar Chart */}
        <section className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#1f6fd1]" />
                <h2 className="text-base font-extrabold text-slate-900">
                  Tasks Completed by Employee
                </h2>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Number of completed deliverables verified and approved per engineer.
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 self-start sm:self-auto">
              Total Completed: {totalCompleted}
            </span>
          </div>

          {totalCompleted === 0 ? (
            /* Empty State */
            <div className="rounded-xl bg-slate-50/70 border border-dashed border-slate-200 p-8 text-center flex flex-col items-center justify-center min-h-[220px]">
              <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mb-3 shadow-2xs">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">No completed tasks yet</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed">
                When employees submit task deliverables and they are approved, completion metrics will automatically visualize in this chart.
              </p>
            </div>
          ) : (
            /* Bar Chart Visualization */
            <div className="w-full h-[320px] pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 15, right: 25, left: 0, bottom: 25 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#64748b", fontSize: 11, fontWeight: 700 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    label={{
                      value: "Tasks Completed",
                      angle: -90,
                      position: "insideLeft",
                      offset: 15,
                      fill: "#64748b",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                  <RechartsTooltip
                    content={<CustomChartTooltip />}
                    cursor={{ fill: "rgba(31, 111, 209, 0.05)" }}
                  />
                  <Bar
                    dataKey="completedTasks"
                    fill="#1f6fd1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </RewardsLayout>
  );
}
