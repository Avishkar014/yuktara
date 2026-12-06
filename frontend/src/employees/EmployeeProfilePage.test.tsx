import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "../auth/AuthProvider";
import { employeeApi, learningApi } from "../api/apiClient";
import { EmployeeProfilePage } from "./EmployeeProfilePage";

vi.mock("../auth/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("../api/apiClient", () => ({
  apiClient: { get: vi.fn() },
  learningApi: {
    listMyRecommendations: vi.fn(),
    updateRecommendationStatus: vi.fn(),
  },
  employeeApi: {
    getMyProfile: vi.fn(),
    getEmployeeById: vi.fn(),
    createEmployee: vi.fn(),
    updateMyProfile: vi.fn(),
    updateEmployee: vi.fn(),
    addMySkill: vi.fn(),
    addEmployeeSkill: vi.fn(),
    updateMySkill: vi.fn(),
    updateEmployeeSkillProficiency: vi.fn(),
    removeMySkill: vi.fn(),
    removeEmployeeSkill: vi.fn(),
    addMyCertification: vi.fn(),
    addCertification: vi.fn(),
    updateMyCertification: vi.fn(),
    updateCertification: vi.fn(),
    removeMyCertification: vi.fn(),
    removeCertification: vi.fn(),
    addMyDomainExperience: vi.fn(),
    updateMyDomainExperience: vi.fn(),
    removeMyDomainExperience: vi.fn(),
    updateMyPreference: vi.fn(),
    addEmployeeDomainExperience: vi.fn(),
    updateEmployeeDomainExperience: vi.fn(),
    removeEmployeeDomainExperience: vi.fn(),
    updateEmployeePreference: vi.fn(),
    listMyDocuments: vi.fn(),
    listEmployeeDocuments: vi.fn(),
    uploadMyDocument: vi.fn(),
    uploadEmployeeDocument: vi.fn(),
    replaceMyDocument: vi.fn(),
    replaceEmployeeDocument: vi.fn(),
    downloadMyDocument: vi.fn(),
    downloadEmployeeDocument: vi.fn(),
    deleteMyDocument: vi.fn(),
    deleteEmployeeDocument: vi.fn(),
    softDeleteEmployee: vi.fn(),
    activateEmployee: vi.fn(),
  },
}));

const profile = {
  id: "emp-1",
  employeeNumber: "E-100",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.test",
  phone: "",
  title: "Engineer",
  workMode: "HYBRID" as const,
  shift: "MORNING" as const,
  location: "London",
  availabilityPercentage: 80,
  hireDate: "2022-01-01T00:00:00.000Z",
  status: "ACTIVE" as const,
  skills: [],
  certifications: [],
  allocations: [],
  careerInterests: "Data science",
};

const renderPage = (node: React.ReactNode, initialEntry = "/my-profile") => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/my-profile" element={node} />
          <Route path="/employees/new" element={<EmployeeProfilePage />} />
          <Route path="/employees/:id" element={<EmployeeProfilePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("EmployeeProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "user-1",
        email: "ada@example.test",
        displayName: "Ada Employee",
        employeeId: "emp-1",
        roles: ["EMPLOYEE"],
        permissions: ["employees.read.own", "employees.update.own"],
      },
      hasPermission: (keys: string[]) => keys.includes("employees.read.own") || keys.includes("employees.update.own"),
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(employeeApi.getMyProfile).mockResolvedValue({ data: profile } as never);
    vi.mocked(employeeApi.updateMyProfile).mockResolvedValue({ data: profile } as never);
    vi.mocked(employeeApi.listMyDocuments).mockResolvedValue({ data: [] } as never);
    vi.mocked(employeeApi.listEmployeeDocuments).mockResolvedValue({ data: [] } as never);
    vi.mocked(learningApi.listMyRecommendations).mockResolvedValue({ data: { data: [] } } as never);
  });

  it("does not request or render employee data when self-read permission is absent", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useAuth>);

    renderPage(<EmployeeProfilePage selfService />);

    expect(screen.getByText(/not authorized to view a self-service profile/i)).toBeInTheDocument();
    expect(employeeApi.getMyProfile).not.toHaveBeenCalled();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
  });

  it("shows an actionable state without requesting data when no employee profile is linked", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "admin-1",
        email: "admin@yuktara.local",
        displayName: "Platform Administrator",
        employeeId: null,
        roles: ["ADMIN"],
        permissions: ["employees.read.own"],
      },
      hasPermission: (keys: string[]) => keys.includes("employees.read.own"),
    } as unknown as ReturnType<typeof useAuth>);

    renderPage(<EmployeeProfilePage selfService />);

    expect(screen.getByText(/No employee profile is linked to your account/i)).toBeInTheDocument();
    expect(employeeApi.getMyProfile).not.toHaveBeenCalled();
  });

  it("loads self profile and saves only supported self-service fields", async () => {
    renderPage(<EmployeeProfilePage selfService />);

    expect(await screen.findByText("My employee profile")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    fireEvent.change(screen.getByLabelText("Location / preference"), {
      target: { value: "Cambridge" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(employeeApi.updateMyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: "",
        workMode: "HYBRID",
        location: "Cambridge",
        availabilityPercentage: 80,
        careerInterests: "Data science",
      }),
    ));
  });

  it("renders protected employment fields as non-editable in self-service mode", async () => {
    renderPage(<EmployeeProfilePage selfService />);
    await screen.findByText("My employee profile");
    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));

    expect(screen.queryByLabelText("Employee number")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Work email")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Location / preference")).toBeInTheDocument();
  });

  it("adds domain experience and saves matching preferences", async () => {
    vi.mocked(employeeApi.addMyDomainExperience).mockResolvedValue({ data: { id: "de-1" } } as never);
    vi.mocked(employeeApi.updateMyPreference).mockResolvedValue({ data: { id: "pref-1" } } as never);
    renderPage(<EmployeeProfilePage selfService />);
    await screen.findByText("My employee profile");

    fireEvent.change(screen.getByLabelText(/^Domain/), { target: { value: "Banking" } });
    fireEvent.change(screen.getAllByLabelText(/^Years/)[0], { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Add domain experience" }));
    await waitFor(() => expect(employeeApi.addMyDomainExperience).toHaveBeenCalledWith({
      domain: "Banking",
      yearsOfExperience: 5,
      evidenceProjectReference: undefined,
    }));

    fireEvent.change(screen.getByLabelText("Preferred locations"), { target: { value: "Bengaluru, Pune" } });
    fireEvent.click(screen.getByRole("button", { name: "Save matching preferences" }));
    await waitFor(() => expect(employeeApi.updateMyPreference).toHaveBeenCalledWith(expect.objectContaining({
      preferredLocations: ["Bengaluru", "Pune"],
    })));
  });

  it("validates and uploads a resume from the employee profile", async () => {
    vi.mocked(employeeApi.uploadMyDocument).mockResolvedValue({
      data: {
        id: "document-1",
        employeeId: "emp-1",
        originalFilename: "resume.pdf",
        mimeType: "application/pdf",
        fileSize: 5,
        documentType: "RESUME",
        uploadedAt: "2026-12-06T10:00:00.000Z",
      },
    } as never);
    renderPage(<EmployeeProfilePage selfService />);
    await screen.findByText("My employee profile");

    const file = new File(["%PDF-test"], "resume.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Resume file"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload resume" }));

    await waitFor(() => expect(employeeApi.uploadMyDocument).toHaveBeenCalledWith(
      file,
      expect.any(Function),
    ));
    expect(await screen.findByText("Resume uploaded successfully.")).toBeInTheDocument();
  });

  it("rejects a resume larger than 5 MB before calling the API", async () => {
    renderPage(<EmployeeProfilePage selfService />);
    await screen.findByText("My employee profile");

    const file = new File(["resume"], "resume.pdf", {
      type: "application/pdf",
    });
    Object.defineProperty(file, "size", { value: 5 * 1024 * 1024 + 1 });
    fireEvent.change(screen.getByLabelText("Resume file"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload resume" }));

    expect(await screen.findByText("Resume files must not exceed 5 MB.")).toBeInTheDocument();
    expect(employeeApi.uploadMyDocument).not.toHaveBeenCalled();
  });

  it("replaces and deletes an existing resume", async () => {
    const document = {
      id: "document-1",
      employeeId: "emp-1",
      originalFilename: "old-resume.pdf",
      mimeType: "application/pdf",
      fileSize: 5,
      documentType: "RESUME" as const,
      uploadedAt: "2026-12-06T10:00:00.000Z",
    };
    vi.mocked(employeeApi.listMyDocuments).mockResolvedValue({ data: [document] } as never);
    vi.mocked(employeeApi.replaceMyDocument).mockResolvedValue({ data: document } as never);
    vi.mocked(employeeApi.deleteMyDocument).mockResolvedValue({ data: { success: true } } as never);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    renderPage(<EmployeeProfilePage selfService />);
    await screen.findByText("old-resume.pdf");

    const file = new File(["%PDF-new"], "new-resume.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Replace resume"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Replace resume" }));
    await waitFor(() => expect(employeeApi.replaceMyDocument).toHaveBeenCalledWith(
      "document-1",
      file,
      expect.any(Function),
    ));

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(employeeApi.deleteMyDocument).toHaveBeenCalledWith("document-1"));
    confirm.mockRestore();
  });

  it("shows admin employee detail with skills and allocation-derived project history", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "manager-1",
        email: "manager@example.test",
        displayName: "Resource Manager",
        employeeId: null,
        roles: ["RESOURCE_MANAGER"],
        permissions: ["employees.manage", "employees.read.all"],
      },
      hasPermission: (keys: string[]) => keys.includes("employees.manage") || keys.includes("employees.read.all"),
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(employeeApi.getEmployeeById).mockResolvedValue({
      data: {
        ...profile,
        profileCompleteness: {
          completionPercentage: 90,
          completedItems: 9,
          totalItems: 10,
          missingInformation: ["Phone"],
          missingSkills: [],
        },
        skills: [{
          id: "es-1",
          employeeId: "emp-1",
          skillId: "sk-1",
          proficiencyLevel: 4,
          yearsOfExperience: 3,
          primarySkill: true,
          skill: { id: "sk-1", name: "TypeScript" },
        }],
        allocations: [{
          id: "allocation-1",
          startDate: "2024-01-01",
          status: "COMPLETED",
          allocationPercentage: 50,
          resourceRequest: { project: { id: "p-1", name: "Atlas" } },
        }],
      },
    } as never);

    renderPage(<EmployeeProfilePage />, "/employees/emp-1");

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText("Atlas")).toBeInTheDocument();
    expect(screen.getByText("90%")).toBeInTheDocument();
  });

  it("submits a new employee profile only for an employee manager", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: "manager-1",
        email: "manager@example.test",
        displayName: "Resource Manager",
        employeeId: null,
        roles: ["RESOURCE_MANAGER"],
        permissions: ["employees.manage"],
      },
      hasPermission: (keys: string[]) => keys.includes("employees.manage"),
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(employeeApi.createEmployee).mockResolvedValue({
      data: { id: "created-1" },
    } as never);

    renderPage(<EmployeeProfilePage />, "/employees/new");
    fireEvent.change(screen.getByLabelText(/Employee number/), { target: { value: "E-300" } });
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Grace" } });
    fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: "Hopper" } });
    fireEvent.change(screen.getByLabelText(/Work email/), { target: { value: "grace@example.test" } });
    fireEvent.change(screen.getByLabelText(/Hire date/), { target: { value: "2024-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Create employee" }));

    await waitFor(() => expect(employeeApi.createEmployee).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeNumber: "E-300",
        firstName: "Grace",
        lastName: "Hopper",
        email: "grace@example.test",
        hireDate: "2024-01-01",
      }),
    ));
  });
});
