import { Box, Button, CssBaseline, Typography } from "@mui/material";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { ResourceRequestsPage } from "./resource-requests/ResourceRequestsPage";
import { EmployeeDirectoryPage } from "./employee-directory/EmployeeDirectoryPage";
import { SkillsRepositoryPage } from "./skills-repository/SkillsRepositoryPage";
import { AllocationsPage } from "./allocations/AllocationsPage";
import { ProjectsPage } from "./projects/ProjectsPage";
import { AnalyticsPage } from "./analytics/AnalyticsPage";
import { AuditLogsPage } from "./audit-logs/AuditLogsPage";
import { AppShell } from "./AppShell";
import { AuthProvider } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { LoginPage } from "./auth/LoginPage";
import { BulkUploadPage } from "./employees/BulkUploadPage";
import { EmployeeProfilePage } from "./employees/EmployeeProfilePage";
import { PermissionGuard } from "./auth/PermissionGuard";
import { RoleDashboardPage } from "./pages/RoleDashboardPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";
import { UserManagementPage } from "./admin/UserManagementPage";
import { CertificationReimbursementsPage } from "./certification-reimbursements/CertificationReimbursementsPage";
import { LearningWorkspacePage } from "./learning/LearningWorkspacePage";

interface ErrorBoundaryProps { children: ReactNode }
interface ErrorBoundaryState { hasError: boolean }

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Frontend rendering error:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3, textAlign: "center" }}>
        <Box>
          <Typography variant="h5" sx={{ mb: 1 }}>This page could not be displayed</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>Try again or return to the dashboard.</Typography>
          <Button variant="contained" onClick={() => window.location.assign("/")}>Return to dashboard</Button>
        </Box>
      </Box>
    );
  }
}

export default function App() {

  return (
    <Router>
      <AuthProvider>
        <AppErrorBoundary>
          <Box sx={{ minHeight: "100vh" }}>
            <CssBaseline />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route
                  path="*"
                  element={
                    <AppShell>
                      <Routes>
                        <Route path="/" element={<RoleDashboardPage />} />
                        <Route
                          path="/resource-requests"
                          element={
                            <PermissionGuard anyOf={["requests.read"]}>
                              <ResourceRequestsPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/employee-directory"
                          element={
                            <PermissionGuard anyOf={["employees.read.all"]}>
                              <EmployeeDirectoryPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/skills-repository"
                          element={
                            <PermissionGuard anyOf={["skills.read"]}>
                              <SkillsRepositoryPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/allocations"
                          element={
                            <PermissionGuard anyOf={["allocations.read"]}>
                              <AllocationsPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/projects"
                          element={
                            <PermissionGuard anyOf={["projects.read"]}>
                              <ProjectsPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/analytics"
                          element={
                            <PermissionGuard anyOf={["analytics.read"]}>
                              <AnalyticsPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/audit-logs"
                          element={
                            <PermissionGuard anyOf={["audit.read"]}>
                              <AuditLogsPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/employees/bulk-upload"
                          element={
                            <PermissionGuard anyOf={["employees.manage"]}>
                              <BulkUploadPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/employees/new"
                          element={
                            <PermissionGuard anyOf={["employees.manage"]}>
                              <EmployeeProfilePage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/employees/:id"
                          element={
                            <PermissionGuard anyOf={["employees.read.all"]}>
                              <EmployeeProfilePage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/my-profile"
                          element={
                            <PermissionGuard
                              anyOf={["employees.read.own"]}
                              requireEmployeeProfile
                            >
                              <EmployeeProfilePage selfService />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/my-reimbursements"
                          element={
                            <PermissionGuard anyOf={["reimbursements.create"]}>
                              <CertificationReimbursementsPage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/certification-reimbursements"
                          element={
                            <PermissionGuard anyOf={["reimbursements.review"]}>
                              <CertificationReimbursementsPage reviewMode />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/learning"
                          element={
                            <PermissionGuard anyOf={["learning.recommendations.manage"]}>
                              <LearningWorkspacePage />
                            </PermissionGuard>
                          }
                        />
                        <Route
                          path="/admin/users"
                          element={
                            <PermissionGuard
                              anyOf={["users.manage"]}
                              roles={["ADMIN"]}
                            >
                              <UserManagementPage />
                            </PermissionGuard>
                          }
                        />
                        <Route path="/forbidden" element={<ForbiddenPage />} />
                      </Routes>
                    </AppShell>
                  }
                />
              </Route>
            </Routes>
          </Box>
        </AppErrorBoundary>
      </AuthProvider>
    </Router>
  );
}
