
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseMutationOptions } from "@tanstack/react-query";

import { resourceRequestApi } from "../api/apiClient";
import type { ResourceRequest, UpdateRequestStatusPayload } from "../api/apiClient";

type StatusVariables = UpdateRequestStatusPayload;

type StatusMutationOptions = Omit<
  UseMutationOptions<ResourceRequest, Error, StatusVariables>,
  "mutationFn" | "onSuccess"
> & {
  onSuccess?: UseMutationOptions<
    ResourceRequest,
    Error,
    StatusVariables
  >["onSuccess"];
};

export const useUpdateResourceRequestStatus = (
  requestId: string,
  options: StatusMutationOptions = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<ResourceRequest, Error, StatusVariables>({
    ...options,
    mutationFn: async (payload) => {
      const response = await resourceRequestApi.updateStatus(
        requestId,
        payload,
      );
      return response.data;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests", requestId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests", requestId, "approvals"],
        }),
      ]);

      await options.onSuccess?.(
        data,
        variables,
        onMutateResult,
        context,
      );
    },
  });
};
