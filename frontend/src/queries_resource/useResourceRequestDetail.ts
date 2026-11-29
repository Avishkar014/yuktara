
import { useQuery } from "@tanstack/react-query";
import type { UseQueryOptions } from "@tanstack/react-query";

import { resourceRequestApi } from "../api/apiClient";
import type { ResourceRequest } from "../api/apiClient";

type ResourceRequestDetailOptions = Omit<
  UseQueryOptions<
    ResourceRequest,
    Error,
    ResourceRequest,
    readonly unknown[]
  >,
  "queryKey" | "queryFn"
>;

export const useResourceRequestDetail = (
  id: string,
  options: ResourceRequestDetailOptions = {},
) => {
  return useQuery<ResourceRequest, Error>({
    ...options,
    queryKey: ["/resource-requests", id],
    queryFn: async () => {
      const response = await resourceRequestApi.getResourceRequest(id);
      return response.data;
    },
    enabled: !!id && (options.enabled ?? true),
    staleTime: options.staleTime ?? 3 * 60 * 1000,
  });
};
