import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  CircularProgress,
} from "@mui/material";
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
      <Box sx={{ pt: 4, textAlign: "center" }}>
        <CircularProgress size={28} />
        <Typography variant="body2" sx={{ mt: 1 }}>
          Loading analytics...
        </Typography>
      </Box>
    );
  }

  return (
    <Container sx={{ pt: 3, pb: 4 }}>
      <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>
        Analytics
      </Typography>
      {error && (
        <Box sx={{ mb: 2, textAlign: "center" }}>
          <Typography color="error" sx={{ mb: 1 }}>
            Analytics data is unavailable.
          </Typography>
          <Button variant="contained" onClick={fetchAnalytics}>
            Retry
          </Button>
        </Box>
      )}

      <Grid container spacing={3}>
        {/* Utilization Card */}
        <Grid component="div" size={{ xs: 12, lg: 6 }}>
          <Card sx={{ bgcolor: "background.paper", borderRadius: 2, p: 1 }}>
            <CardContent>
              <Typography variant="h6" sx={{ color: "text.primary", mb: 2 }}>
                Monthly Utilization Trend
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                  <XAxis dataKey="name" tick={{ fill: "#4f5b73", fontSize: 12 }} />
                  <YAxis tick={{ fill: "#4f5b73", fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 14,
                      border: "1px solid #dbe4f0",
                      boxShadow: "0 14px 34px rgba(16, 26, 51, 0.12)",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="utilization"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#06b6d4", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Utilization Stats */}
        <Grid component="div" size={{ xs: 12, lg: 6 }}>
          <Card sx={{ bgcolor: "background.paper", borderRadius: 2, p: 1 }}>
            <CardContent>
              <Typography variant="h6" sx={{ color: "text.primary", mb: 2 }}>
                Key Metrics
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Average Utilization</Typography>
                  <Typography variant="h4" sx={{ color: "text.primary" }}>
                    {metrics.averageUtilization}%
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Active Projects</Typography>
                  <Typography variant="h4" sx={{ color: "text.primary" }}>
                    {metrics.activeProjects}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Pending Requests</Typography>
                  <Typography variant="h4" sx={{ color: "text.warning.main" }}>
                    {metrics.pendingRequests}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Available Workforce</Typography>
                  <Typography variant="h4" sx={{ color: "text.secondary" }}>
                    {metrics.availableWorkforce}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default AnalyticsPage;
