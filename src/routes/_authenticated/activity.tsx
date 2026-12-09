import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Activity as ActivityIcon,
  CheckCircle2,
  ListChecks,
  Target,
  Gift,
  Link2,
  Trash2,
  Clock,
  Search,
  Filter,
  User as UserIcon,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { useStaffHub } from "@/lib/use-staffhub";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Input } from "@/components/ui/input";
import type { ActivityType } from "@/lib/staffhub-service";

export const Route = createFileRoute("/_authenticated/activity")({
  head: () => ({
    meta: [
      { title: "Activity — StaffHub" },
      { name: "description", content: "Chronological audit log of all workspace events." },
      { property: "og:title", content: "Activity — StaffHub" },
      { property: "og:description", content: "Chronological audit log of all workspace events." },
    ],
  }),
  component: ActivityPage,
});

function ActivityPage() {
  const { activities, users } = useStaffHub();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState<string>("all");

  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      // Type Filter
      if (typeFilter !== "all") {
        if (typeFilter === "tasks" && !act.type.startsWith("task")) return false;
        if (typeFilter === "goals" && !act.type.startsWith("goal")) return false;
        if (typeFilter === "rewards" && !act.type.startsWith("reward")) return false;
        if (typeFilter === "links" && !act.type.startsWith("link")) return false;
      }

      // User Filter
      if (userFilter !== "all" && act.userId !== userFilter) return false;

      // Search Query
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          act.userName.toLowerCase().includes(q) ||
          act.action.toLowerCase().includes(q) ||
          (act.details && act.details.toLowerCase().includes(q));
        if (!match) return false;
      }

      return true;
    });
  }, [activities, typeFilter, userFilter, search]);

  const renderActionIcon = (type: ActivityType) => {
    switch (type) {
      case "task_completed":
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-success/15 text-success">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        );
      case "task_assigned":
      case "task_created":
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <ListChecks className="h-5 w-5" />
          </div>
        );
      case "task_status_changed":
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <ArrowRight className="h-5 w-5" />
          </div>
        );
      case "goal_created":
      case "goal_updated":
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning/15 text-warning">
            <Target className="h-5 w-5" />
          </div>
        );
      case "reward_redeemed":
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Gift className="h-5 w-5" />
          </div>
        );
      case "link_created":
      case "link_deleted":
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Link2 className="h-5 w-5" />
          </div>
        );
      default:
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <ActivityIcon className="h-5 w-5" />
          </div>
        );
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading">Activity & Audit Feed</h1>
            <Badge variant="primary" className="h-6">
              {activities.length} Events
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Chronological live log of tasks assigned, completed deliverables, goal updates, and
            reward redemptions.
          </p>
        </div>
      </header>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search activity events..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9 bg-card"
          />
        </div>

        {/* Action Type Filter */}
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
        >
          <option value="all">All Event Types</option>
          <option value="tasks">Tasks Events</option>
          <option value="goals">Goal Updates</option>
          <option value="rewards">Rewards Redemptions</option>
          <option value="links">Link Resources</option>
        </select>

        {/* User Filter */}
        <select
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
        >
          <option value="all">All Team Members</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.role})
            </option>
          ))}
        </select>
      </div>

      {/* Activity Timeline List */}
      <Card className="divide-y divide-border overflow-hidden bg-card border-border shadow-subtle">
        {filteredActivities.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            No events match your selected filters.
          </div>
        ) : (
          filteredActivities.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 flex items-start gap-4 hover:bg-muted/20 transition-colors"
            >
              {/* Event Icon */}
              <div className="shrink-0 mt-0.5">{renderActionIcon(item.type)}</div>

              {/* Event Text & Details */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <p className="text-sm font-medium text-foreground">
                    <span className="font-bold text-foreground hover:text-primary transition-colors">
                      {item.userName}
                    </span>{" "}
                    <span className="text-muted-foreground">{item.action}</span>
                  </p>

                  <span className="text-[11px] font-medium text-muted-foreground shrink-0 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatTimestamp(item.timestamp)}
                  </span>
                </div>

                {item.details && (
                  <p className="text-xs font-semibold text-primary/90 bg-primary/5 border border-primary/15 rounded-lg px-2.5 py-1 w-fit">
                    {item.details}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
