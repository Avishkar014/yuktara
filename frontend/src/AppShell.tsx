
import type { ReactNode } from "react";
import {
  AppBar,
  Avatar,
  Box,
  CssBaseline,
  Drawer,
  Button,
  Divider,
  IconButton,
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
  Menu as MenuIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import { NavLink, useLocation } from "react-router-dom";
import { useState } from "react";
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

const DRAWER_WIDTH = 264;

export const AppShell = ({
  children,
}: AppShellProps) => {
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const assignedRoles = userRoles(user?.roles);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigation = (
    <Box sx={{ overflowY: "auto", py: 2 }}>
      {navigationGroups.map((group) => {
        const items = group.items.filter(
          (item) =>
            (!group.roles || hasRole(assignedRoles, group.roles)) &&
            hasPermission(item.permissions) &&
            (!item.requiresEmployeeProfile || Boolean(user?.employeeId)),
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
                fontWeight: 750,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
              }}
            >
              {group.label}
            </Typography>
            <List disablePadding>
              {items.map((item) => {
                const itemPath = item.path.split("?")[0];
                const isActive =
                  itemPath === "/"
                    ? location.pathname === "/"
                    : location.pathname === itemPath ||
                      location.pathname.startsWith(`${itemPath}/`);

                return (
                  <NavLink
                    key={`${group.label}-${item.label}-${item.path}`}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <ListItemButton
                      selected={isActive}
                      sx={{
                        mx: 1,
                        mb: 0.5,
                        minHeight: 42,
                        borderRadius: 2,
                        color: "#334155",
                        "&:hover": { bgcolor: "#f1f5f9" },
                        "&.Mui-selected": {
                          bgcolor: "rgba(67, 56, 202, 0.09)",
                          color: "#312e81",
                          fontWeight: 750,
                          "& .MuiSvgIcon-root": { color: "#4338ca" },
                        },
                      }}
                    >
                      {item.icon}
                      <ListItemText
                        sx={{ ml: 1.25 }}
                        primary={item.label}
                        slotProps={{ primary: { variant: "body2" } }}
                      />
                    </ListItemButton>
                  </NavLink>
                );
              })}
            </List>
          </Box>
        );
      })}
    </Box>
  );

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <CssBaseline />

      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          bgcolor: "background.paper",
          color: "text.primary",
          borderBottom: "1px solid",
          borderColor: "divider",
          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 60, md: 64 }, justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <IconButton
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              sx={{ display: { md: "none" } }}
            >
              <MenuIcon />
            </IconButton>
            <Box
              aria-hidden
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2.5,
                display: "grid",
                placeItems: "center",
                bgcolor: "primary.main",
                color: "primary.contrastText",
                fontWeight: 800,
                boxShadow: "0 5px 12px rgba(67, 56, 202, 0.22)",
              }}
            >
              Y
            </Box>
            <Typography
              variant="h6"
              sx={{ fontWeight: 800, letterSpacing: "0.08em" }}
            >
              YUKTARA
            </Typography>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1.5 } }}>
            <NotificationsMenu />

            <Box sx={{ display: { xs: "none", sm: "block" }, textAlign: "right" }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {user?.displayName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {assignedRoles.map(roleLabel).join(", ") || "Authenticated user"}
              </Typography>
            </Box>
            <Avatar
              aria-label={`${user?.displayName || "User"} profile`}
              sx={{
                width: 34,
                height: 34,
                bgcolor: "rgba(67, 56, 202, 0.1)",
                color: "primary.main",
                fontWeight: 800,
              }}
            >
              <PersonIcon />
            </Avatar>
            <Button
              color="inherit"
              onClick={() => void logout()}
              sx={{
                display: { xs: "none", sm: "inline-flex" },
                px: 1.5,
                color: "text.secondary",
                "&:hover": { bgcolor: "#f1f5f9", color: "text.primary" },
              }}
            >
              Sign out
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Keeps page content below the fixed application bar */}
      <Toolbar sx={{ minHeight: { xs: 60, md: 64 } }} />

      <Box sx={{ display: "flex", minHeight: "calc(100vh - 64px)" }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": {
              width: Math.min(DRAWER_WIDTH, 320),
              boxSizing: "border-box",
            },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2, py: 1.5 }}>
            <Typography variant="overline" sx={{ fontWeight: 800, color: "text.secondary" }}>
              Navigation
            </Typography>
            <IconButton aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
              <CloseIcon />
            </IconButton>
          </Box>
          <Divider />
          {navigation}
        </Drawer>

        <Drawer
          variant="permanent"
          anchor="left"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              width: DRAWER_WIDTH,
              boxSizing: "border-box",
              position: "relative",
              height: "100%",
              bgcolor: "background.paper",
              borderRight: "1px solid",
              borderColor: "divider",
            },
          }}
        >
          {navigation}
        </Drawer>

        <Box
          component="main"
          sx={{
            flexGrow: 1,
            minWidth: 0,
            p: { xs: 2, sm: 2.5, lg: 3 },
            overflowX: "hidden",
          }}
        >
          <Box className="app-page-container">{children}</Box>
        </Box>
      </Box>
    </Box>
  );
};

export default AppShell;
