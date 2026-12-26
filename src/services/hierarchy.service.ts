import type { AuthContext } from "@/lib/auth-session";
import { NotFoundError } from "@/lib/errors";
import type { NodeLevel } from "@/lib/validations/hierarchy";
import {
  coursesRepo,
  lessonsRepo,
  reorderRows,
  resourceIdsWithFiles,
  semestersRepo,
  subjectsRepo,
  subtreeIds,
  unitsRepo,
  yearsRepo,
} from "@/repositories/hierarchy.repository";
import { assetsRepo, formulasRepo, notesRepo } from "@/repositories/content.repository";
import { lessons, subjects, units } from "@/db/schema";
import {
  requireCourse,
  requireLesson,
  requireNode,
  requireRow,
  requireSemester,
  requireSubject,
  requireUnit,
  requireYear,
} from "@/services/access.service";
import { assetImageId, deleteFilesQuietly, resourcePdfId } from "@/services/files.service";

const newId = () => crypto.randomUUID();

export async function listCourses(auth: AuthContext) {
  return coursesRepo.listByUser(auth.userId);
}

export const getCourse = (id: string, auth: AuthContext) => requireCourse(id, auth, "read");

export async function createCourse(input: { course: string; exam: string }, auth: AuthContext) {
  return coursesRepo.insert({ id: newId(), userId: auth.userId, ...input });
}

export async function updateCourse(id: string, input: { course?: string; exam?: string }, auth: AuthContext) {
  await requireCourse(id, auth, "write");
  return coursesRepo.update(id, input);
}

export async function listYears(courseId: string, auth: AuthContext) {
  await requireCourse(courseId, auth, "read");
  return yearsRepo.listByParent(courseId);
}

export const getYear = (id: string, auth: AuthContext) => requireYear(id, auth, "read");

export async function createYear(courseId: string, input: { number: number; label?: string }, auth: AuthContext) {
  const course = await requireCourse(courseId, auth, "write");
  return yearsRepo.insert({
    id: newId(),
    userId: course.userId,
    programId: course.id,
    number: input.number,
    label: input.label ?? `Year ${input.number}`,
  });
}

export async function updateYear(id: string, input: { number?: number; label?: string }, auth: AuthContext) {
  await requireYear(id, auth, "write");
  return yearsRepo.update(id, input);
}

export async function listSemesters(yearId: string, auth: AuthContext) {
  await requireYear(yearId, auth, "read");
  return semestersRepo.listByParent(yearId);
}

export const getSemester = (id: string, auth: AuthContext) => requireSemester(id, auth, "read");

export async function createSemester(yearId: string, input: { number: number; label?: string }, auth: AuthContext) {
  const year = await requireYear(yearId, auth, "write");
  return semestersRepo.insert({
    id: newId(),
    userId: year.userId,
    yearId: year.id,
    number: input.number,
    label: input.label ?? `Semester ${input.number}`,
  });
}

export async function updateSemester(id: string, input: { number?: number; label?: string }, auth: AuthContext) {
  await requireSemester(id, auth, "write");
  return semestersRepo.update(id, input);
}

export async function listSubjects(semesterId: string, auth: AuthContext) {
  await requireSemester(semesterId, auth, "read");
  return subjectsRepo.listByParent(semesterId);
}

export const getSubject = (id: string, auth: AuthContext) => requireSubject(id, auth, "read");

export async function createSubject(semesterId: string, input: { name: string; code?: string }, auth: AuthContext) {
  const semester = await requireSemester(semesterId, auth, "write");
  return subjectsRepo.insert({
    id: newId(),
    userId: semester.userId,
    semesterId: semester.id,
    name: input.name,
    code: input.code ?? null,
    position: await subjectsRepo.nextPosition(semester.id),
  });
}

export async function updateSubject(id: string, input: { name?: string; code?: string }, auth: AuthContext) {
  await requireSubject(id, auth, "write");
  return subjectsRepo.update(id, input);
}

export async function listUnits(subjectId: string, auth: AuthContext) {
  await requireSubject(subjectId, auth, "read");
  return unitsRepo.listByParent(subjectId);
}

export const getUnit = (id: string, auth: AuthContext) => requireUnit(id, auth, "read");

export async function createUnit(subjectId: string, input: { title: string }, auth: AuthContext) {
  const subject = await requireSubject(subjectId, auth, "write");
  return unitsRepo.insert({
    id: newId(),
    userId: subject.userId,
    subjectId: subject.id,
    title: input.title,
    position: await unitsRepo.nextPosition(subject.id),
  });
}

export async function updateUnit(id: string, input: { title?: string }, auth: AuthContext) {
  await requireUnit(id, auth, "write");
  return unitsRepo.update(id, input);
}

export async function deleteUnit(id: string, auth: AuthContext): Promise<void> {
  await requireUnit(id, auth, "write");
  await unitsRepo.delete(id);
}

async function assertUnitInSubject(unitId: string, subjectId: string, auth: AuthContext): Promise<void> {
  const unit = await requireUnit(unitId, auth, "write");
  if (unit.subjectId !== subjectId) throw new NotFoundError("Unit not found");
}

export async function listLessons(subjectId: string, auth: AuthContext) {
  await requireSubject(subjectId, auth, "read");
  return lessonsRepo.listByParent(subjectId);
}

export const getLesson = (id: string, auth: AuthContext) => requireLesson(id, auth, "read");

export async function createLesson(
  subjectId: string,
  input: { title: string; unitId?: string },
  auth: AuthContext
) {
  const subject = await requireSubject(subjectId, auth, "write");
  if (input.unitId) await assertUnitInSubject(input.unitId, subject.id, auth);
  return lessonsRepo.insert({
    id: newId(),
    userId: subject.userId,
    subjectId: subject.id,
    unitId: input.unitId ?? null,
    title: input.title,
    position: await lessonsRepo.nextPosition(subject.id),
  });
}

export async function updateLesson(
  id: string,
  input: { title?: string; status?: "not_started" | "in_progress" | "done" | "revise"; unitId?: string | null },
  auth: AuthContext
) {
  const lesson = await requireLesson(id, auth, "write");
  if (input.unitId) await assertUnitInSubject(input.unitId, lesson.subjectId, auth);
  return lessonsRepo.update(id, input);
}

const deleters: Record<NodeLevel, (id: string) => Promise<void>> = {
  course: coursesRepo.delete,
  year: yearsRepo.delete,
  semester: semestersRepo.delete,
  subject: subjectsRepo.delete,
  lesson: lessonsRepo.delete,
};

export async function deleteNode(level: NodeLevel, id: string, auth: AuthContext): Promise<void> {
  await requireNode(level, id, auth, "write");

  const subtree = await subtreeIds(level, id);
  const resourceIds = await resourceIdsWithFiles(subtree.semesterIds, subtree.subjectIds);
  const noteIds = (await notesRepo.findForScopes(subtree)).map((n) => n.id);
  const assetIds = await assetsRepo.idsForNotes(noteIds);

  await deleters[level](id);
  await deleteFilesQuietly(
    [
      { publicIds: resourceIds.map(resourcePdfId), resourceType: "raw" },
      { publicIds: assetIds.map(assetImageId), resourceType: "image" },
    ],
    { level, id }
  );
}

export async function reorder(level: "subject" | "unit" | "lesson" | "formula", ids: string[], auth: AuthContext) {
  if (level === "subject") {
    const first = await requireSubject(ids[0], auth, "write");
    await requireSemester(first.semesterId, auth, "write");
    await reorderRows(subjects, subjects.semesterId, first.semesterId, ids);
  } else if (level === "unit") {
    const first = await requireUnit(ids[0], auth, "write");
    await requireSubject(first.subjectId, auth, "write");
    await reorderRows(units, units.subjectId, first.subjectId, ids);
  } else if (level === "lesson") {
    const first = await requireLesson(ids[0], auth, "write");
    await requireSubject(first.subjectId, auth, "write");
    await reorderRows(lessons, lessons.subjectId, first.subjectId, ids);
  } else {
    const first = requireRow(await formulasRepo.findById(ids[0]), auth, "write", "Formula");
    const [scope, scopeId] = first.lessonId
      ? (["lesson", first.lessonId] as const)
      : first.semesterId
        ? (["semester", first.semesterId] as const)
        : (["year", first.yearId as string] as const);
    await formulasRepo.reorder(ids, scope, scopeId);
  }
}

export interface PathSegment {
  level: NodeLevel | "unit";
  id: string;
  label: string;
}

export async function getPath(level: NodeLevel, id: string, auth: AuthContext): Promise<PathSegment[]> {
  await requireNode(level, id, auth, "read");
  const path: PathSegment[] = [];

  let lessonSubjectId: string | null = null;
  if (level === "lesson") {
    const lesson = await lessonsRepo.findById(id);
    if (!lesson) throw new NotFoundError("Lesson not found");
    path.unshift({ level: "lesson", id: lesson.id, label: lesson.title });
    if (lesson.unitId) {
      const unit = await unitsRepo.findById(lesson.unitId);
      if (!unit) throw new NotFoundError("Unit not found");
      path.unshift({ level: "unit", id: unit.id, label: unit.title });
    }
    lessonSubjectId = lesson.subjectId;
  }

  let semesterId: string | null = level === "semester" ? id : null;
  const subjectId = level === "subject" ? id : lessonSubjectId;
  if (subjectId) {
    const subject = await subjectsRepo.findById(subjectId);
    if (!subject) throw new NotFoundError("Subject not found");
    path.unshift({ level: "subject", id: subject.id, label: subject.name });
    semesterId = subject.semesterId;
  }

  let yearId: string | null = level === "year" ? id : null;
  if (semesterId) {
    const semester = await semestersRepo.findById(semesterId);
    if (!semester) throw new NotFoundError("Semester not found");
    path.unshift({ level: "semester", id: semester.id, label: semester.label });
    yearId = semester.yearId;
  }

  let courseId: string | null = level === "course" ? id : null;
  if (yearId) {
    const year = await yearsRepo.findById(yearId);
    if (!year) throw new NotFoundError("Year not found");
    path.unshift({ level: "year", id: year.id, label: year.label });
    courseId = year.programId;
  }

  if (courseId) {
    const course = await coursesRepo.findById(courseId);
    if (!course) throw new NotFoundError("Course not found");
    path.unshift({ level: "course", id: course.id, label: `${course.course} · ${course.exam}` });
  }

  return path;
}
