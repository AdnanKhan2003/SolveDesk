import { childrenRoutes } from "@/lib/route-factory";
import { resourceCreateSchema } from "@/lib/validations/hierarchy";
import { createResource, listResources } from "@/services/resources.service";

export const { GET, POST } = childrenRoutes({
  bucket: "subject-resources",
  label: "Resources",
  list: listResources,
  create: { schema: resourceCreateSchema, run: createResource },
});
