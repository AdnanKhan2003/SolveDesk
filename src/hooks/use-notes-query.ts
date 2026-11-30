import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { NoteRecord, FormulaRecord } from "@/lib/store";
import {
  SaveNoteInput,
  SaveLmrInput,
  SaveFormulaInput,
} from "@/lib/validations/note";

export function useNoteQuery(questionId: string, paperId: string) {
  return useQuery<NoteRecord>({
    queryKey: ["note", questionId, paperId],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<NoteRecord>>(
        `/notes?questionId=${questionId}&paperId=${paperId}`
      );
      return res.data;
    },
    enabled: !!questionId,
  });
}

export function useNotesByPaperQuery(paperId: string, enabled: boolean = true) {
  return useQuery<NoteRecord[]>({
    queryKey: ["notes", paperId],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<NoteRecord[]>>(`/notes?paperId=${paperId}`);
      return res.data || [];
    },
    enabled: !!paperId && enabled,
  });
}

export function useSaveNoteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveNoteInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<NoteRecord>>("/notes", input);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["note", data.questionId, data.paperId],
      });
      queryClient.invalidateQueries({ queryKey: ["notes", data.paperId] });
    },
  });
}

export function useSaveLmrMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveLmrInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<NoteRecord>>("/notes", input);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["note", data.questionId, data.paperId],
      });
      queryClient.invalidateQueries({ queryKey: ["notes", data.paperId] });
    },
  });
}

export function useFormulasQuery(paperId: string, enabled: boolean = true) {
  return useQuery<FormulaRecord[]>({
    queryKey: ["formulas", paperId],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<FormulaRecord[]>>(`/formulas?paperId=${paperId}`);
      return res.data || [];
    },
    enabled: !!paperId && enabled,
  });
}

export function useSaveFormulaMutation(paperId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveFormulaInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<FormulaRecord>>("/formulas", input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulas", paperId] });
    },
  });
}

export function useDeleteFormulaMutation(paperId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete<unknown, ApiResponseEnvelope<{ id: string }>>(`/formulas?id=${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulas", paperId] });
    },
  });
}
