import { queryRoute } from "@/lib/route-factory";
import { compiledQuerySchema } from "@/lib/validations/hierarchy";
import { getCompiled } from "@/services/overview.service";

export const GET = queryRoute({
  bucket: "compiled:GET",
  label: "Compiled view",
  schema: compiledQuerySchema,
  limit: 60,
  run: ({ scope, scopeId }, auth) => getCompiled(scope, scopeId, auth),
});
