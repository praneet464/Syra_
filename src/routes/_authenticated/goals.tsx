import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Target,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Layers,
  Search,
  MoreVertical,
  Edit2,
  Trash2,
  Link as LinkIcon,
  Sparkles,
  Calendar,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { useStaffHub } from "@/lib/use-staffhub";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import type { Goal, GoalStatus } from "@/lib/staffhub-service";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({
    meta: [
      { title: "My Goals — StaffHub" },
      { name: "description", content: "Track team objectives and auto-updating goal progress." },
      { property: "og:title", content: "My Goals — StaffHub" },
      {
        property: "og:description",
        content: "Track team objectives and auto-updating goal progress.",
      },
    ],
  }),
  component: GoalsPage,
});

function GoalsPage() {
  const { goals, tasks, currentUser, canManageTasks, createGoal, updateGoal, deleteGoal } =
    useStaffHub();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Dialog State: Create / Edit
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState<number>(100);
  const [unit, setUnit] = useState("%");
  const [deadline, setDeadline] = useState("");
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);

  // Open Create Dialog
  const handleOpenCreate = () => {
    setEditingGoal(null);
    setTitle("");
    setDescription("");
    setTarget(100);
    setUnit("%");
    setDeadline(new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0] || "");
    setSelectedTaskIds([]);
    setDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description);
    setTarget(goal.target);
    setUnit(goal.unit);
    setDeadline(goal.deadline);
    setSelectedTaskIds(goal.linkedTaskIds || []);
    setDialogOpen(true);
  };

  // Submit Goal
  const handleSubmitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a goal title");
      return;
    }

    if (editingGoal) {
      updateGoal(editingGoal.id, {
        title: title.trim(),
        description: description.trim(),
        target: Number(target) || 100,
        unit,
        deadline,
        linkedTaskIds: selectedTaskIds,
      });
      toast.success("Goal updated successfully");
    } else {
      createGoal({
        title: title.trim(),
        description: description.trim(),
        target: Number(target) || 100,
        unit,
        deadline: deadline || new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0]!,
        status: "On track",
        linkedTaskIds: selectedTaskIds,
        ownerId: currentUser.id,
        ownerName: currentUser.name,
      });
      toast.success("Goal created successfully");
    }
    setDialogOpen(false);
  };

  const handleDeleteGoal = (goal: Goal) => {
    if (confirm(`Are you sure you want to delete goal: "${goal.title}"?`)) {
      deleteGoal(goal.id);
      toast.success("Goal deleted");
    }
  };

  // Toggle Linked Task Selection in Dialog
  const toggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    );
  };

  // Filtered Goals
  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      if (statusFilter !== "all" && g.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          g.title.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.ownerName.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [goals, statusFilter, search]);

  // Overall Goal Stats
  const completedCount = goals.filter((g) => g.status === "Completed").length;
  const onTrackCount = goals.filter((g) => g.status === "On track").length;
  const atRiskCount = goals.filter((g) => g.status === "At risk").length;

  const renderStatusBadge = (status: GoalStatus) => {
    switch (status) {
      case "Completed":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-success/15 text-success border border-success/25">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Completed
          </span>
        );
      case "At risk":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-warning/15 text-warning border border-warning/25">
            <AlertTriangle className="h-3.5 w-3.5" />
            At risk
          </span>
        );
      case "On track":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/25">
            <Clock className="h-3.5 w-3.5" />
            On track
          </span>
        );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading">
              Performance Goals & OKRs
            </h1>
            <Badge variant="primary" className="h-6">
              {goals.length} Goals
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Track key milestones. Linked tasks automatically sync goal progress as they are
            completed.
          </p>
        </div>

        {canManageTasks ? (
          <Button
            variant="primary"
            onClick={handleOpenCreate}
            className="shadow-xs font-semibold gap-1.5"
            id="create-new-goal-btn"
          >
            <Plus className="h-4 w-4" />
            <span>New Goal</span>
          </Button>
        ) : (
          <Badge variant="neutral" className="h-8 px-3 text-xs font-semibold gap-1.5">
            <span>View Only</span>
          </Badge>
        )}
      </header>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-4 bg-card shadow-subtle border-border">
          <p className="text-xs font-medium text-muted-foreground">Total Objectives</p>
          <p className="text-2xl font-extrabold font-heading text-foreground mt-0.5">
            {goals.length}
          </p>
        </Card>
        <Card className="p-4 bg-card shadow-subtle border-border">
          <p className="text-xs font-medium text-muted-foreground">On Track</p>
          <p className="text-2xl font-extrabold font-heading text-primary mt-0.5">{onTrackCount}</p>
        </Card>
        <Card className="p-4 bg-card shadow-subtle border-border">
          <p className="text-xs font-medium text-muted-foreground">At Risk</p>
          <p className="text-2xl font-extrabold font-heading text-warning mt-0.5">{atRiskCount}</p>
        </Card>
        <Card className="p-4 bg-card shadow-subtle border-border">
          <p className="text-xs font-medium text-muted-foreground">Completed</p>
          <p className="text-2xl font-extrabold font-heading text-success mt-0.5">
            {completedCount}
          </p>
        </Card>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search goals by title or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9 bg-card"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
          >
            <option value="all">Status: All</option>
            <option value="On track">On track</option>
            <option value="At risk">At risk</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Goal Cards Grid */}
      <div className="space-y-4">
        {filteredGoals.length === 0 ? (
          <Card className="p-12 text-center text-sm text-muted-foreground">
            No goals found matching your search criteria.
          </Card>
        ) : (
          filteredGoals.map((goal) => {
            const linkedTasks = tasks.filter((t) => (goal.linkedTaskIds || []).includes(t.id));
            const completedLinked = linkedTasks.filter((t) => t.status === "Done").length;

            return (
              <Card
                key={goal.id}
                className="p-5 sm:p-6 bg-card border-border shadow-subtle hover:shadow-card transition-all space-y-4"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-heading text-lg font-bold text-foreground">
                        {goal.title}
                      </h3>
                      {renderStatusBadge(goal.status)}
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl leading-relaxed">
                      {goal.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-start">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      Target: {goal.deadline}
                    </span>

                    {canManageTasks && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="h-8 w-8 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground cursor-pointer">
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => handleOpenEdit(goal)}
                            className="text-xs cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5 mr-2" />
                            Edit Goal
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteGoal(goal)}
                            className="text-xs text-destructive cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-2" />
                            Delete Goal
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>

                {/* Progress Bar Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      Progress: <span className="text-primary font-bold">{goal.current}%</span>
                    </span>
                    <span className="text-muted-foreground font-medium">
                      Target: {goal.target}
                      {goal.unit}
                    </span>
                  </div>
                  <Progress value={goal.current} className="h-2.5 rounded-full" />
                </div>

                {/* Linked Tasks Section */}
                {linkedTasks.length > 0 && (
                  <div className="pt-3 border-t border-border">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <LinkIcon className="h-3.5 w-3.5 text-primary" />
                        Linked Tasks ({completedLinked}/{linkedTasks.length} Completed)
                      </p>
                      <span className="text-[11px] font-semibold text-primary">
                        Auto-updates as tasks are marked Done
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                      {linkedTasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-muted/30 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                t.status === "Done"
                                  ? "bg-success"
                                  : t.status === "In Progress"
                                    ? "bg-primary"
                                    : "bg-muted-foreground/40"
                              }`}
                            />
                            <span className="font-mono font-bold text-[11px] text-foreground shrink-0">
                              {t.code}
                            </span>
                            <span className="truncate text-muted-foreground font-medium">
                              {t.title}
                            </span>
                          </div>
                          <Badge
                            variant={
                              t.status === "Done"
                                ? "success"
                                : t.status === "In Progress"
                                  ? "primary"
                                  : "neutral"
                            }
                            className="text-[10px] h-5 px-1.5 shrink-0"
                          >
                            {t.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* CREATE / EDIT GOAL DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <form onSubmit={handleSubmitGoal}>
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-xl font-bold font-heading">
                {editingGoal ? "Edit Goal" : "Create New Goal"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Set milestone criteria and link tasks to automatically drive progress.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="goal-title" className="text-xs font-semibold">
                  Goal Title
                </Label>
                <Input
                  id="goal-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Q4 Platform Scalability & API Latency"
                  className="text-xs font-semibold"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-desc" className="text-xs font-semibold">
                  Goal Description & Desired Outcome
                </Label>
                <textarea
                  id="goal-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe measurable targets and team impact..."
                  className="w-full rounded-xl border border-border bg-card p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="goal-target" className="text-xs font-semibold">
                    Target Value
                  </Label>
                  <Input
                    id="goal-target"
                    type="number"
                    min="1"
                    max="1000"
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value))}
                    className="text-xs h-9 font-bold"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="goal-deadline" className="text-xs font-semibold">
                    Target Deadline
                  </Label>
                  <Input
                    id="goal-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="text-xs h-9"
                    required
                  />
                </div>
              </div>

              {/* Link Tasks Selector */}
              <div className="space-y-2 pt-1">
                <Label className="text-xs font-semibold">
                  Link Associated Tasks ({selectedTaskIds.length} Selected)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Goal progress % will auto-calculate based on how many of these tasks are Done.
                </p>

                <div className="max-h-48 overflow-y-auto rounded-xl border border-border bg-muted/20 p-2 space-y-1.5 divide-y divide-border/50">
                  {tasks.map((task) => {
                    const isSelected = selectedTaskIds.includes(task.id);
                    return (
                      <div
                        key={task.id}
                        onClick={() => toggleTaskSelection(task.id)}
                        className={`p-2 rounded-lg flex items-center justify-between text-xs cursor-pointer transition-colors ${
                          isSelected ? "bg-primary/10 text-primary font-bold" : "hover:bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate pr-2">
                          <div
                            className={`h-4 w-4 rounded flex items-center justify-center border ${
                              isSelected
                                ? "bg-primary border-primary text-white"
                                : "border-border bg-card"
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </div>
                          <span className="font-mono text-[11px]">{task.code}</span>
                          <span className="truncate">{task.title}</span>
                        </div>
                        <Badge
                          variant={task.status === "Done" ? "success" : "neutral"}
                          className="text-[10px] h-4 px-1 shrink-0"
                        >
                          {task.status}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {editingGoal ? "Save Changes" : "Create Goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
