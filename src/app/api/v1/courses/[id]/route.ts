import { itemRoutes } from "@/lib/route-factory";
import { courseUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteNode, getCourse, updateCourse } from "@/services/hierarchy.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "course",
  label: "Course",
  get: getCourse,
  update: { schema: courseUpdateSchema, run: updateCourse },
  remove: (id, auth) => deleteNode("course", id, auth),
});
