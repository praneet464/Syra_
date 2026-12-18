import type { ServerResponse } from "node:http";
import type { NodeApiRequest } from "../../src/server/auth-api.js";
import { invokeVercelApiHandler } from "../_lib/invoke.js";

export default async function handler(req: NodeApiRequest, res: ServerResponse): Promise<void> {
  await invokeVercelApiHandler(req, res, "/api/auth/request-staff-approval");
}
