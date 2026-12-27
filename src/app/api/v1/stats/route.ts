import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { getProgress } from "@/services/overview.service";
import { OK } from "@/constants/http";

export const GET = withErrorHandling(
  withAuth(async (_req: NextRequest, { auth }) => {
    return apiResponse(await getProgress(auth), { status: OK, message: "Progress retrieved" });
  }, { rateLimit: { bucket: "stats:GET", limit: 100 } })
);
