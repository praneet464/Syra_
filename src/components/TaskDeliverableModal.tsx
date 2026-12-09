import React, { useState, useEffect } from "react";
import { Github, FileText, Send, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitSharedTaskDeliverable, type TaskItem } from "@/lib/tasks-store";

interface TaskDeliverableModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskItem | null;
  submittedBy?: string | undefined;
}

export function TaskDeliverableModal({
  open,
  onOpenChange,
  task,
  submittedBy,
}: TaskDeliverableModalProps) {
  const [githubUrl, setGithubUrl] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (task && open) {
      setGithubUrl(task.githubUrl || "");
      setProjectDescription(task.submissionDescription || "");
      setError("");
    }
  }, [task, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const res = submitSharedTaskDeliverable(task.id, {
      githubUrl,
      submissionDescription: projectDescription,
      submittedBy,
    });
    if (!res.success) {
      const msg = res.error || "Invalid submission details.";
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success("Deliverable submitted!", {
      description: `"${task.title}" with GitHub link & description sent for Admin evaluation.`,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white text-slate-900 border-indigo-200/80 rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-50 to-teal-50 text-indigo-700 border border-indigo-200">
              <Github className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Submit Task Deliverable
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Attach your GitHub link and project description for evaluation.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {task && (
          <form onSubmit={handleSubmit} noValidate className="space-y-4 py-2 text-xs">
            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100">
              <p className="font-bold text-slate-900 text-sm">{task.title}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{task.project}</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-github-url" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Github className="w-3.5 h-3.5 text-indigo-600" />
                <span>GitHub Repository / PR Link *</span>
              </Label>
              <Input
                id="task-github-url"
                type="text"
                placeholder="https://github.com/username/project-repo"
                value={githubUrl}
                onChange={(e) => {
                  setGithubUrl(e.target.value);
                  if (error) setError("");
                }}
                className="bg-slate-50 border-indigo-200 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-project-desc" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-teal-600" />
                <span>Project Description *</span>
              </Label>
              <Textarea
                id="task-project-desc"
                rows={4}
                required
                placeholder="Describe what you built, architecture decisions, and how to test it..."
                value={projectDescription}
                onChange={(e) => {
                  setProjectDescription(e.target.value);
                  if (error) setError("");
                }}
                className="bg-slate-50 border-indigo-200 text-xs min-h-[90px]"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <DialogFooter className="gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="text-xs border-slate-200"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-xs gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit for Evaluation</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
