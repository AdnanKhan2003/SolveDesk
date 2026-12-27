import { queryRoute } from "@/lib/route-factory";
import { searchQuerySchema } from "@/lib/validations/search";
import { search } from "@/services/search.service";

export const GET = queryRoute({
  bucket: "search:GET",
  label: "Search results",
  schema: searchQuerySchema,
  limit: 120,
  run: ({ q }, auth) => search(q, auth),
});
