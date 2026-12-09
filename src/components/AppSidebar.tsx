import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Target,
  Link2,
  ListChecks,
  BarChart3,
  Activity,
  Gift,
  User,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getIsSignedIn, logoutUser } from "@/lib/auth-helpers";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/goals", label: "My Goals", icon: Target },
  { to: "/links", label: "Links", icon: Link2 },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/task-analyzer", label: "Task Analyzer", icon: BarChart3 },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/rewards", label: "Rewards", icon: Gift },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppSidebar() {
  const qc = useQueryClient();
  const { isAuthenticated, openSignInModal, logout } = useAuth();
  const isAuthed = isAuthenticated || getIsSignedIn();

  async function handleLogout() {
    await qc.cancelQueries();
    qc.clear();
    logoutUser();
    await logout();
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-[72px] flex-col items-center bg-rail py-5">
      <Link
        to="/"
        className="mb-8 flex h-11 w-11 items-center justify-center rounded-full bg-white border border-[#c9a03f]/65 overflow-hidden hover:opacity-90 transition-opacity"
        title="SYRA SOLUTIONS Home"
      >
        <img src="/syra-logo.jpg" alt="SYRA SOLUTIONS" className="h-full w-full object-cover" />
      </Link>
      <nav className="flex flex-1 flex-col items-center gap-2">
        {items.map(({ to, label, icon: Icon }) => {
          // Public: /tasks; Protected: all other items
          const isPublic = to === "/tasks";
          return (
            <Link
              key={to}
              to={to}
              title={label}
              aria-label={label}
              onClick={(e) => {
                if (!isPublic && !isAuthed) {
                  e.preventDefault();
                  openSignInModal(to, label);
                }
              }}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-rail-foreground transition-colors hover:bg-sidebar-accent hover:text-primary-foreground"
              activeProps={{ className: "!bg-rail-active !text-primary-foreground" }}
            >
              <Icon className="h-5 w-5" />
            </Link>
          );
        })}
      </nav>
      {isAuthed ? (
        <button
          onClick={handleLogout}
          title="Logout to Home"
          aria-label="Logout to Home"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-rail-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground cursor-pointer"
        >
          <LogOut className="h-5 w-5" />
        </button>
      ) : (
        <button
          onClick={() => openSignInModal("/dashboard", "Employee Portal")}
          title="Sign In"
          aria-label="Sign In"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-rail-foreground transition-colors hover:bg-primary hover:text-primary-foreground cursor-pointer"
        >
          <LogIn className="h-5 w-5" />
        </button>
      )}
    </aside>
  );
}
