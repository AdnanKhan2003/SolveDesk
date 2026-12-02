import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { getPaperStatsService } from "@/services/papers.service";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { OK } from "@/constants/http";

export const GET = withErrorHandling(
  withAuth(async (_request: NextRequest, { auth }) => {
    const stats = await getPaperStatsService(auth);
    return apiResponse(stats, { status: OK, message: "Stats retrieved successfully" });
  }, { rateLimit: { bucket: "paper-stats:GET", limit: 100 } })
);
