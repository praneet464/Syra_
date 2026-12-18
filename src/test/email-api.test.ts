import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nodemailer, { type Transporter } from "nodemailer";
import { handleFetchApiRequest } from "../server/auth-api.js";
import sendEmailHandler from "../../api/send-email.js";
import forgotPasswordHandler from "../../api/auth/forgot-password.js";
import requestStaffApprovalHandler from "../../api/auth/request-staff-approval.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { EventEmitter } from "node:events";

function createMockNodePair(options: {
  method: string;
  url: string;
  body?: unknown;
  headers?: Record<string, string>;
}): {
  req: IncomingMessage & { body?: unknown };
  res: ServerResponse & {
    getStatus: () => number;
    getBody: () => string;
    getHeaderMap: () => Record<string, string>;
  };
} {
  const emitter = new EventEmitter() as IncomingMessage & { body?: unknown };
  emitter.method = options.method;
  emitter.url = options.url;
  emitter.headers = options.headers || {
    "x-forwarded-proto": "https",
    "x-forwarded-host": "syra-portal.vercel.app",
  };
  if (options.body !== undefined) {
    emitter.body = options.body;
  }

  let statusCode = 200;
  let headersSentFlag = false;
  const headerMap: Record<string, string> = {};
  let responseBody = "";

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    get headersSent() {
      return headersSentFlag;
    },
    setHeader(name: string, value: string) {
      headerMap[name.toLowerCase()] = value;
    },
    end(chunk?: string) {
      responseBody = chunk || "";
      headersSentFlag = true;
    },
    getStatus: () => statusCode,
    getBody: () => responseBody,
    getHeaderMap: () => headerMap,
  } as unknown as ServerResponse & {
    getStatus: () => number;
    getBody: () => string;
    getHeaderMap: () => Record<string, string>;
  };

  return { req: emitter, res };
}

describe("Vercel / API Email & Auth Handlers", () => {
  const originalEnv = { ...process.env };
  const sendMailMock = vi.fn();
  const verifyMock = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    sendMailMock.mockReset();
    verifyMock.mockReset();

    process.env["SMTP_HOST"] = "smtp.gmail.com";
    process.env["SMTP_PORT"] = "587";
    process.env["SMTP_USER"] = "syrasolutionstn@gmail.com";
    process.env["SMTP_PASS"] = "test-app-password-secret";
    process.env["MAIL_FROM"] = "SYRA SOLUTIONS <syrasolutionstn@gmail.com>";
    process.env["ADMIN_EMAIL"] = "syrasolutionstn@gmail.com";
    process.env["AUTH_TOKEN_SECRET"] = "test-signing-secret";
    delete process.env["APP_URL"];

    vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail: sendMailMock,
      verify: verifyMock,
    } as unknown as Transporter);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("returns 405 Method Not Allowed for GET requests on POST-only API routes", async () => {
    const r1 = createMockNodePair({ method: "GET", url: "/api/send-email" });
    await sendEmailHandler(r1.req, r1.res);
    expect(r1.res.getStatus()).toBe(405);
    expect(r1.res.getHeaderMap()["allow"]).toBe("POST");

    const r2 = createMockNodePair({ method: "GET", url: "/api/auth/forgot-password" });
    await forgotPasswordHandler(r2.req, r2.res);
    expect(r2.res.getStatus()).toBe(405);

    const r3 = createMockNodePair({
      method: "DELETE",
      url: "/api/auth/request-staff-approval",
    });
    await requestStaffApprovalHandler(r3.req, r3.res);
    expect(r3.res.getStatus()).toBe(405);
  });

  it("returns 400 Bad Request for invalid payloads", async () => {
    const r1 = createMockNodePair({
      method: "POST",
      url: "/api/send-email",
      body: { to: "not-an-email", subject: "", text: "" },
    });
    await sendEmailHandler(r1.req, r1.res);
    expect(r1.res.getStatus()).toBe(400);

    const r2 = createMockNodePair({
      method: "POST",
      url: "/api/auth/forgot-password",
      body: { email: "invalid" },
    });
    await forgotPasswordHandler(r2.req, r2.res);
    expect(r2.res.getStatus()).toBe(400);

    const r3 = createMockNodePair({
      method: "POST",
      url: "/api/auth/request-staff-approval",
      body: { name: "Staff", email: "staff@example.com" },
    });
    await requestStaffApprovalHandler(r3.req, r3.res);
    expect(r3.res.getStatus()).toBe(400);
  });

  it("delivers email via /api/send-email using Nodemailer and awaits delivery", async () => {
    sendMailMock.mockResolvedValueOnce({ messageId: "<msg-123@gmail.com>" });

    const pair = createMockNodePair({
      method: "POST",
      url: "/api/send-email",
      body: {
        to: "staff@example.com",
        subject: "Test Verification Code",
        text: "Code: 123456",
      },
    });
    await sendEmailHandler(pair.req, pair.res);

    expect(pair.res.getStatus()).toBe(200);
    const json = JSON.parse(pair.res.getBody());
    expect(json).toEqual({
      success: true,
      delivered: true,
      messageId: "<msg-123@gmail.com>",
    });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock.mock.calls[0]?.[0]).toMatchObject({
      from: "SYRA SOLUTIONS <syrasolutionstn@gmail.com>",
      to: "staff@example.com",
      subject: "Test Verification Code",
    });
  });

  it("handles POST /api/auth/forgot-password without 404, sends reset link with request origin, and enforces single-use token", async () => {
    let sentHtml = "";
    sendMailMock.mockImplementationOnce(async (opts: { html?: string }) => {
      sentHtml = opts.html || "";
      return { messageId: "<reset-1@gmail.com>" };
    });

    const res = await handleFetchApiRequest(
      new Request("https://syra-app.vercel.app/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "syra-app.vercel.app",
        },
        body: JSON.stringify({ email: "member@example.com" }),
      }),
    );

    expect(res).not.toBeNull();
    expect(res?.status).toBe(200);
    const payload = (await res?.json()) as { success: boolean; sent: boolean; token?: string };
    expect(payload.success).toBe(true);
    expect(payload.sent).toBe(true);
    expect(payload.token).toBeUndefined(); // Never expose reset token in API response

    const match = sentHtml.match(/https:\/\/syra-app\.vercel\.app\/auth\?mode=reset&token=([^"]+)/);
    expect(match?.[1]).toBeTruthy();
    const token = decodeURIComponent(match![1]!);

    // Token validates via GET /api/auth/reset-token
    const checkRes = await handleFetchApiRequest(
      new Request(`https://syra-app.vercel.app/api/auth/reset-token?token=${encodeURIComponent(token)}`),
    );
    expect(checkRes?.status).toBe(200);
    const checkJson = (await checkRes?.json()) as { valid: boolean; email: string };
    expect(checkJson.valid).toBe(true);
    expect(checkJson.email).toBe("member@example.com");

    // Token consumes once via POST /api/auth/reset-token
    const consumeRes = await handleFetchApiRequest(
      new Request("https://syra-app.vercel.app/api/auth/reset-token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ consume: true, token, passwordHash: "hashed-new-pass" }),
      }),
    );
    expect(consumeRes?.status).toBe(200);

    // Second attempt must fail (single-use)
    const replayRes = await handleFetchApiRequest(
      new Request(`https://syra-app.vercel.app/api/auth/reset-token?token=${encodeURIComponent(token)}`),
    );
    expect(replayRes?.status).toBe(404);
  });

  it("handles POST /api/auth/request-staff-approval and Yes/No admin decision flow", async () => {
    let sentHtml = "";
    sendMailMock.mockImplementationOnce(async (opts: { html?: string }) => {
      sentHtml = opts.html || "";
      return { messageId: "<approval-1@gmail.com>" };
    });

    const uniqueEmail = `asha-${Date.now()}@example.com`;
    const pair = createMockNodePair({
      method: "POST",
      url: "/api/auth/request-staff-approval",
      body: {
        name: "Asha",
        email: uniqueEmail,
        passwordHash: "hash-asha-123",
        department: "Engineering",
      },
    });
    await requestStaffApprovalHandler(pair.req, pair.res);
    expect(pair.res.getStatus()).toBe(200);
    const data = JSON.parse(pair.res.getBody()) as {
      success: boolean;
      approvalToken: string;
      status: string;
    };
    expect(data.success).toBe(true);
    expect(data.status).toBe("pending");
    expect(sentHtml).toContain("decision=yes");
    expect(sentHtml).toContain("decision=no");

    const decisionRes = await handleFetchApiRequest(
      new Request(
        `https://syra-portal.vercel.app/api/auth/staff-approval?token=${encodeURIComponent(data.approvalToken)}&decision=yes`,
      ),
    );
    expect(decisionRes?.status).toBe(200);
    expect(await decisionRes?.text()).toContain("Staff Approved");

    const statusRes = await handleFetchApiRequest(
      new Request(
        `https://syra-portal.vercel.app/api/auth/staff-approval-status?token=${encodeURIComponent(data.approvalToken)}`,
      ),
    );
    expect(statusRes?.status).toBe(200);
    const statusJson = (await statusRes?.json()) as { valid: boolean; status: string };
    expect(statusJson.valid).toBe(true);
    expect(statusJson.status).toBe("approved");
  });

  it("distinguishes missing env vars and Gmail auth errors without leaking SMTP credentials", async () => {
    delete process.env["SMTP_PASS"];
    const missingEnvRes = await handleFetchApiRequest(
      new Request("https://syra-app.vercel.app/api/send-email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: "u@example.com", subject: "Hello", text: "Hi" }),
      }),
    );
    expect(missingEnvRes?.status).toBe(500);
    const missingBody = (await missingEnvRes?.json()) as { error: string; code: string };
    expect(missingBody.code).toBe("MISSING_ENV");
    expect(missingBody.error).toContain("SMTP_PASS");

    process.env["SMTP_PASS"] = "wrong-secret-password-never-leak";
    sendMailMock.mockRejectedValueOnce(
      Object.assign(new Error("Invalid login: 535-5.7.8 Username and Password not accepted"), {
        code: "EAUTH",
        responseCode: 535,
      }),
    );

    const authErrRes = await handleFetchApiRequest(
      new Request("https://syra-app.vercel.app/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "user@example.com" }),
      }),
    );
    expect(authErrRes?.status).toBe(500);
    const authText = await authErrRes?.text();
    expect(authText).toContain("SMTP_AUTH_FAILED");
    expect(authText).not.toContain("wrong-secret-password-never-leak");
  });

  it("exposes safe non-secret diagnostics on GET /api/health/email", async () => {
    const res = await handleFetchApiRequest(
      new Request("https://syra-app.vercel.app/api/health/email", {
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "syra-app.vercel.app",
        },
      }),
    );
    expect(res?.status).toBe(200);
    const json = (await res?.json()) as {
      ok: boolean;
      smtpConfigured: boolean;
      hasSmtpPass: boolean;
      resolvedAppUrl: string;
    };
    expect(json.ok).toBe(true);
    expect(json.smtpConfigured).toBe(true);
    expect(json.hasSmtpPass).toBe(true);
    expect(json.resolvedAppUrl).toBe("https://syra-app.vercel.app");
    expect(JSON.stringify(json)).not.toContain("test-app-password-secret");
  });

  it("strips wrapping quotes from MAIL_FROM and normalizes spaced 16-char Gmail App Passwords", async () => {
    process.env["SMTP_PASS"] = '"abcd efgh ijkl mnop"';
    process.env["MAIL_FROM"] = '"SYRA SOLUTIONS <syrasolutionstn@gmail.com>"';
    sendMailMock.mockResolvedValueOnce({ messageId: "<msg-norm@gmail.com>" });

    const createTransportSpy = vi.spyOn(nodemailer, "createTransport");
    const pair = createMockNodePair({
      method: "POST",
      url: "/api/send-email",
      body: {
        to: "staff@example.com",
        subject: "Normalized SMTP",
        text: "Code: 654321",
      },
    });
    await sendEmailHandler(pair.req, pair.res);

    expect(pair.res.getStatus()).toBe(200);
    expect(createTransportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 587,
        secure: false,
        requireTLS: true,
        auth: {
          user: "syrasolutionstn@gmail.com",
          pass: "abcdefghijklmnop",
        },
      }),
    );
    expect(sendMailMock.mock.calls[0]?.[0]).toMatchObject({
      from: "SYRA SOLUTIONS <syrasolutionstn@gmail.com>",
    });
  });
});
