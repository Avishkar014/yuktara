import {
  Alert,
  Box,
  Button,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import BusinessCenterOutlined from "@mui/icons-material/BusinessCenterOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import VerifiedUserOutlined from "@mui/icons-material/VerifiedUserOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlined from "@mui/icons-material/VisibilityOffOutlined";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { landingPathForRoles } from "./roles";

export function LoginPage() {
  const { status, login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (status === "authenticated") {
    return <Navigate to={landingPathForRoles(user?.roles)} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const sessionUser = await login(email.trim(), password);
      navigate(landingPathForRoles(sessionUser.roles), { replace: true });
    } catch {
      setError("The email or password is incorrect, or the account is unavailable.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        position: "relative",
        overflow: "hidden",
        p: 2,
        bgcolor: "#eef2ff",
        backgroundImage:
          "radial-gradient(circle at 12% 18%, rgba(67,56,202,0.12), transparent 26rem), radial-gradient(circle at 88% 82%, rgba(15,118,110,0.11), transparent 28rem)",
      }}
    >
      <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1 }}>
        <Paper
          variant="outlined"
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "0.9fr 1.1fr" },
            minHeight: { md: 610 },
            overflow: "hidden",
            borderRadius: 4,
            borderColor: "rgba(148, 163, 184, 0.32)",
            boxShadow: "0 28px 70px rgba(30, 41, 59, 0.18)",
          }}
        >
          <Box
            sx={{
              display: { xs: "none", md: "flex" },
              position: "relative",
              overflow: "hidden",
              flexDirection: "column",
              justifyContent: "space-between",
              p: 5,
              color: "primary.contrastText",
              bgcolor: "#312e81",
              backgroundImage:
                "linear-gradient(145deg, rgba(15,118,110,0.42), transparent 52%), radial-gradient(circle at 90% 12%, rgba(255,255,255,0.14), transparent 18rem)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <Box
                aria-hidden
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: 3,
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(255,255,255,0.14)",
                  border: "1px solid rgba(255,255,255,0.25)",
                  fontWeight: 800,
                }}
              >
                Y
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: "0.09em" }}>
                YUKTARA
              </Typography>
            </Box>

            <Box sx={{ position: "relative", zIndex: 1 }}>
              <Typography variant="overline" sx={{ color: "#a5b4fc", fontWeight: 800, letterSpacing: "0.13em" }}>
                Workforce intelligence
              </Typography>
              <Typography variant="h3" sx={{ mt: 1, maxWidth: 440, fontWeight: 750, lineHeight: 1.18 }}>
                Every workforce decision, ready for action.
              </Typography>
              <Typography sx={{ mt: 2, maxWidth: 430, color: "rgba(255,255,255,0.76)", lineHeight: 1.7 }}>
                Coordinate demand, talent, allocations, learning, and governance from one secure enterprise workspace.
              </Typography>
              <Stack spacing={1.5} sx={{ mt: 4 }}>
                {[
                  [BusinessCenterOutlined, "Capacity-aware resource orchestration"],
                  [VerifiedUserOutlined, "Role-aware, auditable workflows"],
                ].map(([Icon, label]) => (
                  <Stack key={label as string} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                    <Icon sx={{ color: "#5eead4", fontSize: 20 }} />
                    <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.86)" }}>
                      {label as string}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>

            <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.55)" }}>
              Secure enterprise workforce management
            </Typography>
          </Box>

          <Stack spacing={3} sx={{ p: { xs: 3, sm: 5, md: 6 }, justifyContent: "center" }}>
            <Box>
              <Box sx={{ display: { xs: "flex", md: "none" }, alignItems: "center", gap: 1.25, mb: 3 }}>
                <Box
                  aria-hidden
                  sx={{ width: 38, height: 38, display: "grid", placeItems: "center", borderRadius: 2.5, bgcolor: "primary.main", color: "#fff", fontWeight: 800 }}
                >
                  Y
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "0.08em" }}>
                  YUKTARA
                </Typography>
              </Box>
              <Typography component="h1" variant="h4" sx={{ fontWeight: 800 }}>
                Welcome back
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.75 }}>
                Sign in to continue to your workforce workspace.
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2.5}>
                <TextField
                  label="Work email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  required
                  fullWidth
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <BusinessCenterOutlined fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <TextField
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  fullWidth
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockOutlined fontSize="small" />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword((visible) => !visible)}
                            edge="end"
                          >
                            {showPassword ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={submitting || !email.trim() || password.length < 8}
                  sx={{ width: "100%" }}
                >
                  {submitting ? "Signing in..." : "Sign in"}
                </Button>
              </Stack>
            </Box>
            <Divider />
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>
              Access is controlled by your organization&apos;s assigned role and permissions.
            </Typography>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
