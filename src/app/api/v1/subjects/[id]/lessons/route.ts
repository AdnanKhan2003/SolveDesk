import { childrenRoutes } from "@/lib/route-factory";
import { lessonCreateSchema } from "@/lib/validations/hierarchy";
import { createLesson, listLessons } from "@/services/hierarchy.service";

export const { GET, POST } = childrenRoutes({
  bucket: "subject-lessons",
  label: "Lessons",
  list: listLessons,
  create: { schema: lessonCreateSchema, run: createLesson },
});
