import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceRequestsPage } from "./ResourceRequestsPage";
import { useAuth } from "../auth/AuthProvider";
import { useProjects } from "../queries/useProjects";
import { useSkills } from "../queries/useSkills";
import { useResourceRequestDetail } from "../queries_resource/useResourceRequestDetail";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import { useApprovalHistory } from "../queries_resource/useApprovalHistory";
import {
  useCreateResourceRequest,
  useUpdateResourceRequest,
} from "../queries_resource/useCreateResourceRequest";
import { useSyncResourceRequestSkills } from "../queries_resource/useSyncResourceRequestSkills";
import { useUpdateResourceRequestStatus } from "../queries_resource/useUpdateResourceRequestStatus";
import {
  useExpireOverdueResourceRequests,
  useUpdateResourceRequestInterview,
} from "../queries_resource/useResourceRequestLifecycle";
import type { ResourceRequest } from "../api/apiClient";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../queries/useProjects", () => ({ useProjects: vi.fn() }));
vi.mock("../queries/useSkills", () => ({ useSkills: vi.fn() }));
vi.mock("../queries_resource/useResourceRequestDetail", () => ({ useResourceRequestDetail: vi.fn() }));
vi.mock("../queries_resource/useResourceRequestsList", () => ({ useResourceRequestsList: vi.fn() }));
vi.mock("../queries_resource/useApprovalHistory", () => ({ useApprovalHistory: vi.fn() }));
vi.mock("../queries_resource/useCreateResourceRequest", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../queries_resource/useCreateResourceRequest")>()),
  useCreateResourceRequest: vi.fn(),
  useUpdateResourceRequest: vi.fn(),
}));
vi.mock("../queries_resource/useSyncResourceRequestSkills", () => ({ useSyncResourceRequestSkills: vi.fn() }));
vi.mock("../queries_resource/useUpdateResourceRequestStatus", () => ({ useUpdateResourceRequestStatus: vi.fn() }));
vi.mock("../queries_resource/useResourceRequestLifecycle", () => ({
  useExpireOverdueResourceRequests: vi.fn(),
  useUpdateResourceRequestInterview: vi.fn(),
}));

const baseRequest = {
  id: "request-1",
  projectId: "project-1",
  title: "Platform engineer",
  description: "Build the platform",
  headcount: 2,
  allocationPercentage: 100,
  dateRangeStart: "2026-01-01",
  dateRangeEnd: "2026-12-31",
  status: "SUBMITTED" as const,
  workMode: "REMOTE" as const,
  shift: "MORNING" as const,
  location: "Pune",
  priority: 1,
  businessJustification: "Required for delivery.",
  expectedFulfillmentDate: "2026-01-15",
  createdAt: "2026-01-01T09:00:00Z",
  project: { id: "project-1", name: "Digital Harbor" },
  resourceRequestSkills: [{
    id: "request-skill-1",
    skillId: "skill-1",
    mandatory: true,
    minimumProficiency: 4,
    skill: { id: "skill-1", name: "React" },
  }],
};

const project = {
  id: "project-1",
  name: "Digital Harbor",
  code: "DH",
  customer: "Internal",
  status: "ACTIVE",
};

const skill = {
  id: "skill-1",
  name: "React",
  category: "Frontend",
  levelScale: "1-5",
  employeeCount: 4,
};

const mutation = { mutateAsync: vi.fn(), isPending: false };
const createMutation = { mutateAsync: vi.fn(), isPending: false };
const updateMutation = { mutateAsync: vi.fn(), isPending: false };
const syncMutation = { mutateAsync: vi.fn(), isPending: false };
const interviewMutation = { mutateAsync: vi.fn(), isPending: false };
const expiryMutation = { mutateAsync: vi.fn(), isPending: false };

function mockList(request: ResourceRequest = baseRequest) {
  vi.mocked(useResourceRequestsList).mockReturnValue({
    data: { data: [request], page: 1, limit: 10, total: 1, totalPages: 1 },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useResourceRequestsList>);
}

describe("ResourceRequestsPage workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => true } as unknown as ReturnType<typeof useAuth>);
    mockList();
    vi.mocked(useProjects).mockReturnValue({
      data: [project],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useProjects>);
    vi.mocked(useSkills).mockReturnValue({
      data: [skill],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useSkills>);
    vi.mocked(useResourceRequestDetail).mockReturnValue({
      data: baseRequest,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useResourceRequestDetail>);
    vi.mocked(useApprovalHistory).mockReturnValue({
      data: [{
        id: "history-1",
        resourceRequestId: baseRequest.id,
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
    vi.mocked(useCreateResourceRequest).mockReturnValue(createMutation as unknown as ReturnType<typeof useCreateResourceRequest>);
    vi.mocked(useUpdateResourceRequest).mockReturnValue(updateMutation as unknown as ReturnType<typeof useUpdateResourceRequest>);
    vi.mocked(useSyncResourceRequestSkills).mockReturnValue(syncMutation as unknown as ReturnType<typeof useSyncResourceRequestSkills>);
    vi.mocked(useUpdateResourceRequestInterview).mockReturnValue(interviewMutation as unknown as ReturnType<typeof useUpdateResourceRequestInterview>);
    vi.mocked(useExpireOverdueResourceRequests).mockReturnValue(expiryMutation as unknown as ReturnType<typeof useExpireOverdueResourceRequests>);
    mutation.mutateAsync.mockResolvedValue(baseRequest);
    createMutation.mutateAsync.mockResolvedValue(baseRequest);
    updateMutation.mutateAsync.mockResolvedValue(baseRequest);
    syncMutation.mutateAsync.mockResolvedValue(undefined);
    interviewMutation.mutateAsync.mockResolvedValue(baseRequest);
    expiryMutation.mutateAsync.mockResolvedValue({
      expiredCount: 1,
      expiredRequestIds: [baseRequest.id],
      graceDays: 30,
      cutoff: "2026-01-01T00:00:00.000Z",
    });
  }, 20000);

  it("approves a submitted request without sending an actor id and renders persisted history", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);

    expect(screen.getByText("Resource Manager")).toBeInTheDocument();
    expect(screen.getByText(/The project scope needs clarification/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await user.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith({ status: "APPROVED" }));
    expect(mutation.mutateAsync.mock.calls[0][0]).not.toHaveProperty("actorId");
  }, 20000);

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

  it("does not expose workflow actions to unauthorized users", () => {
    vi.mocked(useAuth).mockReturnValue({ hasPermission: () => false } as unknown as ReturnType<typeof useAuth>);
    render(<ResourceRequestsPage />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Create request" })).not.toBeInTheDocument();
    expect(screen.getByText("Approval actions are restricted to authorized users.")).toBeInTheDocument();
  });

  it("creates a draft with the selected project and validated lifecycle status", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Create request" }));
    const dialog = await screen.findByRole("dialog", {}, { timeout: 3000 });
    await user.type(within(dialog).getByLabelText(/Request title/), "New platform role");
    await user.click(within(dialog).getByLabelText(/Project/));
    await user.click(await screen.findByRole("option", { name: /Digital Harbor/ }));
    fireEvent.change(within(dialog).getByLabelText(/Start date/), { target: { value: "2026-02-01" } });
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "2026-12-31" } });
    fireEvent.change(within(dialog).getByLabelText(/Required domain/), { target: { value: "Banking" } });
    fireEvent.change(within(dialog).getByLabelText(/Preferred domains/), { target: { value: "Banking, Retail" } });
    await user.click(within(dialog).getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(createMutation.mutateAsync).toHaveBeenCalled());
    expect(createMutation.mutateAsync.mock.calls[0][0]).toMatchObject({
      title: "New platform role",
      projectId: "project-1",
      dateRangeStart: "2026-02-01",
      dateRangeEnd: "2026-12-31",
      status: "DRAFT",
      requiredDomain: "Banking",
      preferredDomains: ["Banking", "Retail"],
    });
  }, 20000);

  it("rejects an invalid date range before creating a request", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Create request" }));
    const dialog = await screen.findByRole("dialog", {}, { timeout: 3000 });
    await user.type(within(dialog).getByLabelText(/Request title/), "Invalid dates");
    await user.click(within(dialog).getByLabelText(/Project/));
    await user.click(await screen.findByRole("option", { name: /Digital Harbor/ }));
    fireEvent.change(within(dialog).getByLabelText(/Start date/), { target: { value: "2026-03-01" } });
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "2026-02-01" } });
    await user.click(within(dialog).getByRole("button", { name: "Save draft" }));

    expect(await screen.findByText("End date must be on or after the start date")).toBeInTheDocument();
    expect(createMutation.mutateAsync).not.toHaveBeenCalled();
  }, 20000);

  it("creates and submits a request with a mandatory skill", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Create request" }));
    const dialog = await screen.findByRole("dialog", {}, { timeout: 3000 });
    await user.type(within(dialog).getByLabelText(/Request title/), "Submitted platform role");
    await user.click(within(dialog).getByLabelText(/Project/));
    await user.click(await screen.findByRole("option", { name: /Digital Harbor/ }));
    fireEvent.change(within(dialog).getByLabelText(/Start date/), { target: { value: "2026-02-01" } });
    fireEvent.change(within(dialog).getByLabelText(/Expected fulfilment date/), { target: { value: "2026-02-20" } });
    await user.click(within(dialog).getAllByRole("button", { name: "Add skill" })[0]);
    await user.click(within(dialog).getByRole("button", { name: "Save & submit" }));

    await waitFor(() => expect(createMutation.mutateAsync).toHaveBeenCalled());
    expect(createMutation.mutateAsync.mock.calls[0][0]).toMatchObject({
      status: "SUBMITTED",
      expectedFulfillmentDate: "2026-02-20",
      mandatorySkills: [{ skillId: "skill-1", minimumProficiency: 3 }],
    });
    expect(
      await screen.findByText(
        "Resource request created and submitted successfully.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /Create resource request/i }),
      ).not.toBeInTheDocument();
    });
  }, 20000);

  it("updates a draft and reconciles its skills", async () => {
    const draft = { ...baseRequest, status: "DRAFT" as const };
    mockList(draft);
    vi.mocked(useResourceRequestDetail).mockReturnValue({
      data: draft,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useResourceRequestDetail>);
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", {}, { timeout: 3000 });
    const title = within(dialog).getByLabelText(/Request title/);
    await user.clear(title);
    await user.type(title, "Updated platform role");
    await user.click(within(dialog).getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(updateMutation.mutateAsync).toHaveBeenCalled());
    expect(updateMutation.mutateAsync.mock.calls[0][0]).toMatchObject({
      id: draft.id,
      data: { title: "Updated platform role" },
    });
    expect(syncMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      requestId: draft.id,
      mandatorySkills: [{ skillId: "skill-1", minimumProficiency: 4 }],
    }));
  }, 10000);

  it("records the customer interview requirement when creating a request", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Create request" }));
    const dialog = await screen.findByRole("dialog", {}, { timeout: 3000 });
    await user.type(within(dialog).getByLabelText(/Request title/), "Interview role");
    await user.click(within(dialog).getByLabelText(/Project/));
    await user.click(await screen.findByRole("option", { name: /Digital Harbor/ }));
    fireEvent.change(within(dialog).getByLabelText(/Start date/), { target: { value: "2026-02-01" } });
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "2026-12-31" } });
    await user.click(within(dialog).getByLabelText(/Customer interview required/));
    await user.click(within(dialog).getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(createMutation.mutateAsync).toHaveBeenCalled());
    expect(createMutation.mutateAsync.mock.calls[0][0]).toMatchObject({
      interviewRequired: true,
    });
  }, 20000);

  it("runs the idempotent overdue expiry sweep for an authorized manager", async () => {
    const user = userEvent.setup();
    render(<ResourceRequestsPage />);
    await user.click(screen.getByRole("button", { name: "Expire overdue" }));

    await waitFor(() => expect(expiryMutation.mutateAsync).toHaveBeenCalled());
    expect(await screen.findByText("1 overdue request(s) expired successfully.")).toBeInTheDocument();
  }, 10000);
});
