import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import dotenv from "dotenv";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";
import nodemailer from "nodemailer";

function resolveEffectiveAppUrl(configuredUrl: string): string {
  const clean = configuredUrl.replace(/\/$/, "");
  try {
    const parsed = new URL(clean);
    const isLocalhost =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1";
    if (!isLocalhost) {
      return clean;
    }

    const port = parsed.port || "8080";
    const interfaces = os.networkInterfaces();
    const candidates: { address: string; priority: number }[] = [];

    for (const [name, list] of Object.entries(interfaces)) {
      if (!list) continue;
      for (const iface of list) {
        if (iface.family !== "IPv4" || iface.internal) continue;
        if (iface.address.startsWith("169.254.")) continue; // skip link-local
        const lowerName = name.toLowerCase();
        const isVirtual =
          lowerName.includes("virtual") ||
          lowerName.includes("vethernet") ||
          lowerName.includes("wsl") ||
          lowerName.includes("bluetooth") ||
          lowerName.includes("loopback");
        const isWifiOrLan = lowerName.includes("wi-fi") || lowerName.includes("ethernet");
        const priority = isVirtual ? 3 : isWifiOrLan ? 1 : 2;
        candidates.push({ address: iface.address, priority });
      }
    }

    candidates.sort((a, b) => a.priority - b.priority);
    const best = candidates[0];
    if (best) {
      return `${parsed.protocol}//${best.address}:${port}`;
    }
  } catch {
    // ignore URL parse error
  }
  return clean;
}

interface PersistedServerAccount {
  email: string;
  name: string;
  role: "admin" | "staff";
  sid: string;
  department: string;
  passwordHash: string;
}

interface PersistedResetToken {
  email: string;
  role: string;
  expiresAt: number;
  used: boolean;
}

interface PersistedStaffApproval {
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
  accounts: Record<string, PersistedServerAccount>;
  resetTokens: Record<string, PersistedResetToken>;
  staffApprovals: Record<string, PersistedStaffApproval>;
}

const AUTH_STORE_FILE = path.join(os.tmpdir(), "staffhub-dev-auth-store.json");

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadServerAuthStore(adminEmail: string): ServerAuthStore {
  const store: ServerAuthStore = { accounts: {}, resetTokens: {}, staffApprovals: {} };
  try {
    if (fs.existsSync(AUTH_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_STORE_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        if (parsed.accounts && typeof parsed.accounts === "object") {
          store.accounts = parsed.accounts;
        }
        if (parsed.resetTokens && typeof parsed.resetTokens === "object") {
          store.resetTokens = parsed.resetTokens;
        }
        if (parsed.staffApprovals && typeof parsed.staffApprovals === "object") {
          store.staffApprovals = parsed.staffApprovals;
        }
      }
    }
  } catch {
    // ignore corrupt temp store
  }

  if (!store.accounts[adminEmail]) {
    store.accounts[adminEmail] = {
      email: adminEmail,
      name: "Admin User",
      role: "admin",
      sid: "ADM-001",
      department: "Administration & Leadership",
      passwordHash: "",
    };
  }
  return store;
}

function saveServerAuthStore(store: ServerAuthStore): void {
  try {
    fs.writeFileSync(AUTH_STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // ignore write error
  }
}

export default (configEnv: any) => {
  dotenv.config({ override: true });
  const env = loadEnv(configEnv.mode || "development", process.cwd(), "");

  // 1. Check for missing SMTP variables at startup and log which one is missing
  const smtpVars = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"] as const;
  const missingVars = smtpVars.filter((v) => !env[v] && !process.env[v]);
  for (const v of missingVars) {
    console.warn(`[SMTP Config] Missing environment variable: ${v}`);
  }

  // Load SMTP, Resend, and App settings from environment (prefer freshly loaded .env)
  const host = env["SMTP_HOST"] || process.env["SMTP_HOST"] || "";
  const portNum = parseInt(env["SMTP_PORT"] || process.env["SMTP_PORT"] || "587", 10);
  const isPort465 = portNum === 465;
  const user = env["SMTP_USER"] || process.env["SMTP_USER"] || "";
  const pass = env["SMTP_PASS"] || process.env["SMTP_PASS"] || "";
  const resendApiKey = env["RESEND_API_KEY"] || process.env["RESEND_API_KEY"] || "";
  const from =
    env["MAIL_FROM"] || process.env["MAIL_FROM"] || "StaffHub Enterprise <noreply@staffhub.enterprise>";
  const appUrl = (env["APP_URL"] || process.env["APP_URL"] || "http://localhost:8080").replace(
    /\/$/,
    "",
  );
  const adminEmail = (
    env["ADMIN_EMAIL"] ||
    process.env["ADMIN_EMAIL"] ||
    "admin@staffhub.enterprise"
  )
    .trim()
    .toLowerCase();
  const adminPassword = env["ADMIN_PASSWORD"] || process.env["ADMIN_PASSWORD"] || "Admin@123";

  // 2. Real SMTP transport (port 465 -> secure:true, otherwise secure:false with requireTLS:true)
  let transporter: any = null;
  if (host && user) {
    transporter = nodemailer.createTransport({
      host,
      port: portNum,
      secure: isPort465,
      requireTLS: !isPort465,
      auth: {
        user,
        pass,
      },
    });

    // 3. Verify transporter on server start and log either "SMTP ready" or exact error message
    transporter.verify((error: any) => {
      if (error) {
        console.error("SMTP verify error:", error.message || error);
      } else {
        console.log("SMTP ready");
      }
    });
  } else {
    console.warn("[SMTP Config] SMTP transport not initialized (missing SMTP_HOST / SMTP_USER).");
  }

  return defineConfig({
    tanstackStart: {
      server: { entry: "server" },
    },
    vite: {
      define: {
        "process.env.ADMIN_EMAIL": JSON.stringify(adminEmail),
        "process.env.ADMIN_PASSWORD": JSON.stringify(adminPassword),
        "process.env.APP_URL": JSON.stringify(appUrl),
      },
      plugins: [
        {
          name: "staffhub-auth-and-email-api",
          configureServer(server) {
            // Server-side reset token & account stores (shared across devices & restarts)
            const authStore = loadServerAuthStore(adminEmail);
            const serverKnownAccounts = new Set<string>([
              adminEmail,
              ...Object.keys(authStore.accounts),
            ]);

            server.middlewares.use("/api/auth/app-url", async (_req, res) => {
              res.setHeader("Content-Type", "application/json");
              const effectiveUrl = resolveEffectiveAppUrl(appUrl);
              res.end(
                JSON.stringify({
                  appUrl: effectiveUrl,
                  localUrl: appUrl,
                }),
              );
            });

            server.middlewares.use("/api/auth/sync-account", async (req, res) => {
              res.setHeader("Content-Type", "application/json");
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end(JSON.stringify({ error: "Method Not Allowed" }));
                return;
              }
              let body = "";
              req.on("data", (chunk) => {
                body += chunk;
              });
              req.on("end", () => {
                try {
                  const data = JSON.parse(body || "{}");
                  const normalizedEmail =
                    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
                  if (normalizedEmail) {
                    serverKnownAccounts.add(normalizedEmail);
                    const existing = authStore.accounts[normalizedEmail];
                    authStore.accounts[normalizedEmail] = {
                      email: normalizedEmail,
                      name:
                        typeof data.name === "string" && data.name.trim()
                          ? data.name.trim()
                          : existing?.name || normalizedEmail.split("@")[0] || "Staff Member",
                      role:
                        normalizedEmail === adminEmail || data.role === "admin"
                          ? "admin"
                          : existing?.role || "staff",
                      sid:
                        typeof data.sid === "string" && data.sid.trim()
                          ? data.sid.trim()
                          : existing?.sid || (normalizedEmail === adminEmail ? "ADM-001" : "SH-1001"),
                      department:
                        typeof data.department === "string" && data.department.trim()
                          ? data.department.trim()
                          : existing?.department ||
                            (normalizedEmail === adminEmail
                              ? "Administration & Leadership"
                              : "Platform Engineering"),
                      passwordHash:
                        typeof data.passwordHash === "string" && data.passwordHash
                          ? data.passwordHash
                          : existing?.passwordHash || "",
                    };
                    saveServerAuthStore(authStore);
                  }
                  res.end(JSON.stringify({ success: true }));
                } catch {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ success: false }));
                }
              });
            });

            server.middlewares.use("/api/auth/verify-credentials", async (req, res) => {
              res.setHeader("Content-Type", "application/json");
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end(JSON.stringify({ error: "Method Not Allowed" }));
                return;
              }
              let body = "";
              req.on("data", (chunk) => {
                body += chunk;
              });
              req.on("end", () => {
                try {
                  const { email, passwordHash, role } = JSON.parse(body || "{}");
                  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
                  const acc = normalizedEmail ? authStore.accounts[normalizedEmail] : undefined;
                  if (!acc || !acc.passwordHash) {
                    res.end(JSON.stringify({ known: false }));
                    return;
                  }
                  if (
                    role === "admin" &&
                    acc.role !== "admin" &&
                    normalizedEmail !== adminEmail
                  ) {
                    res.end(
                      JSON.stringify({
                        known: true,
                        valid: false,
                        error:
                          "This account does not have administrator privileges. Please select Staff Portal.",
                      }),
                    );
                    return;
                  }
                  if (passwordHash !== acc.passwordHash) {
                    res.end(
                      JSON.stringify({
                        known: true,
                        valid: false,
                        error: "Incorrect password. Please try again.",
                      }),
                    );
                    return;
                  }
                  res.end(
                    JSON.stringify({
                      known: true,
                      valid: true,
                      user: {
                        email: acc.email,
                        name: acc.name,
                        role: acc.role,
                        sid: acc.sid,
                        department: acc.department,
                      },
                    }),
                  );
                } catch {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ known: false }));
                }
              });
            });

            server.middlewares.use("/api/auth/forgot-password", async (req, res) => {
              res.setHeader("Content-Type", "application/json");
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end(JSON.stringify({ error: "Method Not Allowed" }));
                return;
              }
              let body = "";
              req.on("data", (chunk) => {
                body += chunk;
              });
              req.on("end", async () => {
                try {
                  const { email } = JSON.parse(body || "{}");
                  const recipient = typeof email === "string" ? email.trim().toLowerCase() : "";
                  if (!recipient) {
                    res.statusCode = 400;
                    res.end(JSON.stringify({ success: false, error: "Missing email" }));
                    return;
                  }

                  const isKnown = recipient === adminEmail || serverKnownAccounts.has(recipient);
                  console.log(`[Forgot Password] Request for ${recipient} (knownAccount=${isKnown})`);
                  if (!isKnown) {
                    res.end(JSON.stringify({ success: true, sent: false }));
                    return;
                  }

                  const token = crypto.randomBytes(24).toString("hex");
                  const expiresAt = Date.now() + 30 * 60 * 1000;
                  authStore.resetTokens[token] = {
                    email: recipient,
                    role: recipient === adminEmail ? "admin" : "staff",
                    expiresAt,
                    used: false,
                  };
                  saveServerAuthStore(authStore);

                  const effectiveBaseUrl = resolveEffectiveAppUrl(appUrl);
                  const resetUrl = `${effectiveBaseUrl}/auth?mode=reset&token=${token}`;
                  const localResetUrl = `${appUrl}/auth?mode=reset&token=${token}`;
                  const showLocalAlt = effectiveBaseUrl !== appUrl;
                  const subject = "Reset Your StaffHub Password";
                  const text = `You requested a password reset for StaffHub.\n\nPlease click the link below to set a new password:\n\n${resetUrl}${
                    showLocalAlt ? `\n\nIf opening on the host PC:\n${localResetUrl}` : ""
                  }\n\nThis link is valid for 30 minutes and can only be used once.\nIf you did not request this, please ignore this email.`;
                  const html = `<div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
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
                  </div>`;

                  if (transporter) {
                    const info = await transporter.sendMail({
                      from,
                      to: recipient,
                      subject,
                      text,
                      html,
                    });
                    console.log(`Email sent to ${recipient}: ${info.messageId}`);
                    res.end(JSON.stringify({ success: true, sent: true, messageId: info.messageId }));
                    return;
                  }

                  res.end(JSON.stringify({ success: true, sent: false }));
                } catch (err) {
                  console.error("Forgot Password SMTP Error:", err);
                  res.statusCode = 500;
                  res.end(JSON.stringify({ success: false, error: "Could not send email, try again" }));
                }
              });
            });

            server.middlewares.use("/api/auth/reset-token", async (req, res) => {
              res.setHeader("Content-Type", "application/json");
              const urlObj = new URL(req.url || "", "http://localhost");

              if (req.method === "GET") {
                const token = urlObj.searchParams.get("token") || "";
                const entry = authStore.resetTokens[token];
                if (!entry || entry.used || Date.now() > entry.expiresAt) {
                  res.end(JSON.stringify({ valid: false }));
                  return;
                }
                res.end(
                  JSON.stringify({
                    valid: true,
                    email: entry.email,
                    role: entry.role,
                    expiresAt: entry.expiresAt,
                  }),
                );
                return;
              }

              if (req.method === "POST") {
                let body = "";
                req.on("data", (chunk) => {
                  body += chunk;
                });
                req.on("end", () => {
                  try {
                    const data = JSON.parse(body || "{}");
                    if (data.consume && data.token) {
                      const existing = authStore.resetTokens[data.token];
                      if (!existing || existing.used || Date.now() > existing.expiresAt) {
                        res.statusCode = 400;
                        res.end(
                          JSON.stringify({
                            success: false,
                            error: "This password reset link is invalid or has expired.",
                          }),
                        );
                        return;
                      }
                      if (typeof data.passwordHash === "string" && data.passwordHash) {
                        const targetEmail = existing.email.toLowerCase();
                        const existingAcc = authStore.accounts[targetEmail];
                        authStore.accounts[targetEmail] = {
                          email: targetEmail,
                          name:
                            existingAcc?.name || targetEmail.split("@")[0] || "Staff Member",
                          role:
                            targetEmail === adminEmail || existing.role === "admin"
                              ? "admin"
                              : "staff",
                          sid:
                            existingAcc?.sid ||
                            (targetEmail === adminEmail ? "ADM-001" : "SH-1001"),
                          department:
                            existingAcc?.department ||
                            (targetEmail === adminEmail
                              ? "Administration & Leadership"
                              : "Platform Engineering"),
                          passwordHash: data.passwordHash,
                        };
                        serverKnownAccounts.add(targetEmail);
                      }
                      existing.used = true;
                      authStore.resetTokens[data.token] = existing;
                      saveServerAuthStore(authStore);
                      res.end(JSON.stringify({ success: true }));
                      return;
                    }
                    if (data.token && data.email && data.expiresAt) {
                      const normalizedEmail = String(data.email).trim().toLowerCase();
                      authStore.resetTokens[data.token] = {
                        email: normalizedEmail,
                        role: data.role === "admin" ? "admin" : "staff",
                        expiresAt: Number(data.expiresAt),
                        used: false,
                      };
                      serverKnownAccounts.add(normalizedEmail);
                      saveServerAuthStore(authStore);
                      res.end(JSON.stringify({ success: true }));
                      return;
                    }
                    res.statusCode = 400;
                    res.end(JSON.stringify({ success: false, error: "Invalid token payload" }));
                  } catch {
                    res.statusCode = 400;
                    res.end(JSON.stringify({ success: false, error: "Invalid JSON" }));
                  }
                });
                return;
              }

              res.statusCode = 405;
              res.end(JSON.stringify({ error: "Method Not Allowed" }));
            });

            // Server-side role verification endpoint
            server.middlewares.use("/api/auth/verify-role", async (req, res) => {
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end(JSON.stringify({ error: "Method Not Allowed" }));
                return;
              }

              let body = "";
              req.on("data", (chunk) => {
                body += chunk;
              });

              req.on("end", () => {
                try {
                  const { email, role } = JSON.parse(body || "{}");
                  const normalizedEmail = (email || "").trim().toLowerCase();
                  const isConfiguredAdmin = normalizedEmail === adminEmail;

                  if (role === "admin" && !isConfiguredAdmin) {
                    res.statusCode = 403;
                    res.setHeader("Content-Type", "application/json");
                    res.end(
                      JSON.stringify({
                        success: false,
                        error: "Unauthorized: This email does not have administrator privileges.",
                      }),
                    );
                    return;
                  }

                  res.setHeader("Content-Type", "application/json");
                  res.end(
                    JSON.stringify({
                      success: true,
                      verifiedRole: isConfiguredAdmin ? "admin" : (role || "staff"),
                    }),
                  );
                } catch {
                  res.statusCode = 400;
                  res.setHeader("Content-Type", "application/json");
                  res.end(JSON.stringify({ success: false, error: "Invalid payload" }));
                }
              });
            });

            // Admin Staff Approval: Create pending request & email Admin Yes/No options
            server.middlewares.use("/api/auth/request-staff-approval", async (req, res) => {
              res.setHeader("Content-Type", "application/json");
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end(JSON.stringify({ error: "Method Not Allowed" }));
                return;
              }
              let body = "";
              req.on("data", (chunk) => {
                body += chunk;
              });
              req.on("end", async () => {
                try {
                  const data = JSON.parse(body || "{}");
                  const name = typeof data.name === "string" ? data.name.trim() : "";
                  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
                  const passwordHash =
                    typeof data.passwordHash === "string" ? data.passwordHash.trim() : "";
                  const department =
                    typeof data.department === "string" && data.department.trim()
                      ? data.department.trim()
                      : "Platform Engineering";

                  if (!name || !email || !passwordHash) {
                    res.statusCode = 400;
                    res.end(
                      JSON.stringify({
                        success: false,
                        error: "Missing name, email, or password.",
                      }),
                    );
                    return;
                  }

                  const existingAcc = authStore.accounts[email];
                  if (existingAcc && existingAcc.passwordHash) {
                    res.statusCode = 409;
                    res.end(
                      JSON.stringify({
                        success: false,
                        error: "An account with this email already exists. Please Sign In.",
                      }),
                    );
                    return;
                  }

                  const token = crypto.randomBytes(24).toString("hex");
                  const sid = `SH-${Math.floor(1000 + Math.random() * 9000)}`;
                  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;

                  authStore.staffApprovals[token] = {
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
                  saveServerAuthStore(authStore);

                  const effectiveBaseUrl = resolveEffectiveAppUrl(appUrl);
                  const yesUrl = `${effectiveBaseUrl}/api/auth/staff-approval?token=${token}&decision=yes`;
                  const noUrl = `${effectiveBaseUrl}/api/auth/staff-approval?token=${token}&decision=no`;
                  const localYesUrl = `${appUrl}/api/auth/staff-approval?token=${token}&decision=yes`;
                  const localNoUrl = `${appUrl}/api/auth/staff-approval?token=${token}&decision=no`;
                  const showLocalAlt = effectiveBaseUrl !== appUrl;

                  const safeName = escapeHtml(name);
                  const safeEmail = escapeHtml(email);
                  const safeDept = escapeHtml(department);
                  const subject = `StaffHub Approval Needed: Is ${name} your staff?`;
                  const text = `A new user has verified their email and wants to join StaffHub.\n\nName: ${name}\nEmail: ${email}\nDepartment: ${department}\n\nIs this person your staff?\n\nYes (Approve): ${yesUrl}\nNo (Not Our Staff): ${noUrl}${
                    showLocalAlt
                      ? `\n\nOpening on the host PC?\nYes: ${localYesUrl}\nNo: ${localNoUrl}`
                      : ""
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

                  if (resendApiKey) {
                    const resendRes = await fetch("https://api.resend.com/emails", {
                      method: "POST",
                      headers: {
                        Authorization: `Bearer ${resendApiKey}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        from: from.includes("<") ? from : `StaffHub <${from}>`,
                        to: [adminEmail],
                        subject,
                        text,
                        html,
                      }),
                    });
                    if (!resendRes.ok) {
                      const errData = await resendRes.json().catch(() => ({}));
                      console.error("[Resend Staff Approval Error]:", errData);
                      res.statusCode = 500;
                      res.end(
                        JSON.stringify({
                          success: false,
                          error: "Could not email admin for approval, try again.",
                        }),
                      );
                      return;
                    }
                  } else if (transporter) {
                    const info = await transporter.sendMail({
                      from,
                      to: adminEmail,
                      subject,
                      text,
                      html,
                    });
                    console.log(`Staff approval email sent to admin ${adminEmail}: ${info.messageId}`);
                  } else {
                    console.log("\n=======================================================");
                    console.log(`[StaffHub Admin Approval] Email to: ${adminEmail}`);
                    console.log(`Applicant: ${name} (${email})`);
                    console.log(`YES: ${yesUrl}`);
                    console.log(`NO : ${noUrl}`);
                    console.log("=======================================================\n");
                  }

                  res.end(
                    JSON.stringify({
                      success: true,
                      approvalToken: token,
                      status: "pending",
                    }),
                  );
                } catch (err) {
                  console.error("Staff Approval Request Error:", err);
                  res.statusCode = 500;
                  res.end(
                    JSON.stringify({
                      success: false,
                      error: "Could not send admin approval email, try again.",
                    }),
                  );
                }
              });
            });

            // Admin Staff Approval Decision Handler (from Yes / No link in Admin Email)
            server.middlewares.use("/api/auth/staff-approval-status", async (req, res) => {
              res.setHeader("Content-Type", "application/json");
              const urlObj = new URL(req.url || "", "http://localhost");
              const token = urlObj.searchParams.get("token") || "";
              const approval = token ? authStore.staffApprovals[token] : undefined;
              if (!approval || Date.now() > approval.expiresAt) {
                res.end(JSON.stringify({ valid: false }));
                return;
              }
              res.end(
                JSON.stringify({
                  valid: true,
                  status: approval.status,
                  message:
                    approval.status === "rejected" ? "You are not our staff" : undefined,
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
                }),
              );
            });

            server.middlewares.use("/api/auth/staff-approval", async (req, res) => {
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              const urlObj = new URL(req.url || "", "http://localhost");
              const token = urlObj.searchParams.get("token") || "";
              const decision = (urlObj.searchParams.get("decision") || "").toLowerCase();
              const approval = token ? authStore.staffApprovals[token] : undefined;

              const renderPage = (title: string, badge: string, bodyText: string, tone: "teal" | "rose") => {
                const bgAccent = tone === "teal" ? "#ecfdf5" : "#fff1f2";
                const borderAccent = tone === "teal" ? "#99f6e4" : "#fecdd3";
                const textAccent = tone === "teal" ? "#0f766e" : "#be123c";
                return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapeHtml(title)} — StaffHub</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#e6efff 0%,#faf7f2 50%,#ffecdc 100%);font-family:system-ui,-apple-system,sans-serif;padding:24px;color:#1e293b;"><div style="max-width:440px;width:100%;background:#ffffff;border:1px solid #dfe5f0;border-radius:18px;padding:28px;box-shadow:0 12px 30px rgba(30,41,59,0.08);text-align:center;"><span style="display:inline-block;padding:6px 14px;border-radius:999px;background:${bgAccent};border:1px solid ${borderAccent};color:${textAccent};font-size:12px;font-weight:700;margin-bottom:14px;">${escapeHtml(badge)}</span><h1 style="margin:0 0 10px;font-size:22px;color:#0f172a;">${escapeHtml(title)}</h1><p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">${bodyText}</p></div></body></html>`;
              };

              if (!approval || Date.now() > approval.expiresAt) {
                res.statusCode = 404;
                res.end(
                  renderPage(
                    "Invalid or Expired Request",
                    "Link Expired",
                    "This staff approval link is invalid or has expired.",
                    "rose",
                  ),
                );
                return;
              }

              if (decision !== "yes" && decision !== "no") {
                res.statusCode = 400;
                res.end(
                  renderPage(
                    "Invalid Decision",
                    "Error",
                    "Please choose either Yes or No from your admin email.",
                    "rose",
                  ),
                );
                return;
              }

              if (approval.status === "pending") {
                if (decision === "yes") {
                  approval.status = "approved";
                  authStore.accounts[approval.email] = {
                    email: approval.email,
                    name: approval.name,
                    role: "staff",
                    sid: approval.sid,
                    department: approval.department,
                    passwordHash: approval.passwordHash,
                  };
                  serverKnownAccounts.add(approval.email);
                  saveServerAuthStore(authStore);
                } else {
                  approval.status = "rejected";
                  saveServerAuthStore(authStore);
                }
              }

              const safeName = escapeHtml(approval.name);
              const safeEmail = escapeHtml(approval.email);

              if (approval.status === "approved") {
                res.end(
                  renderPage(
                    "Staff Approved",
                    "Yes — Approved",
                    `<strong>${safeName}</strong> (${safeEmail}) has been confirmed as your staff member. Their sign-up will now proceed automatically.`,
                    "teal",
                  ),
                );
                return;
              }

              res.end(
                renderPage(
                  "You are not our staff",
                  "No — Rejected",
                  `<strong>${safeName}</strong> (${safeEmail}) was declined. They have been notified: <strong>"You are not our staff"</strong>.`,
                  "rose",
                ),
              );
            });

            // Email dispatching endpoint
            server.middlewares.use("/api/send-email", async (req, res) => {
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end(JSON.stringify({ error: "Method Not Allowed" }));
                return;
              }

              let body = "";
              req.on("data", (chunk) => {
                body += chunk;
              });

              req.on("end", async () => {
                try {
                  const { to, subject, text, html } = JSON.parse(body || "{}");
                  const recipient = typeof to === "string" ? to.trim() : "";
                  if (!recipient || !subject) {
                    res.statusCode = 400;
                    res.end(
                      JSON.stringify({
                        success: false,
                        error: "Missing required fields (to, subject)",
                      }),
                    );
                    return;
                  }

                  // 1. If Resend API Key is configured, use Resend REST API
                  if (resendApiKey) {
                    try {
                      const resendRes = await fetch("https://api.resend.com/emails", {
                        method: "POST",
                        headers: {
                          Authorization: `Bearer ${resendApiKey}`,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          from: from.includes("<") ? from : `StaffHub <${from}>`,
                          to: [recipient],
                          subject,
                          text,
                          html: html || text,
                        }),
                      });
                      const resendData = await resendRes.json();
                      if (resendRes.ok) {
                        console.log(`[Resend] Email sent to ${recipient}: ${resendData.id}`);
                        res.setHeader("Content-Type", "application/json");
                        res.end(JSON.stringify({ success: true, messageId: resendData.id }));
                        return;
                      } else {
                        console.error("[Resend Error]:", resendData);
                        res.statusCode = 500;
                        res.setHeader("Content-Type", "application/json");
                        res.end(
                          JSON.stringify({
                            success: false,
                            error: "Could not send email, try again",
                          }),
                        );
                        return;
                      }
                    } catch (resendErr) {
                      console.error("Resend API Exception:", resendErr);
                    }
                  }

                  // 2. If SMTP Transporter is configured, use Nodemailer
                  if (transporter) {
                    try {
                      const info = await transporter.sendMail({
                        from,
                        to: recipient,
                        subject,
                        text,
                        html: html || text,
                      });

                      console.log(`Email sent to ${recipient}: ${info.messageId}`);
                      res.setHeader("Content-Type", "application/json");
                      res.end(JSON.stringify({ success: true, messageId: info.messageId }));
                      return;
                    } catch (smtpErr: any) {
                      console.error("Full SMTP Error:", smtpErr);
                      res.statusCode = 500;
                      res.setHeader("Content-Type", "application/json");
                      res.end(
                        JSON.stringify({
                          success: false,
                          error: "Could not send email, try again",
                        }),
                      );
                      return;
                    }
                  }

                  // 3. Fallback when SMTP or Resend credentials are not set in .env
                  // Output clearly to dev console so testing is never blocked
                  const otpMatch = (text + " " + (html || "")).match(/\b\d{6}\b/);
                  console.log("\n=======================================================");
                  console.log(`[StaffHub Auth] Dev Mode - Email to: ${recipient}`);
                  console.log(`[StaffHub Auth] Subject: ${subject}`);
                  if (otpMatch) {
                    console.log(`>>> Verification Code: ${otpMatch[0]} <<<`);
                  }
                  console.log(`(Set SMTP_* or RESEND_API_KEY in .env for live inbox delivery)`);
                  console.log("=======================================================\n");

                  res.setHeader("Content-Type", "application/json");
                  res.end(
                    JSON.stringify({
                      success: true,
                      simulated: true,
                      messageId: `dev-sim-${Date.now()}`,
                    }),
                  );
                } catch (err: any) {
                  console.error("Email API Handler Error:", err);
                  res.statusCode = 500;
                  res.setHeader("Content-Type", "application/json");
                  res.end(
                    JSON.stringify({ success: false, error: "Could not send email, try again" }),
                  );
                }
              });
            });
          },
        },
      ],
    },
  })(configEnv);
};
