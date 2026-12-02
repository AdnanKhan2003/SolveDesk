import { childrenRoutes } from "@/lib/route-factory";
import { semesterCreateSchema } from "@/lib/validations/hierarchy";
import { createSemester, listSemesters } from "@/services/hierarchy.service";

export const { GET, POST } = childrenRoutes({
  bucket: "year-semesters",
  label: "Semesters",
  list: listSemesters,
  create: { schema: semesterCreateSchema, run: createSemester },
});
