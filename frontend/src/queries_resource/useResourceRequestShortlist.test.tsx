import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resourceRequestApi } from "../api/apiClient";
import {
  useAddShortlistCandidate,
  useRemoveShortlistCandidate,
  useUpdateShortlistNotes,
} from "./useResourceRequestShortlist";

vi.mock("../api/apiClient", () => ({
  resourceRequestApi: {
    listShortlist: vi.fn(),
    addShortlistCandidate: vi.fn(),
    updateShortlistNotes: vi.fn(),
    removeShortlistCandidate: vi.fn(),
  },
}));

describe("resource request shortlist mutations", () => {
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
    vi.mocked(resourceRequestApi.addShortlistCandidate).mockResolvedValue({
      data: { id: "shortlist-1" },
    } as never);
    vi.mocked(resourceRequestApi.updateShortlistNotes).mockResolvedValue({
      data: { id: "shortlist-1" },
    } as never);
    vi.mocked(resourceRequestApi.removeShortlistCandidate).mockResolvedValue({
      data: { success: true },
    } as never);
  });

  it("persists a candidate and refreshes the request shortlist", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useAddShortlistCandidate(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        requestId: "request-1",
        employeeId: "employee-1",
        notes: "Strong match",
      });
    });

    expect(resourceRequestApi.addShortlistCandidate).toHaveBeenCalledWith(
      "request-1",
      { employeeId: "employee-1", notes: "Strong match" },
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/resource-requests", "request-1", "shortlist"],
    });
  });

  it("updates notes and refreshes the request shortlist", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useUpdateShortlistNotes(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        requestId: "request-1",
        employeeId: "employee-1",
        notes: "Updated note",
      });
    });

    expect(resourceRequestApi.updateShortlistNotes).toHaveBeenCalledWith(
      "request-1",
      "employee-1",
      "Updated note",
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/resource-requests", "request-1", "shortlist"],
    });
  });

  it("removes a candidate and refreshes the request shortlist", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useRemoveShortlistCandidate(), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync({
        requestId: "request-1",
        employeeId: "employee-1",
      });
    });

    expect(resourceRequestApi.removeShortlistCandidate).toHaveBeenCalledWith(
      "request-1",
      "employee-1",
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["/resource-requests", "request-1", "shortlist"],
    });
  });
});
