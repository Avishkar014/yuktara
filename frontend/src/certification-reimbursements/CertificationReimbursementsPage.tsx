import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Paper,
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  certificationReimbursementApi,
  type CertificationReimbursement,
  type CertificationReimbursementFormData,
  type CertificationReimbursementStatus,
} from "../api/apiClient";
import { PageHeader } from "../components/enterprise/PageHeader";

const statuses: CertificationReimbursementStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "PAID",
  "CANCELLED",
];

const statusColor: Record<
  CertificationReimbursementStatus,
  "default" | "info" | "success" | "warning" | "error"
> = {
  DRAFT: "default",
  SUBMITTED: "info",
  APPROVED: "success",
  REJECTED: "error",
  PAID: "success",
  CANCELLED: "warning",
};

type CertificationReimbursementForm = Omit<
  CertificationReimbursementFormData,
  "requestedAmount"
> & { requestedAmount: string };

const emptyForm: CertificationReimbursementForm = {
  certificationName: "",
  certificationProvider: "",
  certificationDate: "",
  requestedAmount: "",
  currency: "INR",
  justification: "",
};

const safeError = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.filter((item) => typeof item === "string").join("; ");
  return "The request could not be completed. Please try again.";
};

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString() : "—";

const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(amount);

export const CertificationReimbursementsPage = ({
  reviewMode = false,
}: {
  reviewMode?: boolean;
}) => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<CertificationReimbursementStatus | "">("");
  const [form, setForm] = useState<CertificationReimbursementForm>(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [selected, setSelected] = useState<CertificationReimbursement | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [reviewError, setReviewError] = useState("");

  const queryKey = ["certification-reimbursements", reviewMode ? "review" : "own", statusFilter];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const response = reviewMode
        ? await certificationReimbursementApi.listForReview(statusFilter || undefined)
        : await certificationReimbursementApi.listMine(statusFilter || undefined);
      return response.data.data;
    },
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["certification-reimbursements"] });
  };

  const saveMutation = useMutation({
    mutationFn: async (data: CertificationReimbursementFormData) =>
      editingId
        ? certificationReimbursementApi.update(editingId, data)
        : certificationReimbursementApi.create(data),
    onSuccess: async (response) => {
      setSuccess(editingId ? "Draft updated." : "Draft reimbursement request created.");
      setFormError("");
      setEditingId(response.data.id);
      setForm({
        certificationName: response.data.certificationName,
        certificationProvider: response.data.certificationProvider,
        certificationDate: response.data.certificationDate.slice(0, 10),
        requestedAmount: String(response.data.requestedAmount),
        currency: response.data.currency,
        justification: response.data.justification,
      });
      await refresh();
    },
    onError: (error) => setFormError(safeError(error)),
  });

  const actionMutation = useMutation({
    mutationFn: async ({
      id,
      action,
      remarks,
    }: {
      id: string;
      action: "submit" | "cancel" | "approve" | "reject" | "mark-paid";
      remarks?: string;
    }) => {
      if (action === "submit") return certificationReimbursementApi.submit(id);
      if (action === "cancel") return certificationReimbursementApi.cancel(id);
      if (action === "approve") return certificationReimbursementApi.approve(id, remarks);
      if (action === "reject") return certificationReimbursementApi.reject(id, remarks ?? "");
      return certificationReimbursementApi.markPaid(id);
    },
    onSuccess: async (_response, variables) => {
      setSuccess(
        variables.action === "submit"
          ? "Request submitted for L&D review."
          : variables.action === "cancel"
            ? "Request cancelled."
            : variables.action === "approve"
              ? "Request approved."
              : variables.action === "reject"
                ? "Request rejected."
                : "Payment marked complete.",
      );
      setSelected(null);
      setReviewRemarks("");
      setReviewError("");
      await refresh();
    },
    onError: (error) => {
      if (reviewMode) setReviewError(safeError(error));
      else setFormError(safeError(error));
    },
  });

  const validateForm = () => {
    if (form.certificationName.trim().length < 2) return "Certification name is required.";
    if (form.certificationProvider.trim().length < 2) return "Certification provider is required.";
    if (!form.certificationDate) return "Certification date is required.";
    const requestedAmount = Number(form.requestedAmount);
    if (
      form.requestedAmount.trim() === "" ||
      !Number.isFinite(requestedAmount) ||
      requestedAmount <= 0
    ) {
      return "Requested amount must be greater than zero.";
    }
    if (requestedAmount > 10_000_000) {
      return "Requested amount cannot exceed 10,000,000.";
    }
    if (!/^\d+(\.\d{1,2})?$/.test(form.requestedAmount.trim())) {
      return "Requested amount can contain at most two decimal places.";
    }
    if (!/^[A-Za-z]{3}$/.test(form.currency.trim())) return "Currency must be a three-letter code.";
    if (form.justification.trim().length < 10) return "Justification must contain at least 10 characters.";
    return "";
  };

  const saveDraft = () => {
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError("");
    setSuccess("");
    saveMutation.mutate({
      ...form,
      certificationName: form.certificationName.trim(),
      certificationProvider: form.certificationProvider.trim(),
      requestedAmount: Number(form.requestedAmount),
      currency: form.currency.trim().toUpperCase(),
      justification: form.justification.trim(),
    });
  };

  const editDraft = (request: CertificationReimbursement) => {
    setEditingId(request.id);
    setForm({
      certificationName: request.certificationName,
      certificationProvider: request.certificationProvider,
      certificationDate: request.certificationDate.slice(0, 10),
      requestedAmount: String(request.requestedAmount),
      currency: request.currency,
      justification: request.justification,
    });
    setFormError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const review = (request: CertificationReimbursement, action: "approve" | "reject") => {
    if (action === "reject" && reviewRemarks.trim().length < 10) {
      setReviewError("Rejection remarks must contain at least 10 characters.");
      return;
    }
    setReviewError("");
    actionMutation.mutate({ id: request.id, action, remarks: reviewRemarks.trim() });
  };

  const renderForm = () => (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ mb: 2, justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            {editingId ? "Edit reimbursement draft" : "New reimbursement request"}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Save a draft first, then submit it for L&D review.
          </Typography>
        </Box>
        {editingId && (
          <Button
            onClick={() => {
              setEditingId("");
              setForm(emptyForm);
              setFormError("");
            }}
          >
            New request
          </Button>
        )}
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        <TextField
          label="Certification name"
          required
          value={form.certificationName}
          onChange={(event) => setForm((current) => ({ ...current, certificationName: event.target.value }))}
        />
        <TextField
          label="Certification provider"
          required
          value={form.certificationProvider}
          onChange={(event) => setForm((current) => ({ ...current, certificationProvider: event.target.value }))}
        />
        <TextField
          label="Certification date"
          type="date"
          required
          value={form.certificationDate}
          onChange={(event) => setForm((current) => ({ ...current, certificationDate: event.target.value }))}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 1 }}>
          <TextField
            label="Requested amount"
            type="number"
            required
          value={form.requestedAmount}
          onChange={(event) => setForm((current) => ({ ...current, requestedAmount: event.target.value }))}
            slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
          />
          <TextField
            label="Currency"
            required
            value={form.currency}
            onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))}
          />
        </Box>
        <TextField
          label="Business justification"
          required
          multiline
          minRows={3}
          value={form.justification}
          onChange={(event) => setForm((current) => ({ ...current, justification: event.target.value }))}
          sx={{ gridColumn: { md: "1 / -1" } }}
        />
      </Box>
      {formError && <Alert severity="error" sx={{ mt: 2 }}>{formError}</Alert>}
      <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
        <Button
          variant="contained"
          disabled={saveMutation.isPending}
          onClick={saveDraft}
        >
          {saveMutation.isPending ? "Saving..." : editingId ? "Update draft" : "Save draft"}
        </Button>
        {editingId && (
          <Button
            variant="outlined"
            disabled={actionMutation.isPending}
            onClick={() => actionMutation.mutate({ id: editingId, action: "submit" })}
          >
            Submit for review
          </Button>
        )}
      </Stack>
    </Paper>
  );

  const renderRequestTable = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Certification</TableCell>
            {reviewMode && <TableCell>Employee</TableCell>}
            <TableCell>Amount</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Submitted</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {query.data?.map((request) => (
            <TableRow key={request.id} hover>
              <TableCell>
                <Typography variant="body2" sx={{ fontWeight: 800 }}>{request.certificationName}</Typography>
                <Typography variant="caption" color="text.secondary">{request.certificationProvider}</Typography>
              </TableCell>
              {reviewMode && (
                <TableCell>
                  {request.employee.firstName} {request.employee.lastName}
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                    {request.employee.employeeNumber}
                  </Typography>
                </TableCell>
              )}
              <TableCell>{formatMoney(request.requestedAmount, request.currency)}</TableCell>
              <TableCell><Chip size="small" color={statusColor[request.status]} label={request.status} /></TableCell>
              <TableCell>{formatDate(request.submittedDate)}</TableCell>
              <TableCell align="right">
                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                  <Button size="small" onClick={() => { setSelected(request); setReviewRemarks(request.reviewRemarks ?? ""); }}>
                    Details
                  </Button>
                  {!reviewMode && request.status === "DRAFT" && (
                    <Button size="small" onClick={() => editDraft(request)}>Edit</Button>
                  )}
                  {!reviewMode && request.status === "DRAFT" && (
                    <Button size="small" onClick={() => actionMutation.mutate({ id: request.id, action: "submit" })}>Submit</Button>
                  )}
                  {!reviewMode && ["DRAFT", "SUBMITTED", "REJECTED"].includes(request.status) && (
                    <Button color="error" size="small" onClick={() => actionMutation.mutate({ id: request.id, action: "cancel" })}>Cancel</Button>
                  )}
                </Stack>
              </TableCell>
            </TableRow>
          ))}
          {!query.isLoading && !query.data?.length && (
            <TableRow>
              <TableCell colSpan={reviewMode ? 6 : 5} align="center" sx={{ py: 5 }}>
                <Typography color="text.secondary">
                  {reviewMode ? "No reimbursement requests match this filter." : "You have no reimbursement requests yet."}
                </Typography>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 }, pb: 6 }}>
      <Stack spacing={2.5}>
        <PageHeader
          eyebrow={reviewMode ? "Learning governance" : "Employee expenses"}
          title={reviewMode ? "Certification Reimbursement Reviews" : "My Certification Reimbursements"}
          description={
            reviewMode
              ? "Review employee certification-cost requests, record decisions, and track approved payments."
              : "Submit certification-cost requests and track review and payment status."
          }
        />

        {success && <Alert severity="success" onClose={() => setSuccess("")}>{success}</Alert>}
        {query.isError && (
          <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
            {safeError(query.error)}
          </Alert>
        )}

        {!reviewMode && renderForm()}

        <Paper sx={{ p: 2 }}>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 2 }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                {reviewMode ? "Request queue" : "Request history"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {query.data?.length ?? 0} request(s)
              </Typography>
            </Box>
            <TextField
              select
              label="Status"
              size="small"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as CertificationReimbursementStatus | "")}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">All statuses</MenuItem>
              {statuses.map((status) => <MenuItem key={status} value={status}>{status}</MenuItem>)}
            </TextField>
          </Stack>
        </Paper>

        {query.isLoading ? (
          <Box sx={{ display: "grid", placeItems: "center", py: 8 }}><CircularProgress /></Box>
        ) : renderRequestTable()}
      </Stack>

      <Dialog open={Boolean(selected)} onClose={() => !actionMutation.isPending && setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Reimbursement request details</DialogTitle>
        <DialogContent>
          {selected && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                <Box><Typography variant="caption" color="text.secondary">Certification</Typography><Typography sx={{ fontWeight: 800 }}>{selected.certificationName}</Typography></Box>
                <Box><Typography variant="caption" color="text.secondary">Provider</Typography><Typography>{selected.certificationProvider}</Typography></Box>
                <Box><Typography variant="caption" color="text.secondary">Certification date</Typography><Typography>{formatDate(selected.certificationDate)}</Typography></Box>
                <Box><Typography variant="caption" color="text.secondary">Requested amount</Typography><Typography sx={{ fontWeight: 800 }}>{formatMoney(selected.requestedAmount, selected.currency)}</Typography></Box>
                <Box><Typography variant="caption" color="text.secondary">Employee</Typography><Typography>{selected.employee.firstName} {selected.employee.lastName} ({selected.employee.employeeNumber})</Typography></Box>
                <Box><Typography variant="caption" color="text.secondary">Status</Typography><Chip size="small" color={statusColor[selected.status]} label={selected.status} /></Box>
              </Box>
              <Divider />
              <Box>
                <Typography variant="caption" color="text.secondary">Justification</Typography>
                <Typography sx={{ whiteSpace: "pre-wrap" }}>{selected.justification}</Typography>
              </Box>
              {selected.reviewRemarks && (
                <Box>
                  <Typography variant="caption" color="text.secondary">Review remarks</Typography>
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>{selected.reviewRemarks}</Typography>
                </Box>
              )}
              {reviewMode && selected.status === "SUBMITTED" && (
                <TextField
                  label="Review remarks"
                  multiline
                  minRows={3}
                  value={reviewRemarks}
                  onChange={(event) => setReviewRemarks(event.target.value)}
                  helperText="Required when rejecting a request."
                />
              )}
              {reviewError && <Alert severity="error">{reviewError}</Alert>}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSelected(null)} disabled={actionMutation.isPending}>Close</Button>
          {reviewMode && selected?.status === "SUBMITTED" && (
            <>
              <Button color="error" variant="outlined" disabled={actionMutation.isPending} onClick={() => selected && review(selected, "reject")}>
                Reject
              </Button>
              <Button color="success" variant="contained" disabled={actionMutation.isPending} onClick={() => selected && review(selected, "approve")}>
                Approve
              </Button>
            </>
          )}
          {reviewMode && selected?.status === "APPROVED" && (
            <Button color="success" variant="contained" disabled={actionMutation.isPending} onClick={() => selected && actionMutation.mutate({ id: selected.id, action: "mark-paid" })}>
              Mark paid
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default CertificationReimbursementsPage;
