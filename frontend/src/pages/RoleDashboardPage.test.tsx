import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { useAuth } from "../auth/AuthProvider";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));

const mockAuth = (roles: string[], permissions: string[]) =>
  vi.mocked(useAuth).mockReturnValue({
    user: {
      id: "user-1",
      email: "user@example.test",
      displayName: "Test User",
      employeeId: roles.includes("EMPLOYEE") ? "employee-1" : null,
      roles,
      permissions,
    },
    hasPermission: (required: string[]) =>
      required.some((permission) => permissions.includes(permission)),
  } as unknown as ReturnType<typeof useAuth>);

describe("RoleDashboardPage", () => {
  it("shows employee-specific cards for an employee", () => {
    mockAuth(["EMPLOYEE"], [
      "employees.read.own",
      "allocations.read",
      "skills.read",
    ]);

    render(
      <MemoryRouter>
        <RoleDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Employee workspace")).toBeInTheDocument();
    expect(screen.getByText("My Profile")).toBeInTheDocument();
    expect(screen.getByText("My Allocations")).toBeInTheDocument();
  });

  it("shows project-manager cards including allocation initiation", () => {
    mockAuth(["PROJECT_MANAGER"], [
      "projects.read",
      "requests.read",
      "allocations.read",
      "allocations.initiate",
    ]);

    render(
      <MemoryRouter>
        <RoleDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Project Manager workspace")).toBeInTheDocument();
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Allocation Initiation")).toBeInTheDocument();
  });

  it("safely handles an authenticated user without a role", () => {
    mockAuth([], []);

    render(
      <MemoryRouter>
        <RoleDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("No platform role assigned")).toBeInTheDocument();
  });
});
