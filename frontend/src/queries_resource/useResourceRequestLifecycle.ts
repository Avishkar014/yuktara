import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  resourceRequestApi,
  type ResourceRequest,
  type ResourceRequestExpirySweepResult,
  type UpdateResourceRequestInterviewPayload,
} from "../api/apiClient";

export const useUpdateResourceRequestInterview = (requestId: string) => {
  const queryClient = useQueryClient();
  return useMutation<
    ResourceRequest,
    Error,
    UpdateResourceRequestInterviewPayload
  >({
    mutationFn: async (payload) => {
      const response = await resourceRequestApi.updateInterview(
        requestId,
        payload,
      );
      return response.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests", requestId],
        }),
      ]);
    },
  });
};

export const useExpireOverdueResourceRequests = () => {
  const queryClient = useQueryClient();
  return useMutation<ResourceRequestExpirySweepResult, Error, void>({
    mutationFn: async () => {
      const response = await resourceRequestApi.expireOverdueRequests();
      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/resource-requests"] });
    },
  });
};
