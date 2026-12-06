import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/Edit";
import HistoryIcon from "@mui/icons-material/History";
import { useMemo, useState } from "react";
import axios from "axios";
import type {
  ProjectReference,
  InterviewStatus,
  RequestStatus,
  ResourceRequest,
  ResourceRequestCreateStatus,
  ResourceRequestFormData,
  ResourceRequestSkill,
  Shift,
  SkillCatalogEntry,
  UpdateResourceRequestPayload,
  WorkMode,
} from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import { useProjects } from "../queries/useProjects";
import { useSkills } from "../queries/useSkills";
import { useApprovalHistory } from "../queries_resource/useApprovalHistory";
import {
  resourceRequestFormSchema,
  useCreateResourceRequest,
  useUpdateResourceRequest,
} from "../queries_resource/useCreateResourceRequest";
import { useResourceRequestDetail } from "../queries_resource/useResourceRequestDetail";
import { useResourceRequestsList } from "../queries_resource/useResourceRequestsList";
import { useSyncResourceRequestSkills } from "../queries_resource/useSyncResourceRequestSkills";
import { useUpdateResourceRequestStatus } from "../queries_resource/useUpdateResourceRequestStatus";
import {
  useExpireOverdueResourceRequests,
  useUpdateResourceRequestInterview,
} from "../queries_resource/useResourceRequestLifecycle";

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

const workModeLabels: Record<WorkMode, string> = {
  ON_SITE: "On-site",
  REMOTE: "Remote",
  HYBRID: "Hybrid",
};

const shiftLabels: Record<Shift, string> = {
  MORNING: "Morning",
  AFTERNOON: "Afternoon",
  NIGHT: "Night",
};

const interviewStatusLabels: Record<InterviewStatus, string> = {
  NOT_REQUIRED: "Not required",
  PENDING: "Pending",
  SCHEDULED: "Scheduled",
  PASSED: "Passed",
  FAILED: "Failed",
};

const nextInterviewStatuses: Record<InterviewStatus, InterviewStatus[]> = {
  NOT_REQUIRED: ["PENDING"],
  PENDING: ["SCHEDULED", "PASSED", "FAILED"],
  SCHEDULED: ["PASSED", "FAILED"],
  PASSED: [],
  FAILED: [],
};

interface SkillRequirementForm {
  rowId: string;
  skillId: string;
  minimumProficiency: string;
}

interface RequestFormState {
  title: string;
  description: string;
  projectId: string;
  headcount: string;
  allocationPercentage: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  workMode: WorkMode;
  shift: Shift;
  location: string;
  priority: string;
  billingStatus: string;
  businessJustification: string;
  expectedFulfillmentDate: string;
  experienceRange: string;
  mandatoryCertificationName: string;
  requiredDomain: string;
  preferredDomains: string;
  interviewRequired: boolean;
  mandatorySkills: SkillRequirementForm[];
  preferredSkills: SkillRequirementForm[];
}

type FieldErrors = Record<string, string>;

const emptyForm = (): RequestFormState => ({
  title: "",
  description: "",
  projectId: "",
  headcount: "1",
  allocationPercentage: "100",
  dateRangeStart: "",
  dateRangeEnd: "",
  workMode: "HYBRID",
  shift: "MORNING",
  location: "",
  priority: "5",
  billingStatus: "",
  businessJustification: "",
  expectedFulfillmentDate: "",
  experienceRange: "",
  mandatoryCertificationName: "",
  requiredDomain: "",
  preferredDomains: "",
  interviewRequired: false,
  mandatorySkills: [],
  preferredSkills: [],
});

const formatStatus = (status: RequestStatus) => statusLabels[status] ?? status;
const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

const toDateInput = (value?: string | null) => value ? value.slice(0, 10) : "";

function apiErrorMessage(error: unknown) {
  if (!axios.isAxiosError(error)) return "The request could not be completed. Please try again.";
  const status = error.response?.status;
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You are not authorized to change this request.";
  if (status === 409) return "This request changed while you were viewing it. The latest data has been loaded.";
  const payload = error.response?.data as { message?: string | string[]; errors?: string[][] } | undefined;
  const message = payload?.message;
  if (Array.isArray(message)) return message.join(", ");
  if (payload?.errors?.flat().length) return payload.errors.flat().join(", ");
  return typeof message === "string" ? message : "The request could not be completed. Please try again.";
}

function StatusChip({ status }: { status: RequestStatus }) {
  return <Chip label={formatStatus(status)} color={statusColors[status] ?? "default"} size="small" />;
}

function requestSkills(request?: ResourceRequest | null): ResourceRequestSkill[] {
  if (!request) return [];
  if (request.resourceRequestSkills?.length) return request.resourceRequestSkills;
  return [...(request.mandatorySkills ?? []), ...(request.preferredSkills ?? [])];
}

function formFromRequest(request: ResourceRequest): RequestFormState {
  const skills = requestSkills(request);
  const toRow = (skill: ResourceRequestSkill): SkillRequirementForm => ({
    rowId: `${skill.id}-${skill.skillId}`,
    skillId: skill.skillId,
    minimumProficiency: String(skill.minimumProficiency ?? 1),
  });

  return {
    title: request.title ?? "",
    description: request.description ?? "",
    projectId: request.projectId ?? "",
    headcount: String(request.headcount ?? 1),
    allocationPercentage: String(request.allocationPercentage ?? 100),
    dateRangeStart: toDateInput(request.dateRangeStart),
    dateRangeEnd: toDateInput(request.dateRangeEnd),
    workMode: request.workMode ?? "HYBRID",
    shift: request.shift ?? "MORNING",
    location: request.location ?? "",
    priority: String(request.priority ?? 5),
    billingStatus: request.billingStatus ?? "",
    businessJustification: request.businessJustification ?? "",
    expectedFulfillmentDate: toDateInput(request.expectedFulfillmentDate),
    experienceRange: request.experienceRange ?? "",
    mandatoryCertificationName: request.mandatoryCertificationName ?? "",
    requiredDomain: request.requiredDomain ?? "",
    preferredDomains: (request.preferredDomains ?? []).join(", "),
    interviewRequired:
      request.interviewRequired ?? request.interviewStatus !== "NOT_REQUIRED",
    mandatorySkills: skills.filter((skill) => skill.mandatory).map(toRow),
    preferredSkills: skills.filter((skill) => !skill.mandatory).map(toRow),
  };
}

function toFormPayload(
  form: RequestFormState,
  status: ResourceRequestCreateStatus,
): ResourceRequestFormData {
  return {
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    projectId: form.projectId,
    headcount: Number(form.headcount),
    allocationPercentage: Number(form.allocationPercentage),
    dateRangeStart: form.dateRangeStart,
    dateRangeEnd: form.dateRangeEnd || form.dateRangeStart,
    workMode: form.workMode,
    shift: form.shift,
    location: form.location.trim(),
    priority: Number(form.priority),
    billingStatus: form.billingStatus.trim() || undefined,
    businessJustification: form.businessJustification.trim() || undefined,
    expectedFulfillmentDate: form.expectedFulfillmentDate || undefined,
    experienceRange: form.experienceRange.trim() || undefined,
    mandatoryCertificationName: form.mandatoryCertificationName.trim() || undefined,
    requiredDomain: form.requiredDomain.trim() || undefined,
    preferredDomains: form.preferredDomains.split(",").map((item) => item.trim()).filter(Boolean),
    interviewRequired: form.interviewRequired,
    status,
    mandatorySkills: form.mandatorySkills.map((skill) => ({
      skillId: skill.skillId,
      minimumProficiency: Number(skill.minimumProficiency),
    })),
    preferredSkills: form.preferredSkills.map((skill) => ({
      skillId: skill.skillId,
      minimumProficiency: Number(skill.minimumProficiency) || 1,
    })),
  };
}

function validationErrors(payload: ResourceRequestFormData, submit: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const parsed = resourceRequestFormSchema.safeParse(payload);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      if (!errors[key]) errors[key] = issue.message;
    }
  }
  if (submit && !payload.expectedFulfillmentDate) {
    errors.expectedFulfillmentDate = "Expected fulfilment date is required before submission";
  }
  if (submit && (payload.mandatorySkills ?? []).length === 0) {
    errors.mandatorySkills = "Add at least one mandatory skill before submission";
  }
  return errors;
}

export function ResourceRequestsPage() {
  const { hasPermission } = useAuth();
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [dialog, setDialog] = useState<"approve" | "reject" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editRequestId, setEditRequestId] = useState("");
  const [form, setForm] = useState<RequestFormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [formApiError, setFormApiError] = useState("");
  const [interviewDraft, setInterviewDraft] = useState<{
    requestId: string;
    status: InterviewStatus;
    date: string;
    outcome: string;
  }>({ requestId: "", status: "PENDING", date: "", outcome: "" });
  const canApprove = hasPermission(["requests.approve"]);
  const canManage = hasPermission(["requests.manage"]);

  const listQuery = useResourceRequestsList({ params: statusFilter ? { status: statusFilter } : {} });
  const requests = listQuery.data?.data ?? [];
  const selected = requests.find((request) => request.id === selectedId) ?? requests[0];
  const historyQuery = useApprovalHistory(selected?.id ?? "");
  const approvalMutation = useUpdateResourceRequestStatus(selected?.id ?? "");
  const formStatusMutation = useUpdateResourceRequestStatus(editRequestId || selected?.id || "");
  const createMutation = useCreateResourceRequest();
  const updateMutation = useUpdateResourceRequest();
  const syncMutation = useSyncResourceRequestSkills();
  const interviewMutation = useUpdateResourceRequestInterview(selected?.id ?? "");
  const expiryMutation = useExpireOverdueResourceRequests();
  const projectsQuery = useProjects(formOpen);
  const skillsQuery = useSkills(formOpen);
  const detailQuery = useResourceRequestDetail(editRequestId, {
    enabled: formOpen && editMode && Boolean(editRequestId),
  });
  const isActionable = selected?.status === "SUBMITTED" && canApprove;
  const canCancel = canManage && ["DRAFT", "SUBMITTED", "APPROVED"].includes(selected?.status ?? "");
  const canEdit = canManage && ["DRAFT", "REJECTED"].includes(selected?.status ?? "");
  const formPending = createMutation.isPending || updateMutation.isPending || syncMutation.isPending || formStatusMutation.isPending;

  const currentInterviewStatus = selected?.interviewStatus ?? "NOT_REQUIRED";
  const defaultInterviewStatus =
    nextInterviewStatuses[currentInterviewStatus][0] ?? currentInterviewStatus;
  const interviewStatus =
    interviewDraft.requestId === selected?.id
      ? interviewDraft.status
      : defaultInterviewStatus;
  const interviewDate =
    interviewDraft.requestId === selected?.id
      ? interviewDraft.date
      : toDateInput(selected?.interviewScheduledAt);
  const interviewOutcome =
    interviewDraft.requestId === selected?.id
      ? interviewDraft.outcome
      : selected?.interviewOutcome ?? "";

  const selectedSkillIds = useMemo(() => new Set([
    ...form.mandatorySkills.map((skill) => skill.skillId),
    ...form.preferredSkills.map((skill) => skill.skillId),
  ]), [form.mandatorySkills, form.preferredSkills]);

  const saveInterview = async () => {
    if (!selected) return;
    setActionError("");
    if (interviewStatus === "SCHEDULED" && !interviewDate) {
      setActionError("Interview date is required for a scheduled interview.");
      return;
    }
    if (
      ["PASSED", "FAILED"].includes(interviewStatus) &&
      !interviewOutcome.trim()
    ) {
      setActionError(
        "Interview outcome is required for a passed or failed interview.",
      );
      return;
    }
    try {
      await interviewMutation.mutateAsync({
        status: interviewStatus,
        scheduledAt:
          interviewStatus === "SCHEDULED" ? interviewDate : undefined,
        outcome: ["PASSED", "FAILED"].includes(interviewStatus)
          ? interviewOutcome.trim()
          : undefined,
      });
      setSuccessMessage(
        `Interview status updated to ${interviewStatusLabels[interviewStatus]}.`,
      );
    } catch (error) {
      setActionError(apiErrorMessage(error));
    }
  };

  const runExpirySweep = async () => {
    setActionError("");
    try {
      const result = await expiryMutation.mutateAsync();
      setSuccessMessage(
        result.expiredCount === 0
          ? "No eligible overdue requests were found."
          : `${result.expiredCount} overdue request(s) expired successfully.`,
      );
    } catch (error) {
      setActionError(apiErrorMessage(error));
    }
  };

  const openAction = (action: "approve" | "reject" | "cancel") => {
    setActionError("");
    setSuccessMessage("");
    setReason("");
    setDialog(action);
  };

  const closeAction = () => {
    if (!approvalMutation.isPending && !formStatusMutation.isPending) setDialog(null);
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
      if (dialog === "cancel") {
        await formStatusMutation.mutateAsync({ status: "CANCELLED", comment: trimmedReason || undefined });
      } else {
        await approvalMutation.mutateAsync(
          dialog === "reject"
            ? { status: "REJECTED", rejectionReason: trimmedReason }
            : { status: "APPROVED" },
        );
      }
      setDialog(null);
      setSuccessMessage(`Request ${dialog === "approve" ? "approved" : dialog === "reject" ? "rejected" : "cancelled"} successfully.`);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        await Promise.all([listQuery.refetch(), historyQuery.refetch()]);
      }
      setActionError(apiErrorMessage(error));
    }
  };

  const openCreate = () => {
    setEditMode(false);
    setEditRequestId("");
    setForm(emptyForm());
    setFormErrors({});
    setFormApiError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  const openEdit = () => {
    if (!selected) return;
    setEditMode(true);
    setEditRequestId(selected.id);
    setForm(formFromRequest(selected));
    setFormErrors({});
    setFormApiError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (!formPending) setFormOpen(false);
  };

  const updateForm = <K extends keyof RequestFormState>(field: K, value: RequestFormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const addSkill = (kind: "mandatory" | "preferred") => {
    const available = (skillsQuery.data ?? []).find((skill) => !selectedSkillIds.has(skill.id));
    if (!available) return;
    const row: SkillRequirementForm = {
      rowId: `${kind}-${Date.now()}-${available.id}`,
      skillId: available.id,
      minimumProficiency: kind === "mandatory" ? "3" : "1",
    };
    const key = kind === "mandatory" ? "mandatorySkills" : "preferredSkills";
    setForm((current) => ({ ...current, [key]: [...current[key], row] }));
    setFormErrors((current) => {
      const next = { ...current };
      delete next.mandatorySkills;
      delete next.preferredSkills;
      return next;
    });
  };

  const removeSkill = (kind: "mandatory" | "preferred", rowId: string) => {
    const key = kind === "mandatory" ? "mandatorySkills" : "preferredSkills";
    setForm((current) => ({ ...current, [key]: current[key].filter((skill) => skill.rowId !== rowId) }));
  };

  const changeSkill = (kind: "mandatory" | "preferred", rowId: string, skillId: string) => {
    const key = kind === "mandatory" ? "mandatorySkills" : "preferredSkills";
    setForm((current) => ({
      ...current,
      [key]: current[key].map((skill) => skill.rowId === rowId ? { ...skill, skillId } : skill),
    }));
  };

  const changeProficiency = (kind: "mandatory" | "preferred", rowId: string, value: string) => {
    const key = kind === "mandatory" ? "mandatorySkills" : "preferredSkills";
    setForm((current) => ({
      ...current,
      [key]: current[key].map((skill) => skill.rowId === rowId ? { ...skill, minimumProficiency: value } : skill),
    }));
  };

  const saveForm = async (submit: boolean) => {
    setFormApiError("");
    setFormErrors({});
      const status: ResourceRequestCreateStatus = submit ? "SUBMITTED" : "DRAFT";
    const payload = toFormPayload(form, status);
    const errors = validationErrors(payload, submit);
    if (Object.keys(errors).length) {
      setFormErrors(errors);
      return;
    }

    try {
      if (!editMode) {
        const created = await createMutation.mutateAsync(payload);
        setSelectedId(created.id);
        setSuccessMessage(submit ? "Resource request created and submitted successfully." : "Resource request draft created successfully.");
        setFormOpen(false);
        return;
      }

      const current = detailQuery.data?.id === editRequestId
        ? detailQuery.data
        : selected?.id === editRequestId
          ? selected
          : undefined;
      if (!current) throw new Error("The request could not be loaded for editing.");
      const baseData: UpdateResourceRequestPayload = {
        title: payload.title,
        description: payload.description,
        headcount: payload.headcount,
        allocationPercentage: payload.allocationPercentage,
        dateRangeStart: payload.dateRangeStart,
        dateRangeEnd: payload.dateRangeEnd,
        workMode: payload.workMode,
        shift: payload.shift,
        location: payload.location,
        priority: payload.priority,
        billingStatus: payload.billingStatus,
        businessJustification: payload.businessJustification,
        expectedFulfillmentDate: payload.expectedFulfillmentDate,
        experienceRange: payload.experienceRange,
        mandatoryCertificationName: payload.mandatoryCertificationName,
        requiredDomain: payload.requiredDomain,
        preferredDomains: payload.preferredDomains,
        interviewRequired: payload.interviewRequired,
      };
      await updateMutation.mutateAsync({ id: editRequestId, data: baseData });
      await syncMutation.mutateAsync({
        requestId: editRequestId,
        currentSkills: requestSkills(current),
        mandatorySkills: payload.mandatorySkills ?? [],
        preferredSkills: (payload.preferredSkills ?? []).map((skill) => ({
          skillId: skill.skillId,
          minimumProficiency: skill.minimumProficiency ?? 1,
        })),
      });

      if (current.status === "REJECTED") {
        await formStatusMutation.mutateAsync({ status: "DRAFT", comment: "Request reopened for editing." });
      }
      if (submit) {
        await formStatusMutation.mutateAsync({ status: "SUBMITTED", comment: form.businessJustification.trim() || undefined });
      }
      setSuccessMessage(submit ? "Resource request updated and submitted successfully." : "Resource request draft updated successfully.");
      setFormOpen(false);
    } catch (error) {
      setFormApiError(apiErrorMessage(error));
    }
  };

  const skillOptions = (kind: "mandatory" | "preferred", currentSkillId: string) => {
    const otherKey = kind === "mandatory" ? "preferredSkills" : "mandatorySkills";
    const usedElsewhere = new Set(form[otherKey].map((skill) => skill.skillId));
    return (skillsQuery.data ?? []).filter((skill) => skill.id === currentSkillId || !usedElsewhere.has(skill.id));
  };

  return (
    <Container maxWidth="xl" sx={{ pt: 3, pb: 5 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 3, justifyContent: "space-between", alignItems: { sm: "center" } }}>
        <Box>
          <Typography variant="h5">Resource Requests</Typography>
          <Typography color="text.secondary">Review demand and manage approval decisions.</Typography>
        </Box>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField select label="Filter by status" size="small" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} sx={{ minWidth: 190 }}>
            <MenuItem value="">All statuses</MenuItem>
            {Object.entries(statusLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
          {canManage && <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>Create request</Button>}
          {canApprove && (
            <Button
              variant="outlined"
              onClick={() => void runExpirySweep()}
              disabled={expiryMutation.isPending}
            >
              {expiryMutation.isPending ? "Checking..." : "Expire overdue"}
            </Button>
          )}
        </Stack>
      </Stack>

      {successMessage && <Alert severity="success" onClose={() => setSuccessMessage("")} sx={{ mb: 2 }}>{successMessage}</Alert>}
      {listQuery.isError && <Alert severity="error" action={<Button onClick={() => void listQuery.refetch()}>Retry</Button>} sx={{ mb: 2 }}>Unable to load resource requests.</Alert>}
      {listQuery.isLoading && <Box sx={{ py: 8, textAlign: "center" }}><CircularProgress /><Typography sx={{ mt: 1 }}>Loading resource requests...</Typography></Box>}
      {!listQuery.isLoading && !listQuery.isError && requests.length === 0 && <Paper sx={{ p: 5, textAlign: "center" }}><Typography variant="h6">No resource requests found</Typography><Typography color="text.secondary">{canManage ? "Create a resource request to start the approval workflow." : "Try another status filter."}</Typography></Paper>}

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
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                  Customer interview
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, mb: 1, alignItems: "center" }}>
                  <Chip
                    label={interviewStatusLabels[selected.interviewStatus ?? "NOT_REQUIRED"]}
                    color={
                      selected.interviewStatus === "FAILED"
                        ? "error"
                        : selected.interviewStatus === "PASSED"
                          ? "success"
                          : "info"
                    }
                    size="small"
                  />
                  {selected.interviewScheduledAt && (
                    <Typography variant="body2" color="text.secondary">
                      Scheduled: {formatDate(selected.interviewScheduledAt)}
                    </Typography>
                  )}
                </Stack>
                {selected.interviewOutcome && (
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    Outcome: {selected.interviewOutcome}
                  </Typography>
                )}
                {canManage && nextInterviewStatuses[selected.interviewStatus ?? "NOT_REQUIRED"].length > 0 && (
                  <Stack spacing={1.5} sx={{ mb: 2 }}>
                    <TextField
                      select
                      size="small"
                      label="Interview status"
                      value={interviewStatus}
                      onChange={(event) => setInterviewDraft({
                        requestId: selected.id,
                        status: event.target.value as InterviewStatus,
                        date: interviewDate,
                        outcome: interviewOutcome,
                      })}
                    >
                      {nextInterviewStatuses[selected.interviewStatus ?? "NOT_REQUIRED"].map((status) => (
                        <MenuItem key={status} value={status}>
                          {interviewStatusLabels[status]}
                        </MenuItem>
                      ))}
                    </TextField>
                    {interviewStatus === "SCHEDULED" && (
                      <TextField
                        type="date"
                        size="small"
                        label="Interview date"
                        value={interviewDate}
                        onChange={(event) => setInterviewDraft({
                          requestId: selected.id,
                          status: interviewStatus,
                          date: event.target.value,
                          outcome: interviewOutcome,
                        })}
                        slotProps={{ inputLabel: { shrink: true } }}
                      />
                    )}
                    {["PASSED", "FAILED"].includes(interviewStatus) && (
                      <TextField
                        multiline
                        minRows={2}
                        size="small"
                        label="Interview outcome"
                        value={interviewOutcome}
                        onChange={(event) => setInterviewDraft({
                          requestId: selected.id,
                          status: interviewStatus,
                          date: interviewDate,
                          outcome: event.target.value,
                        })}
                      />
                    )}
                    <Button
                      variant="outlined"
                      onClick={() => void saveInterview()}
                      disabled={interviewMutation.isPending}
                    >
                      {interviewMutation.isPending ? "Saving..." : "Update interview"}
                    </Button>
                  </Stack>
                )}
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 2 }}>
                  <Button variant="contained" color="success" startIcon={<CheckCircleIcon />} disabled={!isActionable || approvalMutation.isPending} onClick={() => openAction("approve")}>Approve</Button>
                  <Button variant="outlined" color="error" startIcon={<CloseIcon />} disabled={!isActionable || approvalMutation.isPending} onClick={() => openAction("reject")}>Reject</Button>
                  {canEdit && <Button variant="outlined" startIcon={<EditIcon />} onClick={openEdit}>Edit</Button>}
                  {canCancel && <Button variant="outlined" color="warning" startIcon={<CancelIcon />} onClick={() => openAction("cancel")}>Cancel</Button>}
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

      <Dialog open={dialog !== null} onClose={closeAction} fullWidth maxWidth="sm">
        <DialogTitle>{dialog === "approve" ? "Approve resource request?" : dialog === "reject" ? "Reject resource request?" : "Cancel resource request?"}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {dialog === "approve" ? "This records an approval and changes the request status." : dialog === "reject" ? "A reason is required and will be recorded in the approval history." : "This closes the request. The reason is optional but will be recorded in the workflow history."}
          </Typography>
          {dialog !== "approve" && <TextField autoFocus fullWidth multiline minRows={dialog === "reject" ? 4 : 2} label={dialog === "reject" ? "Rejection reason" : "Cancellation reason"} value={reason} onChange={(event) => setReason(event.target.value)} error={Boolean(actionError)} helperText={actionError || (dialog === "reject" ? `${reason.trim().length}/1000 characters; minimum 10` : "Optional cancellation note")} slotProps={{ htmlInput: { maxLength: 1000 } }} />}
          {dialog === "approve" && actionError && <Alert severity="error">{actionError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeAction} disabled={approvalMutation.isPending || formStatusMutation.isPending}>Close</Button>
          <Button variant="contained" color={dialog === "approve" ? "success" : dialog === "reject" ? "error" : "warning"} onClick={() => void submitAction()} disabled={approvalMutation.isPending || formStatusMutation.isPending || (dialog === "reject" && reason.trim().length < 10)}>
            {approvalMutation.isPending || formStatusMutation.isPending ? "Saving..." : dialog === "approve" ? "Confirm approval" : dialog === "reject" ? "Confirm rejection" : "Confirm cancellation"}
          </Button>
        </DialogActions>
      </Dialog>

      <ResourceRequestFormDialog
        open={formOpen}
        editMode={editMode}
        form={form}
        errors={formErrors}
        apiError={formApiError}
        pending={formPending}
        projects={projectsQuery.data ?? []}
        skills={skillsQuery.data ?? []}
        projectsLoading={projectsQuery.isLoading}
        skillsLoading={skillsQuery.isLoading}
        referencesError={projectsQuery.isError || skillsQuery.isError}
        detailLoading={editMode && detailQuery.isLoading}
        onClose={closeForm}
        onUpdate={updateForm}
        onAddSkill={addSkill}
        onRemoveSkill={removeSkill}
        onChangeSkill={changeSkill}
        onChangeProficiency={changeProficiency}
        skillOptions={skillOptions}
        onSaveDraft={() => void saveForm(false)}
        onSubmit={() => void saveForm(true)}
      />
    </Container>
  );
}

function ResourceRequestFormDialog({
  open,
  editMode,
  form,
  errors,
  apiError,
  pending,
  projects,
  skills,
  projectsLoading,
  skillsLoading,
  referencesError,
  detailLoading,
  onClose,
  onUpdate,
  onAddSkill,
  onRemoveSkill,
  onChangeSkill,
  onChangeProficiency,
  skillOptions,
  onSaveDraft,
  onSubmit,
}: {
  open: boolean;
  editMode: boolean;
  form: RequestFormState;
  errors: FieldErrors;
  apiError: string;
  pending: boolean;
  projects: ProjectReference[];
  skills: SkillCatalogEntry[];
  projectsLoading: boolean;
  skillsLoading: boolean;
  referencesError: boolean;
  detailLoading: boolean;
  onClose: () => void;
  onUpdate: <K extends keyof RequestFormState>(field: K, value: RequestFormState[K]) => void;
  onAddSkill: (kind: "mandatory" | "preferred") => void;
  onRemoveSkill: (kind: "mandatory" | "preferred", rowId: string) => void;
  onChangeSkill: (kind: "mandatory" | "preferred", rowId: string, skillId: string) => void;
  onChangeProficiency: (kind: "mandatory" | "preferred", rowId: string, value: string) => void;
  skillOptions: (kind: "mandatory" | "preferred", currentSkillId: string) => SkillCatalogEntry[];
  onSaveDraft: () => void;
  onSubmit: () => void;
}) {
  const skillError = errors.mandatorySkills || errors.preferredSkills;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle>{editMode ? "Edit resource request" : "Create resource request"}</DialogTitle>
      <DialogContent dividers>
        {detailLoading && <Box sx={{ py: 4, textAlign: "center" }}><CircularProgress size={28} /><Typography sx={{ mt: 1 }}>Loading request details...</Typography></Box>}
        {!detailLoading && (
          <Stack spacing={3}>
            {apiError && <Alert severity="error">{apiError}</Alert>}
            {referencesError && <Alert severity="error">Projects and skills could not be loaded. Close the dialog and try again.</Alert>}

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Request details</Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, mt: 1 }}>
                <TextField required label="Request title" value={form.title} onChange={(event) => onUpdate("title", event.target.value)} error={Boolean(errors.title)} helperText={errors.title} />
                <TextField required select label="Project" value={form.projectId} onChange={(event) => onUpdate("projectId", event.target.value)} disabled={editMode || projectsLoading} error={Boolean(errors.projectId)} helperText={errors.projectId || (projectsLoading ? "Loading projects..." : undefined)}>
                  {projects.map((project) => <MenuItem key={project.id} value={project.id}>{project.name} ({project.code})</MenuItem>)}
                </TextField>
                <TextField multiline minRows={3} label="Request details" value={form.description} onChange={(event) => onUpdate("description", event.target.value)} sx={{ gridColumn: { sm: "1 / -1" } }} />
                <TextField required type="number" label="Number of resources" value={form.headcount} onChange={(event) => onUpdate("headcount", event.target.value)} error={Boolean(errors.headcount)} helperText={errors.headcount} slotProps={{ htmlInput: { min: 1 } }} />
                <TextField required type="number" label="Allocation percentage" value={form.allocationPercentage} onChange={(event) => onUpdate("allocationPercentage", event.target.value)} error={Boolean(errors.allocationPercentage)} helperText={errors.allocationPercentage} slotProps={{ htmlInput: { min: 1, max: 100 } }} />
                <TextField required type="date" label="Start date" value={form.dateRangeStart} onChange={(event) => onUpdate("dateRangeStart", event.target.value)} error={Boolean(errors.dateRangeStart)} helperText={errors.dateRangeStart} slotProps={{ inputLabel: { shrink: true } }} />
                <TextField type="date" label="End date" value={form.dateRangeEnd} onChange={(event) => onUpdate("dateRangeEnd", event.target.value)} error={Boolean(errors.dateRangeEnd)} helperText={errors.dateRangeEnd} slotProps={{ inputLabel: { shrink: true } }} />
                <TextField select label="Work mode" value={form.workMode} onChange={(event) => onUpdate("workMode", event.target.value as WorkMode)}>
                  {Object.entries(workModeLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
                </TextField>
                <TextField select label="Shift" value={form.shift} onChange={(event) => onUpdate("shift", event.target.value as Shift)}>
                  {Object.entries(shiftLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
                </TextField>
                <TextField label="Location" value={form.location} onChange={(event) => onUpdate("location", event.target.value)} />
                <TextField required type="number" label="Priority (1–10)" value={form.priority} onChange={(event) => onUpdate("priority", event.target.value)} error={Boolean(errors.priority)} helperText={errors.priority} slotProps={{ htmlInput: { min: 1, max: 10 } }} />
              </Box>
            </Box>

            <Divider />
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Commercial and delivery</Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, mt: 1 }}>
                <TextField select label="Billing status" value={form.billingStatus} onChange={(event) => onUpdate("billingStatus", event.target.value)}>
                  <MenuItem value="">Not specified</MenuItem>
                  <MenuItem value="BILLABLE">Billable</MenuItem>
                  <MenuItem value="NON_BILLABLE">Non-billable</MenuItem>
                  <MenuItem value="INTERNAL">Internal</MenuItem>
                </TextField>
                <TextField type="date" label="Expected fulfilment date" value={form.expectedFulfillmentDate} onChange={(event) => onUpdate("expectedFulfillmentDate", event.target.value)} error={Boolean(errors.expectedFulfillmentDate)} helperText={errors.expectedFulfillmentDate} slotProps={{ inputLabel: { shrink: true } }} />
                <TextField label="Experience range" placeholder="e.g. 5–8 years" value={form.experienceRange} onChange={(event) => onUpdate("experienceRange", event.target.value)} />
                <TextField label="Mandatory certification" value={form.mandatoryCertificationName} onChange={(event) => onUpdate("mandatoryCertificationName", event.target.value)} />
                <TextField label="Required domain" value={form.requiredDomain} onChange={(event) => onUpdate("requiredDomain", event.target.value)} helperText="Used for the 5-point domain-experience match factor" />
                <TextField label="Preferred domains" value={form.preferredDomains} onChange={(event) => onUpdate("preferredDomains", event.target.value)} helperText="Comma-separated domains" />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={form.interviewRequired}
                      onChange={(event) => onUpdate("interviewRequired", event.target.checked)}
                    />
                  }
                  label="Customer interview required"
                />
                <TextField multiline minRows={3} label="Business justification" value={form.businessJustification} onChange={(event) => onUpdate("businessJustification", event.target.value)} sx={{ gridColumn: { sm: "1 / -1" } }} />
              </Box>
            </Box>

            <Divider />
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Skill requirements</Typography>
              <Typography variant="body2" color="text.secondary">Proficiency is rated from 1 (foundation) to 5 (expert).</Typography>
              {skillError && <Alert severity="error" sx={{ mt: 1 }}>{skillError}</Alert>}
              <SkillEditor
                title="Mandatory skills"
                kind="mandatory"
                rows={form.mandatorySkills}
                skills={skills}
                loading={skillsLoading}
                onAdd={onAddSkill}
                onRemove={onRemoveSkill}
                onChangeSkill={onChangeSkill}
                onChangeProficiency={onChangeProficiency}
                skillOptions={skillOptions}
              />
              <SkillEditor
                title="Preferred skills"
                kind="preferred"
                rows={form.preferredSkills}
                skills={skills}
                loading={skillsLoading}
                onAdd={onAddSkill}
                onRemove={onRemoveSkill}
                onChangeSkill={onChangeSkill}
                onChangeProficiency={onChangeProficiency}
                skillOptions={skillOptions}
              />
            </Box>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={pending}>Cancel</Button>
        <Button variant="outlined" onClick={onSaveDraft} disabled={pending || detailLoading}>{pending ? "Saving..." : "Save draft"}</Button>
        <Button variant="contained" onClick={onSubmit} disabled={pending || detailLoading}>{pending ? "Saving..." : "Save & submit"}</Button>
      </DialogActions>
    </Dialog>
  );
}

function SkillEditor({
  title,
  kind,
  rows,
  skills,
  loading,
  onAdd,
  onRemove,
  onChangeSkill,
  onChangeProficiency,
  skillOptions,
}: {
  title: string;
  kind: "mandatory" | "preferred";
  rows: SkillRequirementForm[];
  skills: SkillCatalogEntry[];
  loading: boolean;
  onAdd: (kind: "mandatory" | "preferred") => void;
  onRemove: (kind: "mandatory" | "preferred", rowId: string) => void;
  onChangeSkill: (kind: "mandatory" | "preferred", rowId: string, skillId: string) => void;
  onChangeProficiency: (kind: "mandatory" | "preferred", rowId: string, value: string) => void;
  skillOptions: (kind: "mandatory" | "preferred", currentSkillId: string) => SkillCatalogEntry[];
}) {
  return (
    <Box sx={{ mt: 2, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
      <Stack direction="row" sx={{ mb: rows.length ? 1 : 0, justifyContent: "space-between", alignItems: "center" }}>
        <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={() => onAdd(kind)} disabled={loading || !skills.length}>Add skill</Button>
      </Stack>
      {!rows.length && <Typography variant="body2" color="text.secondary">{loading ? "Loading skills..." : "No skills added."}</Typography>}
      {rows.map((row, index) => (
        <Stack key={row.rowId} direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 1 }}>
          <TextField select fullWidth label={`${title} skill ${index + 1}`} value={row.skillId} onChange={(event) => onChangeSkill(kind, row.rowId, event.target.value)}>
            {skillOptions(kind, row.skillId).map((skill) => <MenuItem key={skill.id} value={skill.id}>{skill.name}</MenuItem>)}
          </TextField>
          <TextField select label="Minimum proficiency" value={row.minimumProficiency} onChange={(event) => onChangeProficiency(kind, row.rowId, event.target.value)} sx={{ minWidth: 180 }}>
            {[1, 2, 3, 4, 5].map((level) => <MenuItem key={level} value={String(level)}>{level}</MenuItem>)}
          </TextField>
          <IconButton aria-label={`Remove ${title.toLowerCase()} skill ${index + 1}`} onClick={() => onRemove(kind, row.rowId)}><DeleteOutlineIcon /></IconButton>
        </Stack>
      ))}
    </Box>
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
