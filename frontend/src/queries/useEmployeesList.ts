
import type { UseQueryOptions } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import type {
  EmployeeListResponse,
  EmployeeListParams,
} from "../api/apiClient";
import { employeeApi } from "../api/apiClient";

export interface UseEmployeesListOptions
  extends Omit<
    UseQueryOptions<
      EmployeeListResponse,
      Error,
      EmployeeListResponse,
      readonly unknown[]
    >,
    "queryKey" | "queryFn"
  > {
  params?: EmployeeListParams;
}

/** Hook to fetch employees with pagination, search, and filters. */
export const useEmployeesList = (options: UseEmployeesListOptions = {}) => {
  const { params = {}, ...restOptions } = options;

  return useQuery<EmployeeListResponse, Error>({
    queryKey: ["/employees", params],
    queryFn: () => employeeApi.listEmployees(params).then((res) => res.data),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    ...restOptions,
  });
};
