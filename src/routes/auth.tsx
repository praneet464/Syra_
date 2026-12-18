import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  Lock,
  Mail,
  Shield,
  User,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  AlertCircle,
  UserPlus,
  Clock,
} from "lucide-react";
import {
  verifyCredentials,
  hashPassword,
  completeApprovedSignUp,
  hasVerifiedStaffOtpToday,
  markStaffOtpVerifiedToday,
  createPendingLoginOTP,
  getPendingLoginOTP,
  verifyPendingLoginOTP,
  clearPendingLoginOTP,
  createPendingSignUpOTP,
  getPendingSignUpOTP,
  verifyPendingSignUpOTP,
  clearPendingSignUpOTP,
  createPasswordResetToken,
  getValidPasswordResetToken,
  resetPasswordWithToken,
  setSignedInUser,
  getCurrentUser,
  getIsSignedIn,
  getRegisteredAccounts,
  type UserAccount,
  type PendingSignUpData,
} from "@/lib/auth-helpers";
import { staffHubService } from "@/lib/staffhub-service";
import { sendEmail } from "@/lib/email-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AuthSearchParams {
  mode?: "signin" | "signup" | "otp" | "forgot" | "reset" | undefined;
  role?: "staff" | "admin" | undefined;
  token?: string | undefined;
  redirect?: string | undefined;
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): AuthSearchParams => {
    return {
      mode: (search["mode"] as any) || "signin",
      role: search["role"] === "admin" ? "admin" : "staff",
      token: typeof search["token"] === "string" ? (search["token"] as string) : undefined,
      redirect: typeof search["redirect"] === "string" ? (search["redirect"] as string) : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "StaffHub Rewards — Authentication" },
      {
        name: "description",
        content: "Sign in or sign up to StaffHub Enterprise Merit & Rewards Portal.",
      },
    ],
  }),
  component: AuthPage,
});

const APP_URL =
  (typeof process !== "undefined" && process.env && process.env["APP_URL"]) ||
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env["VITE_APP_URL"]) ||
  (typeof window !== "undefined" && window.location.origin) ||
  "http://localhost:8080";

function formatDeviceInfo(userAgent: string): string {
  let browser = "Web Browser";
  if (userAgent.includes("Edg/")) browser = "Microsoft Edge";
  else if (userAgent.includes("Chrome/")) browser = "Google Chrome";
  else if (userAgent.includes("Firefox/")) browser = "Mozilla Firefox";
  else if (userAgent.includes("Safari/") && !userAgent.includes("Chrome/")) browser = "Apple Safari";

  let os = "Desktop";
  if (userAgent.includes("Windows NT 10.0")) os = "Windows 10/11";
  else if (userAgent.includes("Windows")) os = "Windows";
  else if (userAgent.includes("Mac OS X")) os = "macOS";
  else if (userAgent.includes("Linux")) os = "Linux";
  else if (userAgent.includes("Android")) os = "Android";
  else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) os = "iOS";

  return `${browser} on ${os}`;
}

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();

  // If already signed in, navigate to appropriate dashboard
  useEffect(() => {
    if (getIsSignedIn()) {
      const user = getCurrentUser();
      if (user?.role === "admin") {
        navigate({ to: "/admin/dashboard" });
      } else {
        navigate({ to: "/staff/dashboard" });
      }
    }
  }, [navigate]);

  // View state: signin | signup | otp | pending_admin | forgot | reset
  const [authMode, setAuthMode] = useState<
    "signin" | "signup" | "otp" | "pending_admin" | "forgot" | "reset"
  >(search.token ? "reset" : search.mode || "signin");
  const [roleTab, setRoleTab] = useState<"staff" | "admin">(search.role || "staff");

  // Sign In credentials state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  // Sign Up credentials state
  const [signUpName, setSignUpName] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState("");
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [signUpLoading, setSignUpLoading] = useState(false);
  const [signUpError, setSignUpError] = useState("");

  // OTP Verification state (6 individual input boxes)
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [otpContext, setOtpContext] = useState<"signin" | "signup">("signin");
  const [otpAttemptsLeft, setOtpAttemptsLeft] = useState(5);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [pendingUser, setPendingUser] = useState<UserAccount | null>(null);
  const [pendingSignUpData, setPendingSignUpData] = useState<PendingSignUpData | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  // Admin Staff Approval state (after Sign Up OTP verification)
  const [pendingApprovalToken, setPendingApprovalToken] = useState("");
  const [pendingApprovalHash, setPendingApprovalHash] = useState("");
  const [adminApprovalStatus, setAdminApprovalStatus] = useState<
    "pending" | "approved" | "rejected"
  >("pending");
  const [adminRejectionMessage, setAdminRejectionMessage] = useState("");

  // Set New Password state (Reset Token Flow)
  const [resetToken, setResetToken] = useState(search.token || "");
  const [serverTokenEntry, setServerTokenEntry] = useState<{
    email: string;
    role: "staff" | "admin";
    expiresAt: number;
  } | null>(null);
  const [tokenChecking, setTokenChecking] = useState(Boolean(search.token));
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Sync token from URL search if changed
  useEffect(() => {
    if (search.token) {
      setResetToken(search.token);
      setAuthMode("reset");
    } else if (search.mode && (search.mode === "signin" || search.mode === "signup")) {
      setAuthMode(search.mode);
    }
  }, [search.token, search.mode]);

  // Verify reset token with server fallback if opened in another browser/tab
  useEffect(() => {
    if (!resetToken) {
      setServerTokenEntry(null);
      return;
    }
    let cancelled = false;
    setTokenChecking(true);
    fetch(`/api/auth/reset-token?token=${encodeURIComponent(resetToken)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.valid && data.email) {
          setServerTokenEntry({
            email: data.email,
            role: data.role === "admin" ? "admin" : "staff",
            expiresAt: Number(data.expiresAt),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setTokenChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resetToken]);

  // 30-second cooldown timer for OTP Resend
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // Focus first OTP input box when OTP screen opens
  useEffect(() => {
    if (authMode === "otp") {
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 100);
    }
  }, [authMode]);

  // Check if a pending OTP or pending admin approval exists on initial load
  useEffect(() => {
    const savedApprovalToken = sessionStorage.getItem("staffhub_pending_approval_token_v1");
    const savedApprovalHash = sessionStorage.getItem("staffhub_pending_approval_hash_v1") || "";
    const savedApprovalEmail = sessionStorage.getItem("staffhub_pending_approval_email_v1") || "";
    if (savedApprovalToken && !search.token) {
      setPendingApprovalToken(savedApprovalToken);
      setPendingApprovalHash(savedApprovalHash);
      if (savedApprovalEmail) setPendingEmail(savedApprovalEmail);
      setAdminApprovalStatus("pending");
      setAuthMode("pending_admin");
      return;
    }

    const pendingLogin = getPendingLoginOTP();
    if (pendingLogin && Date.now() <= pendingLogin.expiresAt) {
      setPendingEmail(pendingLogin.email);
      setPendingUser(pendingLogin.user);
      setOtpContext("signin");
      setOtpAttemptsLeft(Math.max(0, 5 - pendingLogin.attempts));
      return;
    }

    const pendingSignUp = getPendingSignUpOTP();
    if (pendingSignUp && Date.now() <= pendingSignUp.expiresAt) {
      setPendingEmail(pendingSignUp.email);
      setPendingSignUpData(pendingSignUp);
      setOtpContext("signup");
      setOtpAttemptsLeft(Math.max(0, 5 - pendingSignUp.attempts));
    }
  }, []);

  // Poll server for Admin Yes/No staff approval decision
  useEffect(() => {
    if (
      authMode !== "pending_admin" ||
      !pendingApprovalToken ||
      adminApprovalStatus !== "pending"
    ) {
      return;
    }

    let cancelled = false;
    const checkStatus = async () => {
      try {
        const statusRes = await fetch(
          `/api/auth/staff-approval-status?token=${encodeURIComponent(pendingApprovalToken)}`,
        );
        if (!statusRes.ok) return;
        const data = await statusRes.json();
        if (cancelled) return;

        if (!data?.valid) {
          sessionStorage.removeItem("staffhub_pending_approval_token_v1");
          sessionStorage.removeItem("staffhub_pending_approval_hash_v1");
          sessionStorage.removeItem("staffhub_pending_approval_email_v1");
          setAdminApprovalStatus("rejected");
          setAdminRejectionMessage("Approval request expired. Please sign up again.");
          return;
        }

        if (data.status === "approved" && data.user) {
          sessionStorage.removeItem("staffhub_pending_approval_token_v1");
          sessionStorage.removeItem("staffhub_pending_approval_hash_v1");
          sessionStorage.removeItem("staffhub_pending_approval_email_v1");
          setAdminApprovalStatus("approved");
          markStaffOtpVerifiedToday(data.user.email);
          completeApprovedSignUp(data.user, pendingApprovalHash);

          const nowFormatted = new Date().toLocaleString("en-US", {
            dateStyle: "full",
            timeStyle: "medium",
          });
          const deviceInfo = formatDeviceInfo(
            typeof navigator !== "undefined" ? navigator.userAgent : "",
          );
          void sendEmail({
            to: data.user.email,
            subject: "You logged in to StaffHub",
            text: `Hello ${data.user.name},\n\nYour StaffHub account was approved by the administrator and you logged in on ${nowFormatted} using ${deviceInfo}.\n\nWelcome to StaffHub!`,
            html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px;">
              <h2 style="color: #14233b; margin-top: 0;">Welcome to StaffHub!</h2>
              <p style="font-size: 14px; color: #334155; line-height: 1.5;">Your staff account has been approved and verified successfully.</p>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
                <p style="margin: 6px 0; font-size: 13px;"><strong>Date & Time:</strong> ${nowFormatted}</p>
                <p style="margin: 6px 0; font-size: 13px;"><strong>Device & Browser:</strong> ${deviceInfo}</p>
                <p style="margin: 6px 0; font-size: 13px;"><strong>Account Role:</strong> Staff Member</p>
              </div>
            </div>`,
          });

          toast.success("Approved by Admin! Welcome to StaffHub.");
          navigateToDashboard(data.user);
        } else if (data.status === "rejected") {
          sessionStorage.removeItem("staffhub_pending_approval_token_v1");
          sessionStorage.removeItem("staffhub_pending_approval_hash_v1");
          sessionStorage.removeItem("staffhub_pending_approval_email_v1");
          setAdminApprovalStatus("rejected");
          const msg = data.message || "You are not our staff";
          setAdminRejectionMessage(msg);
          toast.error(msg);
        }
      } catch {
        // Ignore transient network poll errors
      }
    };

    void checkStatus();
    const interval = setInterval(() => {
      void checkStatus();
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [authMode, pendingApprovalToken, pendingApprovalHash, adminApprovalStatus]);

  // Helper: Navigate to correct dashboard after successful auth
  const navigateToDashboard = (user: UserAccount) => {
    const redirectParam = search.redirect;
    if (
      redirectParam &&
      redirectParam !== "/" &&
      !redirectParam.startsWith("/auth") &&
      !redirectParam.startsWith("/login") &&
      !redirectParam.startsWith("/signup")
    ) {
      if (user.role === "admin" && !redirectParam.startsWith("/staff")) {
        navigate({ to: redirectParam as any });
        return;
      }
      if (user.role === "staff" && !redirectParam.startsWith("/admin")) {
        navigate({ to: redirectParam as any });
        return;
      }
    }

    if (user.role === "admin") {
      navigate({ to: "/admin/dashboard" });
    } else {
      navigate({ to: "/staff/dashboard" });
    }
  };

  // Complete sign-in session (server role check + session + email alert + redirect)
  const completeSignInSession = async (user: UserAccount): Promise<boolean> => {
    try {
      const roleCheckRes = await fetch("/api/auth/verify-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, role: roleTab }),
      });
      const roleCheckData = await roleCheckRes.json();
      if (!roleCheckData.success) {
        const errMsg = roleCheckData.error || "Role authorization failed.";
        setSignInError(errMsg);
        setOtpError(errMsg);
        toast.error("Role Verification Failed", { description: roleCheckData.error });
        return false;
      }
    } catch (serverErr) {
      console.warn("Server role check fallback:", serverErr);
    }

    setSignedInUser(user);

    const nowFormatted = new Date().toLocaleString("en-US", {
      dateStyle: "full",
      timeStyle: "medium",
    });
    const deviceInfo = formatDeviceInfo(typeof navigator !== "undefined" ? navigator.userAgent : "");
    void sendEmail({
      to: user.email,
      subject: "You logged in to StaffHub",
      text: `Hello ${user.name},\n\nYou logged in to StaffHub on ${nowFormatted} using ${deviceInfo}.\n\nPortal: ${roleTab === "admin" ? "Admin Portal" : "Staff Portal"}\n\nIf this was not you, please secure your account immediately.`,
      html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px;">
        <h2 style="color: #14233b; margin-top: 0;">You logged in to StaffHub</h2>
        <p style="font-size: 14px; color: #334155; line-height: 1.5;">We detected a successful sign-in to your StaffHub account.</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
          <p style="margin: 6px 0; font-size: 13px;"><strong>Date & Time:</strong> ${nowFormatted}</p>
          <p style="margin: 6px 0; font-size: 13px;"><strong>Device & Browser:</strong> ${deviceInfo}</p>
          <p style="margin: 6px 0; font-size: 13px;"><strong>Portal:</strong> ${roleTab === "admin" ? "Admin Portal" : "Staff Portal"}</p>
        </div>
        <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">
          If this was you, you can safely disregard this notice.<br />
          If you did not initiate this login, please reset your password immediately.
        </p>
      </div>`,
    });

    toast.success(`Welcome back, ${user.name}!`);
    navigateToDashboard(user);
    return true;
  };

  // -----------------------------------------------------------
  // 1. SIGN IN SUBMIT: Staff asks OTP once/day; Admin asks OTP every login
  // -----------------------------------------------------------
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInError("");
    setSignInLoading(true);

    try {
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !password) {
        setSignInError("Please enter your email address and password.");
        return;
      }

      // Step 1: Verify credentials against registered accounts / real database
      const res = await verifyCredentials(trimmedEmail, password, roleTab);
      if (!res.success || !res.user) {
        const errorText = res.error || "Invalid email or password.";
        setSignInError(errorText);
        toast.error("Sign In Failed", { description: errorText });
        return;
      }

      // Step 2: Staff skips OTP if already verified once today; Admin ALWAYS verifies OTP
      const isStaffLogin = res.user.role !== "admin" && roleTab !== "admin";
      if (isStaffLogin && hasVerifiedStaffOtpToday(res.user.email)) {
        await completeSignInSession(res.user);
        return;
      }

      // Step 3: Generate 6-digit OTP code (5-minute expiry, max 5 attempts)
      const { otpCode, pending } = await createPendingLoginOTP(res.user, roleTab);

      // Step 3: Send verification email
      const emailResult = await sendEmail({
        to: pending.email,
        subject: "Your StaffHub Verification Code",
        text: `Your 6-digit login verification code is:\n\n${otpCode}\n\nThis code expires in 5 minutes and can only be used once.`,
        html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px;">
          <h2 style="color: #14233b; margin-top: 0;">StaffHub Login Verification</h2>
          <p style="font-size: 14px; color: #334155; line-height: 1.5;">Here is your 6-digit login verification code:</p>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; padding: 14px 28px; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; display: inline-block; color: #1f6fd1; margin: 12px 0;">
            ${otpCode}
          </div>
          <p style="color: #64748b; font-size: 12px; margin-top: 14px;">
            This code expires in 5 minutes and can only be used once.<br />
            If you did not request this login, please ignore this email.
          </p>
        </div>`,
      });

      if (!emailResult.success) {
        const errMsg = emailResult.error || "Could not send email, try again";
        setSignInError(errMsg);
        toast.error("Could not send email, try again", { description: errMsg });
        return;
      }

      // Step 4: Show 6-box OTP verification screen
      setPendingUser(res.user);
      setPendingEmail(pending.email);
      setOtpContext("signin");
      setOtpDigits(["", "", "", "", "", ""]);
      setOtpAttemptsLeft(5);
      setOtpError("");
      setResendCooldown(30);
      setAuthMode("otp");
      toast.info("Verification Code Sent", {
        description: `A 6-digit code has been sent to ${pending.email}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setSignInError(msg);
      toast.error("Sign In Error", { description: msg });
    } finally {
      setSignInLoading(false);
    }
  };

  // -----------------------------------------------------------
  // 2. SIGN UP SUBMIT: Validate & send email verification code
  // -----------------------------------------------------------
  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignUpError("");
    setSignUpLoading(true);

    try {
      const trimmedName = signUpName.trim();
      const trimmedEmail = signUpEmail.trim().toLowerCase();

      if (!trimmedName) {
        setSignUpError("Please enter your full name.");
        return;
      }
      if (!trimmedEmail) {
        setSignUpError("Please enter your email address.");
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        setSignUpError("Please provide a valid email address.");
        return;
      }
      if (!signUpPassword || signUpPassword.length < 6) {
        setSignUpError("Password must be at least 6 characters long.");
        return;
      }
      if (signUpConfirmPassword && signUpPassword !== signUpConfirmPassword) {
        setSignUpError("Passwords do not match.");
        return;
      }

      // Check if account already exists
      const allAccounts = getRegisteredAccounts();
      const existingInStaffHub = staffHubService
        .getUsers()
        .some((u) => u.email && u.email.trim().toLowerCase() === trimmedEmail);
      if (allAccounts[trimmedEmail] || existingInStaffHub) {
        setSignUpError("An account with this email already exists. Please Sign In.");
        return;
      }

      // Generate 6-digit email verification code (Staff Sign Up only)
      const { otpCode, pending } = await createPendingSignUpOTP({
        name: trimmedName,
        email: trimmedEmail,
        password: signUpPassword,
        confirmPassword: signUpConfirmPassword,
        role: "staff",
      });

      // Send verification email
      const emailResult = await sendEmail({
        to: pending.email,
        subject: "Verify Your StaffHub Account",
        text: `Your 6-digit account verification code is:\n\n${otpCode}\n\nThis code expires in 5 minutes and can only be used once.`,
        html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px;">
          <h2 style="color: #14233b; margin-top: 0;">Welcome to StaffHub!</h2>
          <p style="font-size: 14px; color: #334155; line-height: 1.5;">Please enter this 6-digit code to verify your email address:</p>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; padding: 14px 28px; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; display: inline-block; color: #1f6fd1; margin: 12px 0;">
            ${otpCode}
          </div>
          <p style="color: #64748b; font-size: 12px; margin-top: 14px;">
            This code expires in 5 minutes and can only be used once.<br />
            If you did not create an account with StaffHub, please ignore this email.
          </p>
        </div>`,
      });

      if (!emailResult.success) {
        const errMsg = emailResult.error || "Could not send email, try again";
        setSignUpError(errMsg);
        toast.error("Could not send email, try again", { description: errMsg });
        return;
      }

      setPendingSignUpData(pending);
      setPendingEmail(pending.email);
      setOtpContext("signup");
      setOtpDigits(["", "", "", "", "", ""]);
      setOtpAttemptsLeft(5);
      setOtpError("");
      setResendCooldown(30);
      setAuthMode("otp");
      toast.info("Verification Code Sent", {
        description: `A 6-digit code has been sent to ${pending.email}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setSignUpError(msg);
      toast.error("Sign Up Error", { description: msg });
    } finally {
      setSignUpLoading(false);
    }
  };

  // -----------------------------------------------------------
  // 6-BOX OTP INPUT HANDLERS
  // -----------------------------------------------------------
  const handleOtpDigitChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = digit;
    setOtpDigits(newDigits);
    if (otpError) setOtpError("");

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!otpDigits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        const newDigits = [...otpDigits];
        newDigits[index - 1] = "";
        setOtpDigits(newDigits);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasteData) return;
    const newDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pasteData[i] || "";
    }
    setOtpDigits(newDigits);
    if (otpError) setOtpError("");
    const nextIndex = Math.min(pasteData.length, 5);
    inputRefs.current[nextIndex]?.focus();
  };

  // -----------------------------------------------------------
  // 3. OTP VERIFICATION SUBMIT (Sign In or Sign Up)
  // -----------------------------------------------------------
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);

    try {
      const enteredCode = otpDigits.join("");
      if (!enteredCode || enteredCode.length !== 6) {
        setOtpError("Please enter all 6 digits of the verification code.");
        return;
      }

      if (otpContext === "signin") {
        const res = await verifyPendingLoginOTP(enteredCode);
        if (!res.success) {
          if (res.tooManyAttempts) {
            toast.error("Verification Locked", {
              description: "Too many failed attempts (5/5). Please sign in again.",
            });
            setAuthMode("signin");
            setPassword("");
            return;
          }

          const pending = getPendingLoginOTP();
          const left = pending ? Math.max(0, 5 - pending.attempts) : 0;
          setOtpAttemptsLeft(left);
          setOtpError(res.error || `Invalid code. ${left} attempts remaining.`);
          toast.error("Invalid Code", { description: res.error });
          return;
        }

        if (res.user) {
          if (res.user.role !== "admin" && roleTab !== "admin") {
            markStaffOtpVerifiedToday(res.user.email);
          }
          await completeSignInSession(res.user);
        }
      } else {
        // Sign Up OTP verification
        const res = await verifyPendingSignUpOTP(enteredCode);
        if (!res.success) {
          if (res.tooManyAttempts) {
            toast.error("Verification Locked", {
              description: "Too many failed attempts (5/5). Please sign up again.",
            });
            setAuthMode("signup");
            return;
          }

          const pending = getPendingSignUpOTP();
          const left = pending ? Math.max(0, 5 - pending.attempts) : 0;
          setOtpAttemptsLeft(left);
          setOtpError(res.error || `Invalid code. ${left} attempts remaining.`);
          toast.error("Invalid Code", { description: res.error });
          return;
        }

        if (res.pendingData) {
          // Hash password & send Admin Approval Email (Yes / No) before creating account
          const passwordHash = await hashPassword(res.pendingData.password);
          const approvalRes = await fetch("/api/auth/request-staff-approval", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: res.pendingData.name,
              email: res.pendingData.email,
              passwordHash,
              department: "Platform Engineering",
            }),
          });
          const approvalData = await approvalRes.json();

          if (!approvalRes.ok || !approvalData?.success || !approvalData.approvalToken) {
            const errText =
              approvalData?.error || "Could not send verification request to administrator.";
            setOtpError(errText);
            toast.error("Approval Request Failed", { description: errText });
            return;
          }

          sessionStorage.setItem("staffhub_pending_approval_token_v1", approvalData.approvalToken);
          sessionStorage.setItem("staffhub_pending_approval_hash_v1", passwordHash);
          sessionStorage.setItem("staffhub_pending_approval_email_v1", res.pendingData.email);
          setPendingApprovalToken(approvalData.approvalToken);
          setPendingApprovalHash(passwordHash);
          setPendingEmail(res.pendingData.email);
          setAdminApprovalStatus("pending");
          setAdminRejectionMessage("");
          setAuthMode("pending_admin");

          toast.info("Waiting for Admin Verification", {
            description: "An email was sent to the Admin to confirm whether you are staff.",
          });
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setOtpError(msg);
    } finally {
      setOtpLoading(false);
    }
  };

  // -----------------------------------------------------------
  // RESEND OTP: 30-second cooldown
  // -----------------------------------------------------------
  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;

    try {
      if (otpContext === "signin") {
        const pending = getPendingLoginOTP() || (pendingUser ? { user: pendingUser, role: roleTab, email: pendingUser.email } : null);
        if (!pending || !pending.user) {
          toast.error("Session expired. Please sign in again.");
          setAuthMode("signin");
          return;
        }

        const { otpCode, pending: newPending } = await createPendingLoginOTP(
          pending.user,
          pending.role,
        );
        setResendCooldown(30);
        setOtpAttemptsLeft(5);
        setOtpDigits(["", "", "", "", "", ""]);
        setOtpError("");

        const emailResult = await sendEmail({
          to: newPending.email,
          subject: "Your New StaffHub Verification Code",
          text: `Your new 6-digit login verification code is:\n\n${otpCode}\n\nValid for 5 minutes.`,
          html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px;">
            <h2 style="color: #14233b; margin-top: 0;">New Verification Code</h2>
            <p style="font-size: 14px; color: #334155; line-height: 1.5;">Here is your new 6-digit login verification code:</p>
            <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; padding: 14px 28px; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; display: inline-block; color: #1f6fd1; margin: 12px 0;">
              ${otpCode}
            </div>
            <p style="color: #64748b; font-size: 12px; margin-top: 14px;">Valid for 5 minutes.</p>
          </div>`,
        });

        if (!emailResult.success) {
          toast.error("Could not send email, try again", {
            description: emailResult.error || undefined,
          });
          return;
        }

        toast.info("New code sent", {
          description: `A new 6-digit code has been sent to ${newPending.email}.`,
        });
      } else {
        const pending = getPendingSignUpOTP() || pendingSignUpData;
        if (!pending) {
          toast.error("Session expired. Please sign up again.");
          setAuthMode("signup");
          return;
        }

        const { otpCode, pending: newPending } = await createPendingSignUpOTP({
          name: pending.name,
          email: pending.email,
          password: pending.password,
          role: pending.role,
        });
        setResendCooldown(30);
        setOtpAttemptsLeft(5);
        setOtpDigits(["", "", "", "", "", ""]);
        setOtpError("");

        const emailResult = await sendEmail({
          to: newPending.email,
          subject: "Your New StaffHub Verification Code",
          text: `Your new 6-digit account verification code is:\n\n${otpCode}\n\nValid for 5 minutes.`,
          html: `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px;">
            <h2 style="color: #14233b; margin-top: 0;">New Verification Code</h2>
            <p style="font-size: 14px; color: #334155; line-height: 1.5;">Here is your new 6-digit verification code:</p>
            <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; padding: 14px 28px; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; display: inline-block; color: #1f6fd1; margin: 12px 0;">
              ${otpCode}
            </div>
            <p style="color: #64748b; font-size: 12px; margin-top: 14px;">Valid for 5 minutes.</p>
          </div>`,
        });

        if (!emailResult.success) {
          toast.error("Could not send email, try again", {
            description: emailResult.error || undefined,
          });
          return;
        }

        toast.info("New code sent", {
          description: `A new 6-digit code has been sent to ${newPending.email}.`,
        });
      }
    } catch {
      toast.error("Could not send email, try again");
    }
  };

  // -----------------------------------------------------------
  // 4. FORGOT PASSWORD SUBMIT: Send reset link with 30-min token
  // -----------------------------------------------------------
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);

    try {
      const trimmed = forgotEmail.trim().toLowerCase();
      if (!trimmed) {
        toast.error("Please enter your email address.");
        return;
      }

      const tokenResult = createPasswordResetToken(trimmed);
      if (tokenResult) {
        try {
          await fetch("/api/auth/reset-token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              token: tokenResult.token,
              email: tokenResult.entry.email,
              role: tokenResult.entry.role,
              expiresAt: tokenResult.entry.expiresAt,
            }),
          });
        } catch {}

        let primaryBaseUrl = APP_URL.replace(/\/$/, "");
        let localBaseUrl = primaryBaseUrl;
        try {
          const urlRes = await fetch("/api/auth/app-url");
          if (urlRes.ok) {
            const urlData = await urlRes.json();
            if (urlData?.appUrl) primaryBaseUrl = String(urlData.appUrl).replace(/\/$/, "");
            if (urlData?.localUrl) localBaseUrl = String(urlData.localUrl).replace(/\/$/, "");
          }
        } catch {}

        const resetUrl = `${primaryBaseUrl}/auth?mode=reset&token=${tokenResult.token}`;
        const localResetUrl = `${localBaseUrl}/auth?mode=reset&token=${tokenResult.token}`;
        const showLocalAlt = primaryBaseUrl !== localBaseUrl;
        const emailResult = await sendEmail({
          to: trimmed,
          subject: "Reset Your StaffHub Password",
          text: `You requested a password reset for StaffHub.\n\nPlease click the link below to set a new password:\n\n${resetUrl}${
            showLocalAlt ? `\n\nIf opening on the host PC:\n${localResetUrl}` : ""
          }\n\nThis link is valid for 30 minutes and can only be used once.\nIf you did not request this, please ignore this email.`,
          html: `<div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
            <h2>StaffHub Password Reset</h2>
            <p>You requested a password reset for your StaffHub account.</p>
            <p>Click the button below to set a new password:</p>
            <p style="margin: 24px 0;">
              <a href="${resetUrl}" style="background: #1f6fd1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
                Set New Password
              </a>
            </p>
            <p style="font-size: 12px; color: #334155;">
              Or copy and open this link in your browser:<br />
              <a href="${resetUrl}" style="color: #1f6fd1;">${resetUrl}</a>
            </p>
            ${
              showLocalAlt
                ? `<p style="font-size: 11px; color: #475569;">Opening on the host computer? <a href="${localResetUrl}" style="color: #1f6fd1;">${localResetUrl}</a></p>`
                : ""
            }
            <p style="color: #64748b; font-size: 12px;">
              This link is valid for 30 minutes and can only be used once.<br />
              If you didn't request a password reset, you can safely ignore this email.
            </p>
          </div>`,
        });

        if (!emailResult.success) {
          toast.error("Could not send email, try again", {
            description: emailResult.error || undefined,
          });
          return;
        }
      } else {
        // Fallback: check server-known accounts (e.g., if signed up in another browser or updated .env ADMIN_EMAIL)
        try {
          const fallbackRes = await fetch("/api/auth/forgot-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: trimmed }),
          });
          if (!fallbackRes.ok) {
            const errData = await fallbackRes.json().catch(() => ({}));
            toast.error("Could not send email, try again", {
              description: errData?.error || `HTTP error ${fallbackRes.status}`,
            });
            return;
          }
        } catch {}
      }

      setForgotSubmitted(true);
      toast.info("Password Reset Request Sent", {
        description: "If this email exists, a link has been sent.",
      });
    } catch {
      toast.info("Password Reset Request Sent", {
        description: "If this email exists, a link has been sent.",
      });
    } finally {
      setForgotLoading(false);
    }
  };

  // -----------------------------------------------------------
  // 5. SET NEW PASSWORD SUBMIT (Token Verification)
  // -----------------------------------------------------------
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetLoading(true);

    try {
      if (!newPassword || !confirmNewPassword) {
        setResetError("Please fill in both password fields.");
        return;
      }

      if (newPassword.length < 8) {
        setResetError("Password must be at least 8 characters long.");
        return;
      }

      if (!/[A-Z]/.test(newPassword)) {
        setResetError("Password must contain at least one uppercase letter (A-Z).");
        return;
      }

      if (!/[0-9]/.test(newPassword)) {
        setResetError("Password must contain at least one number (0-9).");
        return;
      }

      if (newPassword !== confirmNewPassword) {
        setResetError("Passwords do not match. Please re-enter.");
        return;
      }

      const res = await resetPasswordWithToken(resetToken, newPassword, serverTokenEntry);
      if (!res.success) {
        setResetError(res.error || "Password update failed. The link may have expired.");
        return;
      }

      setServerTokenEntry(null);
      setResetSuccess(true);
      toast.success("Password Updated Successfully!", {
        description: "You can now sign in with your new password.",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setResetError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  const validTokenEntry = resetToken
    ? getValidPasswordResetToken(resetToken) || serverTokenEntry
    : null;

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#e6efff] via-[#faf7f2] to-[#ffecdc] flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-slate-900">
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-sky-200/40 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-heading text-xl font-bold tracking-tight text-slate-900 hover:opacity-85 transition-opacity"
          >
            <img
              src="/syra-logo.jpg"
              alt="SYRA SOLUTIONS"
              className="h-12 w-12 rounded-full object-cover border border-[#c9a03f]/65 bg-white shadow-xs"
            />
            <div className="text-left">
              <span className="leading-tight text-lg font-serif font-black tracking-wide text-[#162a42]">
                SYRA <span className="text-[#c9a03f] font-bold">SOLUTIONS</span>
              </span>
              <p className="text-[11px] text-slate-500 font-medium">Enterprise Merit Portal</p>
            </div>
          </Link>

          <h1 className="text-2xl font-black text-slate-900 tracking-tight pt-1">
            {authMode === "signin" && "Sign in to your account"}
            {authMode === "signup" && "Create your account"}
            {authMode === "otp" && (otpContext === "signup" ? "Verify your email" : "Enter verification code")}
            {authMode === "pending_admin" &&
              (adminApprovalStatus === "rejected"
                ? "Verification Declined"
                : "Admin Approval Pending")}
            {authMode === "forgot" && "Reset your password"}
            {authMode === "reset" && "Set new password"}
          </h1>

          <p className="text-xs text-slate-500 font-medium">
            {authMode === "signin" && "Enter your email address and password."}
            {authMode === "signup" && "Enter your details below to create your account."}
            {authMode === "otp" && `A 6-digit code was sent to ${pendingEmail || "your email"}.`}
            {authMode === "pending_admin" &&
              (adminApprovalStatus === "rejected"
                ? "Your sign-up request could not be verified."
                : "Checking with the administrator whether you are a staff member.")}
            {authMode === "forgot" &&
              "Enter your email address to receive a secure reset link."}
            {authMode === "reset" && "Choose a strong new password for your account."}
          </p>
        </div>

        {/* Main Auth Card */}
        <div className="relative overflow-hidden rounded-2xl bg-white/95 backdrop-blur-xs p-6 sm:p-8 border border-indigo-200/80 shadow-lg shadow-indigo-950/5 space-y-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-teal-400 to-orange-400" />
          {/* Top Toggle: Sign In vs Sign Up */}
          {(authMode === "signin" || authMode === "signup") && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-gradient-to-r from-indigo-50/80 to-amber-50/70 border border-indigo-200/70 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signin");
                  setSignInError("");
                  setSignUpError("");
                }}
                className={`py-2 rounded-lg transition-all cursor-pointer ${
                  authMode === "signin"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setSignInError("");
                  setSignUpError("");
                }}
                className={`py-2 rounded-lg transition-all cursor-pointer ${
                  authMode === "signup"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign Up
              </button>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN 1: SIGN IN (EMAIL + PASSWORD)                      */}
          {/* ========================================================= */}
          {authMode === "signin" && (
            <div className="space-y-5">
              {/* Role Toggle: Staff Portal vs Admin Portal */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Select Portal Role</Label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-50/90 border border-indigo-100 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setRoleTab("staff");
                      setSignInError("");
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border transition-all cursor-pointer ${
                      roleTab === "staff"
                        ? "bg-gradient-to-r from-indigo-50 to-sky-50 text-indigo-700 border-indigo-300 shadow-2xs font-extrabold"
                        : "bg-white text-slate-600 border-stone-200 hover:bg-stone-50"
                    }`}
                  >
                    <User className="h-4 w-4 text-teal-600" />
                    <span>Staff Portal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleTab("admin");
                      setSignInError("");
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border transition-all cursor-pointer ${
                      roleTab === "admin"
                        ? "bg-gradient-to-r from-amber-50 to-orange-50 text-orange-800 border-amber-300 shadow-2xs font-extrabold"
                        : "bg-white text-slate-600 border-stone-200 hover:bg-stone-50"
                    }`}
                  >
                    <Shield className="h-4 w-4 text-orange-600" />
                    <span>Admin Portal</span>
                  </button>
                </div>
              </div>

              {/* Sign In Form */}
              <form onSubmit={handleSignInSubmit} autoComplete="off" className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email" className="text-xs font-bold text-slate-700">
                    Email Address
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      id="auth-email"
                      name="staffhub_signin_email"
                      type="email"
                      required
                      autoComplete="off"
                      readOnly={!fieldsUnlocked}
                      onFocus={() => setFieldsUnlocked(true)}
                      onPointerDown={() => setFieldsUnlocked(true)}
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (signInError) setSignInError("");
                      }}
                      className="pl-9 h-10 text-sm rounded-xl border-slate-200 bg-white placeholder:text-slate-400 focus:border-[#1f6fd1]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="auth-password" className="text-xs font-bold text-slate-700">
                    Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      id="auth-password"
                      name="staffhub_signin_password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      readOnly={!fieldsUnlocked}
                      onFocus={() => setFieldsUnlocked(true)}
                      onPointerDown={() => setFieldsUnlocked(true)}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (signInError) setSignInError("");
                      }}
                      className="pl-9 pr-10 h-10 text-sm rounded-xl border-slate-200 bg-white placeholder:text-slate-400 focus:border-[#1f6fd1]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email || "");
                        setForgotSubmitted(false);
                        setAuthMode("forgot");
                      }}
                      className="text-xs font-semibold text-[#1f6fd1] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                </div>

                {signInError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-semibold flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{signInError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={signInLoading}
                  className="w-full h-11 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{signInLoading ? "Signing in…" : "Sign In"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <div className="text-center pt-2 text-xs text-slate-500">
                  Don't have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signup");
                      setSignInError("");
                      setSignUpError("");
                    }}
                    className="font-bold text-[#1f6fd1] hover:underline cursor-pointer"
                  >
                    Sign Up
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN 2: SIGN UP (CREATE NEW ACCOUNT)                     */}
          {/* ========================================================= */}
          {authMode === "signup" && (
            <form onSubmit={handleSignUpSubmit} autoComplete="off" className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="signup-name" className="text-xs font-bold text-slate-700">
                  Full Name
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="signup-name"
                    name="staffhub_signup_name"
                    type="text"
                    required
                    autoComplete="off"
                    placeholder="Jane Doe"
                    value={signUpName}
                    onChange={(e) => {
                      setSignUpName(e.target.value);
                      if (signUpError) setSignUpError("");
                    }}
                    className="pl-9 h-10 text-sm rounded-xl border-slate-200 bg-white placeholder:text-slate-400 focus:border-[#1f6fd1]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="signup-email" className="text-xs font-bold text-slate-700">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="signup-email"
                    name="staffhub_signup_email"
                    type="email"
                    required
                    autoComplete="off"
                    readOnly={!fieldsUnlocked}
                    onFocus={() => setFieldsUnlocked(true)}
                    onPointerDown={() => setFieldsUnlocked(true)}
                    placeholder="jane.doe@example.com"
                    value={signUpEmail}
                    onChange={(e) => {
                      setSignUpEmail(e.target.value);
                      if (signUpError) setSignUpError("");
                    }}
                    className="pl-9 h-10 text-sm rounded-xl border-slate-200 bg-white placeholder:text-slate-400 focus:border-[#1f6fd1]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="signup-password" className="text-xs font-bold text-slate-700">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="signup-password"
                    name="staffhub_signup_password"
                    type={showSignUpPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    readOnly={!fieldsUnlocked}
                    onFocus={() => setFieldsUnlocked(true)}
                    onPointerDown={() => setFieldsUnlocked(true)}
                    placeholder="Min. 6 characters"
                    value={signUpPassword}
                    onChange={(e) => {
                      setSignUpPassword(e.target.value);
                      if (signUpError) setSignUpError("");
                    }}
                    className="pl-9 pr-10 h-10 text-sm rounded-xl border-slate-200 bg-white placeholder:text-slate-400 focus:border-[#1f6fd1]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignUpPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showSignUpPassword ? "Hide password" : "Show password"}
                  >
                    {showSignUpPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="signup-confirm-password" className="text-xs font-bold text-slate-700">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="signup-confirm-password"
                    type={showSignUpPassword ? "text" : "password"}
                    required
                    placeholder="Confirm your password"
                    value={signUpConfirmPassword}
                    onChange={(e) => {
                      setSignUpConfirmPassword(e.target.value);
                      if (signUpError) setSignUpError("");
                    }}
                    className="pl-9 pr-10 h-10 text-sm rounded-xl border-slate-200 focus:border-[#1f6fd1]"
                  />
                </div>
              </div>

              {signUpError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-semibold flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{signUpError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={signUpLoading}
                className="w-full h-11 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{signUpLoading ? "Creating Account…" : "Create Account"}</span>
                <UserPlus className="h-4 w-4" />
              </Button>

              <div className="text-center pt-2 text-xs text-slate-500">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signin");
                    setSignInError("");
                    setSignUpError("");
                  }}
                  className="font-bold text-[#1f6fd1] hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {/* ========================================================= */}
          {/* SCREEN 3: ENTER VERIFICATION CODE (6 INPUT BOXES)         */}
          {/* ========================================================= */}
          {authMode === "otp" && (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-blue-950">
                  <KeyRound className="h-4 w-4 text-[#1f6fd1]" />
                  <span>
                    {otpContext === "signup" ? "Email Verification" : "Two-Step Verification"}
                  </span>
                </p>
                <p className="text-[11px] text-blue-800">
                  A 6-digit code has been emailed to <strong>{pendingEmail}</strong>. Valid for 5
                  minutes.
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 text-center block">
                  Enter 6-Digit Code
                </Label>
                <div className="flex items-center justify-center gap-2 sm:gap-2.5 my-2">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={otpDigits[index]}
                      onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onPaste={handleOtpPaste}
                      className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-mono font-black rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1f6fd1] focus:ring-2 focus:ring-[#1f6fd1]/20 outline-none transition-all shadow-xs"
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <span className="text-slate-500 text-[11px]">
                  {otpAttemptsLeft < 5
                    ? `${otpAttemptsLeft} attempts remaining`
                    : "Expires in 5 minutes"}
                </span>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0}
                  className={`text-xs font-semibold ${
                    resendCooldown > 0
                      ? "text-slate-400 cursor-not-allowed"
                      : "text-[#1f6fd1] hover:underline cursor-pointer"
                  }`}
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                </button>
              </div>

              {otpError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-semibold flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{otpError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={otpLoading || otpDigits.join("").length !== 6}
                className="w-full h-11 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {otpLoading
                    ? "Verifying Code…"
                    : otpContext === "signup"
                    ? "Verify & Ask Admin Approval"
                    : "Verify & Sign In"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    clearPendingLoginOTP();
                    clearPendingSignUpOTP();
                    setOtpError("");
                    setAuthMode(otpContext === "signup" ? "signup" : "signin");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to {otpContext === "signup" ? "Sign Up" : "Sign In"}</span>
                </button>
              </div>
            </form>
          )}

          {/* ========================================================= */}
          {/* SCREEN 3B: WAITING FOR ADMIN EMAIL APPROVAL (YES / NO)    */}
          {/* ========================================================= */}
          {authMode === "pending_admin" && (
            <div className="space-y-4">
              {adminApprovalStatus === "rejected" ? (
                <div className="space-y-4 text-center py-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 mx-auto">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-heading font-bold text-base text-rose-700">
                      {adminRejectionMessage || "You are not our staff"}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      The administrator declined this sign-up verification for{" "}
                      <strong>{pendingEmail || "your email"}</strong>.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      setPendingApprovalToken("");
                      setPendingApprovalHash("");
                      setAdminApprovalStatus("pending");
                      setAdminRejectionMessage("");
                      setAuthMode("signin");
                    }}
                    className="w-full h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Back to Sign In
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 text-center py-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-teal-50 text-indigo-600 border border-indigo-200 mx-auto">
                    <Clock className="h-6 w-6 animate-pulse" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-heading font-bold text-base text-slate-900">
                      Asking Admin for Confirmation…
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Your email <strong>{pendingEmail}</strong> is verified. We sent a request to
                      the Admin&apos;s email asking whether you are staff (<strong>Yes</strong> /{" "}
                      <strong>No</strong>).
                    </p>
                    <p className="text-[11px] text-teal-700 font-semibold pt-1">
                      This page will proceed automatically as soon as the Admin responds.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      sessionStorage.removeItem("staffhub_pending_approval_token_v1");
                      sessionStorage.removeItem("staffhub_pending_approval_hash_v1");
                      sessionStorage.removeItem("staffhub_pending_approval_email_v1");
                      setPendingApprovalToken("");
                      setPendingApprovalHash("");
                      setAuthMode("signup");
                    }}
                    className="w-full h-10 rounded-xl border-slate-200 text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer"
                  >
                    Cancel &amp; Back to Sign Up
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN 4: FORGOT PASSWORD                                 */}
          {/* ========================================================= */}
          {authMode === "forgot" && (
            <div className="space-y-4">
              {forgotSubmitted ? (
                <div className="space-y-4 text-center py-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#1f6fd1] border border-blue-100 mx-auto">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-heading font-bold text-base text-slate-900">
                      Check Your Email
                    </h3>
                    <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                      If this email exists, a link has been sent. The reset link is valid for 30
                      minutes and works once.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      setForgotSubmitted(false);
                      setAuthMode("signin");
                    }}
                    className="w-full h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs"
                  >
                    Return to Sign In
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-xs font-bold text-slate-700">
                      Email Address
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <Input
                        id="forgot-email"
                        type="email"
                        required
                        placeholder="name@example.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        className="pl-9 h-10 text-sm rounded-xl border-slate-200 focus:border-[#1f6fd1]"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full h-11 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{forgotLoading ? "Sending Link…" : "Send Reset Link"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setAuthMode("signin")}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* SCREEN 5: SET NEW PASSWORD (RESET TOKEN FLOW)             */}
          {/* ========================================================= */}
          {authMode === "reset" && (
            <div className="space-y-4">
              {resetSuccess ? (
                <div className="space-y-4 text-center py-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 mx-auto">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-heading font-bold text-base text-slate-900">
                      Password Updated!
                    </h3>
                    <p className="text-xs text-slate-600">
                      Your password has been changed. You can now sign in with your new credentials.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      setResetSuccess(false);
                      setResetToken("");
                      setNewPassword("");
                      setConfirmNewPassword("");
                      setAuthMode("signin");
                    }}
                    className="w-full h-11 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-sm"
                  >
                    Sign In Now
                  </Button>
                </div>
              ) : !validTokenEntry && tokenChecking ? (
                <div className="space-y-2 text-center py-6">
                  <p className="text-sm font-bold text-slate-700">Verifying reset link…</p>
                  <p className="text-xs text-slate-500">Please wait a moment.</p>
                </div>
              ) : !validTokenEntry ? (
                <div className="space-y-4 text-center py-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 mx-auto">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-heading font-bold text-base text-slate-900">
                      Invalid or Expired Link
                    </h3>
                    <p className="text-xs text-slate-600">
                      This password reset link is invalid or has expired (links expire in 30 minutes
                      and work once).
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      setResetToken("");
                      setAuthMode("forgot");
                    }}
                    className="w-full h-10 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-xs"
                  >
                    Request New Link
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    Setting new password for: <strong>{validTokenEntry.email}</strong>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-new-pass" className="text-xs font-bold text-slate-700">
                      New Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <Input
                        id="reset-new-pass"
                        type={showNewPassword ? "text" : "password"}
                        required
                        placeholder="At least 8 chars, 1 uppercase, 1 number"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (resetError) setResetError("");
                        }}
                        className="pl-9 pr-10 h-10 text-sm rounded-xl border-slate-200 focus:border-[#1f6fd1]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                        title={showNewPassword ? "Hide password" : "Show password"}
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="reset-confirm-pass"
                      className="text-xs font-bold text-slate-700"
                    >
                      Confirm New Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <Input
                        id="reset-confirm-pass"
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        placeholder="Confirm your new password"
                        value={confirmNewPassword}
                        onChange={(e) => {
                          setConfirmNewPassword(e.target.value);
                          if (resetError) setResetError("");
                        }}
                        className="pl-9 pr-10 h-10 text-sm rounded-xl border-slate-200 focus:border-[#1f6fd1]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                        title={showConfirmPassword ? "Hide password" : "Show password"}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 space-y-0.5 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <p className="font-semibold text-slate-700">Password requirements:</p>
                    <p>• At least 8 characters long</p>
                    <p>• At least 1 uppercase letter (A-Z)</p>
                    <p>• At least 1 number (0-9)</p>
                  </div>

                  {resetError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-semibold flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{resetError}</span>
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full h-11 rounded-xl bg-[#1f6fd1] hover:bg-[#1858a7] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{resetLoading ? "Updating Password…" : "Update Password"}</span>
                    <CheckCircle2 className="h-4 w-4" />
                  </Button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setAuthMode("signin")}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Return to Public Home */}
        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to StaffHub Public Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
