import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditLogsPage } from "./AuditLogsPage";
import { useAuth } from "../auth/AuthProvider";
import { useAuditLogs } from "../queries/useAuditLogs";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../queries/useAuditLogs", () => ({ useAuditLogs: vi.fn() }));

const event = {
  id: "audit-1",
  entityType: "ALLOCATION",
  entityId: "allocation-1",
  action: "CREATE",
  actorId: "manager-1",
  actorDisplayName: "Resource Manager",
  timestamp: "2026-11-30T10:00:00.000Z",
  correlationId: "corr-42",
  ipAddress: "203.0.113.7",
  justification: "Project staffing",
  before: null,
  after: { allocationPercentage: 50 },
  metadata: null,
};

const queryResult = {
  data: { data: [event], page: 1, limit: 20, total: 1, totalPages: 1 },
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
};

describe("AuditLogsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(useAuditLogs).mockReturnValue(
      queryResult as unknown as ReturnType<typeof useAuditLogs>,
    );
  });

  it("renders persisted audit events with actor and correlation ID", () => {
    render(<AuditLogsPage />);

    expect(screen.getByText("Resource Manager")).toBeInTheDocument();
    expect(screen.getByText("corr-42")).toBeInTheDocument();
    expect(screen.getAllByText("CREATE").length).toBeGreaterThan(0);
    expect(screen.getByText("allocation-1")).toBeInTheDocument();
  });

  it("opens the detail dialog with before/after inspection", async () => {
    const user = userEvent.setup();
    render(<AuditLogsPage />);

    await user.click(screen.getByRole("button", { name: /View details/i }));

    expect(screen.getByText("Before")).toBeInTheDocument();
    expect(screen.getByText("After")).toBeInTheDocument();
    expect(screen.getByText(/"allocationPercentage": 50/)).toBeInTheDocument();
    expect(screen.getByText("203.0.113.7")).toBeInTheDocument();
    expect(screen.getByText("Project staffing")).toBeInTheDocument();
  });

  it("hides audit data from unauthorized users and disables the query", () => {
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useAuth>);

    render(<AuditLogsPage />);

    expect(
      screen.getByText(/does not have permission to view audit records/i),
    ).toBeInTheDocument();
    expect(useAuditLogs).toHaveBeenCalledWith(expect.anything(), false);
  });

  it("shows an error state with retry", () => {
    vi.mocked(useAuditLogs).mockReturnValue({
      ...queryResult,
      data: undefined,
      isError: true,
    } as unknown as ReturnType<typeof useAuditLogs>);

    render(<AuditLogsPage />);

    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows an empty state when no events match", () => {
    vi.mocked(useAuditLogs).mockReturnValue({
      ...queryResult,
      data: { data: [], page: 1, limit: 20, total: 0, totalPages: 0 },
    } as unknown as ReturnType<typeof useAuditLogs>);

    render(<AuditLogsPage />);

    expect(screen.getByText(/No audit events match/i)).toBeInTheDocument();
  });

  it("passes entity and action filters to the query", async () => {
    const user = userEvent.setup();
    render(<AuditLogsPage />);

    await user.selectOptions(screen.getByLabelText("Entity type"), "ALLOCATION");
    await user.selectOptions(screen.getByLabelText("Action"), "CREATE");

    await waitFor(() => {
      expect(useAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ entityType: "ALLOCATION", action: "CREATE", page: 1 }),
        true,
      );
    });
  });
});
