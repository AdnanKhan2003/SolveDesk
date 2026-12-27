import { childrenRoutes } from "@/lib/route-factory";
import { yearCreateSchema } from "@/lib/validations/hierarchy";
import { createYear, listYears } from "@/services/hierarchy.service";

export const { GET, POST } = childrenRoutes({
  bucket: "course-years",
  label: "Years",
  list: listYears,
  create: { schema: yearCreateSchema, run: createYear },
});
