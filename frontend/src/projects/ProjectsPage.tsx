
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
import { useState, useEffect } from "react";

interface Project {
  id: string;
  name: string;
  code: string;
  customer: string;
  description: string;
  startDate: string;
  endDate: string;
  status: string;
}

export const ProjectsPage = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");

  useEffect(() => {
    fetchProjects();
  }, [filterStatus]);

  const fetchProjects = async () => {
    try {
      setLoading(true);

      const response = await apiClient.get("/projects", {
        params: filterStatus ? { status: filterStatus } : undefined,
      });

      setProjects(response.data);
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoading(false);
    }
  };

  const statusChip = (status: string) => {
    const colorMap: Record<string, "default" | "warning" | "success" | "error"> = {
      DRAFT: "default",
      SUBMITTED: "warning",
      APPROVED: "success",
      REJECTED: "error",
      FULFILLED: "success",
      CANCELLED: "default",
      EXPIRED: "default",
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
          <MenuItem value="DRAFT">Draft</MenuItem>
          <MenuItem value="SUBMITTED">Submitted</MenuItem>
          <MenuItem value="APPROVED">Approved</MenuItem>
          <MenuItem value="FULFILLED">Fulfilled</MenuItem>
          <MenuItem value="CANCELLED">Cancelled</MenuItem>
          <MenuItem value="EXPIRED">Expired</MenuItem>
        </TextField>

        <Button variant="outlined">Export</Button>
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
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default ProjectsPage;
