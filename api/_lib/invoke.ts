import type { ServerResponse } from "node:http";
import { handleNodeApiRequest, type NodeApiRequest } from "../../src/server/auth-api.js";

export async function invokeVercelApiHandler(
  req: NodeApiRequest,
  res: ServerResponse,
  endpointPath: string,
): Promise<void> {
  try {
    await handleNodeApiRequest(req, res, endpointPath);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected internal error";
    console.error(`[${new Date().toISOString()}] [${endpointPath}] Unhandled error: ${message}`);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          success: false,
          error: "Internal server error while processing API request.",
          code: "INTERNAL_SERVER_ERROR",
        }),
      );
    }
  }
}
