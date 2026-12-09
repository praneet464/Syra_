import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Sparkles, Plus, Code2, Trash2, Award, CheckCircle2, Star } from "lucide-react";
import { toast } from "sonner";
import { RewardsLayout } from "@/components/RewardsLayout";
import { Button } from "@/components/ui/button";
import { getCurrentUser, getIsSignedIn } from "@/lib/auth-helpers";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/skilldirectory")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({ to: "/auth", search: { redirect: "/skilldirectory" } });
    }
    const user = getCurrentUser();
    if (user?.role === "admin") {
      throw redirect({ to: "/admin/dashboard" });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Skill Directory" },
      {
        name: "description",
        content: "Enterprise skill directory. Add and verify your engineering skills.",
      },
    ],
  }),
  component: SkillDirectoryPage,
});

interface Skill {
  id: string;
  name: string;
  level: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  addedAt: string;
}

const STORAGE_KEY = "staffhub_skills_directory_v1";

function SkillDirectoryPage() {
  const [skills, setSkills] = useState<Skill[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) return JSON.parse(saved);
      } catch {
        // default to empty
      }
    }
    return []; // Empty by default to demonstrate the empty state
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState<"Beginner" | "Intermediate" | "Advanced" | "Expert">(
    "Intermediate",
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(skills));
    } catch {
      // ignore
    }
  }, [skills]);

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) {
      toast.error("Please enter a skill name.");
      return;
    }

    const newSkill: Skill = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: skillName.trim(),
      level: skillLevel,
      addedAt: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    };

    setSkills((prev) => [newSkill, ...prev]);
    toast.success(`Skill "${newSkill.name}" added successfully!`, {
      description: `Registered at ${newSkill.level} proficiency.`,
    });

    setSkillName("");
    setSkillLevel("Intermediate");
    setModalOpen(false);
  };

  const handleDeleteSkill = (id: string, name: string) => {
    setSkills((prev) => prev.filter((s) => s.id !== id));
    toast.info(`Removed skill "${name}".`);
  };

  const getLevelBadge = (level: Skill["level"]) => {
    switch (level) {
      case "Expert":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "Advanced":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "Intermediate":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      default:
        return "bg-slate-100 text-slate-800 border-slate-200";
    }
  };

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold mb-3 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Competency Matrix</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Skill Directory
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Browse enterprise skill proficiencies and register your engineering competencies.
            </p>
          </div>

          {/* "Add My Skill" Button */}
          <Button
            onClick={() => setModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 self-start sm:self-auto shadow-sm shadow-blue-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>Add My Skill</span>
          </Button>
        </div>

        {/* Content: If empty, show exact string; else show skill cards */}
        {skills.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200/90 p-10 sm:p-16 text-center shadow-sm flex flex-col items-center justify-center min-h-[360px]">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 mb-4 shadow-xs">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              No skills added yet. Click 'Add My Skill' to get started.
            </h3>
            <p className="text-xs text-slate-500 mt-2 max-w-sm leading-relaxed">
              Register your technologies, frameworks, and architecture specializations to help leads
              assign relevant tasks and merit rewards.
            </p>
            <Button
              onClick={() => setModalOpen(true)}
              className="mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add My Skill</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Registered Skills ({skills.length})
              </h2>
              <span className="text-xs text-slate-400">Click Add My Skill to add more</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {skills.map((skill) => (
                <div
                  key={skill.id}
                  className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700">
                          <Code2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-base font-bold text-slate-900">{skill.name}</h4>
                          <span className="text-[10px] text-slate-400">Added {skill.addedAt}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteSkill(skill.id, skill.name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Remove skill"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                      <span className="text-xs text-slate-500 font-medium">Proficiency:</span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getLevelBadge(
                          skill.level,
                        )}`}
                      >
                        {skill.level}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal: Add My Skill (Name + Level) */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md bg-white text-slate-900 border-slate-200">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">Add My Skill</DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Register your technical skill and proficiency level.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleAddSkill} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="skill-name" className="text-xs font-bold text-slate-700">
                Skill Name
              </Label>
              <Input
                id="skill-name"
                placeholder="e.g. React, TypeScript, Docker, Kubernetes"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                className="bg-slate-50 border-slate-200"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="skill-level" className="text-xs font-bold text-slate-700">
                Proficiency Level
              </Label>
              <Select
                value={skillLevel}
                onValueChange={(val: string) =>
                  setSkillLevel(val as "Beginner" | "Intermediate" | "Advanced" | "Expert")
                }
              >
                <SelectTrigger id="skill-level" className="bg-slate-50 border-slate-200">
                  <SelectValue placeholder="Select proficiency level" />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200">
                  <SelectItem value="Beginner">Beginner (1-2 yrs experience)</SelectItem>
                  <SelectItem value="Intermediate">Intermediate (2-4 yrs experience)</SelectItem>
                  <SelectItem value="Advanced">Advanced (4-7 yrs experience)</SelectItem>
                  <SelectItem value="Expert">Expert (Staff / Principal level)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-2 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
              >
                Add Skill
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </RewardsLayout>
  );
}
