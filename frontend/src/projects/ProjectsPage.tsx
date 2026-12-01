
import { apiClient } from "../api/apiClient";
import {
  Box,
  Container,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  TextField,
  MenuItem,
  Paper,
} from "@mui/material";
import { useState, useEffect, useCallback } from "react";

interface Project {
  id: string;
  name: string;
  code: string;
  customer: string;
  description: string;
  startDate?: string;
  endDate?: string;
  status: string;
  resourceRequestCount?: number;
}

export const ProjectsPage = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);

      const response = await apiClient.get("/projects", {
        params: filterStatus ? { status: filterStatus } : undefined,
      });

      const payload = response.data as Project[] | { data?: Project[] };
      setProjects(Array.isArray(payload) ? payload : payload.data ?? []);
    } catch (error) {
      console.error("Error fetching projects:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    const timerId = window.setTimeout(() => void fetchProjects(), 0);
    return () => window.clearTimeout(timerId);
  }, [fetchProjects]);

  const exportProjects = () => {
    const csv = [["Project", "Code", "Customer", "Status"], ...projects.map((project) => [project.name, project.code, project.customer, project.status])]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "yuktara-projects.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const statusChip = (status: string) => {
    const colorMap: Record<string, "default" | "warning" | "success" | "error"> = {
      ACTIVE: "success",
      PLANNING: "warning",
      ON_HOLD: "default",
      COMPLETED: "default",
      CANCELLED: "default",
    };

    return (
      <Chip
        label={status}
        color={colorMap[status] || "default"}
        size="small"
      />
    );
  };

  if (loading) {
    return (
      <Box sx={{ pt: 4, textAlign: "center" }}>
        <Typography variant="body2">Loading projects...</Typography>
      </Box>
    );
  }

  if (error) {
    return <Container sx={{ pt: 6, textAlign: "center" }}><Typography color="error" sx={{ mb: 2 }}>Unable to load projects.</Typography><Button variant="contained" onClick={fetchProjects}>Retry</Button></Container>;
  }

  return (
    <Container sx={{ pt: 3, pb: 4 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Projects
        </Typography>
      </Box>

      <Box sx={{ display: "flex", gap: 2, mb: 3 }}>
        <TextField
          select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          label="Filter by Status"
          size="small"
          fullWidth
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All</MenuItem>
          <MenuItem value="ACTIVE">Active</MenuItem>
          <MenuItem value="PLANNING">Planning</MenuItem>
          <MenuItem value="ON_HOLD">On Hold</MenuItem>
          <MenuItem value="COMPLETED">Completed</MenuItem>
          <MenuItem value="CANCELLED">Cancelled</MenuItem>
        </TextField>

        <Button variant="outlined" onClick={exportProjects} disabled={!projects.length}>Export</Button>
      </Box>

      <TableContainer component={Paper}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Project Name</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Start Date</TableCell>
              <TableCell>End Date</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {projects.map((project) => (
              <TableRow key={project.id}>
                <TableCell>{project.name}</TableCell>
                <TableCell>{project.code}</TableCell>
                <TableCell>{project.customer}</TableCell>
                <TableCell>{project.description}</TableCell>
                <TableCell>{project.startDate?.split("T")[0] || "-"}</TableCell>
                <TableCell>{project.endDate?.split("T")[0] || "-"}</TableCell>
                <TableCell>{statusChip(project.status)}</TableCell>
              </TableRow>
            ))}
            {projects.length === 0 && <TableRow><TableCell colSpan={7} align="center">No projects found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default ProjectsPage;
