import { Box, Button, CssBaseline, Typography } from "@mui/material";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { DashboardPage } from "./DashboardPage";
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
                        <Route path="/" element={<DashboardPage />} />
                        <Route path="/resource-requests" element={<ResourceRequestsPage />} />
                        <Route path="/employee-directory" element={<EmployeeDirectoryPage />} />
                        <Route path="/skills-repository" element={<SkillsRepositoryPage />} />
                        <Route path="/allocations" element={<AllocationsPage />} />
                        <Route path="/projects" element={<ProjectsPage />} />
                        <Route path="/analytics" element={<AnalyticsPage />} />
                        <Route path="/audit-logs" element={<AuditLogsPage />} />
                        <Route path="/employees/bulk-upload" element={<BulkUploadPage />} />
                        <Route path="/employees/new" element={<EmployeeProfilePage />} />
                        <Route path="/employees/:id" element={<EmployeeProfilePage />} />
                        <Route path="/my-profile" element={<EmployeeProfilePage selfService />} />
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
