import {
  alpha,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Grid,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import DashboardOutlined from "@mui/icons-material/DashboardOutlined";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { roleLabel, userRoles } from "../auth/roles";
import { PageHeader } from "../components/enterprise/PageHeader";

interface LandingCard {
  title: string;
  description: string;
  path: string;
  permission?: string;
}

const roleCards: Record<string, LandingCard[]> = {
  EMPLOYEE: [
    {
      title: "My Profile",
      description: "Review profile completeness and availability.",
      path: "/my-profile",
      permission: "employees.read.own",
    },
    {
      title: "My Allocations",
      description: "See current and upcoming assignments.",
      path: "/allocations",
      permission: "allocations.read",
    },
    {
      title: "Learning Recommendations",
      description: "Explore skills and development opportunities.",
      path: "/skills-repository",
      permission: "skills.read",
    },
  ],
  PROJECT_MANAGER: [
    {
      title: "Projects",
      description: "Create, edit, and monitor delivery projects.",
      path: "/projects",
      permission: "projects.read",
    },
    {
      title: "Resource Requests",
      description: "Raise and manage requests for project resources.",
      path: "/resource-requests",
      permission: "requests.read",
    },
    {
      title: "Employee Matching",
      description: "Match employees to submitted resource demand.",
      path: "/allocations",
      permission: "allocations.read",
    },
    {
      title: "Allocation Initiation",
      description: "Confirm capacity-safe allocations for approved requests.",
      path: "/allocations?view=initiate",
      permission: "allocations.initiate",
    },
  ],
  RESOURCE_MANAGER: [
    {
      title: "Resource Requests",
      description: "Review submitted demand and approval status.",
      path: "/resource-requests",
      permission: "requests.read",
    },
    {
      title: "Allocation Management",
      description: "Manage allocation initiation and conflicts.",
      path: "/allocations",
      permission: "allocations.manage",
    },
    {
      title: "Bench and Utilization",
      description: "Analyze workforce capacity and utilization.",
      path: "/analytics",
      permission: "analytics.read",
    },
  ],
  LEARNING_AND_DEVELOPMENT: [
    {
      title: "Skill Catalogue",
      description: "Maintain the skills catalogue and proficiency standards.",
      path: "/skills-repository",
      permission: "skills.read",
    },
    {
      title: "Certification Reviews",
      description: "Review employee certification records.",
      path: "/employee-directory",
      permission: "employees.read.all",
    },
  ],
  ADMIN: [
    {
      title: "User Management",
      description: "Assign roles and activate or deactivate user accounts.",
      path: "/admin/users",
      permission: "users.manage",
    },
    {
      title: "Skill Catalogue",
      description: "Manage the enterprise skill catalogue.",
      path: "/skills-repository",
      permission: "skills.manage",
    },
    {
      title: "Audit Management",
      description: "Review immutable platform audit events.",
      path: "/audit-logs",
      permission: "audit.read",
    },
  ],
};

export function RoleDashboardPage() {
  const { user, hasPermission } = useAuth();
  const roles = userRoles(user?.roles);
  const cards = roles
    .flatMap((role) => roleCards[role] ?? [])
    .filter(
      (card, index, all) =>
        all.findIndex((entry) => entry.title === card.title) === index &&
        (!card.permission || hasPermission([card.permission])),
    );
  const primaryRole = roles[0] ? roleLabel(roles[0]) : "Enterprise";

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 } }}>
      <Stack spacing={3}>
        <PageHeader
          eyebrow="Command center"
          title={`${primaryRole} workspace`}
          description="Your access is tailored to assigned responsibilities. Use the operational workspaces below to continue your work."
          actions={
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.25,
                px: 1.5,
                py: 1,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2.5,
                bgcolor: "background.paper",
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 2,
                  color: "primary.main",
                  bgcolor: alpha("#4338ca", 0.09),
                }}
              >
                <DashboardOutlined fontSize="small" />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Available workspaces
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                  {cards.length} {cards.length === 1 ? "workspace" : "workspaces"}
                </Typography>
              </Box>
            </Box>
          }
        />

        <Grid container spacing={2}>
          {cards.map((card, index) => (
            <Grid key={card.title} size={{ xs: 12, sm: 6, lg: 4 }}>
              <Card
                sx={{
                  height: "100%",
                  position: "relative",
                  overflow: "hidden",
                  transition: "transform 160ms ease, box-shadow 160ms ease",
                  "&:hover": {
                    transform: "translateY(-2px)",
                    boxShadow: "0 12px 28px rgba(15, 23, 42, 0.09)",
                  },
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    position: "absolute",
                    inset: "0 auto 0 0",
                    width: 4,
                    bgcolor: index % 3 === 0 ? "primary.main" : index % 3 === 1 ? "secondary.main" : "info.main",
                  }}
                />
                <CardContent sx={{ p: 3, pl: 3.5 }}>
                  <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 750 }}>
                    Workspace {String(index + 1).padStart(2, "0")}
                  </Typography>
                  <Typography variant="h6" sx={{ mt: 0.75, fontWeight: 750 }}>
                    {card.title}
                  </Typography>
                  <Typography color="text.secondary" sx={{ mt: 1, mb: 2.25, minHeight: 48, lineHeight: 1.6 }}>
                    {card.description}
                  </Typography>
                  <Button
                    component={Link}
                    to={card.path}
                    variant="text"
                    endIcon={<ArrowForwardRounded />}
                    sx={{ px: 0 }}
                  >
                    Open workspace
                  </Button>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {cards.length === 0 && (
          <Card>
            <CardContent sx={{ py: 5, textAlign: "center" }}>
              <Typography variant="h6" sx={{ fontWeight: 750 }}>
                No workspace is available
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.75 }}>
                Your account does not currently have permission-enabled workspaces. Contact an administrator if this appears unexpected.
              </Typography>
            </CardContent>
          </Card>
        )}

        <Card variant="outlined" sx={{ bgcolor: "rgba(255,255,255,0.72)" }}>
          <CardContent sx={{ p: 2.5 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}
            >
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 750 }}>
                  Access profile
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                  {roles.length
                    ? roles.map(roleLabel).join(" · ")
                    : "No platform role assigned"}
                </Typography>
              </Box>
              <Box sx={{ minWidth: { md: 280 }, flex: { md: 1 }, maxWidth: 480 }}>
                <Stack direction="row" sx={{ justifyContent: "space-between", mb: 0.75 }}>
                  <Typography variant="caption" color="text.secondary">
                    Permission-enabled access
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 750 }}>
                    {cards.length} available
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(100, cards.length * 20)}
                  sx={{ height: 7, borderRadius: 5 }}
                />
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </Container>
  );
}
