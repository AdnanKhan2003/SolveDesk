import { itemRoutes } from "@/lib/route-factory";
import { resourceUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteResource, getResource, updateResource } from "@/services/resources.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "resource",
  label: "Resource",
  get: getResource,
  update: { schema: resourceUpdateSchema, run: updateResource },
  remove: deleteResource,
});
