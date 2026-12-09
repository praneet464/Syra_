import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Gift,
  Award,
  Shirt,
  Headphones,
  CalendarHeart,
  Utensils,
  CheckCircle2,
  Sparkles,
  Clock,
  AlertCircle,
  ShoppingBag,
  Trophy,
  Medal,
  Plus,
  Crown,
  Flame,
  User as UserIcon,
  Check,
  Laptop,
  Coffee,
  Ticket,
  HeartPulse,
  Plane,
  BookOpen,
  Search,
  Edit3,
  Trash2,
  PackageCheck,
  ExternalLink,
  KeyRound,
  Copy,
  Mail,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { useStaffHub } from "@/lib/use-staffhub";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  staffHubService,
  getCurrentMonthKey,
  type Reward,
} from "@/lib/staffhub-service";
import { sendEmail } from "@/lib/email-service";
import { getIsSignedIn, useCurrentUser, getCurrentUser, getIsAdmin } from "@/lib/auth-helpers";
import { useCoins } from "@/lib/rewards-context";
import { useTasksStore, addUserCoins } from "@/lib/tasks-store";
import { redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/rewards")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (!getIsSignedIn()) {
      throw redirect({
        to: "/auth",
        search: { redirect: "/rewards" },
      });
    }
  },
  head: () => ({
    meta: [
      { title: "Turn Earned Merit into Real Perks — StaffHub Rewards" },
      {
        name: "description",
        content: "Redeem earned merit points for perks and track team rankings.",
      },
      { property: "og:title", content: "Turn Earned Merit into Real Perks — StaffHub Rewards" },
      {
        property: "og:description",
        content: "Redeem earned merit points for perks and track team rankings.",
      },
    ],
  }),
  component: RewardsPage,
});

const REWARD_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Gift: Gift,
  Headphones: Headphones,
  Shirt: Shirt,
  CalendarHeart: CalendarHeart,
  Award: Award,
  Utensils: Utensils,
  Laptop: Laptop,
  Coffee: Coffee,
  Ticket: Ticket,
  HeartPulse: HeartPulse,
  Sparkles: Sparkles,
  Plane: Plane,
  BookOpen: BookOpen,
};

const CATEGORIES = [
  "Dining",
  "Vouchers",
  "Gadgets",
  "Wellness",
  "Swag",
  "Experience",
  "Perk",
  "Learning",
] as const;

function RewardsPage() {
  const navigate = useNavigate();
  const isSignedIn = getIsSignedIn();
  const user = useCurrentUser() || getCurrentUser();
  const {
    rewards,
    redemptions,
    users,
    tasks,
    currentUser,
    isAdmin: staffHubIsAdmin,
    redeemReward,
    createReward,
    updateReward,
    deleteReward,
    updateRedemptionStatus,
    monthlyRedeemCode,
    setMonthlyRedeemCode,
  } = useStaffHub();

  const userName = user?.name || currentUser?.name || "Team Member";
  const userEmail = user?.email || currentUser?.email || "";
  const { coins, addCoins } = useCoins();
  const { getUserBalance } = useTasksStore();
  const userRecord = userEmail
    ? staffHubService.getUsers().find((u) => u.email.toLowerCase() === userEmail.toLowerCase())
    : null;
  const userPoints = Math.max(getUserBalance(userEmail) || 0, userRecord?.points ?? 0);

  const authUser = useCurrentUser() || getCurrentUser();
  const isAdmin = staffHubIsAdmin || authUser?.role === "admin" || getIsAdmin();

  const [activeTab, setActiveTab] = useState<"catalog" | "history" | "leaderboard">("catalog");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "stock-desc" | "value-desc">("featured");

  // Confirmation + Redeem Code Modal State
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [selectedReward, setSelectedReward] = useState<Reward | null>(null);
  const [enteredRedeemCode, setEnteredRedeemCode] = useState("");
  const [claimCodeError, setClaimCodeError] = useState("");
  const [claimCompletedReward, setClaimCompletedReward] = useState<Reward | null>(null);
  const [sendingCodeEmail, setSendingCodeEmail] = useState(false);

  // Admin Monthly Redeem Code Edit State
  const [adminCodeDraft, setAdminCodeDraft] = useState(monthlyRedeemCode);
  const [sendingWinnerCodeEmail, setSendingWinnerCodeEmail] = useState(false);

  // Admin Add / Edit Reward Modal State
  const [addRewardModalOpen, setAddRewardModalOpen] = useState(false);
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);
  const [rewardTitle, setRewardTitle] = useState("");
  const [rewardDescription, setRewardDescription] = useState("");
  const [rewardPoints, setRewardPoints] = useState<number>(2000);
  const [rewardCategory, setRewardCategory] = useState<Reward["category"]>("Vouchers");
  const [rewardIcon, setRewardIcon] = useState<string>("Gift");
  const [rewardStock, setRewardStock] = useState<number>(10);
  const [rewardPartnerName, setRewardPartnerName] = useState("");
  const [rewardPartnerUrl, setRewardPartnerUrl] = useState("");
  const [rewardRedeemCode, setRewardRedeemCode] = useState("");

  const categories = useMemo(() => {
    return Array.from(new Set(rewards.map((r) => r.category)));
  }, [rewards]);

  const filteredRewards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rewards.filter((r) => {
      if (selectedCategory !== "all" && r.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
    if (sortBy === "stock-desc") {
      return [...list].sort((a, b) => b.stock - a.stock);
    }
    if (sortBy === "value-desc") {
      return [...list].sort((a, b) => b.pointsCost - a.pointsCost);
    }
    return list;
  }, [rewards, selectedCategory, searchQuery, sortBy]);

  const myRedemptions = useMemo(() => {
    const currentId = currentUser?.id || user?.sid;
    const currentEmail = (user?.email || currentUser?.email || "").toLowerCase();
    const currentName = (user?.name || currentUser?.name || "").toLowerCase();
    return redemptions.filter(
      (r) =>
        (currentId && r.userId === currentId) ||
        (currentEmail && r.userId?.toLowerCase() === currentEmail) ||
        (currentName && r.userName?.toLowerCase() === currentName),
    );
  }, [redemptions, currentUser, user]);

  // Leaderboard Calculation (exclude admin account & merge real points from tasks-store)
  const leaderboardUsers = useMemo(() => {
    return [...users]
      .filter((u) => u.role !== "admin")
      .map((u) => {
        const completedTasksCount = tasks.filter(
          (t) => t.assigneeId === u.id && t.status === "Done",
        ).length;
        const effectivePoints = Math.max(getUserBalance(u.email) || 0, u.points || 0);
        return {
          ...u,
          points: effectivePoints,
          completedTasksCount,
        };
      })
      .sort((a, b) => b.points - a.points);
  }, [users, tasks, getUserBalance]);

  const topThree = useMemo(() => {
    return leaderboardUsers.slice(0, 3);
  }, [leaderboardUsers]);

  // Performer of the Month: Rank #1 non-admin staff member with points > 0
  const topPerformer = useMemo(
    () => leaderboardUsers.find((u) => u.points > 0),
    [leaderboardUsers],
  );
  const topEmployee = topPerformer;

  const isTopPerformer = useMemo(() => {
    if (!topPerformer || (!currentUser && !user)) return false;
    const currentId = currentUser?.id || user?.sid;
    const currentEmail = (user?.email || currentUser?.email || "").toLowerCase();
    const currentName = (user?.name || currentUser?.name || "").toLowerCase();

    if (currentId && topPerformer.id === currentId) return true;
    if (currentEmail && topPerformer.email && topPerformer.email.toLowerCase() === currentEmail) {
      return true;
    }
    if (currentName && topPerformer.name && topPerformer.name.toLowerCase() === currentName) {
      return true;
    }
    return false;
  }, [currentUser, user, topPerformer]);

  const currentMonthKey = getCurrentMonthKey();
  const currentMonthLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const myThisMonthRedemptions = useMemo(() => {
    return myRedemptions.filter((r) => {
      const m = r.claimMonth || (r.redeemedAt ? r.redeemedAt.slice(0, 7) : currentMonthKey);
      return m === currentMonthKey;
    });
  }, [myRedemptions, currentMonthKey]);

  const hasClaimedReward = myThisMonthRedemptions.length > 0;
  const claimedThisMonthRewardIds = useMemo(
    () => new Set(myThisMonthRedemptions.map((r) => r.rewardId)),
    [myThisMonthRedemptions],
  );

  const openPartnerDestination = (reward: {
    partnerUrl?: string | undefined;
    partnerName?: string | undefined;
  }) => {
    const url = (reward.partnerUrl || "").trim();
    if (!url) return;
    if (url.startsWith("/")) {
      navigate({ to: url as any });
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Handle Claim Modal Open (Performer of the Month only)
  const handleOpenClaimModal = (reward: Reward) => {
    if (!getIsSignedIn()) {
      navigate({ to: "/auth", search: { redirect: "/rewards" } });
      return;
    }
    if (!isTopPerformer) {
      toast.error("Performer of the Month Only", {
        description: "Only the current Performer of the Month can claim a reward.",
      });
      return;
    }
    if (hasClaimedReward) {
      if (claimedThisMonthRewardIds.has(reward.id) && reward.partnerUrl) {
        openPartnerDestination(reward);
        return;
      }
      toast.error("Reward already claimed", {
        description: "Performer of the Month can claim one perk per month.",
      });
      return;
    }
    if (reward.stock <= 0) {
      toast.error("Item out of stock", {
        description: "This perk is currently unavailable.",
      });
      return;
    }
    setSelectedReward(reward);
    setEnteredRedeemCode("");
    setClaimCodeError("");
    setClaimCompletedReward(null);
    setConfirmModalOpen(true);
  };

  // Email the active redeem code to the Performer of the Month
  const handleSendWinnerCodeEmail = async (targetEmail: string, targetName: string, code: string) => {
    if (!targetEmail) {
      toast.error("No email address found for the Performer of the Month.");
      return;
    }
    const res = await sendEmail({
      to: targetEmail,
      subject: `Your Performer of the Month Redeem Code (${currentMonthLabel})`,
      text: `Congratulations ${targetName}!\n\nYou are the Performer of the Month for ${currentMonthLabel}.\n\nUse this redeem code in the StaffHub Rewards portal to claim 1 exclusive perk:\n\n${code}\n\nThank you for your outstanding contributions!`,
      html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px; background: #faf9f6; border: 1px solid #dfe5f0; border-radius: 16px;">
        <h2 style="margin-top: 0; color: #1e293b;">Congratulations, ${targetName}!</h2>
        <p style="font-size: 14px; color: #334155; line-height: 1.5;">
          You are the <strong>Performer of the Month (${currentMonthLabel})</strong> on StaffHub!
        </p>
        <p style="font-size: 13px; color: #475569;">Enter this Redeem Code when clicking Claim on any reward:</p>
        <div style="font-size: 24px; font-weight: 800; letter-spacing: 3px; padding: 14px 24px; background: #eef4ff; border: 1px solid #c7d2fe; border-radius: 12px; display: inline-block; color: #3b5bdb; margin: 12px 0;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
          Once verified, you will be directed straight to the partner app or reward portal.
        </p>
      </div>`,
    });
    if (res.success) {
      toast.success(`Redeem code sent to ${targetEmail}`);
    } else {
      toast.error("Could not send redeem code email.");
    }
  };

  // Handle Confirm Claim (validates Redeem Code + navigates to partner app link)
  const handleConfirmClaim = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedReward) return;
    if (!enteredRedeemCode.trim()) {
      setClaimCodeError("Please enter your redeem code to unlock this perk.");
      return;
    }

    const res = redeemReward(selectedReward.id, enteredRedeemCode);
    if (res.success) {
      setClaimCodeError("");
      setClaimCompletedReward(selectedReward);
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        void navigator.clipboard.writeText(enteredRedeemCode.trim().toUpperCase()).catch(() => {});
      }
      toast.success(res.message, {
        description: selectedReward.partnerName
          ? `Code verified! Opening ${selectedReward.partnerName}...`
          : `You have claimed: ${selectedReward.title}`,
      });
      if (selectedReward.partnerUrl) {
        openPartnerDestination(selectedReward);
      }
    } else {
      setClaimCodeError(res.message);
      toast.error(res.message);
    }
  };

  const myLeaderboardRank = useMemo(() => {
    const currentEmail = (user?.email || currentUser?.email || "").toLowerCase();
    const currentName = (user?.name || currentUser?.name || "").toLowerCase();
    const idx = leaderboardUsers.findIndex(
      (u) =>
        (currentUser?.id && u.id === currentUser.id) ||
        (currentEmail && u.email?.toLowerCase() === currentEmail) ||
        (currentName && u.name?.toLowerCase() === currentName),
    );
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboardUsers, currentUser, user]);

  const totalStockUnits = useMemo(
    () => rewards.reduce((sum, r) => sum + (r.stock || 0), 0),
    [rewards],
  );
  const pendingClaimsCount = useMemo(
    () => redemptions.filter((r) => r.status === "In Processing").length,
    [redemptions],
  );

  // Handle Admin Add / Edit Reward Submit
  const openCreateModal = () => {
    setEditingRewardId(null);
    setRewardTitle("");
    setRewardDescription("");
    setRewardPoints(2000);
    setRewardCategory("Vouchers");
    setRewardIcon("Gift");
    setRewardStock(10);
    setRewardPartnerName("");
    setRewardPartnerUrl("");
    setRewardRedeemCode("");
    setAddRewardModalOpen(true);
  };

  const openEditModal = (reward: Reward) => {
    setEditingRewardId(reward.id);
    setRewardTitle(reward.title);
    setRewardDescription(reward.description);
    setRewardPoints(reward.pointsCost || 1000);
    setRewardCategory(reward.category);
    setRewardIcon(reward.iconName || "Gift");
    setRewardStock(reward.stock);
    setRewardPartnerName(reward.partnerName || "");
    setRewardPartnerUrl(reward.partnerUrl || "");
    setRewardRedeemCode(reward.redeemCode || "");
    setAddRewardModalOpen(true);
  };

  const handleCreateRewardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardTitle.trim()) {
      toast.error("Please enter a reward title");
      return;
    }
    if (!rewardDescription.trim()) {
      toast.error("Please enter a reward description");
      return;
    }
    if (rewardPoints < 0) {
      toast.error("Estimated value must be 0 or greater");
      return;
    }
    if (rewardStock < 0) {
      toast.error("Stock quantity cannot be negative");
      return;
    }

    const formattedValue = `₹${Number(rewardPoints).toLocaleString("en-IN")}`;
    const payload = {
      title: rewardTitle.trim(),
      description: rewardDescription.trim(),
      pointsCost: Number(rewardPoints),
      estimatedValue: formattedValue,
      category: rewardCategory,
      iconName: rewardIcon,
      stock: Number(rewardStock),
      partnerName: rewardPartnerName.trim() || undefined,
      partnerUrl: rewardPartnerUrl.trim() || undefined,
      redeemCode: rewardRedeemCode.trim().toUpperCase() || undefined,
    };

    if (editingRewardId) {
      updateReward(editingRewardId, payload);
      toast.success(`Updated "${rewardTitle.trim()}"!`);
    } else {
      createReward(payload);
      toast.success(`Perk "${rewardTitle.trim()}" added to catalog!`);
    }

    // Reset Form
    setEditingRewardId(null);
    setRewardTitle("");
    setRewardDescription("");
    setRewardPoints(2000);
    setRewardStock(10);
    setRewardPartnerName("");
    setRewardPartnerUrl("");
    setRewardRedeemCode("");
    setAddRewardModalOpen(false);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading text-slate-900">
              Turn Earned Merit into Real Perks
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200 h-6 inline-flex items-center">
              Merit Store
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Exchange your verified enterprise merit coins for digital gift cards, premium audio gear, team dining experiences, or company equipment.
          </p>
        </div>

        {/* Admin Add Reward */}
        <div className="flex items-center gap-3 flex-wrap">
          {isAdmin && (
            <Button
              onClick={openCreateModal}
              className="font-bold text-xs shadow-xs gap-1.5 h-10 bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white cursor-pointer"
              id="admin-add-reward-btn"
            >
              <Plus className="h-4 w-4" />
              <span>Add Reward</span>
            </Button>
          )}
        </div>
      </header>

      {/* Role-Aware Summary Cards (4 Multi-Tone Light Combinations) */}
      {isAdmin ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/50 p-5 border border-sky-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-800/80">
              Catalog Perks
            </p>
            <p className="text-2xl font-black text-indigo-700 mt-1.5 tabular-nums">
              {rewards.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Across {categories.length} categories
            </p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 p-5 border border-emerald-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800/80">
              Available Stock
            </p>
            <p className="text-2xl font-black text-teal-600 mt-1.5 tabular-nums">
              {totalStockUnits}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Total units ready to claim</p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 p-5 border border-amber-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800/80">
              Staff Claims
            </p>
            <p className="text-2xl font-black text-orange-600 mt-1.5 tabular-nums">
              {redemptions.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {pendingClaimsCount > 0 ? `${pendingClaimsCount} awaiting fulfillment` : "All fulfilled"}
            </p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/50 p-5 border border-violet-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-800/80">
              Rank #1 Performer
            </p>
            <p className="text-base sm:text-lg font-black text-slate-900 mt-1.5 truncate">
              {topEmployee ? topEmployee.name : "No staff ranked yet"}
            </p>
            <p className="text-[11px] text-violet-700 font-semibold mt-1">
              {topEmployee ? `${topEmployee.points.toLocaleString()} merit pts` : "Earn points to rank #1"}
            </p>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 p-5 border border-amber-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800/80">
              Your Merit Points
            </p>
            <p className="text-2xl font-black text-orange-600 mt-1.5 tabular-nums">
              {(currentUser?.points ?? userPoints ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Earned from approved work</p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/50 p-5 border border-sky-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-800/80">
              Leaderboard Rank
            </p>
            <p className="text-2xl font-black text-indigo-700 mt-1.5 tabular-nums">
              {myLeaderboardRank ? `#${myLeaderboardRank}` : "—"}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Out of {leaderboardUsers.length} team members
            </p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 p-5 border border-emerald-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800/80">
              Claim Eligibility
            </p>
            <p className="text-base sm:text-lg font-black text-teal-700 mt-1.5">
              {hasClaimedReward
                ? "1 Perk Claimed"
                : isTopPerformer
                  ? "Eligible Now (#1)"
                  : "Rank #1 Only"}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {hasClaimedReward
                ? "Single annual claim complete"
                : isTopPerformer
                  ? "Pick any 1 in-stock perk below"
                  : "Reach #1 to unlock 1 free perk"}
            </p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/50 p-5 border border-violet-200/80 shadow-2xs">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-800/80">
              In-Stock Perks
            </p>
            <p className="text-2xl font-black text-violet-700 mt-1.5 tabular-nums">
              {rewards.filter((r) => r.stock > 0).length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Across {categories.length} perk categories
            </p>
          </div>
        </section>
      )}

      {/* Hero Points Banner — Multi-Tone Pastel Gradient (Sky + Mint + Warm Apricot) */}
      <div className="rounded-2xl p-6 text-slate-900 shadow-xs border border-sky-200/90 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-[#dbeafe] via-[#ecfeff] to-[#ffedd5]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-orange-600" />
            <p className="text-xs uppercase tracking-wider font-bold text-indigo-700">
              Performer of the Month • {currentMonthLabel}
            </p>
          </div>
          <h2 className="text-2xl font-bold font-heading text-slate-900">
            {isAdmin
              ? `Manage Perks & Winner Redeem Code (${rewards.length} Rewards)`
              : isTopPerformer
                ? `Congrats ${(userName || "Champion").split(" ")[0]} — You're Performer of the Month!`
                : `Keep Delivering, ${(userName || "Team Member").split(" ")[0]}!`}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
            {isAdmin
              ? "Issue the monthly Redeem Code to the Performer of the Month, set partner app links, manage stock, and track claims."
              : isTopPerformer
                ? "You unlocked Claim access! Enter your Redeem Code on any 1 perk below to claim and launch its partner app."
                : "Claiming is reserved exclusively for the Performer of the Month (#1 on the leaderboard)."}
          </p>
        </div>

        {isAdmin ? (
          <div className="shrink-0 bg-white/90 border border-indigo-200/80 rounded-2xl p-3.5 text-xs space-y-2 w-full lg:w-80 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-indigo-700 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Winner Redeem Code</span>
              </span>
              <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                {topEmployee ? topEmployee.name : "No #1 yet"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                value={adminCodeDraft}
                onChange={(e) => setAdminCodeDraft(e.target.value.toUpperCase())}
                placeholder="SH-DEC2026-TOP"
                className="h-8 text-xs font-mono font-bold uppercase bg-white border-indigo-200"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const saved = setMonthlyRedeemCode(adminCodeDraft);
                  setAdminCodeDraft(saved);
                  toast.success(`Monthly Redeem Code updated to ${saved}`);
                }}
                className="h-8 px-2.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                Save
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(monthlyRedeemCode);
                  }
                  toast.success(`Copied ${monthlyRedeemCode}`);
                }}
                className="flex-1 h-7 text-[11px] border-indigo-200 text-indigo-700 hover:bg-indigo-50 gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!topEmployee || sendingWinnerCodeEmail}
                onClick={async () => {
                  if (!topEmployee) return;
                  setSendingWinnerCodeEmail(true);
                  await handleSendWinnerCodeEmail(
                    topEmployee.email,
                    topEmployee.name,
                    monthlyRedeemCode,
                  );
                  setSendingWinnerCodeEmail(false);
                }}
                className="flex-1 h-7 text-[11px] bg-gradient-to-r from-indigo-600 to-teal-500 text-white gap-1 cursor-pointer"
              >
                <Mail className="w-3 h-3" />
                <span>{sendingWinnerCodeEmail ? "Sending…" : "Email Winner"}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="shrink-0 bg-white/85 border border-indigo-200/80 rounded-xl px-4 py-3 text-xs space-y-0.5 max-w-xs">
            <p className="font-bold text-indigo-700">Performer of the Month Only</p>
            <p className="text-slate-600 leading-relaxed">
              Only <strong>Rank #1</strong> ({topEmployee ? topEmployee.name : "TBD"}) can click{" "}
              <strong>Claim</strong>, verify their Redeem Code, and jump straight to partner apps like Swiggy or Amazon.
            </p>
          </div>
        )}
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Main Tabs */}
          <div className="flex items-center gap-1 bg-indigo-50/70 p-1 rounded-xl border border-indigo-200/70 w-fit flex-wrap">
            <button
              onClick={() => setActiveTab("catalog")}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === "catalog"
                  ? "bg-gradient-to-r from-indigo-600 to-sky-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-indigo-700"
              }`}
            >
              Available Perks ({rewards.length})
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "history"
                  ? "bg-gradient-to-r from-indigo-600 to-sky-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-indigo-700"
              }`}
            >
              <PackageCheck className="h-3.5 w-3.5" />
              <span>
                {isAdmin
                  ? `Staff Claims (${redemptions.length})`
                  : `My Claims (${myRedemptions.length})`}
              </span>
            </button>
            <button
              onClick={() => setActiveTab("leaderboard")}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "leaderboard"
                  ? "bg-gradient-to-r from-indigo-600 to-sky-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-indigo-700"
              }`}
            >
              <Trophy className={`h-3.5 w-3.5 ${activeTab === "leaderboard" ? "text-amber-300" : "text-orange-500"}`} />
              <span>Leaderboard</span>
            </button>
          </div>

          {/* Search & Sort (Catalog tab) */}
          {activeTab === "catalog" && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search perks..."
                  className="pl-8 h-8.5 w-48 sm:w-56 text-xs rounded-xl bg-white border-indigo-200/80"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="h-8.5 px-3 text-xs font-semibold rounded-xl border border-indigo-200/80 bg-white text-slate-700 cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="stock-desc">Sort: Highest Stock</option>
                {isAdmin && <option value="value-desc">Sort: Highest Value</option>}
              </select>
            </div>
          )}
        </div>

        {/* Category Filter (Visible when catalog tab is active) */}
        {activeTab === "catalog" && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === "all"
                  ? "bg-gradient-to-r from-indigo-600 to-teal-500 text-white border-transparent shadow-xs"
                  : "bg-white text-slate-600 border-indigo-100 hover:bg-indigo-50/50"
              }`}
            >
              All Perks ({rewards.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-gradient-to-r from-indigo-600 to-teal-500 text-white border-transparent shadow-xs font-bold"
                    : "bg-white text-slate-600 border-indigo-100 hover:bg-indigo-50/50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB CONTENT: CATALOG */}
      {activeTab === "catalog" && (
        <>
          {filteredRewards.length === 0 ? (
            <Card className="p-12 text-center bg-white border border-slate-200/90 shadow-sm rounded-2xl">
              <ShoppingBag className="h-10 w-10 text-slate-400 mx-auto mb-3 opacity-40" />
              <h3 className="font-heading font-bold text-base text-slate-900">
                No perks found in this category
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Select another filter above or add a new reward if you are an admin.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRewards.map((reward) => {
                const IconComp = REWARD_ICONS[reward.iconName] || Gift;
                const userPts = currentUser?.points ?? userPoints ?? 0;
                const canAfford = userPts >= reward.pointsCost;
                const neededPts = Math.max(0, reward.pointsCost - userPts);

                return (
                  <Card
                    key={reward.id}
                    className="p-6 flex flex-col justify-between bg-gradient-to-br from-white via-white to-sky-50/40 border border-indigo-100/90 shadow-2xs hover:border-indigo-300 hover:shadow-md hover:-translate-y-1 transition-all group relative rounded-2xl"
                  >
                    <div>
                      {/* Top Bar: Icon + Category Badge */}
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-teal-50 text-indigo-600 border border-indigo-200/80 group-hover:scale-110 transition-transform">
                          <IconComp className="h-6 w-6" />
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-orange-700 border border-amber-200">
                            {reward.category}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {reward.stock} in stock
                          </span>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h3 className="font-heading font-bold text-lg text-slate-900 group-hover:text-[#1f6fd1] transition-colors leading-snug">
                        {reward.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed font-normal">
                        {reward.description}
                      </p>
                      {reward.partnerName && (
                        <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 bg-indigo-50/70 px-2 py-0.5 rounded-md border border-indigo-100">
                          <ExternalLink className="w-3 h-3" />
                          <span>Opens {reward.partnerName}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer: Estimated Value + Stock/Edit (Admin) or Claim action (Employee) */}
                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      {isAdmin ? (
                        <>
                          <div>
                            <span className="text-[11px] font-semibold text-slate-500 block">
                              Estimated Value
                            </span>
                            <span className="font-heading text-lg font-bold text-slate-900">
                              {reward.estimatedValue || `₹${reward.pointsCost.toLocaleString("en-IN")}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                updateReward(reward.id, { stock: Math.max(0, reward.stock - 1) });
                              }}
                              className="h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                              title="Decrease stock"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateReward(reward.id, { stock: reward.stock + 1 });
                              }}
                              className="h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                              title="Increase stock"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(reward)}
                              className="h-7 w-7 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 flex items-center justify-center cursor-pointer"
                              title="Edit perk"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteReward(reward.id);
                                toast.success(`Removed "${reward.title}" from catalog.`);
                              }}
                              className="h-7 w-7 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                              title="Delete perk"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="w-full flex justify-end">
                          {isTopPerformer ? (
                            claimedThisMonthRewardIds.has(reward.id) ? (
                              <Button
                                size="sm"
                                onClick={() => openPartnerDestination(reward)}
                                className="font-bold text-xs shadow-xs bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {reward.partnerName
                                    ? `Claimed • Open ${reward.partnerName}`
                                    : "Claimed This Month"}
                                </span>
                                {reward.partnerUrl && <ExternalLink className="w-3 h-3" />}
                              </Button>
                            ) : hasClaimedReward ? (
                              <Button
                                size="sm"
                                disabled
                                className="font-bold text-xs shadow-xs bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                              >
                                1 Perk Claimed This Month
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                disabled={reward.stock <= 0}
                                onClick={() => handleOpenClaimModal(reward)}
                                className={`font-bold text-xs shadow-xs gap-1.5 ${
                                  reward.stock > 0
                                    ? "bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white cursor-pointer"
                                    : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                                }`}
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>{reward.stock <= 0 ? "Out of Stock" : "Claim"}</span>
                              </Button>
                            )
                          ) : (
                            <Button
                              size="sm"
                              disabled
                              className="font-bold text-xs shadow-xs bg-slate-100 text-slate-400 border border-slate-200 gap-1.5 cursor-not-allowed"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Performer of the Month Only</span>
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB CONTENT: REDEMPTION HISTORY (Admin sees all claims + fulfill toggle; Staff sees own) */}
      {activeTab === "history" && (
        <Card className="divide-y divide-slate-100 overflow-hidden bg-white border border-indigo-100 shadow-sm rounded-2xl">
          {(isAdmin ? redemptions : myRedemptions).length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              <ShoppingBag className="h-10 w-10 text-slate-400 mx-auto mb-3 opacity-40" />
              <p className="font-bold text-slate-900">
                {isAdmin ? "No staff claims recorded yet" : "No claims yet"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {isAdmin
                  ? "When a Rank #1 performer claims a perk, it will appear here for fulfillment."
                  : "Reach Rank #1 on the leaderboard to unlock and claim your exclusive perk."}
              </p>
            </div>
          ) : (
            (isAdmin ? redemptions : myRedemptions).map((redemption) => (
              <div
                key={redemption.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sky-50/40 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-teal-600 border border-emerald-200 shrink-0">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-heading font-bold text-sm sm:text-base text-slate-900">
                      {redemption.rewardTitle}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {isAdmin && (
                        <span className="font-semibold text-indigo-700 mr-1.5">
                          {redemption.userName} •
                        </span>
                      )}
                      Claimed on {new Date(redemption.redeemedAt).toLocaleDateString()} at{" "}
                      {new Date(redemption.redeemedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center flex-wrap">
                  {redemption.redeemCodeUsed && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {redemption.redeemCodeUsed}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      redemption.status === "Fulfilled"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {redemption.status}
                  </span>
                  {redemption.partnerUrl && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openPartnerDestination(redemption)}
                      className="text-xs h-7 px-2.5 border-teal-200 text-teal-700 hover:bg-teal-50 gap-1 cursor-pointer"
                    >
                      <span>{redemption.partnerName || "Open Partner"}</span>
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  )}
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next =
                          redemption.status === "Fulfilled" ? "In Processing" : "Fulfilled";
                        updateRedemptionStatus(redemption.id, next);
                        toast.success(`Claim marked as ${next}`);
                      }}
                      className="text-xs h-7 px-2.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      {redemption.status === "Fulfilled" ? "Reopen" : "Mark Fulfilled"}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </Card>
      )}

      {/* TAB CONTENT: LEADERBOARD */}
      {activeTab === "leaderboard" && (
        <div className="space-y-6">
          {/* Top 3 Podium Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 2nd Place */}
            {topThree[1] && (
              <Card
                className={`p-5 text-center relative flex flex-col justify-between order-2 md:order-1 rounded-2xl ${
                  currentUser?.id && topThree[1].id === currentUser.id
                    ? "border-[#1f6fd1] bg-blue-50/30 ring-1 ring-[#1f6fd1]/30"
                    : "bg-white border border-slate-200/90"
                } shadow-sm`}
              >
                <div>
                  <div className="flex items-center justify-center mb-2">
                    <span className="text-3xl">🥈</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full mb-2 text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 inline-block">
                    2nd Place • Silver
                  </span>
                  <div className="h-14 w-14 rounded-2xl bg-slate-100 border border-slate-200 mx-auto flex items-center justify-center font-heading font-extrabold text-lg text-slate-900 mb-3">
                    {topThree[1].name?.[0] || "2"}
                  </div>
                  <h3 className="font-heading font-bold text-base text-slate-900">
                    {topThree[1].name}
                    {currentUser?.id && topThree[1].id === currentUser.id && (
                      <span className="ml-1.5 text-[10px] text-[#1f6fd1] font-bold">(You)</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500">{topThree[1].designation || ""}</p>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                    {topThree[1].department || ""}
                  </p>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-around text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Completed</span>
                    <span className="font-bold text-slate-900">
                      {topThree[1].completedTasksCount ?? 0} tasks
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Points</span>
                    <span className="font-heading font-extrabold text-sm text-[#1f6fd1]">
                      {topThree[1].points ?? 0} pts
                    </span>
                  </div>
                </div>
              </Card>
            )}

            {/* 1st Place (Gold Champion) */}
            {topThree[0] && (
              <Card
                className={`p-6 text-center relative flex flex-col justify-between order-1 md:order-2 rounded-2xl border-amber-300 bg-amber-50/30 shadow-md scale-102 z-1 ${
                  currentUser?.id && topThree[0].id === currentUser.id ? "ring-2 ring-[#1f6fd1]" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-center mb-1">
                    <span className="text-4xl">🥇</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full mb-2 text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-200 inline-block">
                    Leader • Gold
                  </span>
                  <div className="h-16 w-16 rounded-2xl bg-amber-100 border-2 border-amber-300 mx-auto flex items-center justify-center font-heading font-extrabold text-xl text-[#e8892a] mb-3 shadow-sm">
                    {topThree[0].name?.[0] || "1"}
                  </div>
                  <h3 className="font-heading font-bold text-lg text-slate-900">
                    {topThree[0].name}
                    {currentUser?.id && topThree[0].id === currentUser.id && (
                      <span className="ml-1.5 text-xs text-[#1f6fd1] font-bold">(You)</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500">{topThree[0].designation || ""}</p>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                    {topThree[0].department || ""}
                  </p>
                </div>

                <div className="mt-4 pt-4 border-t border-amber-200/60 flex items-center justify-around text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Completed</span>
                    <span className="font-bold text-slate-900">
                      {topThree[0].completedTasksCount ?? 0} tasks
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Points</span>
                    <span className="font-heading font-extrabold text-base text-[#e8892a]">
                      {topThree[0].points ?? 0} pts
                    </span>
                  </div>
                </div>
              </Card>
            )}

            {/* 3rd Place */}
            {topThree[2] && (
              <Card
                className={`p-5 text-center relative flex flex-col justify-between order-3 md:order-3 rounded-2xl ${
                  currentUser?.id && topThree[2].id === currentUser.id
                    ? "border-[#1f6fd1] bg-blue-50/30 ring-1 ring-[#1f6fd1]/30"
                    : "bg-white border border-slate-200/90"
                } shadow-sm`}
              >
                <div>
                  <div className="flex items-center justify-center mb-2">
                    <span className="text-3xl">🥉</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full mb-2 text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 inline-block">
                    3rd Place • Bronze
                  </span>
                  <div className="h-14 w-14 rounded-2xl bg-slate-100 border border-slate-200 mx-auto flex items-center justify-center font-heading font-extrabold text-lg text-slate-900 mb-3">
                    {topThree[2].name?.[0] || "3"}
                  </div>
                  <h3 className="font-heading font-bold text-base text-slate-900">
                    {topThree[2].name}
                    {currentUser?.id && topThree[2].id === currentUser.id && (
                      <span className="ml-1.5 text-[10px] text-[#1f6fd1] font-bold">(You)</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500">{topThree[2].designation || ""}</p>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                    {topThree[2].department || ""}
                  </p>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-around text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Completed</span>
                    <span className="font-bold text-slate-900">
                      {topThree[2].completedTasksCount ?? 0} tasks
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Points</span>
                    <span className="font-heading font-extrabold text-sm text-[#1f6fd1]">
                      {topThree[2].points ?? 0} pts
                    </span>
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Full Leaderboard Table */}
          <Card className="overflow-hidden bg-white border border-slate-200/90 shadow-sm rounded-2xl">
            <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <div>
                <h3 className="font-heading font-bold text-sm text-slate-900">
                  Company Merit Rankings
                </h3>
                <p className="text-xs text-slate-500">
                  All active team members ranked by accumulated points.
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                {leaderboardUsers.length} Members
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {leaderboardUsers.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  <Trophy className="h-9 w-9 text-slate-300 mx-auto mb-2" />
                  <p className="font-bold text-slate-900">No leaderboard members yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Registered employees and their earned merit points will appear here.
                  </p>
                </div>
              ) : (
                leaderboardUsers.map((member, idx) => {
                const rank = idx + 1;
                const isCurrent = Boolean(currentUser?.id && member.id === currentUser.id);

                return (
                  <div
                    key={member.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isCurrent
                        ? "bg-blue-50/50 border-l-4 border-l-[#1f6fd1] font-medium"
                        : "hover:bg-slate-50/80"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Rank Indicator */}
                      <div className="flex h-8 w-8 items-center justify-center font-heading font-extrabold text-sm shrink-0">
                        {rank === 1 ? (
                          <span className="text-xl">🥇</span>
                        ) : rank === 2 ? (
                          <span className="text-xl">🥈</span>
                        ) : rank === 3 ? (
                          <span className="text-xl">🥉</span>
                        ) : (
                          <span className="text-slate-400">#{rank}</span>
                        )}
                      </div>

                      {/* Avatar */}
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1f6fd1] border border-blue-100 font-bold text-sm shrink-0">
                        {member.name?.[0] || "U"}
                      </div>

                      {/* User Info */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-heading font-bold text-sm text-slate-900 truncate">
                            {member.name}
                          </h4>
                          {isCurrent && (
                            <span className="text-[10px] h-4.5 px-1.5 font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-full inline-flex items-center">
                              You
                            </span>
                          )}
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                              member.role === "admin"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : member.role === "manager"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {member.role}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {member.designation} • {member.department}
                        </p>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-6 self-end sm:self-center">
                      <div className="text-right">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                          Completed
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {member.completedTasksCount} tasks
                        </span>
                      </div>

                      <div className="text-right min-w-[80px]">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                          Total Points
                        </span>
                        <span className="font-heading font-extrabold text-sm sm:text-base text-[#1f6fd1]">
                          {member.points} <span className="text-xs font-semibold">pts</span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }))}
            </div>
          </Card>
        </div>
      )}

      {/* CONFIRM CLAIM DIALOG (Asks Redeem Code + Directs to Partner App Link) */}
      <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl bg-white border border-indigo-200/80 shadow-xl">
          {claimCompletedReward ? (
            <div className="space-y-4 py-2 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-teal-600 border border-emerald-200 mx-auto">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl font-bold font-heading text-slate-900">
                  Perk Claimed Successfully!
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600">
                  Your redeem code was verified for{" "}
                  <strong>{claimCompletedReward.title}</strong>.
                </DialogDescription>
              </div>
              {claimCompletedReward.partnerUrl && (
                <Button
                  type="button"
                  onClick={() => openPartnerDestination(claimCompletedReward)}
                  className="w-full h-10 bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white font-bold text-xs gap-2 cursor-pointer"
                >
                  <span>
                    Open {claimCompletedReward.partnerName || "Partner App"}
                  </span>
                  <ExternalLink className="w-4 h-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setConfirmModalOpen(false);
                  setClaimCompletedReward(null);
                  setSelectedReward(null);
                }}
                className="w-full h-9 text-xs border-slate-200 text-slate-600 cursor-pointer"
              >
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleConfirmClaim}>
              <DialogHeader className="text-left space-y-1">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 text-orange-600 border border-amber-200 mb-2">
                  <KeyRound className="h-6 w-6" />
                </div>
                <DialogTitle className="text-xl font-bold font-heading text-slate-900">
                  Enter Redeem Code to Claim
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Performer of the Month exclusive benefit ({currentMonthLabel}).
                </DialogDescription>
              </DialogHeader>

              {selectedReward && (
                <div className="space-y-4 py-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-indigo-100 bg-gradient-to-br from-sky-50/60 to-amber-50/40 space-y-1.5">
                    <p className="font-bold text-sm text-slate-900">{selectedReward.title}</p>
                    <p className="text-slate-600 text-xs">{selectedReward.description}</p>
                    {selectedReward.partnerName && (
                      <p className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1 pt-1">
                        <ExternalLink className="w-3 h-3" />
                        <span>
                          Redirects to {selectedReward.partnerName} after verification
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="claim-redeem-code" className="text-xs font-bold text-slate-700">
                        Redeem Code
                      </Label>
                      <button
                        type="button"
                        disabled={sendingCodeEmail || !userEmail}
                        onClick={async () => {
                          setSendingCodeEmail(true);
                          await handleSendWinnerCodeEmail(
                            userEmail,
                            userName,
                            selectedReward.redeemCode || monthlyRedeemCode,
                          );
                          setSendingCodeEmail(false);
                        }}
                        className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {sendingCodeEmail ? "Sending to email…" : "Email me my code"}
                      </button>
                    </div>
                    <Input
                      id="claim-redeem-code"
                      value={enteredRedeemCode}
                      onChange={(e) => {
                        setEnteredRedeemCode(e.target.value.toUpperCase());
                        if (claimCodeError) setClaimCodeError("");
                      }}
                      placeholder="Enter redeem code (e.g. SH-DEC2026-TOP)"
                      className="h-10 font-mono text-xs font-bold uppercase tracking-wider border-indigo-200 focus-visible:ring-indigo-500"
                      required
                    />
                    {claimCodeError && (
                      <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{claimCodeError}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              <DialogFooter className="gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmModalOpen(false)}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white gap-1.5 cursor-pointer"
                >
                  <span>
                    {selectedReward?.partnerName
                      ? `Verify & Open ${selectedReward.partnerName}`
                      : "Verify & Claim"}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ADMIN ADD REWARD DIALOG */}
      <Dialog open={addRewardModalOpen} onOpenChange={setAddRewardModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl">
          <form onSubmit={handleCreateRewardSubmit}>
            <DialogHeader className="text-left space-y-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#1f6fd1] border border-blue-100 mb-2">
                <Plus className="h-6 w-6" />
              </div>
              <DialogTitle className="text-xl font-bold font-heading text-slate-900">
                {editingRewardId ? "Edit Company Perk" : "Add Company Perk"}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Only administrators can add or update rewards in the company catalog.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-4 text-xs">
              <div className="space-y-1">
                <Label htmlFor="reward-title" className="text-xs font-semibold text-slate-700">
                  Reward Title
                </Label>
                <Input
                  id="reward-title"
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  placeholder="e.g. Mechanical Keyboard"
                  className="text-xs border-slate-200 text-slate-900 focus-visible:ring-[#1f6fd1]"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="reward-description" className="text-xs font-semibold text-slate-700">
                  Description
                </Label>
                <textarea
                  id="reward-description"
                  rows={2}
                  value={rewardDescription}
                  onChange={(e) => setRewardDescription(e.target.value)}
                  placeholder="Explain what the perk includes and delivery expectations..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1f6fd1]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="reward-points" className="text-xs font-semibold text-slate-700">
                    Estimated Value (₹)
                  </Label>
                  <Input
                    id="reward-points"
                    type="number"
                    min="0"
                    max="100000"
                    value={rewardPoints}
                    onChange={(e) => setRewardPoints(Number(e.target.value))}
                    className="text-xs font-bold border-slate-200 text-slate-900 focus-visible:ring-[#1f6fd1]"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="reward-stock" className="text-xs font-semibold text-slate-700">
                    Stock Quantity
                  </Label>
                  <Input
                    id="reward-stock"
                    type="number"
                    min="0"
                    max="1000"
                    value={rewardStock}
                    onChange={(e) => setRewardStock(Number(e.target.value))}
                    className="text-xs border-slate-200 text-slate-900 focus-visible:ring-[#1f6fd1]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Category</Label>
                  <select
                    value={rewardCategory}
                    onChange={(e) => setRewardCategory(e.target.value as Reward["category"])}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1f6fd1] cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Icon</Label>
                  <select
                    value={rewardIcon}
                    onChange={(e) => setRewardIcon(e.target.value)}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1f6fd1] cursor-pointer"
                  >
                    <option value="Gift">Gift Card</option>
                    <option value="Headphones">Headphones / Audio</option>
                    <option value="Laptop">Tech / Desk Gear</option>
                    <option value="Coffee">Coffee / Brunch</option>
                    <option value="Utensils">Dining / Food</option>
                    <option value="Ticket">Movies / Events</option>
                    <option value="HeartPulse">Gym / Fitness</option>
                    <option value="Sparkles">Spa / Wellness</option>
                    <option value="Shirt">Swag / Hoodie</option>
                    <option value="Plane">Travel / Experience</option>
                    <option value="BookOpen">Books / Learning</option>
                    <option value="CalendarHeart">Calendar / Leave</option>
                    <option value="Award">Award / Medal</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="reward-partner-name" className="text-xs font-semibold text-slate-700">
                    Partner App / Brand
                  </Label>
                  <Input
                    id="reward-partner-name"
                    value={rewardPartnerName}
                    onChange={(e) => setRewardPartnerName(e.target.value)}
                    placeholder="e.g. Swiggy, Amazon"
                    className="text-xs border-slate-200 text-slate-900 focus-visible:ring-[#1f6fd1]"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="reward-redeem-code" className="text-xs font-semibold text-slate-700">
                    Custom Code (Optional)
                  </Label>
                  <Input
                    id="reward-redeem-code"
                    value={rewardRedeemCode}
                    onChange={(e) => setRewardRedeemCode(e.target.value.toUpperCase())}
                    placeholder="Uses monthly code if blank"
                    className="text-xs font-mono uppercase border-slate-200 text-slate-900 focus-visible:ring-[#1f6fd1]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="reward-partner-url" className="text-xs font-semibold text-slate-700">
                  Partner App / Website Link
                </Label>
                <Input
                  id="reward-partner-url"
                  value={rewardPartnerUrl}
                  onChange={(e) => setRewardPartnerUrl(e.target.value)}
                  placeholder="e.g. https://www.swiggy.com/"
                  className="text-xs border-slate-200 text-slate-900 focus-visible:ring-[#1f6fd1]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddRewardModalOpen(false)}
                className="border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 text-white"
              >
                {editingRewardId ? "Save Changes" : "Add to Catalog"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
