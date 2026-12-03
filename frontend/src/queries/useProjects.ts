import { useQuery } from "@tanstack/react-query";

import { projectApi } from "../api/apiClient";

export const useProjects = (enabled = true) =>
  useQuery({
    queryKey: ["/projects", "reference-data"],
    queryFn: () => projectApi.list().then((response) => response.data.data),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
