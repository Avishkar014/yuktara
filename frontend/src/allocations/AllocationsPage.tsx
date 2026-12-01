import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card,
  CardContent, Chip, CircularProgress, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, MenuItem, Paper, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useState } from "react";
import axios from "axios";
import type { AllocationCandidate, AllocationStatus } from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import {
  useAllocation, useAllocationMatches, useAllocations, useCancelAllocation,
  useCreateAllocation, useUpdateAllocation,
} from "../queries_allocations/useAllocations";

const statusColor: Record<AllocationStatus, "warning" | "success" | "default" | "error"> = {
  PENDING: "warning", CONFIRMED: "success", RELEASED: "default", CANCELLED: "error", COMPLETED: "success",
};
const statusLabel = (status: AllocationStatus) => status.charAt(0) + status.slice(1).toLowerCase();
const dateOnly = (value?: string | null) => value ? value.slice(0, 10) : "";
const formatDate = (value?: string | null) => value
  ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
  : "Open ended";

function errorMessage(error: unknown) {
  if (!axios.isAxiosError(error)) return "The allocation request could not be completed.";
  if (error.response?.status === 401) return "Your session has expired. Please sign in again.";
  if (error.response?.status === 403) return "You are not authorized to manage allocations.";
  if (error.response?.status === 409) return "The employee's capacity changed. Refresh the matches and try again.";
  const message = (error.response?.data as { message?: string } | undefined)?.message;
  return Array.isArray(message) ? message.join(", ") : message || "The allocation request could not be completed.";
}

function AllocationStatusChip({ status }: { status: AllocationStatus }) {
  return <Chip size="small" label={statusLabel(status)} color={statusColor[status]} />;
}

export function AllocationsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(["allocations.manage"]);
  const [statusFilter, setStatusFilter] = useState("");
  const [requestId, setRequestId] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState<AllocationCandidate | null>(null);
  const [selectedAllocationId, setSelectedAllocationId] = useState("");
  const [allocationDialog, setAllocationDialog] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [cancelDialog, setCancelDialog] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ percentage: "100", startDate: "", endDate: "", notes: "" });

  const allocationsQuery = useAllocations(statusFilter ? { status: statusFilter } : {});
  const requestsQuery = useResourceRequestsList({ params: { status: "APPROVED", limit: 100 } });
  const matchesQuery = useAllocationMatches(requestId);
  const detailQuery = useAllocation(selectedAllocationId);
  const createMutation = useCreateAllocation();
  const updateMutation = useUpdateAllocation();
  const cancelMutation = useCancelAllocation();
  const selectedRequest = requestsQuery.data?.data.find((request) => request.id === requestId);
  const allocations = allocationsQuery.data?.data ?? [];
  const selectedAllocation = detailQuery.data;
  const pending = createMutation.isPending || updateMutation.isPending || cancelMutation.isPending;

  const openAllocationDialog = (candidate: AllocationCandidate) => {
    if (!selectedRequest) return;
    setSelectedCandidate(candidate);
    setActionError("");
    setForm({
      percentage: String(selectedRequest.allocationPercentage),
      startDate: dateOnly(selectedRequest.dateRangeStart),
      endDate: dateOnly(selectedRequest.dateRangeEnd),
      notes: "",
    });
    setAllocationDialog(true);
  };

  const createAllocation = async () => {
    if (!selectedCandidate || !selectedRequest) return;
    const percentage = Number(form.percentage);
    if (!Number.isFinite(percentage) || percentage < 1 || percentage > 100) {
      setActionError("Allocation percentage must be between 1 and 100.");
      return;
    }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
      setActionError("Enter a valid allocation date range.");
      return;
    }
    setActionError("");
    try {
      await createMutation.mutateAsync({
        employeeId: selectedCandidate.employee.id,
        projectId: selectedRequest.projectId,
        resourceRequestId: selectedRequest.id,
        allocationPercentage: percentage,
        startDate: form.startDate,
        endDate: form.endDate,
        notes: form.notes.trim() || undefined,
      });
      setAllocationDialog(false);
      setSuccess("Allocation confirmed successfully.");
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  const openEditDialog = () => {
    if (!selectedAllocation) return;
    setActionError("");
    setForm({
      percentage: String(selectedAllocation.allocationPercentage),
      startDate: dateOnly(selectedAllocation.startDate),
      endDate: dateOnly(selectedAllocation.endDate),
      notes: selectedAllocation.notes ?? "",
    });
    setEditDialog(true);
  };

  const updateAllocation = async () => {
    if (!selectedAllocation) return;
    setActionError("");
    try {
      await updateMutation.mutateAsync({
        id: selectedAllocation.id,
        payload: {
          allocationPercentage: Number(form.percentage),
          startDate: form.startDate,
          endDate: form.endDate || null,
          notes: form.notes.trim() || undefined,
          reason: "Allocation details updated by Resource Manager",
        },
      });
      setEditDialog(false);
      setSuccess("Allocation updated successfully.");
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  const cancelAllocation = async () => {
    if (!selectedAllocation) return;
    setActionError("");
    try {
      await cancelMutation.mutateAsync(selectedAllocation.id);
      setCancelDialog(false);
      setSuccess("Allocation cancelled successfully.");
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  return (
    <Container maxWidth="xl" sx={{ pt: 3, pb: 5 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 3 }}>
        <Box>
          <Typography variant="h5">Allocation Engine</Typography>
          <Typography color="text.secondary">Match eligible employees, confirm capacity-safe allocations, and retain history.</Typography>
        </Box>
        <TextField select size="small" label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="">All statuses</MenuItem>
          <MenuItem value="PENDING">Pending</MenuItem>
          <MenuItem value="CONFIRMED">Confirmed</MenuItem>
          <MenuItem value="RELEASED">Released</MenuItem>
          <MenuItem value="CANCELLED">Cancelled</MenuItem>
          <MenuItem value="COMPLETED">Completed</MenuItem>
        </TextField>
      </Stack>
      {success && <Alert severity="success" onClose={() => setSuccess("")} sx={{ mb: 2 }}>{success}</Alert>}
      {!canManage && <Alert severity="info" sx={{ mb: 2 }}>You can view allocation data, but allocation changes are restricted.</Alert>}

      <Stack direction={{ xs: "column", lg: "row" }} spacing={2}>
        <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
          <Card>
            <CardContent>
              <Typography variant="h6">Find a match</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Only approved requests and candidates that meet mandatory skills and capacity are eligible.</Typography>
              <TextField select fullWidth label="Approved resource request" value={requestId} onChange={(event) => setRequestId(event.target.value)}>
                <MenuItem value="">Select a request</MenuItem>
                {(requestsQuery.data?.data ?? []).map((request) => <MenuItem key={request.id} value={request.id}>{request.title} · {request.project?.name ?? request.projectId}</MenuItem>)}
              </TextField>
              {requestsQuery.isLoading && <LinearStatus text="Loading approved requests..." />}
              {requestsQuery.isError && <Alert severity="error" sx={{ mt: 2 }}>Approved requests are unavailable.</Alert>}
            </CardContent>
          </Card>
          {requestId && <MatchResults query={matchesQuery} canManage={canManage} onAllocate={openAllocationDialog} />}
        </Stack>

        <Card sx={{ flex: 1.35, minWidth: 0 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>Allocations</Typography>
            {allocationsQuery.isLoading && <LinearStatus text="Loading allocations..." />}
            {allocationsQuery.isError && <Alert severity="error">Allocations are unavailable. Refresh and try again.</Alert>}
            {!allocationsQuery.isLoading && !allocationsQuery.isError && allocations.length === 0 && <Typography color="text.secondary">No allocations found.</Typography>}
            {allocations.length > 0 && (
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead><TableRow><TableCell>Employee</TableCell><TableCell>Request</TableCell><TableCell>Status</TableCell><TableCell>Dates</TableCell><TableCell /></TableRow></TableHead>
                  <TableBody>
                    {allocations.map((allocation) => (
                      <TableRow key={allocation.id} hover selected={allocation.id === selectedAllocationId} onClick={() => setSelectedAllocationId(allocation.id)} sx={{ cursor: "pointer" }}>
                        <TableCell>{allocation.employee ? `${allocation.employee.firstName} ${allocation.employee.lastName}` : allocation.employeeId}</TableCell>
                        <TableCell>{allocation.resourceRequest?.title ?? "Direct allocation"}</TableCell>
                        <TableCell><AllocationStatusChip status={allocation.status} /></TableCell>
                        <TableCell>{dateOnly(allocation.startDate)} – {dateOnly(allocation.endDate) || "Open"}</TableCell>
                        <TableCell><Button size="small" onClick={(event) => { event.stopPropagation(); setSelectedAllocationId(allocation.id); }}>Details</Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      </Stack>

      {selectedAllocation && (
        <Card sx={{ mt: 2 }}>
          <CardContent>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
              <Box>
                <Typography variant="h6">Allocation details</Typography>
                <Typography color="text.secondary">{selectedAllocation.employee ? `${selectedAllocation.employee.firstName} ${selectedAllocation.employee.lastName}` : selectedAllocation.employeeId} · {selectedAllocation.allocationPercentage}% · {formatDate(selectedAllocation.startDate)} to {formatDate(selectedAllocation.endDate)}</Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                {canManage && selectedAllocation.status === "CONFIRMED" && <Button variant="outlined" onClick={openEditDialog} disabled={pending}>Modify</Button>}
                {canManage && !["CANCELLED", "RELEASED"].includes(selectedAllocation.status) && <Button color="error" variant="outlined" onClick={() => { setActionError(""); setCancelDialog(true); }} disabled={pending}>Cancel</Button>}
              </Stack>
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Allocation history</Typography>
            {!selectedAllocation.history?.length && <Typography color="text.secondary" sx={{ mt: 1 }}>No history records found.</Typography>}
            <Stack spacing={1} sx={{ mt: 1 }}>
              {selectedAllocation.history?.map((entry) => <Paper key={entry.id} variant="outlined" sx={{ p: 1.5 }}><Typography variant="body2"><strong>{entry.actor?.displayName ?? "Authenticated user"}</strong> · {formatDate(entry.createdAt)}</Typography><Typography variant="body2" color="text.secondary">{entry.previousStatus ? `${statusLabel(entry.previousStatus)} → ` : ""}{statusLabel(entry.newStatus)} · {entry.newPercentage ?? "-"}% · {entry.reason ?? "No justification supplied"}</Typography></Paper>)}
            </Stack>
          </CardContent>
        </Card>
      )}

      <AllocationDialog open={allocationDialog} title="Confirm allocation" form={form} setForm={setForm} error={actionError} pending={pending} onClose={() => setAllocationDialog(false)} onConfirm={() => void createAllocation()} confirmLabel="Confirm allocation" />
      <AllocationDialog open={editDialog} title="Modify allocation" form={form} setForm={setForm} error={actionError} pending={pending} onClose={() => setEditDialog(false)} onConfirm={() => void updateAllocation()} confirmLabel="Save changes" />
      <Dialog open={cancelDialog} onClose={() => !pending && setCancelDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Cancel this allocation?</DialogTitle>
        <DialogContent><Typography color="text.secondary">The allocation will remain in history and will no longer consume active capacity.</Typography>{actionError && <Alert severity="error" sx={{ mt: 2 }}>{actionError}</Alert>}</DialogContent>
        <DialogActions><Button onClick={() => setCancelDialog(false)} disabled={pending}>Keep allocation</Button><Button color="error" variant="contained" onClick={() => void cancelAllocation()} disabled={pending}>{pending ? "Cancelling..." : "Confirm cancellation"}</Button></DialogActions>
      </Dialog>
    </Container>
  );
}

function LinearStatus({ text }: { text: string }) {
  return <Stack direction="row" spacing={1} sx={{ alignItems: "center", py: 2 }}><CircularProgress size={18} /><Typography variant="body2">{text}</Typography></Stack>;
}

function MatchResults({ query, canManage, onAllocate }: { query: ReturnType<typeof useAllocationMatches>; canManage: boolean; onAllocate: (candidate: AllocationCandidate) => void }) {
  if (query.isLoading) return <Card><CardContent><LinearStatus text="Calculating explainable matches..." /></CardContent></Card>;
  if (query.isError) return <Alert severity="error">Matching results are unavailable. Refresh and try again.</Alert>;
  const candidates = query.data?.candidates ?? [];
  if (!candidates.length) return <Card><CardContent><Typography color="text.secondary">No active employees were found.</Typography></CardContent></Card>;
  return <Stack spacing={1.5}>{candidates.map((candidate) => <Card key={candidate.employee.id} variant="outlined"><CardContent><Stack direction="row" spacing={2} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}><Box><Typography sx={{ fontWeight: 800 }}>{candidate.employee.firstName} {candidate.employee.lastName}</Typography><Typography variant="body2" color="text.secondary">{candidate.employee.title ?? "Employee"} · {candidate.employee.workMode} · {candidate.capacityAvailable}% available</Typography></Box><Stack direction="row" spacing={1} sx={{ alignItems: "center" }}><Chip label={`${candidate.score}%`} color={candidate.eligible ? "success" : "default"} size="small" />{candidate.eligible && canManage && <Button size="small" variant="contained" onClick={() => onAllocate(candidate)}>Allocate</Button>}</Stack></Stack><Accordion disableGutters sx={{ mt: 1, boxShadow: "none", background: "transparent" }}><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="body2">Why this match?</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}>{candidate.missingSkills.length > 0 && <Alert severity="warning" sx={{ mb: 1 }}>Mandatory requirements not met: {candidate.missingSkills.map((skill) => skill.skillName).join(", ")}</Alert>}{candidate.criteria.map((criterion) => <Stack key={criterion.key} direction="row" spacing={1} sx={{ mb: 0.5, alignItems: "flex-start" }}><Typography variant="body2" sx={{ minWidth: 150, fontWeight: 700 }}>{criterion.label}</Typography><Typography variant="body2" color="text.secondary">{criterion.score}/{criterion.weight} · {criterion.explanation}</Typography></Stack>)}</AccordionDetails></Accordion></CardContent></Card>)}</Stack>;
}

type AllocationForm = { percentage: string; startDate: string; endDate: string; notes: string };
function AllocationDialog({ open, title, form, setForm, error, pending, onClose, onConfirm, confirmLabel }: { open: boolean; title: string; form: AllocationForm; setForm: (value: AllocationForm) => void; error: string; pending: boolean; onClose: () => void; onConfirm: () => void; confirmLabel: string }) {
  return <Dialog open={open} onClose={() => !pending && onClose()} fullWidth maxWidth="sm"><DialogTitle>{title}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField label="Allocation percentage" type="number" value={form.percentage} onChange={(event) => setForm({ ...form, percentage: event.target.value })} slotProps={{ htmlInput: { min: 1, max: 100 } }} /><TextField label="Start date" type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} /><TextField label="End date" type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} /><TextField label="Justification / notes" multiline minRows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />{error && <Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={pending}>Cancel</Button><Button variant="contained" onClick={onConfirm} disabled={pending}>{pending ? "Saving..." : confirmLabel}</Button></DialogActions></Dialog>;
}

export default AllocationsPage;
