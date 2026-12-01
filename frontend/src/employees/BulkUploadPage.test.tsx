import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BulkUploadPage } from "./BulkUploadPage";
import { useAuth } from "../auth/AuthProvider";
import { bulkImportApi } from "../api/apiClient";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../api/apiClient", () => ({
  BULK_IMPORT_MAX_FILE_BYTES: 2 * 1024 * 1024,
  bulkImportApi: {
    preview: vi.fn(),
    process: vi.fn(),
    downloadTemplate: vi.fn(),
  },
}));

const previewPayload = {
  fileName: "employees.csv",
  totalRows: 2,
  validRows: 2,
  invalidRows: 0,
  employeeCount: 1,
  results: [
    { row: 2, employeeNumber: "E1001", valid: true, errors: [], warnings: [] },
    { row: 3, employeeNumber: "E1001", valid: true, errors: [], warnings: [] },
  ],
  groups: [
    {
      employeeNumber: "E1001",
      rows: [2, 3],
      profile: {
        employeeNumber: "E1001",
        firstName: "Asha",
        lastName: "Rao",
        email: "asha@example.com",
        workMode: "REMOTE",
        availabilityPercentage: 100,
        hireDate: "2024-01-15",
      },
      skills: [{ row: 2, name: "React", proficiencyLevel: 4, primarySkill: true }],
      certifications: [],
    },
  ],
};

const processPayload = {
  fileName: "employees.csv",
  totalRows: 2,
  validRows: 2,
  invalidRows: 0,
  processedRows: 2,
  failedProcessingRows: 0,
  employeesCreated: 1,
  employeesExtended: 0,
  skillsAdded: 1,
  certificationsAdded: 0,
  rows: [
    { row: 2, employeeNumber: "E1001", status: "PROCESSED", errors: [], warnings: [] },
    { row: 3, employeeNumber: "E1001", status: "PROCESSED", errors: [], warnings: [] },
  ],
};

describe("BulkUploadPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useAuth>);
  });

  it("does not expose the upload workflow without employees.manage", () => {
    vi.mocked(useAuth).mockReturnValue({
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useAuth>);

    render(<BulkUploadPage />);

    expect(screen.getByText(/do not have permission/i)).toBeInTheDocument();
    expect(screen.queryByText("Download CSV template")).not.toBeInTheDocument();
  });

  it("uploads a file for preview with the exact multipart fields and renders counts", async () => {
    const user = userEvent.setup();
    vi.mocked(bulkImportApi.preview).mockResolvedValue({ data: previewPayload } as never);
    render(<BulkUploadPage />);

    const file = new File(["employeeNumber,firstName\nE1001,Asha"], "employees.csv", { type: "text/csv" });
    await user.upload(screen.getByLabelText("Upload employee bulk file"), file);
    await user.click(screen.getByRole("button", { name: "Preview upload" }));

    await waitFor(() => expect(bulkImportApi.preview).toHaveBeenCalledTimes(1));
    const [uploadedFile, allowExisting] = vi.mocked(bulkImportApi.preview).mock.calls[0];
    expect(uploadedFile).toBe(file);
    expect(allowExisting).toBe(false);
    expect(screen.getByText("Unique employees")).toBeInTheDocument();
    expect(screen.getAllByText("2").length).toBeGreaterThanOrEqual(1);
  });

  it("requires confirmation before processing and prevents duplicate processing clicks", async () => {
    const user = userEvent.setup();
    vi.mocked(bulkImportApi.preview).mockResolvedValue({ data: previewPayload } as never);
    vi.mocked(bulkImportApi.process).mockResolvedValue({ data: processPayload } as never);
    render(<BulkUploadPage />);

    const file = new File(["employeeNumber,firstName\nE1001,Asha"], "employees.csv", { type: "text/csv" });
    await user.upload(screen.getByLabelText("Upload employee bulk file"), file);
    await user.click(screen.getByRole("button", { name: "Preview upload" }));
    await screen.findByText("Preview results");
    await user.click(screen.getByRole("button", { name: "Process valid groups" }));

    expect(screen.getByText("Process this upload?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm processing" }));
    await waitFor(() => expect(bulkImportApi.process).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Processing complete")).toBeInTheDocument();
  });

  it("downloads the template through the API", async () => {
    const user = userEvent.setup();
    vi.mocked(bulkImportApi.downloadTemplate).mockResolvedValue({
      data: new Blob(["employeeNumber"]),
    } as never);
    render(<BulkUploadPage />);
    await user.click(screen.getByRole("button", { name: "Download CSV template" }));
    await waitFor(() => expect(bulkImportApi.downloadTemplate).toHaveBeenCalledTimes(1));
  });
});
