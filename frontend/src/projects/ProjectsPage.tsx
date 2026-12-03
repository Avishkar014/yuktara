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
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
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
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { apiClient } from "../api/apiClient";
import type { ProjectReference, ProjectStatus } from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import {
  PROJECT_STATUSES,
  projectFormSchema,
  useCreateProject,
  useUpdateProject,
  type ProjectFormValues,
} from "../queries/useProjectMutations";

type Project = ProjectReference & { description: string };
type FormFieldErrors = Partial<Record<keyof ProjectFormValues, string>>;

const emptyForm = (): ProjectFormValues => ({
  name: "",
  code: "",
  customer: "",
  description: "",
  startDate: "",
  endDate: "",
  status: "ACTIVE",
});

const statusLabels: Record<ProjectStatus, string> = {
  ACTIVE: "Active",
  PLANNING: "Planning",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const dateInput = (value?: string | null) => value?.slice(0, 10) ?? "";

function getApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join(", ");
    if (typeof message === "string") return message;
    if (error.response?.status === 403) return "You are not authorized to manage projects.";
    if (error.response?.status === 409) return "That project code is already in use.";
  }
  return "The project could not be saved. Please try again.";
}

export const ProjectsPage = () => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(["projects.manage"]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form, setForm] = useState<ProjectFormValues>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  const [apiError, setApiError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const saving = createProject.isPending || updateProject.isPending;

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const response = await apiClient.get("/projects", {
        params: filterStatus ? { status: filterStatus } : undefined,
      });
      const payload = response.data as Project[] | { data?: Project[] };
      setProjects(Array.isArray(payload) ? payload : payload.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    const timerId = window.setTimeout(() => void fetchProjects(), 0);
    return () => window.clearTimeout(timerId);
  }, [fetchProjects]);

  const openCreate = () => {
    setEditingProject(null);
    setForm(emptyForm());
    setFieldErrors({});
    setApiError("");
    setDialogOpen(true);
  };

  const openEdit = (project: Project) => {
    setEditingProject(project);
    setForm({
      name: project.name,
      code: project.code === project.id ? "" : project.code,
      customer: project.customer === "Internal" ? "" : project.customer,
      description:
        project.description === "No description provided." ? "" : project.description,
      startDate: dateInput(project.startDate),
      endDate: dateInput(project.endDate),
      status: PROJECT_STATUSES.includes(project.status as ProjectStatus)
        ? (project.status as ProjectStatus)
        : "ACTIVE",
    });
    setFieldErrors({});
    setApiError("");
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialogOpen(false);
    setEditingProject(null);
    setApiError("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError("");
    const result = projectFormSchema.safeParse(form);
    if (!result.success) {
      const nextErrors: FormFieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof ProjectFormValues | undefined;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    try {
      if (editingProject) {
        await updateProject.mutateAsync({ id: editingProject.id, data: result.data });
        setSuccessMessage("Project updated successfully.");
      } else {
        await createProject.mutateAsync(result.data);
        setSuccessMessage("Project created successfully.");
      }
      setDialogOpen(false);
      setEditingProject(null);
      await fetchProjects();
    } catch (saveError) {
      setApiError(getApiError(saveError));
    }
  };

  const exportProjects = () => {
    const csv = [
      ["Project", "Code", "Customer", "Status"],
      ...projects.map((project) => [project.name, project.code, project.customer, project.status]),
    ]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "yuktara-projects.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const setValue = <K extends keyof ProjectFormValues>(
    key: K,
    value: ProjectFormValues[K],
  ) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }));
  };

  if (loading) {
    return (
      <Box sx={{ pt: 4, textAlign: "center" }}>
        <CircularProgress size={24} />
        <Typography variant="body2" sx={{ mt: 1 }}>Loading projects...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Container sx={{ pt: 6, textAlign: "center" }}>
        <Typography color="error" sx={{ mb: 2 }}>Unable to load projects.</Typography>
        <Button variant="contained" onClick={() => void fetchProjects()}>Retry</Button>
      </Container>
    );
  }

  return (
    <Container sx={{ pt: 3, pb: 4 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Projects</Typography>
          <Typography variant="body2" color="text.secondary">
            Manage project details and customer information.
          </Typography>
        </Box>
        {canManage && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Create project
          </Button>
        )}
      </Box>

      <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <TextField
          select
          value={filterStatus}
          onChange={(event) => setFilterStatus(event.target.value)}
          label="Filter by status"
          size="small"
          sx={{ minWidth: { xs: "100%", sm: 220 } }}
        >
          <MenuItem value="">All statuses</MenuItem>
          {PROJECT_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>{statusLabels[status]}</MenuItem>
          ))}
        </TextField>
        <Button variant="outlined" onClick={exportProjects} disabled={!projects.length}>Export</Button>
      </Box>

      <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <TableCell>Project name</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Start date</TableCell>
              <TableCell>End date</TableCell>
              <TableCell>Status</TableCell>
              {canManage && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {projects.map((project) => (
              <TableRow key={project.id} hover>
                <TableCell sx={{ fontWeight: 600 }}>{project.name}</TableCell>
                <TableCell>{project.code}</TableCell>
                <TableCell>{project.customer}</TableCell>
                <TableCell sx={{ maxWidth: 280 }}>{project.description}</TableCell>
                <TableCell>{dateInput(project.startDate) || "—"}</TableCell>
                <TableCell>{dateInput(project.endDate) || "—"}</TableCell>
                <TableCell>
                  <Chip
                    label={statusLabels[project.status as ProjectStatus] ?? project.status}
                    size="small"
                    color={project.status === "ACTIVE" ? "success" : project.status === "PLANNING" ? "info" : "default"}
                  />
                </TableCell>
                {canManage && (
                  <TableCell align="right">
                    <IconButton aria-label={`Edit ${project.name}`} onClick={() => openEdit(project)} size="small">
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {projects.length === 0 && (
              <TableRow>
                <TableCell colSpan={canManage ? 8 : 7} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    {filterStatus ? "No projects match this status." : "No projects found."}
                  </Typography>
                  {canManage && !filterStatus && (
                    <Button sx={{ mt: 1 }} startIcon={<AddIcon />} onClick={openCreate}>Create your first project</Button>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submit} noValidate>
          <DialogTitle>{editingProject ? "Edit project" : "Create project"}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {apiError && <Alert severity="error">{apiError}</Alert>}
              <TextField
                label="Project name"
                value={form.name}
                onChange={(event) => setValue("name", event.target.value)}
                error={Boolean(fieldErrors.name)}
                helperText={fieldErrors.name}
                required
                autoFocus
                fullWidth
              />
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                <TextField label="Project code" value={form.code ?? ""} onChange={(event) => setValue("code", event.target.value)} error={Boolean(fieldErrors.code)} helperText={fieldErrors.code || "Optional; must be unique."} fullWidth />
                <TextField label="Customer / client" value={form.customer ?? ""} onChange={(event) => setValue("customer", event.target.value)} error={Boolean(fieldErrors.customer)} helperText={fieldErrors.customer} fullWidth />
                <TextField
                  select
                  label="Status"
                  value={form.status}
                  onChange={(event) => setValue("status", event.target.value as ProjectStatus)}
                  fullWidth
                >
                  {PROJECT_STATUSES.map((status) => (
                    <MenuItem key={status} value={status}>{statusLabels[status]}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Start date"
                  type="date"
                  value={form.startDate ?? ""}
                  onChange={(event) => setValue("startDate", event.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  fullWidth
                />
                <TextField
                  label="End date"
                  type="date"
                  value={form.endDate ?? ""}
                  onChange={(event) => setValue("endDate", event.target.value)}
                  error={Boolean(fieldErrors.endDate)}
                  helperText={fieldErrors.endDate}
                  slotProps={{ inputLabel: { shrink: true } }}
                  fullWidth
                />
              </Box>
              <TextField
                label="Description"
                value={form.description ?? ""}
                onChange={(event) => setValue("description", event.target.value)}
                error={Boolean(fieldErrors.description)}
                helperText={fieldErrors.description}
                multiline
                minRows={3}
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={closeDialog} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? <CircularProgress size={20} color="inherit" /> : editingProject ? "Save changes" : "Create project"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={4000}
        onClose={() => setSuccessMessage("")}
        message={successMessage}
      />
    </Container>
  );
};

export default ProjectsPage;
