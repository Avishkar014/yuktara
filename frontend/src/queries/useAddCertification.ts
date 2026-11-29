
import type {
  UseMutationOptions,
  UseQueryOptions,
} from "@tanstack/react-query";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AddCertificationDto,
  Certification,
  UpdateCertificationDto,
} from "../api/apiClient";
import { employeeApi } from "../api/apiClient";

type AddVariables = AddCertificationDto;
type UpdateVariables = { certData: UpdateCertificationDto };

export const useAddEmployeeCertification = (
  employeeId: string,
  options: UseMutationOptions<Certification, Error, AddVariables> = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<Certification, Error, AddVariables>({
    mutationFn: async (certData) =>
      (await employeeApi.addCertification(employeeId, certData)).data,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: ["/employees", employeeId, "certifications"],
      });
      await options.onSuccess?.(data, variables, onMutateResult, context);
    },
    ...options,
  });
};

export const useUpdateEmployeeCertification = (
  employeeId: string,
  certId: string,
  options: UseMutationOptions<Certification, Error, UpdateVariables> = {},
) => {
  const queryClient = useQueryClient();

  return useMutation<Certification, Error, UpdateVariables>({
    mutationFn: async ({ certData }) =>
      (await employeeApi.updateCertification(employeeId, certId, certData)).data,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: ["/employees", employeeId, "certifications"],
      });
      await options.onSuccess?.(data, variables, onMutateResult, context);
    },
    ...options,
  });
};

export const useEmployeeCertifications = (
  employeeId: string,
  options: Omit<
    UseQueryOptions<Certification[], Error>,
    "queryKey" | "queryFn"
  > = {},
) => {
  return useQuery<Certification[], Error>({
    queryKey: ["/employees", employeeId, "certifications"],
    queryFn: async () =>
      (await employeeApi.listEmployeeCertifications(employeeId)).data,
    enabled: !!employeeId,
    ...options,
  });
};
