import { createFileRoute, redirect, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  currentSessionId,
  startSession,
  endSession,
  beaconCloseSession,
  resumeAfterReload,
  INACTIVITY_MS,
} from "@/lib/session";
import { getIsSignedIn, getCurrentUser } from "@/lib/auth-helpers";
import { staffHubService } from "@/lib/staffhub-service";
import { RewardsLayout } from "@/components/RewardsLayout";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const isEnterpriseSignedIn = getIsSignedIn();

    // If signed in via enterprise account, immediately validate and ensure session ID is in sync
    if (isEnterpriseSignedIn) {
      const user = getCurrentUser();
      const matched = user
        ? staffHubService.getUsers().find((u) => u.email.toLowerCase() === user.email.toLowerCase())
        : null;
      const uid = matched?.id || user?.sid || "usr-admin";
      if (staffHubService.getState().currentUserId !== uid) {
        staffHubService.setCurrentUser(uid);
      }
      const sessionId = currentSessionId();
      if (!sessionId) {
        await startSession(uid);
      }
      return { user: { id: uid } };
    }

    let supabaseUser = null;
    try {
      const { data } = await supabase.auth.getUser();
      supabaseUser = data.user;
    } catch {
      // Supabase offline/unreachable
    }

    const sessionId = currentSessionId();
    if (!sessionId && !supabaseUser) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.pathname },
      });
    }
    return { user: supabaseUser || { id: sessionId || "local-user" } };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!currentSessionId()) return;

    resumeAfterReload();
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await endSession("inactivity");
        navigate({
          to: "/",
          search: { authRequired: "true", reason: "timeout" },
          replace: true,
        });
      }, INACTIVITY_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    const onHide = () => void beaconCloseSession();
    window.addEventListener("pagehide", onHide);
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
      window.removeEventListener("pagehide", onHide);
    };
  }, [navigate]);

  return (
    <RewardsLayout>
      <Outlet />
    </RewardsLayout>
  );
}
