import { PrefetchNode } from "@/lib/server-prefetch";
import { isLegacyNodeId, redirectLegacyNode, resolveSlugNode } from "@/lib/server-hierarchy-route";
import { notFound } from "next/navigation";
import { CourseView } from "./course-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isLegacyNodeId(id)) await redirectLegacyNode("course", id);
  const resolved = await resolveSlugNode(id, []);
  if (resolved.level !== "course") notFound();
  return (
    <PrefetchNode level="course" id={resolved.id}>
      <CourseView id={resolved.id} />
    </PrefetchNode>
  );
}
