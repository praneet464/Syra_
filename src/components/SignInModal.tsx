import React, { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { staffHubService } from "@/lib/staffhub-service";
import { supabase } from "@/integrations/supabase/client";
import { getRegisteredAccounts, verifyCredentials, setSignedInUser } from "@/lib/auth-helpers";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SignInModal() {
  const {
    isAuthModalOpen,
    closeSignInModal,
    login,
    intendedDestination,
    intendedActionName,
    noticeReason,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      // Check registered accounts
      const accounts = getRegisteredAccounts();
      const account = accounts[cleanEmail];
      if (account) {
        const res = await verifyCredentials(cleanEmail, password, account.user.role);
        if (!res.success) {
          setError(res.error || "Incorrect password.");
          return;
        }
        setSignedInUser(account.user);
        await login(account.user.sid || "usr-admin");
        return;
      }

      // Try Supabase auth
      try {
        const { data, error: supaErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (!supaErr && data.user) {
          await login(data.user.id);
          return;
        }
      } catch {
        // Fallback to local
      }

      // 3. Match with seeded user by email
      const matchingUser = staffHubService
        .getUsers()
        .find((u) => u.email.toLowerCase() === cleanEmail);

      if (matchingUser) {
        setSignedInUser({
          email: matchingUser.email,
          name: matchingUser.name,
          role: matchingUser.role === "admin" ? "admin" : "staff",
          sid: matchingUser.id,
          department: matchingUser.department,
        });
        await login(matchingUser.id);
        return;
      }

      // 4. Fallback: if user typed something but not exact, provide helpful feedback
      setError("Invalid email address or password.");
    } catch (err) {
      setError((err as Error).message || "Sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isAuthModalOpen} onOpenChange={(open) => !open && closeSignInModal()}>
      <DialogContent
        className="w-full max-w-md rounded-2xl border-border bg-card p-6 sm:p-8 shadow-2xl"
        id="sign-in-modal"
      >
        <DialogHeader className="gap-1 text-left pb-1">
          {/* Logo: SH StaffHub Employee Portal */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rail font-heading text-sm font-bold text-primary-foreground shadow-xs">
              SH
            </div>
            <div>
              <DialogTitle className="text-2xl font-bold font-heading text-foreground">
                StaffHub
              </DialogTitle>
              <DialogDescription className="text-sm font-medium text-muted-foreground">
                Employee Portal
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Dynamic Context Banner */}
        {intendedActionName && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs text-primary font-medium">
            Please sign in to access{" "}
            <span className="font-bold underline">{intendedActionName}</span>. You'll be directed
            there right away.
          </div>
        )}

        {noticeReason === "timeout" && (
          <div className="rounded-xl border border-warning/30 bg-warning/15 px-3.5 py-2.5 text-xs font-medium text-warning">
            You were signed out after 30 minutes of inactivity.
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="auth-modal-email" className="text-xs font-semibold text-foreground">
              Email Address
            </Label>
            <Input
              id="auth-modal-email"
              name="staffhub_modal_email"
              type="email"
              required
              autoComplete="off"
              readOnly={!fieldsUnlocked}
              onFocus={() => setFieldsUnlocked(true)}
              onPointerDown={() => setFieldsUnlocked(true)}
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="text-xs h-9 bg-background placeholder:text-muted-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="auth-modal-password" className="text-xs font-semibold text-foreground">
              Password
            </Label>
            <Input
              id="auth-modal-password"
              name="staffhub_modal_password"
              type="password"
              required
              autoComplete="new-password"
              readOnly={!fieldsUnlocked}
              onFocus={() => setFieldsUnlocked(true)}
              onPointerDown={() => setFieldsUnlocked(true)}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="text-xs h-9 bg-background placeholder:text-muted-foreground"
            />
          </div>

          {error && <p className="text-xs text-destructive font-medium">{error}</p>}

          <Button
            type="submit"
            variant="accent"
            className="w-full font-bold shadow-sm h-10"
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
