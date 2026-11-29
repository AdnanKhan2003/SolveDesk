import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { PaperRecord, QuestionRecord } from "@/lib/store";
import { CreatePaperInput } from "@/lib/validations/paper";
import {
  QuestionStatus,
  CreateQuestionInput,
} from "@/lib/validations/question";

export function usePapersQuery() {
  return useQuery<PaperRecord[]>({
    queryKey: ["papers"],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<PaperRecord[]>>("/papers");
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
