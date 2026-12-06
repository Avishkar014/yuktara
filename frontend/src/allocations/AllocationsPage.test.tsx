import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AllocationsPage } from "./AllocationsPage";
import { useAuth } from "../auth/AuthProvider";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import {
  useAllocation, useAllocationMatches, useAllocations, useCancelAllocation,
  useConfirmAutoAllocation, useCreateAllocation, useGenerateAutoAllocation,
  useUpdateAllocation, useUpdateAllocationStatus,
} from "../queries_allocations/useAllocations";
import {
  useAddShortlistCandidate,
  useRemoveShortlistCandidate,
  useResourceRequestShortlist,
  useUpdateShortlistNotes,
} from "../queries_resource/useResourceRequestShortlist";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../queries_resource/useResourceRequestsList", () => ({ useResourceRequestsList: vi.fn() }));
vi.mock("../queries_allocations/useAllocations", () => ({
  useAllocation: vi.fn(), useAllocationMatches: vi.fn(), useAllocations: vi.fn(),
  useCancelAllocation: vi.fn(), useCreateAllocation: vi.fn(), useUpdateAllocation: vi.fn(),
  useUpdateAllocationStatus: vi.fn(), useGenerateAutoAllocation: vi.fn(),
  useConfirmAutoAllocation: vi.fn(),
}));
vi.mock("../queries_resource/useResourceRequestShortlist", () => ({
  useResourceRequestShortlist: vi.fn(),
  useAddShortlistCandidate: vi.fn(),
  useRemoveShortlistCandidate: vi.fn(),
  useUpdateShortlistNotes: vi.fn(),
}));

const request = {
  id: "request-1", projectId: "project-1", title: "Platform engineer", headcount: 1,
  allocationPercentage: 60, dateRangeStart: "2026-01-01", dateRangeEnd: "2026-06-30",
  status: "APPROVED", workMode: "REMOTE", location: "Pune", createdAt: "2026-01-01T00:00:00.000Z",
  project: { id: "project-1", name: "Digital Harbor" }, resourceRequestSkills: [],
  interviewRequired: true, interviewStatus: "SCHEDULED", interviewScheduledAt: "2026-02-01T10:00:00.000Z",
};
const eligibleCandidate = {
  employee: { id: "employee-1", employeeNumber: "E-1", firstName: "Asha", lastName: "Patel", title: "Engineer", workMode: "REMOTE", availabilityPercentage: 80 },
  score: 92, eligible: true, capacityAvailable: 80, missingSkills: [],
  matchedSkills: [],
  criteria: [
    { key: "mandatorySkill", label: "Mandatory skills", weight: 30, score: 30, eligible: true, available: true, explanation: "All mandatory skills meet the requested proficiency." },
    { key: "availability", label: "Availability", weight: 20, score: 20, eligible: true, available: true, explanation: "80% capacity is available for the requested period." },
    { key: "domain", label: "Domain experience", weight: 5, score: 5, eligible: true, available: true, explanation: "Employee has experience in Banking." },
    { key: "preference", label: "Employee preference", weight: 5, score: 2.5, eligible: true, available: true, explanation: "Matched preferences: location." },
  ],
};
const conflictedCandidate = {
  ...eligibleCandidate,
  employee: { ...eligibleCandidate.employee, id: "employee-2", firstName: "Ravi", lastName: "Shah", availabilityPercentage: 100 },
  score: 70, eligible: false, capacityAvailable: 20,
  criteria: eligibleCandidate.criteria.map((criterion) => criterion.key === "availability" ? { ...criterion, score: 0, eligible: false, explanation: "20% capacity is available for the requested period." } : criterion),
};
const pendingAllocation = {
  id: "allocation-1", employeeId: "employee-1", resourceRequestId: "request-1", allocationPercentage: 60,
  startDate: "2026-01-01", endDate: "2026-06-30", status: "PENDING", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
  employee: eligibleCandidate.employee, resourceRequest: { id: "request-1", title: "Platform engineer" }, history: [], auditLogs: [],
};
const mutation = { mutateAsync: vi.fn(), isPending: false };
const autoMutation = { mutateAsync: vi.fn(), isPending: false };
const autoGenerateMutation = { mutateAsync: vi.fn(), isPending: false };
const shortlistMutation = { mutateAsync: vi.fn(), isPending: false };
const shortlistEntry = {
  id: "shortlist-1",
  resourceRequestId: request.id,
  employeeId: eligibleCandidate.employee.id,
  shortlistedById: "resource-manager-1",
  notes: "Strong platform match",
  createdAt: "2026-12-03T00:00:00.000Z",
  updatedAt: "2026-12-03T00:00:00.000Z",
  employee: {
    ...eligibleCandidate.employee,
    employeeNumber: eligibleCandidate.employee.employeeNumber,
    shift: null,
    location: "Pune",
  },
  shortlistedBy: {
    id: "resource-manager-1",
    displayName: "Resource Manager",
    email: "manager@example.test",
  },
};
const autoRecommendation = {
  resourceRequestId: request.id,
  requestedHeadcount: 2,
  remainingPositions: 2,
  activeAllocationCount: 0,
  eligibleCandidateCount: 2,
  unfilledEligiblePositions: 0,
  message: "Ranked 2 eligible candidates for 2 remaining positions.",
  candidates: [
    {
      ...eligibleCandidate,
      rank: 1,
      recommended: true,
      allocationPercentage: 60,
      employmentDateEligible: true,
      alreadyAllocated: false,
      existingAllocationIds: [],
    },
    {
      ...conflictedCandidate,
      employee: { ...conflictedCandidate.employee, firstName: "Kiran", lastName: "Das" },
      rank: 2,
      recommended: true,
      allocationPercentage: 60,
      eligible: true,
      employmentDateEligible: true,
      alreadyAllocated: false,
      existingAllocationIds: [],
    },
  ],
};

function setMatches(candidates = [eligibleCandidate, conflictedCandidate]) {
  vi.mocked(useAllocationMatches).mockReturnValue({ data: { resourceRequestId: request.id, candidates }, isLoading: false, isError: false } as never);
}

async function selectRequest(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByLabelText("Approved resource request"));
  await user.click(await screen.findByText(/Platform engineer · Digital Harbor/));
}

describe("AllocationsPage workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => true } as never);
    vi.mocked(useResourceRequestsList).mockReturnValue({ data: { data: [request], page: 1, limit: 100, total: 1, totalPages: 1 }, isLoading: false, isError: false } as never);
    vi.mocked(useAllocations).mockReturnValue({ data: { data: [pendingAllocation], page: 1, limit: 10, total: 1, totalPages: 1 }, isLoading: false, isError: false } as never);
    vi.mocked(useAllocation).mockReturnValue({ data: undefined, isLoading: false, isError: false } as never);
    setMatches();
    vi.mocked(useCreateAllocation).mockReturnValue(mutation as never);
    vi.mocked(useUpdateAllocation).mockReturnValue(mutation as never);
    vi.mocked(useUpdateAllocationStatus).mockReturnValue(mutation as never);
    vi.mocked(useCancelAllocation).mockReturnValue(mutation as never);
    vi.mocked(useGenerateAutoAllocation).mockReturnValue(autoGenerateMutation as never);
    vi.mocked(useConfirmAutoAllocation).mockReturnValue(autoMutation as never);
    vi.mocked(useResourceRequestShortlist).mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    } as never);
    vi.mocked(useAddShortlistCandidate).mockReturnValue(shortlistMutation as never);
    vi.mocked(useRemoveShortlistCandidate).mockReturnValue(shortlistMutation as never);
    vi.mocked(useUpdateShortlistNotes).mockReturnValue(shortlistMutation as never);
    mutation.mutateAsync.mockResolvedValue(pendingAllocation);
    autoMutation.mutateAsync.mockResolvedValue({
      decisionId: "decision-1",
      resourceRequestId: request.id,
      createdAllocationCount: 2,
      unfilledPositions: 0,
      allocations: [pendingAllocation],
      requestStatus: "FULFILLED",
      message: "All remaining positions were confirmed.",
    });
    autoGenerateMutation.mutateAsync.mockResolvedValue(autoRecommendation);
    shortlistMutation.mutateAsync.mockResolvedValue(shortlistEntry);
  });

  it("displays explainable matching and a capacity conflict", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);

    expect(screen.getByText("Customer interview: SCHEDULED")).toBeInTheDocument();
    expect(screen.getAllByText("Asha Patel").length).toBeGreaterThan(0);
    expect(screen.getByText(/Capacity conflict:/)).toBeInTheDocument();
    await user.click(screen.getAllByText("Why this match?")[0]);
    // Both candidate cards stay mounted in the DOM, so match across all of them.
    expect(screen.getAllByText(/All mandatory skills meet/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Matching bonuses").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Domain experience: 5/5").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Employee preference: 2.5/5").length).toBeGreaterThan(0);
  });

  it("persists an eligible candidate in the saved shortlist", async () => {
    const user = userEvent.setup();
    const view = render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Shortlist" }));
    await waitFor(() => expect(shortlistMutation.mutateAsync).toHaveBeenCalledWith({
      requestId: request.id,
      employeeId: eligibleCandidate.employee.id,
    }));
    expect(screen.getByText(/added to the persisted shortlist/i)).toBeInTheDocument();

    vi.mocked(useResourceRequestShortlist).mockReturnValue({
      data: [shortlistEntry],
      isLoading: false,
      isError: false,
    } as never);
    view.rerender(<AllocationsPage />);
    expect(screen.getAllByText("Shortlisted").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Strong platform match/).length).toBeGreaterThan(0);
  });

  it("removes a persisted shortlisted candidate", async () => {
    vi.mocked(useResourceRequestShortlist).mockReturnValue({
      data: [shortlistEntry],
      isLoading: false,
      isError: false,
    } as never);
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(shortlistMutation.mutateAsync).toHaveBeenCalledWith({
      requestId: request.id,
      employeeId: eligibleCandidate.employee.id,
    }));
    expect(screen.getByText(/removed from the persisted shortlist/i)).toBeInTheDocument();
  });

  it("validates dates before initiating an allocation", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Allocate" }));
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2025-12-30" } });
    await user.click(screen.getByRole("button", { name: "Submit allocation" }));
    expect(screen.getByText(/within the approved request date range/i)).toBeInTheDocument();
    expect(mutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("rejects an allocation percentage above 100 before calling the API", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Allocate" }));
    fireEvent.change(screen.getByLabelText("Allocation percentage"), { target: { value: "150" } });
    await user.click(screen.getByRole("button", { name: "Submit allocation" }));
    expect(screen.getByText(/between 1 and 100/i)).toBeInTheDocument();
    expect(mutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("submits an allocation for Resource Manager confirmation", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Allocate" }));
    await user.click(screen.getByRole("button", { name: "Submit allocation" }));

    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith({
      employeeId: "employee-1",
      projectId: "project-1",
      resourceRequestId: "request-1",
      allocationPercentage: 60,
      startDate: "2026-01-01",
      endDate: "2026-06-30",
      notes: undefined,
    }));
    expect(screen.getByText(/pending Resource Manager confirmation/i)).toBeInTheDocument();
  });

  it("confirms a pending allocation after user confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(useAllocation).mockReturnValue({ data: pendingAllocation, isLoading: false, isError: false } as never);
    render(<AllocationsPage />);
    await user.click(screen.getByRole("button", { name: "Details" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(screen.getByText("Confirm this allocation?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm allocation" }));
    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ id: "allocation-1", status: "CONFIRMED" })));
    await waitFor(() =>
      expect(screen.queryByText("Confirm this allocation?")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Allocation confirmed successfully.")).toBeInTheDocument();
  });

  it("clears the selected request when it is no longer approved", async () => {
    const user = userEvent.setup();
    const view = render(<AllocationsPage />);
    await selectRequest(user);
    expect(vi.mocked(useAllocationMatches).mock.calls.at(-1)?.[0]).toBe(request.id);

    vi.mocked(useResourceRequestsList).mockReturnValue({
      data: { data: [], page: 1, limit: 100, total: 0, totalPages: 0 },
      isLoading: false,
      isError: false,
    } as never);
    view.rerender(<AllocationsPage />);

    await waitFor(() =>
      expect(vi.mocked(useAllocationMatches).mock.calls.at(-1)?.[0]).toBe(""),
    );
  });

  it("keeps the request selected after a non-final confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(useAllocation).mockReturnValue({
      data: pendingAllocation,
      isLoading: false,
      isError: false,
    } as never);
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Details" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await user.click(screen.getByRole("button", { name: "Confirm allocation" }));

    await waitFor(() =>
      expect(screen.getByText("Allocation confirmed successfully.")).toBeInTheDocument(),
    );
    expect(vi.mocked(useAllocationMatches).mock.calls.at(-1)?.[0]).toBe(request.id);
  });

  it("hides initiation actions without allocation permissions", async () => {
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => false } as never);
    render(<AllocationsPage />);
    expect(screen.queryByRole("button", { name: "Shortlist" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Allocate" })).not.toBeInTheDocument();
    expect(screen.queryByText("Approved resource request")).not.toBeInTheDocument();
  });

  it("allows a project manager to shortlist and initiate without allocation-management access", async () => {
    const projectManagerPermissions = [
      "allocations.read",
      "allocations.initiate",
    ];
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          projectManagerPermissions.includes(permission),
        ),
    } as never);

    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);

    expect(screen.getByRole("button", { name: "Shortlist" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Allocate" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modify" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("allows a resource manager to shortlist and manage allocations", async () => {
    const resourceManagerPermissions = [
      "allocations.read",
      "allocations.initiate",
      "allocations.manage",
    ];
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          resourceManagerPermissions.includes(permission),
        ),
    } as never);
    vi.mocked(useAllocation).mockReturnValue({
      data: pendingAllocation,
      isLoading: false,
      isError: false,
    } as never);

    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Details" }));

    expect(screen.getByRole("button", { name: "Shortlist" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modify" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("previews, selects and confirms auto-allocation recommendations", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Auto-allocate" }));

    expect(await screen.findByText("Auto-allocation recommendations")).toBeInTheDocument();
    expect(screen.getByText("#1 Asha Patel")).toBeInTheDocument();
    expect(screen.getByText("#2 Kiran Das")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Review confirmation" }));
    expect(screen.getByText("Confirm auto-allocation?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm allocations" }));

    await waitFor(() => expect(autoMutation.mutateAsync).toHaveBeenCalledWith({
      resourceRequestId: request.id,
      payload: {
        selectedCandidates: [
          { employeeId: "employee-1", allocationPercentage: 60 },
          { employeeId: "employee-2", allocationPercentage: 60 },
        ],
        notes: undefined,
      },
    }));
    expect(screen.getByText(/2 allocation\(s\) confirmed; 0 position\(s\) unfilled/)).toBeInTheDocument();
  });

  it("allows a resource manager to deselect an auto-allocation candidate", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Auto-allocate" }));
    await screen.findByText("Auto-allocation recommendations");
    await user.click(screen.getByRole("checkbox", { name: "Select Asha Patel" }));
    await user.click(screen.getByRole("button", { name: "Review confirmation" }));
    await user.click(screen.getByRole("button", { name: "Confirm allocations" }));

    await waitFor(() => expect(autoMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({
        selectedCandidates: [{ employeeId: "employee-2", allocationPercentage: 60 }],
      }),
    })));
  });

  it("does not expose auto-allocation to project managers", async () => {
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          ["allocations.read", "allocations.initiate"].includes(permission),
        ),
    } as never);
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);

    expect(screen.queryByRole("button", { name: "Auto-allocate" })).not.toBeInTheDocument();
  });
});
