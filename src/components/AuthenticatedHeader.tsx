import { useStaffHub } from "@/lib/use-staffhub";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import {
  Sparkles,
  Users,
  ChevronDown,
  RotateCcw,
  Shield,
  Briefcase,
  UserCheck,
  Award,
  LogIn,
  LogOut,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";

export function AuthenticatedHeader() {
  const { currentUser, users, setCurrentUser, resetToSeed } = useStaffHub();
  const { isAuthenticated, openSignInModal, logout } = useAuth();

  const handleSwitchUser = (userId: string, name: string, role: string) => {
    setCurrentUser(userId);
    toast.info(`Switched active user to ${name}`, {
      description: `Active role is now: ${role.toUpperCase()}`,
    });
  };

  const handleResetData = () => {
    if (confirm("Reset demo data (tasks, goals, rewards, points) to initial seed state?")) {
      resetToSeed();
      toast.success("Demo data reset to initial seed state");
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin":
        return "critical";
      case "manager":
        return "primary";
      default:
        return "success";
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "admin":
        return Shield;
      case "manager":
        return Briefcase;
      default:
        return UserCheck;
    }
  };

  const RoleIcon = getRoleIcon(currentUser.role);

  return (
    <div className="sticky top-0 z-10 -mt-6 -mx-6 lg:-mt-8 lg:-mx-8 mb-6 bg-background/85 backdrop-blur-md border-b border-border px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
      {/* Left: Organization context */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="font-serif font-bold text-sm tracking-wide text-[#162a42]">
            SYRA <span className="text-[#c9a03f]">SOLUTIONS</span>
          </span>
          <span className="text-muted-foreground hidden sm:inline text-xs">•</span>
          <span className="text-xs text-muted-foreground hidden sm:inline font-medium">
            {isAuthenticated ? currentUser.department : "Public Showcase"}
          </span>
        </div>
      </div>

      {/* Right side: Actions / Auth */}
      {isAuthenticated ? (
        <div className="flex items-center gap-3">
          {/* User Points Chip */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-card border border-border shadow-2xs text-xs">
            <Sparkles className="h-3.5 w-3.5 text-accent shrink-0" />
            <span className="text-muted-foreground font-medium hidden sm:inline">Balance:</span>
            <span className="font-heading font-extrabold text-foreground">
              {currentUser.points}
            </span>
            <span className="text-[10px] font-bold text-primary">pts</span>
          </div>

          {/* User Menu with Role Switcher & Logout */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-primary/25 bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                title="Account menu & role switcher"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-[11px] shrink-0">
                  {currentUser.name[0]}
                </div>
                <div className="text-left hidden md:block">
                  <p className="font-bold text-foreground leading-none text-xs">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground capitalize font-semibold leading-tight">
                    {currentUser.role}
                  </p>
                </div>
                <Badge
                  variant={getRoleBadgeVariant(currentUser.role)}
                  className="text-[10px] h-5 px-1.5 uppercase font-bold tracking-wider"
                >
                  {currentUser.role}
                </Badge>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-2">
              <DropdownMenuLabel className="text-xs font-bold text-muted-foreground uppercase tracking-wider pb-1">
                Signed in as:
              </DropdownMenuLabel>
              <div className="px-2 pb-2">
                <p className="text-xs font-bold text-foreground">{currentUser.name}</p>
                <p className="text-[11px] text-muted-foreground">{currentUser.email}</p>
              </div>

              <DropdownMenuSeparator />

              <DropdownMenuLabel className="text-xs font-bold text-muted-foreground uppercase tracking-wider pb-1">
                Switch Role for Testing:
              </DropdownMenuLabel>
              <div className="space-y-1">
                {users.map((u) => {
                  const isCurrent = u.id === currentUser.id;
                  return (
                    <DropdownMenuItem
                      key={u.id}
                      onClick={() => handleSwitchUser(u.id, u.name, u.role)}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer ${isCurrent ? "bg-accent/80 font-bold" : ""
                        }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-primary shrink-0 text-xs font-bold">
                          {u.name[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{u.name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {u.designation}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold text-muted-foreground">
                          {u.points}p
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${u.role === "admin"
                              ? "bg-destructive/15 text-destructive border border-destructive/20"
                              : u.role === "manager"
                                ? "bg-primary/15 text-primary border border-primary/20"
                                : "bg-success/15 text-success border border-success/20"
                            }`}
                        >
                          {u.role}
                        </span>
                      </div>
                    </DropdownMenuItem>
                  );
                })}
              </div>

              <DropdownMenuSeparator className="my-1.5" />
              <DropdownMenuItem
                onClick={() => logout()}
                className="text-xs text-destructive hover:bg-destructive/10 cursor-pointer flex items-center gap-2 font-semibold"
              >
                <LogOut className="h-3.5 w-3.5 text-destructive" />
                <span>Logout to Home</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Button
            variant="accent"
            size="sm"
            onClick={() => openSignInModal("/tasks", "StaffHub Tasks")}
            className="font-bold shadow-sm"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign In</span>
          </Button>
        </div>
      )}
    </div>
  );
}
