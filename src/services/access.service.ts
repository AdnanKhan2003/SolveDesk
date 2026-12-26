import type { AuthContext } from "@/lib/auth-session";
import { NotFoundError } from "@/lib/errors";
import type { NodeLevel, NoteScope } from "@/lib/validations/hierarchy";
import {
  coursesRepo,
  lessonsRepo,
  semestersRepo,
  subjectsRepo,
  unitsRepo,
  yearsRepo,
} from "@/repositories/hierarchy.repository";

export type AccessMode = "read" | "write";

const LABELS: Record<NodeLevel, string> = {
  course: "Course",
  year: "Year",
  semester: "Semester",
  subject: "Subject",
  lesson: "Lesson",
};

// admins may browse anyone's data read-only; only the owner can change it
export function canAccess(ownerId: string, auth: AuthContext, mode: AccessMode): boolean {
  if (ownerId === auth.userId) return true;
  return mode === "read" && auth.role === "admin";
}

// missing and not-yours both 404, so IDs can't be probed
function assertAccess<T extends { userId: string }>(
  row: T | null,
  auth: AuthContext,
  mode: AccessMode,
  label: string
): T {
  if (!row || !canAccess(row.userId, auth, mode)) {
    throw new NotFoundError(`${label} not found`);
  }
  return row;
}

export const requireCourse = async (id: string, auth: AuthContext, mode: AccessMode) =>
  assertAccess(await coursesRepo.findById(id), auth, mode, LABELS.course);

export const requireYear = async (id: string, auth: AuthContext, mode: AccessMode) =>
  assertAccess(await yearsRepo.findById(id), auth, mode, LABELS.year);

export const requireSemester = async (id: string, auth: AuthContext, mode: AccessMode) =>
  assertAccess(await semestersRepo.findById(id), auth, mode, LABELS.semester);

export const requireSubject = async (id: string, auth: AuthContext, mode: AccessMode) =>
  assertAccess(await subjectsRepo.findById(id), auth, mode, LABELS.subject);

export const requireUnit = async (id: string, auth: AuthContext, mode: AccessMode) =>
  assertAccess(await unitsRepo.findById(id), auth, mode, "Unit");

export const requireLesson = async (id: string, auth: AuthContext, mode: AccessMode) =>
  assertAccess(await lessonsRepo.findById(id), auth, mode, LABELS.lesson);

export async function requireNode(
  level: NodeLevel,
  id: string,
  auth: AuthContext,
  mode: AccessMode
): Promise<{ id: string; userId: string }> {
  switch (level) {
    case "course":
      return requireCourse(id, auth, mode);
    case "year":
      return requireYear(id, auth, mode);
    case "semester":
      return requireSemester(id, auth, mode);
    case "subject":
      return requireSubject(id, auth, mode);
    case "lesson":
      return requireLesson(id, auth, mode);
  }
}

export const requireScope = (scope: NoteScope, id: string, auth: AuthContext, mode: AccessMode) =>
  requireNode(scope, id, auth, mode);

export function requireRow<T extends { userId: string }>(
  row: T | null,
  auth: AuthContext,
  mode: AccessMode,
  label: string
): T {
  return assertAccess(row, auth, mode, label);
}
