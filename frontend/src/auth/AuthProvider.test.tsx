import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthProvider";
import { hasPermission, refreshSession } from "./session";
import { tokenStore } from "./tokenStore";

vi.mock("./session", () => ({
  refreshSession: vi.fn(),
  loginSession: vi.fn(),
  logoutSession: vi.fn(),
  hasPermission: vi.fn(),
}));

function AuthStateProbe() {
  const { status, user, hasPermission } = useAuth();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="user">{user?.displayName ?? "none"}</span>
      <span data-testid="permission">
        {hasPermission(["allocations.read"]) ? "allowed" : "denied"}
      </span>
    </div>
  );
}

describe("AuthProvider session restoration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tokenStore.clear();
    vi.mocked(hasPermission).mockImplementation(
      (user, permissions) =>
        Boolean(
          user?.permissions.some((permission) =>
            permissions.includes(permission),
          ),
        ),
    );
  });

  it("restores the authenticated user and permissions after a browser refresh", async () => {
    vi.mocked(refreshSession).mockResolvedValue({
      accessToken: "restored-access-token",
      user: {
        id: "employee-1",
        email: "employee@example.test",
        displayName: "Restored Employee",
        employeeId: "employee-1",
        roles: ["EMPLOYEE"],
        permissions: ["allocations.read"],
      },
    });

    render(
      <AuthProvider>
        <AuthStateProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("Restored Employee");
    expect(screen.getByTestId("permission")).toHaveTextContent("allowed");
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });

  it("clears the session when refresh is rejected", async () => {
    tokenStore.set("stale-access-token");
    vi.mocked(refreshSession).mockRejectedValue(
      new Error("refresh session expired"),
    );

    render(
      <AuthProvider>
        <AuthStateProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(tokenStore.get()).toBeNull();
  });
});
