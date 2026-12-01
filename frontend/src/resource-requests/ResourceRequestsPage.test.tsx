import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceRequestsPage } from "./ResourceRequestsPage";
import { useAuth } from "../auth/AuthProvider";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import { useApprovalHistory } from "../queries_resource/useApprovalHistory";
import { useUpdateResourceRequestStatus } from "../queries_resource/useUpdateResourceRequestStatus";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../queries_resource/useResourceRequestsList", () => ({ useResourceRequestsList: vi.fn() }));
vi.mock("../queries_resource/useApprovalHistory", () => ({ useApprovalHistory: vi.fn() }));
vi.mock("../queries_resource/useUpdateResourceRequestStatus", () => ({ useUpdateResourceRequestStatus: vi.fn() }));

const request = {
  id: "request-1",
  projectId: "project-1",
  title: "Platform engineer",
  headcount: 2,
  allocationPercentage: 100,
  dateRangeStart: "2026-01-01",
  status: "SUBMITTED" as const,
  workMode: "REMOTE" as const,
  shift: "MORNING" as const,
  priority: 1,
  createdAt: "2026-01-01T09:00:00Z",
  project: { id: "project-1", name: "Digital Harbor" },
};

const mutation = { mutateAsync: vi.fn(), isPending: false };

describe("ResourceRequestsPage approval workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => true } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(useResourceRequestsList).mockReturnValue({
      data: { data: [request], page: 1, limit: 10, total: 1, totalPages: 1 },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useResourceRequestsList>);
    vi.mocked(useApprovalHistory).mockReturnValue({
      data: [{
        id: "history-1",
        resourceRequestId: request.id,
        previousStatus: "SUBMITTED",
        newStatus: "REJECTED",
        action: "REJECT",
        actorId: "actor-1",
        actorDisplayName: "Resource Manager",
        actorEmail: "manager@example.test",
        rejectionReason: "The project scope needs clarification.",
        comment: null,
        createdAt: "2026-01-02T09:00:00Z",
      }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useApprovalHistory>);
    vi.mocked(useUpdateResourceRequestStatus).mockReturnValue(mutation as unknown as ReturnType<typeof useUpdateResourceRequestStatus>);
    mutation.mutateAsync.mockResolvedValue(request);
  });

  it("approves a submitted request without sending an actor id and renders persisted history", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);

    expect(screen.getByText("Resource Manager")).toBeInTheDocument();
    expect(screen.getByText(/The project scope needs clarification/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await user.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith({ status: "APPROVED" }));
    expect(mutation.mutateAsync.mock.calls[0][0]).not.toHaveProperty("actorId");
  });

  it("blocks rejection without a valid reason and submits the entered reason", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(screen.getByRole("button", { name: "Confirm rejection" })).toBeDisabled();
    await user.type(screen.getByLabelText("Rejection reason"), "Needs more detail");
    await user.click(screen.getByRole("button", { name: "Confirm rejection" }));

    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith({
      status: "REJECTED",
      rejectionReason: "Needs more detail",
    }));
  });

  it("does not expose approval actions to unauthorized users", () => {
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => false } as unknown as ReturnType<typeof useAuth>);
    render(<ResourceRequestsPage />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();
    expect(screen.getByText("Approval actions are restricted to authorized users.")).toBeInTheDocument();
  });
});

