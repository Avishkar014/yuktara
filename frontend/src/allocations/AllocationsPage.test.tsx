import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AllocationsPage } from "./AllocationsPage";
import { useAuth } from "../auth/AuthProvider";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import {
  useAllocation, useAllocationMatches, useAllocations, useCancelAllocation,
  useCreateAllocation, useUpdateAllocation, useUpdateAllocationStatus,
} from "../queries_allocations/useAllocations";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../queries_resource/useResourceRequestsList", () => ({ useResourceRequestsList: vi.fn() }));
vi.mock("../queries_allocations/useAllocations", () => ({
  useAllocation: vi.fn(), useAllocationMatches: vi.fn(), useAllocations: vi.fn(),
  useCancelAllocation: vi.fn(), useCreateAllocation: vi.fn(), useUpdateAllocation: vi.fn(),
  useUpdateAllocationStatus: vi.fn(),
}));

const request = {
  id: "request-1", projectId: "project-1", title: "Platform engineer", headcount: 1,
  allocationPercentage: 60, dateRangeStart: "2026-01-01", dateRangeEnd: "2026-06-30",
  status: "APPROVED", workMode: "REMOTE", location: "Pune", createdAt: "2026-01-01T00:00:00.000Z",
  project: { id: "project-1", name: "Digital Harbor" }, resourceRequestSkills: [],
};
const eligibleCandidate = {
  employee: { id: "employee-1", employeeNumber: "E-1", firstName: "Asha", lastName: "Patel", title: "Engineer", workMode: "REMOTE", availabilityPercentage: 80 },
  score: 92, eligible: true, capacityAvailable: 80, missingSkills: [],
  matchedSkills: [],
  criteria: [
    { key: "mandatorySkill", label: "Mandatory skills", weight: 30, score: 30, eligible: true, available: true, explanation: "All mandatory skills meet the requested proficiency." },
    { key: "availability", label: "Availability", weight: 20, score: 20, eligible: true, available: true, explanation: "80% capacity is available for the requested period." },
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
    mutation.mutateAsync.mockResolvedValue(pendingAllocation);
  });

  it("displays explainable matching and a capacity conflict", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);

    expect(screen.getAllByText("Asha Patel").length).toBeGreaterThan(0);
    expect(screen.getByText(/Capacity conflict:/)).toBeInTheDocument();
    await user.click(screen.getAllByText("Why this match?")[0]);
    // Both candidate cards stay mounted in the DOM, so match across all of them.
    expect(screen.getAllByText(/All mandatory skills meet/).length).toBeGreaterThan(0);
  });

  it("shortlists an eligible candidate for the active review", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Shortlist" }));
    expect(screen.getByText("Shortlisted")).toBeInTheDocument();
    expect(screen.getByText(/added to this review shortlist/i)).toBeInTheDocument();
  });

  it("validates dates before initiating an allocation", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Allocate" }));
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2025-12-30" } });
    await user.click(screen.getByRole("button", { name: "Confirm allocation" }));
    expect(screen.getByText(/within the approved request date range/i)).toBeInTheDocument();
    expect(mutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("rejects an allocation percentage above 100 before calling the API", async () => {
    const user = userEvent.setup();
    render(<AllocationsPage />);
    await selectRequest(user);
    await user.click(screen.getByRole("button", { name: "Allocate" }));
    fireEvent.change(screen.getByLabelText("Allocation percentage"), { target: { value: "150" } });
    await user.click(screen.getByRole("button", { name: "Confirm allocation" }));
    expect(screen.getByText(/between 1 and 100/i)).toBeInTheDocument();
    expect(mutation.mutateAsync).not.toHaveBeenCalled();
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
  });

  it("hides initiation actions without allocation permissions", async () => {
    const user = userEvent.setup();
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => false } as never);
    render(<AllocationsPage />);
    await selectRequest(user);
    expect(screen.queryByRole("button", { name: "Shortlist" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Allocate" })).not.toBeInTheDocument();
  });
});
