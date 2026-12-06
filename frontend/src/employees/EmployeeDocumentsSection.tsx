import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  employeeApi,
  type EmployeeDocument,
} from "../api/apiClient";

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

const safeError = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  if (typeof message === "string" && message.length < 250) {
    return message;
  }
  if (Array.isArray(message)) {
    const details = message
      .filter((item): item is string => typeof item === "string")
      .join("; ");
    if (details && details.length < 250) return details;
  }
  return "The document request could not be completed. Please try again.";
};

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const validateFile = (file: File) => {
  const extension = file.name.toLowerCase().split(".").pop();
  if (!extension || !["pdf", "docx"].includes(extension)) {
    return "Upload a PDF or DOCX resume.";
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return "Resume files must not exceed 5 MB.";
  }
  return "";
};

type EmployeeDocumentsSectionProps = {
  employeeId: string;
  selfService: boolean;
  mayManage: boolean;
};

export const EmployeeDocumentsSection = ({
  employeeId,
  selfService,
  mayManage,
}: EmployeeDocumentsSectionProps) => {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [inputKey, setInputKey] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  const queryKey = ["employee-documents", employeeId];
  const query = useQuery<EmployeeDocument[]>({
    queryKey,
    queryFn: async () => {
      const response = selfService
        ? await employeeApi.listMyDocuments()
        : await employeeApi.listEmployeeDocuments(employeeId);
      return response.data;
    },
    enabled: Boolean(employeeId),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey });
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const progress = (value: number) => setUploadProgress(value);
      const document = query.data?.[0];
      if (document) {
        return selfService
          ? employeeApi.replaceMyDocument(document.id, file, progress)
          : employeeApi.replaceEmployeeDocument(
              employeeId,
              document.id,
              file,
              progress,
            );
      }
      return selfService
        ? employeeApi.uploadMyDocument(file, progress)
        : employeeApi.uploadEmployeeDocument(employeeId, file, progress);
    },
    onSuccess: async () => {
      setSuccess(query.data?.length ? "Resume replaced successfully." : "Resume uploaded successfully.");
      setError("");
      setSelectedFile(null);
      setUploadProgress(0);
      setInputKey((value) => value + 1);
      await refresh();
    },
    onError: (cause) => {
      setError(safeError(cause));
      setUploadProgress(0);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) =>
      selfService
        ? employeeApi.deleteMyDocument(documentId)
        : employeeApi.deleteEmployeeDocument(employeeId, documentId),
    onSuccess: async () => {
      setSuccess("Resume deleted successfully.");
      setError("");
      await refresh();
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const download = async (document: EmployeeDocument) => {
    setError("");
    setSuccess("");
    try {
      const response = selfService
        ? await employeeApi.downloadMyDocument(document.id)
        : await employeeApi.downloadEmployeeDocument(employeeId, document.id);
      const url = URL.createObjectURL(response.data);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.originalFilename;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setSuccess("Resume download started.");
    } catch (cause) {
      setError(safeError(cause));
    }
  };

  const submit = () => {
    if (!selectedFile) {
      setError("Choose a PDF or DOCX resume to upload.");
      return;
    }
    const validationError = validateFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setSuccess("");
    setUploadProgress(1);
    uploadMutation.mutate(selectedFile);
  };

  const documents = query.data ?? [];

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" sx={{ mb: 1.5 }}>
        Resume and documents
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Resumes are stored privately and are available only through authorized
        authenticated downloads.
      </Typography>

      {query.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {safeError(query.error)}
        </Alert>
      )}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

      {!documents.length && !query.isLoading && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          No resume has been uploaded.
        </Typography>
      )}

      <Stack spacing={1.5}>
        {documents.map((document) => (
          <Box
            key={document.id}
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              borderBottom: "1px solid",
              borderColor: "divider",
              pb: 1.5,
            }}
          >
            <Box>
              <Typography sx={{ fontWeight: 700 }}>
                {document.originalFilename}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {document.mimeType.includes("pdf") ? "PDF" : "DOCX"} · {" "}
                {formatSize(document.fileSize)} · Uploaded {" "}
                {new Date(document.uploadedAt).toLocaleDateString()}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button size="small" onClick={() => void download(document)}>
                Download
              </Button>
              {mayManage && (
                <Button
                  size="small"
                  color="error"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Delete this resume? The stored file will no longer be downloadable.",
                      )
                    ) {
                      deleteMutation.mutate(document.id);
                    }
                  }}
                >
                  Delete
                </Button>
              )}
            </Stack>
          </Box>
        ))}
      </Stack>

      {mayManage && (
        <Box sx={{ mt: 2 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ alignItems: "flex-start" }}
          >
            <TextField
              key={inputKey}
              inputRef={fileInput}
              type="file"
              label={documents.length ? "Replace resume" : "Resume file"}
              slotProps={{ htmlInput: { accept: ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" } }}
              onChange={(event) => {
                const input = event.target as HTMLInputElement;
                setSelectedFile(input.files?.[0] ?? null);
                setError("");
                setSuccess("");
              }}
              sx={{ minWidth: { sm: 320 } }}
            />
            <Button
              variant="contained"
              disabled={uploadMutation.isPending || !selectedFile}
              onClick={submit}
            >
              {documents.length ? "Replace resume" : "Upload resume"}
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            PDF or DOCX, maximum 5 MB. The server verifies the file signature.
          </Typography>
          {uploadMutation.isPending && (
            <Box sx={{ mt: 1.5 }}>
              <LinearProgress variant="determinate" value={uploadProgress} />
              <Typography variant="caption" color="text.secondary">
                Uploading: {uploadProgress}%
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Paper>
  );
};

export default EmployeeDocumentsSection;
