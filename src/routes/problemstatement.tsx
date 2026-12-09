import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  HelpCircle,
  FileQuestion,
  Plus,
  UserCheck,
  CheckCircle2,
  Trash2,
  Clock,
  Sparkles,
  Building2,
  Shield,
  Github,
  ExternalLink,
  FileText,
  Send,
  AlertCircle,
  Award,
} from "lucide-react";
import { toast } from "sonner";
import { RewardsLayout } from "@/components/RewardsLayout";
import { Button } from "@/components/ui/button";
import { CoinIcon } from "@/components/CoinIcon";
import { useCurrentUser, useIsSignedIn, getIsAdmin, getIsSignedIn } from "@/lib/auth-helpers";
import { staffHubService, type StaffUser } from "@/lib/staffhub-service";
import {
  useProblemStatementsStore,
  type ProblemStatement,
} from "@/lib/problem-statements-store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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

export const Route = createFileRoute("/problemstatement")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({ to: "/auth", search: { redirect: "/problemstatement" } });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Problem Statements" },
      {
        name: "description",
        content: "Enterprise engineering problem statements and quarterly innovation initiatives.",
      },
    ],
  }),
  component: ProblemStatementPage,
});

export default function ProblemStatementPage() {
  const navigate = useNavigate();
  const isSignedIn = useIsSignedIn();
  const currentUser = useCurrentUser();
  const isAdmin = getIsAdmin();
  const currentEmail = currentUser?.email || "";

  const {
    problemStatements,
    createProblemStatement,
    assignProblemStatement,
    submitSolution,
    approveProblemStatement,
    deleteProblemStatement,
  } = useProblemStatementsStore();

  const [staffMembers, setStaffMembers] = useState<StaffUser[]>([]);

  useEffect(() => {
    const users = staffHubService.getUsers().filter((u) => u.role !== "admin");
    setStaffMembers(users);
  }, []);

  // Admin Create Problem Statement Dialog State
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [department, setDepartment] = useState("Platform Engineering");
  const [rewardCoins, setRewardCoins] = useState(200);
  const [initialAssignee, setInitialAssignee] = useState<string>("unassigned");

  // Admin Assign Modal State
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedStatement, setSelectedStatement] = useState<ProblemStatement | null>(null);
  const [targetAssignee, setTargetAssignee] = useState<string>("");

  // Staff Solution Submission Modal State
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [submittingStatement, setSubmittingStatement] = useState<ProblemStatement | null>(null);
  const [solutionGithubUrl, setSolutionGithubUrl] = useState("");
  const [solutionDescription, setSolutionDescription] = useState("");
  const [solutionError, setSolutionError] = useState("");

  const handleOpenSubmitSolution = (item: ProblemStatement) => {
    setSubmittingStatement(item);
    setSolutionGithubUrl(item.githubUrl || "");
    setSolutionDescription(item.projectDescription || "");
    setSolutionError("");
    setSubmitDialogOpen(true);
  };

  const handleSolutionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingStatement) return;
    const res = submitSolution(submittingStatement.id, {
      githubUrl: solutionGithubUrl,
      projectDescription: solutionDescription,
      submittedBy: currentUser?.name || currentEmail,
    });
    if (!res.success) {
      const msg = res.error || "The given link is not acceptable.";
      setSolutionError(msg);
      toast.error(msg);
      return;
    }
    toast.success("Solution submitted!", {
      description: "Your GitHub link and project description are now in review by Admin.",
    });
    setSubmitDialogOpen(false);
    setSubmittingStatement(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      toast.error("Unauthorized: Only administrators can create problem statements.");
      setCreateDialogOpen(false);
      return;
    }
    if (!title.trim()) {
      toast.error("Please enter a title.");
      return;
    }

    const assignedStaff = staffMembers.find((s) => s.email === initialAssignee);

    const res = createProblemStatement({
      title: title.trim(),
      description: description.trim(),
      department,
      rewardCoins: Number(rewardCoins) || 150,
      assignedTo: assignedStaff ? assignedStaff.email : undefined,
      assignedToName: assignedStaff ? assignedStaff.name : undefined,
      status: assignedStaff ? "Assigned" : "Open",
    });

    if (res.success) {
      toast.success("Problem statement published successfully!");
      setTitle("");
      setDescription("");
      setCreateDialogOpen(false);
    } else {
      toast.error(res.error || "Failed to create problem statement.");
    }
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedStatement) return;
    if (!targetAssignee) {
      toast.error("Please select a staff member.");
      return;
    }

    const staff = staffMembers.find((s) => s.email === targetAssignee);
    const staffName = staff ? staff.name : targetAssignee;

    const res = assignProblemStatement(selectedStatement.id, targetAssignee, staffName);
    if (res.success) {
      toast.success(`Problem statement assigned to ${staffName}!`);
      setAssignDialogOpen(false);
      setSelectedStatement(null);
    } else {
      toast.error(res.error || "Failed to assign.");
    }
  };

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold mb-3 shadow-2xs">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Engineering Challenges & Hackathons</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Problem Statements
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl font-medium">
              Cross-department architectural challenges and quarterly innovation initiatives.
            </p>
          </div>

          {/* Admin-only "Create Problem Statement" button (Req 9) */}
          {isAdmin && (
            <Button
              onClick={() => setCreateDialogOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 self-start sm:self-auto shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Problem Statement</span>
            </Button>
          )}
        </div>

        {/* Problem Statements Cards List */}
        {problemStatements.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200/90 p-10 sm:p-16 text-center shadow-sm flex flex-col items-center justify-center min-h-[340px]">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-4 shadow-xs">
              <FileQuestion className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No Problem Statements available</h3>
            <p className="text-xs text-slate-500 mt-2 max-w-sm leading-relaxed">
              There are currently no active enterprise problem statements available for review.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {problemStatements.map((item) => {
              const normEmail = currentEmail.trim().toLowerCase();
              const normName = (currentUser?.name || "").trim().toLowerCase();
              const isAssignedToMe = Boolean(
                (normEmail && item.assignedTo?.trim().toLowerCase() === normEmail) ||
                  (normName && item.assignedToName?.trim().toLowerCase() === normName),
              );

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-4 hover:border-slate-300 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                            {item.department}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              item.status === "Resolved"
                                ? "bg-teal-50 text-teal-700 border border-teal-200"
                                : item.status === "In Review"
                                  ? "bg-violet-50 text-violet-700 border border-violet-200"
                                  : item.status === "Assigned"
                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {item.status}
                          </span>
                          {isAssignedToMe && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 text-amber-700 border border-amber-200">
                              Assigned to You
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                          {item.title}
                        </h3>
                      </div>

                      <div className="inline-flex items-center gap-1 font-extrabold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 shrink-0">
                        <CoinIcon size={14} />
                        <span className="text-xs">+{item.rewardCoins} pts</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>

                    {(item.githubUrl || item.projectDescription) ? (
                      <div className="p-3.5 rounded-xl bg-gradient-to-br from-sky-50/80 to-indigo-50/40 border border-indigo-200/80 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-indigo-700 text-[11px] uppercase tracking-wider">
                            Submitted Project Solution
                          </span>
                          {item.submittedAt && (
                            <span className="text-[10px] text-slate-500">{item.submittedAt}</span>
                          )}
                        </div>
                        {item.githubUrl && (
                          <a
                            href={item.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-bold text-indigo-700 hover:underline break-all"
                          >
                            <Github className="w-3.5 h-3.5 shrink-0" />
                            <span>{item.githubUrl}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        )}
                        {item.projectDescription && (
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {item.projectDescription}
                          </p>
                        )}
                      </div>
                    ) : isAssignedToMe ? (
                      <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-amber-800">Submission Required</p>
                          <p className="text-[11px] text-amber-700/90 mt-0.5">
                            Submit your GitHub repository link and project description once ready.
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleOpenSubmitSolution(item)}
                          className="h-8 px-3 bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-[11px] gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Github className="w-3.5 h-3.5" />
                          <span>Submit Solution</span>
                        </Button>
                      </div>
                    ) : item.assignedTo ? (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500">
                        Awaiting GitHub link &amp; project description from{" "}
                        <strong className="text-slate-700">{item.assignedToName || item.assignedTo}</strong>.
                      </div>
                    ) : null}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-xs">
                    <div className="text-[11px] text-slate-400">
                      {item.assignedToName ? (
                        <span className="text-slate-700 font-semibold flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                          <span>Owner: {item.assignedToName}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Open for Assignment</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {!isAdmin && isAssignedToMe && item.status !== "Resolved" && (
                        <Button
                          size="sm"
                          onClick={() => handleOpenSubmitSolution(item)}
                          className="h-7 px-3 bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-[11px] gap-1.5 cursor-pointer"
                        >
                          <Github className="w-3.5 h-3.5" />
                          <span>
                            {item.githubUrl ? "Update Solution" : "Submit GitHub & Details"}
                          </span>
                        </Button>
                      )}

                      {/* Admin Actions: Approve, Assign to Employee, Delete */}
                      {isAdmin && (
                        <>
                          {item.status === "In Review" && (
                            <Button
                              size="sm"
                              onClick={() => {
                                const res = approveProblemStatement(item.id);
                                if (res.success) {
                                  toast.success("Solution approved & points awarded!", {
                                    description: item.assignedToName
                                      ? `+${item.rewardCoins} pts awarded to ${item.assignedToName}.`
                                      : undefined,
                                  });
                                } else {
                                  toast.error(res.error || "Could not approve solution.");
                                }
                              }}
                              className="h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] gap-1 cursor-pointer"
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>Approve (+{item.rewardCoins} pts)</span>
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedStatement(item);
                              setTargetAssignee(item.assignedTo || "");
                              setAssignDialogOpen(true);
                            }}
                            className="h-7 px-2.5 text-[11px] font-bold text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5 mr-1" />
                            <span>{item.assignedTo ? "Reassign" : "Assign"}</span>
                          </Button>

                          <button
                            onClick={() => {
                              if (confirm(`Delete problem statement "${item.title}"?`)) {
                                deleteProblemStatement(item.id);
                                toast.info("Problem statement removed.");
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Statement"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Staff Submit Solution Modal (GitHub Link + Project Description) */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent className="sm:max-w-md bg-white text-slate-900 border-indigo-200/80 rounded-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-50 to-teal-50 text-indigo-700 border border-indigo-200">
                <Github className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900">
                  Submit Problem Statement Solution
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Provide your GitHub repository link and project description for Admin review.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {submittingStatement && (
            <form onSubmit={handleSolutionSubmit} noValidate className="space-y-4 py-2 text-xs">
              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100">
                <p className="font-bold text-slate-900 text-sm">{submittingStatement.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {submittingStatement.department} • +{submittingStatement.rewardCoins} pts
                </p>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="prob-github-url"
                  className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Github className="w-3.5 h-3.5 text-indigo-600" />
                  <span>GitHub Repository Link *</span>
                </Label>
                <Input
                  id="prob-github-url"
                  type="text"
                  placeholder="https://github.com/username/solution-repo"
                  value={solutionGithubUrl}
                  onChange={(e) => {
                    setSolutionGithubUrl(e.target.value);
                    if (solutionError) setSolutionError("");
                  }}
                  className="bg-slate-50 border-indigo-200 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="prob-project-desc"
                  className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-teal-600" />
                  <span>Project Description *</span>
                </Label>
                <Textarea
                  id="prob-project-desc"
                  rows={4}
                  required
                  placeholder="Explain your architecture, implementation approach, and verification results..."
                  value={solutionDescription}
                  onChange={(e) => {
                    setSolutionDescription(e.target.value);
                    if (solutionError) setSolutionError("");
                  }}
                  className="bg-slate-50 border-indigo-200 text-xs min-h-[90px]"
                />
              </div>

              {solutionError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{solutionError}</span>
                </div>
              )}

              <DialogFooter className="gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSubmitDialogOpen(false)}
                  className="text-xs border-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-xs gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Solution</span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Create Problem Statement Modal (Req 9) */}
      {isAdmin && (
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="sm:max-w-md bg-white text-slate-900 border-slate-200">
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                  <Shield className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Create Problem Statement
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    Publish an enterprise engineering challenge or innovation initiative.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 py-2">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Statement Title *</Label>
                <Input
                  placeholder="e.g. Real-Time Telemetry Pipeline Optimization"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-50 border-slate-200 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Department</Label>
                <Select value={department} onValueChange={setDepartment}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200">
                    <SelectItem value="Platform Engineering">Platform Engineering</SelectItem>
                    <SelectItem value="Design Systems">Design Systems</SelectItem>
                    <SelectItem value="DevOps & Security">DevOps & Security</SelectItem>
                    <SelectItem value="Data & Analytics">Data & Analytics</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Initial Assignee (Optional)</Label>
                <Select value={initialAssignee} onValueChange={setInitialAssignee}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 text-xs">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200">
                    <SelectItem value="unassigned">Leave Open (Unassigned)</SelectItem>
                    {staffMembers.map((s) => (
                      <SelectItem key={s.email} value={s.email}>
                        {s.name} ({s.department})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Merit Points Reward</Label>
                <Input
                  type="number"
                  step="25"
                  min="50"
                  value={rewardCoins}
                  onChange={(e) => setRewardCoins(Number(e.target.value))}
                  className="bg-slate-50 border-slate-200 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Description & Goals</Label>
                <Textarea
                  placeholder="Describe technical constraints, architecture requirements, and success metrics..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-50 border-slate-200 text-xs min-h-[80px]"
                />
              </div>

              <DialogFooter className="pt-2 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateDialogOpen(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  Publish Statement
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Admin Assign Modal */}
      {isAdmin && (
        <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
          <DialogContent className="sm:max-w-md bg-white text-slate-900 border-slate-200">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Assign Problem Statement
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Designate an engineering owner for &ldquo;{selectedStatement?.title}&rdquo;.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleAssignSubmit} className="space-y-3.5 py-2">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Select Engineer *</Label>
                <Select value={targetAssignee} onValueChange={setTargetAssignee}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 text-xs">
                    <SelectValue placeholder="Select staff member" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200">
                    {staffMembers.map((s) => (
                      <SelectItem key={s.email} value={s.email}>
                        {s.name} ({s.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <DialogFooter className="pt-2 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssignDialogOpen(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  Confirm Assignment
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </RewardsLayout>
  );
}
