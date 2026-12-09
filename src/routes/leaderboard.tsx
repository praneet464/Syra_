import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Trophy, Award, Medal, Users, Calendar, Star } from "lucide-react";
import { RewardsLayout } from "@/components/RewardsLayout";
import { CoinIcon } from "@/components/CoinIcon";
import { getIsSignedIn } from "@/lib/auth-helpers";
import { staffHubService } from "@/lib/staffhub-service";
import { useTasksStore, isTaskAssignedToUser } from "@/lib/tasks-store";

export const Route = createFileRoute("/leaderboard")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({ to: "/auth", search: { redirect: "/leaderboard" } });
    }
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Leaderboard" },
      {
        name: "description",
        content:
          "Track team rankings, top monthly performers across Overall, Projects, Blogs, and Tutorials.",
      },
    ],
  }),
  component: LeaderboardPage,
});

type TabType = "Overall" | "Projects" | "Blogs" | "Tutorials";

interface Performer {
  rank: number;
  name: string;
  medal: string;
  medalType: "gold" | "silver" | "bronze" | "star";
  points: number;
  month: string;
  role: string;
  department: string;
  avatar: string;
}

function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<TabType>("Overall");
  const { tasks, getUserBalance } = useTasksStore();

  const currentMonthLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const currentPeriodShort = new Date().toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  const staffUsers = useMemo(
    () => staffHubService.getUsers().filter((u) => u.role !== "admin"),
    [],
  );

  const performers: Performer[] = useMemo(() => {
    if (staffUsers.length === 0) return [];

    const scored = staffUsers
      .map((u) => {
        let pts = 0;
        if (activeTab === "Overall") {
          pts = getUserBalance(u.email) || u.points || 0;
        } else if (activeTab === "Projects") {
          pts = tasks
            .filter((t) => t.status === "Completed" && isTaskAssignedToUser(t, u.email))
            .reduce((acc, t) => acc + (t.rewardCoins || 0), 0);
        }
        const initials =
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
          avatar: initials,
        };
      })
      .filter((entry) => activeTab === "Overall" || entry.points > 0)
      .sort((a, b) => b.points - a.points);

    return scored.map((entry, idx) => {
      const rank = idx + 1;
      const medalType: Performer["medalType"] =
        rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "bronze" : "star";
      const medal =
        rank === 1
          ? "Gold Medal"
          : rank === 2
            ? "Silver Medal"
            : rank === 3
              ? "Bronze Medal"
              : "Star Performer";
      return {
        rank,
        name: entry.name,
        medal,
        medalType,
        points: entry.points,
        month: currentMonthLabel,
        role: entry.role,
        department: entry.department,
        avatar: entry.avatar,
      };
    });
  }, [staffUsers, activeTab, tasks, getUserBalance, currentMonthLabel]);

  const topThree = performers.slice(0, 3);
  const topScore = performers[0]?.points ?? 0;
  const pointsPool = performers.reduce((acc, p) => acc + p.points, 0);

  const tabs: TabType[] = ["Overall", "Projects", "Blogs", "Tutorials"];

  const getMedalBadge = (type: "gold" | "silver" | "bronze" | "star") => {
    switch (type) {
      case "gold":
        return {
          icon: Trophy,
          bg: "bg-amber-100 text-amber-800 border-amber-300",
          cardBorder: "border-amber-300 ring-2 ring-amber-200/60",
          label: "🥇 1st Place",
          color: "text-amber-600",
        };
      case "silver":
        return {
          icon: Medal,
          bg: "bg-slate-100 text-slate-800 border-slate-300",
          cardBorder: "border-slate-300 ring-1 ring-slate-200",
          label: "🥈 2nd Place",
          color: "text-slate-600",
        };
      case "bronze":
        return {
          icon: Award,
          bg: "bg-orange-100 text-orange-900 border-orange-300",
          cardBorder: "border-orange-300 ring-1 ring-orange-200",
          label: "🥉 3rd Place",
          color: "text-orange-700",
        };
      default:
        return {
          icon: Star,
          bg: "bg-blue-100 text-blue-900 border-blue-300",
          cardBorder: "border-slate-200",
          label: "Top 5",
          color: "text-blue-600",
        };
    }
  };

  return (
    <RewardsLayout>
      <div className="space-y-8 py-2">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3 shadow-2xs">
              <Trophy className="w-3.5 h-3.5 text-amber-600" />
              <span>Rankings & Recognition</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Leaderboard
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Celebrate top achievements and category leaders for {currentMonthLabel}.
            </p>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-bold text-slate-600 self-start sm:self-auto">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>Month: {currentMonthLabel}</span>
          </div>
        </div>

        {/* Stat Cards (4 Multi-Tone Light Combinations) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/50 p-5 border border-sky-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-800/80">
              Total Members
            </p>
            <div className="flex items-center gap-2 mt-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <span className="text-2xl font-black text-slate-900">{staffUsers.length}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Active participants</p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 p-5 border border-amber-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800/80">Top Score</p>
            <div className="flex items-center gap-2 mt-2">
              <CoinIcon size={20} />
              <span className="text-2xl font-black text-slate-900">
                {topScore.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-orange-600 font-bold mt-1">
              {performers[0] ? `${performers[0].name} (${activeTab})` : "No rankings yet"}
            </p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/50 p-5 border border-violet-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-800/80">
              Current Period
            </p>
            <div className="flex items-center gap-2 mt-2">
              <Calendar className="w-5 h-5 text-violet-600" />
              <span className="text-xl sm:text-2xl font-black text-slate-900">
                {currentPeriodShort}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Active sprint cycle</p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 p-5 border border-emerald-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800/80">Points Pool</p>
            <div className="flex items-center gap-2 mt-2">
              <CoinIcon size={20} />
              <span className="text-2xl font-black text-slate-900">
                {pointsPool.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Total distributed</p>
          </div>
        </div>

        {/* Category Tabs: Overall / Projects / Blogs / Tutorials */}
        <div className="border-b border-indigo-100">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {tabs.map((tab) => {
              const isSelected = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? "bg-gradient-to-r from-indigo-600 to-teal-500 text-white shadow-xs"
                      : "bg-white text-slate-600 hover:text-indigo-700 hover:bg-indigo-50/50 border border-indigo-100"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        {/* Top 3 Cards (Name, Medal, Points, Month) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Top 3 Performers ({activeTab})
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              Points only • No progress bars
            </span>
          </div>

          {topThree.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center border border-slate-200/90 shadow-sm">
              <Trophy className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">No performers in {activeTab} yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Rankings will appear automatically as staff members register and earn merit points.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {topThree.map((item) => {
                const badge = getMedalBadge(item.medalType);
                const Icon = badge.icon;

                return (
                  <div
                    key={item.name}
                    className={`relative flex flex-col justify-between rounded-2xl bg-white p-6 border shadow-sm hover:shadow-lg transition-all ${badge.cardBorder}`}
                  >
                    {/* Top Bar inside card */}
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${badge.bg}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{badge.label}</span>
                        </span>

                        <span className="text-[11px] font-bold text-slate-400 font-mono">
                          {item.month}
                        </span>
                      </div>

                      {/* Performer Info */}
                      <div className="flex items-center gap-3 mt-2">
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 border border-blue-200 font-extrabold flex items-center justify-center text-sm shadow-2xs">
                          {item.avatar}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-extrabold text-slate-900 truncate">
                            {item.name}
                          </h3>
                          <p className="text-xs text-slate-500 truncate font-medium">{item.role}</p>
                        </div>
                      </div>
                    </div>

                    {/* Points Only (Coin icon + Number, strictly no progress bars) */}
                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">Earned Points</span>
                      <div className="flex items-center gap-2 bg-amber-50/80 px-3 py-1.5 rounded-xl border border-amber-200">
                        <CoinIcon size={20} />
                        <span className="text-lg font-black text-slate-900 tabular-nums">
                          {item.points.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Full Rankings Table for Tab */}
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Rankings Breakdown — {activeTab}</h3>
            <span className="text-xs text-slate-400 font-medium">Updated live</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-6">Rank</th>
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-6">Department</th>
                  <th className="py-3 px-6">Month</th>
                  <th className="py-3 px-6 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {performers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-slate-400">
                      No rankings recorded yet. Evaluate completed tasks to populate leaderboard scores.
                    </td>
                  </tr>
                ) : (
                  performers.map((p) => (
                    <tr key={p.name} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6 font-bold">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-extrabold ${
                            p.rank === 1
                              ? "bg-amber-100 text-amber-800"
                              : p.rank === 2
                                ? "bg-slate-200 text-slate-800"
                                : p.rank === 3
                                  ? "bg-orange-100 text-orange-800"
                                  : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {p.rank}
                        </span>
                      </td>
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-stone-100 text-slate-700 border border-stone-200 font-bold text-[10px] flex items-center justify-center">
                            {p.avatar}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 text-xs">{p.name}</p>
                            <p className="text-[10px] text-slate-400">{p.role}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-slate-500">{p.department}</td>
                      <td className="py-3.5 px-6 font-mono text-[11px] text-slate-500">{p.month}</td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
                          <CoinIcon size={16} />
                          <span className="tabular-nums">{p.points.toLocaleString()}</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RewardsLayout>
  );
}
