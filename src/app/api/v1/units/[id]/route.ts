import { itemRoutes } from "@/lib/route-factory";
import { unitUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteUnit, getUnit, updateUnit } from "@/services/hierarchy.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "unit",
  label: "Unit",
  get: getUnit,
  update: { schema: unitUpdateSchema, run: updateUnit },
  remove: deleteUnit,
});
