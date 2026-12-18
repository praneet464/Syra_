import type { ServerResponse } from "node:http";
import type { NodeApiRequest } from "../../src/server/auth-api";
import { invokeVercelApiHandler } from "../_lib/invoke";

export default async function handler(req: NodeApiRequest, res: ServerResponse): Promise<void> {
  await invokeVercelApiHandler(req, res, "/api/auth/request-staff-approval");
}
