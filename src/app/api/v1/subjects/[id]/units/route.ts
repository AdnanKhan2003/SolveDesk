import { childrenRoutes } from "@/lib/route-factory";
import { unitCreateSchema } from "@/lib/validations/hierarchy";
import { createUnit, listUnits } from "@/services/hierarchy.service";

export const { GET, POST } = childrenRoutes({
  bucket: "subject-units",
  label: "Units",
  list: listUnits,
  create: { schema: unitCreateSchema, run: createUnit },
});
