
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
} from "@mui/icons-material";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import { NotificationsMenu } from "./notifications/NotificationsMenu";

interface AppShellProps {
  children: ReactNode;
}

const navigationItems = [
  { label: "Dashboard", path: "/", icon: <HomeIcon fontSize="small" />, permissions: [] as string[] },
  { label: "Employees", path: "/employee-directory", icon: <PeopleIcon fontSize="small" />, permissions: ["employees.read.all", "employees.read.own"] },
  { label: "My Profile", path: "/my-profile", icon: <AccountCircleIcon fontSize="small" />, permissions: ["employees.read.own"], requiresEmployeeProfile: true },
  { label: "Bulk Upload", path: "/employees/bulk-upload", icon: <UploadFileIcon fontSize="small" />, permissions: ["employees.manage"] },
  { label: "Skills", path: "/skills-repository", icon: <LayersIcon fontSize="small" />, permissions: ["skills.read"] },
  { label: "Requests", path: "/resource-requests", icon: <AssignmentIcon fontSize="small" />, permissions: ["requests.read"] },
  { label: "Allocations", path: "/allocations", icon: <WorkIcon fontSize="small" />, permissions: ["allocations.read"] },
  { label: "Projects", path: "/projects", icon: <WorkIcon fontSize="small" />, permissions: ["projects.read"] },
  { label: "Analytics", path: "/analytics", icon: <InsightsIcon fontSize="small" />, permissions: ["analytics.read"] },
  { label: "Audit Logs", path: "/audit-logs", icon: <HistoryIcon fontSize="small" />, permissions: ["audit.read"] },
];

const DRAWER_WIDTH = 240;

export const AppShell = ({
  children,
}: AppShellProps) => {
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();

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
                {user?.roles.join(", ") || "Authenticated user"}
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
            <Box sx={{ px: 2, pb: 2, pt: 1 }}>
              <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase" }}>
                Operations
              </Typography>
            </Box>
            <List>
              {navigationItems.filter((item) =>
                hasPermission(item.permissions) &&
                (!item.requiresEmployeeProfile || Boolean(user?.employeeId)),
              ).map((item) => {
                const isActive =
                  item.path === "/"
                    ? location.pathname === "/"
                    : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);

                return (
                  <NavLink
                    key={item.path}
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
                          background: "linear-gradient(90deg, rgba(79,70,229,0.16), rgba(8,145,178,0.12))",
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
