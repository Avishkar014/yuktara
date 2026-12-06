import { Box, Paper, Stack } from "@mui/material";
import type { ReactNode } from "react";

interface FilterPanelProps {
  children: ReactNode;
  summary?: ReactNode;
}

export function FilterPanel({ children, summary }: FilterPanelProps) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 2 },
        mb: 2.5,
        borderColor: "divider",
        bgcolor: "rgba(255, 255, 255, 0.84)",
      }}
    >
      <Stack
        direction={{ xs: "column", lg: "row" }}
        spacing={1.5}
        sx={{ alignItems: { lg: "center" } }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(4, minmax(150px, 1fr))",
            },
            gap: 1.5,
            flex: 1,
            width: "100%",
          }}
        >
          {children}
        </Box>
        {summary && <Box sx={{ flexShrink: 0 }}>{summary}</Box>}
      </Stack>
    </Paper>
  );
}
