import { itemRoutes } from "@/lib/route-factory";
import { semesterUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteNode, getSemester, updateSemester } from "@/services/hierarchy.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "semester",
  label: "Semester",
  get: getSemester,
  update: { schema: semesterUpdateSchema, run: updateSemester },
  remove: (id, auth) => deleteNode("semester", id, auth),
});
