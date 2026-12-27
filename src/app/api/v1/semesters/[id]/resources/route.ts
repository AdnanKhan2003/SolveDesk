import { childrenRoutes } from "@/lib/route-factory";
import { resourceCreateSchema } from "@/lib/validations/hierarchy";
import { createSemesterResource, listSemesterResources } from "@/services/resources.service";

export const { GET, POST } = childrenRoutes({
  bucket: "semester-resources",
  label: "Resources",
  list: listSemesterResources,
  create: { schema: resourceCreateSchema, run: createSemesterResource },
});
