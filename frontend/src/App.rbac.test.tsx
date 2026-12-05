import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const authState = vi.hoisted(() => ({
  status: "authenticated" as "authenticated" | "unauthenticated" | "loading",
  user: null as null | {
    id: string;
    email: string;
    displayName: string;
    employeeId: string | null;
    roles: string[];
    permissions: string[];
  },
}));

vi.mock("./auth/AuthProvider", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    ...authState,
    hasPermission: (permissions: string[]) =>
      Boolean(
        authState.user?.permissions.some((permission) =>
          permissions.includes(permission),
        ),
      ),
    logout: vi.fn(),
    login: vi.fn(),
  }),
}));

vi.mock("./AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => children,
  default: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("./admin/UserManagementPage", () => ({
  UserManagementPage: () => <div>User administration page</div>,
}));
vi.mock("./pages/RoleDashboardPage", () => ({
  RoleDashboardPage: () => <div>Role dashboard page</div>,
}));
vi.mock("./auth/LoginPage", () => ({
  LoginPage: () => <div>Login page</div>,
}));
vi.mock("./resource-requests/ResourceRequestsPage", () => ({
  ResourceRequestsPage: () => <div>Resource requests page</div>,
}));
vi.mock("./employee-directory/EmployeeDirectoryPage", () => ({
  EmployeeDirectoryPage: () => <div>Employee directory page</div>,
}));
vi.mock("./skills-repository/SkillsRepositoryPage", () => ({
  SkillsRepositoryPage: () => <div>Skills repository page</div>,
}));
vi.mock("./allocations/AllocationsPage", () => ({
  AllocationsPage: () => <div>Allocations page</div>,
}));
vi.mock("./projects/ProjectsPage", () => ({
  ProjectsPage: () => <div>Projects page</div>,
}));
vi.mock("./analytics/AnalyticsPage", () => ({
  AnalyticsPage: () => <div>Analytics page</div>,
}));
vi.mock("./audit-logs/AuditLogsPage", () => ({
  AuditLogsPage: () => <div>Audit logs page</div>,
}));
vi.mock("./employees/BulkUploadPage", () => ({
  BulkUploadPage: () => <div>Bulk upload page</div>,
}));
vi.mock("./employees/EmployeeProfilePage", () => ({
  EmployeeProfilePage: () => <div>Employee profile page</div>,
}));

describe("App route authorization", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/");
  });

  it("blocks direct access to the admin user route for an employee", () => {
    authState.user = {
      id: "employee-1",
      email: "employee@example.test",
      displayName: "Employee",
      employeeId: "employee-1",
      roles: ["EMPLOYEE"],
      permissions: ["employees.read.own", "allocations.read"],
    };
    window.history.pushState({}, "", "/admin/users");

    render(<App />);

    expect(screen.getByText(/403.*Access denied/i)).toBeInTheDocument();
    expect(screen.queryByText("User administration page")).not.toBeInTheDocument();
  });

  it("allows the admin user route for an administrator", () => {
    authState.user = {
      id: "admin-1",
      email: "admin@example.test",
      displayName: "Administrator",
      employeeId: null,
      roles: ["ADMIN"],
      permissions: ["users.manage", "audit.read"],
    };
    window.history.pushState({}, "", "/admin/users");

    render(<App />);

    expect(screen.getByText("User administration page")).toBeInTheDocument();
    expect(screen.queryByText(/403.*Access denied/i)).not.toBeInTheDocument();
  });

  it.each([
    ["/employee-directory", "Employee Directory page"],
    ["/projects", "Projects page"],
    ["/analytics", "Analytics page"],
    ["/audit-logs", "Audit logs page"],
    ["/employees/bulk-upload", "Bulk upload page"],
    ["/employees/new", "Employee profile page"],
    ["/employees/employee-1", "Employee profile page"],
    ["/admin/users", "User administration page"],
  ])("blocks direct access to %s for an employee", (path, pageText) => {
    authState.user = {
      id: "employee-1",
      email: "employee@example.test",
      displayName: "Employee",
      employeeId: "employee-1",
      roles: ["EMPLOYEE"],
      permissions: ["employees.read.own", "allocations.read", "skills.read"],
    };
    window.history.pushState({}, "", path);

    render(<App />);

    expect(screen.getByText(/403.*Access denied/i)).toBeInTheDocument();
    expect(screen.queryByText(pageText)).not.toBeInTheDocument();
  });

  it.each([
    ["project", "Project Manager"],
    ["learning", "Learning and Development"],
  ])("allows a read-all role to open an employee profile", (role, label) => {
    authState.user = {
      id: `${role}-1`,
      email: `${role}@example.test`,
      displayName: label,
      employeeId: role === "learning" ? "learning-1" : null,
      roles: [
        role === "project" ? "PROJECT_MANAGER" : "LEARNING_AND_DEVELOPMENT",
      ],
      permissions: ["employees.read.all"],
    };
    window.history.pushState({}, "", "/employees/employee-1");

    render(<App />);

    expect(screen.getByText("Employee profile page")).toBeInTheDocument();
    expect(screen.queryByText(/403.*Access denied/i)).not.toBeInTheDocument();
  });

  it.each([
    ["/resource-requests", "employee", "Resource requests page"],
    ["/employee-directory", "learning", "Employee directory page"],
    ["/skills-repository", "employee", "Skills repository page"],
    ["/allocations", "employee", "Allocations page"],
    ["/projects", "project", "Projects page"],
    ["/analytics", "resource", "Analytics page"],
    ["/audit-logs", "admin", "Audit logs page"],
    ["/employees/new", "resource", "Employee profile page"],
    ["/my-profile", "employee", "Employee profile page"],
    ["/admin/users", "admin", "User administration page"],
  ])("allows an authorized role to open %s directly", (path, role, pageText) => {
    const users = {
      employee: {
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
        ],
      },
      learning: {
        id: "learning-1",
        email: "learning@example.test",
        displayName: "Learning and Development",
        employeeId: "employee-2",
        roles: ["LEARNING_AND_DEVELOPMENT"],
        permissions: ["employees.read.all", "skills.read", "skills.manage"],
      },
      project: {
        id: "project-1",
        email: "project@example.test",
        displayName: "Project Manager",
        employeeId: null,
        roles: ["PROJECT_MANAGER"],
        permissions: [
          "employees.read.all",
          "projects.read",
          "projects.manage",
        ],
      },
      resource: {
        id: "resource-1",
        email: "resource@example.test",
        displayName: "Resource Manager",
        employeeId: null,
        roles: ["RESOURCE_MANAGER"],
        permissions: [
          "employees.read.all",
          "employees.manage",
          "analytics.read",
          "allocations.manage",
        ],
      },
      admin: {
        id: "admin-1",
        email: "admin@example.test",
        displayName: "Administrator",
        employeeId: null,
        roles: ["ADMIN"],
        permissions: [
          "users.manage",
          "audit.read",
          "employees.read.all",
          "employees.manage",
          "projects.read",
          "requests.read",
          "allocations.read",
          "analytics.read",
        ],
      },
    };
    authState.user = users[role as keyof typeof users];
    window.history.pushState({}, "", path);

    render(<App />);

    expect(screen.getByText(pageText)).toBeInTheDocument();
    expect(screen.queryByText(/403.*Access denied/i)).not.toBeInTheDocument();
  });
});
