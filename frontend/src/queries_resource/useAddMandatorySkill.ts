
import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { UseMutationOptions } from "@tanstack/react-query";
import { resourceRequestApi } from "../api/apiClient";
import type { ResourceRequestSkill } from "../api/apiClient";

type RequestSkillVariables = {
  skillId: string;
  minimumProficiency: number;
};

type RequestSkillMutationOptions = Omit<
  UseMutationOptions<ResourceRequestSkill, Error, RequestSkillVariables>,
  "mutationFn" | "onSuccess"
> & {
  onSuccess?: UseMutationOptions<
    ResourceRequestSkill,
    Error,
    RequestSkillVariables
  >["onSuccess"];
};

export const useAddMandatorySkill = (
  requestId: string,
  options: RequestSkillMutationOptions = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<ResourceRequestSkill, Error, RequestSkillVariables>({
    ...options,
    mutationFn: async ({ skillId, minimumProficiency }) => {
      const response = await resourceRequestApi.addMandatorySkill(
        requestId,
        skillId,
        minimumProficiency,
      );

      return response.data as ResourceRequestSkill;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: ["/resource-requests", requestId],
      });

      await options.onSuccess?.(
        data,
        variables,
        onMutateResult,
        context,
      );
    },
  });
};

export const useUpdateRequestSkill = (
  requestId: string,
  options: RequestSkillMutationOptions = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<ResourceRequestSkill, Error, RequestSkillVariables>({
    ...options,
    mutationFn: async ({ skillId, minimumProficiency }) => {
      const response = await resourceRequestApi.updateRequestSkill(
        requestId,
        skillId,
        minimumProficiency,
      );

      return response.data as ResourceRequestSkill;
    },
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: ["/resource-requests", requestId],
      });

      await options.onSuccess?.(
        data,
        variables,
        onMutateResult,
        context,
      );
    },
  });
};
