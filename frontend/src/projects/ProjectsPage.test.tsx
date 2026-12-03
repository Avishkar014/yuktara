import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import { useCreateProject, useUpdateProject } from "../queries/useProjectMutations";
import { ProjectsPage } from "./ProjectsPage";

vi.mock("../api/apiClient", () => ({
  apiClient: { get: vi.fn() },
}));

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../queries/useProjectMutations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../queries/useProjectMutations")>()),
  useCreateProject: vi.fn(),
  useUpdateProject: vi.fn(),
}));

const project = {
  id: "project-1",
  name: "Digital Harbor",
  code: "DH-001",
  customer: "Acme",
  description: "Operations platform",
  startDate: "2026-01-01T00:00:00.000Z",
  endDate: "2026-12-31T00:00:00.000Z",
  status: "ACTIVE",
};

const createMutation = { mutateAsync: vi.fn(), isPending: false };
const updateMutation = { mutateAsync: vi.fn(), isPending: false };

describe("ProjectsPage management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: (permissions: string[]) => permissions.includes("projects.manage"),
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(apiClient.get).mockResolvedValue({ data: { data: [project], total: 1 } } as never);
    createMutation.mutateAsync.mockResolvedValue(project);
    updateMutation.mutateAsync.mockResolvedValue(project);
    vi.mocked(useCreateProject).mockReturnValue(createMutation as never);
    vi.mocked(useUpdateProject).mockReturnValue(updateMutation as never);
  });

  it("creates a project after validating the required name and refreshes the list", async () => {
    const user = userEvent.setup();
    render(<ProjectsPage />);

    await screen.findByText("Digital Harbor");
    await user.click(screen.getByRole("button", { name: "Create project" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create project" }));
    expect(await screen.findByText("Project name is required")).toBeInTheDocument();
    expect(createMutation.mutateAsync).not.toHaveBeenCalled();

    fireEvent.change(
      within(screen.getByRole("dialog")).getByRole("textbox", { name: /Project name/ }),
      { target: { value: "New Workforce Portal" } },
    );
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create project" }));
    await waitFor(() => expect(createMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "New Workforce Portal", status: "ACTIVE" }),
    ));
    expect(await screen.findByText("Project created successfully.")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("edits an existing project and reports date-range validation errors", async () => {
    const user = userEvent.setup();
    render(<ProjectsPage />);
    await screen.findByText("Digital Harbor");
    await user.click(screen.getByRole("button", { name: "Edit Digital Harbor" }));

    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-31" } });
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-01-01" } });
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("End date must be on or after the start date")).toBeInTheDocument();
    expect(updateMutation.mutateAsync).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2027-01-01" } });
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(updateMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "project-1",
        data: expect.objectContaining({ name: "Digital Harbor", endDate: "2027-01-01" }),
      }),
    ));
  });

  it("hides project management controls without projects.manage permission", async () => {
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useAuth>);
    render(<ProjectsPage />);

    await screen.findByText("Digital Harbor");
    expect(screen.queryByRole("button", { name: "Create project" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Digital Harbor" })).not.toBeInTheDocument();
  });
});
