import { bodyRoute, queryRoute } from "@/lib/route-factory";
import { formulaCreateSchema, formulaQuerySchema } from "@/lib/validations/hierarchy";
import { createFormula, listFormulas } from "@/services/content.service";
import { CREATED } from "@/constants/http";

export const GET = queryRoute({
  bucket: "formulas:GET",
  label: "Formulas",
  schema: formulaQuerySchema,
  run: ({ scope, scopeId }, auth) => listFormulas(scope, scopeId, auth),
});

export const POST = bodyRoute({
  bucket: "formulas:POST",
  label: "Formula created",
  schema: formulaCreateSchema,
  status: CREATED,
  run: createFormula,
});
