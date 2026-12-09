import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  ListChecks,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  User as UserIcon,
  Filter,
  MoreVertical,
  Edit2,
  Trash2,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Layers,
  Calendar,
  Award,
} from "lucide-react";
import { toast } from "sonner";
import { useStaffHub } from "@/lib/use-staffhub";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Input } from "@/components/ui/input";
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
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import type { Task, TaskPriority, TaskStatus } from "@/lib/staffhub-service";
import { useAuth } from "@/lib/auth-context";
import { getIsSignedIn } from "@/lib/auth-helpers";

export const Route = createFileRoute("/_authenticated/tasks")({
  head: () => ({
    meta: [
      { title: "Tasks — StaffHub" },
      { name: "description", content: "Manage, track, and complete workforce tasks." },
      { property: "og:title", content: "Tasks — StaffHub" },
      { property: "og:description", content: "Manage, track, and complete workforce tasks." },
    ],
  }),
  component: TasksPage,
});

function TasksPage() {
  const {
    tasks,
    users,
    currentUser,
    canManageTasks,
    setCurrentUser,
    createTask,
    updateTask,
    deleteTask,
  } = useStaffHub();

  const { isAuthenticated, openSignInModal } = useAuth();
  const isAuthed = isAuthenticated || getIsSignedIn();

  const [activeTab, setActiveTab] = useState<"all" | "my">(() => (isAuthed ? "my" : "all"));
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");

  // Dialog State: Create / Edit
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [dueDate, setDueDate] = useState("");
  const [points, setPoints] = useState<number>(100);
  const [department, setDepartment] = useState("Frontend Engineering");

  // Departments list from tasks
  const departments = useMemo(() => {
    const set = new Set(tasks.map((t) => t.department));
    return Array.from(set);
  }, [tasks]);

  // Open Create Dialog
  const handleOpenCreate = () => {
    if (!isAuthed) {
      openSignInModal("/tasks", "Create New Task", handleOpenCreate);
      return;
    }
    setEditingTask(null);
    setTitle("");
    setCode(`T${String(tasks.length + 1).padStart(2, "0")}`);
    setDescription("");
    setAssigneeId(currentUser.id);
    setPriority("Medium");
    setDueDate(new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0] || "");
    setPoints(100);
    setDepartment(currentUser.department || "Frontend Engineering");
    setDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (task: Task) => {
    if (!isAuthed) {
      openSignInModal("/tasks", `Edit Task ${task.code}: ${task.title}`, () =>
        handleOpenEdit(task),
      );
      return;
    }
    setEditingTask(task);
    setTitle(task.title);
    setCode(task.code);
    setDescription(task.description);
    setAssigneeId(task.assigneeId);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setPoints(task.points);
    setDepartment(task.department);
    setDialogOpen(true);
  };

  // Submit Create or Edit
  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthed) {
      openSignInModal("/tasks", "Save Task");
      return;
    }
    if (!title.trim()) {
      toast.error("Please enter a task title");
      return;
    }

    const assignee = users.find((u) => u.id === assigneeId) || currentUser;

    if (editingTask) {
      updateTask(editingTask.id, {
        title: title.trim(),
        code: code.trim() || editingTask.code,
        description: description.trim(),
        assigneeId: assignee.id,
        assigneeName: assignee.name,
        priority,
        dueDate,
        points: Number(points) || 100,
        department,
      });
      toast.success(`Task ${editingTask.code} updated successfully`);
    } else {
      createTask({
        code: code.trim() || `T${String(tasks.length + 1).padStart(2, "0")}`,
        title: title.trim(),
        description: description.trim(),
        assigneeId: assignee.id,
        assigneeName: assignee.name,
        priority,
        status: "To Do",
        dueDate: dueDate || new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0]!,
        points: Number(points) || 100,
        department,
        createdBy: currentUser.name,
      });
      toast.success(`Task created and assigned to ${assignee.name}`);
    }
    setDialogOpen(false);
  };

  // Status Change Handler with Points Awarding
  const handleStatusChange = (task: Task, newStatus: TaskStatus) => {
    if (!isAuthed) {
      openSignInModal("/tasks", `Task ${task.code}: ${task.title} (Mark as ${newStatus})`, () =>
        handleStatusChange(task, newStatus),
      );
      return;
    }
    if (task.status === newStatus) return;

    try {
      const res = updateTask(task.id, { status: newStatus });
      if (!res) {
        toast.error(`Unable to update task ${task.code}: Task not found.`);
        return;
      }

      if (newStatus === "Done") {
        toast.success(`🎉 Task ${task.code} Completed!`, {
          description: `Awarded +${task.points} points to ${task.assigneeName}.`,
        });
      } else {
        toast.info(`Task ${task.code} marked as "${newStatus}"`);
      }
    } catch (err) {
      toast.error(`Error updating task status: ${(err as Error).message || "Unknown error"}`);
    }
  };

  // Delete Task Handler
  const handleDeleteTask = (task: Task) => {
    if (!isAuthed) {
      openSignInModal("/tasks", `Delete Task ${task.code}`, () => handleDeleteTask(task));
      return;
    }
    if (confirm(`Are you sure you want to delete task ${task.code}: "${task.title}"?`)) {
      deleteTask(task.id);
      toast.success(`Task ${task.code} deleted`);
    }
  };

  // Filter Tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Tab filter: "my" vs "all"
      if (activeTab === "my" && t.assigneeId !== currentUser.id) return false;

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          t.title.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.assigneeName.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q);
        if (!match) return false;
      }

      // Priority filter
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;

      // Status filter
      if (statusFilter !== "all" && t.status !== statusFilter) return false;

      // Department filter
      if (departmentFilter !== "all" && t.department !== departmentFilter) return false;

      return true;
    });
  }, [tasks, activeTab, currentUser.id, search, priorityFilter, statusFilter, departmentFilter]);

  // Group by status for Board View
  const todoTasks = filteredTasks.filter((t) => t.status === "To Do");
  const inProgressTasks = filteredTasks.filter((t) => t.status === "In Progress");
  const doneTasks = filteredTasks.filter((t) => t.status === "Done");

  // Priority badge styling
  const renderPriorityBadge = (p: TaskPriority) => {
    switch (p) {
      case "Urgent":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-destructive/15 text-destructive border border-destructive/25">
            <Flame className="h-3 w-3" />
            Urgent
          </span>
        );
      case "High":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-warning/15 text-warning border border-warning/25">
            <AlertTriangle className="h-3 w-3" />
            High
          </span>
        );
      case "Medium":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25">
            Medium
          </span>
        );
      case "Low":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
            Low
          </span>
        );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Header & Role Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading">Tasks Management</h1>
            <Badge variant="primary" className="h-6">
              {tasks.length} Total
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Manage assignments, sprint deliverables, and track awarded points upon completion.
          </p>
        </div>

        {/* Right Action: User Role Switcher & New Task */}
        <div className="flex items-center flex-wrap gap-2.5">
          {isAuthenticated ? (
            /* Active User Switcher */
            <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1.5 shadow-2xs">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-xs">
                {currentUser.name[0]}
              </div>
              <div className="text-left text-xs">
                <p className="font-bold text-foreground leading-none">{currentUser.name}</p>
                <p className="text-[10px] text-muted-foreground capitalize font-semibold">
                  Role: <span className="text-primary font-bold">{currentUser.role}</span> •{" "}
                  {currentUser.points} pts
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="ml-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                    title="Switch user to test roles"
                  >
                    Switch
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5 text-xs font-bold text-muted-foreground">
                    Switch Active Role & User:
                  </div>
                  <DropdownMenuSeparator />
                  {users.map((u) => (
                    <DropdownMenuItem
                      key={u.id}
                      onClick={() => {
                        setCurrentUser(u.id);
                        toast.info(`Switched active user to ${u.name} (${u.role})`);
                      }}
                      className={`flex items-center justify-between text-xs cursor-pointer ${
                        u.id === currentUser.id ? "bg-accent font-bold" : ""
                      }`}
                    >
                      <span>{u.name}</span>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">
                        {u.role}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1.5 shadow-2xs">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-xs">
                SH
              </div>
              <div className="text-left text-xs">
                <p className="font-bold text-foreground leading-none">Public Guest Explorer</p>
                <p className="text-[10px] text-muted-foreground font-semibold">
                  Read-only view • Sign in to interact
                </p>
              </div>
            </div>
          )}

          {/* New Task Button */}
          {isAuthenticated && canManageTasks ? (
            <Button
              variant="primary"
              onClick={handleOpenCreate}
              className="shadow-xs font-semibold gap-1.5"
              id="create-new-task-btn"
            >
              <Plus className="h-4 w-4" />
              <span>New Task</span>
            </Button>
          ) : !isAuthenticated ? (
            <Button
              variant="accent"
              onClick={handleOpenCreate}
              className="shadow-xs font-semibold gap-1.5"
              id="create-new-task-btn"
            >
              <Plus className="h-4 w-4" />
              <span>New Task</span>
            </Button>
          ) : (
            <Badge variant="neutral" className="h-8 px-3 text-xs font-semibold gap-1.5">
              <span>Employee View</span>
            </Badge>
          )}
        </div>
      </header>

      {/* Tabs & Filters Bar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* My Tasks vs All Tasks Tabs */}
          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border w-fit">
            <button
              onClick={() => {
                if (!isAuthenticated) {
                  openSignInModal("/tasks", "My Assigned Tasks");
                  return;
                }
                setActiveTab("my");
              }}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                activeTab === "my"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              My Tasks ({tasks.filter((t) => t.assigneeId === currentUser.id).length})
            </button>
            <button
              onClick={() => setActiveTab("all")}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                activeTab === "all"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Team Tasks ({tasks.length})
            </button>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border">
              <button
                onClick={() => setViewMode("board")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  viewMode === "board"
                    ? "bg-card text-foreground shadow-2xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Board
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  viewMode === "list"
                    ? "bg-card text-foreground shadow-2xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                List
              </button>
            </div>
          </div>
        </div>

        {/* Search & Dropdown Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by code, title, or assignee..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs h-9 bg-card"
            />
          </div>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
          >
            <option value="all">Priority: All</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
          >
            <option value="all">Status: All</option>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Done">Done</option>
          </select>

          {/* Department Filter */}
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
          >
            <option value="all">Department: All</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Task View: Kanban Board View or List View */}
      {viewMode === "board" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {/* 1. TO DO COLUMN */}
          <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-400"></span>
                <h3 className="font-heading font-bold text-sm text-foreground">To Do</h3>
              </div>
              <Badge variant="neutral" className="text-[11px] h-5 px-1.5">
                {todoTasks.length}
              </Badge>
            </div>

            <div className="space-y-3 min-h-[200px]">
              {todoTasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                  No tasks to do
                </div>
              ) : (
                todoTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    currentUser={currentUser}
                    canManageTasks={canManageTasks}
                    onStatusChange={handleStatusChange}
                    onEdit={handleOpenEdit}
                    onDelete={handleDeleteTask}
                    priorityBadge={renderPriorityBadge(task.priority)}
                  />
                ))
              )}
            </div>
          </div>

          {/* 2. IN PROGRESS COLUMN */}
          <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse"></span>
                <h3 className="font-heading font-bold text-sm text-foreground">In Progress</h3>
              </div>
              <Badge variant="primary" className="text-[11px] h-5 px-1.5">
                {inProgressTasks.length}
              </Badge>
            </div>

            <div className="space-y-3 min-h-[200px]">
              {inProgressTasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                  No tasks in progress
                </div>
              ) : (
                inProgressTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    currentUser={currentUser}
                    canManageTasks={canManageTasks}
                    onStatusChange={handleStatusChange}
                    onEdit={handleOpenEdit}
                    onDelete={handleDeleteTask}
                    priorityBadge={renderPriorityBadge(task.priority)}
                  />
                ))
              )}
            </div>
          </div>

          {/* 3. DONE COLUMN */}
          <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-success"></span>
                <h3 className="font-heading font-bold text-sm text-foreground">Done</h3>
              </div>
              <Badge variant="success" className="text-[11px] h-5 px-1.5">
                {doneTasks.length}
              </Badge>
            </div>

            <div className="space-y-3 min-h-[200px]">
              {doneTasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                  No completed tasks yet
                </div>
              ) : (
                doneTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    currentUser={currentUser}
                    canManageTasks={canManageTasks}
                    onStatusChange={handleStatusChange}
                    onEdit={handleOpenEdit}
                    onDelete={handleDeleteTask}
                    priorityBadge={renderPriorityBadge(task.priority)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* List View */
        <Card className="divide-y divide-border overflow-hidden bg-card">
          {filteredTasks.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              No tasks matched your search or filters.
            </div>
          ) : (
            filteredTasks.map((task) => (
              <div
                key={task.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-heading text-xs font-bold px-2 py-0.5 rounded bg-rail text-primary-foreground">
                      {task.code}
                    </span>
                    {renderPriorityBadge(task.priority)}
                    <span className="text-xs font-semibold text-muted-foreground">
                      {task.department}
                    </span>
                    <Badge variant="primary" className="text-[10px] h-5 font-bold">
                      +{task.points} pts
                    </Badge>
                  </div>

                  <h3
                    onClick={() => handleOpenEdit(task)}
                    className="font-heading font-bold text-sm sm:text-base text-foreground cursor-pointer hover:text-primary transition-colors"
                  >
                    {task.title}
                  </h3>
                  <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>

                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1">
                    <span className="flex items-center gap-1 font-medium">
                      <UserIcon className="h-3.5 w-3.5" />
                      {task.assigneeName}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-medium">
                      <Clock className="h-3.5 w-3.5" />
                      Due {task.dueDate}
                    </span>
                  </div>
                </div>

                {/* Right Status Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={task.status}
                    onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                    className={`h-8 text-xs font-bold px-2.5 rounded-lg border cursor-pointer focus:outline-none ${
                      task.status === "Done"
                        ? "bg-success/15 text-success border-success/30"
                        : task.status === "In Progress"
                          ? "bg-primary/15 text-primary border-primary/30"
                          : "bg-muted text-foreground border-border"
                    }`}
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>

                  {canManageTasks && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="h-8 w-8 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground cursor-pointer">
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => handleOpenEdit(task)}
                          className="text-xs cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5 mr-2" />
                          Edit Task
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDeleteTask(task)}
                          className="text-xs text-destructive cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-2" />
                          Delete Task
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            ))
          )}
        </Card>
      )}

      {/* CREATE / EDIT TASK DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <form onSubmit={handleSubmitTask}>
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-xl font-bold font-heading">
                {editingTask ? `Edit Task (${editingTask.code})` : "Create New Task"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Assign work items, set urgency levels, and allocate completion merit points.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-1 space-y-1.5">
                  <Label htmlFor="task-code" className="text-xs font-semibold">
                    Code
                  </Label>
                  <Input
                    id="task-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="T13"
                    className="text-xs font-mono font-bold"
                    required
                  />
                </div>
                <div className="col-span-3 space-y-1.5">
                  <Label htmlFor="task-title" className="text-xs font-semibold">
                    Task Title
                  </Label>
                  <Input
                    id="task-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Star Pattern Generator"
                    className="text-xs font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-desc" className="text-xs font-semibold">
                  Description & Deliverable Criteria
                </Label>
                <textarea
                  id="task-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Outline the technical requirements and validation specs..."
                  className="w-full rounded-xl border border-border bg-card p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Assignee</Label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Priority</Label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="task-due" className="text-xs font-semibold">
                    Due Date
                  </Label>
                  <Input
                    id="task-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="text-xs h-9"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="task-pts" className="text-xs font-semibold">
                    Merit Points
                  </Label>
                  <Input
                    id="task-pts"
                    type="number"
                    min="10"
                    max="1000"
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    className="text-xs h-9 font-bold"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Department</Label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full h-9 px-2 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    <option value="Frontend Engineering">Frontend</option>
                    <option value="Backend Systems">Backend</option>
                    <option value="Product Design">Design</option>
                    <option value="Data Operations">Data Ops</option>
                    <option value="Security & Auth">Security</option>
                  </select>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {editingTask ? "Save Changes" : "Create Task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Kanban Task Card Component
function TaskCard({
  task,
  currentUser,
  canManageTasks,
  onStatusChange,
  onEdit,
  onDelete,
  priorityBadge,
}: {
  task: Task;
  currentUser: { id: string; role: string };
  canManageTasks: boolean;
  onStatusChange: (t: Task, s: TaskStatus) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  priorityBadge: React.ReactNode;
}) {
  const isAssignee = task.assigneeId === currentUser.id;

  return (
    <Card className="p-4 bg-card border-border shadow-subtle hover:shadow-card hover:-translate-y-0.5 transition-all group relative">
      {/* Top Header: Code, Priority, Dropdown */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="font-heading text-xs font-bold px-2 py-0.5 rounded bg-rail text-primary-foreground tracking-wide">
            {task.code}
          </span>
          {priorityBadge}
        </div>

        {canManageTasks && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground cursor-pointer">
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(task)} className="text-xs cursor-pointer">
                <Edit2 className="h-3.5 w-3.5 mr-2" />
                Edit Task
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(task)}
                className="text-xs text-destructive cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Task
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Task Title & Description */}
      <h4
        onClick={() => onEdit(task)}
        className="font-heading text-sm font-bold text-foreground leading-snug line-clamp-2 cursor-pointer hover:text-primary transition-colors"
      >
        {task.title}
      </h4>
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed font-normal">
        {task.description}
      </p>

      {/* Points & Department */}
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="text-[11px] font-semibold text-muted-foreground">{task.department}</span>
        <Badge variant="primary" className="text-[10px] h-5 font-bold">
          +{task.points} pts
        </Badge>
      </div>

      {/* Footer: Assignee & Action Buttons */}
      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-primary">
            {task.assigneeName[0]}
          </div>
          <span className="text-[11px] font-medium truncate max-w-[100px]">
            {isAssignee ? "You" : task.assigneeName}
          </span>
        </div>

        {/* Quick Status Action Button */}
        {task.status === "To Do" && (
          <Button
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-[11px] gap-1 font-bold"
            onClick={() => onStatusChange(task, "In Progress")}
          >
            <span>Start</span>
            <ArrowRight className="h-3 w-3" />
          </Button>
        )}

        {task.status === "In Progress" && (
          <Button
            size="sm"
            variant="primary"
            className="h-7 px-2 text-[11px] gap-1 font-bold bg-success hover:bg-success/90 text-white"
            onClick={() => onStatusChange(task, "Done")}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Complete</span>
          </Button>
        )}

        {task.status === "Done" && (
          <button
            onClick={() => onStatusChange(task, "In Progress")}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer font-medium"
            title="Reopen task"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reopen</span>
          </button>
        )}
      </div>
    </Card>
  );
}
