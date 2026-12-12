import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { CourseRecord } from "@/lib/store";
import { CreateCourseInput, UpdateCourseInput } from "@/lib/validations/course";

export function useCoursesQuery(filters?: { watcherAll?: boolean }) {
  return useQuery<CourseRecord[]>({
    queryKey: ["courses", filters?.watcherAll ?? "default"],
    queryFn: async () => {
      const params =
        filters?.watcherAll !== undefined
          ? { watcherAll: String(filters.watcherAll) }
          : undefined;
      const res = await apiClient.get<unknown, ApiResponseEnvelope<CourseRecord[]>>("/courses", {
        params,
      });
      return res.data || [];
    },
  });
}

export function useCourseQuery(id: string) {
  return useQuery<CourseRecord>({
    queryKey: ["courses", id],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<CourseRecord>>(`/courses/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useCreateCourseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateCourseInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<CourseRecord>>("/courses", input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
}

export function useUpdateCourseMutation(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: UpdateCourseInput) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<CourseRecord>>(`/courses/${id}`, input);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["courses", id] });
    },
  });
}

export function useUpdateCourseByIdMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdateCourseInput;
    }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<CourseRecord>>(
        `/courses/${id}`,
        data
      );
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["courses", variables.id] });
    },
  });
}

export function useDeleteCourseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete<unknown, ApiResponseEnvelope<{ id: string }>>(`/courses/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
}
