import crypto from "node:crypto";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";
import { doesMailFromMatchSmtpUser, getSmtpConfigStatus, sendSmtpEmail } from "./email.js";

export interface StoredServerAccount {
  email: string;
  name: string;
  role: "staff" | "admin";
  sid: string;
  department: string;
  passwordHash: string;
}

export interface StoredResetToken {
  token: string;
  email: string;
  role: "staff" | "admin";
  expiresAt: number;
  used: boolean;
}

export interface StoredStaffApproval {
  token: string;
  name: string;
  email: string;
  passwordHash: string;
  department: string;
  sid: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  expiresAt: number;
}

interface ServerAuthStore {
  accounts: Record<string, StoredServerAccount>;
  resetTokens: Record<string, StoredResetToken>;
  consumedTokens: Record<string, number>;
  staffApprovals: Record<string, StoredStaffApproval>;
}

export interface ApiHttpRequest {
  method: string;
  pathname: string;
  url: URL;
  headers: Record<string, string | undefined>;
  rawBody: string;
  parsedBody?: unknown;
}

export interface ApiHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

const STORE_FILE = path.join(os.tmpdir(), "staffhub-auth-store.json");
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const APPROVAL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

let memoryStore: ServerAuthStore | null = null;

function emptyStore(): ServerAuthStore {
  return {
    accounts: {},
    resetTokens: {},
    consumedTokens: {},
    staffApprovals: {},
  };
}

function loadStore(): ServerAuthStore {
  if (memoryStore) {
    return memoryStore;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<ServerAuthStore>;
      memoryStore = {
        accounts: parsed.accounts && typeof parsed.accounts === "object" ? parsed.accounts : {},
        resetTokens:
          parsed.resetTokens && typeof parsed.resetTokens === "object" ? parsed.resetTokens : {},
        consumedTokens:
          parsed.consumedTokens && typeof parsed.consumedTokens === "object"
            ? parsed.consumedTokens
            : {},
        staffApprovals:
          parsed.staffApprovals && typeof parsed.staffApprovals === "object"
            ? parsed.staffApprovals
            : {},
      };
      return memoryStore;
    }
  } catch {
    // Fall back cleanly to in-memory store if tmp directory read fails
  }
  memoryStore = emptyStore();
  return memoryStore;
}

function saveStore(store: ServerAuthStore): void {
  memoryStore = store;
  try {
    // Prune expired consumed markers to keep temp store bounded
    const now = Date.now();
    for (const [key, exp] of Object.entries(store.consumedTokens)) {
      if (typeof exp === "number" && now > exp) {
        delete store.consumedTokens[key];
      }
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(store), "utf8");
  } catch {
    // Ephemeral / read-only environment fallback: keep store in memory
  }
}

function getSigningSecret(): string {
  const configured =
    process.env["AUTH_TOKEN_SECRET"] ||
    process.env["SESSION_SECRET"] ||
    process.env["SMTP_PASS"] ||
    process.env["ADMIN_PASSWORD"] ||
    "staffhub-ephemeral-signing-fallback";
  return crypto.createHash("sha256").update(`staffhub:${configured}`).digest("hex");
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
  return `s1.${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  if (!token.startsWith("s1.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const encoded = parts[1];
  const providedSig = parts[2];
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

function hashTokenId(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getLocalLanIp(): string | null {
  try {
    const interfaces = os.networkInterfaces();
    for (const ifaceList of Object.values(interfaces)) {
      if (!ifaceList) continue;
      for (const iface of ifaceList) {
        if (iface.family === "IPv4" && !iface.internal) {
          return iface.address;
        }
      }
    }
  } catch {
    // Network interface enumeration may be restricted in serverless runtimes
  }
  return null;
}

export function resolveBaseUrls(headers: Record<string, string | undefined>): {
  appUrl: string;
  localUrl: string;
} {
  const configuredAppUrl = (process.env["APP_URL"] || "").trim().replace(/\/+$/, "");
  const vercelUrlEnv = (process.env["VERCEL_URL"] || "").trim();
  const forwardedHost = (headers["x-forwarded-host"] || "").split(",")[0]?.trim() || "";
  const hostHeader = (headers["host"] || "").trim();
  const activeHost = forwardedHost || hostHeader;

  const forwardedProto = (headers["x-forwarded-proto"] || "").split(",")[0]?.trim() || "";
  const isLocalHost =
    !activeHost ||
    activeHost.startsWith("localhost") ||
    activeHost.startsWith("127.0.0.1") ||
    activeHost.startsWith("[::1]");

  const proto = forwardedProto || (isLocalHost ? "http" : "https");
  const requestOrigin = activeHost ? `${proto}://${activeHost}` : "http://localhost:8080";
  const localUrl = requestOrigin;

  if (configuredAppUrl) {
    return { appUrl: configuredAppUrl, localUrl };
  }

  if (activeHost && !isLocalHost) {
    return { appUrl: requestOrigin, localUrl };
  }

  if (vercelUrlEnv) {
    const normalizedVercel = vercelUrlEnv.startsWith("http")
      ? vercelUrlEnv
      : `https://${vercelUrlEnv}`;
    return { appUrl: normalizedVercel.replace(/\/+$/, ""), localUrl };
  }

  // Local development: prefer LAN IP so phone/tablet links work on the same Wi-Fi
  const lanIp = getLocalLanIp();
  const parsedPort = (() => {
    try {
      return new URL(requestOrigin).port || "8080";
    } catch {
      return "8080";
    }
  })();

  if (lanIp) {
    return { appUrl: `http://${lanIp}:${parsedPort}`, localUrl };
  }

  return { appUrl: requestOrigin, localUrl };
}

function jsonResponse(
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>,
): ApiHttpResponse {
  return {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  };
}

function htmlResponse(status: number, html: string): ApiHttpResponse {
  return {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
    body: html,
  };
}

function methodNotAllowed(allowed: string[]): ApiHttpResponse {
  const allowHeader = allowed.join(", ");
  return jsonResponse(
    405,
    {
      success: false,
      error: `Method not allowed. Allowed methods: ${allowHeader}.`,
      code: "METHOD_NOT_ALLOWED",
    },
    { Allow: allowHeader },
  );
}

function parseJsonBody(req: ApiHttpRequest): {
  ok: true;
  data: Record<string, unknown>;
} | {
  ok: false;
  response: ApiHttpResponse;
} {
  if (req.parsedBody !== undefined && req.parsedBody !== null) {
    if (typeof req.parsedBody === "object" && !Array.isArray(req.parsedBody)) {
      return { ok: true, data: req.parsedBody as Record<string, unknown> };
    }
    return {
      ok: false,
      response: jsonResponse(400, {
        success: false,
        error: "Request body must be a JSON object.",
        code: "INVALID_REQUEST",
      }),
    };
  }

  if (!req.rawBody || !req.rawBody.trim()) {
    return { ok: true, data: {} };
  }

  try {
    const parsed: unknown = JSON.parse(req.rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonResponse(400, {
          success: false,
          error: "Request body must be a JSON object.",
          code: "INVALID_REQUEST",
        }),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: jsonResponse(400, {
        success: false,
        error: "Invalid JSON request body.",
        code: "INVALID_JSON",
      }),
    };
  }
}

function getConfiguredAdminEmail(): string {
  const status = getSmtpConfigStatus();
  return (status.adminEmail || "").trim().toLowerCase();
}

interface SignedResetPayload {
  typ: "reset";
  jti: string;
  email: string;
  role: "staff" | "admin";
  exp: number;
}

interface SignedApprovalPayload {
  typ: "staff_approval";
  jti: string;
  name: string;
  email: string;
  department: string;
  sid: string;
  exp: number;
}

async function handleSendEmail(req: ApiHttpRequest): Promise<ApiHttpResponse> {
  if (req.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const toRaw = data["to"];
  const recipients = Array.isArray(toRaw)
    ? toRaw
        .filter((item): item is string => typeof item === "string")
        .map((s) => s.trim())
        .filter(Boolean)
    : typeof toRaw === "string"
      ? toRaw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const subject = typeof data["subject"] === "string" ? data["subject"].trim() : "";
  const text = typeof data["text"] === "string" ? data["text"] : undefined;
  const html = typeof data["html"] === "string" ? data["html"] : undefined;

  if (recipients.length === 0 || !recipients.every(isValidEmail)) {
    return jsonResponse(400, {
      success: false,
      error: "A valid recipient email address ('to') is required.",
      code: "INVALID_REQUEST",
    });
  }

  if (!subject || (!text && !html)) {
    return jsonResponse(400, {
      success: false,
      error: "Email 'subject' and body content ('text' or 'html') are required.",
      code: "INVALID_REQUEST",
    });
  }

  const emailInput = {
    endpoint: "POST /api/send-email",
    to: recipients.length === 1 ? (recipients[0] as string) : recipients,
    subject,
    ...(text !== undefined ? { text } : {}),
    ...(html !== undefined ? { html } : {}),
  };

  const result = await sendSmtpEmail(emailInput);
  if (!result.success) {
    return jsonResponse(result.statusCode, {
      success: false,
      error: result.error || "Failed to send email.",
      code: result.errorCode || "SMTP_DELIVERY_FAILED",
    });
  }

  return jsonResponse(200, {
    success: true,
    delivered: true,
    messageId: result.messageId,
  });
}

async function handleForgotPassword(req: ApiHttpRequest): Promise<ApiHttpResponse> {
  if (req.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const email = typeof data["email"] === "string" ? data["email"].trim().toLowerCase() : "";
  if (!email || !isValidEmail(email)) {
    return jsonResponse(400, {
      success: false,
      error: "Please enter a valid email address.",
      code: "INVALID_REQUEST",
    });
  }

  const store = loadStore();
  const adminEmail = getConfiguredAdminEmail();
  const existing = store.accounts[email];
  const role: "staff" | "admin" =
    existing?.role || (adminEmail && email === adminEmail ? "admin" : "staff");

  const expiresAt = Date.now() + RESET_TOKEN_TTL_MS;
  const token = signPayload({
    typ: "reset",
    jti: crypto.randomBytes(12).toString("hex"),
    email,
    role,
    exp: expiresAt,
  } satisfies SignedResetPayload);

  store.resetTokens[token] = {
    token,
    email,
    role,
    expiresAt,
    used: false,
  };
  saveStore(store);

  const { appUrl, localUrl } = resolveBaseUrls(req.headers);
  const resetUrl = `${appUrl}/auth?mode=reset&token=${encodeURIComponent(token)}`;
  const localResetUrl = `${localUrl}/auth?mode=reset&token=${encodeURIComponent(token)}`;
  const showLocalAlt = localResetUrl !== resetUrl;

  const subject = "Reset your StaffHub password";
  const text = `We received a password reset request for your StaffHub account (${email}).\n\nClick the link below to set a new password (expires in 30 minutes):\n\n${resetUrl}${
    showLocalAlt ? `\n\nIf you are on the host computer, you can also use:\n${localResetUrl}` : ""
  }\n\nIf you did not request this, please ignore this email.`;

  const html = `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 520px; background: #faf9f6; border: 1px solid #dfe5f0; border-radius: 16px;">
    <h2 style="color: #1e293b; margin-top: 0;">Password Reset Request</h2>
    <p style="font-size: 14px; color: #334155; line-height: 1.5;">
      We received a request to reset the password for your StaffHub account (${escapeHtml(email)}).
    </p>
    <div style="margin: 24px 0;">
      <a href="${resetUrl}" style="background: #1f6fd1; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
        Set New Password
      </a>
    </div>
    ${
      showLocalAlt
        ? `<p style="font-size: 11px; color: #475569; margin-bottom: 12px;">
            Using the host computer directly? <a href="${localResetUrl}" style="color: #1f6fd1;">Open Localhost Reset Link</a>
          </p>`
        : ""
    }
    <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">
      This link expires in 30 minutes and can only be used once.<br />
      If you did not request a password reset, you can safely ignore this email.
    </p>
  </div>`;

  const result = await sendSmtpEmail({
    endpoint: "POST /api/auth/forgot-password",
    to: email,
    subject,
    text,
    html,
  });

  if (!result.success) {
    return jsonResponse(result.statusCode, {
      success: false,
      error: result.error || "Could not send password reset email, try again.",
      code: result.errorCode || "SMTP_DELIVERY_FAILED",
    });
  }

  return jsonResponse(200, {
    success: true,
    sent: true,
    messageId: result.messageId,
  });
}

async function handleRequestStaffApproval(req: ApiHttpRequest): Promise<ApiHttpResponse> {
  if (req.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const name = typeof data["name"] === "string" ? data["name"].trim() : "";
  const email = typeof data["email"] === "string" ? data["email"].trim().toLowerCase() : "";
  const passwordHash =
    typeof data["passwordHash"] === "string" ? data["passwordHash"].trim() : "";
  const department =
    typeof data["department"] === "string" && data["department"].trim()
      ? data["department"].trim()
      : "Platform Engineering";

  if (!name || !email || !isValidEmail(email) || !passwordHash) {
    return jsonResponse(400, {
      success: false,
      error: "Missing name, valid email, or password.",
      code: "INVALID_REQUEST",
    });
  }

  const store = loadStore();
  const existingAcc = store.accounts[email];
  if (existingAcc && existingAcc.passwordHash) {
    return jsonResponse(409, {
      success: false,
      error: "An account with this email already exists. Please Sign In.",
      code: "ACCOUNT_EXISTS",
    });
  }

  const adminEmail = getConfiguredAdminEmail();
  if (!adminEmail || !isValidEmail(adminEmail)) {
    console.error(
      `[${new Date().toISOString()}] [POST /api/auth/request-staff-approval] Missing ADMIN_EMAIL / SMTP_USER`,
    );
    return jsonResponse(500, {
      success: false,
      error: "Administrator email is not configured on the server (ADMIN_EMAIL).",
      code: "MISSING_ENV",
    });
  }

  const sid = `SH-${Math.floor(1000 + Math.random() * 9000)}`;
  const expiresAt = Date.now() + APPROVAL_TOKEN_TTL_MS;
  const token = signPayload({
    typ: "staff_approval",
    jti: crypto.randomBytes(12).toString("hex"),
    name,
    email,
    department,
    sid,
    exp: expiresAt,
  } satisfies SignedApprovalPayload);

  store.staffApprovals[token] = {
    token,
    name,
    email,
    passwordHash,
    department,
    sid,
    status: "pending",
    createdAt: Date.now(),
    expiresAt,
  };
  saveStore(store);

  const { appUrl, localUrl } = resolveBaseUrls(req.headers);
  const yesUrl = `${appUrl}/api/auth/staff-approval?token=${encodeURIComponent(token)}&decision=yes`;
  const noUrl = `${appUrl}/api/auth/staff-approval?token=${encodeURIComponent(token)}&decision=no`;
  const localYesUrl = `${localUrl}/api/auth/staff-approval?token=${encodeURIComponent(token)}&decision=yes`;
  const localNoUrl = `${localUrl}/api/auth/staff-approval?token=${encodeURIComponent(token)}&decision=no`;
  const showLocalAlt = appUrl !== localUrl;

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeDept = escapeHtml(department);
  const subject = `StaffHub Approval Needed: Is ${name} your staff?`;
  const text = `A new user has verified their email and wants to join StaffHub.\n\nName: ${name}\nEmail: ${email}\nDepartment: ${department}\n\nIs this person your staff?\n\nYes (Approve): ${yesUrl}\nNo (Not Our Staff): ${noUrl}${
    showLocalAlt ? `\n\nOpening on the host PC?\nYes: ${localYesUrl}\nNo: ${localNoUrl}` : ""
  }`;
  const html = `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 540px; background: #faf9f6; border: 1px solid #dfe5f0; border-radius: 16px;">
    <h2 style="color: #1e293b; margin-top: 0;">New Staff Sign-Up Request</h2>
    <p style="font-size: 14px; color: #334155; line-height: 1.5;">
      Someone completed email OTP verification and wants to create a StaffHub staff account:
    </p>
    <div style="background: #ffffff; border: 1px solid #dfe5f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
      <p style="margin: 6px 0; font-size: 13px;"><strong>Name:</strong> ${safeName}</p>
      <p style="margin: 6px 0; font-size: 13px;"><strong>Email:</strong> ${safeEmail}</p>
      <p style="margin: 6px 0; font-size: 13px;"><strong>Department:</strong> ${safeDept}</p>
    </div>
    <p style="font-size: 15px; font-weight: bold; color: #0f172a; margin-bottom: 16px;">
      Is this person your staff?
    </p>
    <div style="margin: 20px 0;">
      <a href="${yesUrl}" style="background: #0d9488; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block; margin-right: 12px;">
        Yes, Approve Staff
      </a>
      <a href="${noUrl}" style="background: #dc2626; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
        No, Not Our Staff
      </a>
    </div>
    ${
      showLocalAlt
        ? `<p style="font-size: 11px; color: #475569; margin-top: 16px;">
            Opening on the host computer?
            <a href="${localYesUrl}" style="color: #0d9488; font-weight: bold;">Yes</a> /
            <a href="${localNoUrl}" style="color: #dc2626; font-weight: bold;">No</a>
          </p>`
        : ""
    }
    <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">
      If you select Yes, their staff account proceeds to registration. If you select No, they will see "You are not our staff".
    </p>
  </div>`;

  const result = await sendSmtpEmail({
    endpoint: "POST /api/auth/request-staff-approval",
    to: adminEmail,
    subject,
    text,
    html,
  });

  if (!result.success) {
    return jsonResponse(result.statusCode, {
      success: false,
      error: result.error || "Could not send admin approval email, try again.",
      code: result.errorCode || "SMTP_DELIVERY_FAILED",
    });
  }

  return jsonResponse(200, {
    success: true,
    approvalToken: token,
    status: "pending",
  });
}

function getApprovalEntry(store: ServerAuthStore, token: string): StoredStaffApproval | null {
  if (!token) return null;
  const stored = store.staffApprovals[token];
  if (stored) return stored;

  const signed = verifySignedPayload<SignedApprovalPayload>(token);
  if (!signed || signed.typ !== "staff_approval") return null;

  const restored: StoredStaffApproval = {
    token,
    name: signed.name,
    email: signed.email,
    passwordHash: "",
    department: signed.department,
    sid: signed.sid,
    status: "pending",
    createdAt: Date.now(),
    expiresAt: signed.exp,
  };
  store.staffApprovals[token] = restored;
  return restored;
}

function handleStaffApprovalStatus(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "GET") {
    return methodNotAllowed(["GET"]);
  }

  const token = req.url.searchParams.get("token") || "";
  const store = loadStore();
  const approval = getApprovalEntry(store, token);

  if (!approval || Date.now() > approval.expiresAt) {
    return jsonResponse(200, { valid: false });
  }

  return jsonResponse(200, {
    valid: true,
    status: approval.status,
    message: approval.status === "rejected" ? "You are not our staff" : undefined,
    user:
      approval.status === "approved"
        ? {
            email: approval.email,
            name: approval.name,
            role: "staff",
            sid: approval.sid,
            department: approval.department,
          }
        : undefined,
  });
}

function renderApprovalHtml(
  title: string,
  badge: string,
  bodyText: string,
  tone: "teal" | "rose",
): string {
  const bgAccent = tone === "teal" ? "#ecfdf5" : "#fff1f2";
  const borderAccent = tone === "teal" ? "#99f6e4" : "#fecdd3";
  const textAccent = tone === "teal" ? "#0f766e" : "#be123c";
  return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapeHtml(title)} — StaffHub</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#e6efff 0%,#faf7f2 50%,#ffecdc 100%);font-family:system-ui,-apple-system,sans-serif;padding:24px;color:#1e293b;"><div style="max-width:440px;width:100%;background:#ffffff;border:1px solid #dfe5f0;border-radius:18px;padding:28px;box-shadow:0 12px 30px rgba(30,41,59,0.08);text-align:center;"><span style="display:inline-block;padding:6px 14px;border-radius:999px;background:${bgAccent};border:1px solid ${borderAccent};color:${textAccent};font-size:12px;font-weight:700;margin-bottom:14px;">${escapeHtml(badge)}</span><h1 style="margin:0 0 10px;font-size:22px;color:#0f172a;">${escapeHtml(title)}</h1><p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">${bodyText}</p></div></body></html>`;
}

function handleStaffApprovalDecision(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "GET" && req.method !== "POST") {
    return methodNotAllowed(["GET", "POST"]);
  }

  const token = req.url.searchParams.get("token") || "";
  const decision = (req.url.searchParams.get("decision") || "").toLowerCase();
  const store = loadStore();
  const approval = getApprovalEntry(store, token);

  if (!approval || Date.now() > approval.expiresAt) {
    return htmlResponse(
      404,
      renderApprovalHtml(
        "Invalid or Expired Request",
        "Link Expired",
        "This staff approval link is invalid or has expired.",
        "rose",
      ),
    );
  }

  if (decision !== "yes" && decision !== "no") {
    return htmlResponse(
      400,
      renderApprovalHtml(
        "Invalid Decision",
        "Error",
        "Please choose either Yes or No from your admin email.",
        "rose",
      ),
    );
  }

  if (approval.status !== "pending") {
    const alreadyApproved = approval.status === "approved";
    return htmlResponse(
      200,
      renderApprovalHtml(
        alreadyApproved ? "Already Approved" : "Already Rejected",
        "Decision Recorded",
        `This approval request has already been marked as ${approval.status}.`,
        alreadyApproved ? "teal" : "rose",
      ),
    );
  }

  if (decision === "yes") {
    approval.status = "approved";
    if (approval.passwordHash) {
      store.accounts[approval.email] = {
        email: approval.email,
        name: approval.name,
        role: "staff",
        sid: approval.sid,
        department: approval.department,
        passwordHash: approval.passwordHash,
      };
    }
    saveStore(store);

    return htmlResponse(
      200,
      renderApprovalHtml(
        "Staff Approved",
        "Access Granted",
        `${escapeHtml(approval.name)} (${escapeHtml(approval.email)}) has been approved as staff. Their sign-up screen will now proceed automatically.`,
        "teal",
      ),
    );
  }

  approval.status = "rejected";
  saveStore(store);

  return htmlResponse(
    200,
    renderApprovalHtml(
      "Staff Rejected",
      "Access Denied",
      `${escapeHtml(approval.name)} (${escapeHtml(approval.email)}) was marked as not your staff. Their screen will show "You are not our staff".`,
      "rose",
    ),
  );
}

function getValidResetEntry(store: ServerAuthStore, token: string): StoredResetToken | null {
  if (!token) return null;
  const tokenHash = hashTokenId(token);
  if (store.consumedTokens[tokenHash]) {
    return null;
  }

  const stored = store.resetTokens[token];
  if (stored) {
    if (stored.used || Date.now() > stored.expiresAt) return null;
    return stored;
  }

  const signed = verifySignedPayload<SignedResetPayload>(token);
  if (!signed || signed.typ !== "reset") return null;
  if (Date.now() > signed.exp) return null;

  return {
    token,
    email: signed.email,
    role: signed.role,
    expiresAt: signed.exp,
    used: false,
  };
}

function handleResetToken(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method === "GET") {
    const token = req.url.searchParams.get("token") || "";
    const store = loadStore();
    const entry = getValidResetEntry(store, token);
    if (!entry) {
      return jsonResponse(404, { valid: false, error: "Invalid or expired reset token." });
    }
    return jsonResponse(200, {
      valid: true,
      email: entry.email,
      role: entry.role,
      expiresAt: entry.expiresAt,
    });
  }

  if (req.method !== "POST") {
    return methodNotAllowed(["GET", "POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;
  const store = loadStore();

  if (data["consume"] === true) {
    const token = typeof data["token"] === "string" ? data["token"].trim() : "";
    const passwordHash =
      typeof data["passwordHash"] === "string" ? data["passwordHash"].trim() : "";

    const entry = getValidResetEntry(store, token);
    if (!entry || !passwordHash) {
      return jsonResponse(400, {
        success: false,
        error: "This password reset link is invalid or has expired.",
        code: "INVALID_RESET_TOKEN",
      });
    }

    entry.used = true;
    store.resetTokens[token] = entry;
    store.consumedTokens[hashTokenId(token)] = entry.expiresAt;

    const normalizedEmail = entry.email.toLowerCase();
    const existingAccount = store.accounts[normalizedEmail];
    if (existingAccount) {
      existingAccount.passwordHash = passwordHash;
    } else {
      store.accounts[normalizedEmail] = {
        email: normalizedEmail,
        name: normalizedEmail.split("@")[0] || "Staff Member",
        role: entry.role,
        sid: entry.role === "admin" ? "ADM-001" : `SH-${Math.floor(1000 + Math.random() * 9000)}`,
        department:
          entry.role === "admin" ? "Administration & Leadership" : "Platform Engineering",
        passwordHash,
      };
    }

    saveStore(store);
    return jsonResponse(200, { success: true });
  }

  const token = typeof data["token"] === "string" ? data["token"].trim() : "";
  const email = typeof data["email"] === "string" ? data["email"].trim().toLowerCase() : "";
  const role: "staff" | "admin" = data["role"] === "admin" ? "admin" : "staff";
  const expiresAt =
    typeof data["expiresAt"] === "number" && Number.isFinite(data["expiresAt"])
      ? data["expiresAt"]
      : Date.now() + RESET_TOKEN_TTL_MS;

  if (!token || !email || !isValidEmail(email)) {
    return jsonResponse(400, {
      success: false,
      error: "Missing token or valid email.",
      code: "INVALID_REQUEST",
    });
  }

  store.resetTokens[token] = {
    token,
    email,
    role,
    expiresAt,
    used: false,
  };
  saveStore(store);

  return jsonResponse(200, { success: true });
}

function handleVerifyRole(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const email = typeof data["email"] === "string" ? data["email"].trim().toLowerCase() : "";
  const role = data["role"] === "admin" ? "admin" : data["role"] === "staff" ? "staff" : "";

  if (!email || !isValidEmail(email) || !role) {
    return jsonResponse(400, {
      success: false,
      error: "Valid email and role are required.",
      code: "INVALID_REQUEST",
    });
  }

  const adminEmail = getConfiguredAdminEmail();
  const store = loadStore();
  const account = store.accounts[email];

  if (role === "admin") {
    if (adminEmail && email !== adminEmail) {
      return jsonResponse(403, {
        success: false,
        error: "You are not authorized for the Admin Portal.",
        code: "FORBIDDEN_ROLE",
      });
    }
    if (account && account.role !== "admin") {
      return jsonResponse(403, {
        success: false,
        error: "This account is registered under the Staff Portal.",
        code: "FORBIDDEN_ROLE",
      });
    }
    return jsonResponse(200, { success: true, role: "admin" });
  }

  if (adminEmail && email === adminEmail) {
    return jsonResponse(403, {
      success: false,
      error: "This account is restricted to the Admin Portal.",
      code: "FORBIDDEN_ROLE",
    });
  }

  if (account && account.role !== "staff") {
    return jsonResponse(403, {
      success: false,
      error: "This account is registered under the Admin Portal.",
      code: "FORBIDDEN_ROLE",
    });
  }

  return jsonResponse(200, { success: true, role: "staff" });
}

function handleVerifyCredentials(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const email = typeof data["email"] === "string" ? data["email"].trim().toLowerCase() : "";
  const passwordHash =
    typeof data["passwordHash"] === "string" ? data["passwordHash"].trim() : "";
  const requestedRole =
    data["role"] === "admin" ? "admin" : data["role"] === "staff" ? "staff" : undefined;

  if (!email || !passwordHash) {
    return jsonResponse(400, {
      success: false,
      error: "Missing email or password hash.",
      code: "INVALID_REQUEST",
    });
  }

  const store = loadStore();
  const account = store.accounts[email];
  if (!account) {
    return jsonResponse(200, { known: false });
  }

  if (requestedRole && account.role !== requestedRole) {
    return jsonResponse(200, {
      known: true,
      valid: false,
      error: `This email is registered under the ${account.role === "admin" ? "Admin" : "Staff"} Portal.`,
    });
  }

  if (account.passwordHash !== passwordHash) {
    return jsonResponse(200, {
      known: true,
      valid: false,
      error: "Incorrect password. Please try again.",
    });
  }

  return jsonResponse(200, {
    known: true,
    valid: true,
    user: {
      email: account.email,
      name: account.name,
      role: account.role,
      sid: account.sid,
      department: account.department,
    },
  });
}

function handleSyncAccount(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const parsed = parseJsonBody(req);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const email = typeof data["email"] === "string" ? data["email"].trim().toLowerCase() : "";
  const name = typeof data["name"] === "string" ? data["name"].trim() : "";
  const role: "staff" | "admin" = data["role"] === "admin" ? "admin" : "staff";
  const sid = typeof data["sid"] === "string" ? data["sid"].trim() : "SH-0001";
  const department =
    typeof data["department"] === "string" && data["department"].trim()
      ? data["department"].trim()
      : "Platform Engineering";
  const passwordHash =
    typeof data["passwordHash"] === "string" ? data["passwordHash"].trim() : "";

  if (!email || !isValidEmail(email) || !passwordHash) {
    return jsonResponse(400, {
      success: false,
      error: "Valid email and passwordHash are required.",
      code: "INVALID_REQUEST",
    });
  }

  const store = loadStore();
  store.accounts[email] = {
    email,
    name: name || email.split("@")[0] || "Staff Member",
    role,
    sid,
    department,
    passwordHash,
  };
  saveStore(store);

  return jsonResponse(200, { success: true });
}

function handleAppUrl(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "GET") {
    return methodNotAllowed(["GET"]);
  }
  const { appUrl, localUrl } = resolveBaseUrls(req.headers);
  return jsonResponse(200, { appUrl, localUrl });
}

function handleEmailHealth(req: ApiHttpRequest): ApiHttpResponse {
  if (req.method !== "GET") {
    return methodNotAllowed(["GET"]);
  }
  const status = getSmtpConfigStatus();
  const { appUrl } = resolveBaseUrls(req.headers);
  return jsonResponse(status.configured ? 200 : 500, {
    ok: status.configured,
    smtpConfigured: status.configured,
    missingVars: status.missingVars,
    smtpHost: status.host || null,
    smtpPort: status.port,
    hasSmtpUser: Boolean(status.user),
    hasSmtpPass: Boolean(process.env["SMTP_PASS"]),
    hasMailFrom: Boolean((process.env["MAIL_FROM"] || "").trim()),
    mailFromMatchesSmtpUser: doesMailFromMatchSmtpUser(),
    hasAdminEmail: Boolean((process.env["ADMIN_EMAIL"] || "").trim()),
    resolvedAppUrl: appUrl,
  });
}

export async function dispatchApiRequest(req: ApiHttpRequest): Promise<ApiHttpResponse | null> {
  const pathname = req.pathname.replace(/\/+$/, "") || "/";

  switch (pathname) {
    case "/api/send-email":
      return handleSendEmail(req);
    case "/api/health/email":
      return handleEmailHealth(req);
    case "/api/auth/forgot-password":
      return handleForgotPassword(req);
    case "/api/auth/request-staff-approval":
      return handleRequestStaffApproval(req);
    case "/api/auth/staff-approval":
      return handleStaffApprovalDecision(req);
    case "/api/auth/staff-approval-status":
      return handleStaffApprovalStatus(req);
    case "/api/auth/reset-token":
      return handleResetToken(req);
    case "/api/auth/verify-role":
      return handleVerifyRole(req);
    case "/api/auth/verify-credentials":
      return handleVerifyCredentials(req);
    case "/api/auth/sync-account":
      return handleSyncAccount(req);
    case "/api/auth/app-url":
      return handleAppUrl(req);
    default:
      if (pathname.startsWith("/api/")) {
        return jsonResponse(404, {
          success: false,
          error: `API route not found: ${pathname}`,
          code: "API_ROUTE_NOT_FOUND",
        });
      }
      return null;
  }
}

export async function handleFetchApiRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) {
    return null;
  }

  const headers: Record<string, string | undefined> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  const rawBody =
    request.method !== "GET" && request.method !== "HEAD" ? await request.text() : "";

  const apiRes = await dispatchApiRequest({
    method: request.method.toUpperCase(),
    pathname: url.pathname,
    url,
    headers,
    rawBody,
  });

  if (!apiRes) {
    return null;
  }

  return new Response(apiRes.body, {
    status: apiRes.status,
    headers: apiRes.headers,
  });
}

function readNodeRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export interface NodeApiRequest extends IncomingMessage {
  body?: unknown;
}

export async function handleNodeApiRequest(
  req: NodeApiRequest,
  res: ServerResponse,
  forcedPathname?: string,
): Promise<boolean> {
  const hostHeader = typeof req.headers.host === "string" ? req.headers.host : "localhost";
  const rawUrl = req.url || "/";
  const parsedUrl = new URL(rawUrl, `http://${hostHeader}`);
  const pathname = forcedPathname || parsedUrl.pathname;

  if (!pathname.startsWith("/api/")) {
    return false;
  }

  const headers: Record<string, string | undefined> = {};
  for (const [key, val] of Object.entries(req.headers)) {
    headers[key.toLowerCase()] = Array.isArray(val) ? val[0] : val;
  }

  let parsedBody: unknown = undefined;
  let rawBody = "";
  const upperMethod = (req.method || "GET").toUpperCase();
  if (
    upperMethod !== "GET" &&
    upperMethod !== "HEAD" &&
    upperMethod !== "DELETE" &&
    upperMethod !== "OPTIONS"
  ) {
    if (req.body !== undefined) {
      if (typeof req.body === "string") {
        rawBody = req.body;
      } else if (Buffer.isBuffer(req.body)) {
        rawBody = req.body.toString("utf8");
      } else {
        parsedBody = req.body;
      }
    } else {
      rawBody = await readNodeRequestBody(req);
    }
  }

  const apiRes = await dispatchApiRequest({
    method: (req.method || "GET").toUpperCase(),
    pathname,
    url: parsedUrl,
    headers,
    rawBody,
    parsedBody,
  });

  if (!apiRes) {
    return false;
  }

  res.statusCode = apiRes.status;
  for (const [key, value] of Object.entries(apiRes.headers)) {
    res.setHeader(key, value);
  }
  res.end(apiRes.body);
  return true;
}
