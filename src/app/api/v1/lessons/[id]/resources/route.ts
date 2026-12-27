import { itemRoutes } from "@/lib/route-factory";
import { listLessonResources } from "@/services/resources.service";

export const { GET } = itemRoutes({
  bucket: "lesson-resources",
  label: "Resources",
  get: listLessonResources,
});
