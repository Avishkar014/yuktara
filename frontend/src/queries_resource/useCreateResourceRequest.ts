
import { useMutation } from "@tanstack/react-query";
import type { UseMutationOptions } from "@tanstack/react-query";
import { z } from "zod";

import { resourceRequestApi } from "../api/apiClient";
import type {
  ResourceRequest,
  ResourceRequestFormData,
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
  data: Partial<ResourceRequestFormData>;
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

const createResourceRequestSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  headcount: z.number().int().min(1, "Headcount must be at least 1"),
  allocationPercentage: z.number().int().min(0).max(100).default(100),
  dateRangeStart: z.string().optional(),
  dateRangeEnd: z.string().optional(),
  workMode: z.enum(["ON_SITE", "REMOTE", "HYBRID"]),
  shift: z.enum(["MORNING", "AFTERNOON", "NIGHT"]),
  location: z.string().optional(),
  priority: z.number().int().min(1).max(10).default(5),
  billingStatus: z.string().optional(),
  businessJustification: z.string().optional(),
  expectedFulfillmentDate: z.string().optional(),
  status: z.enum([
    "DRAFT",
    "SUBMITTED",
    "APPROVED",
    "REJECTED",
    "FULFILLED",
    "CANCELLED",
    "EXPIRED",
  ]).default("DRAFT"),
  mandatorySkills: z.array(z.object({
    skillId: z.string().min(1, "Skill is required"),
    minimumProficiency: z.number().int().min(1).max(5),
  })).default([]),
  preferredSkills: z.array(z.object({
    skillId: z.string().min(1, "Skill is required"),
    minimumProficiency: z.number().int().min(1).max(5).optional(),
  })).default([]),
});

const updateResourceRequestSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().optional(),
  headcount: z.number().int().min(1).optional(),
  allocationPercentage: z.number().int().min(0).max(100).optional(),
  dateRangeStart: z.string().optional(),
  dateRangeEnd: z.string().optional(),
  workMode: z.enum(["ON_SITE", "REMOTE", "HYBRID"]).optional(),
  shift: z.enum(["MORNING", "AFTERNOON", "NIGHT"]).optional(),
  location: z.string().optional(),
  priority: z.number().int().min(1).max(10).optional(),
  billingStatus: z.string().optional(),
  businessJustification: z.string().optional(),
  expectedFulfillmentDate: z.string().optional(),
  status: z.enum([
    "DRAFT",
    "SUBMITTED",
    "APPROVED",
    "REJECTED",
    "FULFILLED",
    "CANCELLED",
    "EXPIRED",
  ]).optional(),
  mandatorySkills: z.array(z.object({
    skillId: z.string().min(1, "Skill is required"),
    minimumProficiency: z.number().int().min(1).max(5),
  })).optional(),
  preferredSkills: z.array(z.object({
    skillId: z.string().min(1, "Skill is required"),
    minimumProficiency: z.number().int().min(1).max(5).optional(),
  })).optional(),
});

export const useCreateResourceRequest = (
  options: CreateOptions = {},
) => {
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
      await options.onSuccess?.(
        data,
        variables,
        onMutateResult,
        context,
      );
    },
  });
};
