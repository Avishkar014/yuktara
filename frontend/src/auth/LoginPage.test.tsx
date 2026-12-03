import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";
import { useAuth } from "./AuthProvider";

vi.mock("./AuthProvider", () => ({ useAuth: vi.fn() }));

describe("LoginPage role redirection", () => {
  it("redirects a project manager to projects after login", async () => {
    const login = vi.fn().mockResolvedValue({
      id: "pm-1",
      email: "pm@example.test",
      displayName: "Project Manager",
      employeeId: null,
      roles: ["PROJECT_MANAGER"],
      permissions: ["projects.read"],
    });
    vi.mocked(useAuth).mockReturnValue({
      status: "unauthenticated",
      user: null,
      login,
      logout: vi.fn(),
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useAuth>);

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/projects" element={<div>Project Manager workspace</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Work email/), {
      target: { value: "pm@example.test" },
    });
    fireEvent.change(screen.getByLabelText(/Password/), {
      target: { value: "password123" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Sign in" }).closest("form")!,
    );

    await waitFor(() => {
      expect(screen.getByText("Project Manager workspace")).toBeInTheDocument();
    });
  });
});
