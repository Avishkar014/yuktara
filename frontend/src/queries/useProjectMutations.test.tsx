import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { projectApi } from "../api/apiClient";
import { useCreateProject, useUpdateProject } from "./useProjectMutations";

vi.mock("../api/apiClient", () => ({
  projectApi: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

describe("project mutations", () => {
  let queryClient: QueryClient;
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(projectApi.create).mockResolvedValue({
      data: { id: "new-project", name: "Portal" },
    } as never);
    vi.mocked(projectApi.update).mockResolvedValue({
      data: { id: "existing-project", name: "Portal" },
    } as never);
  });

  it("validates and sends create data through the project API", async () => {
    const { result } = renderHook(() => useCreateProject(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        name: " Portal ",
        status: "PLANNING",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
      });
    });

    expect(projectApi.create).toHaveBeenCalledWith({
      name: "Portal",
      code: undefined,
      customer: undefined,
      description: undefined,
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      status: "PLANNING",
    });
  });

  it("sends null dates when an edit clears existing dates", async () => {
    const { result } = renderHook(() => useUpdateProject(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        id: "existing-project",
        data: { name: "Portal", status: "ACTIVE", startDate: "", endDate: "" },
      });
    });

    expect(projectApi.update).toHaveBeenCalledWith("existing-project", {
      name: "Portal",
      code: null,
      customer: null,
      description: null,
      startDate: null,
      endDate: null,
      status: "ACTIVE",
    });
  });

  it("rejects invalid date ranges before sending a request", async () => {
    const { result } = renderHook(() => useCreateProject(), { wrapper });

    await expect(
      act(async () => {
        await result.current.mutateAsync({
          name: "Portal",
          status: "ACTIVE",
          startDate: "2026-12-31",
          endDate: "2026-01-01",
        });
      }),
    ).rejects.toThrow("End date must be on or after the start date");
    expect(projectApi.create).not.toHaveBeenCalled();
  });

  it("rejects malformed calendar dates before sending a request", async () => {
    const { result } = renderHook(() => useCreateProject(), { wrapper });

    await expect(
      act(async () => {
        await result.current.mutateAsync({
          name: "Portal",
          status: "ACTIVE",
          startDate: "2026-02-30",
        });
      }),
    ).rejects.toThrow("Enter a valid start date");
    expect(projectApi.create).not.toHaveBeenCalled();
  });
});
