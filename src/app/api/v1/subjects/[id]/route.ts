import { itemRoutes } from "@/lib/route-factory";
import { subjectUpdateSchema } from "@/lib/validations/hierarchy";
import { deleteNode, getSubject, updateSubject } from "@/services/hierarchy.service";

export const { GET, PATCH, DELETE } = itemRoutes({
  bucket: "subject",
  label: "Subject",
  get: getSubject,
  update: { schema: subjectUpdateSchema, run: updateSubject },
  remove: (id, auth) => deleteNode("subject", id, auth),
});
