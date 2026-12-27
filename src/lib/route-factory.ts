import { NextRequest } from "next/server";
import type { ZodSchema } from "zod";
import { apiResponse } from "@/lib/api-response";
import { validateJsonBody, validatePathParams, validateQueryParams } from "@/lib/api-validator";
import { withAuth, type AuthContext } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { idParamSchema } from "@/lib/validations/hierarchy";
import { CREATED, OK } from "@/constants/http";

type IdParams = { id: string };

interface ItemOptions<TUpdate> {
  bucket: string;
  label: string;
  get: (id: string, auth: AuthContext) => Promise<unknown>;
  update?: { schema: ZodSchema<TUpdate>; run: (id: string, input: TUpdate, auth: AuthContext) => Promise<unknown> };
  remove?: (id: string, auth: AuthContext) => Promise<void>;
}

export function itemRoutes<TUpdate>(opts: ItemOptions<TUpdate>) {
  const GET = withErrorHandling<IdParams>(
    withAuth<IdParams>(async (_req: NextRequest, { params, auth }) => {
      const p = validatePathParams(await params, idParamSchema);
      if (!p.success) return p.errorResponse;
      return apiResponse(await opts.get(p.data.id, auth), { status: OK, message: `${opts.label} found` });
    }, { rateLimit: { bucket: `${opts.bucket}:GET`, limit: 200 } })
  );

  const update = opts.update;
  const PATCH = update
    ? withErrorHandling<IdParams>(
        withAuth<IdParams>(async (req: NextRequest, { params, auth }) => {
          const p = validatePathParams(await params, idParamSchema);
          if (!p.success) return p.errorResponse;
          const body = await validateJsonBody(req, update.schema);
          if (!body.success) return body.errorResponse;
          const updated = await update.run(p.data.id, body.data, auth);
          return apiResponse(updated, { status: OK, message: `${opts.label} updated` });
        }, { rateLimit: { bucket: `${opts.bucket}:PATCH`, limit: 120 } })
      )
    : undefined;

  const remove = opts.remove;
  const DELETE = remove
    ? withErrorHandling<IdParams>(
        withAuth<IdParams>(async (_req: NextRequest, { params, auth }) => {
          const p = validatePathParams(await params, idParamSchema);
          if (!p.success) return p.errorResponse;
          await remove(p.data.id, auth);
          return apiResponse({ id: p.data.id }, { status: OK, message: `${opts.label} deleted` });
        }, { rateLimit: { bucket: `${opts.bucket}:DELETE`, limit: 60 } })
      )
    : undefined;

  return { GET, PATCH, DELETE };
}

interface ChildrenOptions<TCreate> {
  bucket: string;
  label: string;
  list: (parentId: string, auth: AuthContext) => Promise<unknown>;
  create: { schema: ZodSchema<TCreate>; run: (parentId: string, input: TCreate, auth: AuthContext) => Promise<unknown> };
}

export function childrenRoutes<TCreate>(opts: ChildrenOptions<TCreate>) {
  const GET = withErrorHandling<IdParams>(
    withAuth<IdParams>(async (_req: NextRequest, { params, auth }) => {
      const p = validatePathParams(await params, idParamSchema);
      if (!p.success) return p.errorResponse;
      return apiResponse(await opts.list(p.data.id, auth), { status: OK, message: `${opts.label} retrieved` });
    }, { rateLimit: { bucket: `${opts.bucket}:GET`, limit: 200 } })
  );

  const POST = withErrorHandling<IdParams>(
    withAuth<IdParams>(async (req: NextRequest, { params, auth }) => {
      const p = validatePathParams(await params, idParamSchema);
      if (!p.success) return p.errorResponse;
      const body = await validateJsonBody(req, opts.create.schema);
      if (!body.success) return body.errorResponse;
      const created = await opts.create.run(p.data.id, body.data, auth);
      return apiResponse(created, { status: CREATED, message: `${opts.label} created` });
    }, { rateLimit: { bucket: `${opts.bucket}:POST`, limit: 60 } })
  );

  return { GET, POST };
}

export function queryRoute<TQuery>(opts: {
  bucket: string;
  label: string;
  schema: ZodSchema<TQuery>;
  limit?: number;
  run: (query: TQuery, auth: AuthContext) => Promise<unknown>;
}) {
  return withErrorHandling(
    withAuth(async (req: NextRequest, { auth }) => {
      const q = validateQueryParams(req, opts.schema);
      if (!q.success) return q.errorResponse;
      return apiResponse(await opts.run(q.data, auth), { status: OK, message: `${opts.label} retrieved` });
    }, { rateLimit: { bucket: opts.bucket, limit: opts.limit ?? 200 } })
  );
}

export function bodyRoute<TBody>(opts: {
  bucket: string;
  label: string;
  schema: ZodSchema<TBody>;
  status?: number;
  limit?: number;
  run: (body: TBody, auth: AuthContext) => Promise<unknown>;
}) {
  return withErrorHandling(
    withAuth(async (req: NextRequest, { auth }) => {
      const body = await validateJsonBody(req, opts.schema);
      if (!body.success) return body.errorResponse;
      return apiResponse(await opts.run(body.data, auth), { status: opts.status ?? OK, message: opts.label });
    }, { rateLimit: { bucket: opts.bucket, limit: opts.limit ?? 60 } })
  );
}
