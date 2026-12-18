import nodemailer, { type SendMailOptions, type Transporter } from "nodemailer";

export type EmailErrorCategory =
  | "MISSING_ENV"
  | "SMTP_AUTH_FAILED"
  | "SMTP_CONNECTION_FAILED"
  | "SMTP_DELIVERY_FAILED";

export interface SmtpConfigStatus {
  configured: boolean;
  missingVars: string[];
  host: string;
  port: number;
  user: string;
  from: string;
  adminEmail: string;
}

export interface SendSmtpEmailInput {
  endpoint: string;
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
}

export interface SendSmtpEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  errorCode?: EmailErrorCategory;
  smtpCode?: string;
  statusCode: number;
}

let cachedTransporter: Transporter | null = null;
let cachedConfigKey = "";

export function getSmtpConfigStatus(): SmtpConfigStatus {
  const host = (process.env["SMTP_HOST"] || "").trim();
  const portRaw = (process.env["SMTP_PORT"] || "587").trim();
  const parsedPort = Number(portRaw || 587);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 587;
  const user = (process.env["SMTP_USER"] || "").trim();
  const pass = process.env["SMTP_PASS"] || "";
  const mailFromEnv = (process.env["MAIL_FROM"] || "").trim();
  const adminEmailEnv = (process.env["ADMIN_EMAIL"] || "").trim();

  const missingVars: string[] = [];
  if (!host) missingVars.push("SMTP_HOST");
  if (!user) missingVars.push("SMTP_USER");
  if (!pass) missingVars.push("SMTP_PASS");

  const from = mailFromEnv || (user ? `SYRA SOLUTIONS <${user}>` : "");
  const adminEmail = adminEmailEnv || user;

  return {
    configured: missingVars.length === 0,
    missingVars,
    host,
    port,
    user,
    from,
    adminEmail,
  };
}

export function getOrCreateSmtpTransporter(): {
  transporter: Transporter | null;
  status: SmtpConfigStatus;
} {
  const status = getSmtpConfigStatus();
  const pass = process.env["SMTP_PASS"] || "";

  if (!status.configured) {
    return { transporter: null, status };
  }

  const configKey = `${status.host}|${status.port}|${status.user}|${pass.length}`;
  if (cachedTransporter && cachedConfigKey === configKey) {
    return { transporter: cachedTransporter, status };
  }

  const isPort465 = status.port === 465;
  cachedTransporter = nodemailer.createTransport({
    host: status.host,
    port: status.port,
    secure: isPort465,
    requireTLS: !isPort465,
    auth: {
      user: status.user,
      pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  cachedConfigKey = configKey;

  return { transporter: cachedTransporter, status };
}

interface NodemailerErrorLike {
  code?: unknown;
  responseCode?: unknown;
  command?: unknown;
  message?: unknown;
}

export function classifySmtpError(err: unknown): {
  category: EmailErrorCategory;
  smtpCode: string;
  publicMessage: string;
} {
  const errObj = (err && typeof err === "object" ? err : {}) as NodemailerErrorLike;
  const code = typeof errObj.code === "string" ? errObj.code.toUpperCase() : "";
  const responseCode =
    typeof errObj.responseCode === "number" ? errObj.responseCode : 0;
  const rawMessage =
    typeof errObj.message === "string" ? errObj.message.toLowerCase() : "";

  if (
    code === "EAUTH" ||
    responseCode === 534 ||
    responseCode === 535 ||
    rawMessage.includes("username and password not accepted") ||
    rawMessage.includes("invalid login") ||
    rawMessage.includes("authentication failed")
  ) {
    return {
      category: "SMTP_AUTH_FAILED",
      smtpCode: code || String(responseCode || "EAUTH"),
      publicMessage:
        "Email server authentication failed. Please check Gmail SMTP credentials and App Password configuration.",
    };
  }

  if (
    code === "ECONNECTION" ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ESOCKET" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "EDNS" ||
    rawMessage.includes("timed out") ||
    rawMessage.includes("connect") ||
    rawMessage.includes("dns")
  ) {
    return {
      category: "SMTP_CONNECTION_FAILED",
      smtpCode: code || String(responseCode || "ECONNECTION"),
      publicMessage:
        "Could not connect to the Gmail SMTP server. Please try again shortly.",
    };
  }

  return {
    category: "SMTP_DELIVERY_FAILED",
    smtpCode: code || String(responseCode || "UNKNOWN"),
    publicMessage: "Email delivery failed. Please verify the recipient address and try again.",
  };
}

export async function verifySmtpConnection(endpoint = "startup"): Promise<boolean> {
  const { transporter, status } = getOrCreateSmtpTransporter();
  const timestamp = new Date().toISOString();

  if (!transporter) {
    console.error(
      `[${timestamp}] [${endpoint}] SMTP configuration incomplete. Missing env vars: ${status.missingVars.join(", ")}`,
    );
    return false;
  }

  try {
    await transporter.verify();
    console.log(`[${timestamp}] [${endpoint}] SMTP ready (${status.host}:${status.port})`);
    return true;
  } catch (error) {
    const classified = classifySmtpError(error);
    console.error(
      `[${timestamp}] [${endpoint}] SMTP verify failed | category=${classified.category} | smtpCode=${classified.smtpCode}`,
    );
    return false;
  }
}

export async function sendSmtpEmail(
  input: SendSmtpEmailInput,
): Promise<SendSmtpEmailResult> {
  const timestamp = new Date().toISOString();
  const { transporter, status } = getOrCreateSmtpTransporter();

  if (!transporter) {
    console.error(
      `[${timestamp}] [${input.endpoint}] Email send blocked | category=MISSING_ENV | missing=${status.missingVars.join(",")}`,
    );
    return {
      success: false,
      error: `Email service is not configured on the server. Missing environment variables: ${status.missingVars.join(", ")}.`,
      errorCode: "MISSING_ENV",
      statusCode: 500,
    };
  }

  try {
    const mailOptions: SendMailOptions = {
      from: status.from,
      to: input.to,
      subject: input.subject,
    };
    if (input.text !== undefined) {
      mailOptions.text = input.text;
    }
    if (input.html !== undefined) {
      mailOptions.html = input.html;
    }

    const info = await transporter.sendMail(mailOptions);
    console.log(
      `[${new Date().toISOString()}] [${input.endpoint}] Email delivered | messageId=${info.messageId}`,
    );
    return {
      success: true,
      messageId: info.messageId,
      statusCode: 200,
    };
  } catch (error) {
    const classified = classifySmtpError(error);
    console.error(
      `[${new Date().toISOString()}] [${input.endpoint}] Email delivery failed | category=${classified.category} | smtpCode=${classified.smtpCode}`,
    );
    return {
      success: false,
      error: classified.publicMessage,
      errorCode: classified.category,
      smtpCode: classified.smtpCode,
      statusCode: 500,
    };
  }
}
