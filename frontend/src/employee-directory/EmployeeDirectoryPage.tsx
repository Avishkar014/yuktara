
import { useState } from "react";
import {
  Alert,
  Box,
  CircularProgress,
  Container,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  MenuItem,
  Typography,
  Button,
} from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { useEmployeesList } from "../queries/useEmployeesList";
import type { Employee } from "../api/apiClient";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { EmptyState } from "../components/enterprise/EmptyState";
import { FilterPanel } from "../components/enterprise/FilterPanel";
import { PageHeader } from "../components/enterprise/PageHeader";
import { StatusBadge } from "../components/enterprise/StatusBadge";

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
    <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 } }}>
      <PageHeader
        eyebrow="People operations"
        title="Employee Directory"
        description="Find workforce records, availability, role attributes, and operational status from one authoritative directory."
        actions={
          hasPermission(["employees.manage"]) ? (
            <Button component={Link} to="/employees/new" variant="contained" startIcon={<AddRounded />}>
              Add employee
            </Button>
          ) : undefined
        }
      />

      <FilterPanel
        summary={
          <Box sx={{ minWidth: 180 }}>
            <Typography variant="caption" color="text.secondary">
              Directory results
            </Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
              {filteredEmployees.length} of {employees.length} employees
            </Typography>
          </Box>
        }
      >
          <TextField
            select
            value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}
            label="Filter by Status"
            size="small"
            fullWidth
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
            fullWidth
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
            fullWidth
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
            fullWidth
            slotProps={{
              input: {
                startAdornment: (
                  <SearchRounded sx={{ mr: 1, color: "text.secondary" }} fontSize="small" />
                ),
              },
            }}
          />
      </FilterPanel>

        {isLoading && (
          <Box sx={{ py: 8, textAlign: "center" }} role="status">
            <CircularProgress size={28} />
            <Typography color="text.secondary" sx={{ mt: 1.5 }}>
              Loading employee directory...
            </Typography>
          </Box>
        )}

        {isError && (
          <Alert severity="error">
            Employee directory data could not be loaded. Verify your connection and try again.
          </Alert>
        )}

        {!isLoading && !isError && filteredEmployees.length === 0 && (
          <EmptyState
            icon={<GroupOutlined />}
            title="No employees found"
            description="No employee records match the current search and filter combination. Adjust the filters or clear the search term."
          />
        )}

        {!isLoading && !isError && filteredEmployees.length > 0 && (
          <>
            <TableContainer className="app-table-scroll">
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
                      <TableCell>
                        <Button component={Link} to={`/employees/${emp.id}`} size="small" sx={{ fontWeight: 700 }}>
                          {emp.employeeNumber}
                        </Button>
                      </TableCell>
                      <TableCell>
                        {emp.firstName} {emp.lastName}
                      </TableCell>
                      <TableCell>{emp.email}</TableCell>
                      <TableCell>{emp.title || "-"}</TableCell>
                      <TableCell>
                        <StatusBadge status={emp.status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={emp.workMode} label={emp.workMode.replace("_", " ")} color="primary" />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={emp.shift} label={emp.shift} color="secondary" />
                      </TableCell>
                      <TableCell>
                        {emp.availabilityPercentage}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

          </>
        )}
    </Container>
  );
};

export default EmployeeDirectoryPage;
