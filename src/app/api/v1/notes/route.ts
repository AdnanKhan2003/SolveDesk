import { bodyRoute, queryRoute } from "@/lib/route-factory";
import { noteQuerySchema, noteUpsertSchema } from "@/lib/validations/hierarchy";
import { getNote, saveNote } from "@/services/content.service";

export const GET = queryRoute({
  bucket: "notes:GET",
  label: "Notes",
  schema: noteQuerySchema,
  run: ({ scope, scopeId, kind }, auth) => getNote(scope, scopeId, kind, auth),
});

export const PUT = bodyRoute({
  bucket: "notes:PUT",
  label: "Notes saved",
  schema: noteUpsertSchema,
  limit: 120,
  run: ({ scope, scopeId, kind, bodyMarkdown }, auth) => saveNote(scope, scopeId, kind, bodyMarkdown, auth),
});
