import React from "react";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { auth } from "@/lib/auth";
import type { AuthContext } from "@/lib/auth-session";
import type { NodeLevel } from "@/lib/api-types";
import { hierarchyKeys } from "@/lib/hierarchy-keys";
import {
  getCourse,
  getLesson,
  getPath,
  getSemester,
  getSubject,
  getYear,
  listLessons,
  listSemesters,
  listSubjects,
  listUnits,
  listYears,
} from "@/services/hierarchy.service";

const toJson = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export async function PrefetchNode({
  level,
  id,
  children,
}: {
  level: NodeLevel;
  id: string;
  children: React.ReactNode;
}) {
  const sessionData = await auth.api.getSession({ headers: await headers() });
  if (!sessionData?.user) return <>{children}</>;

  const u = sessionData.user;
  const authContext: AuthContext = {
    userId: u.id,
    role: u.role === "admin" ? "admin" : "user",
    email: u.email,
    name: u.name,
    targetExam: u.targetExam ?? undefined,
    targetScore: u.targetScore ?? undefined,
  };

  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 60 * 1000 } },
  });

  const seed = async (queryKey: readonly unknown[], fn: () => Promise<unknown>) => {
    try {
      const data = await fn();
      queryClient.setQueryData(queryKey, toJson(data));
    } catch {
      // let the client query surface 404/error UI normally
    }
  };

  const tasks: Promise<void>[] = [
    seed(hierarchyKeys.path(level, id), () => getPath(level, id, authContext)),
  ];

  if (level === "course") {
    tasks.push(
      seed(hierarchyKeys.item("course", id), () => getCourse(id, authContext)),
      seed(hierarchyKeys.children("year", id), () => listYears(id, authContext))
    );
  } else if (level === "year") {
    tasks.push(
      seed(hierarchyKeys.item("year", id), () => getYear(id, authContext)),
      seed(hierarchyKeys.children("semester", id), () => listSemesters(id, authContext))
    );
  } else if (level === "semester") {
    tasks.push(
      seed(hierarchyKeys.item("semester", id), () => getSemester(id, authContext)),
      seed(hierarchyKeys.children("subject", id), () => listSubjects(id, authContext))
    );
  } else if (level === "subject") {
    tasks.push(
      seed(hierarchyKeys.item("subject", id), () => getSubject(id, authContext)),
      seed(hierarchyKeys.children("unit", id), () => listUnits(id, authContext)),
      seed(hierarchyKeys.children("lesson", id), () => listLessons(id, authContext))
    );
  } else if (level === "lesson") {
    tasks.push(seed(hierarchyKeys.item("lesson", id), () => getLesson(id, authContext)));
  }

  await Promise.all(tasks);

  return <HydrationBoundary state={dehydrate(queryClient)}>{children}</HydrationBoundary>;
}
