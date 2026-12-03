import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PermissionGuard } from "./PermissionGuard";
import { useAuth } from "./AuthProvider";

vi.mock("./AuthProvider", () => ({ useAuth: vi.fn() }));

const mockAuth = (permissions: string[], roles: string[]) =>
  vi.mocked(useAuth).mockReturnValue({
    user: {
      id: "user-1",
      email: "user@example.test",
      displayName: "Test User",
      employeeId: "employee-1",
      roles,
      permissions,
    },
    hasPermission: (required: string[]) =>
      required.some((permission) => permissions.includes(permission)),
  } as unknown as ReturnType<typeof useAuth>);

describe("PermissionGuard", () => {
  it("blocks an employee from admin-only functionality", () => {
    mockAuth(["employees.read.own"], ["EMPLOYEE"]);

    render(
      <MemoryRouter>
        <PermissionGuard anyOf={["users.manage"]} roles={["ADMIN"]}>
          <div>Admin content</div>
        </PermissionGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText(/403 — Access denied/)).toBeInTheDocument();
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  it("allows a resource manager to use approval functionality", () => {
    mockAuth(["requests.approve"], ["RESOURCE_MANAGER"]);

    render(
      <MemoryRouter>
        <PermissionGuard anyOf={["requests.approve"]}>
          <div>Approval content</div>
        </PermissionGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText("Approval content")).toBeInTheDocument();
  });

  it("allows a multi-role administrator with employee access", () => {
    mockAuth(
      ["users.manage", "employees.read.own"],
      ["ADMIN", "EMPLOYEE"],
    );

    render(
      <MemoryRouter>
        <PermissionGuard
          anyOf={["users.manage"]}
          roles={["ADMIN"]}
          requireEmployeeProfile
        >
          <div>Admin employee content</div>
        </PermissionGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText("Admin employee content")).toBeInTheDocument();
  });

  it("allows access when any assigned role contributes a required permission", () => {
    mockAuth(
      ["skills.read", "skills.manage"],
      ["EMPLOYEE", "LEARNING_AND_DEVELOPMENT"],
    );

    render(
      <MemoryRouter>
        <PermissionGuard anyOf={["skills.manage"]}>
          <div>Skill management content</div>
        </PermissionGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText("Skill management content")).toBeInTheDocument();
  });
});
