import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthProvider";

export function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (status === "authenticated") {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      const destination = (location.state as { from?: string } | null)?.from;
      navigate(destination || "/", { replace: true });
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
        background:
          "radial-gradient(circle at 18% 18%, rgba(34, 211, 238, 0.28), transparent 24rem), radial-gradient(circle at 82% 16%, rgba(167, 139, 250, 0.32), transparent 26rem), linear-gradient(135deg, #312e81 0%, #4f46e5 52%, #0e7490 100%)",
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          width: 280,
          height: 280,
          borderRadius: "50%",
          right: -70,
          bottom: -90,
          background: "linear-gradient(135deg, rgba(34,211,238,0.32), rgba(255,255,255,0.08))",
          filter: "blur(2px)",
        }}
      />
      <Container maxWidth="sm">
        <Paper
          elevation={10}
          sx={{
            p: { xs: 3, sm: 5 },
            borderRadius: 5,
            border: "1px solid rgba(255,255,255,0.72)",
            boxShadow: "0 30px 80px rgba(15, 23, 42, 0.35)",
          }}
        >
          <Stack spacing={3}>
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Box
                  aria-hidden
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: "14px",
                    display: "grid",
                    placeItems: "center",
                    background: "linear-gradient(135deg, #4f46e5, #06b6d4)",
                    color: "#fff",
                    fontWeight: 900,
                    boxShadow: "0 12px 26px rgba(79, 70, 229, 0.28)",
                  }}
                >
                  Y
                </Box>
                <Typography variant="h4" sx={{ fontWeight: 900, letterSpacing: "0.04em" }}>
                  YUKTARA
                </Typography>
              </Box>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Sign in to the Digital Harbor Operations Command Center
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
                />
                <TextField
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  fullWidth
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={submitting || !email.trim() || password.length < 8}
                >
                  {submitting ? "Signing in..." : "Sign in"}
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
