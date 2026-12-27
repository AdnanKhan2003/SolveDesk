import { notFound, redirect } from "next/navigation";
import type { NodeLevel } from "@/lib/api-types";
import { NotFoundError } from "@/lib/errors";
import { hierarchyHref } from "@/lib/hierarchy-routes";
import { getServerAuthContext } from "@/lib/server-auth-context";
import { getPath, resolveHierarchyRoute } from "@/services/hierarchy.service";

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export async function redirectLegacyNode(level: NodeLevel, id: string): Promise<never> {
  const authContext = await getServerAuthContext();
  if (!authContext) notFound();
  let path;
  try {
    path = await getPath(level, id, authContext);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  redirect(hierarchyHref(path));
}

export async function resolveSlugNode(courseSlug: string, segments: string[]) {
  const authContext = await getServerAuthContext();
  if (!authContext) notFound();
  const resolved = await resolveHierarchyRoute(courseSlug, segments, authContext);
  if (!resolved) notFound();
  const canonicalPath = await getPath(resolved.level, resolved.id, authContext);
  const canonicalHref = hierarchyHref(canonicalPath);
  const requestedHref = `/courses/${courseSlug}${segments.length ? `/${segments.join("/")}` : ""}`;
  if (requestedHref !== canonicalHref) redirect(canonicalHref);
  return resolved;
}

export function isLegacyNodeId(value: string) {
  return isUuid(value);
}
