
import {
  Box,
  Container,
  CssBaseline,
  Typography,
} from "@mui/material";

export const DashboardPage = () => {
  return (
    <Box sx={{ px: 1, pb: 4 }}>
      <CssBaseline />
      <Container sx={{ pt: 3, pb: 4 }}>
        <Typography
          variant="h5"
          sx={{ pb: 2 }}
        >
          Workforce Command Center
        </Typography>
      </Container>
    </Box>
  );
};

export default DashboardPage;
