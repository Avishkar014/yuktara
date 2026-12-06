
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseMutationOptions } from "@tanstack/react-query";
import { z } from "zod";

import { resourceRequestApi } from "../api/apiClient";
import type {
  ResourceRequest,
  ResourceRequestFormData,
  UpdateResourceRequestPayload,
} from "../api/apiClient";

type CreateOptions = Omit<
  UseMutationOptions<ResourceRequest, Error, ResourceRequestFormData>,
  "mutationFn" | "onSuccess"
> & {
  onSuccess?: UseMutationOptions<
    ResourceRequest,
    Error,
    ResourceRequestFormData
  >["onSuccess"];
};

type UpdateVariables = {
  id: string;
  data: UpdateResourceRequestPayload;
};

type UpdateOptions = Omit<
  UseMutationOptions<ResourceRequest, Error, UpdateVariables>,
  "mutationFn" | "onSuccess"
> & {
  onSuccess?: UseMutationOptions<
    ResourceRequest,
    Error,
    UpdateVariables
  >["onSuccess"];
};

export const resourceRequestFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().optional(),
  projectId: z.string().min(1, "Project is required"),
  headcount: z.number().int().min(1, "Headcount must be at least 1"),
  allocationPercentage: z.number().int().min(1).max(100),
  dateRangeStart: z.string().min(1, "Start date is required"),
  dateRangeEnd: z.string().optional(),
  workMode: z.enum(["ON_SITE", "REMOTE", "HYBRID"]),
  shift: z.enum(["MORNING", "AFTERNOON", "NIGHT"]),
  location: z.string().optional(),
  priority: z.number().int().min(1).max(10),
  billingStatus: z.string().optional(),
  businessJustification: z.string().optional(),
  expectedFulfillmentDate: z.string().optional(),
  experienceRange: z.string().optional(),
  mandatoryCertificationName: z.string().optional(),
  requiredDomain: z.string().trim().min(2).max(100).optional(),
  preferredDomains: z.array(z.string().trim().min(1).max(100)).max(10).default([]),
  interviewRequired: z.boolean().optional().default(false),
  status: z.enum(["DRAFT", "SUBMITTED"]),
  mandatorySkills: z.array(z.object({
    skillId: z.string().min(1, "Skill is required"),
    minimumProficiency: z.number().int().min(1).max(5),
  })).default([]),
  preferredSkills: z.array(z.object({
    skillId: z.string().min(1, "Skill is required"),
    minimumProficiency: z.number().int().min(1).max(5).optional(),
  })).default([]),
}).superRefine((data, context) => {
  if (data.dateRangeEnd && data.dateRangeEnd < data.dateRangeStart) {
    context.addIssue({
      code: "custom",
      path: ["dateRangeEnd"],
      message: "End date must be on or after the start date",
    });
  }
  if (
    data.expectedFulfillmentDate &&
    data.expectedFulfillmentDate < data.dateRangeStart
  ) {
    context.addIssue({
      code: "custom",
      path: ["expectedFulfillmentDate"],
      message: "Expected fulfilment date cannot be before the start date",
    });
  }

  const skillIds = [
    ...data.mandatorySkills.map((skill) => skill.skillId),
    ...data.preferredSkills.map((skill) => skill.skillId),
  ];
  if (new Set(skillIds).size !== skillIds.length) {
    context.addIssue({
      code: "custom",
      path: ["mandatorySkills"],
      message: "A skill cannot be listed as both mandatory and preferred",
    });
  }
});

const createResourceRequestSchema = resourceRequestFormSchema;

const updateResourceRequestSchema = z.object({
  title: z.string().trim().min(1, "Title is required").optional(),
  description: z.string().trim().optional(),
  headcount: z.number().int().min(1, "Headcount must be at least 1").optional(),
  allocationPercentage: z.number().int().min(1).max(100).optional(),
  dateRangeStart: z.string().min(1, "Start date is required").optional(),
  dateRangeEnd: z.string().optional(),
  workMode: z.enum(["ON_SITE", "REMOTE", "HYBRID"]).optional(),
  shift: z.enum(["MORNING", "AFTERNOON", "NIGHT"]).optional(),
  location: z.string().optional(),
  priority: z.number().int().min(1).max(10).optional(),
  billingStatus: z.string().optional(),
  businessJustification: z.string().optional(),
  expectedFulfillmentDate: z.string().optional(),
  experienceRange: z.string().optional(),
  mandatoryCertificationName: z.string().optional(),
  requiredDomain: z.string().trim().min(2).max(100).optional(),
  preferredDomains: z.array(z.string().trim().min(1).max(100)).max(10).optional(),
  interviewRequired: z.boolean().optional(),
}).superRefine((data, context) => {
  if (data.dateRangeStart && data.dateRangeEnd && data.dateRangeEnd < data.dateRangeStart) {
    context.addIssue({
      code: "custom",
      path: ["dateRangeEnd"],
      message: "End date must be on or after the start date",
    });
  }
  if (
    data.dateRangeStart &&
    data.expectedFulfillmentDate &&
    data.expectedFulfillmentDate < data.dateRangeStart
  ) {
    context.addIssue({
      code: "custom",
      path: ["expectedFulfillmentDate"],
      message: "Expected fulfilment date cannot be before the start date",
    });
  }
});

export const useCreateResourceRequest = (
  options: CreateOptions = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<ResourceRequest, Error, ResourceRequestFormData>({
    ...options,
    mutationFn: async (data) => {
      const validated = createResourceRequestSchema.parse(data);
      const response = await resourceRequestApi.createResourceRequest(
        validated,
      );
      return response.data;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests", data.id],
        }),
      ]);
      await options.onSuccess?.(
        data,
        variables,
        onMutateResult,
        context,
      );
    },
  });
};

export const useUpdateResourceRequest = (
  options: UpdateOptions = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<ResourceRequest, Error, UpdateVariables>({
    ...options,
    mutationFn: async ({ id, data }) => {
      const validated = updateResourceRequestSchema.parse(data);
      const response = await resourceRequestApi.updateResourceRequest(
        id,
        validated,
      );
      return response.data;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/resource-requests"] }),
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests", variables.id],
        }),
      ]);
      await options.onSuccess?.(
        data,
        variables,
        onMutateResult,
        context,
      );
    },
  });
};
