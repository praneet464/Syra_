import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Medal,
  Award,
  Crown,
  Star,
  ArrowRight,
  ShieldCheck,
  Zap,
  Trophy,
} from "lucide-react";
import { RewardsLayout } from "@/components/RewardsLayout";
import { CoinIcon } from "@/components/CoinIcon";
import { getCurrentUser, getIsSignedIn } from "@/lib/auth-helpers";
import { staffHubService } from "@/lib/staffhub-service";
import { useTasksStore, isTaskAssignedToUser } from "@/lib/tasks-store";

export const Route = createFileRoute("/topyearperformer")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({ to: "/auth", search: { redirect: "/topyearperformer" } });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Star Performers" },
      {
        name: "description",
        content:
          "Top annual star performers ranked 1-5 with points and your current coins balance.",
      },
    ],
  }),
  component: TopYearPerformerPage,
});

interface StarPerformer {
  rank: number;
  name: string;
  medal: string;
  medalType: "gold" | "silver" | "bronze" | "star";
  points: number;
  role: string;
  department: string;
  avatar: string;
  highlights: string;
}

function TopYearPerformerPage() {
  const currentUser = getCurrentUser();
  const { tasks, getUserBalance } = useTasksStore();
  const coins = currentUser?.email ? getUserBalance(currentUser.email) : 0;

  const starPerformers: StarPerformer[] = useMemo(() => {
    const staffUsers = staffHubService.getUsers().filter((u) => u.role !== "admin");
    if (staffUsers.length === 0) return [];

    return staffUsers
      .map((u) => {
        const pts = getUserBalance(u.email) || u.points || 0;
        const completed = tasks.filter(
          (t) => t.status === "Completed" && isTaskAssignedToUser(t, u.email),
        ).length;
        const avatar =
          u.avatar ||
          u.name
            .split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0])
            .join("")
            .toUpperCase() ||
          "U";
        return {
          name: u.name,
          points: pts,
          role: u.designation || "Staff Member",
          department: u.department || "Engineering",
          avatar,
          highlights:
            completed > 0
              ? `Completed ${completed} verified task${completed === 1 ? "" : "s"} in ${u.department || "Engineering"}`
              : `Active member in ${u.department || "Engineering"}`,
        };
      })
      .sort((a, b) => b.points - a.points)
      .slice(0, 5)
      .map((entry, idx) => {
        const rank = idx + 1;
        const medalType: StarPerformer["medalType"] =
          rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "bronze" : "star";
        const medal =
          rank === 1
            ? "Gold Medal"
            : rank === 2
              ? "Silver Medal"
              : rank === 3
                ? "Bronze Medal"
                : "Star Performer Medal";
        return {
          rank,
          name: entry.name,
          medal,
          medalType,
          points: entry.points,
          role: entry.role,
          department: entry.department,
          avatar: entry.avatar,
          highlights: entry.highlights,
        };
      });
  }, [tasks, getUserBalance]);

  const fifthRankPoints = starPerformers.length >= 5 ? starPerformers[4]?.points ?? 0 : 0;
  const pointsToRank5 = Math.max(0, fifthRankPoints - coins);

  const getMedalVisual = (type: "gold" | "silver" | "bronze" | "star", rank: number) => {
    switch (type) {
      case "gold":
        return {
          icon: Crown,
          badgeBg: "bg-amber-100 text-amber-900 border-amber-300",
          cardBorder: "border-amber-300 ring-2 ring-amber-200/50",
          label: "🥇 1st Place • Gold Medal",
        };
      case "silver":
        return {
          icon: Medal,
          badgeBg: "bg-slate-100 text-slate-800 border-slate-300",
          cardBorder: "border-slate-300 ring-1 ring-slate-200",
          label: "🥈 2nd Place • Silver Medal",
        };
      case "bronze":
        return {
          icon: Award,
          badgeBg: "bg-orange-100 text-orange-900 border-orange-300",
          cardBorder: "border-orange-300 ring-1 ring-orange-200",
          label: "🥉 3rd Place • Bronze Medal",
        };
      default:
        return {
          icon: Star,
          badgeBg: "bg-blue-100 text-blue-900 border-blue-300",
          cardBorder: "border-slate-200",
          label: `🎖️ Rank #${rank} • Star Performer`,
        };
    }
  };

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Page Header */}
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3 shadow-2xs">
            <Crown className="w-3.5 h-3.5 text-amber-600" />
            <span>Annual Hall of Fame</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Star Performers of the Year
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl font-medium">
            Recognizing the top 5 engineers ranked across the organization for exceptional technical
            contributions and merit points.
          </p>
        </div>

        {/* 2-Column Layout: Left (Ranked 1-5 Cards), Right (Side Panel: Your Current Coins) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main Column: Top 5 Performers */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between pb-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Top 5 Ranked Engineers
              </h2>
              <span className="text-xs font-semibold text-slate-400">
                Points only • No progress bars
              </span>
            </div>

            {starPerformers.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center border border-slate-200/90 shadow-sm">
                <Trophy className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <h3 className="text-sm font-bold text-slate-800">No Star Performers yet</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Top ranked staff members will appear here once employees register and earn merit points.
                </p>
              </div>
            ) : (
              starPerformers.map((performer) => {
                const visual = getMedalVisual(performer.medalType, performer.rank);
                const Icon = visual.icon;

                return (
                  <div
                    key={performer.rank}
                    className={`rounded-2xl bg-white p-5 sm:p-6 border shadow-sm hover:shadow-md transition-all ${visual.cardBorder}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* Left: Rank & Member Details */}
                      <div className="flex items-start gap-4">
                        {/* Rank Number Badge */}
                        <div className="flex flex-col items-center justify-center shrink-0">
                          <span className="text-2xl font-black text-slate-400 font-mono">
                            #{performer.rank}
                          </span>
                        </div>

                        {/* Avatar */}
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 border border-blue-200 font-extrabold flex items-center justify-center text-sm shadow-2xs shrink-0">
                          {performer.avatar}
                        </div>

                        {/* Info */}
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="text-base font-extrabold text-slate-900">
                              {performer.name}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${visual.badgeBg}`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{visual.label}</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 font-medium">{performer.role}</p>
                          <p className="text-[11px] text-slate-400 mt-1">{performer.highlights}</p>
                        </div>
                      </div>

                      {/* Right: Points (Coin Icon + Number, no progress bars) */}
                      <div className="sm:text-right shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100 flex sm:flex-col items-center sm:items-end justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Annual Merit Points
                        </span>
                        <div className="flex items-center gap-2 mt-1 bg-amber-50 px-3.5 py-1.5 rounded-xl border border-amber-200">
                          <CoinIcon size={20} />
                          <span className="text-xl font-black text-slate-900 tabular-nums">
                            {performer.points.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Side Panel: Your Current Coins */}
          <div className="lg:col-span-1 space-y-5 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-white p-6 border border-slate-200/90 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Your Balance
                </h3>
                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Global State
                </span>
              </div>

              {/* Large Coins Display */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-[#e0ecff] via-[#ecfdf5] to-[#ffedd5] border border-indigo-200/80 text-slate-900 shadow-2xs space-y-3">
                <span className="text-xs font-bold text-indigo-700">Your Current Coins</span>
                <div className="flex items-center gap-3">
                  <CoinIcon size={32} />
                  <span className="text-3xl font-black text-orange-600 tracking-tight tabular-nums">
                    {coins}
                  </span>
                  <span className="text-xs font-bold text-slate-600 uppercase">Coins</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed pt-1 border-t border-indigo-200/60">
                  Earned from approved tasks and administrator recognitions.
                </p>
              </div>

              {/* Tips / How to rank up */}
              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900">
                  <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">How to join Star Performers</p>
                    <p className="text-[11px] text-blue-800 mt-0.5 leading-relaxed">
                      Complete peer-reviewed tasks, author technical blogs, and submit solutions to
                      problem statements to accumulate merit points.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Next Milestone</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {starPerformers.length >= 5
                        ? pointsToRank5 > 0
                          ? `Earn ${pointsToRank5} more points to match Rank #5 (${fifthRankPoints} pts).`
                          : "You are currently in the Top 5 threshold!"
                        : "Complete tasks and submit deliverables to qualify for the Top 5."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Link buttons */}
              <div className="space-y-2 pt-2">
                <Link
                  to="/tasksubmission"
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white text-xs font-bold shadow-2xs transition-all"
                >
                  <span>Go to Tasks</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/skilldirectory"
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                >
                  <span>Update My Skills</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </RewardsLayout>
  );
}
