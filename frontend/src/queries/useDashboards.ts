import { useQuery } from "@tanstack/react-query";
import {
  analyticsApi,
  type DashboardRange,
  type EmployeeDashboardResponse,
  type WorkforceDashboardResponse,
} from "../api/apiClient";

export function useWorkforceDashboard(
  range: DashboardRange,
  enabled = true,
) {
  return useQuery<WorkforceDashboardResponse, Error>({
    queryKey: ["/analytics/workforce", range],
    queryFn: () =>
      analyticsApi.getWorkforceDashboard(range).then((response) => response.data),
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

export function useEmployeeDashboard(
  range: DashboardRange,
  enabled = true,
) {
  return useQuery<EmployeeDashboardResponse, Error>({
    queryKey: ["/analytics/employee", range],
    queryFn: () =>
      analyticsApi.getEmployeeDashboard(range).then((response) => response.data),
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}
