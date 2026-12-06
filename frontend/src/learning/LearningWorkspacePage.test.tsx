import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { employeeApi, learningApi } from "../api/apiClient";
import { LearningWorkspacePage } from "./LearningWorkspacePage";

vi.mock("../api/apiClient", () => ({
  employeeApi: {
    listEmployees: vi.fn(),
  },
  learningApi: {
    analyzeSkillGaps: vi.fn(),
    listRecommendations: vi.fn(),
    createRecommendation: vi.fn(),
  },
}));

const employee = {
  id: "employee-1",
  employeeNumber: "E1001",
  firstName: "Asha",
  lastName: "Rao",
  email: "asha@example.test",
};

const gap = {
  employeeId: "employee-1",
  skillId: "skill-typescript",
  skillName: "TypeScript",
  skillCategory: "Programming languages",
  currentProficiency: 2,
  targetProficiency: 4,
  proficiencyGap: 2,
  severity: "MEDIUM" as const,
  suggestedPriority: 2,
  explanation:
    "TypeScript is required at proficiency 4/5 by Digital Harbor; Asha Rao has TypeScript proficiency 2/5.",
  careerInterestAligned: true,
  domainExperienceRelevant: false,
  sources: [
    {
      resourceRequestId: "request-1",
      resourceRequestTitle: "Senior Backend Engineer",
      projectName: "Digital Harbor",
      mandatory: true,
      minimumProficiency: 4,
      requiredDomain: null,
    },
  ],
};

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <LearningWorkspacePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("LearningWorkspacePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(employeeApi.listEmployees).mockResolvedValue({
      data: {
        data: [employee],
        page: 1,
        limit: 100,
        total: 1,
        totalPages: 1,
      },
    } as never);
    vi.mocked(learningApi.analyzeSkillGaps).mockResolvedValue({
      data: {
        employeeId: "employee-1",
        employeeName: "Asha Rao",
        gaps: [gap],
        summary: { high: 0, medium: 1, low: 0, total: 1 },
      },
    } as never);
    vi.mocked(learningApi.listRecommendations).mockResolvedValue({
      data: { data: [], page: 1, limit: 20, total: 0, totalPages: 0 },
    } as never);
    vi.mocked(learningApi.createRecommendation).mockResolvedValue({
      data: { id: "recommendation-1" },
    } as never);
  });

  it("shows an employee skill-gap explanation and severity", async () => {
    renderPage();
    await waitFor(() => expect(employeeApi.listEmployees).toHaveBeenCalled());
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: /Asha Rao/ }));

    expect(await screen.findByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText("MEDIUM")).toBeInTheDocument();
    expect(screen.getByText(/TypeScript is required at proficiency 4\/5/)).toBeInTheDocument();
  });

  it("validates and creates a learning recommendation", async () => {
    renderPage();
    await waitFor(() => expect(employeeApi.listEmployees).toHaveBeenCalled());
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: /Asha Rao/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Assign learning" }));

    fireEvent.click(screen.getByRole("button", { name: "Assign recommendation" }));
    expect(
      await screen.findByText("Provider is required."),
    ).toBeInTheDocument();
    expect(learningApi.createRecommendation).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox", { name: /Provider/ }), {
      target: { value: "Internal Academy" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Assign recommendation" }));

    await waitFor(() =>
      expect(learningApi.createRecommendation).toHaveBeenCalledWith(
        expect.objectContaining({
          employeeId: "employee-1",
          skillId: "skill-typescript",
          currentProficiency: 2,
          targetProficiency: 4,
          provider: "Internal Academy",
          gapSeverity: "MEDIUM",
        }),
      ),
    );
  });
});
