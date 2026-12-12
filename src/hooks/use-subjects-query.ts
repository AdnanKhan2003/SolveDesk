import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { SubjectNoteRecord, SubjectRecord } from "@/lib/store";
import {
  CreateSubjectInput,
  CreateSubjectNoteInput,
  UpdateSubjectInput,
  UpdateSubjectNoteInput,
} from "@/lib/validations/subject";

export function useSubjectsQuery(courseId?: string) {
  return useQuery<SubjectRecord[]>({
    queryKey: ["subjects", courseId || "all"],
    queryFn: async () => {
      const endpoint = courseId ? `/subjects?courseId=${courseId}` : "/subjects";
      const res = await apiClient.get<unknown, ApiResponseEnvelope<SubjectRecord[]>>(endpoint);
      return res.data || [];
    },
  });
}

export function useSubjectQuery(id: string) {
  return useQuery<SubjectRecord>({
    queryKey: ["subject", id],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<SubjectRecord>>(`/subjects/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useCreateSubjectMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateSubjectInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<SubjectRecord>>("/subjects", input);
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      queryClient.invalidateQueries({ queryKey: ["subjects", variables.courseId] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
}

export function useUpdateSubjectMutation(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: UpdateSubjectInput) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<SubjectRecord>>(`/subjects/${id}`, input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subject", id] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    },
  });
}

export function useUpdateSubjectByIdMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdateSubjectInput;
    }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<SubjectRecord>>(
        `/subjects/${id}`,
        data
      );
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["subject", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    },
  });
}

export function useDeleteSubjectMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete<unknown, ApiResponseEnvelope<{ id: string }>>(`/subjects/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
}

export function useSubjectNotesQuery(subjectId: string) {
  return useQuery<SubjectNoteRecord[]>({
    queryKey: ["subject-notes", subjectId],
    queryFn: async () => {
      const res = await apiClient.get<
        unknown,
        ApiResponseEnvelope<SubjectNoteRecord[]>
      >(`/subjects/${subjectId}/notes`);
      return res.data || [];
    },
    enabled: !!subjectId,
  });
}

export function useCreateSubjectNoteMutation(subjectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateSubjectNoteInput) => {
      const res = await apiClient.post<
        unknown,
        ApiResponseEnvelope<SubjectNoteRecord>
      >(`/subjects/${subjectId}/notes`, input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subject-notes", subjectId] });
    },
  });
}

export function useUpdateSubjectNoteMutation(subjectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      noteId,
      data,
    }: {
      noteId: string;
      data: UpdateSubjectNoteInput;
    }) => {
      const res = await apiClient.patch<
        unknown,
        ApiResponseEnvelope<SubjectNoteRecord>
      >(`/subjects/${subjectId}/notes/${noteId}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subject-notes", subjectId] });
    },
  });
}

export function useDeleteSubjectNoteMutation(subjectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (noteId: string) => {
      const res = await apiClient.delete<
        unknown,
        ApiResponseEnvelope<{ id: string }>
      >(`/subjects/${subjectId}/notes/${noteId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subject-notes", subjectId] });
    },
  });
}
