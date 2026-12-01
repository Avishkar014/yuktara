import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { allocationApi } from "../api/apiClient";
import type {
  Allocation,
  AllocationCandidate,
  AllocationHistoryEntry,
  AllocationListResponse,
  AllocationStatus,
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
    },
  });
}

export function useUpdateAllocationStatus() {
  const queryClient = useQueryClient();
  return useMutation<Allocation, Error, { id: string; status: AllocationStatus; reason?: string }>({
    mutationFn: ({ id, status, reason }) =>
      allocationApi.updateStatus(id, status, reason).then((response) => response.data),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["/allocations"] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations", data.id] });
      await queryClient.invalidateQueries({ queryKey: ["/allocations/matches"] });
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
    },
  });
}
