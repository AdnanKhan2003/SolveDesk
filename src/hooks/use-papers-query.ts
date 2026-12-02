import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { PaperRecord, QuestionRecord } from "@/lib/store";
import { CreatePaperInput } from "@/lib/validations/paper";
import {
  QuestionStatus,
  CreateQuestionInput,
} from "@/lib/validations/question";

export interface PapersQueryFilters {
  watcherAll?: boolean;
  studentId?: string;
  search?: string;
  subject?: string;
  limit?: number;
}

function papersParams(filters?: PapersQueryFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters?.watcherAll !== undefined) params.set("watcherAll", String(filters.watcherAll));
  if (filters?.studentId) params.set("studentId", filters.studentId);
  if (filters?.search) params.set("search", filters.search);
  if (filters?.subject && filters.subject !== "All") params.set("subject", filters.subject);
  if (filters?.limit) params.set("limit", String(filters.limit));
  return params;
}

export function usePapersInfiniteQuery(filters?: Omit<PapersQueryFilters, "limit">, pageSize = 50) {
  return useInfiniteQuery({
    queryKey: ["papers", "infinite", filters, pageSize],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const params = papersParams({ ...filters, limit: pageSize });
      params.set("offset", String(pageParam));
      const res = await apiClient.get<unknown, ApiResponseEnvelope<PaperRecord[]>>(`/papers?${params}`);
      return res.data || [];
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < pageSize ? undefined : allPages.length * pageSize,
    placeholderData: keepPreviousData,
  });
}

export interface PaperStats {
  paperCount: number;
  totalQuestions: number;
  solved: number;
  doubt: number;
  revision: number;
}

export function usePaperStatsQuery() {
  return useQuery<PaperStats>({
    queryKey: ["papers", "stats"],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<PaperStats>>("/papers/stats");
      return res.data;
    },
  });
}

export function usePaperSubjectsQuery(filters?: Pick<PapersQueryFilters, "watcherAll" | "studentId">) {
  return useQuery<string[]>({
    queryKey: ["papers", "subjects", filters],
    queryFn: async () => {
      const params = papersParams(filters);
      const qs = params.toString();
      const res = await apiClient.get<unknown, ApiResponseEnvelope<string[]>>(
        qs ? `/papers/subjects?${qs}` : "/papers/subjects"
      );
      return res.data || [];
    },
  });
}

export function usePapersQuery(filters?: PapersQueryFilters) {
  return useQuery<PaperRecord[]>({
    queryKey: ["papers", filters],
    queryFn: async () => {
      const params = papersParams(filters);
      const qs = params.toString();
      const endpoint = qs ? `/papers?${qs}` : "/papers";
      const res = await apiClient.get<unknown, ApiResponseEnvelope<PaperRecord[]>>(endpoint);
      return res.data || [];
    },
  });
}

export function usePaperQuery(id: string) {
  return useQuery<PaperRecord>({
    queryKey: ["papers", id],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<PaperRecord>>(`/papers/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useCreatePaperMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreatePaperInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<PaperRecord>>("/papers", input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["papers"] });
    },
  });
}

export function useDeletePaperMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete<unknown, ApiResponseEnvelope<{ id: string }>>(`/papers/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["papers"] });
    },
  });
}

export function useQuestionsQuery(paperId: string) {
  return useQuery<QuestionRecord[]>({
    queryKey: ["questions", paperId],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<QuestionRecord[]>>(`/questions?paperId=${paperId}`);
      return res.data || [];
    },
    enabled: !!paperId,
  });
}

export function useCreateQuestionMutation(paperId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateQuestionInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<QuestionRecord>>("/questions", input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["questions", paperId] });
      queryClient.invalidateQueries({ queryKey: ["papers"] });
    },
  });
}

export function useUpdateQuestionStatusMutation(paperId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      questionId,
      status,
    }: {
      questionId: string;
      status: QuestionStatus;
    }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<QuestionRecord>>("/questions", {
        questionId,
        status,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["questions", paperId] });
      queryClient.invalidateQueries({ queryKey: ["papers"] });
    },
  });
}
