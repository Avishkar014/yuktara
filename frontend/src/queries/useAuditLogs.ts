import { useQuery } from "@tanstack/react-query";
import {
  auditApi,
  type AuditEvent,
  type AuditListParams,
  type AuditListResponse,
} from "../api/apiClient";

export function useAuditLogs(params: AuditListParams, enabled = true) {
  return useQuery<AuditListResponse, Error>({
    queryKey: ["/audit-logs", params],
    queryFn: () => auditApi.list(params).then((response) => response.data),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useAuditEvent(id: string | null) {
  return useQuery<AuditEvent, Error>({
    queryKey: ["/audit-logs", "detail", id],
    queryFn: () => auditApi.get(id!).then((response) => response.data),
    enabled: Boolean(id),
  });
}
