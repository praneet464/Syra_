import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingUp,
  Award,
  Calendar,
  Users,
  Target,
  Flame,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { useStaffHub } from "@/lib/use-staffhub";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";

export const Route = createFileRoute("/_authenticated/task-analyzer")({
  head: () => ({
    meta: [
      { title: "Task Analyzer — StaffHub" },
      {
        name: "description",
        content: "Analyze task completion velocity, team output, and points.",
      },
      { property: "og:title", content: "Task Analyzer — StaffHub" },
      {
        property: "og:description",
        content: "Analyze task completion velocity, team output, and points.",
      },
    ],
  }),
  component: TaskAnalyzerPage,
});

const STATUS_COLORS: Record<string, string> = {
  Done: "#16A34A", // Success from palette
  "In Progress": "#0F766E", // Primary teal from palette
  "To Do": "#64748B", // Secondary text from palette
};

const PRIORITY_COLORS: Record<string, string> = {
  Urgent: "#DC2626", // Error from palette
  High: "#F59E0B", // Warning from palette
  Medium: "#0F766E", // Primary teal from palette
  Low: "#64748B", // Secondary text from palette
};

function TaskAnalyzerPage() {
  const { tasks, users, goals, updateTask } = useStaffHub();
  const [dateRange, setDateRange] = useState<"all" | "30d" | "14d" | "7d">("all");

  const handleQuickStatusUpdate = (
    taskId: string,
    code: string,
    status: "In Progress" | "Done",
  ) => {
    try {
      const res = updateTask(taskId, { status });
      if (res) {
        toast.success(`Task ${code} status updated to "${status}"`);
      } else {
        toast.error(`Could not find task ${code} to update`);
      }
    } catch (err) {
      toast.error(`Error updating task status: ${(err as Error).message || "Unknown error"}`);
    }
  };

  // Filter tasks based on selected date range
  const filteredTasks = useMemo(() => {
    if (dateRange === "all") return tasks;

    const days = dateRange === "7d" ? 7 : dateRange === "14d" ? 14 : 30;
    const cutoff = Date.now() - days * 86400000;

    return tasks.filter((t) => new Date(t.createdAt).getTime() >= cutoff);
  }, [tasks, dateRange]);

  // High-Level KPIs
  const totalCount = filteredTasks.length;
  const completedCount = filteredTasks.filter((t) => t.status === "Done").length;
  const inProgressCount = filteredTasks.filter((t) => t.status === "In Progress").length;
  const todoCount = filteredTasks.filter((t) => t.status === "To Do").length;

  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Overdue Tasks (Due date in past and status not Done)
  const nowStr = useMemo(() => new Date().toISOString().split("T")[0]!, []);
  const overdueTasks = useMemo(() => {
    return filteredTasks.filter((t) => t.status !== "Done" && t.dueDate < nowStr);
  }, [filteredTasks, nowStr]);

  const totalPoints = useMemo(() => {
    return filteredTasks.filter((t) => t.status === "Done").reduce((sum, t) => sum + t.points, 0);
  }, [filteredTasks]);

  // Chart 1: Tasks by Status
  const statusData = useMemo(() => {
    return [
      { name: "To Do", count: todoCount, fill: STATUS_COLORS["To Do"] },
      { name: "In Progress", count: inProgressCount, fill: STATUS_COLORS["In Progress"] },
      { name: "Done", count: completedCount, fill: STATUS_COLORS["Done"] },
    ];
  }, [todoCount, inProgressCount, completedCount]);

  // Chart 2: Tasks by Priority
  const priorityData = useMemo(() => {
    const counts: Record<string, number> = { Urgent: 0, High: 0, Medium: 0, Low: 0 };
    filteredTasks.forEach((t) => {
      const cur = counts[t.priority] ?? 0;
      counts[t.priority] = cur + 1;
    });
    return [
      { name: "Urgent", value: counts["Urgent"] ?? 0, color: PRIORITY_COLORS["Urgent"]! },
      { name: "High", value: counts["High"] ?? 0, color: PRIORITY_COLORS["High"]! },
      { name: "Medium", value: counts["Medium"] ?? 0, color: PRIORITY_COLORS["Medium"]! },
      { name: "Low", value: counts["Low"] ?? 0, color: PRIORITY_COLORS["Low"]! },
    ];
  }, [filteredTasks]);

  // Chart 3: Tasks Per Employee
  const employeeData = useMemo(() => {
    return users.map((u) => {
      const userTasks = filteredTasks.filter((t) => t.assigneeId === u.id);
      const done = userTasks.filter((t) => t.status === "Done").length;
      const pending = userTasks.filter((t) => t.status !== "Done").length;
      return {
        name: (u.name || "User").split(" ")[0] || "User",
        fullName: u.name || "User",
        completed: done,
        pending: pending,
        points: u.points,
      };
    });
  }, [users, filteredTasks]);

  // Chart 4: Points Earned Over Time (Cumulative timeline)
  const pointsOverTimeData = useMemo(() => {
    const sortedCompleted = [...filteredTasks]
      .filter((t) => t.status === "Done" && t.completedAt)
      .sort((a, b) => new Date(a.completedAt!).getTime() - new Date(b.completedAt!).getTime());

    let runningTotal = 0;
    return sortedCompleted.map((t) => {
      runningTotal += t.points;
      const dateStr = new Date(t.completedAt!).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
      return {
        date: dateStr,
        points: runningTotal,
        task: t.code,
      };
    });
  }, [filteredTasks]);

  // Chart 5: Goal Progress Overview
  const goalProgressData = useMemo(() => {
    return goals.map((g) => ({
      name: g.title.length > 20 ? g.title.slice(0, 18) + "…" : g.title,
      fullName: g.title,
      progress: g.current,
      status: g.status,
    }));
  }, [goals]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading">
              Task Performance Analyzer
            </h1>
            <Badge variant="primary" className="h-6">
              Live Telemetry
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time charts tracking sprint velocity, completion ratios, team output, and milestone
            goals.
          </p>
        </div>

        {/* Date-Range Filter */}
        <div className="flex items-center gap-2 bg-card border border-border rounded-xl p-1 shadow-2xs">
          <Calendar className="h-4 w-4 ml-2 text-muted-foreground" />
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as "all" | "30d" | "14d" | "7d")}
            className="h-8 px-2.5 text-xs font-semibold rounded-lg bg-transparent text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">All Time</option>
            <option value="30d">Last 30 Days</option>
            <option value="14d">Last 14 Days</option>
            <option value="7d">Last 7 Days</option>
          </select>
        </div>
      </header>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Completion Rate */}
        <Card className="p-5 bg-card border-border shadow-subtle flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Completion Rate</p>
            <p className="text-3xl font-extrabold font-heading text-foreground mt-1">
              {completionRate}%
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {completedCount} of {totalCount} tasks completed
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success/10 text-success">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        </Card>

        {/* Points Distributed */}
        <Card className="p-5 bg-card border-border shadow-subtle flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Points Awarded</p>
            <p className="text-3xl font-extrabold font-heading text-foreground mt-1">
              {totalPoints}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Earned across completed tasks</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Award className="h-6 w-6" />
          </div>
        </Card>

        {/* Overdue Tasks */}
        <Card className="p-5 bg-card border-border shadow-subtle flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Overdue Tasks</p>
            <p className="text-3xl font-extrabold font-heading text-destructive mt-1">
              {overdueTasks.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Requiring immediate attention</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Flame className="h-6 w-6" />
          </div>
        </Card>

        {/* Active Objectives */}
        <Card className="p-5 bg-card border-border shadow-subtle flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Active Goals</p>
            <p className="text-3xl font-extrabold font-heading text-foreground mt-1">
              {goals.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {goals.filter((g) => g.status === "On track").length} currently on track
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Target className="h-6 w-6" />
          </div>
        </Card>
      </div>

      {/* Row 1: Tasks by Status & Tasks by Priority */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart: Status Distribution */}
        <Card className="p-6 bg-card border-border shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-bold text-base text-foreground">Tasks by Status</h3>
              <p className="text-xs text-muted-foreground">Volume across sprint workflow stages</p>
            </div>
            <Badge variant="primary" className="text-xs">
              {totalCount} Total
            </Badge>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--color-border)"
                />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                />
                <RechartsTooltip
                  cursor={{ fill: "var(--color-muted)", opacity: 0.5 }}
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    borderColor: "var(--color-border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={40}>
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Chart: Priority Breakdown (Donut Pie) */}
        <Card className="p-6 bg-card border-border shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-bold text-base text-foreground">
                Tasks by Priority Level
              </h3>
              <p className="text-xs text-muted-foreground">Urgency classification breakdown</p>
            </div>
          </div>

          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={priorityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {priorityData.map((entry, index) => (
                    <Cell key={`pie-cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    borderColor: "var(--color-border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(val) => (
                    <span className="text-xs text-foreground font-medium">{val}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 2: Tasks Per Employee (Comparative Team Output) */}
      <Card className="p-6 bg-card border-border shadow-subtle space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-heading font-bold text-base text-foreground">Tasks Per Employee</h3>
            <p className="text-xs text-muted-foreground">
              Comparison of completed deliverables vs pending queue by engineer
            </p>
          </div>
          <Badge variant="neutral" className="text-xs font-semibold">
            {users.length} Engineers
          </Badge>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={employeeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
              />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: "var(--color-card)",
                  borderColor: "var(--color-border)",
                  borderRadius: "0.75rem",
                  fontSize: "12px",
                }}
                formatter={(val, name) => [
                  `${val} tasks`,
                  name === "completed" ? "Completed" : "Pending",
                ]}
              />
              <Legend
                formatter={(val) => (
                  <span className="text-xs text-foreground font-medium">
                    {val === "completed" ? "Completed" : "Pending"}
                  </span>
                )}
              />
              <Bar dataKey="completed" fill="#16A34A" radius={[6, 6, 0, 0]} barSize={24} />
              <Bar dataKey="pending" fill="#0F766E" radius={[6, 6, 0, 0]} barSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Row 3: Points Earned Over Time & Goal Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Points Timeline */}
        <Card className="p-6 bg-card border-border shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-bold text-base text-foreground">
                Points Earned Over Time
              </h3>
              <p className="text-xs text-muted-foreground">
                Cumulative points progression from completions
              </p>
            </div>
            <TrendingUp className="h-5 w-5 text-primary" />
          </div>

          <div className="h-64">
            {pointsOverTimeData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No completions in selected time frame
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={pointsOverTimeData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--color-border)"
                  />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "var(--color-card)",
                      borderColor: "var(--color-border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                    formatter={(v) => [`${v} pts`, "Cumulative Points"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="points"
                    stroke="var(--color-primary)"
                    strokeWidth={3}
                    dot={{ fill: "var(--color-primary)", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Goal Progress Overview */}
        <Card className="p-6 bg-card border-border shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-bold text-base text-foreground">
                Quarterly Goal Progress
              </h3>
              <p className="text-xs text-muted-foreground">Completion percentage by initiative</p>
            </div>
            <Target className="h-5 w-5 text-primary" />
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={goalProgressData}
                margin={{ top: 10, right: 20, left: 20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="var(--color-border)"
                />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  width={120}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    borderColor: "var(--color-border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                  formatter={(val) => [`${val}%`, "Progress"]}
                />
                <Bar
                  dataKey="progress"
                  fill="var(--color-primary)"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Overdue Tasks Alert Section */}
      {overdueTasks.length > 0 && (
        <Card className="p-5 bg-card border-destructive/30 shadow-subtle space-y-3">
          <div className="flex items-center gap-2 text-destructive font-bold text-sm">
            <AlertTriangle className="h-4 w-4" />
            <span>Overdue Tasks Attention Queue ({overdueTasks.length})</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {overdueTasks.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-xl border border-destructive/20 bg-destructive/5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-foreground">{t.code}</span>
                  <span className="text-[10px] font-bold text-destructive">Due: {t.dueDate}</span>
                </div>
                <p className="font-semibold text-foreground truncate">{t.title}</p>
                <div className="flex items-center justify-between pt-1">
                  <p className="text-[11px] text-muted-foreground">
                    Assignee: <span className="font-medium text-foreground">{t.assigneeName}</span>
                  </p>
                  <div className="flex items-center gap-1.5">
                    {t.status === "To Do" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-6 px-2 text-[10px] font-bold gap-1"
                        onClick={() => handleQuickStatusUpdate(t.id, t.code, "In Progress")}
                      >
                        <span>Start</span>
                        <ArrowRight className="h-2.5 w-2.5" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="primary"
                      className="h-6 px-2 text-[10px] font-bold gap-1 bg-success hover:bg-success/90 text-white"
                      onClick={() => handleQuickStatusUpdate(t.id, t.code, "Done")}
                    >
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      <span>Resolve</span>
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
