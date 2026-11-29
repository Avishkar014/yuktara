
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
import apiClient from "../api/apiClient";

interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorId: string;
  actorType: string;
  timestamp: string;
  correlationId: string;
}

type ChipColor =
  | "default"
  | "primary"
  | "secondary"
  | "error"
  | "info"
  | "success"
  | "warning";

export const AuditLogsPage = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterEntityType, setFilterEntityType] = useState("");

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        setLoading(true);

        const response = await apiClient.get<AuditLog[]>("/audit-logs", {
          params: filterEntityType
            ? { entityType: filterEntityType }
            : undefined,
        });

        setLogs(response.data);
      } catch (error) {
        console.error("Error fetching audit logs:", error);
      } finally {
        setLoading(false);
      }
    };

    void fetchLogs();
  }, [filterEntityType]);

  const actionChip = (action: string) => {
    const colorMap: Record<string, ChipColor> = {
      CREATE: "success",
      UPDATE: "warning",
      DELETE: "error",
      READ: "default",
    };

    return (
      <Chip
        label={action}
        color={colorMap[action] ?? "default"}
        size="small"
      />
    );
  };

  if (loading) {
    return (
      <Box sx={{ pt: 4, textAlign: "center" }}>
        <Typography variant="body2">
          Loading audit logs...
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
          Audit Logs
        </Typography>

        <Box sx={{ display: "flex", gap: 2 }}>
          <TextField
            select
            value={filterEntityType}
            onChange={(event) => setFilterEntityType(event.target.value)}
            label="Filter by Entity Type"
            size="small"
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All</MenuItem>
            <MenuItem value="Employee">Employee</MenuItem>
            <MenuItem value="ResourceRequest">Resource Request</MenuItem>
            <MenuItem value="Allocation">Allocation</MenuItem>
            <MenuItem value="Project">Project</MenuItem>
          </TextField>

          <Button variant="outlined">Export</Button>
        </Box>
      </Box>

      <TableContainer>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Entity Type</TableCell>
              <TableCell>Entity ID</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Actor</TableCell>
              <TableCell>Timestamp</TableCell>
              <TableCell>Correlation ID</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell>{log.entityType}</TableCell>
                <TableCell>{log.entityId}</TableCell>
                <TableCell>{actionChip(log.action)}</TableCell>
                <TableCell>{log.actorId}</TableCell>
                <TableCell>{log.timestamp.split("T")[0]}</TableCell>
                <TableCell>{log.correlationId}</TableCell>
              </TableRow>
            ))}

            {logs.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  No audit logs found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default AuditLogsPage;
