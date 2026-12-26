import type { AuthContext } from "@/lib/auth-session";
import { NotFoundError } from "@/lib/errors";
import type { PdfAnnotationDocument } from "@/lib/validations/annotations";
import { uploadPrivateFile } from "@/lib/cloudinary";
import { resourcesRepo, type ResourceRow } from "@/repositories/resources.repository";
import { requireRow, requireSubject, type AccessMode } from "@/services/access.service";
import { assertPdf, deleteFilesQuietly, resourcePdfId, streamPrivateFile } from "@/services/files.service";

type ResourceKind = ResourceRow["kind"];

const requireResource = async (id: string, auth: AuthContext, mode: AccessMode) =>
  requireRow(await resourcesRepo.findById(id), auth, mode, "Resource");

export async function listResources(subjectId: string, auth: AuthContext) {
  await requireSubject(subjectId, auth, "read");
  return resourcesRepo.listBySubject(subjectId);
}

export const getResource = (id: string, auth: AuthContext) => requireResource(id, auth, "read");

export async function createResource(
  subjectId: string,
  input: { title: string; kind: ResourceKind; examYear?: number },
  auth: AuthContext
) {
  const subject = await requireSubject(subjectId, auth, "write");
  return resourcesRepo.insert({
    id: crypto.randomUUID(),
    userId: subject.userId,
    subjectId: subject.id,
    title: input.title,
    kind: input.kind,
    examYear: input.examYear ?? null,
  });
}

export async function updateResource(
  id: string,
  input: { title?: string; kind?: ResourceKind; examYear?: number | null; pageCount?: number },
  auth: AuthContext
) {
  await requireResource(id, auth, "write");
  return resourcesRepo.update(id, input);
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
  return resourcesRepo.update(id, { hasFile: true });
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

export async function saveResourceAnnotations(id: string, doc: PdfAnnotationDocument, auth: AuthContext) {
  await requireResource(id, auth, "write");
  await resourcesRepo.saveAnnotations(id, doc);
  return doc;
}
