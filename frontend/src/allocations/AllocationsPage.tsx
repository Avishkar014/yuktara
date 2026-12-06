import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card,
  CardContent, Chip, CircularProgress, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, MenuItem, Paper, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Typography, Checkbox,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useEffect, useState } from "react";
import axios from "axios";
import type {
  AllocationCandidate,
  AllocationStatus,
  AutoAllocationCandidate,
  AutoAllocationRecommendation,
  ResourceRequestShortlistEntry,
} from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import {
  useAllocation, useAllocationMatches, useAllocations, useCancelAllocation,
  useConfirmAutoAllocation, useCreateAllocation, useGenerateAutoAllocation,
  useUpdateAllocation, useUpdateAllocationStatus,
} from "../queries_allocations/useAllocations";
import {
  useAddShortlistCandidate,
  useRemoveShortlistCandidate,
  useResourceRequestShortlist,
  useUpdateShortlistNotes,
} from "../queries_resource/useResourceRequestShortlist";
import { EmptyState } from "../components/enterprise/EmptyState";
import { PageHeader } from "../components/enterprise/PageHeader";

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
  if (error.response?.status === 409) return "Capacity has changed or conflicts with an existing allocation. Review availability, adjust the percentage or dates, then try again.";
  const message = (error.response?.data as { message?: string } | undefined)?.message;
  return Array.isArray(message) ? message.join(", ") : message || "The allocation request could not be completed.";
}

function AllocationStatusChip({ status }: { status: AllocationStatus }) {
  return <Chip size="small" label={statusLabel(status)} color={statusColor[status]} />;
}

type AllocationForm = { percentage: string; startDate: string; endDate: string; notes: string };

export function AllocationsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(["allocations.manage"]);
  const canInitiate = canManage || hasPermission(["allocations.initiate"]);
  const canShortlist = canInitiate;
  const [statusFilter, setStatusFilter] = useState("");
  const [requestId, setRequestId] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState<AllocationCandidate | null>(null);
  const [selectedAllocationId, setSelectedAllocationId] = useState("");
  const [allocationDialog, setAllocationDialog] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [cancelDialog, setCancelDialog] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(false);
  const [autoPreviewOpen, setAutoPreviewOpen] = useState(false);
  const [autoConfirmOpen, setAutoConfirmOpen] = useState(false);
  const [autoRecommendation, setAutoRecommendation] =
    useState<AutoAllocationRecommendation | null>(null);
  const [selectedAutoEmployeeIds, setSelectedAutoEmployeeIds] = useState<string[]>([]);
  const [autoPercentages, setAutoPercentages] = useState<Record<string, number>>({});
  const [autoNotes, setAutoNotes] = useState("");
  const [autoResult, setAutoResult] = useState("");
  const [noteDialogEntry, setNoteDialogEntry] = useState<ResourceRequestShortlistEntry | null>(null);
  const [noteText, setNoteText] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState<AllocationForm>({ percentage: "100", startDate: "", endDate: "", notes: "" });

  const allocationsQuery = useAllocations(statusFilter ? { status: statusFilter } : {});
  const requestsQuery = useResourceRequestsList({ params: { status: "APPROVED", limit: 100 } });
  const matchesQuery = useAllocationMatches(requestId);
  const shortlistQuery = useResourceRequestShortlist(requestId, canShortlist);
  const detailQuery = useAllocation(selectedAllocationId);
  const createMutation = useCreateAllocation();
  const updateMutation = useUpdateAllocation();
  const statusMutation = useUpdateAllocationStatus();
  const cancelMutation = useCancelAllocation();
  const autoGenerateMutation = useGenerateAutoAllocation();
  const autoConfirmMutation = useConfirmAutoAllocation();
  const addShortlistMutation = useAddShortlistCandidate();
  const removeShortlistMutation = useRemoveShortlistCandidate();
  const updateShortlistNotesMutation = useUpdateShortlistNotes();
  const selectedRequest = requestsQuery.data?.data.find((request) => request.id === requestId);
  const allocations = allocationsQuery.data?.data ?? [];
  const shortlistEntries = shortlistQuery.data ?? [];
  const selectedAllocation = detailQuery.data;
  const pending =
    createMutation.isPending ||
    updateMutation.isPending ||
    statusMutation.isPending ||
    cancelMutation.isPending ||
    addShortlistMutation.isPending ||
    removeShortlistMutation.isPending ||
    updateShortlistNotesMutation.isPending;

  useEffect(() => {
    if (
      requestId &&
      !requestsQuery.isLoading &&
      !requestsQuery.isError &&
      requestsQuery.data &&
      !requestsQuery.data.data.some((request) => request.id === requestId)
    ) {
      const timer = window.setTimeout(() => {
        setRequestId("");
        setSelectedCandidate(null);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [requestId, requestsQuery.data, requestsQuery.isError, requestsQuery.isLoading]);

  const selectRequest = (id: string) => {
    setRequestId(id);
    setSelectedCandidate(null);
    setActionError("");
    setAutoPreviewOpen(false);
    setAutoConfirmOpen(false);
    setAutoRecommendation(null);
    setSelectedAutoEmployeeIds([]);
    setAutoNotes("");
    setAutoResult("");
  };

  const toggleShortlist = async (candidate: AllocationCandidate) => {
    if (!canShortlist || !candidate.eligible || !requestId) return;
    const existing = shortlistEntries.find(
      (entry) => entry.employeeId === candidate.employee.id
    );
    setActionError("");
    try {
      if (existing) {
        await removeShortlistMutation.mutateAsync({
          requestId,
          employeeId: candidate.employee.id,
        });
        setSuccess(`${candidate.employee.firstName} ${candidate.employee.lastName} was removed from the persisted shortlist.`);
      } else {
        await addShortlistMutation.mutateAsync({
          requestId,
          employeeId: candidate.employee.id,
        });
        setSuccess(`${candidate.employee.firstName} ${candidate.employee.lastName} was added to the persisted shortlist.`);
      }
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  const openNoteDialog = (entry: ResourceRequestShortlistEntry) => {
    setNoteDialogEntry(entry);
    setNoteText(entry.notes ?? "");
    setActionError("");
  };

  const saveShortlistNote = async () => {
    if (!noteDialogEntry || !requestId) return;
    setActionError("");
    try {
      await updateShortlistNotesMutation.mutateAsync({
        requestId,
        employeeId: noteDialogEntry.employeeId,
        notes: noteText.trim() || undefined,
      });
      setNoteDialogEntry(null);
      setSuccess("Shortlist notes were updated.");
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  const openAllocationDialog = (candidate: AllocationCandidate) => {
    if (!selectedRequest) return;
    const shortlistedEntry = shortlistEntries.find(
      (entry) => entry.employeeId === candidate.employee.id
    );
    setSelectedCandidate(candidate);
    setActionError("");
    setForm({
      percentage: String(selectedRequest.allocationPercentage),
      startDate: dateOnly(selectedRequest.dateRangeStart),
      endDate: dateOnly(selectedRequest.dateRangeEnd),
      notes:
        shortlistedEntry?.notes ||
        (shortlistedEntry ? "Shortlisted candidate." : ""),
    });
    setAllocationDialog(true);
  };

  const validateForm = () => {
    const percentage = Number(form.percentage);
    if (!Number.isFinite(percentage) || percentage < 1 || percentage > 100) return "Allocation percentage must be between 1 and 100.";
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) return "Enter a valid allocation date range.";
    if (selectedRequest && (form.startDate < dateOnly(selectedRequest.dateRangeStart) || form.endDate > dateOnly(selectedRequest.dateRangeEnd))) {
      return "Allocation dates must remain within the approved request date range.";
    }
    return "";
  };

  const createAllocation = async () => {
    if (!selectedCandidate || !selectedRequest) return;
    const validationError = validateForm();
    if (validationError) { setActionError(validationError); return; }
    setActionError("");
    try {
      const createdAllocation = await createMutation.mutateAsync({
        employeeId: selectedCandidate.employee.id,
        projectId: selectedRequest.projectId,
        resourceRequestId: selectedRequest.id,
        allocationPercentage: Number(form.percentage),
        startDate: form.startDate,
        endDate: form.endDate,
        notes: form.notes.trim() || undefined,
      });
      setAllocationDialog(false);
      setSelectedAllocationId(createdAllocation.id);
      setSuccess("Allocation submitted and is pending Resource Manager confirmation.");
    } catch (error) { setActionError(errorMessage(error)); }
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
    const percentage = Number(form.percentage);
    if (!Number.isFinite(percentage) || percentage < 1 || percentage > 100) { setActionError("Allocation percentage must be between 1 and 100."); return; }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) { setActionError("Enter a valid allocation date range."); return; }
    setActionError("");
    try {
      await updateMutation.mutateAsync({
        id: selectedAllocation.id,
        payload: { allocationPercentage: percentage, startDate: form.startDate, endDate: form.endDate, notes: form.notes.trim() || undefined, reason: "Allocation details updated by Resource Manager" },
      });
      setEditDialog(false);
      setSuccess("Allocation updated successfully.");
    } catch (error) { setActionError(errorMessage(error)); }
  };

  const confirmAllocation = async () => {
    if (!selectedAllocation) return;
    setActionError("");
    try {
      await statusMutation.mutateAsync({ id: selectedAllocation.id, status: "CONFIRMED", reason: "Allocation confirmed after capacity review" });
      setConfirmDialog(false);
      setSuccess("Allocation confirmed successfully.");
    } catch (error) { setActionError(errorMessage(error)); }
  };

  const cancelAllocation = async () => {
    if (!selectedAllocation) return;
    setActionError("");
    try {
      await cancelMutation.mutateAsync(selectedAllocation.id);
      setCancelDialog(false);
      setSuccess("Allocation cancelled successfully.");
    } catch (error) { setActionError(errorMessage(error)); }
  };

  const toggleAutoCandidate = (candidate: AutoAllocationCandidate) => {
    setSelectedAutoEmployeeIds((current) =>
      current.includes(candidate.employee.id)
        ? current.filter((id) => id !== candidate.employee.id)
        : [...current, candidate.employee.id],
    );
  };

  const openAutoAllocation = async () => {
    if (!requestId) return;
    setActionError("");
    try {
      const recommendation = await autoGenerateMutation.mutateAsync(requestId);
      setAutoRecommendation(recommendation);
      const recommended = recommendation.candidates.filter(
        (candidate) => candidate.recommended,
      );
      setSelectedAutoEmployeeIds(
        recommended.map((candidate) => candidate.employee.id),
      );
      setAutoPercentages(
        Object.fromEntries(
          recommendation.candidates.map((candidate) => [
            candidate.employee.id,
            candidate.allocationPercentage,
          ]),
        ),
      );
      setAutoPreviewOpen(true);
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  const reviewAutoAllocation = () => {
    const remaining = autoRecommendation?.remainingPositions ?? 0;
    if (!selectedAutoEmployeeIds.length) {
      setActionError("Select at least one candidate before confirming.");
      return;
    }
    if (selectedAutoEmployeeIds.length > remaining) {
      setActionError(`Only ${remaining} position(s) remain for this request.`);
      return;
    }
    for (const employeeId of selectedAutoEmployeeIds) {
      const percentage = autoPercentages[employeeId];
      if (!Number.isFinite(percentage) || percentage < 1 || percentage > 100) {
        setActionError("Each selected candidate must have an allocation percentage between 1 and 100.");
        return;
      }
    }
    setActionError("");
    setAutoConfirmOpen(true);
  };

  const confirmAutoAllocation = async () => {
    if (!requestId) return;
    setActionError("");
    try {
      const result = await autoConfirmMutation.mutateAsync({
        resourceRequestId: requestId,
        payload: {
          selectedCandidates: selectedAutoEmployeeIds.map((employeeId) => ({
            employeeId,
            allocationPercentage: autoPercentages[employeeId],
          })),
          notes: autoNotes.trim() || undefined,
        },
      });
      setAutoConfirmOpen(false);
      setAutoPreviewOpen(false);
      setAutoResult(
        `${result.createdAllocationCount} allocation(s) confirmed; ${result.unfilledPositions} position(s) unfilled.`,
      );
      setSuccess(result.message);
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  return (
    <Container maxWidth="xl" sx={{ pt: { xs: 1, md: 2 }, pb: 5 }}>
      <PageHeader
        eyebrow="Workforce deployment"
        title="Allocation Engine"
        description="Match eligible employees, review explainable recommendations, and confirm capacity-safe allocations."
        actions={
          <TextField select size="small" label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} sx={{ minWidth: 180 }}>
            <MenuItem value="">All statuses</MenuItem><MenuItem value="PENDING">Pending</MenuItem><MenuItem value="CONFIRMED">Confirmed</MenuItem><MenuItem value="RELEASED">Released</MenuItem><MenuItem value="CANCELLED">Cancelled</MenuItem><MenuItem value="COMPLETED">Completed</MenuItem>
          </TextField>
        }
      />
      {success && <Alert severity="success" onClose={() => setSuccess("")} sx={{ mb: 2 }}>{success}</Alert>}
      {autoResult && <Alert severity="info" onClose={() => setAutoResult("")} sx={{ mb: 2 }}>{autoResult}</Alert>}
      {!canInitiate && <Alert severity="info" sx={{ mb: 2 }}>You can view your allocation data, but matching, recommendations and allocation changes are restricted.</Alert>}

      <Stack direction={{ xs: "column", lg: "row" }} spacing={2}>
          <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
            {canInitiate && <>
          <Card><CardContent>
            <Typography variant="h6">Find a match</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Only approved requests are eligible for matching. The matching service validates skills, certifications and capacity.</Typography>
            <TextField select fullWidth label="Approved resource request" value={requestId} onChange={(event) => selectRequest(event.target.value)}>
              <MenuItem value="">Select a request</MenuItem>
              {(requestsQuery.data?.data ?? []).map((request) => <MenuItem key={request.id} value={request.id}>{request.title} · {request.project?.name ?? request.projectId}</MenuItem>)}
            </TextField>
            {canManage && requestId && (
              <Button
                variant="contained"
                onClick={() => void openAutoAllocation()}
                disabled={autoGenerateMutation.isPending}
                sx={{ mt: 2 }}
              >
                Auto-allocate
              </Button>
            )}
            {requestsQuery.isLoading && <LinearStatus text="Loading approved requests..." />}
            {requestsQuery.isError && <Alert severity="error" sx={{ mt: 2 }}>Approved requests are unavailable.</Alert>}
            {selectedRequest && (
              <Box sx={{ mt: 2, p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                  Customer interview: {selectedRequest.interviewStatus ?? "NOT_REQUIRED"}
                </Typography>
                {selectedRequest.interviewScheduledAt && (
                  <Typography variant="body2" color="text.secondary">
                    Scheduled: {formatDate(selectedRequest.interviewScheduledAt)}
                  </Typography>
                )}
                {selectedRequest.interviewOutcome && (
                  <Typography variant="body2" color="text.secondary">
                    Outcome: {selectedRequest.interviewOutcome}
                  </Typography>
                )}
              </Box>
            )}
          </CardContent></Card>
          {requestId && <>
            {canShortlist && (
              <ShortlistSummary
                query={shortlistQuery}
                entries={shortlistEntries}
              />
            )}
            <MatchResults
              query={matchesQuery}
              canInitiate={canInitiate}
              canShortlist={canShortlist}
              shortlistEntries={shortlistEntries}
              onToggleShortlist={toggleShortlist}
              onEditShortlistNote={openNoteDialog}
              onAllocate={openAllocationDialog}
            />
          </>}
            </>}
            {!canInitiate && <Card><CardContent>
              <Typography variant="h6">Your allocations</Typography>
              <Typography variant="body2" color="text.secondary">Employee matching and allocation initiation are restricted to Project Manager and Resource Manager roles. Your own assignments are listed alongside.</Typography>
            </CardContent></Card>}
        </Stack>

        <Card sx={{ flex: 1.35, minWidth: 0 }}><CardContent>
          <Typography variant="h6" sx={{ mb: 2 }}>Allocations</Typography>
          {allocationsQuery.isLoading && <LinearStatus text="Loading allocations..." />}
          {allocationsQuery.isError && <Alert severity="error">Allocations are unavailable. Refresh and try again.</Alert>}
          {!allocationsQuery.isLoading && !allocationsQuery.isError && allocations.length === 0 && (
            <EmptyState
              title="No allocations found"
              description="No allocation records match the current status filter."
            />
          )}
          {allocations.length > 0 && <TableContainer component={Paper} variant="outlined"><Table size="small"><TableHead><TableRow><TableCell>Employee</TableCell><TableCell>Request</TableCell><TableCell>Status</TableCell><TableCell>Dates</TableCell><TableCell /></TableRow></TableHead><TableBody>
            {allocations.map((allocation) => <TableRow key={allocation.id} hover selected={allocation.id === selectedAllocationId} onClick={() => setSelectedAllocationId(allocation.id)} sx={{ cursor: "pointer" }}>
              <TableCell>{allocation.employee ? `${allocation.employee.firstName} ${allocation.employee.lastName}` : allocation.employeeId}</TableCell><TableCell>{allocation.resourceRequest?.title ?? "Direct allocation"}</TableCell><TableCell><AllocationStatusChip status={allocation.status} /></TableCell><TableCell>{dateOnly(allocation.startDate)} – {dateOnly(allocation.endDate) || "Open"}</TableCell><TableCell><Button size="small" onClick={(event) => { event.stopPropagation(); setSelectedAllocationId(allocation.id); }}>Details</Button></TableCell>
            </TableRow>)}
          </TableBody></Table></TableContainer>}
        </CardContent></Card>
      </Stack>

      {selectedAllocation && <Card sx={{ mt: 2 }}><CardContent>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}><Box><Typography variant="h6">Allocation details</Typography><Typography color="text.secondary">{selectedAllocation.employee ? `${selectedAllocation.employee.firstName} ${selectedAllocation.employee.lastName}` : selectedAllocation.employeeId} · {selectedAllocation.allocationPercentage}% · {formatDate(selectedAllocation.startDate)} to {formatDate(selectedAllocation.endDate)}</Typography></Box><Stack direction="row" spacing={1}>
          {canManage && selectedAllocation.status === "PENDING" && <Button variant="contained" onClick={() => { setActionError(""); setConfirmDialog(true); }} disabled={pending}>Confirm</Button>}
          {canManage && selectedAllocation.status === "CONFIRMED" && <Button variant="outlined" onClick={openEditDialog} disabled={pending}>Modify</Button>}
          {canManage && !["CANCELLED", "RELEASED", "COMPLETED"].includes(selectedAllocation.status) && <Button color="error" variant="outlined" onClick={() => { setActionError(""); setCancelDialog(true); }} disabled={pending}>Cancel</Button>}
        </Stack></Stack>
        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Allocation history</Typography>
        {!selectedAllocation.history?.length && <Typography color="text.secondary" sx={{ mt: 1 }}>No history records found.</Typography>}
        <Stack spacing={1} sx={{ mt: 1 }}>{selectedAllocation.history?.map((entry) => <Paper key={entry.id} variant="outlined" sx={{ p: 1.5 }}><Typography variant="body2"><strong>{entry.actor?.displayName ?? "Authenticated user"}</strong> · {formatDate(entry.createdAt)}</Typography><Typography variant="body2" color="text.secondary">{entry.previousStatus ? `${statusLabel(entry.previousStatus)} → ` : ""}{statusLabel(entry.newStatus)} · {entry.newPercentage ?? "-"}% · {entry.reason ?? "No justification supplied"}</Typography></Paper>)}</Stack>
      </CardContent></Card>}

      <AllocationDialog open={allocationDialog} title="Submit allocation" form={form} setForm={setForm} error={actionError} pending={pending} onClose={() => setAllocationDialog(false)} onConfirm={() => void createAllocation()} confirmLabel="Submit allocation" />
      <AllocationDialog open={editDialog} title="Modify allocation" form={form} setForm={setForm} error={actionError} pending={pending} onClose={() => setEditDialog(false)} onConfirm={() => void updateAllocation()} confirmLabel="Save changes" />
      <ConfirmationDialog open={confirmDialog} title="Confirm this allocation?" description="Capacity will be revalidated before confirmation. The employee will be notified and the decision will be recorded in allocation history." error={actionError} pending={pending} onClose={() => setConfirmDialog(false)} onConfirm={() => void confirmAllocation()} confirmLabel="Confirm allocation" />
      <ConfirmationDialog open={cancelDialog} title="Cancel this allocation?" description="The allocation will remain in history and will no longer consume active capacity." error={actionError} pending={pending} onClose={() => setCancelDialog(false)} onConfirm={() => void cancelAllocation()} confirmLabel="Confirm cancellation" destructive />
      <ShortlistNoteDialog
        open={Boolean(noteDialogEntry)}
        employeeName={
          noteDialogEntry
            ? `${noteDialogEntry.employee.firstName} ${noteDialogEntry.employee.lastName}`
            : ""
        }
        notes={noteText}
        setNotes={setNoteText}
        error={actionError}
        pending={pending}
        onClose={() => setNoteDialogEntry(null)}
        onConfirm={() => void saveShortlistNote()}
      />
      <AutoAllocationPreviewDialog
        open={autoPreviewOpen}
        recommendation={autoRecommendation ?? undefined}
        loading={autoGenerateMutation.isPending}
        errorState={autoGenerateMutation.isError}
        selectedEmployeeIds={selectedAutoEmployeeIds}
        percentages={autoPercentages}
        notes={autoNotes}
        error={actionError}
        pending={autoConfirmMutation.isPending}
        onClose={() => {
          setAutoPreviewOpen(false);
          setActionError("");
        }}
        onToggle={toggleAutoCandidate}
        onPercentageChange={(employeeId, percentage) =>
          setAutoPercentages((current) => ({ ...current, [employeeId]: percentage }))
        }
        onNotesChange={setAutoNotes}
        onReview={reviewAutoAllocation}
      />
      <ConfirmationDialog
        open={autoConfirmOpen}
        title="Confirm auto-allocation?"
        description={`${selectedAutoEmployeeIds.length} candidate(s) will receive confirmed allocations. Eligibility and capacity will be revalidated before anything is created; the batch is atomic and may be partially filled when selected candidates do not cover every remaining position.`}
        error={actionError}
        pending={autoConfirmMutation.isPending}
        onClose={() => setAutoConfirmOpen(false)}
        onConfirm={() => void confirmAutoAllocation()}
        confirmLabel="Confirm allocations"
      />
    </Container>
  );
}

function LinearStatus({ text }: { text: string }) {
  return <Stack direction="row" spacing={1} sx={{ alignItems: "center", py: 2 }}><CircularProgress size={18} /><Typography variant="body2">{text}</Typography></Stack>;
}

function ShortlistSummary({ query, entries }: { query: ReturnType<typeof useResourceRequestShortlist>; entries: ResourceRequestShortlistEntry[] }) {
  return <Card><CardContent>
    <Typography variant="h6">Saved shortlist</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Shortlisted candidates are stored with the resource request and remain available after a refresh.</Typography>
    {query.isLoading && <LinearStatus text="Loading saved shortlist..." />}
    {query.isError && <Alert severity="error">The saved shortlist is unavailable. Refresh and try again.</Alert>}
    {!query.isLoading && !query.isError && entries.length === 0 && <Typography color="text.secondary">No candidates are shortlisted for this request.</Typography>}
    {entries.length > 0 && <Stack spacing={0.5}>{entries.map((entry) => <Typography key={entry.id} variant="body2"><strong>{entry.employee.firstName} {entry.employee.lastName}</strong>{entry.notes ? ` · ${entry.notes}` : ""}</Typography>)}</Stack>}
  </CardContent></Card>;
}

function MatchResults({ query, canInitiate, canShortlist, shortlistEntries, onToggleShortlist, onEditShortlistNote, onAllocate }: { query: ReturnType<typeof useAllocationMatches>; canInitiate: boolean; canShortlist: boolean; shortlistEntries: ResourceRequestShortlistEntry[]; onToggleShortlist: (candidate: AllocationCandidate) => void; onEditShortlistNote: (entry: ResourceRequestShortlistEntry) => void; onAllocate: (candidate: AllocationCandidate) => void }) {
  if (query.isLoading) return <Card><CardContent><LinearStatus text="Calculating explainable matches..." /></CardContent></Card>;
  if (query.isError) return <Alert severity="error">Matching results are unavailable. Refresh and try again.</Alert>;
  const candidates = query.data?.candidates ?? [];
  if (!candidates.length) return <Card><CardContent><Typography color="text.secondary">No active employees were found.</Typography></CardContent></Card>;
  return <Stack spacing={1.5}>{candidates.map((candidate) => {
    const shortlistedEntry = shortlistEntries.find((entry) => entry.employeeId === candidate.employee.id);
    const shortlisted = Boolean(shortlistedEntry);
    const capacityConflict = candidate.criteria.find((criterion) => criterion.key === "availability" && !criterion.eligible);
    const matchingBonuses = candidate.criteria.filter((criterion) => criterion.key === "domain" || criterion.key === "preference");
    return <Card key={candidate.employee.id} variant="outlined"><CardContent><Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", alignItems: { sm: "flex-start" } }}><Box><Typography sx={{ fontWeight: 800 }}>{candidate.employee.firstName} {candidate.employee.lastName}</Typography><Typography variant="body2" color="text.secondary">{candidate.employee.title ?? "Employee"} · {candidate.employee.workMode} · {candidate.capacityAvailable}% available</Typography>{shortlistedEntry?.notes && <Typography variant="body2" sx={{ mt: 0.5 }}>Shortlist note: {shortlistedEntry.notes}</Typography>}</Box><Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}><Chip label={`${candidate.score}%`} color={candidate.eligible ? "success" : "default"} size="small" />{shortlisted && <Chip label="Shortlisted" color="primary" size="small" />}{candidate.eligible && canShortlist && <><Button size="small" variant="outlined" onClick={() => onToggleShortlist(candidate)}>{shortlisted ? "Remove" : "Shortlist"}</Button>{shortlistedEntry && <Button size="small" onClick={() => onEditShortlistNote(shortlistedEntry)}>Edit note</Button>}</>}{candidate.eligible && canInitiate && <Button size="small" variant="contained" onClick={() => onAllocate(candidate)}>Allocate</Button>}</Stack></Stack>
      {capacityConflict && <Alert severity="warning" sx={{ mt: 1 }}><strong>Capacity conflict:</strong> {capacityConflict.explanation} Resolve overlapping allocations or select a candidate with sufficient capacity.</Alert>}
      <Accordion disableGutters sx={{ mt: 1, boxShadow: "none", background: "transparent" }}><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="body2">Why this match?</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}>{candidate.missingSkills.length > 0 && <Alert severity="warning" sx={{ mb: 1 }}>Mandatory requirements not met: {candidate.missingSkills.map((skill) => skill.skillName).join(", ")}</Alert>}<Box sx={{ mb: 1 }}><Typography variant="subtitle2">Matching bonuses</Typography><Stack direction="row" spacing={1} sx={{ mt: 0.5, flexWrap: "wrap", gap: 1 }}>{matchingBonuses.map((criterion) => <Chip key={criterion.key} size="small" color={criterion.score > 0 ? "primary" : "default"} label={`${criterion.label}: ${criterion.score}/${criterion.weight}`} />)}</Stack></Box>{candidate.criteria.map((criterion) => <Stack key={criterion.key} direction="row" spacing={1} sx={{ mb: 0.5, alignItems: "flex-start" }}><Typography variant="body2" sx={{ minWidth: 150, fontWeight: 700 }}>{criterion.label}</Typography><Typography variant="body2" color="text.secondary">{criterion.score}/{criterion.weight} · {criterion.explanation}</Typography></Stack>)}</AccordionDetails></Accordion>
    </CardContent></Card>;
  })}</Stack>;
}

function ShortlistNoteDialog({ open, employeeName, notes, setNotes, error, pending, onClose, onConfirm }: { open: boolean; employeeName: string; notes: string; setNotes: (value: string) => void; error: string; pending: boolean; onClose: () => void; onConfirm: () => void }) {
  return <Dialog open={open} onClose={() => !pending && onClose()} fullWidth maxWidth="sm"><DialogTitle>Update shortlist note</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Typography variant="body2" color="text.secondary">Candidate: {employeeName}</Typography><TextField label="Shortlist note" multiline minRows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />{error && <Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={pending}>Cancel</Button><Button variant="contained" onClick={onConfirm} disabled={pending}>{pending ? "Saving..." : "Save note"}</Button></DialogActions></Dialog>;
}

function AutoAllocationPreviewDialog({
  open,
  recommendation,
  loading,
  errorState,
  selectedEmployeeIds,
  percentages,
  notes,
  error,
  pending,
  onClose,
  onToggle,
  onPercentageChange,
  onNotesChange,
  onReview,
}: {
  open: boolean;
  recommendation?: {
    resourceRequestId: string;
    requestedHeadcount: number;
    remainingPositions: number;
    activeAllocationCount: number;
    eligibleCandidateCount: number;
    unfilledEligiblePositions: number;
    message: string;
    candidates: AutoAllocationCandidate[];
  };
  loading: boolean;
  errorState: boolean;
  selectedEmployeeIds: string[];
  percentages: Record<string, number>;
  notes: string;
  error: string;
  pending: boolean;
  onClose: () => void;
  onToggle: (candidate: AutoAllocationCandidate) => void;
  onPercentageChange: (employeeId: string, percentage: number) => void;
  onNotesChange: (value: string) => void;
  onReview: () => void;
}) {
  return (
    <Dialog open={open} onClose={() => !pending && onClose()} fullWidth maxWidth="md">
      <DialogTitle>Auto-allocation recommendations</DialogTitle>
      <DialogContent>
        {loading && <LinearStatus text="Calculating ranked recommendations..." />}
        {errorState && (
          <Alert severity="error">
            Auto-allocation recommendations are unavailable. Refresh and try again.
          </Alert>
        )}
        {recommendation && (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity={recommendation.eligibleCandidateCount ? "info" : "warning"}>
              {recommendation.message}
            </Alert>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Typography variant="body2">
                Required headcount: <strong>{recommendation.requestedHeadcount}</strong>
              </Typography>
              <Typography variant="body2">
                Remaining positions: <strong>{recommendation.remainingPositions}</strong>
              </Typography>
              <Typography variant="body2">
                Eligible candidates: <strong>{recommendation.eligibleCandidateCount}</strong>
              </Typography>
              <Typography variant="body2">
                Unfilled eligible positions: <strong>{recommendation.unfilledEligiblePositions}</strong>
              </Typography>
            </Stack>
            {recommendation.candidates.length === 0 && (
              <Typography color="text.secondary">
                No candidate can be safely recommended for this request.
              </Typography>
            )}
            {recommendation.candidates.map((candidate) => {
              const selected = selectedEmployeeIds.includes(candidate.employee.id);
              return (
                <Paper key={candidate.employee.id} variant="outlined" sx={{ p: 1.5 }}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1}
                    sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
                  >
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Checkbox
                        checked={selected}
                        onChange={() => onToggle(candidate)}
                        slotProps={{
                          input: {
                            "aria-label": `Select ${candidate.employee.firstName} ${candidate.employee.lastName}`,
                          },
                        }}
                      />
                      <Box>
                        <Typography sx={{ fontWeight: 800 }}>
                          #{candidate.rank} {candidate.employee.firstName} {candidate.employee.lastName}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {candidate.employee.title ?? "Employee"} · {candidate.capacityAvailable}% capacity available
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Chip
                        size="small"
                        color="success"
                        label={`${candidate.score}% match`}
                      />
                      <TextField
                        label="Allocation %"
                        type="number"
                        size="small"
                        value={percentages[candidate.employee.id] ?? candidate.allocationPercentage}
                        onChange={(event) =>
                          onPercentageChange(
                            candidate.employee.id,
                            Number(event.target.value),
                          )
                        }
                        slotProps={{ htmlInput: { min: 1, max: 100 } }}
                        disabled={!selected}
                      />
                    </Stack>
                  </Stack>
                  <Accordion disableGutters sx={{ mt: 1, boxShadow: "none", background: "transparent" }}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography variant="body2">Score breakdown and eligibility</Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ pt: 0 }}>
                      {candidate.criteria.map((criterion) => (
                        <Stack
                          key={criterion.key}
                          direction="row"
                          spacing={1}
                          sx={{ mb: 0.5, alignItems: "flex-start" }}
                        >
                          <Typography variant="body2" sx={{ minWidth: 150, fontWeight: 700 }}>
                            {criterion.label}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {criterion.score}/{criterion.weight} · {criterion.explanation}
                          </Typography>
                        </Stack>
                      ))}
                    </AccordionDetails>
                  </Accordion>
                </Paper>
              );
            })}
            <TextField
              label="Decision note"
              multiline
              minRows={2}
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>Cancel</Button>
        <Button
          variant="contained"
          onClick={onReview}
          disabled={pending || !recommendation?.candidates.length}
        >
          Review confirmation
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function AllocationDialog({ open, title, form, setForm, error, pending, onClose, onConfirm, confirmLabel }: { open: boolean; title: string; form: AllocationForm; setForm: (value: AllocationForm) => void; error: string; pending: boolean; onClose: () => void; onConfirm: () => void; confirmLabel: string }) {
  return <Dialog open={open} onClose={() => !pending && onClose()} fullWidth maxWidth="sm"><DialogTitle>{title}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField label="Allocation percentage" type="number" value={form.percentage} onChange={(event) => setForm({ ...form, percentage: event.target.value })} slotProps={{ htmlInput: { min: 1, max: 100 } }} /><TextField label="Start date" type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} /><TextField label="End date" type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} /><TextField label="Justification / notes" multiline minRows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />{error && <Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={pending}>Cancel</Button><Button variant="contained" onClick={onConfirm} disabled={pending}>{pending ? "Saving..." : confirmLabel}</Button></DialogActions></Dialog>;
}

function ConfirmationDialog({ open, title, description, error, pending, onClose, onConfirm, confirmLabel, destructive = false }: { open: boolean; title: string; description: string; error: string; pending: boolean; onClose: () => void; onConfirm: () => void; confirmLabel: string; destructive?: boolean }) {
  return <Dialog open={open} onClose={() => !pending && onClose()} maxWidth="sm" fullWidth><DialogTitle>{title}</DialogTitle><DialogContent><Typography color="text.secondary">{description}</Typography>{error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}</DialogContent><DialogActions><Button onClick={onClose} disabled={pending}>Keep allocation</Button><Button color={destructive ? "error" : "primary"} variant="contained" onClick={onConfirm} disabled={pending}>{pending ? "Saving..." : confirmLabel}</Button></DialogActions></Dialog>;
}

export default AllocationsPage;
