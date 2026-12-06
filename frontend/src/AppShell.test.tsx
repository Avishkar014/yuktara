import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";
import { useAuth } from "./auth/AuthProvider";

vi.mock("./auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("./notifications/NotificationsMenu", () => ({
  NotificationsMenu: () => null,
}));
vi.mock("@mui/icons-material", () => {
  const Icon = ({ children }: { children?: React.ReactNode }) => (
    <span>{children}</span>
  );
  return {
    Home: Icon,
    People: Icon,
    Assignment: Icon,
    Layers: Icon,
    Work: Icon,
    Insights: Icon,
    History: Icon,
    Person: Icon,
    UploadFile: Icon,
    AccountCircle: Icon,
    Payments: Icon,
    Menu: Icon,
    Close: Icon,
  };
});

describe("AppShell navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("hides My Profile for an authenticated account without an employee profile", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "admin-1",
        email: "admin@yuktara.local",
        displayName: "Platform Administrator",
        employeeId: null,
        roles: ["ADMIN"],
        permissions: ["employees.read.own"],
      },
      logout: vi.fn(),
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <AppShell><div>Content</div></AppShell>
      </MemoryRouter>,
    );

    expect(screen.queryByText("My Profile")).not.toBeInTheDocument();
  });

  it("shows My Profile when the authenticated account is linked to an employee", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "employee-1",
        email: "employee@example.test",
        displayName: "Employee",
        employeeId: "employee-1",
        roles: ["EMPLOYEE"],
        permissions: ["employees.read.own"],
      },
      logout: vi.fn(),
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <AppShell><div>Content</div></AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByText("My Profile")).toBeInTheDocument();
  });

  it("shows only employee-safe navigation for an employee", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "employee-1",
        email: "employee@example.test",
        displayName: "Employee",
        employeeId: "employee-1",
        roles: ["EMPLOYEE"],
        permissions: [
          "employees.read.own",
          "employees.update.own",
          "skills.read",
          "requests.read",
          "allocations.read",
          "reimbursements.create",
          "reimbursements.read",
        ],
      },
      logout: vi.fn(),
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          [
            "employees.read.own",
            "employees.update.own",
            "skills.read",
            "requests.read",
            "allocations.read",
            "reimbursements.create",
            "reimbursements.read",
          ].includes(permission),
        ),
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <AppShell><div>Content</div></AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByText("My Allocations")).toBeInTheDocument();
    expect(screen.queryByText("User Management")).not.toBeInTheDocument();
    expect(screen.queryByText("Audit Management")).not.toBeInTheDocument();
  });

  it("shows project manager actions without resource-manager or admin actions", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "pm-1",
        email: "pm@example.test",
        displayName: "Project Manager",
        employeeId: null,
        roles: ["PROJECT_MANAGER"],
        permissions: [
          "employees.read.all",
          "skills.read",
          "requests.read",
          "requests.manage",
          "allocations.read",
          "allocations.initiate",
          "projects.read",
          "projects.manage",
        ],
      },
      logout: vi.fn(),
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          [
            "employees.read.all",
            "skills.read",
            "requests.read",
            "requests.manage",
            "allocations.read",
            "allocations.initiate",
            "projects.read",
            "projects.manage",
          ].includes(permission),
        ),
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <AppShell><div>Content</div></AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByText("Allocation Initiation")).toBeInTheDocument();
    expect(screen.getAllByText("Resource Requests").length).toBeGreaterThan(0);
    expect(screen.queryByText("Allocation Management")).not.toBeInTheDocument();
    expect(screen.queryByText("User Management")).not.toBeInTheDocument();
  });

  it("normalizes the legacy learning and development role for navigation", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "ld-1",
        email: "ld@example.test",
        displayName: "Learning and Development",
        employeeId: "employee-1",
        roles: ["LEARNING_DEVELOPMENT"],
        permissions: [
          "employees.read.all",
          "skills.read",
          "skills.manage",
          "learning.recommendations.read",
          "learning.recommendations.manage",
        ],
      },
      logout: vi.fn(),
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          [
            "employees.read.all",
            "skills.read",
            "skills.manage",
            "learning.recommendations.read",
            "learning.recommendations.manage",
          ].includes(
            permission,
          ),
        ),
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <AppShell><div>Content</div></AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByText("Skill Gap Analysis")).toBeInTheDocument();
    expect(screen.getAllByText("Learning Recommendations").length).toBeGreaterThan(0);
    expect(screen.queryByText("Allocation Management")).not.toBeInTheDocument();
    expect(screen.queryByText("User Management")).not.toBeInTheDocument();
  });

  it("shows the union of navigation for a multi-role user", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "multi-1",
        email: "multi@example.test",
        displayName: "Multi Role User",
        employeeId: "employee-1",
        roles: ["PROJECT_MANAGER", "LEARNING_AND_DEVELOPMENT"],
        permissions: [
          "projects.read",
          "requests.read",
          "allocations.read",
          "allocations.initiate",
          "employees.read.all",
          "skills.read",
          "skills.manage",
          "learning.recommendations.read",
          "learning.recommendations.manage",
        ],
      },
      logout: vi.fn(),
      hasPermission: (permissions: string[]) =>
        permissions.some((permission) =>
          [
            "projects.read",
            "requests.read",
            "allocations.read",
            "allocations.initiate",
            "employees.read.all",
            "skills.read",
            "skills.manage",
            "learning.recommendations.read",
            "learning.recommendations.manage",
          ].includes(permission),
        ),
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter>
        <AppShell><div>Content</div></AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Skill Gap Analysis")).toBeInTheDocument();
    expect(screen.queryByText("User Management")).not.toBeInTheDocument();
  });
});
