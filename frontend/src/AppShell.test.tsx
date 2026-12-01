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
});
