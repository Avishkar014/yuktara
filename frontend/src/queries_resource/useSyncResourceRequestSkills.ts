import { useMutation, useQueryClient } from "@tanstack/react-query";

import { resourceRequestApi } from "../api/apiClient";
import type { ResourceRequestSkill } from "../api/apiClient";

export interface RequestSkillRequirement {
  skillId: string;
  minimumProficiency: number;
}

type SyncVariables = {
  requestId: string;
  currentSkills: ResourceRequestSkill[];
  mandatorySkills: RequestSkillRequirement[];
  preferredSkills: RequestSkillRequirement[];
};

export const useSyncResourceRequestSkills = () => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, SyncVariables>({
    mutationFn: async ({
      requestId,
      currentSkills,
      mandatorySkills,
      preferredSkills,
    }) => {
      const desired = [
        ...mandatorySkills.map((skill) => ({ ...skill, mandatory: true })),
        ...preferredSkills.map((skill) => ({
          ...skill,
          minimumProficiency: skill.minimumProficiency || 1,
          mandatory: false,
        })),
      ];
      const desiredBySkillId = new Map(
        desired.map((skill) => [skill.skillId, skill]),
      );
      const currentBySkillId = new Map(
        currentSkills.map((skill) => [skill.skillId, skill]),
      );

      for (const current of currentSkills) {
        if (!desiredBySkillId.has(current.skillId)) {
          await resourceRequestApi.removeRequestSkill(
            requestId,
            current.skillId,
            current.mandatory,
          );
        }
      }

      for (const requirement of desired) {
        const current = currentBySkillId.get(requirement.skillId);
        if (!current) {
          await resourceRequestApi.addRequestSkill(
            requestId,
            requirement.skillId,
            requirement.mandatory,
            requirement.minimumProficiency,
          );
          continue;
        }

        if (
          current.minimumProficiency !== requirement.minimumProficiency ||
          current.mandatory !== requirement.mandatory
        ) {
          await resourceRequestApi.updateRequestSkill(
            requestId,
            requirement.skillId,
            requirement.minimumProficiency,
            requirement.mandatory,
          );
        }
      }
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["/resource-requests", variables.requestId],
        }),
      ]);
    },
  });
};
