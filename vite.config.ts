import dotenv from "dotenv";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";
import { handleNodeApiRequest, type NodeApiRequest } from "./src/server/auth-api";
import { verifySmtpConnection } from "./src/server/email";

export default (configEnv: any) => {
  dotenv.config({ override: true });
  const env = loadEnv(configEnv.mode || "development", process.cwd(), "");

  // Ensure server-side handlers have freshly loaded .env values in dev
  for (const key of [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "MAIL_FROM",
    "ADMIN_EMAIL",
    "APP_URL",
    "ADMIN_PASSWORD",
    "AUTH_TOKEN_SECRET",
    "SESSION_SECRET",
  ]) {
    if (!process.env[key] && env[key]) {
      process.env[key] = env[key];
    }
  }

  const appUrl = (env["APP_URL"] || process.env["APP_URL"] || "http://localhost:8080").replace(
    /\/$/,
    "",
  );
  const adminEmail = (
    env["ADMIN_EMAIL"] ||
    process.env["ADMIN_EMAIL"] ||
    env["SMTP_USER"] ||
    process.env["SMTP_USER"] ||
    "admin@staffhub.enterprise"
  )
    .trim()
    .toLowerCase();
  const adminPassword = env["ADMIN_PASSWORD"] || process.env["ADMIN_PASSWORD"] || "Admin@123";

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
            void verifySmtpConnection("vite-dev");

            server.middlewares.use(async (req, res, next) => {
              const reqUrl = req.url || "";
              if (!reqUrl.startsWith("/api/")) {
                next();
                return;
              }
              try {
                const handled = await handleNodeApiRequest(req as NodeApiRequest, res);
                if (!handled) {
                  next();
                }
              } catch (err) {
                console.error("[vite-dev] API middleware error:", err);
                if (!res.headersSent) {
                  res.statusCode = 500;
                  res.setHeader("Content-Type", "application/json; charset=utf-8");
                  res.end(
                    JSON.stringify({
                      success: false,
                      error: "Internal server error while processing API request.",
                    }),
                  );
                }
              }
            });
          },
        },
      ],
    },
  })(configEnv);
};
