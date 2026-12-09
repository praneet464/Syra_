import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Clock,
  CalendarDays,
  AlarmClock,
  CheckCircle2,
  ListTodo,
  Play,
  Square,
  History,
  Shield,
  Users,
  UserCheck,
  TrendingUp,
  Github,
  ExternalLink,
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
import { TaskDeliverableModal } from "@/components/TaskDeliverableModal";
import { Button } from "@/components/ui/button";
import { useCurrentUser, useIsSignedIn, getIsAdmin, getIsSignedIn } from "@/lib/auth-helpers";
import { staffHubService, type StaffUser } from "@/lib/staffhub-service";
import { useTasksStore, isTaskAssignedToUser, type TaskItem } from "@/lib/tasks-store";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/work")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({ to: "/auth", search: { redirect: "/work" } });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Work & Hours" },
      {
        name: "description",
        content: "Track work hours, clock in/out sessions, and monitor engineering team attendance.",
      },
    ],
  }),
  component: WorkPage,
});

interface ClockLogEntry {
  id: string;
  email: string;
  date: string; // YYYY-MM-DD
  inTime: string;
  outTime: string;
  duration: string;
  rawHours: number;
}

const STORAGE_CLOCK_STATE = "staffhub_work_clock_state_v3";
const STORAGE_CLOCK_IN_TIME = "staffhub_work_clockin_time_v3";
const STORAGE_CLOCK_USER = "staffhub_work_clock_user_v3";
const STORAGE_WORK_LOGS = "staffhub_work_logs_v3";

function getLocalISODate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getMondayOfWeek(d = new Date()): Date {
  const copy = new Date(d);
  const diff = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

// Employee working hours data model for Admin monitoring
interface EmployeeHoursRecord {
  email: string;
  name: string;
  department: string;
  avatar: string;
  status: "Clocked In" | "On Break" | "Completed Shift" | "Offline";
  hoursToday: number;
  hoursWeek: number;
  lastClockIn: string;
}

export default function WorkPage() {
  const navigate = useNavigate();
  const isSignedIn = useIsSignedIn();
  const currentUser = useCurrentUser();
  const isAdmin = getIsAdmin();
  const currentEmail = currentUser?.email || "";

  // Shared reactive tasks store
  const { tasks, updateStatus, getUserBalance } = useTasksStore();
  const [submitModalTask, setSubmitModalTask] = useState<TaskItem | null>(null);

  // Filter tasks assigned to current staff member
  const staffTasks = tasks.filter((t) => isTaskAssignedToUser(t, currentEmail));
  const pendingTasks = staffTasks.filter((t) => t.status !== "Completed");
  const completedTasks = staffTasks.filter((t) => t.status === "Completed");

  // Nearest deadline calculation
  const sortedByDeadline = [...pendingTasks].sort(
    (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime(),
  );
  const nearestTask = sortedByDeadline[0] ?? null;

  // Real employee list for admin view
  const [employees, setEmployees] = useState<StaffUser[]>([]);

  useEffect(() => {
    const users = staffHubService.getUsers().filter((u) => u.role !== "admin");
    setEmployees(users);
  }, []);

  const currentEmailLower = currentEmail.trim().toLowerCase();
  const todayISO = getLocalISODate();
  const mondayDate = getMondayOfWeek();
  const mondayISO = getLocalISODate(mondayDate);

  // Employee Clock in/out persistent state (user-scoped, real logged hours only)
  const [isClockedIn, setIsClockedIn] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const clockUser = (localStorage.getItem(STORAGE_CLOCK_USER) || "").toLowerCase();
      return (
        localStorage.getItem(STORAGE_CLOCK_STATE) === "true" &&
        (!clockUser || clockUser === currentEmailLower)
      );
    }
    return false;
  });

  const [clockInTimestamp, setClockInTimestamp] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const val = localStorage.getItem(STORAGE_CLOCK_IN_TIME);
      return val ? Number(val) : null;
    }
    return null;
  });

  const [allWorkLogs, setAllWorkLogs] = useState<ClockLogEntry[]>(() => {
    if (typeof window !== "undefined") {
      const val = localStorage.getItem(STORAGE_WORK_LOGS);
      if (val) {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) return parsed;
        } catch {
          // ignore
        }
      }
    }
    return [];
  });

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CLOCK_STATE, String(isClockedIn));
      if (isClockedIn && currentEmailLower) {
        localStorage.setItem(STORAGE_CLOCK_USER, currentEmailLower);
      } else if (!isClockedIn) {
        localStorage.removeItem(STORAGE_CLOCK_USER);
      }
      if (clockInTimestamp) {
        localStorage.setItem(STORAGE_CLOCK_IN_TIME, String(clockInTimestamp));
      } else {
        localStorage.removeItem(STORAGE_CLOCK_IN_TIME);
      }
      localStorage.setItem(STORAGE_WORK_LOGS, JSON.stringify(allWorkLogs));
    } catch {
      // ignore
    }
  }, [isClockedIn, clockInTimestamp, allWorkLogs, currentEmailLower]);

  useEffect(() => {
    if (!isClockedIn || !clockInTimestamp) {
      setElapsedSeconds(0);
      return;
    }

    const updateTicker = () => {
      const now = Date.now();
      const diffSecs = Math.max(0, Math.floor((now - clockInTimestamp) / 1000));
      setElapsedSeconds(diffSecs);
    };

    updateTicker();
    const interval = setInterval(updateTicker, 1000);
    return () => clearInterval(interval);
  }, [isClockedIn, clockInTimestamp]);

  const handleClockIn = () => {
    if (!isSignedIn) {
      navigate({ to: "/auth", search: { redirect: "/work" } });
      return;
    }
    const now = Date.now();
    setIsClockedIn(true);
    setClockInTimestamp(now);
    setElapsedSeconds(0);
    const timeStr = new Date(now).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    toast.success(`Clocked in at ${timeStr}`);
  };

  const handleClockOut = () => {
    if (!isSignedIn) {
      navigate({ to: "/auth", search: { redirect: "/work" } });
      return;
    }
    if (!clockInTimestamp) return;

    const outNow = Date.now();
    const sessionSeconds = Math.max(1, Math.floor((outNow - clockInTimestamp) / 1000));
    const sessionHours = Number((sessionSeconds / 3600).toFixed(2));

    const inTimeStr = new Date(clockInTimestamp).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const outTimeStr = new Date(outNow).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const mins = Math.floor(sessionSeconds / 60);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    const durationFormatted = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins > 0 ? remMins : 1}m`;

    const newLog: ClockLogEntry = {
      id: `log-${Date.now()}`,
      email: currentEmailLower,
      date: getLocalISODate(new Date(outNow)),
      inTime: inTimeStr,
      outTime: outTimeStr,
      duration: durationFormatted,
      rawHours: sessionHours,
    };

    setAllWorkLogs((prev) => [newLog, ...prev]);
    setIsClockedIn(false);
    setClockInTimestamp(null);
    setElapsedSeconds(0);

    toast.success(`Clocked out at ${outTimeStr}`, {
      description: `Added ${durationFormatted} (${sessionHours}h) to today's logged hours.`,
    });
  };

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const loggedInSinceFormatted = clockInTimestamp
    ? new Date(clockInTimestamp).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const todayLogs = allWorkLogs.filter(
    (l) => l.email === currentEmailLower && l.date === todayISO,
  );
  const weekLogs = allWorkLogs.filter(
    (l) => l.email === currentEmailLower && l.date >= mondayISO,
  );

  const loggedTodayHours = todayLogs.reduce((acc, l) => acc + l.rawHours, 0);
  const loggedWeekHours = weekLogs.reduce((acc, l) => acc + l.rawHours, 0);
  const liveSessionHours = isClockedIn ? elapsedSeconds / 3600 : 0;

  const todayTotalHours = (loggedTodayHours + liveSessionHours).toFixed(1);
  const weekTotalHours = (loggedWeekHours + liveSessionHours).toFixed(1);

  const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const employeeChartData = dayLabels.map((label, idx) => {
    const d = new Date(mondayDate);
    d.setDate(mondayDate.getDate() + idx);
    const iso = getLocalISODate(d);
    const dayLogged = weekLogs
      .filter((l) => l.date === iso)
      .reduce((acc, l) => acc + l.rawHours, 0);
    const hours = iso === todayISO ? dayLogged + liveSessionHours : dayLogged;
    return {
      day: label,
      hours: Number(hours.toFixed(2)),
    };
  });

  // ==========================================
  // ADMIN VIEW: Monitor Employee Working Hours
  // ==========================================
  if (isAdmin) {
    const employeeHoursList: EmployeeHoursRecord[] = employees.map((emp) => {
      const empEmail = emp.email.trim().toLowerCase();
      const empTodayLogs = allWorkLogs.filter((l) => l.email === empEmail && l.date === todayISO);
      const empWeekLogs = allWorkLogs.filter((l) => l.email === empEmail && l.date >= mondayISO);
      const empTodayHours = empTodayLogs.reduce((acc, l) => acc + l.rawHours, 0);
      const empWeekHours = empWeekLogs.reduce((acc, l) => acc + l.rawHours, 0);
      const activeClockUser =
        typeof window !== "undefined" ? (localStorage.getItem(STORAGE_CLOCK_USER) || "").toLowerCase() : "";
      const isEmpClockedIn =
        typeof window !== "undefined" &&
        localStorage.getItem(STORAGE_CLOCK_STATE) === "true" &&
        activeClockUser === empEmail;
      const status: EmployeeHoursRecord["status"] = isEmpClockedIn
        ? "Clocked In"
        : empTodayLogs.length > 0
          ? "Completed Shift"
          : "Offline";

      return {
        email: emp.email,
        name: emp.name,
        department: emp.department,
        avatar: emp.avatar || emp.name.substring(0, 2).toUpperCase(),
        status,
        hoursToday: Number(empTodayHours.toFixed(1)),
        hoursWeek: Number(empWeekHours.toFixed(1)),
        lastClockIn: empTodayLogs[0]?.inTime || "—",
      };
    });

    const totalStaffCount = employees.length;
    const activeClockedInCount = employeeHoursList.filter((e) => e.status === "Clocked In").length;
    const teamTotalHoursToday = employeeHoursList
      .reduce((acc, curr) => acc + curr.hoursToday, 0)
      .toFixed(1);
    const teamAvgWeeklyHours = (
      employeeHoursList.reduce((acc, curr) => acc + curr.hoursWeek, 0) / (totalStaffCount || 1)
    ).toFixed(1);

    return (
      <RewardsLayout>
        <div className="space-y-6 py-2">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3 shadow-2xs">
                <Shield className="w-3.5 h-3.5 text-amber-600" />
                <span>Admin Attendance & Work Hours Monitoring</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Staff Working Hours
              </h1>
              <p className="text-sm text-slate-500 mt-1 font-medium">
                Real-time monitoring of employee daily hours, weekly totals, and shift attendance.
              </p>
            </div>
          </div>

          {/* Admin Overview Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Staff Monitored
                </p>
                <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
                  {totalStaffCount}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#1f6fd1] flex items-center justify-center font-bold">
                <Users className="h-5 w-5" />
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Active (Clocked In)
                </p>
                <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-2">
                  {activeClockedInCount}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <UserCheck className="h-5 w-5" />
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Team Hours Today
                </p>
                <p className="text-2xl sm:text-3xl font-black text-blue-600 mt-2">
                  {teamTotalHoursToday} h
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <Clock className="h-5 w-5" />
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Avg Weekly Hours
                </p>
                <p className="text-2xl sm:text-3xl font-black text-indigo-600 mt-2">
                  {teamAvgWeeklyHours} h
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </section>

          {/* Employee Hours Table */}
          <section className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Employee Working Hours & Attendance
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Detailed hours logged per employee with shift status and weekly totals.
                </p>
              </div>
              <span className="text-xs font-bold text-slate-400">
                {employeeHoursList.length} Engineering Staff
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Shift Status</th>
                    <th className="py-3 px-3">Last Clock Activity</th>
                    <th className="py-3 px-3">Today's Hours</th>
                    <th className="py-3 px-3 text-right">Weekly Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employeeHoursList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-slate-400 text-xs">
                        No employees registered yet. Employees will appear here once registered.
                      </td>
                    </tr>
                  ) : (
                    employeeHoursList.map((emp) => {
                    const isClocked = emp.status === "Clocked In";

                    return (
                      <tr key={emp.email} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 font-extrabold flex items-center justify-center text-xs">
                              {emp.avatar}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900">{emp.name}</p>
                              <p className="text-[10px] text-slate-400">{emp.email}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-slate-600 font-medium">
                          {emp.department}
                        </td>

                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              isClocked
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : emp.status === "On Break"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isClocked
                                  ? "bg-emerald-500 animate-pulse"
                                  : emp.status === "On Break"
                                    ? "bg-amber-500"
                                    : "bg-slate-400"
                              }`}
                            />
                            <span>{emp.status}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-3 font-mono text-[11px] text-slate-500">
                          {emp.lastClockIn}
                        </td>

                        <td className="py-3.5 px-3">
                          <span className="font-extrabold text-slate-900 text-sm">
                            {emp.hoursToday} h
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <span className="font-black text-[#1f6fd1] text-sm bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                            {emp.hoursWeek} h
                          </span>
                        </td>
                      </tr>
                    );
                  }))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </RewardsLayout>
    );
  }

  // ==========================================
  // EMPLOYEE VIEW: Personal Work Hours & Clock
  // ==========================================
  const userBalance = getUserBalance(currentEmail);

  return (
    <RewardsLayout>
      <div className="space-y-6 py-2">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#1f6fd1] text-xs font-bold mb-3 shadow-2xs">
              <Clock className="w-3.5 h-3.5" />
              <span>Time & Productivity Tracking</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Work Section
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Manage work sessions, track logged hours, and monitor your assigned tasks.
            </p>
          </div>
        </div>

        {/* TOP ROW: Work Time */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Hours worked today */}
          <div className="rounded-2xl bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/50 p-6 border border-sky-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-800/80">
                Hours worked today
              </span>
              <div className="p-2.5 rounded-xl bg-sky-100/80 text-indigo-600 border border-sky-200">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-4">
              <p className="text-3xl sm:text-4xl font-black text-slate-900 tabular-nums">
                {todayTotalHours} h
              </p>
              <p className="text-xs text-slate-500 font-medium mt-1">
                {isClockedIn ? "Live counting with current session" : "Logged for today"}
              </p>
            </div>
          </div>

          {/* Card 2: Hours this week */}
          <div className="rounded-2xl bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/50 p-6 border border-violet-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-800/80">
                Hours this week
              </span>
              <div className="p-2.5 rounded-xl bg-violet-100/80 text-violet-600 border border-violet-200">
                <CalendarDays className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-4">
              <p className="text-3xl sm:text-4xl font-black text-slate-900 tabular-nums">
                {weekTotalHours} h
              </p>
              <p className="text-xs text-slate-500 font-medium mt-1">Mon - Sun weekly total</p>
            </div>
          </div>

          {/* Card 3: Clock In / Clock Out & Live Timer */}
          <div
            className={`rounded-2xl p-6 border shadow-xs flex flex-col justify-between transition-all ${
              isClockedIn
                ? "bg-gradient-to-br from-emerald-50 via-teal-50/80 to-sky-50 text-slate-900 border-teal-200"
                : "bg-gradient-to-br from-amber-50/80 via-white to-sky-50/60 text-slate-900 border-amber-200/80"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isClockedIn ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
                  }`}
                />
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isClockedIn ? "text-emerald-700" : "text-slate-500"
                  }`}
                >
                  {isClockedIn ? "Session Active" : "Clock Status"}
                </span>
              </div>
              {isClockedIn && (
                <span className="text-xs font-mono font-bold text-blue-700 bg-white border border-blue-200 px-2.5 py-0.5 rounded-full">
                  Since {loggedInSinceFormatted}
                </span>
              )}
            </div>

            <div className="my-3">
              {isClockedIn ? (
                <div className="space-y-0.5">
                  <p className="text-3xl font-mono font-black text-slate-900 tabular-nums tracking-tight">
                    {formatTimer(elapsedSeconds)}
                  </p>
                  <p className="text-[11px] text-slate-600">Live elapsed time</p>
                </div>
              ) : (
                <div>
                  <p className="text-xl font-bold text-slate-900">Not clocked in</p>
                  <p className="text-xs text-slate-500 mt-0.5">Ready to record work hours</p>
                </div>
              )}
            </div>

            <div>
              {isClockedIn ? (
                <Button
                  onClick={handleClockOut}
                  className="w-full bg-[#e8892a] hover:bg-[#d0741c] text-white font-bold text-xs gap-2 py-2.5 rounded-xl shadow-sm cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-white" />
                  <span>Clock Out</span>
                </Button>
              ) : (
                <Button
                  onClick={handleClockIn}
                  className="w-full bg-[#1f6fd1] hover:bg-[#1a5eb2] text-white font-bold text-xs gap-2 py-2.5 rounded-xl shadow-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Clock In</span>
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Task Cards & Real Total Points */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 p-5 border border-amber-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800/80">Tasks pending</span>
              <div className="p-2 rounded-xl bg-amber-100/80 text-orange-600 border border-amber-200">
                <ListTodo className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 tabular-nums">
                {pendingTasks.length}
              </p>
              <p className="text-[11px] text-orange-700 font-medium mt-0.5">Assigned to you</p>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 p-5 border border-emerald-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800/80">Tasks completed</span>
              <div className="p-2 rounded-xl bg-emerald-100/80 text-teal-600 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 tabular-nums">
                {completedTasks.length}
              </p>
              <p className="text-[11px] text-teal-700 font-medium mt-0.5">Finished submissions</p>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-rose-50/90 via-white to-amber-50/40 p-5 border border-rose-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800/80">Next deadline</span>
              <div className="p-2 rounded-xl bg-rose-100/80 text-rose-600 border border-rose-200">
                <AlarmClock className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-base sm:text-lg font-black text-slate-900 truncate">
                {nearestTask
                  ? new Date(nearestTask.deadline).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })
                  : "None"}
              </p>
              <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                {nearestTask ? nearestTask.title : "All tasks completed"}
              </p>
            </div>
          </div>

          {/* Real user points from store, no fake static demo numbers */}
          <div className="rounded-2xl bg-gradient-to-br from-indigo-50/90 via-white to-sky-50/60 p-5 border border-indigo-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-800/80">Merit Points</span>
              <div className="p-2 rounded-xl bg-amber-100/80 text-orange-600 border border-amber-200">
                <CoinIcon size={18} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CoinIcon size={20} />
                <span className="text-2xl font-black text-slate-900 tabular-nums">
                  {userBalance.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-indigo-600/80 font-medium mt-0.5">Your current balance</p>
            </div>
          </div>
        </section>

        {/* Assigned Tasks List */}
        <section className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ListTodo className="w-4 h-4 text-[#1f6fd1]" />
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                My Assigned Tasks ({staffTasks.length})
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500">
              Assigned to: {currentUser?.name || "Staff"}
            </span>
          </div>

          {staffTasks.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-xs">
              No tasks currently assigned to your account.
            </div>
          ) : (
            <div className="space-y-3">
              {staffTasks.map((task) => {
                const isOverdue =
                  task.status !== "Completed" && new Date(task.deadline).getTime() < Date.now();

                return (
                  <div
                    key={task.id}
                    className={`rounded-xl p-4 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isOverdue
                        ? "bg-rose-50/40 border-rose-200"
                        : task.status === "Completed"
                          ? "bg-emerald-50/30 border-emerald-200"
                          : "bg-slate-50/80 border-slate-200"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">{task.title}</span>
                        {isOverdue && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold uppercase border border-rose-200">
                            Overdue
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500 font-bold bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {task.project}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{task.description}</p>
                      {task.githubUrl && (
                        <div className="pt-1 flex flex-col gap-1">
                          <a
                            href={task.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline break-all"
                          >
                            <Github className="w-3 h-3 shrink-0" />
                            <span>{task.githubUrl}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                          {task.submissionDescription && (
                            <p className="text-[11px] text-slate-600 line-clamp-2">
                              {task.submissionDescription}
                            </p>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-3 pt-1 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1 font-mono">
                          <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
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
                        <span className="flex items-center gap-1 font-extrabold text-amber-700">
                          <CoinIcon size={14} />
                          <span>+{task.rewardCoins} coins</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 flex-wrap">
                      <span className="text-xs text-slate-500 font-medium">Status:</span>
                      <Select
                        value={task.status}
                        onValueChange={(val: string) => {
                          if (!isSignedIn) {
                            navigate({ to: "/auth", search: { redirect: "/work" } });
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
                        <SelectTrigger className="h-8 text-xs bg-white border-slate-200 min-w-[130px] font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-slate-200">
                          <SelectItem value="Pending">Pending</SelectItem>
                          <SelectItem value="In progress">In progress</SelectItem>
                          <SelectItem value="Completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                      {!task.isEvaluated && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            if (!isSignedIn) {
                              navigate({ to: "/auth", search: { redirect: "/work" } });
                              return;
                            }
                            setSubmitModalTask(task);
                          }}
                          className="h-8 px-2.5 bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-[11px] gap-1 cursor-pointer"
                        >
                          <Github className="w-3 h-3" />
                          <span>{task.githubUrl ? "Edit Link" : "Submit Link"}</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <TaskDeliverableModal
          open={Boolean(submitModalTask)}
          onOpenChange={(open) => {
            if (!open) setSubmitModalTask(null);
          }}
          task={submitModalTask}
          submittedBy={currentUser?.name || currentEmail}
        />

        {/* BOTTOM SECTION: Weekly hours bar chart + Today's log list */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Weekly hours</h3>
                <p className="text-xs text-slate-500">Hours logged per day (Mon - Sun)</p>
              </div>
              <span className="text-xs font-bold text-[#1f6fd1] bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                {weekTotalHours} h total
              </span>
            </div>

            <div className="h-64 sm:h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={employeeChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={{ stroke: "#cbd5e1" }}
                    stroke="#64748b"
                    fontSize={12}
                    fontWeight={600}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={{ stroke: "#cbd5e1" }}
                    stroke="#64748b"
                    fontSize={12}
                    domain={[0, "dataMax + 2"]}
                  />
                  <RechartsTooltip
                    cursor={{ fill: "#f1f5f9" }}
                    formatter={(value: unknown) => [`${Number(value).toFixed(1)} h`, "Logged Time"]}
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      color: "#0f172a",
                      borderRadius: "12px",
                      border: "1px solid #e7e5e4",
                      fontSize: "12px",
                      boxShadow: "0 4px 12px -2px rgba(15, 23, 42, 0.08)",
                    }}
                    labelStyle={{ color: "#64748b", fontWeight: 700 }}
                  />
                  <Bar dataKey="hours" fill="#1f6fd1" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#1f6fd1]" />
                  <h3 className="text-sm font-bold text-slate-900">Today's log</h3>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  {todayLogs.length} {todayLogs.length === 1 ? "entry" : "entries"}
                </span>
              </div>

              {isClockedIn && (
                <div className="mb-3 p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <div>
                      <p className="text-xs font-bold text-blue-900">Current Session</p>
                      <p className="text-[10px] text-blue-700">Since {loggedInSinceFormatted}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#1f6fd1]">
                    {formatTimer(elapsedSeconds)}
                  </span>
                </div>
              )}

              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {todayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <span>{log.inTime}</span>
                        <span className="text-slate-400">—</span>
                        <span>{log.outTime}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">Recorded entry</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-extrabold text-[#1f6fd1]">
                      {log.duration}
                    </span>
                  </div>
                ))}

                {todayLogs.length === 0 && !isClockedIn && (
                  <div className="text-center py-8 text-xs text-slate-400">
                    No clock sessions logged today yet.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">Total today:</span>
              <span className="font-extrabold text-slate-900">{todayTotalHours} h</span>
            </div>
          </div>
        </section>
      </div>
    </RewardsLayout>
  );
}
