import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import { useMemo, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { useAuditLogs } from "../queries/useAuditLogs";
import type { AuditEvent, AuditListParams } from "../api/apiClient";

const ENTITY_TYPES = [
  "EMPLOYEE",
  "EMPLOYEE_SKILL",
  "CERTIFICATION",
  "RESOURCE_REQUEST",
  "RESOURCE_REQUEST_SKILL",
  "ALLOCATION",
  "USER",
  "AUTH_SESSION",
  "AUDIT_RETENTION_POLICY",
];

const ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "DEACTIVATE",
  "SUBMIT",
  "APPROVE",
  "REJECT",
  "RETURN_FOR_EDIT",
  "CANCEL",
  "FULFILL",
  "EXPIRE",
  "PENDING",
  "CONFIRMED",
  "RELEASED",
  "CANCELLED",
  "COMPLETED",
  "LOGIN",
  "LOGOUT",
];

type ChipColor =
  | "default"
  | "primary"
  | "secondary"
  | "error"
  | "info"
  | "success"
  | "warning";

const actionColor = (action: string): ChipColor => {
  if (["CREATE", "APPROVE", "FULFILL", "CONFIRMED", "LOGIN"].includes(action))
    return "success";
  if (["REJECT", "DELETE", "CANCEL", "CANCELLED", "EXPIRE"].includes(action))
    return "error";
  if (["UPDATE", "SUBMIT", "RETURN_FOR_EDIT", "DEACTIVATE"].includes(action))
    return "warning";
  return "default";
};

const formatTimestamp = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "—";

const JsonBlock = ({ label, value }: { label: string; value: unknown }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
      {label}
    </Typography>
    <Box
      component="pre"
      sx={{
        m: 0,
        p: 1.5,
        borderRadius: 2,
        bgcolor: "#f1f5f9",
        border: "1px solid #dbe4f0",
        fontSize: 12,
        overflowX: "auto",
        maxHeight: 320,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}
    >
      {value === null || value === undefined
        ? "No value recorded"
        : JSON.stringify(value, null, 2)}
    </Box>
  </Box>
);

const DetailRow = ({ label, value }: { label: string; value?: string | null }) => (
  <Stack direction={{ xs: "column", sm: "row" }} spacing={0.5} sx={{ py: 0.5 }}>
    <Typography variant="body2" color="text.secondary" sx={{ minWidth: 160 }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ wordBreak: "break-all" }}>
      {value || "—"}
    </Typography>
  </Stack>
);

export const AuditLogsPage = () => {
  const { hasPermission } = useAuth();
  const canReadAudit = hasPermission(["audit.read"]);

  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");
  const [action, setAction] = useState("");
  const [actorId, setActorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<AuditEvent | null>(null);

  const invalidRange = Boolean(from && to && from > to);

  const params = useMemo<AuditListParams>(
    () => ({
      page: page + 1,
      limit,
      ...(entityType ? { entityType } : {}),
      ...(entityId.trim() ? { entityId: entityId.trim() } : {}),
      ...(action ? { action } : {}),
      ...(actorId.trim() ? { actorId: actorId.trim() } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to: `${to}T23:59:59.999Z` } : {}),
    }),
    [page, limit, entityType, entityId, action, actorId, from, to],
  );

  const query = useAuditLogs(params, canReadAudit && !invalidRange);

  if (!canReadAudit) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="warning">
          Your account does not have permission to view audit records.
        </Alert>
      </Container>
    );
  }

  const events = query.data?.data ?? [];
  const total = query.data?.total ?? 0;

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
            Audit Logs
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Immutable, append-only history of business and administrative
            actions with actor, timestamp, and request correlation.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<RefreshOutlined />}
          onClick={() => void query.refetch()}
          disabled={query.isFetching || invalidRange}
        >
          Refresh
        </Button>
      </Stack>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField
            select
            fullWidth
            size="small"
            label="Entity type"
            value={entityType}
            onChange={(event) => {
              setEntityType(event.target.value);
              setPage(0);
            }}
            slotProps={{
              inputLabel: { shrink: true },
              select: { native: true },
            }}
          >
            <option value="">All</option>
            {ENTITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField
            select
            fullWidth
            size="small"
            label="Action"
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(0);
            }}
            slotProps={{
              inputLabel: { shrink: true },
              select: { native: true },
            }}
          >
            <option value="">All</option>
            {ACTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField
            fullWidth
            size="small"
            label="Entity ID"
            value={entityId}
            onChange={(event) => {
              setEntityId(event.target.value);
              setPage(0);
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField
            fullWidth
            size="small"
            label="Actor ID"
            value={actorId}
            onChange={(event) => {
              setActorId(event.target.value);
              setPage(0);
            }}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="From"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(0);
            }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="To"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(0);
            }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Grid>
      </Grid>

      {invalidRange && (
        <Alert severity="error" sx={{ mb: 2 }}>
          The start date must be before or equal to the end date.
        </Alert>
      )}

      {query.isLoading ? (
        <Stack spacing={1.5} sx={{ py: 8, alignItems: "center" }} role="status">
          <CircularProgress />
          <Typography color="text.secondary">Loading audit records…</Typography>
        </Stack>
      ) : query.isError ? (
        <Alert
          severity="error"
          action={
            <Button onClick={() => void query.refetch()}>Retry</Button>
          }
          sx={{ mb: 2 }}
        >
          Audit records could not be loaded. Try again.
        </Alert>
      ) : events.length === 0 ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          No audit events match the selected filters.
        </Alert>
      ) : (
        <>
          <TableContainer
            sx={{ border: "1px solid #dbe4f0", borderRadius: 2 }}
          >
            <Table size="small" aria-label="Audit events">
              <TableHead>
                <TableRow>
                  <TableCell>Timestamp</TableCell>
                  <TableCell>Entity</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Actor</TableCell>
                  <TableCell>Correlation ID</TableCell>
                  <TableCell align="right">Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {events.map((event) => (
                  <TableRow key={event.id} hover>
                    <TableCell>{formatTimestamp(event.timestamp)}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {event.entityType}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ wordBreak: "break-all" }}
                      >
                        {event.entityId}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={actionColor(event.action)}
                        label={event.action}
                      />
                    </TableCell>
                    <TableCell>
                      {event.actorDisplayName || event.actorId || "System"}
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="caption"
                        sx={{ wordBreak: "break-all" }}
                      >
                        {event.correlationId || "—"}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        onClick={() => setSelected(event)}
                        aria-label={`View details for ${event.entityType} ${event.action}`}
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={total}
            page={page}
            onPageChange={(_event, newPage) => setPage(newPage)}
            rowsPerPage={limit}
            onRowsPerPageChange={(event) => {
              setLimit(Number(event.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50, 100]}
          />
        </>
      )}

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        maxWidth="md"
        fullWidth
        aria-labelledby="audit-event-title"
      >
        {selected && (
          <>
            <DialogTitle id="audit-event-title">
              {selected.entityType} · {selected.action}
            </DialogTitle>
            <DialogContent dividers>
              <DetailRow label="Event ID" value={selected.id} />
              <DetailRow label="Entity ID" value={selected.entityId} />
              <DetailRow
                label="Actor"
                value={
                  selected.actorDisplayName
                    ? `${selected.actorDisplayName} (${selected.actorId})`
                    : selected.actorId
                }
              />
              <DetailRow
                label="Timestamp"
                value={formatTimestamp(selected.timestamp)}
              />
              <DetailRow label="Correlation ID" value={selected.correlationId} />
              <DetailRow label="Source IP" value={selected.ipAddress} />
              <DetailRow label="Justification" value={selected.justification} />
              {selected.metadata && (
                <DetailRow
                  label="Metadata"
                  value={JSON.stringify(selected.metadata)}
                />
              )}
              <Divider sx={{ my: 2 }} />
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <JsonBlock label="Before" value={selected.before} />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <JsonBlock label="After" value={selected.after} />
                </Grid>
              </Grid>
            </DialogContent>
          </>
        )}
      </Dialog>
    </Container>
  );
};

export default AuditLogsPage;
