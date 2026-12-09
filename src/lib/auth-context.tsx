import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { currentSessionId, startSession, endSession } from "@/lib/session";
import { staffHubService, type User } from "@/lib/staffhub-service";
import { getIsSignedIn, logoutUser } from "@/lib/auth-helpers";

interface AuthContextType {
  isAuthenticated: boolean;
  currentUser: User | null;
  isAuthModalOpen: boolean;
  intendedDestination: string | null;
  intendedActionName: string | null;
  noticeReason: string | null;
  openSignInModal: (
    destination?: string,
    actionName?: string,
    onComplete?: () => void,
    reason?: string,
  ) => void;
  closeSignInModal: () => void;
  login: (userId: string, destinationOverride?: string) => Promise<void>;
  logout: () => Promise<void>;
  requireAuth: (actionName: string, destination?: string, actionFn?: () => void) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  const [hasSession, setHasSession] = useState<boolean>(
    () => getIsSignedIn() || !!currentSessionId(),
  );
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    return getIsSignedIn() || !!currentSessionId() ? staffHubService.getCurrentUser() : null;
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [intendedDestination, setIntendedDestination] = useState<string | null>(null);
  const [intendedActionName, setIntendedActionName] = useState<string | null>(null);
  const [pendingCallback, setPendingCallback] = useState<(() => void) | null>(null);
  const [noticeReason, setNoticeReason] = useState<string | null>(null);

  // Sync state when staffHubService changes or window focuses
  useEffect(() => {
    const syncState = () => {
      const active = getIsSignedIn() || !!currentSessionId();
      setHasSession(active);
      if (active) {
        setCurrentUser(staffHubService.getCurrentUser());
      } else {
        setCurrentUser(null);
      }
    };

    const unsubscribe = staffHubService.subscribe(syncState);
    window.addEventListener("storage", syncState);
    window.addEventListener("staffhub-auth-change", syncState);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", syncState);
      window.removeEventListener("staffhub-auth-change", syncState);
    };
  }, []);

  const openSignInModal = useCallback(
    (destination?: string, actionName?: string, onComplete?: () => void, reason?: string) => {
      if (destination) setIntendedDestination(destination);
      if (actionName) setIntendedActionName(actionName);
      if (onComplete) setPendingCallback(() => onComplete);
      if (reason) setNoticeReason(reason);
      setIsAuthModalOpen(true);
    },
    [],
  );

  const closeSignInModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setNoticeReason(null);
  }, []);

  const login = useCallback(
    async (userId: string, destinationOverride?: string) => {
      try {
        staffHubService.setCurrentUser(userId);
        await startSession(userId);
        setHasSession(true);
        const user = staffHubService.getCurrentUser();
        setCurrentUser(user);
        setIsAuthModalOpen(false);
        setNoticeReason(null);

        const cb = pendingCallback;
        setPendingCallback(null);

        toast.success(`Welcome back, ${user.name}!`, {
          description: `Signed in as ${user.role.toUpperCase()}`,
        });

        if (cb) {
          cb();
        }

        const target = destinationOverride || intendedDestination || "/dashboard";
        setIntendedDestination(null);
        setIntendedActionName(null);

        navigate({ to: target, replace: true });
      } catch (err) {
        toast.error((err as Error).message || "Failed to sign in");
      }
    },
    [intendedDestination, pendingCallback, navigate],
  );

  const logout = useCallback(async () => {
    logoutUser();
    await endSession("logout");
    setHasSession(false);
    setCurrentUser(null);
    setIntendedDestination(null);
    setIntendedActionName(null);
    setPendingCallback(null);
    toast.info("Signed out of StaffHub");
    navigate({ to: "/", replace: true });
  }, [navigate]);

  const requireAuth = useCallback(
    (actionName: string, destination?: string, actionFn?: () => void): boolean => {
      if (hasSession && currentUser) {
        if (actionFn) actionFn();
        return true;
      }
      openSignInModal(destination || "/dashboard", actionName, actionFn);
      return false;
    },
    [hasSession, currentUser, openSignInModal],
  );

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: hasSession,
        currentUser,
        isAuthModalOpen,
        intendedDestination,
        intendedActionName,
        noticeReason,
        openSignInModal,
        closeSignInModal,
        login,
        logout,
        requireAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
