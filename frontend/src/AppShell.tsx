
import type { ReactNode } from "react";
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  CssBaseline,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  Notifications as NotificationsIcon,
  Person as PersonIcon,
} from "@mui/icons-material";
import { NavLink, useLocation } from "react-router-dom";

interface AppShellProps {
  children: ReactNode;
  hasUnreadNotifications?: number;
}

const navigationItems = [
  { label: "Employees", path: "/employee-directory" },
  { label: "Skills", path: "/skills-repository" },
  { label: "Requests", path: "/resource-requests" },
  { label: "Allocations", path: "/allocations" },
  { label: "Projects", path: "/projects" },
  { label: "Analytics", path: "/analytics" },
  { label: "Audit Logs", path: "/audit-logs" },
];

const DRAWER_WIDTH = 240;

export const AppShell = ({
  children,
  hasUnreadNotifications = 0,
}: AppShellProps) => {
  const location = useLocation();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <CssBaseline />

      <AppBar
        position="fixed"
        elevation={1}
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          bgcolor: "background.paper",
          color: "text.primary",
        }}
      >
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>            YUKTARA
          </Typography>

          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            {hasUnreadNotifications > 0 && (
              <IconButton
                color="inherit"
                aria-label={`${hasUnreadNotifications} unread notifications`}
              >
                <Badge badgeContent={hasUnreadNotifications} color="error">
                  <NotificationsIcon />
                </Badge>
              </IconButton>
            )}

            <Avatar aria-label="User profile">
              <PersonIcon />
            </Avatar>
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
              borderRight: 1,
              borderColor: "divider",
            },
          }}
        >
          <Box sx={{ overflowY: "auto", py: 2 }}>
            <List>
              {navigationItems.map((item) => {
                const isActive =
                  location.pathname === item.path ||
                  location.pathname.startsWith(`${item.path}/`);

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
                        borderRadius: 1,
                        "&.Mui-selected": {
                          bgcolor: "action.selected",
                          fontWeight: 600,
                        },
                      }}
                    >
                      <ListItemText primary={item.label} />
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
