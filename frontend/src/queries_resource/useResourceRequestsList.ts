import type { UseQueryOptions } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import type { ResourceRequestListResponse, ResourceRequestListParams } from "../api/apiClient";
import { resourceRequestApi } from "../api/apiClient";

export interface UseResourceRequestsListOptions extends Omit<UseQueryOptions<ResourceRequestListResponse, Error, ResourceRequestListResponse, readonly unknown[]>, "queryKey" | "queryFn"> {
  params?: ResourceRequestListParams;
}

/**
 * Hook to fetch resource requests with pagination, search, and filters.
 * Uses TanStack Query for caching, refetching on window focus, and automatic invalidation.
 */
export const useResourceRequestsList = (options: UseResourceRequestsListOptions = {}) => {
  const {
    params = {},
    ...restOptions
  } = options;

  return useQuery<ResourceRequestListResponse, Error>({
    ...restOptions,
    queryKey: ["/resource-requests", params],
    queryFn: () => resourceRequestApi.listResourceRequests(params).then((res) => res.data),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  });
};