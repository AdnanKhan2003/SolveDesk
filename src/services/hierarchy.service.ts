import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { AuthContext } from "@/lib/auth-session";
import { NotFoundError } from "@/lib/errors";
import type { NodeLevel } from "@/lib/validations/hierarchy";
import {
  coursesRepo,
  findPathRow,
  lessonsRepo,
  reorderRows,
  resourceIdsWithFiles,
  routeAliasesRepo,
  semestersRepo,
  subjectsRepo,
  subtreeIds,
  unitsRepo,
  yearsRepo,
  type DbExecutor,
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
import { availableHierarchySlug, ROOT_ROUTE_PARENT, type HierarchySlugLevel } from "@/lib/hierarchy-slugs";

const newId = () => crypto.randomUUID();
const MAX_SLUG_CONFLICT_ATTEMPTS = 5;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function isSlugUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    const candidate = current as { code?: unknown; constraint?: unknown; constraint_name?: unknown; cause?: unknown };
    if (candidate.code === "23505") {
      const constraint =
        typeof candidate.constraint_name === "string"
          ? candidate.constraint_name
          : typeof candidate.constraint === "string"
            ? candidate.constraint
            : "";
      if (constraint.includes("slug")) return true;
    }
    current = candidate.cause;
  }
  return false;
}

async function withSlugTransaction<T>(run: (tx: Transaction) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await db.transaction(run);
    } catch (error) {
      if (!isSlugUniqueViolation(error) || attempt >= MAX_SLUG_CONFLICT_ATTEMPTS) throw error;
    }
  }
}

async function lockSlugScope(
  executor: DbExecutor,
  userId: string,
  level: HierarchySlugLevel,
  parentId: string
): Promise<void> {
  await executor.execute(
    sql`select pg_advisory_xact_lock(hashtext('hierarchy-slug'), hashtext(${`${userId}:${level}:${parentId}`}))`
  );
}

async function nextSlug(
  executor: DbExecutor,
  userId: string,
  level: HierarchySlugLevel,
  parentId: string,
  label: string,
  siblings: { id: string; slug: string }[],
  exceptNodeId?: string
): Promise<string> {
  const aliases = await routeAliasesRepo.listForScope(userId, level, parentId, exceptNodeId, executor);
  const taken = new Set([
    ...siblings.filter((sibling) => sibling.id !== exceptNodeId).map((sibling) => sibling.slug),
    ...aliases.map((alias) => alias.slug),
  ]);
  return availableHierarchySlug(label, taken);
}

async function saveOldSlug(
  executor: DbExecutor,
  userId: string,
  level: HierarchySlugLevel,
  nodeId: string,
  parentId: string,
  oldSlug: string,
  next: string
) {
  if (oldSlug !== next) await routeAliasesRepo.add({ userId, level, nodeId, parentId, slug: oldSlug }, executor);
}

export async function listCourses(auth: AuthContext) {
  return coursesRepo.listByUser(auth.userId);
}

export const getCourse = (id: string, auth: AuthContext) => requireCourse(id, auth, "read");

export async function createCourse(input: { course: string; exam: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "course", ROOT_ROUTE_PARENT);
    const siblings = await coursesRepo.listByUser(auth.userId, tx);
    const slug = await nextSlug(
      tx,
      auth.userId,
      "course",
      ROOT_ROUTE_PARENT,
      `${input.course} ${input.exam}`,
      siblings
    );
    return coursesRepo.insert({ id: newId(), userId: auth.userId, slug, ...input }, tx);
  });
}

export async function updateCourse(id: string, input: { course?: string; exam?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "course", ROOT_ROUTE_PARENT);
    const current = await requireCourse(id, auth, "write", tx);
    const course = input.course ?? current.course;
    const exam = input.exam ?? current.exam;
    const siblings = await coursesRepo.listByUser(current.userId, tx);
    const slug = await nextSlug(tx, current.userId, "course", ROOT_ROUTE_PARENT, `${course} ${exam}`, siblings, id);
    const updated = await coursesRepo.update(id, { ...input, slug }, tx);
    await saveOldSlug(tx, current.userId, "course", id, ROOT_ROUTE_PARENT, current.slug, slug);
    return updated;
  });
}

export async function listYears(courseId: string, auth: AuthContext) {
  await requireCourse(courseId, auth, "read");
  return yearsRepo.listByParent(courseId);
}

export const getYear = (id: string, auth: AuthContext) => requireYear(id, auth, "read");

export async function createYear(courseId: string, input: { number: number; label?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "year", courseId);
    const course = await requireCourse(courseId, auth, "write", tx);
    const label = input.label ?? `Year ${input.number}`;
    const siblings = await yearsRepo.listByParent(course.id, tx);
    const slug = await nextSlug(tx, course.userId, "year", course.id, label, siblings);
    return yearsRepo.insert(
      {
        id: newId(),
        userId: course.userId,
        programId: course.id,
        number: input.number,
        label,
        slug,
      },
      tx
    );
  });
}

export async function updateYear(id: string, input: { number?: number; label?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    const initial = await requireYear(id, auth, "write", tx);
    await lockSlugScope(tx, initial.userId, "year", initial.programId);
    const current = await requireYear(id, auth, "write", tx);
    const label = input.label ?? current.label;
    const siblings = await yearsRepo.listByParent(current.programId, tx);
    const slug = await nextSlug(tx, current.userId, "year", current.programId, label, siblings, id);
    const updated = await yearsRepo.update(id, { ...input, slug }, tx);
    await saveOldSlug(tx, current.userId, "year", id, current.programId, current.slug, slug);
    return updated;
  });
}

export async function listSemesters(yearId: string, auth: AuthContext) {
  await requireYear(yearId, auth, "read");
  return semestersRepo.listByParent(yearId);
}

export const getSemester = (id: string, auth: AuthContext) => requireSemester(id, auth, "read");

export async function createSemester(yearId: string, input: { number: number; label?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "semester", yearId);
    const year = await requireYear(yearId, auth, "write", tx);
    const label = input.label ?? `Semester ${input.number}`;
    const siblings = await semestersRepo.listByParent(year.id, tx);
    const slug = await nextSlug(tx, year.userId, "semester", year.id, label, siblings);
    return semestersRepo.insert(
      {
        id: newId(),
        userId: year.userId,
        yearId: year.id,
        number: input.number,
        label,
        slug,
      },
      tx
    );
  });
}

export async function updateSemester(id: string, input: { number?: number; label?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    const initial = await requireSemester(id, auth, "write", tx);
    await lockSlugScope(tx, initial.userId, "semester", initial.yearId);
    const current = await requireSemester(id, auth, "write", tx);
    const label = input.label ?? current.label;
    const siblings = await semestersRepo.listByParent(current.yearId, tx);
    const slug = await nextSlug(tx, current.userId, "semester", current.yearId, label, siblings, id);
    const updated = await semestersRepo.update(id, { ...input, slug }, tx);
    await saveOldSlug(tx, current.userId, "semester", id, current.yearId, current.slug, slug);
    return updated;
  });
}

export async function listSubjects(semesterId: string, auth: AuthContext) {
  await requireSemester(semesterId, auth, "read");
  return subjectsRepo.listByParent(semesterId);
}

export const getSubject = (id: string, auth: AuthContext) => requireSubject(id, auth, "read");

export async function createSubject(semesterId: string, input: { name: string; code?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "subject", semesterId);
    const semester = await requireSemester(semesterId, auth, "write", tx);
    const siblings = await subjectsRepo.listByParent(semester.id, tx);
    const slug = await nextSlug(tx, semester.userId, "subject", semester.id, input.name, siblings);
    return subjectsRepo.insert(
      {
        id: newId(),
        userId: semester.userId,
        semesterId: semester.id,
        name: input.name,
        slug,
        code: input.code ?? null,
        position: await subjectsRepo.nextPosition(semester.id, tx),
      },
      tx
    );
  });
}

export async function updateSubject(id: string, input: { name?: string; code?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    const initial = await requireSubject(id, auth, "write", tx);
    await lockSlugScope(tx, initial.userId, "subject", initial.semesterId);
    const current = await requireSubject(id, auth, "write", tx);
    const name = input.name ?? current.name;
    const siblings = await subjectsRepo.listByParent(current.semesterId, tx);
    const slug = await nextSlug(tx, current.userId, "subject", current.semesterId, name, siblings, id);
    const updated = await subjectsRepo.update(id, { ...input, slug }, tx);
    await saveOldSlug(tx, current.userId, "subject", id, current.semesterId, current.slug, slug);
    return updated;
  });
}

export async function listUnits(subjectId: string, auth: AuthContext) {
  await requireSubject(subjectId, auth, "read");
  return unitsRepo.listByParent(subjectId);
}

export const getUnit = (id: string, auth: AuthContext) => requireUnit(id, auth, "read");

export async function createUnit(subjectId: string, input: { title: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "unit", subjectId);
    const subject = await requireSubject(subjectId, auth, "write", tx);
    const siblings = await unitsRepo.listByParent(subject.id, tx);
    const slug = await nextSlug(tx, subject.userId, "unit", subject.id, input.title, siblings);
    return unitsRepo.insert(
      {
        id: newId(),
        userId: subject.userId,
        subjectId: subject.id,
        title: input.title,
        slug,
        position: await unitsRepo.nextPosition(subject.id, tx),
      },
      tx
    );
  });
}

export async function updateUnit(id: string, input: { title?: string }, auth: AuthContext) {
  return withSlugTransaction(async (tx) => {
    const initial = await requireUnit(id, auth, "write", tx);
    await lockSlugScope(tx, initial.userId, "unit", initial.subjectId);
    const current = await requireUnit(id, auth, "write", tx);
    const title = input.title ?? current.title;
    const siblings = await unitsRepo.listByParent(current.subjectId, tx);
    const slug = await nextSlug(tx, current.userId, "unit", current.subjectId, title, siblings, id);
    const updated = await unitsRepo.update(id, { ...input, slug }, tx);
    await saveOldSlug(tx, current.userId, "unit", id, current.subjectId, current.slug, slug);
    return updated;
  });
}

export async function deleteUnit(id: string, auth: AuthContext): Promise<void> {
  await db.transaction(async (tx) => {
    const unit = await requireUnit(id, auth, "write", tx);
    await unitsRepo.delete(id, tx);
    await routeAliasesRepo.deleteForNodes(unit.userId, [id], tx);
  });
}

async function assertUnitInSubject(
  unitId: string,
  subjectId: string,
  auth: AuthContext,
  executor: DbExecutor
): Promise<void> {
  const unit = await requireUnit(unitId, auth, "write", executor);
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
  return withSlugTransaction(async (tx) => {
    await lockSlugScope(tx, auth.userId, "lesson", subjectId);
    const subject = await requireSubject(subjectId, auth, "write", tx);
    if (input.unitId) await assertUnitInSubject(input.unitId, subject.id, auth, tx);
    const siblings = await lessonsRepo.listByParent(subject.id, tx);
    const slug = await nextSlug(tx, subject.userId, "lesson", subject.id, input.title, siblings);
    return lessonsRepo.insert(
      {
        id: newId(),
        userId: subject.userId,
        subjectId: subject.id,
        unitId: input.unitId ?? null,
        title: input.title,
        slug,
        position: await lessonsRepo.nextPosition(subject.id, tx),
      },
      tx
    );
  });
}

export async function updateLesson(
  id: string,
  input: { title?: string; status?: "not_started" | "in_progress" | "done" | "revise"; unitId?: string | null },
  auth: AuthContext
) {
  return withSlugTransaction(async (tx) => {
    const initial = await requireLesson(id, auth, "write", tx);
    await lockSlugScope(tx, initial.userId, "lesson", initial.subjectId);
    const lesson = await requireLesson(id, auth, "write", tx);
    if (input.unitId) await assertUnitInSubject(input.unitId, lesson.subjectId, auth, tx);
    const title = input.title ?? lesson.title;
    const siblings = title === lesson.title ? [] : await lessonsRepo.listByParent(lesson.subjectId, tx);
    const slug =
      title === lesson.title
        ? lesson.slug
        : await nextSlug(tx, lesson.userId, "lesson", lesson.subjectId, title, siblings, id);
    const updated = await lessonsRepo.update(id, { ...input, slug }, tx);
    await saveOldSlug(tx, lesson.userId, "lesson", id, lesson.subjectId, lesson.slug, slug);
    return updated;
  });
}

const deleters: Record<NodeLevel, (id: string, executor?: DbExecutor) => Promise<void>> = {
  course: coursesRepo.delete,
  year: yearsRepo.delete,
  semester: semestersRepo.delete,
  subject: subjectsRepo.delete,
  lesson: lessonsRepo.delete,
};

export async function deleteNode(level: NodeLevel, id: string, auth: AuthContext): Promise<void> {
  let resourceIds: string[];
  let assetIds: string[];

  await db.transaction(async (tx) => {
    const node = await requireNode(level, id, auth, "write", tx);

    const subtree = await subtreeIds(level, id, tx);
    resourceIds = await resourceIdsWithFiles(subtree.semesterIds, subtree.subjectIds);
    const noteIds = (await notesRepo.findForScopes(subtree)).map((n) => n.id);
    assetIds = await assetsRepo.idsForNotes(noteIds);

    await deleters[level](id, tx);
    await routeAliasesRepo.deleteForNodes(node.userId, [
      id,
      ...subtree.yearIds,
      ...subtree.semesterIds,
      ...subtree.subjectIds,
      ...subtree.unitIds,
      ...subtree.lessonIds,
    ], tx);
  });

  await deleteFilesQuietly(
    [
      { publicIds: resourceIds!.map(resourcePdfId), resourceType: "raw" },
      { publicIds: assetIds!.map(assetImageId), resourceType: "image" },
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
  slug: string;
}

export async function getPath(level: NodeLevel, id: string, auth: AuthContext): Promise<PathSegment[]> {
  const row = requireRow(await findPathRow(level, id), auth, "read", level);
  const path: PathSegment[] = [
    { level: "course", id: row.courseId, label: `${row.course} · ${row.exam}`, slug: row.courseSlug },
  ];
  if (row.yearId && row.yearLabel && row.yearSlug) path.push({ level: "year", id: row.yearId, label: row.yearLabel, slug: row.yearSlug });
  if (row.semesterId && row.semesterLabel && row.semesterSlug) path.push({ level: "semester", id: row.semesterId, label: row.semesterLabel, slug: row.semesterSlug });
  if (row.subjectId && row.subjectName && row.subjectSlug) path.push({ level: "subject", id: row.subjectId, label: row.subjectName, slug: row.subjectSlug });
  if (row.unitId && row.unitTitle && row.unitSlug) path.push({ level: "unit", id: row.unitId, label: row.unitTitle, slug: row.unitSlug });
  if (row.lessonId && row.lessonTitle && row.lessonSlug) path.push({ level: "lesson", id: row.lessonId, label: row.lessonTitle, slug: row.lessonSlug });
  return path;
}

async function resolveChild<T extends { id: string; slug: string }>(
  level: HierarchySlugLevel,
  parentId: string,
  slug: string,
  rows: T[],
  ownerId: string
): Promise<T | null> {
  const current = rows.find((row) => row.slug === slug);
  if (current) return current;
  const aliasId = await routeAliasesRepo.find(ownerId, level, parentId, slug);
  return aliasId ? rows.find((row) => row.id === aliasId) ?? null : null;
}

async function resolveUnderCourse(
  course: { id: string; userId: string },
  segments: string[]
): Promise<{ level: NodeLevel; id: string } | null> {
  if (!segments.length) return { level: "course", id: course.id };

  let index = 0;
  const take = (marker: string) => {
    if (segments[index] !== marker || !segments[index + 1]) return null;
    const slug = segments[index + 1];
    index += 2;
    return slug;
  };

  const yearSlug = take("years");
  if (!yearSlug) return null;
  const yearRows = await yearsRepo.listByParent(course.id);
  const year = await resolveChild("year", course.id, yearSlug, yearRows, course.userId);
  if (!year) return null;
  if (index === segments.length) return { level: "year", id: year.id };

  const semesterSlug = take("semesters");
  if (!semesterSlug) return null;
  const semesterRows = await semestersRepo.listByParent(year.id);
  const semester = await resolveChild("semester", year.id, semesterSlug, semesterRows, course.userId);
  if (!semester) return null;
  if (index === segments.length) return { level: "semester", id: semester.id };

  const subjectSlug = take("subjects");
  if (!subjectSlug) return null;
  const subjectRows = await subjectsRepo.listByParent(semester.id);
  const subject = await resolveChild("subject", semester.id, subjectSlug, subjectRows, course.userId);
  if (!subject) return null;
  if (index === segments.length) return { level: "subject", id: subject.id };

  let unitId: string | null = null;
  if (segments[index] === "units") {
    const unitSlug = take("units");
    if (!unitSlug) return null;
    const unitRows = await unitsRepo.listByParent(subject.id);
    const unit = await resolveChild("unit", subject.id, unitSlug, unitRows, course.userId);
    if (!unit) return null;
    unitId = unit.id;
  }

  const lessonSlug = take("lessons");
  if (!lessonSlug || index !== segments.length) return null;
  const lessonRows = (await lessonsRepo.listByParent(subject.id)).filter((lesson) => lesson.unitId === unitId);
  const lesson = await resolveChild("lesson", subject.id, lessonSlug, lessonRows, course.userId);
  return lesson ? { level: "lesson", id: lesson.id } : null;
}

export async function resolveHierarchyRoute(
  courseSlug: string,
  segments: string[],
  auth: AuthContext
): Promise<{ level: NodeLevel; id: string } | null> {
  const ownCourses = await coursesRepo.listByUser(auth.userId);
  const ownCourse = await resolveChild("course", ROOT_ROUTE_PARENT, courseSlug, ownCourses, auth.userId);
  if (ownCourse) {
    const resolved = await resolveUnderCourse(ownCourse, segments);
    if (resolved) return resolved;
  }
  if (auth.role !== "admin") return null;

  const candidates = await coursesRepo.listRouteCandidates(courseSlug);
  let otherResolution: { level: NodeLevel; id: string } | null = null;
  for (const candidate of candidates) {
    if (candidate.id === ownCourse?.id) continue;
    const resolved = await resolveUnderCourse(candidate, segments);
    if (!resolved) continue;
    if (otherResolution) return null;
    otherResolution = resolved;
  }
  return otherResolution;
}
