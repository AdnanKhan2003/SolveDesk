import { queryRoute } from "@/lib/route-factory";
import { revisionQueueQuerySchema } from "@/lib/validations/search";
import { revisionQueue } from "@/services/search.service";

export const GET = queryRoute({
  bucket: "revision-queue:GET",
  label: "Revision queue",
  schema: revisionQueueQuerySchema,
  run: (_query, auth) => revisionQueue(auth),
});
