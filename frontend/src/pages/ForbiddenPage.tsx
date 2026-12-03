import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { landingPathForRoles, roleLabel, userRoles } from "../auth/roles";

export function ForbiddenPage() {
  const { user } = useAuth();
  const roles = userRoles(user?.roles);
  const landingPath = landingPathForRoles(user?.roles);

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Paper sx={{ p: { xs: 3, sm: 5 }, borderRadius: 4 }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h3" sx={{ fontWeight: 900, mb: 1 }}>
              403 — Access denied
            </Typography>
            <Typography color="text.secondary">
              Your account does not have permission to open this area.
            </Typography>
          </Box>

          {roles.length ? (
            <Alert severity="info">
              Signed in as {user?.displayName} with{" "}
              {roles.map(roleLabel).join(", ")}.
            </Alert>
          ) : (
            <Alert severity="warning">
              This account has no active platform role. Contact an administrator.
            </Alert>
          )}

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            {landingPath !== "/forbidden" && (
              <Button component={Link} to={landingPath} variant="contained">
                Go to my dashboard
              </Button>
            )}
            <Button component={Link} to="/" variant="outlined">
              Return to home
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Container>
  );
}
