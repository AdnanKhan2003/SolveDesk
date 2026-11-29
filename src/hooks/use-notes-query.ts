import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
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
      const res: any = await apiClient.get(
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
      const res: any = await apiClient.get(`/notes?paperId=${paperId}`);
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
      const res: any = await apiClient.post("/notes", input);
      return res.data as NoteRecord;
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
      const res: any = await apiClient.post("/notes", input);
      return res.data as NoteRecord;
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
      const res: any = await apiClient.get(`/formulas?paperId=${paperId}`);
      return res.data || [];
    },
    enabled: !!paperId && enabled,
  });
}

/**
 * Pins a new LaTeX formula to the formula sheet
 */
export function useSaveFormulaMutation(paperId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveFormulaInput) => {
      const res: any = await apiClient.post("/formulas", input);
      return res.data as FormulaRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulas", paperId] });
    },
  });
}

/**
 * Deletes a formula from the formula sheet
 */
export function useDeleteFormulaMutation(paperId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res: any = await apiClient.delete(`/formulas?id=${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulas", paperId] });
    },
  });
}
