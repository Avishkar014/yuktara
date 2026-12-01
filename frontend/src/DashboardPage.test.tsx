import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "./DashboardPage";
import { useAuth } from "./auth/AuthProvider";
import {
  useEmployeeDashboard,
  useWorkforceDashboard,
} from "./queries/useDashboards";

vi.mock("./auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("./queries/useDashboards", () => ({
  useWorkforceDashboard: vi.fn(),
  useEmployeeDashboard: vi.fn(),
}));
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  LineChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Line: () => null,
  Bar: () => null,
  CartesianGrid: () => null,
  Cell: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const workforceData = {
  period: { from: "2026-11-01T00:00:00.000Z", to: "2026-12-31T00:00:00.000Z" },
  workforce: {
    totalEmployees: 12,
    eligibleCapacity: 1200,
    allocatedCapacity: 840,
    availableCapacity: 360,
    rawAllocatedCapacity: 840,
    utilizationPercentage: 70,
    availableEmployees: 3,
    partiallyAllocatedEmployees: 6,
    fullyAllocatedEmployees: 3,
  },
  utilizationTrend: [{ name: "Nov 26", utilization: 70 }],
  allocationDistribution: [
    {
      projectId: "project-1",
      projectName: "Digital Harbor",
      projectCode: "DH-1",
      customer: "Internal",
      employeeCount: 5,
      allocationPercentage: 420,
    },
  ],
  upcomingAvailability: [
    {
      employeeId: "employee-1",
      employeeName: "Asha Rao",
      title: "Engineer",
      availableFrom: "2026-12-01T00:00:00.000Z",
      availableCapacity: 40,
    },
  ],
  conflicts: [
    {
      employeeId: "employee-2",
      employeeName: "Vikram Singh",
      title: "Architect",
      allocatedPercentage: 120,
      from: "2026-11-10T00:00:00.000Z",
      to: "2026-12-20T00:00:00.000Z",
    },
  ],
  requests: {
    total: 8,
    pendingApprovals: {
      total: 2,
      averageAgeDays: 4.5,
      items: [
        {
          requestId: "request-1",
          title: "Cloud engineer",
          projectName: "Cloud Modernization",
          priority: 1,
          submittedAt: "2026-11-26T00:00:00.000Z",
          ageDays: 4,
        },
      ],
    },
    byStatus: [{ status: "SUBMITTED", count: 2 }],
    byPriority: [{ status: "1", count: 3 }],
    fulfillmentRisk: {
      total: 1,
      overdue: 0,
      items: [
        {
          requestId: "request-2",
          title: "Data engineer",
          projectName: "Analytics",
          status: "APPROVED",
          priority: 2,
          expectedFulfillmentDate: "2026-12-05T00:00:00.000Z",
          overdue: false,
        },
      ],
    },
  },
  upcomingAllocationEnds: [],
  assumptions: ["Utilization uses eligible capacity."],
};

const employeeData = {
  period: { from: "2026-11-01T00:00:00.000Z", to: "2026-12-31T00:00:00.000Z" },
  profile: {
    completionPercentage: 80,
    completedItems: 8,
    totalItems: 10,
    missingInformation: ["Phone", "Location"],
    missingSkills: [],
    skills: [{ id: "skill-1", name: "React", proficiencyLevel: 5, yearsOfExperience: 6 }],
  },
  allocations: {
    current: [
      {
        id: "allocation-1",
        resourceRequestId: "request-1",
        title: "Platform engineer",
        projectId: "project-1",
        projectName: "Digital Harbor",
        customer: "Internal",
        allocationPercentage: 60,
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-12-31T00:00:00.000Z",
        status: "CONFIRMED" as const,
      },
    ],
    future: [],
    availableCapacity: 40,
    currentAllocatedPercentage: 60,
    capacityConflict: false,
  },
  certificationAlerts: [
    {
      id: "cert-1",
      name: "AWS",
      expiryDate: "2026-12-15T00:00:00.000Z",
      status: "ACTIVE",
      expired: false,
    },
  ],
  opportunities: {
    authorized: true,
    items: [
      {
        id: "request-3",
        title: "Frontend engineer",
        projectName: "Customer Portal",
        dateRangeStart: "2026-12-01T00:00:00.000Z",
        dateRangeEnd: "2027-01-01T00:00:00.000Z",
        allocationPercentage: 80,
      },
    ],
  },
  assumptions: ["Available capacity is floored at zero."],
};

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "manager-1",
        email: "manager@example.test",
        displayName: "Resource Manager",
        employeeId: null,
        roles: ["RESOURCE_MANAGER"],
        permissions: ["analytics.read", "employees.read.all", "employees.read.own"],
      },
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(useWorkforceDashboard).mockReturnValue({
      data: workforceData,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useWorkforceDashboard>);
    vi.mocked(useEmployeeDashboard).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useEmployeeDashboard>);
  });

  it("renders resource manager metrics, conflicts, and persisted approval age", async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Resource Manager Dashboard")).toBeInTheDocument();
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText(/persisted capacity conflict/i)).toBeInTheDocument();
    expect(screen.getByText("Vikram Singh · Architect")).toBeInTheDocument();
    expect(screen.getByText("4 days")).toBeInTheDocument();
    expect(screen.getByText("Cloud engineer")).toBeInTheDocument();
  });

  it("renders the employee self-service dashboard", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "employee-1",
        email: "employee@example.test",
        displayName: "Employee",
        employeeId: "employee-1",
        roles: ["EMPLOYEE"],
        permissions: ["employees.read.own", "requests.read", "allocations.read"],
      },
      hasPermission: (permissions: string[]) =>
        !permissions.includes("analytics.read") && permissions.includes("employees.read.own"),
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(useEmployeeDashboard).mockReturnValue({
      data: employeeData,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useEmployeeDashboard>);

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("My Work Dashboard")).toBeInTheDocument();
    expect(screen.getAllByText("60%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("80%").length).toBeGreaterThan(0);
    expect(screen.getByText("Platform engineer")).toBeInTheDocument();
    expect(screen.getByText("Frontend engineer")).toBeInTheDocument();
  });

  it("shows an unauthorized state instead of restricted dashboard data", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/does not have access/i)).toBeInTheDocument();
    expect(useWorkforceDashboard).toHaveBeenCalledWith(
      expect.anything(),
      false,
    );
    expect(useEmployeeDashboard).toHaveBeenCalledWith(
      expect.anything(),
      false,
    );
  });

  it("presents API failures with a retry action", async () => {
    vi.mocked(useWorkforceDashboard).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isFetching: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useWorkforceDashboard>);

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("passes the selected reporting period to the dashboard query", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    const fromInput = screen.getByLabelText("From") as HTMLInputElement;
    await user.clear(fromInput);
    await user.type(fromInput, "2026-12-01");

    await waitFor(() => {
      expect(useWorkforceDashboard).toHaveBeenLastCalledWith(
        expect.objectContaining({ from: "2026-12-01" }),
        true,
      );
    });
  });
});
