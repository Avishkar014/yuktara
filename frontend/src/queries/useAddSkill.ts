
import type { UseMutationOptions } from "@tanstack/react-query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { employeeApi } from "../api/apiClient";
import type { AddSkillDto, EmployeeSkill } from "../api/apiClient";
import { z } from "zod";

const addSkillSchema = z.object({
  skillId: z.string().min(1, "Skill is required"),
  proficiencyLevel: z.number().int().min(1).max(5),
  yearsOfExperience: z.number().int().min(0).optional(),
  primarySkill: z.boolean().default(false),
  notes: z.string().optional(),
});

type UpdateSkillVariables = {
  employeeId: string;
  skillId: string;
  proficiencyLevel: number;
  yearsOfExperience?: number;
};

export const useAddEmployeeSkill = (
  employeeId: string,
  options: UseMutationOptions<EmployeeSkill, Error, AddSkillDto> = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<EmployeeSkill, Error, AddSkillDto>({
    mutationFn: async (skillData) => {
      const validated = addSkillSchema.parse(skillData);
      const response = await employeeApi.addEmployeeSkill(
        employeeId,
        validated.skillId,
        validated.proficiencyLevel,
        validated.yearsOfExperience,
        validated.primarySkill,
      );
      return response.data as EmployeeSkill;
    },
    ...options,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: ["/employees", employeeId],
      });
      await options.onSuccess?.(data, variables, onMutateResult, context);
    },
  });
};

export const useUpdateEmployeeSkillProficiency = (
  options: UseMutationOptions<EmployeeSkill, Error, UpdateSkillVariables> = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<EmployeeSkill, Error, UpdateSkillVariables>({
    mutationFn: async ({
      employeeId,
      skillId,
      proficiencyLevel,
      yearsOfExperience,
    }) => {
      const response = await employeeApi.updateEmployeeSkillProficiency(
        employeeId,
        skillId,
        proficiencyLevel,
        yearsOfExperience,
      );
      return response.data as EmployeeSkill;
    },
    ...options,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: ["/employees", variables.employeeId],
      });
      await options.onSuccess?.(data, variables, onMutateResult, context);
    },
  });
};
