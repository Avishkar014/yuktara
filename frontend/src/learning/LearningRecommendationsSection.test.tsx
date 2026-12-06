import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { learningApi } from "../api/apiClient";
import { LearningRecommendationsSection } from "./LearningRecommendationsSection";

vi.mock("../api/apiClient", () => ({
  learningApi: {
    listMyRecommendations: vi.fn(),
    updateRecommendationStatus: vi.fn(),
  },
}));

const recommendation = {
  id: "recommendation-1",
  employeeId: "employee-1",
  skillId: "skill-typescript",
  currentProficiency: 2,
  targetProficiency: 4,
  recommendedActivity: "Advanced TypeScript workshop",
  provider: "Internal Academy",
  resourceUrl: null,
  estimatedHours: 12,
  priority: 1,
  progressPercentage: 0,
  status: "RECOMMENDED" as const,
  targetCompletionDate: null,
  gapSeverity: "HIGH" as const,
  gapExplanation: "TypeScript is required at proficiency 4/5.",
  sourceResourceRequestId: "request-1",
  assignedById: "ld-user-1",
  createdAt: "2026-12-06T10:00:00.000Z",
  updatedAt: "2026-12-06T10:00:00.000Z",
  employee: {
    id: "employee-1",
    employeeNumber: "E1001",
    firstName: "Asha",
    lastName: "Rao",
    email: "asha@example.test",
  },
  skill: { id: "skill-typescript", name: "TypeScript", category: "Programming" },
  assignedBy: {
    id: "ld-user-1",
    displayName: "L&D Manager",
    email: "ld@example.test",
  },
  sourceResourceRequest: null,
};

const renderSection = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LearningRecommendationsSection />
    </QueryClientProvider>,
  );
};

describe("LearningRecommendationsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(learningApi.listMyRecommendations).mockResolvedValue({
      data: { data: [recommendation] },
    } as never);
    vi.mocked(learningApi.updateRecommendationStatus).mockResolvedValue({
      data: { ...recommendation, status: "ACCEPTED" },
    } as never);
  });

  it("shows the gap explanation and target proficiency", async () => {
    renderSection();

    expect(await screen.findByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText(/Target proficiency: 4\/5/)).toBeInTheDocument();
    expect(screen.getByText(/TypeScript is required at proficiency 4\/5/)).toBeInTheDocument();
  });

  it("allows the employee to accept a recommendation", async () => {
    renderSection();
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));

    await waitFor(() =>
      expect(learningApi.updateRecommendationStatus).toHaveBeenCalledWith(
        "recommendation-1",
        "ACCEPTED",
        undefined,
      ),
    );
  });

  it("allows the employee to save progress while learning", async () => {
    vi.mocked(learningApi.listMyRecommendations).mockResolvedValue({
      data: {
        data: [
          {
            ...recommendation,
            status: "IN_PROGRESS",
            progressPercentage: 25,
          },
        ],
      },
    } as never);
    renderSection();

    const slider = await screen.findByRole("slider", {
      name: "Progress for TypeScript",
    });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));

    await waitFor(() =>
      expect(learningApi.updateRecommendationStatus).toHaveBeenCalledWith(
        "recommendation-1",
        "IN_PROGRESS",
        30,
      ),
    );
  });
});
