
import {
  Box,
  Container,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  TextField,
  Select,
  MenuItem,
  Typography,
  Button,
  Paper,
} from "@mui/material";
import { useState, useEffect } from "react";
import { apiClient } from "../api/apiClient";

interface ResourceRequest {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  headcount: number;
  allocationPercentage: number;
  dateRangeStart: string;
  dateRangeEnd: string;
  workMode: string;
  location?: string;
  shift: string;
  priority: number;
  billingStatus?: string;
  businessJustification?: string;
  expectedFulfillmentDate?: string;
  status: string;
  createdAt: string;
  project?: {
    id: string;
    name: string;
    customer?: string;
  };
  mandatorySkills: ResourceRequestSkill[];
  preferredSkills: ResourceRequestSkill[];
}

interface ResourceRequestSkill {
  id: string;
  skillId: string;
  skillName?: string;
  mandatory: boolean;
  minimumProficiency: number;
}

export const ResourceRequestsPage = () => {
  const [requests, setRequests] = useState<ResourceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");

  useEffect(() => {
    fetchRequests();
  }, [filterStatus]);

  const fetchRequests = async () => {
    try {
      setLoading(true);

      const response = await apiClient.get("/resource-requests", {
        params: filterStatus ? { status: filterStatus } : undefined,
      });

      setRequests(response.data);
    } catch (error) {
      console.error("Error fetching resource requests:", error);
    } finally {
      setLoading(false);
    }
  };

  const createRequest = () => {
    console.log("Creating new resource request");
  };

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      await apiClient.put(`/resource-requests/${id}/status`, {
        status: newStatus,
      });

      await fetchRequests();
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  const statusChip = (status: string) => {
    const colorMap: Record<
      string,
      "default" | "warning" | "success" | "error"
    > = {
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
        <Typography variant="body2">
          Loading resource requests...
        </Typography>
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
          Resource Requests
        </Typography>

        <Box sx={{ display: "flex", gap: 2 }}>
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
            <MenuItem value="REJECTED">Rejected</MenuItem>
            <MenuItem value="FULFILLED">Fulfilled</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
            <MenuItem value="EXPIRED">Expired</MenuItem>
          </TextField>

          <Button variant="contained" onClick={createRequest}>
            Create Request
          </Button>
        </Box>
      </Box>

      <TableContainer component={Paper}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Project</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Headcount</TableCell>
              <TableCell>Allocation</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Priority</TableCell>
              <TableCell>Created</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {requests.map((req) => (
              <TableRow key={req.id}>
                <TableCell>{req.project?.name || req.projectId}</TableCell>
                <TableCell>{req.title}</TableCell>
                <TableCell>{req.headcount}</TableCell>
                <TableCell>{req.allocationPercentage}%</TableCell>
                <TableCell>{statusChip(req.status)}</TableCell>
                <TableCell>{req.priority}</TableCell>
                <TableCell>
                  {req.createdAt?.split("T")[0] || "-"}
                </TableCell>
                <TableCell>
                  <Select
                    value={req.status}
                    onChange={(e) => updateStatus(req.id, e.target.value)}
                    size="small"
                  >
                    <MenuItem value="DRAFT">Draft</MenuItem>
                    <MenuItem value="SUBMITTED">Submit</MenuItem>
                    <MenuItem value="APPROVED">Approve</MenuItem>
                    <MenuItem value="FULFILLED">Fulfill</MenuItem>
                    <MenuItem value="CANCELLED">Cancel</MenuItem>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default ResourceRequestsPage;
