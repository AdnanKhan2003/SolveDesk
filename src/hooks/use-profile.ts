import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { useSession } from "@/lib/auth-client";
import type { UserProfileRecord } from "@/lib/api-types";

export interface UpdateProfileInput {
  name: string;
  targetExam?: string;
  targetScore?: string;
}

export function useProfileQuery() {
  return useQuery<UserProfileRecord>({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<UserProfileRecord>>("/user/profile");
      return res.data;
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const { refetch: refetchSession } = useSession();

  return useMutation({
    mutationFn: async (input: UpdateProfileInput) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<UserProfileRecord>>(
        "/user/profile",
        input
      );
      return res.data;
    },
    meta: { success: "Profile saved" },
    onSuccess: (profile) => {
      queryClient.setQueryData(["profile"], profile);
      refetchSession();
    },
  });
}
