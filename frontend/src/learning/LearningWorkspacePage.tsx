import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  employeeApi,
  learningApi,
  type CreateLearningRecommendationData,
  type LearningRecommendationStatus,
  type SkillGap,
  type SkillGapSeverity,
} from "../api/apiClient";
import { PageHeader } from "../components/enterprise/PageHeader";

const severityColor: Record<
  SkillGapSeverity,
  "success" | "warning" | "error"
> = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "error",
};

const statusColor: Record<
  LearningRecommendationStatus,
  "default" | "info" | "success" | "warning"
> = {
  RECOMMENDED: "default",
  ACCEPTED: "info",
  IN_PROGRESS: "warning",
  COMPLETED: "success",
  DISMISSED: "default",
};

const safeError = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === "string").join("; ");
  }
  return "The request could not be completed. Please try again.";
};

type RecommendationForm = {
  recommendedActivity: string;
  provider: string;
  resourceUrl: string;
  estimatedHours: string;
  priority: string;
  targetCompletionDate: string;
};

const emptyForm: RecommendationForm = {
  recommendedActivity: "",
  provider: "",
  resourceUrl: "",
  estimatedHours: "8",
  priority: "3",
  targetCompletionDate: "",
};

export const LearningWorkspacePage = () => {
  const queryClient = useQueryClient();
  const [employeeId, setEmployeeId] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    LearningRecommendationStatus | ""
  >("");
  const [selectedGap, setSelectedGap] = useState<SkillGap | null>(null);
  const [form, setForm] = useState<RecommendationForm>(emptyForm);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const employeesQuery = useQuery({
    queryKey: ["learning", "employees"],
    queryFn: async () =>
      (await employeeApi.listEmployees({ status: "ACTIVE", limit: 100 })).data
        .data,
  });

  const gapQuery = useQuery({
    queryKey: ["learning", "skill-gaps", employeeId],
    queryFn: async () =>
      (await learningApi.analyzeSkillGaps(employeeId)).data,
    enabled: Boolean(employeeId),
  });

  const recommendationsQuery = useQuery({
    queryKey: ["learning", "recommendations", employeeId, statusFilter],
    queryFn: async () =>
      (
        await learningApi.listRecommendations({
          employeeId: employeeId || undefined,
          status: statusFilter || undefined,
        })
      ).data.data,
    enabled: Boolean(employeeId),
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateLearningRecommendationData) =>
      (await learningApi.createRecommendation(data)).data,
    onSuccess: async () => {
      setSuccess("Learning recommendation assigned.");
      setFormError("");
      setSelectedGap(null);
      setForm(emptyForm);
      await queryClient.invalidateQueries({
        queryKey: ["learning", "recommendations"],
      });
    },
    onError: (error) => setFormError(safeError(error)),
  });

  const employees = useMemo(
    () => employeesQuery.data ?? [],
    [employeesQuery.data],
  );
  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee.id === employeeId),
    [employees, employeeId],
  );

  const openAssignment = (gap: SkillGap) => {
    setSelectedGap(gap);
    setForm({
      recommendedActivity: `${gap.skillName} proficiency development`,
      provider: "",
      resourceUrl: "",
      estimatedHours: "8",
      priority: String(gap.suggestedPriority),
      targetCompletionDate: "",
    });
    setFormError("");
    setSuccess("");
  };

  const submitAssignment = () => {
    if (!selectedGap || !employeeId) return;
    const estimatedHours = Number(form.estimatedHours);
    if (form.recommendedActivity.trim().length < 3) {
      setFormError("Learning activity must contain at least 3 characters.");
      return;
    }
    if (form.provider.trim().length < 2) {
      setFormError("Provider is required.");
      return;
    }
    if (!Number.isInteger(estimatedHours) || estimatedHours < 1) {
      setFormError("Estimated hours must be a positive whole number.");
      return;
    }
    if (form.resourceUrl && !/^https?:\/\//i.test(form.resourceUrl.trim())) {
      setFormError("Resource URL must start with http:// or https://.");
      return;
    }
    createMutation.mutate({
      employeeId,
      skillId: selectedGap.skillId,
      currentProficiency: selectedGap.currentProficiency,
      targetProficiency: selectedGap.targetProficiency,
      recommendedActivity: form.recommendedActivity.trim(),
      provider: form.provider.trim(),
      resourceUrl: form.resourceUrl.trim() || undefined,
      estimatedHours,
      priority: Number(form.priority),
      targetCompletionDate: form.targetCompletionDate || undefined,
      gapSeverity: selectedGap.severity,
      gapExplanation: selectedGap.explanation,
      sourceResourceRequestId: selectedGap.sources[0]?.resourceRequestId,
    });
  };

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 } }}>
      <Stack spacing={2.5}>
        <PageHeader
          eyebrow="Capability development"
          title="Learning & Development Workspace"
          description="Analyze employee skill gaps, assign learning activities, and track recommendation progress against active workforce demand."
        />

        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2} sx={{ alignItems: "center" }}>
            <Grid size={{ xs: 12, md: 5 }}>
              <TextField
                select
                fullWidth
                label="Employee"
                value={employeeId}
                onChange={(event) => {
                  setEmployeeId(event.target.value);
                  setStatusFilter("");
                  setSuccess("");
                }}
              >
                {employees.map((employee) => (
                  <MenuItem key={employee.id} value={employee.id}>
                    {employee.firstName} {employee.lastName} ·{" "}
                    {employee.employeeNumber}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField
                select
                fullWidth
                label="Recommendation status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value as LearningRecommendationStatus | "",
                  )
                }
              >
                <MenuItem value="">All statuses</MenuItem>
                {(
                  [
                    "RECOMMENDED",
                    "ACCEPTED",
                    "IN_PROGRESS",
                    "COMPLETED",
                    "DISMISSED",
                  ] as LearningRecommendationStatus[]
                ).map((status) => (
                  <MenuItem key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            {gapQuery.data && (
              <Grid size={{ xs: 12, md: 4 }}>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                  <Chip
                    size="small"
                    color="error"
                    label={`${gapQuery.data.summary.high} high`}
                  />
                  <Chip
                    size="small"
                    color="warning"
                    label={`${gapQuery.data.summary.medium} medium`}
                  />
                  <Chip
                    size="small"
                    color="success"
                    label={`${gapQuery.data.summary.low} low`}
                  />
                </Stack>
              </Grid>
            )}
          </Grid>
        </Paper>

        {success && <Alert severity="success">{success}</Alert>}
        {employeesQuery.isError && (
          <Alert severity="error">Employee list could not be loaded.</Alert>
        )}

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Skill-gap overview
          </Typography>
          {!employeeId && (
            <Alert severity="info">Select an employee to analyze skill gaps.</Alert>
          )}
          {employeeId && gapQuery.isLoading && (
            <Box sx={{ display: "grid", placeItems: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          )}
          {employeeId && gapQuery.isError && (
            <Alert severity="error">Skill-gap analysis could not be loaded.</Alert>
          )}
          {employeeId && gapQuery.data?.gaps.length === 0 && (
            <Alert severity="success">
              {selectedEmployee?.firstName ?? "This employee"} has no recorded
              proficiency gaps against current project requirements.
            </Alert>
          )}
          {gapQuery.data && gapQuery.data.gaps.length > 0 && (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Skill</TableCell>
                    <TableCell>Current → Target</TableCell>
                    <TableCell>Severity</TableCell>
                    <TableCell>Explanation</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {gapQuery.data.gaps.map((gap) => (
                    <TableRow key={gap.skillId} hover>
                      <TableCell>
                        <Typography sx={{ fontWeight: 700 }}>
                          {gap.skillName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {gap.skillCategory}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {gap.currentProficiency}/5 → {gap.targetProficiency}/5
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={severityColor[gap.severity]}
                          label={gap.severity}
                        />
                      </TableCell>
                      <TableCell sx={{ maxWidth: 560 }}>
                        <Typography variant="body2">
                          {gap.explanation}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => openAssignment(gap)}
                        >
                          Assign learning
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Learning recommendations
          </Typography>
          {!employeeId ? (
            <Typography color="text.secondary">
              Select an employee to track recommendations.
            </Typography>
          ) : recommendationsQuery.isLoading ? (
            <Box sx={{ display: "grid", placeItems: "center", py: 3 }}>
              <CircularProgress />
            </Box>
          ) : recommendationsQuery.data?.length ? (
            <Stack spacing={1.5}>
              {recommendationsQuery.data.map((recommendation) => (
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
                    direction={{ xs: "column", md: "row" }}
                    spacing={2}
                    sx={{ justifyContent: "space-between" }}
                  >
                    <Box>
                      <Typography sx={{ fontWeight: 800 }}>
                        {recommendation.skill.name}
                      </Typography>
                      <Typography variant="body2">
                        {recommendation.recommendedActivity} ·{" "}
                        {recommendation.provider}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {recommendation.currentProficiency}/5 →{" "}
                        {recommendation.targetProficiency}/5 ·{" "}
                        {recommendation.estimatedHours} hours
                      </Typography>
                    </Box>
                    <Chip
                      label={recommendation.status.replaceAll("_", " ")}
                      color={statusColor[recommendation.status]}
                    />
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={recommendation.progressPercentage}
                    sx={{ mt: 1.5, height: 7, borderRadius: 999 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {recommendation.progressPercentage}% complete
                  </Typography>
                </Box>
              ))}
            </Stack>
          ) : (
            <Alert severity="info">
              No learning recommendations are assigned for this employee.
            </Alert>
          )}
        </Paper>
      </Stack>

      <Dialog
        open={Boolean(selectedGap)}
        onClose={() => setSelectedGap(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Assign learning · {selectedGap?.skillName}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info">{selectedGap?.explanation}</Alert>
            <TextField
              label="Recommended learning activity"
              required
              fullWidth
              value={form.recommendedActivity}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  recommendedActivity: event.target.value,
                }))
              }
            />
            <TextField
              label="Provider"
              required
              fullWidth
              value={form.provider}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  provider: event.target.value,
                }))
              }
            />
            <TextField
              label="Resource URL"
              fullWidth
              value={form.resourceUrl}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  resourceUrl: event.target.value,
                }))
              }
            />
            <TextField
              label="Estimated hours"
              type="number"
              required
              value={form.estimatedHours}
              slotProps={{ htmlInput: { min: 1, max: 1000 } }}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  estimatedHours: event.target.value,
                }))
              }
            />
            <TextField
              select
              label="Priority"
              value={form.priority}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  priority: event.target.value,
                }))
              }
            >
              {[1, 2, 3, 4, 5].map((priority) => (
                <MenuItem key={priority} value={priority}>
                  {priority}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Target completion date"
              type="date"
              value={form.targetCompletionDate}
              slotProps={{ inputLabel: { shrink: true } }}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  targetCompletionDate: event.target.value,
                }))
              }
            />
            {formError && <Alert severity="error">{formError}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedGap(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={createMutation.isPending}
            onClick={submitAssignment}
          >
            {createMutation.isPending ? "Assigning..." : "Assign recommendation"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};
