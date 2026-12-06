import {
  Alert,
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  CircularProgress,
  Stack,
} from "@mui/material";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import PendingActionsOutlined from "@mui/icons-material/PendingActionsOutlined";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import WorkOutlineRounded from "@mui/icons-material/WorkOutlineRounded";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useState, useEffect, useCallback } from "react";
import { apiClient } from "../api/apiClient";
import { PageHeader } from "../components/enterprise/PageHeader";

interface MonthlyUtilization {
  name: string;
  utilization: number;
}

interface AnalyticsMetrics {
  averageUtilization: number;
  activeProjects: number;
  pendingRequests: number;
  availableWorkforce: number;
}

export const AnalyticsPage = () => {
  const [monthlyData, setMonthlyData] = useState<MonthlyUtilization[]>([]);
  const [metrics, setMetrics] = useState<AnalyticsMetrics>({
    averageUtilization: 0,
    activeProjects: 0,
    pendingRequests: 0,
    availableWorkforce: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const response = await apiClient.get("/analytics/monthly-utilization");
      const payload = response.data as {
        data?: MonthlyUtilization[];
        metrics?: AnalyticsMetrics;
      };
      setMonthlyData(payload.data ?? []);
      if (payload.metrics) {
        setMetrics(payload.metrics);
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => void fetchAnalytics(), 0);
    return () => window.clearTimeout(timerId);
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <Box sx={{ pt: 8, textAlign: "center" }} role="status">
        <CircularProgress size={28} />
        <Typography variant="body2" sx={{ mt: 1 }}>
          Loading analytics...
        </Typography>
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ pt: { xs: 1, md: 2 }, pb: 4 }}>
      <PageHeader
        eyebrow="Workforce intelligence"
        title="Analytics"
        description="Monitor utilization, active delivery work, pending demand, and available workforce capacity from live operational data."
        actions={
          <Button variant="outlined" onClick={() => void fetchAnalytics()}>
            Refresh data
          </Button>
        }
      />
      {error && (
        <Alert severity="error" action={<Button onClick={() => void fetchAnalytics()}>Retry</Button>} sx={{ mb: 2 }}>
          Analytics data is unavailable.
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: "Average utilization", value: `${metrics.averageUtilization}%`, icon: <TrendingUpRounded />, color: "primary.main" },
          { label: "Active projects", value: metrics.activeProjects, icon: <WorkOutlineRounded />, color: "secondary.main" },
          { label: "Pending requests", value: metrics.pendingRequests, icon: <PendingActionsOutlined />, color: "warning.main" },
          { label: "Available workforce", value: metrics.availableWorkforce, icon: <GroupsOutlined />, color: "info.main" },
        ].map((metric) => (
          <Grid key={metric.label} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                  <Box sx={{ width: 42, height: 42, display: "grid", placeItems: "center", borderRadius: 2.5, color: metric.color, bgcolor: `${metric.color}14` }}>
                    {metric.icon}
                  </Box>
                  <Box>
                    <Typography variant="body2" color="text.secondary">{metric.label}</Typography>
                    <Typography variant="h4" sx={{ mt: 0.25, fontWeight: 800 }}>{metric.value}</Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Monthly Utilization Trend
              </Typography>
              {monthlyData.length ? (
                <Box role="img" aria-label="Monthly workforce utilization trend" sx={{ height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                      <XAxis dataKey="name" tick={{ fill: "#4f5b73", fontSize: 12 }} />
                      <YAxis unit="%" tick={{ fill: "#4f5b73", fontSize: 12 }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: "1px solid #dbe4f0",
                          boxShadow: "0 10px 24px rgba(16, 26, 51, 0.12)",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="utilization"
                        stroke="#4338ca"
                        strokeWidth={3}
                        dot={{ r: 4, fill: "#0f766e", stroke: "#ffffff", strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              ) : (
                <Alert severity="info">No monthly utilization data is available.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Typography variant="h6">Reporting context</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, mb: 2.5 }}>
                These indicators reflect the current workforce, project, and request records returned by the analytics API.
              </Typography>
              <Stack spacing={2}>
                {[
                  ["Utilization", "Measures allocated workforce capacity against available capacity."],
                  ["Active delivery", "Counts projects currently represented in delivery operation."],
                  ["Pending demand", "Identifies resource requests still awaiting workflow decisions."],
                  ["Available workforce", "Summarizes employees with deployable capacity."],
                ].map(([label, description]) => (
                  <Box key={label} sx={{ pb: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>{label}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{description}</Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default AnalyticsPage;
