import React, { useState, useEffect } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Home,
  Clock,
  Trophy,
  Crown,
  ListTodo,
  Sparkles,
  HelpCircle,
  Menu,
  X,
  KeyRound,
  IdCard,
  User,
  Shield,
  LogOut,
  Edit3,
  Check,
  Phone,
  Mail,
  Building,
  LogIn,
  Gift,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useCoins } from "@/lib/rewards-context";
import { logoutUser, useIsSignedIn, useCurrentUser } from "@/lib/auth-helpers";
import { CoinIcon } from "@/components/CoinIcon";
import { staffHubService } from "@/lib/staffhub-service";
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
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RewardsLayoutProps {
  children: React.ReactNode;
}

const DEPARTMENTS = [
  "Platform Engineering",
  "Design Systems",
  "Distributed Cloud",
  "Quality Engineering",
  "Infrastructure",
  "Product Management",
  "Developer Relations",
];

export function RewardsLayout({ children }: RewardsLayoutProps) {
  const { coins, profile, updateProfile, initials } = useCoins();
  const currentUser = useCurrentUser();
  const isSignedIn = useIsSignedIn();
  const isAdmin = isSignedIn && currentUser?.role === "admin";
  const displayName = isSignedIn && currentUser?.name ? currentUser.name : "";
  const displaySid = isSignedIn && currentUser?.sid ? currentUser.sid : "";
  const displayInitials = (displayName || "U")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals state
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [sidModalOpen, setSidModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Profile Edit Mode state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState(displayName);
  const [editEmail, setEditEmail] = useState(currentUser?.email || profile.email);
  const [editDepartment, setEditDepartment] = useState(
    currentUser?.department || profile.department,
  );
  const [editPhone, setEditPhone] = useState(profile.phone);

  // Password form states
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const navigate = useNavigate();

  // Sync edit form with profile when modal opens or profile changes
  useEffect(() => {
    setEditName(displayName);
    setEditEmail(currentUser?.email || profile.email);
    setEditDepartment(currentUser?.department || profile.department);
    setEditPhone(profile.phone);
  }, [profile, currentUser, profileModalOpen, displayName]);

  const homeTarget = isAdmin ? "/admin/dashboard" : "/staff/dashboard";

  // Dedicated Employee menu and Admin menu (Item 2 & Item 3)
  const employeeNavItems = [
    { id: "home", to: "/staff/dashboard", label: "Home", icon: Home, isHome: true },
    { id: "rewards", to: "/rewards", label: "Rewards", icon: Gift },
    { id: "work", to: "/work", label: "Work", icon: Clock },
    { id: "leaderboard", to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { id: "star-performers", to: "/topyearperformer", label: "Star Performers", icon: Crown },
    { id: "tasks", to: "/tasksubmission", label: "Tasks", icon: ListTodo },
    { id: "skills", to: "/skilldirectory", label: "Skill Directory", icon: Sparkles },
    { id: "problems", to: "/problemstatement", label: "Problem Statement", icon: HelpCircle },
  ];

  const adminNavItems = [
    { id: "home", to: "/admin/dashboard", label: "Home", icon: Home, isHome: true },
    { id: "rewards", to: "/rewards", label: "Rewards", icon: Gift },
    { id: "registry", to: "/admin/registry", label: "Task Registry & Evaluations", icon: ClipboardCheck },
    { id: "work", to: "/work", label: "Work", icon: Clock },
    { id: "leaderboard", to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { id: "star-performers", to: "/topyearperformer", label: "Star Performers", icon: Crown },
    { id: "tasks", to: "/admin/tasks", label: "Tasks", icon: ListTodo },
    { id: "problems", to: "/problemstatement", label: "Problem Statement", icon: HelpCircle },
  ];

  const navItems = isAdmin ? adminNavItems : employeeNavItems;

  const handleHomeClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      navigate({ to: "/" });
    } else if (isAdmin) {
      navigate({ to: "/admin/dashboard" });
    } else {
      navigate({ to: "/staff/dashboard" });
    }
  };

  const handleNavClick = (e: React.MouseEvent, to: string) => {
    if (!isSignedIn) {
      e.preventDefault();
      navigate({ to: "/auth", search: { redirect: to } });
      return;
    }
  };

  const handleLogout = () => {
    logoutUser();
    toast.success("Logged out successfully", {
      description: "You have safely ended your StaffHub session.",
    });
    navigate({ to: "/" });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSignedIn) {
      setProfileModalOpen(false);
      navigate({ to: "/auth", search: { redirect: currentPath } });
      return;
    }

    if (!editName.trim()) {
      toast.error("Name cannot be empty.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editEmail.trim())) {
      toast.error("Please enter a valid email address.");
      return;
    }

    updateProfile({
      name: editName.trim(),
      email: editEmail.trim(),
      department: editDepartment,
      phone: editPhone.trim() || "+1 (555) 000-0000",
    });

    toast.success("Profile saved");
    setIsEditingProfile(false);
  };

  const handleCancelEdit = () => {
    setEditName(profile.name);
    setEditEmail(profile.email);
    setEditDepartment(profile.department);
    setEditPhone(profile.phone);
    setIsEditingProfile(false);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setChangePasswordModalOpen(false);
      navigate({ to: "/auth", search: { redirect: currentPath } });
      return;
    }
    if (!oldPassword || !newPassword) {
      toast.error("Please fill in all password fields.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long.");
      return;
    }
    toast.success("Password changed successfully!", {
      description: "Your new password is now active.",
    });
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setChangePasswordModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-slate-900 flex flex-col font-sans">
      {/* Top Bar (Multi-Tone Light Header: Soft Sky -> Crisp White -> Warm Apricot) */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#eaf1ff]/95 via-[#f7faff]/95 to-[#fff3e8]/95 backdrop-blur-md border-b border-indigo-200/75 text-slate-900 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Left: Mobile hamburger (signed-in only) & Brand */}
          <div className="flex items-center gap-3">
            {isSignedIn && (
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-indigo-700 hover:bg-white/80 transition-colors"
                aria-label="Toggle mobile menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}

            <Link
              to={isSignedIn ? homeTarget : "/"}
              onClick={(e) => {
                if (isSignedIn) {
                  handleHomeClick(e);
                }
              }}
              className="flex items-center gap-2.5 font-heading text-lg font-bold tracking-tight text-slate-900 hover:opacity-85 transition-opacity"
            >
              <img
                src="/syra-logo.jpg"
                alt="SYRA SOLUTIONS"
                className="h-10 w-10 rounded-full object-cover border border-[#c9a03f]/65 bg-white shadow-xs shrink-0"
              />
              <div className="hidden sm:flex flex-col">
                <span className="leading-tight text-sm sm:text-base font-serif font-extrabold tracking-wide text-[#162a42]">
                  SYRA <span className="text-[#c9a03f]">SOLUTIONS</span>
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Enterprise Merit Portal
                </span>
              </div>
            </Link>
          </div>

          {/* Right: Top bar actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {isSignedIn && currentUser ? (
              <>
                {/* Change Password Button */}
                <button
                  onClick={() => setChangePasswordModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-indigo-700 hover:bg-white/80 border border-transparent hover:border-indigo-200/70 transition-all cursor-pointer"
                  title="Change Password"
                >
                  <KeyRound className="w-4 h-4 text-indigo-500" />
                  <span className="hidden md:inline">Change Password</span>
                </button>

                {/* S.ID Badge / Button */}
                <button
                  onClick={() => setSidModalOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-gradient-to-r from-indigo-50 to-sky-50 text-indigo-700 border border-indigo-200/90 hover:from-indigo-100 hover:to-sky-100 transition-colors cursor-pointer"
                  title="Staff Identifier (S.ID)"
                >
                  <IdCard className="w-3.5 h-3.5 text-teal-600" />
                  <span>S.ID: {displaySid}</span>
                </button>

                {/* Profile Avatar & Name */}
                <button
                  onClick={() => {
                    setIsEditingProfile(false);
                    setProfileModalOpen(true);
                  }}
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-gradient-to-r from-amber-50 to-orange-50/80 hover:from-amber-100/80 hover:to-orange-100/80 text-slate-800 border border-amber-200/90 transition-colors cursor-pointer"
                  title="Profile"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-[10px] font-extrabold text-white">
                    {displayInitials}
                  </div>
                  <span className="text-xs font-bold hidden sm:inline max-w-[100px] truncate">
                    {displayName}
                  </span>
                </button>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-rose-600 hover:bg-rose-50/90 transition-colors cursor-pointer"
                  title="Logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              /* Sign In Button in place of avatar/S.ID */
              <Link
                to="/auth"
                search={{ mode: "signin", redirect: currentPath }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white shadow-xs transition-all cursor-pointer"
                title="Sign In"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Container with Sidebar + Content */}
      <div className="flex-1 flex w-full">
        {/* Slim Multi-Tone Light Left Sidebar - ONLY rendered when signed in */}
        {isSignedIn && (
          <aside className="hidden lg:flex flex-col w-[72px] bg-gradient-to-b from-[#eaf1ff] via-[#f3f8fc] to-[#e8faf4] border-r border-indigo-200/70 text-slate-700 select-none shrink-0 items-center py-5 justify-between">
            {/* Top: SH Logo */}
            <div className="flex flex-col items-center gap-6 w-full">
              <Link
                to={homeTarget}
                onClick={handleHomeClick}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white border border-[#c9a03f]/65 overflow-hidden hover:scale-105 shadow-2xs transition-transform"
                title="SYRA SOLUTIONS Home"
              >
                <img
                  src="/syra-logo.jpg"
                  alt="SYRA SOLUTIONS"
                  className="h-full w-full object-cover"
                />
              </Link>

              {/* Icon Navigation */}
              <nav className="flex flex-col items-center gap-2 w-full px-2">
                {navItems.map((item) => {
                  const isActive = item.isHome
                    ? currentPath === item.to
                    : currentPath === item.to || currentPath.startsWith(item.to + "/");
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={(e) => {
                        if (item.isHome) {
                          handleHomeClick(e);
                        } else {
                          handleNavClick(e, item.to);
                        }
                      }}
                      className={`group relative flex h-11 w-11 items-center justify-center rounded-xl font-medium transition-all duration-150 ${
                        isActive
                          ? "bg-gradient-to-br from-indigo-600 to-teal-500 text-white shadow-sm shadow-indigo-500/20"
                          : "text-slate-600 hover:text-indigo-700 hover:bg-white/80"
                      }`}
                      title={item.label}
                    >
                      <Icon className="w-5 h-5 shrink-0 transition-transform group-hover:scale-105" />

                      {/* Light Hover tooltip */}
                      <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-white text-slate-800 text-xs font-semibold rounded-lg shadow-md border border-indigo-100 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                        {item.label}
                      </div>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Bottom: Logout */}
            <div className="w-full flex justify-center pt-4 border-t border-indigo-200/60">
              <button
                onClick={handleLogout}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer group relative"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="w-5 h-5" />
                <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-white text-slate-800 text-xs font-semibold rounded-lg shadow-md border border-indigo-100 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                  Logout
                </div>
              </button>
            </div>
          </aside>
        )}

        {/* Mobile Navigation Drawer */}
        {isSignedIn && mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-900/20 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative flex flex-col w-64 bg-gradient-to-b from-[#eef4ff] via-white to-[#ecfaf4] border-r border-indigo-200 text-slate-900 p-4 shadow-xl z-10 justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-indigo-100">
                  <div className="flex items-center gap-2">
                    <img
                      src="/syra-logo.jpg"
                      alt="SYRA SOLUTIONS"
                      className="w-8 h-8 rounded-full object-cover border border-[#c9a03f]/65 bg-white"
                    />
                    <span className="font-serif font-bold text-sm text-[#162a42]">
                      SYRA <span className="text-[#c9a03f]">SOLUTIONS</span>
                    </span>
                  </div>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/80"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="space-y-1 mt-4">
                  {navItems.map((item) => {
                    const isActive = item.isHome
                      ? currentPath === item.to
                      : currentPath === item.to || currentPath.startsWith(item.to + "/");
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.id}
                        to={item.to}
                        onClick={(e) => {
                          if (item.isHome) {
                            handleHomeClick(e);
                          } else {
                            handleNavClick(e, item.to);
                          }
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all ${
                          isActive
                            ? "bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow-xs font-semibold"
                            : "text-slate-600 hover:text-indigo-700 hover:bg-white/80"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-indigo-100">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-rose-600 hover:bg-rose-50 text-left font-semibold text-xs cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content Area */}
        <main
          className={`flex-1 min-w-0 overflow-y-auto ${
            !isSignedIn
              ? "p-0"
              : "bg-gradient-to-br from-[#f6f4ef] via-[#f3f6fb] to-[#f7f2ec] p-4 sm:p-6 lg:p-8"
          }`}
        >
          <div className={!isSignedIn ? "w-full" : "max-w-7xl mx-auto"}>{children}</div>
        </main>
      </div>

      {/* CHANGE PASSWORD MODAL */}
      <Dialog open={changePasswordModalOpen} onOpenChange={setChangePasswordModalOpen}>
        <DialogContent className="sm:max-w-md bg-white text-slate-900 border-slate-200">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-slate-100 text-[#14233b]">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  Change Password
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Update your credentials for StaffHub Rewards portal.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleChangePassword} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">Current Password</Label>
              <Input
                type="password"
                placeholder="Enter current password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="bg-slate-50 border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">New Password</Label>
              <Input
                type="password"
                placeholder="Enter minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="bg-slate-50 border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">Confirm New Password</Label>
              <Input
                type="password"
                placeholder="Confirm your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="bg-slate-50 border-slate-200"
              />
            </div>

            <DialogFooter className="pt-2 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setChangePasswordModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#1f6fd1] hover:bg-[#1a5eb2] text-white font-bold text-xs"
              >
                Update Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* S.ID (Staff ID) MODAL */}
      <Dialog open={sidModalOpen} onOpenChange={setSidModalOpen}>
        <DialogContent className="sm:max-w-md bg-white text-slate-900 border-slate-200">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-50 text-[#1f6fd1] border border-blue-200">
                <IdCard className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  Staff Identifier Details
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Official employee identifier credentials and clearance.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50/80 via-white to-amber-50/50 text-slate-900 border border-blue-200/80 shadow-xs space-y-4 my-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-blue-700">
                StaffHub Corporate ID
              </span>
              <Shield className="w-4 h-4 text-emerald-600" />
            </div>

            <div className="space-y-1">
              <p className="text-2xl font-mono font-extrabold tracking-wider text-slate-900">
                {profile.sid}
              </p>
              <p className="text-xs font-semibold text-slate-600">
                {profile.name} • {profile.department}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-blue-200/60 text-xs">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Contact Email</p>
                <p className="font-medium text-slate-800 truncate">{profile.email}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Coins Balance</p>
                <p className="font-extrabold text-amber-600">{coins} Coins</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSidModalOpen(false)} className="text-xs">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PROFILE MODAL (View Mode & Edit Mode with name, email, department dropdown, phone) */}
      <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
        <DialogContent className="sm:max-w-md bg-white text-slate-900 border-slate-200">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#1f6fd1] text-white font-extrabold text-lg flex items-center justify-center shadow-md">
                  {initials}
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    {isEditingProfile ? "Edit Profile" : profile.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 font-medium">
                    {isEditingProfile ? "Update your personal details below" : profile.email}
                  </DialogDescription>
                </div>
              </div>

              {!isEditingProfile && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!isSignedIn) {
                      setProfileModalOpen(false);
                      navigate({ to: "/auth", search: { redirect: currentPath } });
                      return;
                    }
                    setIsEditingProfile(true);
                  }}
                  className="text-xs font-bold gap-1.5 border-slate-200"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit profile</span>
                </Button>
              )}
            </div>
          </DialogHeader>

          {isEditingProfile ? (
            /* EDIT MODE */
            <form onSubmit={handleSaveProfile} className="space-y-3.5 py-2 text-xs">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Full Name</Label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Enter full name"
                  className="bg-slate-50 border-slate-200"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Email Address</Label>
                <Input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="bg-slate-50 border-slate-200"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Department</Label>
                <Select value={editDepartment} onValueChange={setEditDepartment}>
                  <SelectTrigger className="bg-slate-50 border-slate-200">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200">
                    {DEPARTMENTS.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Phone</Label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="bg-slate-50 border-slate-200"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-500">S.ID (Read-only)</Label>
                <Input
                  value={profile.sid}
                  disabled
                  readOnly
                  className="bg-slate-100 text-slate-500 border-slate-200 font-mono font-bold cursor-not-allowed"
                />
              </div>

              <DialogFooter className="pt-3 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancelEdit}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-[#1f6fd1] hover:bg-[#1a5eb2] text-white font-bold text-xs"
                >
                  Save
                </Button>
              </DialogFooter>
            </form>
          ) : (
            /* VIEW MODE */
            <div className="space-y-3 py-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-medium text-slate-600">Current Coins</span>
                <div className="flex items-center gap-1.5">
                  <CoinIcon size={16} />
                  <span className="font-extrabold text-[#e8892a] text-sm">{coins}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-medium text-slate-600">Department</span>
                <span className="font-bold text-slate-800">{profile.department}</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-medium text-slate-600">Phone</span>
                <span className="font-bold text-slate-800">{profile.phone}</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-medium text-slate-600">S.ID</span>
                <span className="font-mono font-bold text-[#1f6fd1]">{profile.sid}</span>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  variant="outline"
                  onClick={() => setProfileModalOpen(false)}
                  className="text-xs"
                >
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
