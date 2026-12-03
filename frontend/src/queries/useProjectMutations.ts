import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseMutationOptions } from "@tanstack/react-query";
import { z } from "zod";

import { projectApi } from "../api/apiClient";
import type {
  ProjectFormData,
  ProjectReference,
  ProjectStatus,
} from "../api/apiClient";

export const PROJECT_STATUSES: ProjectStatus[] = [
  "ACTIVE",
  "PLANNING",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
];

const isValidDateInput = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export const projectFormSchema = z
  .object({
    name: z.string().trim().min(1, "Project name is required").max(200),
    code: z.string().trim().max(50).optional(),
    customer: z.string().trim().max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    startDate: z
      .string()
      .optional()
      .refine((value) => !value || isValidDateInput(value), "Enter a valid start date"),
    endDate: z
      .string()
      .optional()
      .refine((value) => !value || isValidDateInput(value), "Enter a valid end date"),
    status: z.enum(PROJECT_STATUSES).default("ACTIVE"),
  })
  .superRefine((data, context) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be on or after the start date",
      });
    }
  });

export type ProjectFormValues = z.infer<typeof projectFormSchema>;

const toPayload = (
  values: ProjectFormValues,
  clearEmptyValues = false,
): ProjectFormData => ({
  name: values.name,
  code: values.code || (clearEmptyValues ? null : undefined),
  customer: values.customer || (clearEmptyValues ? null : undefined),
  description: values.description || (clearEmptyValues ? null : undefined),
  startDate: values.startDate || (clearEmptyValues ? null : undefined),
  endDate: values.endDate || (clearEmptyValues ? null : undefined),
  status: values.status,
});

type CreateOptions = Omit<
  UseMutationOptions<ProjectReference, Error, ProjectFormValues>,
  "mutationFn" | "onSuccess"
> & {
  onSuccess?: UseMutationOptions<
    ProjectReference,
    Error,
    ProjectFormValues
  >["onSuccess"];
};

type UpdateVariables = { id: string; data: ProjectFormValues };

type UpdateOptions = Omit<
  UseMutationOptions<ProjectReference, Error, UpdateVariables>,
  "mutationFn" | "onSuccess"
> & {
  onSuccess?: UseMutationOptions<
    ProjectReference,
    Error,
    UpdateVariables
  >["onSuccess"];
};

export const useCreateProject = (options: CreateOptions = {}) => {
  const queryClient = useQueryClient();

  return useMutation<ProjectReference, Error, ProjectFormValues>({
    ...options,
    mutationFn: async (data) => {
      const validated = projectFormSchema.parse(data);
      const response = await projectApi.create(toPayload(validated));
      return response.data;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/projects"] }),
        queryClient.invalidateQueries({
          queryKey: ["/projects", data.id],
        }),
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
      ]);
      await options.onSuccess?.(data, variables, onMutateResult, context);
    },
  });
};

export const useUpdateProject = (options: UpdateOptions = {}) => {
  const queryClient = useQueryClient();

  return useMutation<ProjectReference, Error, UpdateVariables>({
    ...options,
    mutationFn: async ({ id, data }) => {
      const validated = projectFormSchema.parse(data);
      const response = await projectApi.update(id, toPayload(validated, true));
      return response.data;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/projects"] }),
        queryClient.invalidateQueries({
          queryKey: ["/projects", variables.id],
        }),
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
      ]);
      await options.onSuccess?.(data, variables, onMutateResult, context);
    },
  });
};
