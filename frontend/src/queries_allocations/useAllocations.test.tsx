import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { allocationApi } from "../api/apiClient";
import {
  useCancelAllocation,
  useAllocationMatches,
  useUpdateAllocationStatus,
} from "./useAllocations";

vi.mock("../api/apiClient", () => ({
  allocationApi: {
    updateStatus: vi.fn(),
    cancel: vi.fn(),
    matches: vi.fn(),
  },
}));

describe("allocation fulfillment cache updates", () => {
  let queryClient: QueryClient;
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    vi.mocked(allocationApi.updateStatus).mockResolvedValue({
      data: { id: "allocation-1", status: "CONFIRMED" },
    } as never);
    vi.mocked(allocationApi.cancel).mockResolvedValue({
      data: { id: "allocation-1", status: "CANCELLED" },
    } as never);
    vi.mocked(allocationApi.matches).mockResolvedValue({
      data: { resourceRequestId: "request-1", candidates: [] },
    } as never);
  });

  it("resolves a final confirmation and refreshes allocation and request caches", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useUpdateAllocationStatus(), { wrapper });

    let confirmed;
    await act(async () => {
      confirmed = await result.current.mutateAsync({
        id: "allocation-1",
        status: "CONFIRMED",
      });
    });

    expect(confirmed).toEqual(expect.objectContaining({ id: "allocation-1" }));
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/allocations"],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/allocations", "allocation-1"],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/resource-requests"],
    });
    expect(invalidate).not.toHaveBeenCalledWith({
      queryKey: ["/allocations/matches"],
    });
  });

  it("does not reject a successful confirmation when cache refresh fails", async () => {
    vi.spyOn(queryClient, "invalidateQueries").mockRejectedValue(
      new Error("cache refresh failed"),
    );
    const { result } = renderHook(() => useUpdateAllocationStatus(), { wrapper });

    await expect(
      act(async () =>
        result.current.mutateAsync({
          id: "allocation-1",
          status: "CONFIRMED",
        }),
      ),
    ).resolves.toEqual(expect.objectContaining({ id: "allocation-1" }));
  });

  it("does not retry a matching request that returns HTTP 400", async () => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: true },
        mutations: { retry: false },
      },
    });
    vi.mocked(allocationApi.matches).mockRejectedValue({
      response: { status: 400 },
    });
    const { result } = renderHook(() => useAllocationMatches("request-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(allocationApi.matches).toHaveBeenCalledTimes(1);
  });

  it("invalidates resource requests after allocation cancellation", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useCancelAllocation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("allocation-1");
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/resource-requests"],
    });
  });
});
