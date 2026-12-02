import { childrenRoutes } from "@/lib/route-factory";
import { subjectCreateSchema } from "@/lib/validations/hierarchy";
import { createSubject, listSubjects } from "@/services/hierarchy.service";

export const { GET, POST } = childrenRoutes({
  bucket: "semester-subjects",
  label: "Subjects",
  list: listSubjects,
  create: { schema: subjectCreateSchema, run: createSubject },
});
