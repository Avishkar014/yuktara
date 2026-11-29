
import type { UseMutationOptions } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { employeeApi } from "../api/apiClient";
import type { Employee, EmployeeFormData } from "../api/apiClient";
import { z } from "zod";

const createEmployeeSchema = z.object({
  employeeNumber: z.string().min(1, "Employee number is required"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().optional(),
  title: z.string().optional(),
  workMode: z.enum(["ON_SITE", "REMOTE", "HYBRID"]),
  shift: z.enum(["MORNING", "AFTERNOON", "NIGHT"]),
  location: z.string().optional(),
  availabilityPercentage: z.number().int().min(0).max(100).default(100),
  hireDate: z.string().optional(),
  currentAllocationId: z.string().nullable().optional(),
});

const updateEmployeeSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email("Valid email is required").optional(),
  phone: z.string().optional(),
  title: z.string().optional(),
  workMode: z.enum(["ON_SITE", "REMOTE", "HYBRID"]).optional(),
  shift: z.enum(["MORNING", "AFTERNOON", "NIGHT"]).optional(),
  location: z.string().optional(),
  availabilityPercentage: z.number().int().min(0).max(100).optional(),
  hireDate: z.string().optional(),
  currentAllocationId: z.string().nullable().optional(),
});

type UpdateVariables = {
  id: string;
  data: Partial<EmployeeFormData>;
};

export const useAddEmployee = (
  options: UseMutationOptions<Employee, Error, EmployeeFormData> = {},
) => {
  return useMutation<Employee, Error, EmployeeFormData>({
    mutationFn: async (data) => {
      const validated = createEmployeeSchema.parse({
        ...data,
        hireDate: data.hireDate instanceof Date
          ? data.hireDate.toISOString()
          : data.hireDate,
      });
      return (await employeeApi.createEmployee(validated)).data;
    },
    ...options,
  });
};

export const useUpdateEmployee = (
  options: UseMutationOptions<Employee, Error, UpdateVariables> = {},
) => {
  return useMutation<Employee, Error, UpdateVariables>({
    mutationFn: async ({ id, data }) => {
      const validated = updateEmployeeSchema.parse({
        ...data,
        hireDate: data.hireDate instanceof Date
          ? data.hireDate.toISOString()
          : data.hireDate,
      });
      return (await employeeApi.updateEmployee(id, validated)).data;
    },
    ...options,
  });
};
