import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  Grid,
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
import { useState, useEffect } from "react";
import { apiClient } from "../api/apiClient";

interface MonthlyUtilization {
  name: string;
  utilization: number;
}

const mockMonthlyData: MonthlyUtilization[] = [
  { name: "Jan", utilization: 65 },
  { name: "Feb", utilization: 72 },
  { name: "Mar", utilization: 68 },
  { name: "Apr", utilization: 75 },
  { name: "May", utilization: 80 },
  { name: "Jun", utilization: 78 },
];

export const AnalyticsPage = () => {
  const [monthlyData, setMonthlyData] = useState<MonthlyUtilization[]>(mockMonthlyData);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await apiClient.get("/analytics/monthly-utilization");
      setMonthlyData(response.data);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      // Fallback to mock data on error
      setMonthlyData(mockMonthlyData);
    }
  };

  return (
    <Container sx={{ pt: 3, pb: 4 }}>
      <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>
        Analytics
      </Typography>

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
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="utilization" stroke="#1976d2" strokeWidth={2} />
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
                    72.5%
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Active Projects</Typography>
                  <Typography variant="h4" sx={{ color: "text.primary" }}>
                    14
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Pending Requests</Typography>
                  <Typography variant="h4" sx={{ color: "text.warning.main" }}>
                    28
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2">Available Workforce</Typography>
                  <Typography variant="h4" sx={{ color: "text.secondary" }}>
                    842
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