import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { useRef, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import {
  BULK_IMPORT_MAX_FILE_BYTES,
  bulkImportApi,
  type BulkImportReport,
  type BulkRowMessage,
  type BulkValidationResult,
} from "../api/apiClient";

const MAX_ROWS = 500;
const ACCEPTED_EXTENSIONS = [".csv", ".xlsx"];

const messageText = (error: unknown, fallback: string) => {
  const response = (error as { response?: { data?: { message?: unknown } } })?.response;
  const message = response?.data?.message;
  return typeof message === "string" && message.length < 300 ? message : fallback;
};

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

const csvCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

const reportCsv = (report: BulkImportReport) => [
  ["row", "employeeNumber", "status", "employeeId", "errors", "warnings"],
  ...report.rows.map((row) => [
    row.row,
    row.employeeNumber,
    row.status,
    row.employeeId ?? "",
    row.errors.map((item) => item.message).join(" | "),
    row.warnings.map((item) => item.message).join(" | "),
  ]),
].map((row) => row.map(csvCell).join(",")).join("\n");

const Metric = ({ label, value }: { label: string; value: number }) => (
  <Card variant="outlined" sx={{ height: "100%" }}>
    <CardContent>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h5" sx={{ mt: 0.5 }}>{value}</Typography>
    </CardContent>
  </Card>
);

const Messages = ({ items }: { items: BulkRowMessage[] }) => (
  <Stack spacing={0.25}>
    {items.map((item, index) => (
      <Typography key={`${item.row ?? "message"}-${index}`} variant="body2">
        {item.field ? `${item.field}: ` : ""}{item.message}
      </Typography>
    ))}
  </Stack>
);

export const BulkUploadPage = () => {
  const { hasPermission } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [allowExisting, setAllowExisting] = useState(false);
  const [preview, setPreview] = useState<BulkValidationResult | null>(null);
  const [report, setReport] = useState<BulkImportReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState("");

  if (!hasPermission(["employees.manage"])) {
    return (
      <Container sx={{ pt: 6 }}>
        <Alert severity="error">You do not have permission to access employee bulk upload.</Alert>
      </Container>
    );
  }

  const selectFile = (candidate: File | undefined) => {
    if (!candidate) return;
    setError("");
    setPreview(null);
    setReport(null);
    const extension = `.${candidate.name.split(".").pop()?.toLowerCase() ?? ""}`;
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      setFile(null);
      setError("Unsupported file type. Choose a CSV or XLSX file.");
      return;
    }
    if (candidate.size > BULK_IMPORT_MAX_FILE_BYTES) {
      setFile(null);
      setError("The file is larger than the 2 MB limit.");
      return;
    }
    setFile(candidate);
  };

  const previewUpload = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const response = await bulkImportApi.preview(file, allowExisting);
      setPreview(response.data);
    } catch (requestError) {
      setError(messageText(requestError, "The file could not be validated. Check the format and try again."));
    } finally {
      setBusy(false);
    }
  };

  const processUpload = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setConfirmOpen(false);
    try {
      const response = await bulkImportApi.process(file, allowExisting);
      setReport(response.data);
    } catch (requestError) {
      setError(messageText(requestError, "The import could not be completed. No internal details were exposed."));
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await bulkImportApi.downloadTemplate();
      downloadBlob(response.data, "employee-bulk-import-template.csv");
    } catch (requestError) {
      setError(messageText(requestError, "The template could not be downloaded."));
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = () => {
    if (!report) return;
    downloadBlob(new Blob([reportCsv(report)], { type: "text/csv;charset=utf-8" }), "bulk-import-report.csv");
  };

  const validGroups = preview?.groups.filter((group) =>
    preview.results.filter((row) => group.rows.includes(row.row)).every((row) => row.valid),
  ) ?? [];
  const invalidGroups = preview?.groups.filter((group) =>
    preview.results.some((row) => group.rows.includes(row.row) && !row.valid),
  ) ?? [];
  const rowMessages = preview?.results.filter((row) => row.errors.length || row.warnings.length) ?? [];

  return (
    <Container maxWidth="xl" sx={{ pt: 3, pb: 5 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h5">Employee bulk upload</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Validate and add employee profiles, skills and certifications from one CSV or XLSX file.
          </Typography>
        </Box>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper sx={{ p: 3, height: "100%" }}>
              <Stack spacing={2}>
                <Typography variant="h6">1. Prepare your file</Typography>
                <Typography variant="body2" color="text.secondary">
                  Required columns: employeeNumber, firstName, lastName, email and hireDate.
                  Repeat the same employeeNumber on multiple rows to add multiple skills or certifications.
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Optional columns include phone, title, workMode, shift, location, availabilityPercentage,
                  skillName, proficiencyLevel, yearsOfExperience, primarySkill, certificationName,
                  certificationIssuer, certificationIssueDate, certificationExpiryDate and certificationLevel.
                </Typography>
                <Button variant="outlined" onClick={() => void downloadTemplate()} disabled={busy}>
                  Download CSV template
                </Button>
              </Stack>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper sx={{ p: 3, height: "100%" }}>
              <Stack spacing={2}>
                <Typography variant="h6">2. Upload and validate</Typography>
                <input
                  ref={inputRef}
                  hidden
                  type="file"
                  aria-label="Upload employee bulk file"
                  accept=".csv,.xlsx"
                  onChange={(event) => selectFile(event.target.files?.[0])}
                />
                <Button variant="contained" onClick={() => inputRef.current?.click()} disabled={busy}>
                  Choose CSV or XLSX
                </Button>
                {file && <Chip label={`${file.name} · ${(file.size / 1024).toFixed(1)} KB`} onDelete={() => setFile(null)} />}
                <FormControlLabel
                  control={<Checkbox checked={allowExisting} onChange={(event) => setAllowExisting(event.target.checked)} disabled={busy} />}
                  label="Allow existing employees"
                />
                <Typography variant="caption" color="text.secondary">
                  Add-only mode: existing employee profile fields are never overwritten. Only missing skills and certifications may be added.
                </Typography>
                <Button variant="outlined" onClick={() => void previewUpload()} disabled={!file || busy}>
                  Preview upload
                </Button>
              </Stack>
            </Paper>
          </Grid>
        </Grid>

        {busy && <LinearProgress />}
        {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}

        {preview && (
          <Stack spacing={2}>
            <Typography variant="h6">Preview results</Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Rows" value={preview.totalRows} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Unique employees" value={preview.employeeCount} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Valid rows" value={preview.validRows} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Invalid rows" value={preview.invalidRows} /></Grid>
            </Grid>
            <Alert severity={preview.invalidRows ? "warning" : "success"}>
              {validGroups.length} valid employee groups and {invalidGroups.length} groups with validation errors.
              {preview.totalRows > MAX_ROWS && ` The maximum is ${MAX_ROWS} data rows.`}
            </Alert>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ mb: 1 }}>Skills and certifications to review</Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                <Chip label={`${preview.groups.reduce((sum, group) => sum + group.skills.length, 0)} skills`} />
                <Chip label={`${preview.groups.reduce((sum, group) => sum + group.certifications.length, 0)} certifications`} />
              </Stack>
            </Paper>
            {rowMessages.length > 0 && (
              <TableContainer component={Paper}>
                <Table size="small">
                  <TableHead><TableRow><TableCell>Row</TableCell><TableCell>Employee</TableCell><TableCell>Status</TableCell><TableCell>Errors / warnings</TableCell></TableRow></TableHead>
                  <TableBody>
                    {rowMessages.map((row) => (
                      <TableRow key={row.row}>
                        <TableCell>{row.row}</TableCell>
                        <TableCell>{row.employeeNumber || "—"}</TableCell>
                        <TableCell><Chip size="small" color={row.valid ? "warning" : "error"} label={row.valid ? "Warning" : "Invalid"} /></TableCell>
                        <TableCell><Messages items={[...row.errors, ...row.warnings]} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            <Button
              variant="contained"
              disabled={busy || preview.validRows === 0}
              onClick={() => setConfirmOpen(true)}
            >
              Process valid groups
            </Button>
          </Stack>
        )}

        {report && (
          <Stack spacing={2}>
            <Divider />
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
              <Box><Typography variant="h6">Processing complete</Typography><Typography color="text.secondary">The server revalidated the upload before writing.</Typography></Box>
              <Button variant="outlined" onClick={downloadReport}>Download CSV report</Button>
            </Box>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Processed rows" value={report.processedRows} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Validation failed" value={report.rows.filter((row) => row.status === "VALIDATION_FAILED").length} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Processing failed" value={report.failedProcessingRows} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Metric label="Skipped existing data" value={report.rows.filter((row) => row.status === "SKIPPED_EXISTING_DATA").length} /></Grid>
            </Grid>
            <Paper sx={{ p: 2 }}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                <Chip color="success" label={`${report.employeesCreated} employees created`} />
                <Chip label={`${report.employeesExtended} employees extended`} />
                <Chip label={`${report.skillsAdded} skills added`} />
                <Chip label={`${report.certificationsAdded} certifications added`} />
              </Stack>
            </Paper>
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead><TableRow><TableCell>Row</TableCell><TableCell>Employee</TableCell><TableCell>Status</TableCell><TableCell>Details</TableCell></TableRow></TableHead>
                <TableBody>
                  {report.rows.map((row) => (
                    <TableRow key={row.row}>
                      <TableCell>{row.row}</TableCell><TableCell>{row.employeeNumber || "—"}</TableCell>
                      <TableCell><Chip size="small" label={row.status} color={row.status === "PROCESSED" ? "success" : row.status === "PROCESSING_FAILED" ? "error" : "warning"} /></TableCell>
                      <TableCell><Messages items={[...row.errors, ...row.warnings]} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <Button variant="text" onClick={() => { setReport(null); setPreview(null); setFile(null); }}>
              Start another upload
            </Button>
          </Stack>
        )}
      </Stack>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <DialogTitle>Process this upload?</DialogTitle>
        <DialogContent>
          <Typography>
            The server will validate the file again and then apply only permitted additions.
            {allowExisting ? " Existing employee profiles will not be overwritten." : " Existing employees will be rejected."}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void processUpload()} disabled={busy}>Confirm processing</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default BulkUploadPage;
