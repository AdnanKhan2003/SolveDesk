import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { PaperRecord, QuestionRecord } from "@/lib/store";
import { CreatePaperInput, UpdatePaperInput } from "@/lib/validations/paper";
import {
  QuestionStatus,
  CreateQuestionInput,
} from "@/lib/validations/question";

export interface PapersQueryFilters {
  watcherAll?: boolean;
  studentId?: string;
  search?: string;
  subject?: string;
  subjectId?: string;
}

export function usePapersQuery(filters?: PapersQueryFilters) {
  return useQuery<PaperRecord[]>({
    queryKey: ["papers", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.watcherAll !== undefined) {
        params.set("watcherAll", String(filters.watcherAll));
      }
      if (filters?.studentId) {
        params.set("studentId", filters.studentId);
      }
      if (filters?.search) {
        params.set("search", filters.search);
      }
      if (filters?.subject && filters.subject !== "All") {
        params.set("subject", filters.subject);
      }
      if (filters?.subjectId) {
        params.set("subjectId", filters.subjectId);
      }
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
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
  });
}

export function useUpdatePaperByIdMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdatePaperInput;
    }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<PaperRecord>>(
        `/papers/${id}`,
        data
      );
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["papers"] });
      queryClient.invalidateQueries({ queryKey: ["papers", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      queryClient.invalidateQueries({ queryKey: ["revision-queue"] });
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
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["revision-queue"] });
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
      questionNumber,
    }: {
      questionId: string;
      status?: QuestionStatus;
      questionNumber?: string;
    }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<QuestionRecord>>("/questions", {
        questionId,
        ...(status !== undefined ? { status } : {}),
        ...(questionNumber !== undefined ? { questionNumber } : {}),
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["questions", paperId] });
      queryClient.invalidateQueries({ queryKey: ["papers"] });
    },
  });
}
