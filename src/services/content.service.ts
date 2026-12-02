import type { AuthContext } from "@/lib/auth-session";
import { uploadPrivateFile } from "@/lib/cloudinary";
import type { FormulaScope, NoteKind, NoteScope } from "@/lib/validations/hierarchy";
import { assetsRepo, formulasRepo, notesRepo, type NoteRow } from "@/repositories/content.repository";
import { resourcesRepo } from "@/repositories/resources.repository";
import { requireRow, requireScope } from "@/services/access.service";
import {
  assertPng,
  assetImageId,
  assetPath,
  deleteFilesQuietly,
  streamPrivateFile,
} from "@/services/files.service";

export interface NoteDoc {
  id: string | null;
  scope: NoteScope;
  scopeId: string;
  kind: NoteKind;
  bodyMarkdown: string;
  updatedAt: Date | null;
}

const toDoc = (scope: NoteScope, scopeId: string, kind: NoteKind, row: NoteRow | null): NoteDoc => ({
  id: row?.id ?? null,
  scope,
  scopeId,
  kind,
  bodyMarkdown: row?.bodyMarkdown ?? "",
  updatedAt: row?.updatedAt ?? null,
});

export async function getNote(scope: NoteScope, scopeId: string, kind: NoteKind, auth: AuthContext) {
  await requireScope(scope, scopeId, auth, "read");
  return toDoc(scope, scopeId, kind, await notesRepo.find(scope, scopeId, kind));
}

export async function saveNote(
  scope: NoteScope,
  scopeId: string,
  kind: NoteKind,
  bodyMarkdown: string,
  auth: AuthContext
) {
  const owner = await requireScope(scope, scopeId, auth, "write");
  const row = await notesRepo.upsert(scope, scopeId, kind, owner.userId, bodyMarkdown);
  await removeUnreferencedAssets(row);
  return toDoc(scope, scopeId, kind, row);
}

// a fresh upload may not be in the markdown yet, so only older unreferenced images are removed
const ASSET_GRACE_MS = 10 * 60 * 1000;

async function removeUnreferencedAssets(note: NoteRow): Promise<void> {
  const cutoff = Date.now() - ASSET_GRACE_MS;
  const unused = (await assetsRepo.listForNote(note.id))
    .filter((a) => a.createdAt.getTime() < cutoff && !note.bodyMarkdown.includes(assetPath(a.id)))
    .map((a) => a.id);
  if (!unused.length) return;
  for (const id of unused) await assetsRepo.delete(id);
  await deleteFilesQuietly([{ publicIds: unused.map(assetImageId), resourceType: "image" }], { noteId: note.id });
}

export async function listFormulas(scope: FormulaScope, scopeId: string, auth: AuthContext) {
  await requireScope(scope, scopeId, auth, "read");
  return formulasRepo.list(scope, scopeId);
}

export async function createFormula(
  input: { scope: FormulaScope; scopeId: string; title: string; latex: string; description: string },
  auth: AuthContext
) {
  const owner = await requireScope(input.scope, input.scopeId, auth, "write");
  return formulasRepo.insert(input.scope, input.scopeId, {
    userId: owner.userId,
    title: input.title,
    latex: input.latex,
    description: input.description,
  });
}

export async function updateFormula(
  id: string,
  input: { title?: string; latex?: string; description?: string },
  auth: AuthContext
) {
  requireRow(await formulasRepo.findById(id), auth, "write", "Formula");
  return formulasRepo.update(id, input);
}

export async function deleteFormula(id: string, auth: AuthContext): Promise<void> {
  requireRow(await formulasRepo.findById(id), auth, "write", "Formula");
  await formulasRepo.delete(id);
}

export async function createAsset(
  meta: {
    scope: NoteScope;
    scopeId: string;
    kind: NoteKind;
    resourceId?: string;
    page?: number;
    rect?: { x: number; y: number; width: number; height: number };
  },
  bytes: Buffer,
  auth: AuthContext
) {
  const owner = await requireScope(meta.scope, meta.scopeId, auth, "write");
  if (meta.resourceId) {
    requireRow(await resourcesRepo.findById(meta.resourceId), auth, "write", "Resource");
  }
  const { width, height } = assertPng(bytes);
  const note = await notesRepo.ensure(meta.scope, meta.scopeId, meta.kind, owner.userId);

  const id = crypto.randomUUID();
  await uploadPrivateFile(bytes, assetImageId(id), "image");
  try {
    const asset = await assetsRepo.insert({
      id,
      userId: owner.userId,
      noteId: note.id,
      source: meta.resourceId ? "snip" : "upload",
      resourceId: meta.resourceId ?? null,
      page: meta.page ?? null,
      rect: meta.rect ?? null,
      width,
      height,
    });
    return { ...asset, url: assetPath(id) };
  } catch (error) {
    await deleteFilesQuietly([{ publicIds: [assetImageId(id)], resourceType: "image" }], { assetId: id });
    throw error;
  }
}

export async function streamAsset(id: string, auth: AuthContext): Promise<Response> {
  requireRow(await assetsRepo.findById(id), auth, "read", "Image");
  return streamPrivateFile(
    assetImageId(id),
    "image",
    "png",
    { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400" },
    "Image not found"
  );
}

export async function deleteAsset(id: string, auth: AuthContext): Promise<void> {
  requireRow(await assetsRepo.findById(id), auth, "write", "Image");
  await assetsRepo.delete(id);
  await deleteFilesQuietly([{ publicIds: [assetImageId(id)], resourceType: "image" }], { assetId: id });
}
