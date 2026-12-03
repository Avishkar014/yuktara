import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { roleLabel, userRoles } from "../auth/roles";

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
  const cards = roles.flatMap((role) => roleCards[role] ?? []);

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 900 }}>
            {roles.length
              ? `${roles.map(roleLabel).join(" & ")} workspace`
              : "No platform role assigned"}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Access is tailored to your assigned responsibilities and permissions.
          </Typography>
        </Box>

        <Grid container spacing={2}>
          {cards
            .filter(
              (card, index, all) =>
                all.findIndex((entry) => entry.title === card.title) === index &&
                (!card.permission || hasPermission([card.permission])),
            )
            .map((card) => (
              <Grid key={card.title} size={{ xs: 12, md: 4 }}>
                <Card sx={{ height: "100%" }}>
                  <CardContent>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      {card.title}
                    </Typography>
                    <Typography color="text.secondary" sx={{ my: 1.5 }}>
                      {card.description}
                    </Typography>
                    <Button component={Link} to={card.path} variant="contained">
                      Open
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
        </Grid>
      </Stack>
    </Container>
  );
}
