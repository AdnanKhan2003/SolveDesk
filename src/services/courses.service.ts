import { CourseRecord } from "@/lib/store";
import { CreateCourseInput, UpdateCourseInput } from "@/lib/validations/course";
import { AuthContext } from "@/lib/auth-session";
import { coursesRepository } from "@/repositories";

export async function getCoursesService(
  authContext?: AuthContext | null,
  watcherAll?: boolean
): Promise<CourseRecord[]> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;
  const shouldScopeToSelf = !isAdmin || watcherAll === false;

  const rows = await coursesRepository.findCourses(
    shouldScopeToSelf && userId ? userId : undefined
  );

  return rows.map(({ course: c, subjectCount, userName, userEmail, nestedItems }) => ({
    id: c.id,
    userId: c.userId || undefined,
    userName: userName || undefined,
    userEmail: userEmail || undefined,
    title: c.title,
    category: (c.category as "course" | "exam") || "exam",
    description: c.description || "",
    subjectCount,
    nestedItems,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function getCourseByIdService(
  courseId: string,
  authContext?: AuthContext | null
): Promise<CourseRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const row = await coursesRepository.findByIdWithOwner(courseId);
  if (!row) return null;
  const { course: c, userName, userEmail } = row;

  if (!isAdmin && userId && c.userId && c.userId !== userId) {
    return null;
  }

  return {
    id: c.id,
    userId: c.userId || undefined,
    userName: userName || undefined,
    userEmail: userEmail || undefined,
    title: c.title,
    category: (c.category as "course" | "exam") || "exam",
    description: c.description || "",
    createdAt: c.createdAt.toISOString(),
  };
}

export async function createCourseService(
  input: CreateCourseInput,
  authContext?: AuthContext | null
): Promise<CourseRecord> {
  const userId = authContext?.userId || null;
  const id = `course-${Date.now()}`;

  const row = await coursesRepository.create({
    id,
    userId,
    title: input.title,
    category: input.category,
    description: input.description,
  });

  return {
    id: row.id,
    userId: row.userId || undefined,
    title: row.title,
    category: (row.category as "course" | "exam") || "exam",
    description: row.description || "",
    subjectCount: 0,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function updateCourseService(
  courseId: string,
  input: UpdateCourseInput,
  authContext?: AuthContext | null
): Promise<CourseRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const existing = await coursesRepository.findById(courseId);
  if (!existing) return null;
  if (!isAdmin && userId && existing.userId && existing.userId !== userId) {
    return null;
  }

  const updated = await coursesRepository.update(courseId, input);
  if (!updated) return null;

  return {
    id: updated.id,
    userId: updated.userId || undefined,
    title: updated.title,
    category: (updated.category as "course" | "exam") || "exam",
    description: updated.description || "",
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteCourseService(
  courseId: string,
  authContext?: AuthContext | null
): Promise<boolean> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const existing = await coursesRepository.findById(courseId);
  if (!existing) return false;
  if (!isAdmin && userId && existing.userId && existing.userId !== userId) {
    return false;
  }

  return coursesRepository.deleteById(courseId);
}
