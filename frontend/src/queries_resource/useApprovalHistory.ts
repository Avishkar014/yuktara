import { useQuery } from "@tanstack/react-query";
import type { UseQueryOptions } from "@tanstack/react-query";
import { resourceRequestApi } from "../api/apiClient";
import type { ApprovalHistoryEntry } from "../api/apiClient";

type ApprovalHistoryOptions = Omit<
  UseQueryOptions<ApprovalHistoryEntry[], Error, ApprovalHistoryEntry[], readonly unknown[]>,
  "queryKey" | "queryFn"
>;

export const useApprovalHistory = (
  requestId: string,
  options: ApprovalHistoryOptions = {},
) =>
  useQuery<ApprovalHistoryEntry[], Error>({
    ...options,
    queryKey: ["/resource-requests", requestId, "approvals"],
    queryFn: async () => {
      const response = await resourceRequestApi.getApprovalHistory(requestId);
      return response.data;
    },
    enabled: Boolean(requestId) && (options.enabled ?? true),
    staleTime: 60 * 1000,
  });
