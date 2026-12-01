
import { useState } from "react";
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
  MenuItem,
  Typography,
  CssBaseline,
  Button,
} from "@mui/material";
import type { ChipProps } from "@mui/material";
import { useEmployeesList } from "../queries/useEmployeesList";
import type { Employee } from "../api/apiClient";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

type ChipColor = NonNullable<ChipProps["color"]>;

const StatusChip = ({ status }: { status: string }) => {
  const colorMap: Record<string, ChipColor> = {
    ACTIVE: "success",
    INACTIVE: "default",
    ON_LEAVE: "warning",
    TERMINATED: "error",
  };

  return (
    <Chip
      label={status}
      color={colorMap[status] ?? "default"}
      size="small"
    />
  );
};

const WorkModeChip = ({ workMode }: { workMode: string }) => {
  const colorMap: Record<string, ChipColor> = {
    ON_SITE: "primary",
    REMOTE: "secondary",
    HYBRID: "warning",
  };

  return (
    <Chip
      label={workMode}
      color={colorMap[workMode] ?? "default"}
      size="small"
    />
  );
};

const ShiftChip = ({ shift }: { shift: string }) => {
  const colorMap: Record<string, ChipColor> = {
    MORNING: "primary",
    AFTERNOON: "secondary",
    NIGHT: "warning",
  };

  return (
    <Chip
      label={shift}
      color={colorMap[shift] ?? "default"}
      size="small"
    />
  );
};

export const EmployeeDirectoryPage = () => {
  const [filterStatus, setFilterStatus] = useState("ACTIVE");
  const { data: listData, isLoading, isError } = useEmployeesList({
    params: { status: filterStatus as "ACTIVE" | "INACTIVE", limit: 100 },
  });
  const { hasPermission } = useAuth();

  const [filterWorkMode, setFilterWorkMode] = useState("");
  const [filterShift, setFilterShift] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const employees: Employee[] = listData?.data ?? [];

  const filteredEmployees = employees.filter((emp) => {
    const search = searchTerm.trim().toLowerCase();

    const matchesSearch =
      !search ||
      emp.firstName.toLowerCase().includes(search) ||
      emp.lastName.toLowerCase().includes(search) ||
      emp.email.toLowerCase().includes(search) ||
      emp.employeeNumber.toLowerCase().includes(search);

    const matchesStatus =
      !filterStatus || emp.status === filterStatus;

    const matchesWorkMode =
      !filterWorkMode || emp.workMode === filterWorkMode;

    const matchesShift =
      !filterShift || emp.shift === filterShift;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesWorkMode &&
      matchesShift
    );
  });

  return (
    <Box sx={{ px: 1, pb: 4 }}>
      <CssBaseline />

      <Container sx={{ pt: 3, pb: 4 }}>
        <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            Employee Directory
            {hasPermission(["employees.manage"]) && <Button component={Link} to="/employees/new" variant="contained">Add employee</Button>}
          </Box>
        </Typography>

        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            mb: 3,
          }}
        >
          <TextField
            select
            value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}
            label="Filter by Status"
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="ACTIVE">Active</MenuItem>
            <MenuItem value="INACTIVE">Inactive</MenuItem>
            <MenuItem value="ON_LEAVE">On Leave</MenuItem>
            <MenuItem value="TERMINATED">Terminated</MenuItem>
          </TextField>

          <TextField
            select
            value={filterWorkMode}
            onChange={(event) => setFilterWorkMode(event.target.value)}
            label="Filter by Work Mode"
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Work Modes</MenuItem>
            <MenuItem value="ON_SITE">On Site</MenuItem>
            <MenuItem value="REMOTE">Remote</MenuItem>
            <MenuItem value="HYBRID">Hybrid</MenuItem>
          </TextField>

          <TextField
            select
            value={filterShift}
            onChange={(event) => setFilterShift(event.target.value)}
            label="Filter by Shift"
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Shifts</MenuItem>
            <MenuItem value="MORNING">Morning</MenuItem>
            <MenuItem value="AFTERNOON">Afternoon</MenuItem>
            <MenuItem value="NIGHT">Night</MenuItem>
          </TextField>

          <TextField
            label="Search employees"
            type="search"
            size="small"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Name, employee number, or email"
            sx={{ flex: 1, minWidth: 220 }}
          />
        </Box>

        {isLoading && (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <Typography>Loading employees...</Typography>
          </Box>
        )}

        {isError && (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <Typography color="error">
              Error loading employees. Please try again.
            </Typography>
          </Box>
        )}

        {!isLoading && !isError && filteredEmployees.length === 0 && (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <Typography color="text.secondary">
              No employees found matching your criteria.
            </Typography>
          </Box>
        )}

        {!isLoading && !isError && filteredEmployees.length > 0 && (
          <>
            <TableContainer>
              <Table stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>Employee Number</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Title</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Work Mode</TableCell>
                    <TableCell>Shift</TableCell>
                    <TableCell>Availability</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {filteredEmployees.map((emp) => (
                    <TableRow key={emp.id} hover>
                      <TableCell><Button component={Link} to={`/employees/${emp.id}`} size="small">{emp.employeeNumber}</Button></TableCell>
                      <TableCell>
                        {emp.firstName} {emp.lastName}
                      </TableCell>
                      <TableCell>{emp.email}</TableCell>
                      <TableCell>{emp.title || "-"}</TableCell>
                      <TableCell>
                        <StatusChip status={emp.status} />
                      </TableCell>
                      <TableCell>
                        <WorkModeChip workMode={emp.workMode} />
                      </TableCell>
                      <TableCell>
                        <ShiftChip shift={emp.shift} />
                      </TableCell>
                      <TableCell>
                        {emp.availabilityPercentage}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ pt: 2, textAlign: "right" }}>
              <Typography variant="body2" color="text.secondary">
                Showing {filteredEmployees.length} of {employees.length} employees
              </Typography>
            </Box>
          </>
        )}
      </Container>
    </Box>
  );
};

export default EmployeeDirectoryPage;
