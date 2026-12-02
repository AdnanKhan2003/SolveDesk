import { bodyRoute } from "@/lib/route-factory";
import { reorderSchema } from "@/lib/validations/hierarchy";
import { reorder } from "@/services/hierarchy.service";

export const POST = bodyRoute({
  bucket: "reorder:POST",
  label: "Order saved",
  schema: reorderSchema,
  run: async ({ level, ids }, auth) => {
    await reorder(level, ids, auth);
    return { level, ids };
  },
});
