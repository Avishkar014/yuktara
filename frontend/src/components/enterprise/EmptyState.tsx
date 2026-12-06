import { Box, Button, Typography } from "@mui/material";
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <Box
      sx={{
        py: { xs: 5, md: 7 },
        px: 2,
        textAlign: "center",
        border: "1px dashed",
        borderColor: "divider",
        borderRadius: 3,
        bgcolor: "background.paper",
      }}
    >
      {icon && (
        <Box
          aria-hidden
          sx={{
            width: 48,
            height: 48,
            mx: "auto",
            mb: 1.5,
            display: "grid",
            placeItems: "center",
            borderRadius: 2.5,
            color: "primary.main",
            bgcolor: "rgba(79, 70, 229, 0.08)",
          }}
        >
          {icon}
        </Box>
      )}
      <Typography variant="h6" sx={{ fontWeight: 750 }}>
        {title}
      </Typography>
      <Typography
        color="text.secondary"
        sx={{ mt: 0.75, mx: "auto", maxWidth: 480, lineHeight: 1.6 }}
      >
        {description}
      </Typography>
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}

interface EmptyStateActionProps {
  children: string;
  onClick?: () => void;
}

export function EmptyStateAction({ children, onClick }: EmptyStateActionProps) {
  return (
    <Button variant="outlined" onClick={onClick}>
      {children}
    </Button>
  );
}
