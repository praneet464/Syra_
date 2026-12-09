import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  ListTodo,
  Plus,
  Sliders,
  FileText,
  Calendar,
  Check,
  Shield,
  Clock,
  Award,
} from "lucide-react";
import { toast } from "sonner";
import { RewardsLayout } from "@/components/RewardsLayout";
import { CoinIcon } from "@/components/CoinIcon";
import { Button } from "@/components/ui/button";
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
import { getCurrentUser, getIsSignedIn } from "@/lib/auth-helpers";
import { staffHubService, type StaffUser } from "@/lib/staffhub-service";
import { useTasksStore, type TaskAssignee } from "@/lib/tasks-store";

export const Route = createFileRoute("/admin/tasks")({
  ssr: false,
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    if (!isAuthed) {
      throw redirect({
        to: "/auth",
        search: { redirect: "/admin/tasks" },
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
      { title: "StaffHub Rewards — Admin Tasks & Points Management" },
      {
        name: "description",
        content: "Create and assign tasks, adjust merit points balance, and audit transaction history.",
      },
    ],
  }),
  component: AdminTasksPage,
});

function AdminTasksPage() {
  const currentUser = getCurrentUser();

  // Load real staff members from staffHubService (excluding admin)
  const [staffMembers, setStaffMembers] = useState<StaffUser[]>([]);

  useEffect(() => {
    const allUsers = staffHubService.getUsers();
    const employees = allUsers.filter((u) => u.role !== "admin");
    setStaffMembers(employees);
  }, []);

  const { createTask, pointHistory, adjustUserPoints } = useTasksStore();

  // 1. "Create & Assign New Task" Form State
  const [project, setProject] = useState("StaffHub Cloud Platform");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [deadline, setDeadline] = useState(() => {
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${nextWeek.getFullYear()}-${pad(nextWeek.getMonth() + 1)}-${pad(nextWeek.getDate())}T18:00`;
  });
  const [rewardCoins, setRewardCoins] = useState(35);

  // 2. "Manual Points Adjustment" Form State
  const [adjustEmail, setAdjustEmail] = useState("");
  const [adjustAmount, setAdjustAmount] = useState<number>(20);
  const [adjustReason, setAdjustReason] = useState("");

  const toggleAssignee = (email: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email],
    );
  };

  const handleAssignTask = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Please enter a task title.");
      return;
    }

    if (selectedAssignees.length === 0) {
      toast.error("Please select at least one assignee for this task.");
      return;
    }

    if (!deadline) {
      toast.error("Please choose a task deadline.");
      return;
    }

    const assignees: TaskAssignee[] = selectedAssignees.map((email) => {
      const staff = staffMembers.find((s) => s.email === email);
      return {
        email,
        name: staff?.name || email,
      };
    });

    const assigneeNames = assignees.map((a) => a.name).join(", ");

    const result = createTask(
      {
        project: project.trim() || "StaffHub Cloud Platform",
        title: title.trim(),
        description: description.trim(),
        assignedTo: assignees.map((a) => a.email).join(", "),
        assignedToName: assigneeNames,
        assignees,
        deadline,
        status: "Pending",
        rewardCoins: Number(rewardCoins) || 30,
      },
      true,
    );

    if (result.success) {
      toast.success("Task assigned successfully!", {
        description: `Assigned to ${assigneeNames} (Deadline: ${new Date(deadline).toLocaleDateString()}).`,
      });
      setTitle("");
      setDescription("");
    } else {
      toast.error(result.error || "Failed to create task.");
    }
  };

  const handleManualAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustEmail) {
      toast.error("Please select an employee.");
      return;
    }
    const amt = Number(adjustAmount);
    if (isNaN(amt) || amt === 0) {
      toast.error("Please enter a non-zero points adjustment amount.");
      return;
    }
    if (!adjustReason.trim()) {
      toast.error("Please provide a reason for the points adjustment.");
      return;
    }

    const member = staffMembers.find((m) => m.email === adjustEmail);
    const memberName = member ? member.name : adjustEmail;

    const res = adjustUserPoints(adjustEmail, memberName, amt, adjustReason.trim());
    toast.success(`Points updated for ${memberName}!`, {
      description: `${amt > 0 ? "+" : ""}${amt} pts applied. New balance: ${res.newBalance} pts.`,
    });
    setAdjustReason("");
  };

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3 shadow-2xs">
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>Admin Management</span>
              <span className="text-amber-700/80 font-mono text-[10px]">
                ({currentUser?.sid || "ADM-001"})
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Admin Tasks & Points Management
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Create and assign engineering tasks to staff members, perform manual points adjustments, and audit transaction records.
            </p>
          </div>
        </div>

        {/* BLOCK 1: Create & Assign New Task Form */}
        <section className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#1f6fd1]" />
              <h2 className="text-base font-extrabold text-slate-900">Create & Assign New Task</h2>
            </div>
            <span className="text-xs font-bold text-slate-400">Admin Control</span>
          </div>

          <form onSubmit={handleAssignTask} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="admin-project" className="text-xs font-bold text-slate-700">
                  Project Name
                </Label>
                <Input
                  id="admin-project"
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                  placeholder="e.g. StaffHub Cloud Platform"
                  className="bg-slate-50 border-slate-200 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="admin-title" className="text-xs font-bold text-slate-700">
                  Task Title *
                </Label>
                <Input
                  id="admin-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Distributed In-Memory Cache Failover"
                  className="bg-slate-50 border-slate-200 text-xs"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="admin-desc" className="text-xs font-bold text-slate-700">
                Task Description & Acceptance Criteria
              </Label>
              <Textarea
                id="admin-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide clear instructions and deliverable expectations for assigned employees..."
                rows={3}
                className="bg-slate-50 border-slate-200 text-xs"
              />
            </div>

            {/* Multi-Select Assignees Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700">
                  Assignees (Multi-Select: Click to assign one or more staff members) *
                </Label>
                <span className="text-[11px] font-bold text-blue-600">
                  {selectedAssignees.length} selected
                </span>
              </div>

              <div className="flex flex-wrap gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                {staffMembers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-1">
                    No staff members registered yet. Staff will appear here once registered.
                  </p>
                ) : (
                  staffMembers.map((staff) => {
                    const isSelected = selectedAssignees.includes(staff.email);
                    return (
                      <button
                        key={staff.email}
                        type="button"
                        onClick={() => toggleAssignee(staff.email)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? "bg-blue-50 text-blue-700 border border-blue-300 shadow-2xs"
                            : "bg-white text-slate-700 border border-slate-200 hover:border-blue-300"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-800 text-[10px] flex items-center justify-center font-bold">
                          {isSelected ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : staff.name[0]}
                        </span>
                        <span>{staff.name}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="admin-deadline" className="text-xs font-bold text-slate-700">
                  Deadline (Date & Time) *
                </Label>
                <Input
                  id="admin-deadline"
                  type="datetime-local"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="bg-slate-50 border-slate-200 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="admin-reward" className="text-xs font-bold text-slate-700">
                  Base Reward Coins
                </Label>
                <div className="relative">
                  <Input
                    id="admin-reward"
                    type="number"
                    min="5"
                    step="5"
                    value={rewardCoins}
                    onChange={(e) => setRewardCoins(Number(e.target.value))}
                    className="bg-slate-50 border-slate-200 text-xs pr-8"
                  />
                  <div className="absolute right-2.5 top-2.5 pointer-events-none">
                    <CoinIcon size={16} />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 py-2 rounded-xl shadow-xs cursor-pointer"
              >
                Assign Task to Selected Staff
              </Button>
            </div>
          </form>
        </section>

        {/* BLOCK 2: Manual Points Adjustment Form + Merit Points History Ledger Table */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Manual Points Form */}
          <div className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sliders className="w-4 h-4 text-[#1f6fd1]" />
              <h2 className="text-base font-extrabold text-slate-900">Manual Points Adjustment</h2>
            </div>
            <p className="text-xs text-slate-500">
              Add or deduct merit points for an employee with a transparent reason.
            </p>

            <form onSubmit={handleManualAdjust} className="space-y-3.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Select Employee *</Label>
                <Select value={adjustEmail} onValueChange={setAdjustEmail}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 text-xs">
                    <SelectValue placeholder="Select staff member" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200">
                    {staffMembers.map((s) => (
                      <SelectItem key={s.email} value={s.email} className="text-xs">
                        {s.name} ({s.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">
                  Points Amount (Positive to add, Negative to deduct) *
                </Label>
                <Input
                  type="number"
                  step="5"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(Number(e.target.value))}
                  placeholder="e.g. 25 or -10"
                  className="bg-slate-50 border-slate-200 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Adjustment Reason *</Label>
                <Textarea
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Exceptional leadership during sprint outage mitigation"
                  rows={3}
                  className="bg-slate-50 border-slate-200 text-xs"
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl py-2 cursor-pointer"
              >
                Apply Points Adjustment
              </Button>
            </form>
          </div>

          {/* Point History Ledger Table */}
          <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1f6fd1]" />
                  <h2 className="text-base font-extrabold text-slate-900">Merit Points History Ledger</h2>
                </div>
                <span className="text-xs font-bold text-slate-400">
                  {pointHistory.length} Transactions
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Transparent audit log showing how each point was earned, penalized, or manually adjusted.
              </p>

              <div className="overflow-x-auto mt-4 max-h-[380px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Points</th>
                      <th className="py-2.5 px-3">Reason / Details</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pointHistory.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No transaction history recorded yet.
                        </td>
                      </tr>
                    ) : (
                      pointHistory.map((entry) => {
                        const isPositive = entry.amount >= 0;
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 text-slate-500 text-[11px] font-mono whitespace-nowrap">
                              {entry.date}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                              {entry.name}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`font-black font-mono text-xs px-2 py-0.5 rounded ${
                                  isPositive
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {isPositive ? `+${entry.amount}` : entry.amount}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 max-w-[220px] truncate" title={entry.reason}>
                              {entry.reason}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black font-mono text-slate-900 whitespace-nowrap">
                              {entry.balanceAfter} pts
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>Real-time persistence via StaffHub Data Store</span>
              <span className="font-semibold text-slate-600">Enterprise Audit Log</span>
            </div>
          </div>
        </section>
      </div>
    </RewardsLayout>
  );
}
