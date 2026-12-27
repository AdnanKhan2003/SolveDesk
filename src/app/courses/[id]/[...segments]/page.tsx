import { notFound } from "next/navigation";
import { CourseView } from "@/app/courses/[id]/course-view";
import { YearView } from "@/app/years/[id]/year-view";
import { SemesterView } from "@/app/semesters/[id]/semester-view";
import { SubjectView } from "@/app/subjects/[id]/subject-view";
import { LessonView } from "@/app/lessons/[id]/lesson-view";
import { PrefetchNode } from "@/lib/server-prefetch";
import { resolveSlugNode } from "@/lib/server-hierarchy-route";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; segments?: string[] }>;
}) {
  const { id, segments = [] } = await params;
  const { level, id: nodeId } = await resolveSlugNode(id, segments);

  if (level === "course") {
    return <PrefetchNode level="course" id={nodeId}><CourseView id={nodeId} /></PrefetchNode>;
  }
  if (level === "year") {
    return <PrefetchNode level="year" id={nodeId}><YearView id={nodeId} /></PrefetchNode>;
  }
  if (level === "semester") {
    return <PrefetchNode level="semester" id={nodeId}><SemesterView id={nodeId} /></PrefetchNode>;
  }
  if (level === "subject") {
    return <PrefetchNode level="subject" id={nodeId}><SubjectView id={nodeId} /></PrefetchNode>;
  }
  if (level === "lesson") {
    return <PrefetchNode level="lesson" id={nodeId}><LessonView id={nodeId} /></PrefetchNode>;
  }
  notFound();
}
