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
} from "@mui/material";
import { useState, useEffect } from "react";
import { apiClient } from "../api/apiClient";

interface Allocation {
  id: string;
  employeeId: string;
  employeeName: string;
  resourceRequestId: string;
  projectName: string;
  status: string;
  allocationPercentage: number;
  startDate: string;
  endDate: string;
}

export const AllocationsPage = () => {
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");

  useEffect(() => {
    fetchAllocations();
  }, [filterStatus]);

  const fetchAllocations = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get("/allocations", {
        params: filterStatus ? { status: filterStatus } : undefined,
      });
      setAllocations(response.data);
    } catch (error) {
      console.error("Error fetching allocations:", error);
    } finally {
      setLoading(false);
    }
  };

  const statusChip = (status: string) => {
    const colorMap: Record<"PENDING" | "CONFIRMED" | "RELEASED" | "CANCELLED", "warning" | "success" | "default" | "error"> = {
      PENDING: "warning",
      CONFIRMED: "success",
      RELEASED: "default",
      CANCELLED: "error",
    };
    return <Chip label={status} color={colorMap[status as "PENDING" | "CONFIRMED" | "RELEASED" | "CANCELLED"]} size="small" />;
  };

  if (loading) {
    return (
      <Box sx={{ pt: 4, textAlign: "center" }}>
        <Typography variant="body2">Loading allocations...</Typography>
      </Box>
    );
  }

  return (
    <Container sx={{ pt: 3, pb: 4 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Allocations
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
            <MenuItem value="PENDING">Pending</MenuItem>
            <MenuItem value="CONFIRMED">Confirmed</MenuItem>
            <MenuItem value="RELEASED">Released</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
          <Button variant="outlined">Export</Button>
        </Box>
      </Box>

      <TableContainer>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Employee</TableCell>
              <TableCell>Project</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Allocation %</TableCell>
              <TableCell>Start Date</TableCell>
              <TableCell>End Date</TableCell>
            </TableRow>
          </TableHead>
        </Table>
          <TableBody>
            {allocations.map((alloc) => (
              <TableRow key={alloc.id}>
                <TableCell>{alloc.employeeName}</TableCell>
                <TableCell>{alloc.projectName}</TableCell>
                <TableCell>{statusChip(alloc.status)}</TableCell>
                <TableCell>{alloc.allocationPercentage}%</TableCell>
                <TableCell>{alloc.startDate.split("T")[0]}</TableCell>
                <TableCell>{alloc.endDate?.split("T")[0] || "-"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContainer>
    </Container>
  );
};

export default AllocationsPage;