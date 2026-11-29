
import type { UseQueryOptions } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import { employeeApi } from "../api/apiClient";
import type { Employee } from "../api/apiClient";

type EmployeeDetailOptions = Omit<
  UseQueryOptions<Employee, Error, Employee, readonly unknown[]>,
  "queryKey" | "queryFn"
>;

export const useEmployeeDetail = (
  id: string,
  options: EmployeeDetailOptions = {},
) => {
  return useQuery<Employee, Error>({
    ...options,
    queryKey: ["/employees", id],
    queryFn: async () =>
      (await employeeApi.getEmployeeById(id)).data,
    enabled: !!id && (options.enabled ?? true),
    staleTime: 3 * 60 * 1000,
  });
};
