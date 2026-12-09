import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { staffHubService } from "./staffhub-service";

export function toISODate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function weekStart(d = new Date()) {
  const s = new Date(d);
  const diff = (s.getDay() + 6) % 7; // Monday = 0
  s.setDate(s.getDate() - diff);
  s.setHours(0, 0, 0, 0);
  return s;
}

export async function getUserId() {
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user) return data.user.id;
  } catch (e) {
    // Supabase auth unavailable
  }
  const local = staffHubService.getCurrentUser();
  return local.id;
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      let supaUid: string | null = null;
      try {
        const { data } = await supabase.auth.getUser();
        supaUid = data.user?.id ?? null;
      } catch (e) {
        // offline
      }

      if (supaUid) {
        try {
          const [{ data: profile }, { data: roles }] = await Promise.all([
            supabase.from("profiles").select("*").eq("id", supaUid).single(),
            supabase.from("user_roles").select("role").eq("user_id", supaUid),
          ]);
          let avatar: string | null = null;
          if (profile?.avatar_url) {
            const { data } = await supabase.storage
              .from("avatars")
              .createSignedUrl(profile.avatar_url, 3600);
            avatar = data?.signedUrl ?? null;
          }
          if (profile) {
            return {
              uid: supaUid,
              profile,
              avatar,
              isAdmin: (roles ?? []).some((r) => r.role === "admin"),
            };
          }
        } catch (e) {
          // fall through to local
        }
      }

      // Local store user
      const u = staffHubService.getCurrentUser();
      return {
        uid: u.id,
        profile: {
          id: u.id,
          full_name: u.name,
          email: u.email,
          employee_id: `EMP-${u.id.toUpperCase()}`,
          phone: u.phone || "",
          department: u.department,
          designation: u.designation,
          joining_date: u.joiningDate || "",
          skills: [],
        },
        avatar: null,
        isAdmin: u.role === "admin",
      };
    },
  });
}

export function useMyStats() {
  return useQuery({
    queryKey: ["my-stats"],
    queryFn: async () => {
      const uid = await getUserId();
      const ws = weekStart();

      try {
        const [logs, allLogs, points, tasks, subs] = await Promise.all([
          supabase
            .from("time_logs")
            .select("log_date,hours")
            .eq("user_id", uid)
            .gte("log_date", toISODate(ws)),
          supabase.from("time_logs").select("hours").eq("user_id", uid),
          supabase.from("points_ledger").select("points").eq("user_id", uid),
          supabase.from("tasks").select("id,code,title,deadline"),
          supabase.from("task_submissions").select("task_id,status").eq("user_id", uid),
        ]);

        if (logs.data && tasks.data) {
          const today = toISODate(new Date());
          const weekLogs = logs.data ?? [];
          const hoursToday = weekLogs
            .filter((l) => l.log_date === today)
            .reduce((a, l) => a + Number(l.hours), 0);
          const hoursWeek = weekLogs.reduce((a, l) => a + Number(l.hours), 0);
          const totalHours = (allLogs.data ?? []).reduce((a, l) => a + Number(l.hours), 0);
          const totalPoints = (points.data ?? []).reduce((a, p) => a + p.points, 0);
          const done = new Set(
            (subs.data ?? []).filter((s) => s.status === "completed").map((s) => s.task_id),
          );
          const allTasks = tasks.data ?? [];
          const pending = allTasks.filter((t) => !done.has(t.id));
          const now = Date.now();
          const nextDeadline =
            pending
              .filter((t) => t.deadline && new Date(t.deadline).getTime() > now)
              .sort(
                (a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime(),
              )[0] ?? null;
          const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => {
            const d = new Date(ws);
            d.setDate(ws.getDate() + i);
            const iso = toISODate(d);
            return {
              day: label,
              hours: weekLogs
                .filter((l) => l.log_date === iso)
                .reduce((a, l) => a + Number(l.hours), 0),
            };
          });
          return {
            hoursToday,
            hoursWeek,
            totalHours,
            totalPoints,
            pendingCount: pending.length,
            completedCount: done.size,
            nextDeadline,
            weekly: days,
          };
        }
      } catch (e) {
        // Fall through to local store stats
      }

      // Local store statistics
      const allTasks = staffHubService.getTasks();
      const myTasks = allTasks.filter((t) => t.assigneeId === uid);
      const pending = myTasks.filter((t) => t.status !== "Done");
      const done = myTasks.filter((t) => t.status === "Done");
      const currentUser = staffHubService.getCurrentUser();

      const days = [
        { day: "Mon", hours: 0 },
        { day: "Tue", hours: 0 },
        { day: "Wed", hours: 0 },
        { day: "Thu", hours: 0 },
        { day: "Fri", hours: 0 },
        { day: "Sat", hours: 0 },
        { day: "Sun", hours: 0 },
      ];

      const next =
        pending.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())[0] ??
        null;

      return {
        hoursToday: 0,
        hoursWeek: 0,
        totalHours: 0,
        totalPoints: currentUser.points,
        pendingCount: pending.length,
        completedCount: done.length,
        nextDeadline: next ? { code: next.code, title: next.title, deadline: next.dueDate } : null,
        weekly: days,
      };
    },
  });
}

export function usePerformer() {
  return useQuery({
    queryKey: ["performer"],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc("performer_of_month");
        if (!error && data?.[0]) return data[0];
      } catch (e) {
        // Fall through to local
      }

      // Performer from highest points user
      const users = staffHubService.getUsers();
      const top = [...users].sort((a, b) => b.points - a.points)[0];
      return top ? { full_name: top.name, designation: top.designation, points: top.points } : null;
    },
  });
}
