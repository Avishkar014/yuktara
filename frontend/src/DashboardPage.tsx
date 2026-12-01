import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Grid,
  LinearProgress,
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
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import ReportProblemOutlined from "@mui/icons-material/ReportProblemOutlined";
import TrendingUpOutlined from "@mui/icons-material/TrendingUpOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import WorkOutlined from "@mui/icons-material/WorkOutlined";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "./auth/AuthProvider";
import {
  useEmployeeDashboard,
  useWorkforceDashboard,
} from "./queries/useDashboards";
import type {
  DashboardRange,
  EmployeeDashboardResponse,
  WorkforceDashboardResponse,
} from "./api/apiClient";

const COLORS = ["#4f46e5", "#0891b2", "#10b981", "#f59e0b", "#e11d48", "#64748b"];

const toInputDate = (date: Date) => date.toISOString().slice(0, 10);

const defaultRange = (): DashboardRange => {
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const to = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 0, 23, 59, 59, 999),
  );
  return { from: toInputDate(from), to: toInputDate(to) };
};

const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "Open ended";

const KpiCard = ({
  label,
  value,
  helper,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  helper: string;
  icon: React.ReactNode;
  color: string;
}) => (
  <Card sx={{ height: "100%", borderTop: `4px solid ${color}` }}>
    <CardContent>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2.5,
            display: "grid",
            placeItems: "center",
            color,
            bgcolor: `${color}14`,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: 900, my: 0.25 }}>
            {value}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {helper}
          </Typography>
        </Box>
      </Stack>
    </CardContent>
  </Card>
);

const SectionHeader = ({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) => (
  <Stack
    direction={{ xs: "column", sm: "row" }}
    spacing={1}
    sx={{
      mb: 2,
      justifyContent: "space-between",
      alignItems: { xs: "flex-start", sm: "center" },
    }}
  >
    <Typography variant="h6" sx={{ fontWeight: 800 }}>
      {title}
    </Typography>
    {action}
  </Stack>
);

const DashboardState = ({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading: boolean;
  error: boolean;
  empty?: boolean;
  onRetry: () => void;
}) => {
  if (loading) {
    return (
      <Stack spacing={1.5} sx={{ py: 8, alignItems: "center" }} role="status">
        <CircularProgress />
        <Typography color="text.secondary">Loading operational data…</Typography>
      </Stack>
    );
  }
  if (error) {
    return (
      <Alert
        severity="error"
        action={<Button onClick={onRetry}>Retry</Button>}
        sx={{ my: 2 }}
      >
        Dashboard data could not be loaded. Your permissions or current data may
        have changed.
      </Alert>
    );
  }
  if (empty) {
    return (
      <Alert severity="info" sx={{ my: 2 }}>
        No dashboard records are available for the selected reporting period.
      </Alert>
    );
  }
  return null;
};

export const DashboardPage = () => {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [range, setRange] = useState<DashboardRange>(defaultRange);

  const canViewWorkforce =
    hasPermission(["analytics.read"]) && hasPermission(["employees.read.all"]);
  const canViewEmployee =
    hasPermission(["employees.read.own"]) && Boolean(user?.employeeId);

  const invalidRange = useMemo(
    () =>
      Boolean(range.from) &&
      Boolean(range.to) &&
      new Date(`${range.from}T00:00:00Z`) >
        new Date(`${range.to}T00:00:00Z`),
    [range.from, range.to],
  );

  const workforceQuery = useWorkforceDashboard(
    range,
    canViewWorkforce && !invalidRange,
  );
  const employeeQuery = useEmployeeDashboard(
    range,
    canViewEmployee && !invalidRange,
  );

  if (!canViewWorkforce && !canViewEmployee) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="warning">
          Your account does not have access to workforce or employee analytics.
        </Alert>
      </Container>
    );
  }

  const refresh = () => {
    if (canViewWorkforce) void workforceQuery.refetch();
    else void employeeQuery.refetch();
  };

  return (
    <Container maxWidth="xl" sx={{ py: 1 }}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{
          mb: 3,
          justifyContent: "space-between",
          alignItems: { xs: "stretch", md: "center" },
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 900 }}>
            {canViewWorkforce ? "Resource Manager Dashboard" : "My Work Dashboard"}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {canViewWorkforce
              ? "Live workforce capacity, demand, allocation, and approval risk."
              : "Your assignments, available capacity, profile readiness, and relevant work."}
          </Typography>
        </Box>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ alignItems: "center" }}
        >
          <TextField
            type="date"
            label="From"
            value={range.from}
            onChange={(event) =>
              setRange((current) => ({ ...current, from: event.target.value }))
            }
            slotProps={{ inputLabel: { shrink: true } }}
            size="small"
          />
          <TextField
            type="date"
            label="To"
            value={range.to}
            onChange={(event) =>
              setRange((current) => ({ ...current, to: event.target.value }))
            }
            slotProps={{ inputLabel: { shrink: true } }}
            size="small"
          />
          <Button
            variant="outlined"
            startIcon={<RefreshOutlined />}
            onClick={refresh}
            disabled={
              invalidRange ||
              workforceQuery.isFetching ||
              employeeQuery.isFetching
            }
          >
            Refresh
          </Button>
        </Stack>
      </Stack>

      {invalidRange && (
        <Alert severity="error" sx={{ mb: 2 }}>
          The reporting start date must be before or equal to the end date.
        </Alert>
      )}

      {canViewWorkforce ? (
        <WorkforceDashboard
          data={workforceQuery.data}
          loading={workforceQuery.isLoading}
          error={workforceQuery.isError}
          onRetry={() => void workforceQuery.refetch()}
          onNavigate={navigate}
        />
      ) : (
        <EmployeeDashboard
          data={employeeQuery.data}
          loading={employeeQuery.isLoading}
          error={employeeQuery.isError}
          onRetry={() => void employeeQuery.refetch()}
          onNavigate={navigate}
        />
      )}
    </Container>
  );
};

const WorkforceDashboard = ({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
}: {
  data?: WorkforceDashboardResponse;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onNavigate: (path: string) => void;
}) => {
  const state = (
    <DashboardState loading={loading} error={error} onRetry={onRetry} />
  );
  if (!data) return state;

  const workforce = data.workforce;
  const pending = data.requests.pendingApprovals;
  const risk = data.requests.fulfillmentRisk;

  return (
    <Stack spacing={3}>
      {state}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
          <KpiCard
            label="Eligible workforce"
            value={workforce.totalEmployees}
            helper={`${workforce.availableCapacity} capacity points available`}
            icon={<GroupsOutlined />}
            color="#4f46e5"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
          <KpiCard
            label="Utilization"
            value={`${workforce.utilizationPercentage}%`}
            helper={`${workforce.allocatedCapacity} allocated capacity`}
            icon={<TrendingUpOutlined />}
            color="#0891b2"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
          <KpiCard
            label="Available employees"
            value={workforce.availableEmployees}
            helper={`${workforce.partiallyAllocatedEmployees} partially allocated`}
            icon={<WorkOutlined />}
            color="#10b981"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
          <KpiCard
            label="Pending approvals"
            value={pending.total}
            helper={`${pending.averageAgeDays} days average age`}
            icon={<AssignmentOutlined />}
            color="#f59e0b"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
          <KpiCard
            label="Capacity conflicts"
            value={data.conflicts.length}
            helper="Overlapping allocations above 100%"
            icon={<ReportProblemOutlined />}
            color="#e11d48"
          />
        </Grid>
      </Grid>

      {data.conflicts.length > 0 && (
        <Alert severity="error" icon={<WarningAmberOutlined />}>
          {data.conflicts.length} persisted capacity conflict
          {data.conflicts.length === 1 ? "" : "s"} require allocation review.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <SectionHeader
                title="Utilization trend"
                action={
                  <Button size="small" onClick={() => onNavigate("/analytics")}>
                    Open analytics
                  </Button>
                }
              />
              {data.utilizationTrend.length ? (
                <Box
                  role="img"
                  aria-label={`Utilization trend from ${formatDate(
                    data.period.from,
                  )} to ${formatDate(data.period.to)}`}
                  sx={{ height: 280 }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.utilizationTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                      <XAxis dataKey="name" />
                      <YAxis unit="%" domain={[0, 100]} />
                      <Tooltip />
                      <Line
                        dataKey="utilization"
                        stroke="#4f46e5"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              ) : (
                <Alert severity="info">No utilization trend is available.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <SectionHeader
                title="Allocation distribution"
                action={
                  <Button size="small" onClick={() => onNavigate("/allocations")}>
                    View allocations
                  </Button>
                }
              />
              {data.allocationDistribution.length ? (
                <Box
                  role="img"
                  aria-label="Allocation percentage distribution by project"
                  sx={{ height: 280 }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.allocationDistribution}
                      layout="vertical"
                      margin={{ left: 24 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                      <XAxis type="number" unit="%" />
                      <YAxis
                        type="category"
                        dataKey="projectName"
                        width={110}
                      />
                      <Tooltip />
                      <Bar dataKey="allocationPercentage" radius={[0, 6, 6, 0]}>
                        {data.allocationDistribution.map((entry, index) => (
                          <Cell
                            key={entry.projectId}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              ) : (
                <Alert severity="info">No active project allocations.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card>
            <CardContent>
              <SectionHeader
                title="Approval ageing"
                action={
                  <Button size="small" onClick={() => onNavigate("/resource-requests")}>
                    Open requests
                  </Button>
                }
              />
              {pending.items.length ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Request</TableCell>
                        <TableCell>Project</TableCell>
                        <TableCell>Priority</TableCell>
                        <TableCell>Submitted</TableCell>
                        <TableCell align="right">Age</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pending.items.map((item) => (
                        <TableRow key={item.requestId} hover>
                          <TableCell>{item.title}</TableCell>
                          <TableCell>{item.projectName}</TableCell>
                          <TableCell>{item.priority}</TableCell>
                          <TableCell>{formatDate(item.submittedAt)}</TableCell>
                          <TableCell align="right">
                            <Chip
                              size="small"
                              color={
                                (item.ageDays ?? 0) > 7
                                  ? "error"
                                  : (item.ageDays ?? 0) > 3
                                    ? "warning"
                                    : "default"
                              }
                              label={`${item.ageDays ?? "—"} days`}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="success">No requests are awaiting approval.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <SectionHeader title="Requests by status and priority" />
              <Typography variant="subtitle2" color="text.secondary">
                Status
              </Typography>
              <Stack direction="row" spacing={1} sx={{ my: 1.5, flexWrap: "wrap" }}>
                {data.requests.byStatus.map((item) => (
                  <Chip
                    key={item.status}
                    label={`${item.status.replaceAll("_", " ")}: ${item.count}`}
                    variant="outlined"
                  />
                ))}
              </Stack>
              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" color="text.secondary">
                Priority
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: "wrap" }}>
                {data.requests.byPriority.map((item) => (
                  <Chip
                    key={item.status}
                    label={`P${item.status}: ${item.count}`}
                    color={Number(item.status) <= 2 ? "warning" : "default"}
                  />
                ))}
              </Stack>
              {!data.requests.byStatus.length && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No requests were created in this reporting period.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <SectionHeader title="Allocation conflicts and capacity violations" />
              {data.conflicts.length ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Employee</TableCell>
                        <TableCell>Allocated</TableCell>
                        <TableCell>Period</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.conflicts.map((conflict) => (
                        <TableRow key={`${conflict.employeeId}-${conflict.from}`}>
                          <TableCell>
                            {conflict.employeeName}
                            {conflict.title ? ` · ${conflict.title}` : ""}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              color="error"
                              label={`${conflict.allocatedPercentage}%`}
                            />
                          </TableCell>
                          <TableCell>
                            {formatDate(conflict.from)} – {formatDate(conflict.to)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="success">
                  No overlapping allocation exceeds 100% capacity.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <SectionHeader title="Expected fulfilment risk" />
              {risk.items.length ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Request</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>Expected</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {risk.items.map((item) => (
                        <TableRow key={item.requestId}>
                          <TableCell>
                            {item.title} · {item.projectName}
                          </TableCell>
                          <TableCell>{item.status}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              color={item.overdue ? "error" : "warning"}
                              label={`${item.overdue ? "Overdue" : "Due"} ${formatDate(
                                item.expectedFulfillmentDate,
                              )}`}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="success">
                  No request is approaching or exceeding its expected fulfilment date.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <SectionHeader
                title="Employees with upcoming availability"
                action={
                  <Button size="small" onClick={() => onNavigate("/employee-directory")}>
                    Open directory
                  </Button>
                }
              />
              {data.upcomingAvailability.length ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Employee</TableCell>
                        <TableCell>Available from</TableCell>
                        <TableCell align="right">Capacity</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.upcomingAvailability.map((item) => (
                        <TableRow key={`${item.employeeId}-${item.availableFrom}`}>
                          <TableCell>
                            {item.employeeName}
                            {item.title ? ` · ${item.title}` : ""}
                          </TableCell>
                          <TableCell>{formatDate(item.availableFrom)}</TableCell>
                          <TableCell align="right">{item.availableCapacity}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="info">No upcoming availability was detected.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <SectionHeader
                title="Upcoming allocation end dates"
                action={
                  <Button size="small" onClick={() => onNavigate("/allocations")}>
                    View allocations
                  </Button>
                }
              />
              {data.upcomingAllocationEnds.length ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Employee / project</TableCell>
                        <TableCell>Ends</TableCell>
                        <TableCell align="right">Allocation</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.upcomingAllocationEnds.map((item) => (
                        <TableRow key={item.allocationId}>
                          <TableCell>
                            {item.employeeName} · {item.projectName}
                          </TableCell>
                          <TableCell>{formatDate(item.endDate)}</TableCell>
                          <TableCell align="right">
                            {item.allocationPercentage}%
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="info">No allocations end in this period.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Typography variant="caption" color="text.secondary">
        Reporting period: {formatDate(data.period.from)} – {formatDate(data.period.to)}.
        {" "}Metric assumptions are returned by the API for auditability.
      </Typography>
    </Stack>
  );
};

const EmployeeDashboard = ({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
}: {
  data?: EmployeeDashboardResponse;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onNavigate: (path: string) => void;
}) => {
  const state = (
    <DashboardState loading={loading} error={error} onRetry={onRetry} />
  );
  if (!data) return state;

  return (
    <Stack spacing={3}>
      {state}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            label="Current allocation"
            value={`${data.allocations.currentAllocatedPercentage}%`}
            helper={`${data.allocations.current.length} active allocations`}
            icon={<WorkOutlined />}
            color="#4f46e5"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            label="Available capacity"
            value={`${data.allocations.availableCapacity}%`}
            helper={
              data.allocations.capacityConflict
                ? "Capacity conflict detected"
                : "Capacity available now"
            }
            icon={<TrendingUpOutlined />}
            color="#10b981"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            label="Profile completion"
            value={`${data.profile.completionPercentage}%`}
            helper={`${data.profile.completedItems} of ${data.profile.totalItems} checks complete`}
            icon={<GroupsOutlined />}
            color="#0891b2"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            label="Certification alerts"
            value={data.certificationAlerts.length}
            helper="Expiring or expired certifications"
            icon={<WarningAmberOutlined />}
            color="#f59e0b"
          />
        </Grid>
      </Grid>

      {data.allocations.capacityConflict && (
        <Alert severity="error">
          Your overlapping current allocations exceed 100%. Allocation
          management will resolve this under the authoritative capacity rules.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card>
            <CardContent>
              <SectionHeader
                title="Current allocations"
                action={
                  <Button size="small" onClick={() => onNavigate("/allocations")}>
                    View allocations
                  </Button>
                }
              />
              {data.allocations.current.length ? (
                <AllocationTable allocations={data.allocations.current} />
              ) : (
                <Alert severity="success">You have no current allocations.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <SectionHeader title="Profile readiness" />
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  {data.profile.completedItems} of {data.profile.totalItems} profile
                  checks complete
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={data.profile.completionPercentage}
                  sx={{ mt: 1, height: 8, borderRadius: 4 }}
                />
              </Box>
              {data.profile.missingInformation.length ? (
                <>
                  <Typography variant="subtitle2">Missing information</Typography>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ mt: 1, mb: 2, flexWrap: "wrap" }}
                  >
                    {data.profile.missingInformation.map((item) => (
                      <Chip key={item} size="small" color="warning" label={item} />
                    ))}
                  </Stack>
                </>
              ) : (
                <Alert severity="success">Your core profile is complete.</Alert>
              )}
              {data.profile.missingSkills.map((item) => (
                <Alert key={item} severity="info" sx={{ mb: 2 }}>
                  {item}
                </Alert>
              ))}
              <Button
                variant="outlined"
                onClick={() => onNavigate("/employee-directory")}
              >
                Update profile
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card>
            <CardContent>
              <SectionHeader title="Upcoming and future allocations" />
              {data.allocations.future.length ? (
                <AllocationTable allocations={data.allocations.future} />
              ) : (
                <Alert severity="info">No future allocations are scheduled.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <SectionHeader title="Certification expiry alerts" />
              {data.certificationAlerts.length ? (
                <Stack spacing={1.5}>
                  {data.certificationAlerts.map((certification) => (
                    <Alert
                      key={certification.id}
                      severity={certification.expired ? "error" : "warning"}
                    >
                      <strong>{certification.name}</strong> —{" "}
                      {certification.expired ? "expired" : "expires"}{" "}
                      {formatDate(certification.expiryDate)}
                    </Alert>
                  ))}
                </Stack>
              ) : (
                <Alert severity="success">
                  No certifications expire in this reporting period.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <SectionHeader
            title="Relevant opportunities"
            action={
              <Button size="small" onClick={() => onNavigate("/resource-requests")}>
                View requests
              </Button>
            }
          />
          {!data.opportunities.authorized ? (
            <Alert severity="info">
              Opportunity matching is not available for your account.
            </Alert>
          ) : data.opportunities.items.length ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Request</TableCell>
                    <TableCell>Project</TableCell>
                    <TableCell>Period</TableCell>
                    <TableCell align="right">Allocation</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.opportunities.items.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell>{item.title}</TableCell>
                      <TableCell>{item.projectName}</TableCell>
                      <TableCell>
                        {formatDate(item.dateRangeStart)} –{" "}
                        {formatDate(item.dateRangeEnd)}
                      </TableCell>
                      <TableCell align="right">
                        {item.allocationPercentage}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Alert severity="info">
              No authorized matching opportunities are available.
            </Alert>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
};

const AllocationTable = ({
  allocations,
}: {
  allocations: EmployeeDashboardResponse["allocations"]["current"];
}) => (
  <TableContainer>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Assignment</TableCell>
          <TableCell>Project</TableCell>
          <TableCell>Dates</TableCell>
          <TableCell align="right">Allocation</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {allocations.map((allocation) => (
          <TableRow key={allocation.id} hover>
            <TableCell>{allocation.title}</TableCell>
            <TableCell>
              {allocation.projectName}
              {allocation.customer ? ` · ${allocation.customer}` : ""}
            </TableCell>
            <TableCell>
              {formatDate(allocation.startDate)} –{" "}
              {formatDate(allocation.endDate)}
            </TableCell>
            <TableCell align="right">{allocation.allocationPercentage}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

export default DashboardPage;
