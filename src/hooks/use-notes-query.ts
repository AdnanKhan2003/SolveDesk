import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { NoteRecord, FormulaRecord } from "@/lib/store";
import {
  SaveNoteInput,
  SaveLmrInput,
  SaveFormulaInput,
} from "@/lib/validations/note";

/**
 * Fetches solution and LMR notes for a single question
 */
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

/**
 * Fetches all notes for an entire paper (used in Revision Cheat Sheet)
 */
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

/**
 * Saves or updates solution markdown notes
 */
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

/**
 * Saves or updates LMR (Last Minute Revision) takeaway notes
 */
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

/**
 * Fetches all pinned formulas for a paper
 */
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

/**
 * Fetches all formulas for a subject (direct subject formulas + linked paper formulas)
 */
export function useSubjectFormulasQuery(subjectId: string, enabled = true) {
  return useQuery<FormulaRecord[]>({
    queryKey: ["formulas", "subject", subjectId],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<FormulaRecord[]>>(
        `/formulas?subjectId=${subjectId}`
      );
      return res.data || [];
    },
    enabled: !!subjectId && enabled,
  });
}

/**
 * Pins a new LaTeX formula to a paper or subject formula sheet
 */
export function useSaveFormulaMutation(scopeKey: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveFormulaInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<FormulaRecord>>("/formulas", input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulas", scopeKey] });
      queryClient.invalidateQueries({ queryKey: ["formulas", "subject", scopeKey] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    },
  });
}

/**
 * Deletes a formula from the formula sheet
 */
export function useDeleteFormulaMutation(scopeKey: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete<unknown, ApiResponseEnvelope<{ id: string }>>(`/formulas?id=${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulas", scopeKey] });
      queryClient.invalidateQueries({ queryKey: ["formulas", "subject", scopeKey] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    },
  });
}
