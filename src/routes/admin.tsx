import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getCurrentUser, getIsSignedIn } from "@/lib/auth-helpers";

export const Route = createFileRoute("/admin")({
  beforeLoad: ({ location }) => {
    if (typeof window === "undefined") return;
    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    if (!isAuthed) {
      throw redirect({
        to: "/auth",
        search: { redirect: "/admin/dashboard" },
      });
    }
    if (user?.role !== "admin") {
      throw redirect({
        to: "/staff/dashboard",
      });
    }
    if (location.pathname === "/admin" || location.pathname === "/admin/") {
      throw redirect({
        to: "/admin/dashboard",
      });
    }
  },
  component: Outlet,
});
