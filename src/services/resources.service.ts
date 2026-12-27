import type { AuthContext } from "@/lib/auth-session";
import { CONFLICT } from "@/constants/http";
import { HttpError, NotFoundError } from "@/lib/errors";
import { closestFirst } from "@/lib/topic-resources";
import type { PdfAnnotationDocument } from "@/lib/validations/annotations";
import type { ResourceLinkInput } from "@/lib/validations/hierarchy";
import { uploadPrivateFile } from "@/lib/cloudinary";
import { resourcesRepo, type ResourceHome, type ResourceRow } from "@/repositories/resources.repository";
import {
  requireLesson,
  requireRow,
  requireSemester,
  requireSubject,
  type AccessMode,
} from "@/services/access.service";
import { assertPdf, deleteFilesQuietly, resourcePdfId, streamPrivateFile } from "@/services/files.service";

type ResourceKind = ResourceRow["kind"];

const requireResource = async (id: string, auth: AuthContext, mode: AccessMode) =>
  requireRow(await resourcesRepo.findById(id), auth, mode, "Resource");

const requireWithLinks = async (id: string, auth: AuthContext) =>
  requireRow(await resourcesRepo.findWithLinks(id), auth, "read", "Resource");

interface ResourceInput {
  title: string;
  kind: ResourceKind;
  examYear?: number;
  links?: ResourceLinkInput[];
}

async function assertTargets(home: ResourceHome, links: ResourceLinkInput[]): Promise<void> {
  if (links.length === 0) return;
  const allowed = await resourcesRepo.allowedTargets(home);
  if (links.some((l) => !allowed.has(`${l.scope}:${l.scopeId}`))) {
    throw new NotFoundError("Linked place not found");
  }
}

async function createInHome(home: ResourceHome, userId: string, input: ResourceInput, auth: AuthContext) {
  if (input.links) await assertTargets(home, input.links);
  const id = crypto.randomUUID();
  await resourcesRepo.insert(
    {
      id,
      userId,
      subjectId: home.scope === "subject" ? home.id : null,
      semesterId: home.scope === "semester" ? home.id : null,
      title: input.title,
      kind: input.kind,
      examYear: input.examYear ?? null,
    },
    input.links ?? [{ scope: home.scope, scopeId: home.id }]
  );
  return requireWithLinks(id, auth);
}

export async function listResources(subjectId: string, auth: AuthContext) {
  await requireSubject(subjectId, auth, "read");
  return resourcesRepo.listByHome({ scope: "subject", id: subjectId });
}

export async function listSemesterResources(semesterId: string, auth: AuthContext) {
  await requireSemester(semesterId, auth, "read");
  return resourcesRepo.listByHome({ scope: "semester", id: semesterId });
}

export async function listLessonResources(lessonId: string, auth: AuthContext) {
  const lesson = await requireLesson(lessonId, auth, "read");
  const { semesterId } = await requireSubject(lesson.subjectId, auth, "read");
  return closestFirst(await resourcesRepo.listForLesson({ ...lesson, semesterId }));
}

export const getResource = requireWithLinks;

export async function createResource(subjectId: string, input: ResourceInput, auth: AuthContext) {
  const subject = await requireSubject(subjectId, auth, "write");
  return createInHome({ scope: "subject", id: subject.id }, subject.userId, input, auth);
}

export async function createSemesterResource(semesterId: string, input: ResourceInput, auth: AuthContext) {
  const semester = await requireSemester(semesterId, auth, "write");
  return createInHome({ scope: "semester", id: semester.id }, semester.userId, input, auth);
}

export async function setResourceLinks(id: string, links: ResourceLinkInput[], auth: AuthContext) {
  const resource = await requireResource(id, auth, "write");
  // resources_one_home guarantees one of the two
  const home: ResourceHome = resource.subjectId
    ? { scope: "subject", id: resource.subjectId }
    : { scope: "semester", id: resource.semesterId as string };
  await assertTargets(home, links);
  await resourcesRepo.replaceLinks(resource, links);
  return requireWithLinks(id, auth);
}

export async function updateResource(
  id: string,
  input: { title?: string; kind?: ResourceKind; examYear?: number | null; pageCount?: number },
  auth: AuthContext
) {
  await requireResource(id, auth, "write");
  await resourcesRepo.update(id, input);
  return requireWithLinks(id, auth);
}

export async function deleteResource(id: string, auth: AuthContext): Promise<void> {
  const resource = await requireResource(id, auth, "write");
  await resourcesRepo.delete(id);
  if (resource.hasFile) {
    await deleteFilesQuietly([{ publicIds: [resourcePdfId(id)], resourceType: "raw" }], { resourceId: id });
  }
}

export async function uploadResourcePdf(id: string, bytes: Buffer, auth: AuthContext) {
  await requireResource(id, auth, "write");
  assertPdf(bytes);
  await uploadPrivateFile(bytes, resourcePdfId(id), "raw");
  await resourcesRepo.markFileUploaded(id);
  return requireWithLinks(id, auth);
}

export async function streamResourcePdf(id: string, auth: AuthContext): Promise<Response> {
  const resource = await requireResource(id, auth, "read");
  if (!resource.hasFile) throw new NotFoundError("No PDF has been uploaded for this resource");
  return streamPrivateFile(
    resourcePdfId(id),
    "raw",
    "",
    { "Content-Type": "application/pdf", "Cache-Control": "private, no-store" },
    "No PDF has been uploaded for this resource"
  );
}

const EMPTY_ANNOTATIONS: PdfAnnotationDocument = { version: 1, items: [] };

export async function getResourceAnnotations(id: string, auth: AuthContext): Promise<PdfAnnotationDocument> {
  await requireResource(id, auth, "read");
  return (await resourcesRepo.findAnnotations(id)) ?? EMPTY_ANNOTATIONS;
}

export async function saveResourceAnnotations(
  id: string,
  input: { fileVersion: number; document: PdfAnnotationDocument },
  auth: AuthContext
) {
  await requireResource(id, auth, "write");
  if (!(await resourcesRepo.saveAnnotations(id, input.document, input.fileVersion))) {
    throw new HttpError(CONFLICT, "This PDF was replaced, so your latest annotations were not saved. Reload the page to open the new file.");
  }
  return input.document;
}
