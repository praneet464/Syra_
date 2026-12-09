import { useState, useEffect } from "react";
import { startSession, endSession } from "./session";
import { staffHubService } from "./staffhub-service";

export interface UserAccount {
  email: string;
  name: string;
  role: "admin" | "staff";
  sid: string;
  department: string;
}

export interface StoredAccount {
  user: UserAccount;
  passwordHash: string;
}

// Pure-JS SHA-256 fallback for non-secure HTTP contexts (e.g. http://<LAN-IP>:8080 where crypto.subtle is unavailable)
function sha256FallbackHex(bytes: Uint8Array): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = H[0]!;
    let b = H[1]!;
    let c = H[2]!;
    let d = H[3]!;
    let e = H[4]!;
    let f = H[5]!;
    let g = H[6]!;
    let h = H[7]!;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i]! + w[i]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0]! + a) >>> 0;
    H[1] = (H[1]! + b) >>> 0;
    H[2] = (H[2]! + c) >>> 0;
    H[3] = (H[3]! + d) >>> 0;
    H[4] = (H[4]! + e) >>> 0;
    H[5] = (H[5]! + f) >>> 0;
    H[6] = (H[6]! + g) >>> 0;
    H[7] = (H[7]! + h) >>> 0;
  }

  return Array.from(H)
    .map((val) => val.toString(16).padStart(8, "0"))
    .join("");
}

// Password hashing using Web Crypto SHA-256 with pure-JS fallback on plain HTTP LAN origins
export async function hashPassword(password: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(password);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return sha256FallbackHex(msgBuffer);
}

// Environment-configured Admin Account
export function getAdminEmail(): string {
  if (typeof process !== "undefined" && process.env && process.env["ADMIN_EMAIL"]) {
    return process.env["ADMIN_EMAIL"].trim().toLowerCase();
  }
  if (typeof import.meta !== "undefined" && import.meta.env && import.meta.env["VITE_ADMIN_EMAIL"]) {
    return String(import.meta.env["VITE_ADMIN_EMAIL"]).trim().toLowerCase();
  }
  return "admin@staffhub.enterprise";
}

export function getAdminPassword(): string {
  if (typeof process !== "undefined" && process.env && process.env["ADMIN_PASSWORD"]) {
    return process.env["ADMIN_PASSWORD"];
  }
  if (typeof import.meta !== "undefined" && import.meta.env && import.meta.env["VITE_ADMIN_PASSWORD"]) {
    return String(import.meta.env["VITE_ADMIN_PASSWORD"]);
  }
  return "Admin@123";
}

const AUTH_STORAGE_KEY = "staffhub_auth_signed_in_v6";
const USER_STORAGE_KEY = "staffhub_auth_current_user_v6";
const REGISTERED_STORAGE_KEY = "staffhub_registered_accounts_v6";
const RESET_TOKENS_STORAGE_KEY = "staffhub_reset_tokens_v1";
const PENDING_OTP_KEY = "staffhub_pending_login_otp_v1";
const STAFF_DAILY_OTP_KEY = "staffhub_staff_daily_otp_v1";

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hasVerifiedStaffOtpToday(email: string): boolean {
  if (typeof window === "undefined" || !email) return false;
  try {
    const raw = localStorage.getItem(STAFF_DAILY_OTP_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed[email.trim().toLowerCase()] === getLocalDateKey();
  } catch {
    return false;
  }
}

export function markStaffOtpVerifiedToday(email: string): void {
  if (typeof window === "undefined" || !email) return;
  try {
    const raw = localStorage.getItem(STAFF_DAILY_OTP_KEY);
    const parsed: Record<string, string> = raw ? JSON.parse(raw) : {};
    parsed[email.trim().toLowerCase()] = getLocalDateKey();
    localStorage.setItem(STAFF_DAILY_OTP_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
}

// Cache for admin account with precomputed or lazily computed hash
let cachedAdminAccount: StoredAccount | null = null;

export function getRegisteredAccounts(): Record<string, StoredAccount> {
  const adminEmail = getAdminEmail().trim().toLowerCase();
  const accounts: Record<string, StoredAccount> = {};

  // Build the single admin account
  if (!cachedAdminAccount || cachedAdminAccount.user.email.toLowerCase() !== adminEmail) {
    cachedAdminAccount = {
      user: {
        email: adminEmail,
        name: "Admin User",
        role: "admin",
        sid: "ADM-001",
        department: "Administration & Leadership",
      },
      // Placeholder hash if not computed yet
      passwordHash: "",
    };
  }
  accounts[adminEmail] = cachedAdminAccount;

  if (typeof window === "undefined") return accounts;

  try {
    const raw = localStorage.getItem(REGISTERED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        for (const [key, val] of Object.entries(parsed)) {
          const entry = val as any;
          if (entry && entry.user) {
            accounts[key.trim().toLowerCase()] = {
              user: entry.user,
              passwordHash: entry.passwordHash || entry.pass || "",
            };
          }
        }
      }
    }
  } catch {
    // ignore parse error
  }

  return accounts;
}

export function saveRegisteredAccount(entry: StoredAccount): void {
  if (typeof window === "undefined") return;
  try {
    const current = getRegisteredAccounts();
    current[entry.user.email.toLowerCase()] = entry;
    localStorage.setItem(REGISTERED_STORAGE_KEY, JSON.stringify(current));
  } catch (err) {
    console.error("Failed to save registered account", err);
  }
}

export function getIsSignedIn(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(AUTH_STORAGE_KEY) === "true";
}

export function getCurrentUser(): UserAccount | null {
  if (typeof window === "undefined") return null;
  if (!getIsSignedIn()) return null;
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getIsAdmin(): boolean {
  const user = getCurrentUser();
  return getIsSignedIn() && user?.role === "admin";
}

export function getIsStaff(): boolean {
  const user = getCurrentUser();
  return getIsSignedIn() && user?.role === "staff";
}

export function setSignedInUser(user: UserAccount | null): void {
  if (typeof window === "undefined") return;
  if (user) {
    localStorage.setItem(AUTH_STORAGE_KEY, "true");
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));

    const matched = staffHubService
      .getUsers()
      .find((u) => u.email.toLowerCase() === user.email.toLowerCase());
    const uid = matched ? matched.id : user.sid || "usr-admin";
    staffHubService.setCurrentUser(uid);
    void startSession(uid);
  } else {
    localStorage.setItem(AUTH_STORAGE_KEY, "false");
    localStorage.removeItem(USER_STORAGE_KEY);
  }
  window.dispatchEvent(new Event("staffhub-auth-change"));
}

export function logoutUser(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_STORAGE_KEY, "false");
  localStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem("staffhub_rewards_profile_v1");
  localStorage.removeItem("staffhub_current_user_id");
  localStorage.removeItem("staffhub_session_id");
  sessionStorage.removeItem("staffhub_session_id");
  sessionStorage.removeItem(PENDING_OTP_KEY);
  void endSession("logout");
  window.dispatchEvent(new Event("staffhub-auth-change"));
}

export interface RegisterParams {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string | undefined;
  role: "staff" | "admin";
  adminCode?: string | undefined;
}

export async function registerAccount(params: RegisterParams): Promise<{
  success: boolean;
  error?: string;
  user?: UserAccount;
}> {
  const trimmedName = params.name.trim();
  const trimmedEmail = params.email.trim().toLowerCase();

  if (!trimmedName) {
    return { success: false, error: "Please enter your full name." };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmedEmail)) {
    return { success: false, error: "Please provide a valid email address." };
  }

  if (!params.password || params.password.length < 6) {
    return { success: false, error: "Password must be at least 6 characters long." };
  }

  if (params.confirmPassword !== undefined && params.password !== params.confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }

  if (params.role === "admin") {
    return {
      success: false,
      error: "Administrator sign up is disabled. Please sign up as a staff member.",
    };
  }

  const allAccounts = getRegisteredAccounts();
  const existingInStaffHub = staffHubService
    .getUsers()
    .some((u) => u.email && u.email.trim().toLowerCase() === trimmedEmail);
  if (allAccounts[trimmedEmail] || existingInStaffHub) {
    return {
      success: false,
      error: "An account with this email already exists. Please Sign In.",
    };
  }

  const randomNum = Math.floor(1000 + Math.random() * 9000);
  const sid = `SH-${randomNum}`;
  const department = "Platform Engineering";

  const newUser: UserAccount = {
    email: trimmedEmail,
    name: trimmedName,
    role: "staff",
    sid,
    department,
  };

  const hashedPassword = await hashPassword(params.password);
  saveRegisteredAccount({ user: newUser, passwordHash: hashedPassword });

  // Sync with staffHubService
  staffHubService.addEmployee({
    name: trimmedName,
    email: trimmedEmail,
    department,
    role: "employee",
  });

  if (typeof window !== "undefined") {
    void fetch("/api/auth/sync-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: trimmedEmail,
        name: trimmedName,
        role: newUser.role,
        sid,
        department,
        passwordHash: hashedPassword,
      }),
    }).catch(() => {});
  }

  return { success: true, user: newUser };
}

export function completeApprovedSignUp(user: UserAccount, passwordHash: string): void {
  saveRegisteredAccount({ user, passwordHash });

  const existsInStaffHub = staffHubService
    .getUsers()
    .some((u) => u.email && u.email.trim().toLowerCase() === user.email.toLowerCase());
  if (!existsInStaffHub) {
    staffHubService.addEmployee({
      name: user.name,
      email: user.email,
      department: user.department,
      role: "employee",
    });
  }

  setSignedInUser(user);
}

// Credentials validation: checks email + password and matches role
export async function verifyCredentials(
  email: string,
  pass: string,
  role?: "staff" | "admin",
): Promise<{ success: boolean; error?: string; user?: UserAccount }> {
  const trimmedEmail = email.trim().toLowerCase();
  const inputHash = await hashPassword(pass);

  // Check server-side credential store first (handles passwords set/reset from other devices)
  if (typeof window !== "undefined") {
    try {
      const serverRes = await fetch("/api/auth/verify-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, passwordHash: inputHash, role }),
      });
      if (serverRes.ok) {
        const data = await serverRes.json();
        if (data?.known) {
          if (!data.valid) {
            return {
              success: false,
              error: data.error || "Incorrect password. Please try again.",
            };
          }
          if (data.user) {
            saveRegisteredAccount({ user: data.user, passwordHash: inputHash });
            return { success: true, user: data.user };
          }
        }
      }
    } catch {
      // Fall back to local verification if server endpoint unavailable
    }
  }

  const allAccounts = getRegisteredAccounts();
  let found = allAccounts[trimmedEmail];

  // If not found in registered accounts, check staffHubService users directly
  if (!found) {
    const staffUser = staffHubService
      .getUsers()
      .find((u) => u.email && u.email.trim().toLowerCase() === trimmedEmail);
    if (staffUser) {
      const newUser: UserAccount = {
        email: trimmedEmail,
        name: staffUser.name,
        role: staffUser.role === "admin" ? "admin" : "staff",
        sid: staffUser.id,
        department: staffUser.department,
      };
      found = {
        user: newUser,
        passwordHash: "",
      };
    }
  }

  if (!found) {
    return {
      success: false,
      error: "Unregistered email address. Please sign up first.",
    };
  }

  const adminEmail = getAdminEmail().trim().toLowerCase();

  // Check portal role match
  if (role === "admin" && found.user.role !== "admin" && trimmedEmail !== adminEmail) {
    return {
      success: false,
      error: "This account does not have administrator privileges. Please select Staff Portal.",
    };
  }

  // If this is the env admin account:
  if (trimmedEmail === adminEmail) {
    // Prefer custom password hash set via Forgot Password reset; otherwise use .env ADMIN_PASSWORD
    const adminExpectedHash = found.passwordHash
      ? found.passwordHash
      : await hashPassword(getAdminPassword());
    if (inputHash !== adminExpectedHash) {
      return {
        success: false,
        error: "Incorrect password. Please try again.",
      };
    }
    return { success: true, user: found.user };
  }

  // If passwordHash exists on account, compare
  if (found.passwordHash) {
    const passMatches = found.passwordHash === inputHash;
    if (!passMatches) {
      return {
        success: false,
        error: "Incorrect password. Please try again.",
      };
    }
  } else {
    // If account had no password hash yet (e.g. seeded user), set it on first sign in
    found.passwordHash = inputHash;
    saveRegisteredAccount(found);
  }

  return { success: true, user: found.user };
}

// ----------------------------------------------------
// OTP Login & Sign Up Verification
// ----------------------------------------------------
export interface PendingLoginOTP {
  email: string;
  user: UserAccount;
  otpHash: string;
  expiresAt: number; // 5 minutes
  attempts: number; // max 5
  role: "staff" | "admin";
}

export interface PendingSignUpData {
  name: string;
  email: string;
  password: string;
  role: "staff" | "admin";
  otpHash: string;
  expiresAt: number; // 5 minutes
  attempts: number; // max 5
}

const PENDING_SIGNUP_KEY = "staffhub_pending_signup_otp_v1";

export async function createPendingSignUpOTP(
  params: RegisterParams,
): Promise<{ otpCode: string; pending: PendingSignUpData }> {
  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  const otpHash = await hashPassword(otpCode);
  const pending: PendingSignUpData = {
    name: params.name.trim(),
    email: params.email.trim().toLowerCase(),
    password: params.password,
    role: params.role,
    otpHash,
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
  };
  if (typeof window !== "undefined") {
    sessionStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(pending));
  }
  return { otpCode, pending };
}

export function getPendingSignUpOTP(): PendingSignUpData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_SIGNUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearPendingSignUpOTP(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(PENDING_SIGNUP_KEY);
}

export async function verifyPendingSignUpOTP(
  enteredCode: string,
): Promise<{ success: boolean; error?: string; pendingData?: PendingSignUpData; tooManyAttempts?: boolean }> {
  const pending = getPendingSignUpOTP();
  if (!pending) {
    return { success: false, error: "No pending verification session. Please sign up again." };
  }
  if (Date.now() > pending.expiresAt) {
    return {
      success: false,
      error: "Verification code has expired. Please request a new code.",
    };
  }
  const enteredHash = await hashPassword(enteredCode.trim());
  if (enteredHash !== pending.otpHash) {
    pending.attempts += 1;
    if (pending.attempts >= 5) {
      clearPendingSignUpOTP();
      return {
        success: false,
        error: "Too many failed attempts (5/5). Please sign up again.",
        tooManyAttempts: true,
      };
    }
    if (typeof window !== "undefined") {
      sessionStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(pending));
    }
    return {
      success: false,
      error: `Invalid verification code. Attempts remaining: ${5 - pending.attempts}`,
    };
  }
  clearPendingSignUpOTP();
  return { success: true, pendingData: pending };
}

export async function createPendingLoginOTP(
  user: UserAccount,
  role: "staff" | "admin",
): Promise<{ otpCode: string; pending: PendingLoginOTP }> {
  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  const otpHash = await hashPassword(otpCode);
  const pending: PendingLoginOTP = {
    email: user.email.toLowerCase(),
    user,
    otpHash,
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
    attempts: 0,
    role,
  };

  if (typeof window !== "undefined") {
    sessionStorage.setItem(PENDING_OTP_KEY, JSON.stringify(pending));
  }

  return { otpCode, pending };
}

export function getPendingLoginOTP(): PendingLoginOTP | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_OTP_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearPendingLoginOTP(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(PENDING_OTP_KEY);
}

export async function verifyPendingLoginOTP(
  enteredCode: string,
): Promise<{ success: boolean; error?: string; user?: UserAccount; tooManyAttempts?: boolean }> {
  const pending = getPendingLoginOTP();
  if (!pending) {
    return { success: false, error: "No pending verification session. Please sign in again." };
  }

  if (Date.now() > pending.expiresAt) {
    return {
      success: false,
      error: "Verification code has expired. Please request a new code.",
    };
  }

  const enteredHash = await hashPassword(enteredCode.trim());
  if (enteredHash !== pending.otpHash) {
    pending.attempts += 1;
    if (pending.attempts >= 5) {
      clearPendingLoginOTP();
      return {
        success: false,
        error: "Too many failed attempts (5/5). Please sign in again.",
        tooManyAttempts: true,
      };
    }

    if (typeof window !== "undefined") {
      sessionStorage.setItem(PENDING_OTP_KEY, JSON.stringify(pending));
    }

    return {
      success: false,
      error: `Invalid verification code. Attempts remaining: ${5 - pending.attempts}`,
    };
  }

  // OTP Verified Successfully!
  clearPendingLoginOTP();
  setSignedInUser(pending.user);
  return { success: true, user: pending.user };
}

// ----------------------------------------------------
// Forgot Password Flow with 30-Minute Random Tokens
// ----------------------------------------------------
export interface ResetTokenEntry {
  token: string;
  email: string;
  role: "staff" | "admin";
  expiresAt: number; // 30 minutes
  used: boolean;
}

export function createPasswordResetToken(
  email: string,
): { token: string; entry: ResetTokenEntry } | null {
  const trimmed = email.trim().toLowerCase();
  const accounts = getRegisteredAccounts();
  let account = accounts[trimmed];

  // If not found in registered accounts, check staffHubService users directly
  if (!account) {
    const staffUser = staffHubService
      .getUsers()
      .find((u) => u.email && u.email.trim().toLowerCase() === trimmed);
    if (staffUser) {
      account = {
        user: {
          email: trimmed,
          name: staffUser.name,
          role: staffUser.role === "admin" ? "admin" : "staff",
          sid: staffUser.id,
          department: staffUser.department,
        },
        passwordHash: "",
      };
    }
  }

  if (!account) return null;

  // Generate 32-char cryptographically secure token
  const randomBytes = new Uint8Array(24);
  crypto.getRandomValues(randomBytes);
  const token = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const entry: ResetTokenEntry = {
    token,
    email: trimmed,
    role: account.user.role,
    expiresAt: Date.now() + 30 * 60 * 1000, // 30 minutes
    used: false,
  };

  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(RESET_TOKENS_STORAGE_KEY);
      const tokens: Record<string, ResetTokenEntry> = raw ? JSON.parse(raw) : {};
      tokens[token] = entry;
      localStorage.setItem(RESET_TOKENS_STORAGE_KEY, JSON.stringify(tokens));
    } catch (err) {
      console.error("Failed to store reset token", err);
    }
  }

  return { token, entry };
}

export function getValidPasswordResetToken(token: string): ResetTokenEntry | null {
  if (typeof window === "undefined" || !token) return null;
  try {
    const raw = localStorage.getItem(RESET_TOKENS_STORAGE_KEY);
    if (!raw) return null;
    const tokens: Record<string, ResetTokenEntry> = JSON.parse(raw);
    const entry = tokens[token];
    if (!entry) return null;
    if (entry.used) return null;
    if (Date.now() > entry.expiresAt) return null;
    return entry;
  } catch {
    return null;
  }
}

export async function resetPasswordWithToken(
  token: string,
  newPass: string,
  fallbackEntry?: { email: string; role: "staff" | "admin"; expiresAt: number } | null,
): Promise<{ success: boolean; error?: string }> {
  const localEntry = getValidPasswordResetToken(token);
  const entry =
    localEntry ||
    (fallbackEntry && Date.now() <= fallbackEntry.expiresAt
      ? {
          token,
          email: fallbackEntry.email,
          role: fallbackEntry.role,
          expiresAt: fallbackEntry.expiresAt,
          used: false,
        }
      : null);

  if (!entry) {
    return { success: false, error: "This password reset link is invalid or has expired." };
  }

  const hashedPassword = await hashPassword(newPass);

  // Persist password hash & consume token on the server so it works across devices
  if (typeof window !== "undefined") {
    try {
      const consumeRes = await fetch("/api/auth/reset-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consume: true,
          token,
          passwordHash: hashedPassword,
        }),
      });
      if (!consumeRes.ok && !localEntry) {
        const errData = await consumeRes.json().catch(() => ({}));
        return {
          success: false,
          error: errData?.error || "This password reset link is invalid or has expired.",
        };
      }
    } catch {
      // Continue with local update if offline
    }
  }

  const accounts = getRegisteredAccounts();
  const normalizedEmail = entry.email.toLowerCase();
  const existing = accounts[normalizedEmail];

  if (existing) {
    existing.passwordHash = hashedPassword;
    saveRegisteredAccount(existing);
  } else {
    const newUser: UserAccount = {
      email: normalizedEmail,
      name: normalizedEmail.split("@")[0] || "Staff Member",
      role: entry.role,
      sid: entry.role === "admin" ? "ADM-001" : `SH-${Math.floor(1000 + Math.random() * 9000)}`,
      department: entry.role === "admin" ? "Administration & Leadership" : "Platform Engineering",
    };
    saveRegisteredAccount({ user: newUser, passwordHash: hashedPassword });
  }

  // Mark token as used (single use)
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(RESET_TOKENS_STORAGE_KEY);
      if (raw) {
        const tokens: Record<string, ResetTokenEntry> = JSON.parse(raw);
        if (tokens[token]) {
          tokens[token].used = true;
          localStorage.setItem(RESET_TOKENS_STORAGE_KEY, JSON.stringify(tokens));
        }
      }
    } catch {}
  }

  window.dispatchEvent(new Event("staffhub-auth-change"));
  return { success: true };
}

export function useIsSignedIn(): boolean {
  const [signedIn, setSignedInState] = useState<boolean>(getIsSignedIn);

  useEffect(() => {
    const handleChange = () => {
      setSignedInState(getIsSignedIn());
    };
    window.addEventListener("staffhub-auth-change", handleChange);
    window.addEventListener("storage", handleChange);
    return () => {
      window.removeEventListener("staffhub-auth-change", handleChange);
      window.removeEventListener("storage", handleChange);
    };
  }, []);

  return signedIn;
}

export function useCurrentUser(): UserAccount | null {
  const [user, setUser] = useState<UserAccount | null>(getCurrentUser);

  useEffect(() => {
    const handleChange = () => {
      setUser(getCurrentUser());
    };
    window.addEventListener("staffhub-auth-change", handleChange);
    window.addEventListener("storage", handleChange);
    return () => {
      window.removeEventListener("staffhub-auth-change", handleChange);
      window.removeEventListener("storage", handleChange);
    };
  }, []);

  return user;
}
