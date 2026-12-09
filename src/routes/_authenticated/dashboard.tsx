import { createFileRoute, redirect } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Clock,
  CalendarDays,
  Star,
  ListTodo,
  CheckCircle2,
  AlarmClock,
  Trophy,
} from "lucide-react";
import { useMe, useMyStats, usePerformer } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/staff/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Dashboard — StaffHub" },
      { name: "description", content: "Your hours, points and tasks at a glance." },
      { property: "og:title", content: "Dashboard — StaffHub" },
      { property: "og:description", content: "Your hours, points and tasks at a glance." },
    ],
  }),
  component: Dashboard,
});

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  sub?: string | undefined;
}) {
  return (
    <div className="card-surface flex items-start gap-4 p-5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="truncate font-heading text-2xl font-bold">{value}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

function Dashboard() {
  const me = useMe();
  const stats = useMyStats();
  const performer = usePerformer();
  const s = stats.data;
  const name = me.data?.profile?.full_name?.split(" ")[0] ?? "";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Welcome back{name ? `, ${name}` : ""} 👋</h1>
        <p className="text-muted-foreground">
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </header>

      <section className="banner-gradient flex items-center gap-5 rounded-2xl p-6 text-primary-foreground">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-foreground/20">
          <Trophy className="h-7 w-7" />
        </div>
        <div className="flex-1">
          <p className="text-sm uppercase tracking-wider opacity-80">Performer of the Month</p>
          <h2 className="text-2xl font-bold">{performer.data?.full_name ?? "—"}</h2>
          <p className="text-sm opacity-90">{performer.data?.designation ?? ""}</p>
        </div>
        {performer.data && (
          <div className="text-right">
            <p className="font-heading text-3xl font-bold">{performer.data.points}</p>
            <p className="text-sm opacity-80">points</p>
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          icon={Clock}
          label="Hours worked today"
          value={s ? `${s.hoursToday.toFixed(1)} h` : "…"}
        />
        <StatCard
          icon={CalendarDays}
          label="Hours this week"
          value={s ? `${s.hoursWeek.toFixed(1)} h` : "…"}
        />
        <StatCard icon={Star} label="Total points" value={s ? String(s.totalPoints) : "…"} />
        <StatCard icon={ListTodo} label="Tasks pending" value={s ? String(s.pendingCount) : "…"} />
        <StatCard
          icon={CheckCircle2}
          label="Tasks completed"
          value={s ? String(s.completedCount) : "…"}
        />
        <StatCard
          icon={AlarmClock}
          label="Next deadline"
          value={
            s?.nextDeadline
              ? new Date(s.nextDeadline.deadline!).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })
              : s
                ? "None"
                : "…"
          }
          sub={s?.nextDeadline ? `${s.nextDeadline.code} : ${s.nextDeadline.title}` : undefined}
        />
      </section>

      <section className="card-surface p-6">
        <h3 className="mb-4 text-lg font-semibold">Weekly hours</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s?.weekly ?? []}>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                stroke="var(--color-muted-foreground)"
              />
              <YAxis tickLine={false} axisLine={false} stroke="var(--color-muted-foreground)" />
              <Tooltip
                cursor={{ fill: "var(--color-muted)" }}
                formatter={(v: number) => [`${v.toFixed(1)} h`, "Hours"]}
              />
              <Bar dataKey="hours" fill="var(--color-primary)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
