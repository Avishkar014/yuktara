import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../api/apiClient";
import { SkillsRepositoryPage } from "../skills-repository/SkillsRepositoryPage";
import { ProjectsPage } from "../projects/ProjectsPage";
import { AnalyticsPage } from "../analytics/AnalyticsPage";

vi.mock("../api/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

vi.mock("../auth/AuthProvider", () => ({
  useAuth: () => ({ hasPermission: () => false }),
}));

vi.mock("../queries/useProjectMutations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../queries/useProjectMutations")>()),
  useCreateProject: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateProject: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe("repository module pages", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads skills from the skills API", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: "skill-1",
            name: "Node.js",
            category: "Technical",
            levelScale: "1-5",
            employeeCount: 2,
          },
        ],
      },
    });

    render(<SkillsRepositoryPage />);

    expect(await screen.findByText("Node.js")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/skills", {
      params: undefined,
    });
  });

  it("loads projects from the projects API", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: "project-1",
            name: "Digital Harbor",
            code: "DH-001",
            customer: "Internal",
            description: "Operations platform",
            status: "ACTIVE",
          },
        ],
      },
    });

    render(<ProjectsPage />);

    expect(await screen.findByText("Digital Harbor")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/projects", {
      params: undefined,
    });
  });

  it("loads database-backed analytics metrics", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: [{ name: "Nov", utilization: 42.5 }],
        metrics: {
          averageUtilization: 42.5,
          activeProjects: 3,
          pendingRequests: 4,
          availableWorkforce: 12,
        },
      },
    });

    render(<AnalyticsPage />);

    await waitFor(() => {
      expect(screen.getByText("42.5%")).toBeInTheDocument();
      expect(screen.getByText("12")).toBeInTheDocument();
    });
    expect(apiClient.get).toHaveBeenCalledWith("/analytics/monthly-utilization");
  });
});
