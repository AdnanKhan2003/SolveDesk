import { itemRoutes } from "@/lib/route-factory";
import { lessonUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteNode, getLesson, updateLesson } from "@/services/hierarchy.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "lesson",
  label: "Lesson",
  get: getLesson,
  update: { schema: lessonUpdateSchema, run: updateLesson },
  remove: (id, auth) => deleteNode("lesson", id, auth),
});
