import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { certificationReimbursementApi } from "../api/apiClient";
import { CertificationReimbursementsPage } from "./CertificationReimbursementsPage";

vi.mock("../api/apiClient", () => ({
  certificationReimbursementApi: {
    listMine: vi.fn(),
    listForReview: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    submit: vi.fn(),
    cancel: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    markPaid: vi.fn(),
  },
}));

const request = {
  id: "reimbursement-1",
  employeeId: "employee-1",
  certificationName: "AWS Solutions Architect",
  certificationProvider: "Amazon Web Services",
  certificationDate: "2026-06-15T00:00:00.000Z",
  requestedAmount: 1250.5,
  currency: "INR",
  justification: "Required certification for cloud architecture work.",
  status: "DRAFT" as const,
  reviewerId: null,
  reviewRemarks: null,
  submittedDate: null,
  reviewedDate: null,
  createdAt: "2026-06-15T00:00:00.000Z",
  updatedAt: "2026-06-15T00:00:00.000Z",
  employee: {
    id: "employee-1",
    employeeNumber: "EMP-001",
    firstName: "Alex",
    lastName: "Employee",
    email: "employee@example.test",
  },
  reviewer: null,
};

const renderPage = (reviewMode = false) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CertificationReimbursementsPage reviewMode={reviewMode} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("CertificationReimbursementsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(certificationReimbursementApi.listMine).mockResolvedValue({
      data: { data: [request], page: 1, limit: 20, total: 1, totalPages: 1 },
    } as never);
    vi.mocked(certificationReimbursementApi.listForReview).mockResolvedValue({
      data: {
        data: [{ ...request, status: "SUBMITTED", submittedDate: "2026-06-16T00:00:00.000Z" }],
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    } as never);
    vi.mocked(certificationReimbursementApi.create).mockResolvedValue({ data: request } as never);
    vi.mocked(certificationReimbursementApi.update).mockResolvedValue({ data: request } as never);
    vi.mocked(certificationReimbursementApi.submit).mockResolvedValue({
      data: { ...request, status: "SUBMITTED" },
    } as never);
    vi.mocked(certificationReimbursementApi.approve).mockResolvedValue({
      data: { ...request, status: "APPROVED" },
    } as never);
    vi.mocked(certificationReimbursementApi.reject).mockResolvedValue({
      data: { ...request, status: "REJECTED" },
    } as never);
    vi.mocked(certificationReimbursementApi.markPaid).mockResolvedValue({
      data: { ...request, status: "PAID" },
    } as never);
  });

  it("validates the employee request form before saving", async () => {
    renderPage();
    await screen.findByText("My Certification Reimbursements");

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

    expect(await screen.findByText("Certification name is required.")).toBeInTheDocument();
    expect(certificationReimbursementApi.create).not.toHaveBeenCalled();
  });

  it("creates a valid employee draft", async () => {
    renderPage();
    await screen.findByText("My Certification Reimbursements");

    fireEvent.change(screen.getByLabelText(/Certification name/), {
      target: { value: "AWS Solutions Architect" },
    });
    fireEvent.change(screen.getByLabelText(/Certification provider/), {
      target: { value: "Amazon Web Services" },
    });
    fireEvent.change(screen.getByLabelText(/Certification date/), {
      target: { value: "2026-06-15" },
    });
    fireEvent.change(screen.getByLabelText(/Requested amount/), {
      target: { value: "1250.50" },
    });
    fireEvent.change(screen.getByLabelText(/Business justification/), {
      target: { value: "Required certification for cloud architecture work." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(certificationReimbursementApi.create).toHaveBeenCalledWith({
      certificationName: "AWS Solutions Architect",
      certificationProvider: "Amazon Web Services",
      certificationDate: "2026-06-15",
      requestedAmount: 1250.5,
      currency: "INR",
      justification: "Required certification for cloud architecture work.",
    }));
  });

  it("allows L&D to approve a submitted request", async () => {
    renderPage(true);
    await screen.findByText("Certification Reimbursement Reviews");
    fireEvent.click(await screen.findByRole("button", { name: "Details" }));

    fireEvent.change(screen.getByLabelText(/Review remarks/), {
      target: { value: "Approved within policy." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => expect(certificationReimbursementApi.approve).toHaveBeenCalledWith(
      "reimbursement-1",
      "Approved within policy.",
    ));
  });

  it("requires meaningful rejection remarks", async () => {
    renderPage(true);
    await screen.findByText("Certification Reimbursement Reviews");
    fireEvent.click(await screen.findByRole("button", { name: "Details" }));
    fireEvent.change(screen.getByLabelText(/Review remarks/), {
      target: { value: "No" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));

    expect(await screen.findByText("Rejection remarks must contain at least 10 characters.")).toBeInTheDocument();
    expect(certificationReimbursementApi.reject).not.toHaveBeenCalled();
  });

  it("allows L&D to mark an approved request as paid", async () => {
    vi.mocked(certificationReimbursementApi.listForReview).mockResolvedValue({
      data: {
        data: [{ ...request, status: "APPROVED" }],
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    } as never);
    renderPage(true);
    await screen.findByText("Certification Reimbursement Reviews");
    fireEvent.click(await screen.findByRole("button", { name: "Details" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark paid" }));

    await waitFor(() => expect(certificationReimbursementApi.markPaid).toHaveBeenCalledWith(
      "reimbursement-1",
    ));
  });
});
