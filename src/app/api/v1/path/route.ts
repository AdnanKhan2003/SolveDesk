import { queryRoute } from "@/lib/route-factory";
import { pathQuerySchema } from "@/lib/validations/hierarchy";
import { getPath } from "@/services/hierarchy.service";

export const GET = queryRoute({
  bucket: "path:GET",
  label: "Path",
  schema: pathQuerySchema,
  run: ({ level, id }, auth) => getPath(level, id, auth),
});
