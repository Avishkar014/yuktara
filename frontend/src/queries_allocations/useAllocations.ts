import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { allocationApi } from "../api/apiClient";
import type {
  Allocation,
  AllocationCandidate,
  AllocationHistoryEntry,
  AllocationListResponse,
  AllocationStatus,
  AutoAllocationRecommendation,
  AutoAllocationResult,
  ConfirmAutoAllocationPayload,
  CreateAllocationPayload,
  UpdateAllocationPayload,
} from "../api/apiClient";

export function useAllocations(params: Record<string, string | number | undefined> = {}) {
  return useQuery<AllocationListResponse, Error>({
    queryKey: ["/allocations", params],
    queryFn: () => allocationApi.list(params).then((response) => response.data),
  });
}

export function useAllocation(id: string) {
  return useQuery<Allocation & { history: AllocationHistoryEntry[]; auditLogs: unknown[] }, Error>({
    queryKey: ["/allocations", id],
    queryFn: () => allocationApi.get(id).then((response) => response.data),
    enabled: Boolean(id),
  });
}

export function useAllocationMatches(resourceRequestId: string) {
  return useQuery<{ resourceRequestId: string; candidates: AllocationCandidate[] }, Error>({
    queryKey: ["/allocations/matches", resourceRequestId],
    queryFn: () => allocationApi.matches(resourceRequestId).then((response) => response.data),
    enabled: Boolean(resourceRequestId),
    retry: (failureCount, error) => {
      const status = (error as { response?: { status?: number } })?.response?.status;
      return status !== 400 && failureCount < 2;
    },
  });
}

export function useCreateAllocation() {
  const queryClient = useQueryClient();
  return useMutation<Allocation, Error, CreateAllocationPayload>({
    mutationFn: (payload) => allocationApi.create(payload).then((response) => response.data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/allocations"] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations/matches"] });
    },
  });
}

export function useUpdateAllocation() {
  const queryClient = useQueryClient();
  return useMutation<Allocation, Error, { id: string; payload: UpdateAllocationPayload }>({
    mutationFn: ({ id, payload }) => allocationApi.update(id, payload).then((response) => response.data),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["/allocations"] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations", data.id] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations/matches"] });
      await queryClient.invalidateQueries({ queryKey: ["/resource-requests"] });
    },
  });
}

export function useUpdateAllocationStatus() {
  const queryClient = useQueryClient();
  return useMutation<Allocation, Error, { id: string; status: AllocationStatus; reason?: string }>({
    mutationFn: ({ id, status, reason }) =>
      allocationApi.updateStatus(id, status, reason).then((response) => response.data),
    onSuccess: async (data) => {
      // Matching is intentionally not refreshed here. A final confirmation can
      // fulfil the request, after which the matching API correctly returns 400.
      // Cache refreshes are best-effort and must not turn a successful server
      // mutation into a rejected client mutation.
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ["/allocations"] }),
        queryClient.invalidateQueries({ queryKey: ["/allocations", data.id] }),
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
      ]);
    },
  });
}

export function useCancelAllocation() {
  const queryClient = useQueryClient();
  return useMutation<Allocation, Error, string>({
    mutationFn: (id) => allocationApi.cancel(id).then((response) => response.data),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["/allocations"] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations", data.id] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations/matches"] });
      await queryClient.invalidateQueries({ queryKey: ["/resource-requests"] });
    },
  });
}

export function useAutoAllocationRecommendations(
  resourceRequestId: string,
  enabled = true,
) {
  return useQuery<AutoAllocationRecommendation, Error>({
    queryKey: ["/allocations/auto-recommendations", resourceRequestId],
    queryFn: () =>
      allocationApi.autoRecommendations(resourceRequestId).then((response) => response.data),
    enabled: Boolean(resourceRequestId) && enabled,
    retry: (failureCount, error) => {
      const status = (error as { response?: { status?: number } })?.response?.status;
      return status !== 400 && failureCount < 2;
    },
  });
}

export function useGenerateAutoAllocation() {
  return useMutation<AutoAllocationRecommendation, Error, string>({
    mutationFn: (resourceRequestId) =>
      allocationApi.autoRecommendations(resourceRequestId).then((response) => response.data),
  });
}

export function useConfirmAutoAllocation() {
  const queryClient = useQueryClient();
  return useMutation<
    AutoAllocationResult,
    Error,
    { resourceRequestId: string; payload: ConfirmAutoAllocationPayload }
  >({
    mutationFn: ({ resourceRequestId, payload }) =>
      allocationApi
        .confirmAutoAllocation(resourceRequestId, payload)
        .then((response) => response.data),
    onSuccess: async () => {
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ["/allocations"] }),
        queryClient.invalidateQueries({ queryKey: ["/allocations/matches"] }),
        queryClient.invalidateQueries({ queryKey: ["/allocations/auto-recommendations"] }),
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
      ]);
    },
  });
}
