import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Slider,
  Stack,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  learningApi,
  type LearningRecommendation,
  type LearningRecommendationStatus,
} from "../api/apiClient";

const safeError = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === "string").join("; ");
  }
  return "The learning recommendation could not be updated.";
};

const nextActions: Record<
  LearningRecommendationStatus,
  Array<{
    label: string;
    status: LearningRecommendationStatus;
    progress?: number;
  }>
> = {
  RECOMMENDED: [
    { label: "Accept", status: "ACCEPTED" },
    { label: "Dismiss", status: "DISMISSED" },
  ],
  ACCEPTED: [
    { label: "Start learning", status: "IN_PROGRESS", progress: 1 },
    { label: "Dismiss", status: "DISMISSED" },
  ],
  IN_PROGRESS: [
    { label: "Mark complete", status: "COMPLETED", progress: 100 },
    { label: "Dismiss", status: "DISMISSED" },
  ],
  COMPLETED: [],
  DISMISSED: [],
};

export const LearningRecommendationsSection = () => {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [progressDrafts, setProgressDrafts] = useState<Record<string, number>>(
    {},
  );

  const query = useQuery({
    queryKey: ["learning", "my-recommendations"],
    queryFn: async () =>
      (await learningApi.listMyRecommendations()).data.data,
  });

  const mutation = useMutation({
    mutationFn: async ({
      recommendation,
      status,
      progressPercentage,
    }: {
      recommendation: LearningRecommendation;
      status: LearningRecommendationStatus;
      progressPercentage?: number;
    }) =>
      (
        await learningApi.updateRecommendationStatus(
          recommendation.id,
          status,
          progressPercentage,
        )
      ).data,
    onSuccess: async (_result, variables) => {
      setSuccess(
        `Learning recommendation updated to ${variables.status.replaceAll(
          "_",
          " ",
        )}.`,
      );
      setError("");
      await queryClient.invalidateQueries({
        queryKey: ["learning", "my-recommendations"],
      });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" sx={{ mb: 1 }}>
        My learning recommendations
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Review the identified gap, accept the activity, and track completion.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      {query.isLoading && (
        <Typography color="text.secondary">Loading recommendations...</Typography>
      )}
      {query.isError && (
        <Alert severity="error">Learning recommendations could not be loaded.</Alert>
      )}
      {query.data?.length === 0 && (
        <Alert severity="info">
          No learning recommendations have been assigned to you.
        </Alert>
      )}
      <Stack spacing={1.5}>
        {query.data?.map((recommendation) => (
          <Box
            key={recommendation.id}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 2,
              p: 2,
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              sx={{ justifyContent: "space-between" }}
            >
              <Box>
                <Typography sx={{ fontWeight: 800 }}>
                  {recommendation.skill.name}
                </Typography>
                <Typography variant="body2">
                  Target proficiency: {recommendation.targetProficiency}/5 ·
                  Current: {recommendation.currentProficiency}/5
                </Typography>
              </Box>
              <Chip
                size="small"
                label={recommendation.status.replaceAll("_", " ")}
              />
            </Stack>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {recommendation.gapExplanation}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              <strong>{recommendation.recommendedActivity}</strong> ·{" "}
              {recommendation.provider} · {recommendation.estimatedHours} hours
            </Typography>
            {recommendation.resourceUrl && (
              <Typography
                variant="body2"
                component="a"
                href={recommendation.resourceUrl}
                target="_blank"
                rel="noreferrer"
                sx={{ display: "inline-block", mt: 0.5 }}
              >
                Open learning resource
              </Typography>
            )}
            <LinearProgress
              variant="determinate"
              value={recommendation.progressPercentage}
              sx={{ mt: 1.5, height: 7, borderRadius: 999 }}
            />
            <Typography variant="caption" color="text.secondary">
              {recommendation.progressPercentage}% complete
            </Typography>
            {nextActions[recommendation.status].length > 0 && (
              <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                {nextActions[recommendation.status].map((action) => (
                  <Button
                    key={action.status}
                    size="small"
                    variant={
                      action.status === "DISMISSED" ? "outlined" : "contained"
                    }
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({
                        recommendation,
                        status: action.status,
                        progressPercentage: action.progress,
                      })
                    }
                  >
                    {action.label}
                  </Button>
                ))}
              </Stack>
            )}
            {recommendation.status === "IN_PROGRESS" && (
              <Stack spacing={1} sx={{ mt: 1.5 }}>
                <Slider
                  aria-label={`Progress for ${recommendation.skill.name}`}
                  min={0}
                  max={100}
                  step={5}
                  value={
                    progressDrafts[recommendation.id] ??
                    recommendation.progressPercentage
                  }
                  onChange={(_event, value) =>
                    setProgressDrafts((current) => ({
                      ...current,
                      [recommendation.id]: Array.isArray(value)
                        ? value[0]
                        : value,
                    }))
                  }
                />
                <Button
                  size="small"
                  variant="outlined"
                  disabled={
                    mutation.isPending ||
                    progressDrafts[recommendation.id] === undefined
                  }
                  onClick={() =>
                    mutation.mutate({
                      recommendation,
                      status: "IN_PROGRESS",
                      progressPercentage:
                        progressDrafts[recommendation.id],
                    })
                  }
                >
                  Save progress
                </Button>
              </Stack>
            )}
          </Box>
        ))}
      </Stack>
    </Paper>
  );
};
