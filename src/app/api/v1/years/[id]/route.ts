import { itemRoutes } from "@/lib/route-factory";
import { yearUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteNode, getYear, updateYear } from "@/services/hierarchy.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "year",
  label: "Year",
  get: getYear,
  update: { schema: yearUpdateSchema, run: updateYear },
  remove: (id, auth) => deleteNode("year", id, auth),
});
