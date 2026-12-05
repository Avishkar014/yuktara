import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  resourceRequestApi,
  type ResourceRequestShortlistEntry,
} from "../api/apiClient";

export const shortlistQueryKey = (requestId: string) =>
  ["/resource-requests", requestId, "shortlist"] as const;

export function useResourceRequestShortlist(
  requestId: string,
  enabled = true,
) {
  return useQuery<ResourceRequestShortlistEntry[], Error>({
    queryKey: shortlistQueryKey(requestId),
    queryFn: () =>
      resourceRequestApi.listShortlist(requestId).then((response) => response.data),
    enabled: Boolean(requestId) && enabled,
  });
}

export function useAddShortlistCandidate() {
  const queryClient = useQueryClient();
  return useMutation<
    ResourceRequestShortlistEntry,
    Error,
    { requestId: string; employeeId: string; notes?: string }
  >({
    mutationFn: ({ requestId, employeeId, notes }) =>
      resourceRequestApi
        .addShortlistCandidate(requestId, { employeeId, notes })
        .then((response) => response.data),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: shortlistQueryKey(variables.requestId),
      });
    },
  });
}

export function useUpdateShortlistNotes() {
  const queryClient = useQueryClient();
  return useMutation<
    ResourceRequestShortlistEntry,
    Error,
    { requestId: string; employeeId: string; notes?: string }
  >({
    mutationFn: ({ requestId, employeeId, notes }) =>
      resourceRequestApi
        .updateShortlistNotes(requestId, employeeId, notes)
        .then((response) => response.data),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: shortlistQueryKey(variables.requestId),
      });
    },
  });
}

export function useRemoveShortlistCandidate() {
  const queryClient = useQueryClient();
  return useMutation<
    { success: boolean },
    Error,
    { requestId: string; employeeId: string }
  >({
    mutationFn: ({ requestId, employeeId }) =>
      resourceRequestApi
        .removeShortlistCandidate(requestId, employeeId)
        .then((response) => response.data),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: shortlistQueryKey(variables.requestId),
      });
    },
  });
}
