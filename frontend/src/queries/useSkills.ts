import { useQuery } from "@tanstack/react-query";

import { skillApi } from "../api/apiClient";

export const useSkills = (enabled = true) =>
  useQuery({
    queryKey: ["/skills", "reference-data"],
    queryFn: () => skillApi.list().then((response) => response.data.data),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
