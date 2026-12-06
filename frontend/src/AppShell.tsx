
import type { ReactNode } from "react";
import {
  AppBar,
  Avatar,
  Box,
  CssBaseline,
  Drawer,
  Button,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  Home as HomeIcon,
  People as PeopleIcon,
  Assignment as AssignmentIcon,
  Layers as LayersIcon,
  Work as WorkIcon,
  Insights as InsightsIcon,
  History as HistoryIcon,
  Person as PersonIcon,
  UploadFile as UploadFileIcon,
  AccountCircle as AccountCircleIcon,
  Payments as PaymentsIcon,
} from "@mui/icons-material";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import { NotificationsMenu } from "./notifications/NotificationsMenu";
import { hasRole, roleLabel, userRoles } from "./auth/roles";

interface AppShellProps {
  children: ReactNode;
}

interface NavigationItem {
  label: string;
  path: string;
  icon: ReactNode;
  permissions: string[];
  requiresEmployeeProfile?: boolean;
}

interface NavigationGroup {
  label: string;
  roles?: string[];
  items: NavigationItem[];
}

const navigationGroups: NavigationGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", path: "/", icon: <HomeIcon fontSize="small" />, permissions: [] },
    ],
  },
  {
    label: "Employee",
    roles: ["EMPLOYEE"],
    items: [
      { label: "My Profile", path: "/my-profile", icon: <AccountCircleIcon fontSize="small" />, permissions: ["employees.read.own"], requiresEmployeeProfile: true },
      { label: "My Skills and Certifications", path: "/my-profile?view=skills", icon: <LayersIcon fontSize="small" />, permissions: ["employees.update.own"], requiresEmployeeProfile: true },
      { label: "My Allocations", path: "/allocations", icon: <WorkIcon fontSize="small" />, permissions: ["allocations.read"] },
      { label: "My Availability", path: "/my-profile?view=availability", icon: <PersonIcon fontSize="small" />, permissions: ["employees.update.own"], requiresEmployeeProfile: true },
      { label: "Learning Recommendations", path: "/my-profile?view=learning", icon: <LayersIcon fontSize="small" />, permissions: ["learning.recommendations.update-own"], requiresEmployeeProfile: true },
      { label: "Certification Reimbursements", path: "/my-reimbursements", icon: <PaymentsIcon fontSize="small" />, permissions: ["reimbursements.create"], requiresEmployeeProfile: true },
    ],
  },
  {
    label: "Project Manager",
    roles: ["PROJECT_MANAGER"],
    items: [
      { label: "Projects", path: "/projects", icon: <WorkIcon fontSize="small" />, permissions: ["projects.read"] },
      { label: "Resource Requests", path: "/resource-requests", icon: <AssignmentIcon fontSize="small" />, permissions: ["requests.read"] },
      { label: "Employee Matching", path: "/allocations?view=matches", icon: <PeopleIcon fontSize="small" />, permissions: ["allocations.read"] },
      { label: "Allocation Initiation", path: "/allocations?view=initiate", icon: <WorkIcon fontSize="small" />, permissions: ["allocations.initiate"] },
    ],
  },
  {
    label: "Resource Manager",
    roles: ["RESOURCE_MANAGER"],
    items: [
      { label: "Resource Requests", path: "/resource-requests", icon: <AssignmentIcon fontSize="small" />, permissions: ["requests.read"] },
      { label: "Approvals", path: "/resource-requests?status=SUBMITTED", icon: <AssignmentIcon fontSize="small" />, permissions: ["requests.approve", "requests.manage"] },
      { label: "Employee Matching", path: "/allocations?view=matches", icon: <PeopleIcon fontSize="small" />, permissions: ["allocations.read"] },
      { label: "Allocation Management", path: "/allocations", icon: <WorkIcon fontSize="small" />, permissions: ["allocations.manage"] },
      { label: "Bench and Utilization", path: "/analytics", icon: <InsightsIcon fontSize="small" />, permissions: ["analytics.read"] },
      { label: "Conflict Management", path: "/allocations?view=conflicts", icon: <InsightsIcon fontSize="small" />, permissions: ["allocations.read"] },
    ],
  },
  {
    label: "Learning & Development",
    roles: ["LEARNING_AND_DEVELOPMENT"],
    items: [
      { label: "Skill Gap Analysis", path: "/learning", icon: <InsightsIcon fontSize="small" />, permissions: ["learning.recommendations.manage"] },
      { label: "Learning Recommendations", path: "/learning?view=recommendations", icon: <LayersIcon fontSize="small" />, permissions: ["learning.recommendations.manage"] },
      { label: "Certification Reviews", path: "/employee-directory?view=certifications", icon: <PeopleIcon fontSize="small" />, permissions: ["employees.read.all"] },
      { label: "Reimbursement Reviews", path: "/certification-reimbursements", icon: <PaymentsIcon fontSize="small" />, permissions: ["reimbursements.review"] },
      { label: "Learning Workspace", path: "/learning", icon: <InsightsIcon fontSize="small" />, permissions: ["learning.recommendations.manage"] },
    ],
  },
  {
    label: "Administration",
    roles: ["ADMIN"],
    items: [
      { label: "User Management", path: "/admin/users", icon: <PeopleIcon fontSize="small" />, permissions: ["users.manage"] },
      { label: "Role and Permission Management", path: "/admin/users?view=roles", icon: <PeopleIcon fontSize="small" />, permissions: ["users.manage"] },
      { label: "Skill Catalogue Management", path: "/skills-repository?manage=true", icon: <LayersIcon fontSize="small" />, permissions: ["skills.manage"] },
      { label: "Organization Configuration", path: "/admin/users?view=organization", icon: <PeopleIcon fontSize="small" />, permissions: ["users.manage"] },
      { label: "Audit Management", path: "/audit-logs", icon: <HistoryIcon fontSize="small" />, permissions: ["audit.read"] },
      { label: "Reimbursement Reviews", path: "/certification-reimbursements", icon: <PaymentsIcon fontSize="small" />, permissions: ["reimbursements.review"] },
    ],
  },
  {
    label: "General Administration",
    items: [
      { label: "Employee Directory", path: "/employee-directory", icon: <PeopleIcon fontSize="small" />, permissions: ["employees.read.all"] },
      { label: "Bulk Upload", path: "/employees/bulk-upload", icon: <UploadFileIcon fontSize="small" />, permissions: ["employees.manage"] },
    ],
  },
];

const DRAWER_WIDTH = 240;

export const AppShell = ({
  children,
}: AppShellProps) => {
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const assignedRoles = userRoles(user?.roles);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <CssBaseline />

      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          background: "linear-gradient(90deg, #312e81 0%, #4f46e5 52%, #0891b2 100%)",
          color: "#ffffff",
          boxShadow: "0 12px 30px rgba(49, 46, 129, 0.22)",
        }}
      >
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              aria-hidden
              sx={{
                width: 34,
                height: 34,
                borderRadius: "12px",
                display: "grid",
                placeItems: "center",
                background: "linear-gradient(135deg, #22d3ee, #a78bfa)",
                color: "#312e81",
                fontWeight: 900,
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)",
              }}
            >
              Y
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: "0.08em" }}>
              YUKTARA
            </Typography>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <NotificationsMenu />

            <Box sx={{ display: { xs: "none", sm: "block" }, textAlign: "right" }}>
              <Typography variant="body2" sx={{ fontWeight: 800 }}>
                {user?.displayName}
              </Typography>
              <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.78)" }}>
                {assignedRoles.map(roleLabel).join(", ") || "Authenticated user"}
              </Typography>
            </Box>
            <Avatar
              aria-label={`${user?.displayName || "User"} profile`}
              sx={{
                bgcolor: "#22d3ee",
                color: "#164e63",
                fontWeight: 900,
                border: "2px solid rgba(255,255,255,0.55)",
              }}
            >
              <PersonIcon />
            </Avatar>
            <Button
              color="inherit"
              onClick={() => void logout()}
              sx={{
                border: "1px solid rgba(255,255,255,0.38)",
                borderRadius: 999,
                px: 2,
                "&:hover": { bgcolor: "rgba(255,255,255,0.16)" },
              }}
            >
              Sign out
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Keeps page content below the fixed application bar */}
      <Toolbar />

      <Box sx={{ display: "flex", minHeight: "calc(100vh - 64px)" }}>
        <Drawer
          variant="permanent"
          anchor="left"
          sx={{
            width: { xs: 200, sm: DRAWER_WIDTH },
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: { xs: 200, sm: DRAWER_WIDTH },
              boxSizing: "border-box",
              position: "relative",
              height: "100%",
              background: "linear-gradient(180deg, #ffffff 0%, #f8faff 100%)",
              borderRight: "1px solid #dbe4f0",
              boxShadow: "8px 0 28px rgba(16, 26, 51, 0.05)",
            },
          }}
        >
          <Box sx={{ overflowY: "auto", py: 2 }}>
            {navigationGroups.map((group) => {
              const items = group.items.filter(
                (item) =>
                  (!group.roles || hasRole(assignedRoles, group.roles)) &&
                  hasPermission(item.permissions) &&
                  (!item.requiresEmployeeProfile ||
                    Boolean(user?.employeeId)),
              );
              if (!items.length) return null;

              return (
                <Box key={group.label} sx={{ mb: 1.5 }}>
                  <Typography
                    variant="caption"
                    sx={{
                      display: "block",
                      px: 2,
                      pb: 0.75,
                      color: "#64748b",
                      fontWeight: 800,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                    }}
                  >
                    {group.label}
                  </Typography>
                  <List>
                    {items.map((item) => {
                      const itemPath = item.path.split("?")[0];
                      const isActive =
                        itemPath === "/"
                          ? location.pathname === "/"
                          : location.pathname === itemPath ||
                            location.pathname.startsWith(`${itemPath}/`);

                      return (
                        <NavLink
                          key={`${group.label}-${item.path}`}
                          to={item.path}
                          style={{
                            textDecoration: "none",
                            color: "inherit",
                          }}
                        >
                          <ListItemButton
                            selected={isActive}
                            sx={{
                              mx: 1,
                              mb: 0.5,
                              borderRadius: 2,
                              color: "#334155",
                              "&:hover": { bgcolor: "#eef2ff" },
                              "&.Mui-selected": {
                                background:
                                  "linear-gradient(90deg, rgba(79,70,229,0.16), rgba(8,145,178,0.12))",
                                color: "#312e81",
                                fontWeight: 900,
                                borderLeft: "3px solid #4f46e5",
                                "& .MuiSvgIcon-root": { color: "#4f46e5" },
                              },
                            }}
                          >
                            {item.icon}
                            <ListItemText sx={{ ml: 1 }} primary={item.label} />
                          </ListItemButton>
                        </NavLink>
                      );
                    })}
                  </List>
                </Box>
              );
            })}
          </Box>
        </Drawer>

        <Box
          component="main"
          sx={{
            flexGrow: 1,
            minWidth: 0,
            p: { xs: 2, sm: 3 },
            overflowX: "auto",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
};

export default AppShell;
