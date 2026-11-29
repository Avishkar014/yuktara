import { Box, CssBaseline } from "@mui/material";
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

export default function App() {

  return (
    <Router>
      <Box sx={{ minHeight: "100vh" }}>
        <CssBaseline />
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
          </Routes>
        </AppShell>
      </Box>
    </Router>
  );
}
