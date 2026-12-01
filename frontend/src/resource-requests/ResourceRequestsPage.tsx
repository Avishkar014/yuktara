import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import HistoryIcon from "@mui/icons-material/History";
import { useState } from "react";
import axios from "axios";
import type { RequestStatus, ResourceRequest } from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import { useApprovalHistory } from "../queries_resource/useApprovalHistory";
import { useUpdateResourceRequestStatus } from "../queries_resource/useUpdateResourceRequestStatus";

const statusLabels: Record<RequestStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  FULFILLED: "Fulfilled",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

const statusColors: Record<RequestStatus, "default" | "info" | "success" | "error" | "warning"> = {
  DRAFT: "default",
  SUBMITTED: "info",
  APPROVED: "success",
  REJECTED: "error",
  FULFILLED: "success",
  CANCELLED: "warning",
  EXPIRED: "default",
};

const formatStatus = (status: RequestStatus) => statusLabels[status] ?? status;
const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function apiErrorMessage(error: unknown) {
  if (!axios.isAxiosError(error)) return "The request could not be completed. Please try again.";
  const status = error.response?.status;
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You are not authorized to change this request.";
  if (status === 409) return "This request changed while you were viewing it. The latest data has been loaded.";
  const message = (error.response?.data as { message?: string } | undefined)?.message;
  return Array.isArray(message) ? message.join(", ") : message || "The request could not be completed. Please try again.";
}

function StatusChip({ status }: { status: RequestStatus }) {
  return <Chip label={formatStatus(status)} color={statusColors[status] ?? "default"} size="small" />;
}

export function ResourceRequestsPage() {
  const { hasPermission } = useAuth();
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const canApprove = hasPermission(["requests.approve"]);

  const listQuery = useResourceRequestsList({ params: statusFilter ? { status: statusFilter } : {} });
  const requests = listQuery.data?.data ?? [];
  const selected = requests.find((request) => request.id === selectedId) ?? requests[0];
  const historyQuery = useApprovalHistory(selected?.id ?? "");
  const mutation = useUpdateResourceRequestStatus(selected?.id ?? "");
  const isActionable = selected?.status === "SUBMITTED" && canApprove;

  const openAction = (action: "approve" | "reject") => {
    setActionError("");
    setSuccessMessage("");
    setReason("");
    setDialog(action);
  };

  const closeDialog = () => {
    if (!mutation.isPending) setDialog(null);
  };

  const submitAction = async () => {
    if (!selected || !dialog) return;
    const trimmedReason = reason.trim();
    if (dialog === "reject" && trimmedReason.length < 10) {
      setActionError("A rejection reason of at least 10 characters is required.");
      return;
    }
    setActionError("");
    try {
      await mutation.mutateAsync(
        dialog === "reject"
          ? { status: "REJECTED", rejectionReason: trimmedReason }
          : { status: "APPROVED" },
      );
      setDialog(null);
      setSuccessMessage(`Request ${dialog === "approve" ? "approved" : "rejected"} successfully.`);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        await Promise.all([listQuery.refetch(), historyQuery.refetch()]);
      }
      setActionError(apiErrorMessage(error));
    }
  };

  return (
    <Container maxWidth="xl" sx={{ pt: 3, pb: 5 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 3, justifyContent: "space-between", alignItems: { sm: "center" } }}>
        <Box>
          <Typography variant="h5">Resource Requests</Typography>
          <Typography color="text.secondary">Review demand and manage approval decisions.</Typography>
        </Box>
        <TextField select label="Filter by status" size="small" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} sx={{ minWidth: 190 }}>
          <MenuItem value="">All statuses</MenuItem>
          {Object.entries(statusLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
      </Stack>

      {successMessage && <Alert severity="success" onClose={() => setSuccessMessage("")} sx={{ mb: 2 }}>{successMessage}</Alert>}
      {listQuery.isError && <Alert severity="error" action={<Button onClick={() => void listQuery.refetch()}>Retry</Button>} sx={{ mb: 2 }}>Unable to load resource requests.</Alert>}
      {listQuery.isLoading && <Box sx={{ py: 8, textAlign: "center" }}><CircularProgress /><Typography sx={{ mt: 1 }}>Loading resource requests...</Typography></Box>}
      {!listQuery.isLoading && !listQuery.isError && requests.length === 0 && <Paper sx={{ p: 5, textAlign: "center" }}><Typography variant="h6">No resource requests found</Typography><Typography color="text.secondary">Try another status filter.</Typography></Paper>}

      {!listQuery.isLoading && !listQuery.isError && requests.length > 0 && (
        <Stack direction={{ xs: "column", lg: "row" }} spacing={2}>
          <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
            {requests.map((request) => (
              <RequestCard key={request.id} request={request} selected={request.id === selected?.id} onSelect={() => setSelectedId(request.id)} />
            ))}
          </Stack>
          {selected && (
            <Card sx={{ flex: 1, minWidth: 0, alignSelf: "flex-start" }}>
              <CardContent>
                <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Box><Typography variant="h6">{selected.title}</Typography><Typography color="text.secondary">{selected.project?.name ?? "Project unavailable"}</Typography></Box>
                  <StatusChip status={selected.status} />
                </Stack>
                <Divider sx={{ my: 2 }} />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 2 }}>
                  <Button variant="contained" color="success" startIcon={<CheckCircleIcon />} disabled={!isActionable || mutation.isPending} onClick={() => openAction("approve")}>Approve</Button>
                  <Button variant="outlined" color="error" startIcon={<CloseIcon />} disabled={!isActionable || mutation.isPending} onClick={() => openAction("reject")}>Reject</Button>
                </Stack>
                {!canApprove && selected.status === "SUBMITTED" && <Alert severity="info">Approval actions are restricted to authorized users.</Alert>}
                {canApprove && selected.status !== "SUBMITTED" && <Alert severity="info">Only submitted requests can be approved or rejected.</Alert>}
                <Typography variant="subtitle1" sx={{ mt: 2, fontWeight: 800 }}><HistoryIcon sx={{ verticalAlign: "middle", mr: 0.5 }} />Approval history</Typography>
                <ApprovalTimeline query={historyQuery} />
              </CardContent>
            </Card>
          )}
        </Stack>
      )}

      <Dialog open={dialog !== null} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>{dialog === "approve" ? "Approve resource request?" : "Reject resource request?"}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {dialog === "approve" ? "This records an approval and changes the request status." : "A reason is required and will be recorded in the approval history."}
          </Typography>
          {dialog === "reject" && <TextField autoFocus fullWidth multiline minRows={4} label="Rejection reason" value={reason} onChange={(event) => setReason(event.target.value)} error={Boolean(actionError)} helperText={actionError || `${reason.trim().length}/1000 characters; minimum 10`} slotProps={{ htmlInput: { maxLength: 1000 } }} />}
          {dialog === "approve" && actionError && <Alert severity="error">{actionError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog} disabled={mutation.isPending}>Cancel</Button>
          <Button variant="contained" color={dialog === "approve" ? "success" : "error"} onClick={() => void submitAction()} disabled={mutation.isPending || (dialog === "reject" && reason.trim().length < 10)}>
            {mutation.isPending ? "Saving..." : dialog === "approve" ? "Confirm approval" : "Confirm rejection"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

function RequestCard({ request, selected, onSelect }: { request: ResourceRequest; selected: boolean; onSelect: () => void }) {
  return (
    <Card variant={selected ? "elevation" : "outlined"} sx={{ cursor: "pointer", borderColor: selected ? "primary.main" : undefined }} onClick={onSelect}>
      <CardContent>
        <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
          <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 800 }} noWrap>{request.title}</Typography><Typography variant="body2" color="text.secondary" noWrap>{request.project?.name ?? "Project unavailable"}</Typography></Box>
          <StatusChip status={request.status} />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{request.headcount} resource{request.headcount === 1 ? "" : "s"} · {request.allocationPercentage}% allocation</Typography>
      </CardContent>
    </Card>
  );
}

function ApprovalTimeline({ query }: { query: ReturnType<typeof useApprovalHistory> }) {
  if (query.isLoading) return <Box sx={{ py: 3, textAlign: "center" }}><CircularProgress size={24} /></Box>;
  if (query.isError) return <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>Approval history is unavailable.</Alert>;
  if (!query.data?.length) return <Typography color="text.secondary" sx={{ py: 2 }}>No approval decisions have been recorded.</Typography>;
  return <List disablePadding>{query.data.map((entry) => <ListItem key={entry.id} alignItems="flex-start" sx={{ px: 0 }}><ListItemText primary={<><StatusChip status={entry.previousStatus} /> <Typography component="span" sx={{ mx: 0.5 }}>→</Typography> <StatusChip status={entry.newStatus} /></>} secondary={<><strong>{entry.actorDisplayName}</strong> · {formatDate(entry.createdAt)}{entry.rejectionReason && <><br /><strong>Reason:</strong> {entry.rejectionReason}</>}{entry.comment && <><br />{entry.comment}</>}</>} /></ListItem>)}</List>;
}

export default ResourceRequestsPage;


