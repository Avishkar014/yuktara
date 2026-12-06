import {
  Box,
  Breadcrumbs,
  Link as MuiLink,
  Stack,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import type { ReactNode } from "react";

export interface PageBreadcrumb {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  breadcrumbs?: PageBreadcrumb[];
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <Box sx={{ mb: { xs: 2.5, md: 3 } }}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs
          aria-label="Breadcrumb"
          sx={{ mb: 1, color: "text.secondary" }}
        >
          {breadcrumbs.map((breadcrumb) =>
            breadcrumb.href ? (
              <MuiLink
                key={`${breadcrumb.label}-${breadcrumb.href}`}
                component={RouterLink}
                to={breadcrumb.href}
                underline="hover"
                color="inherit"
                variant="body2"
              >
                {breadcrumb.label}
              </MuiLink>
            ) : (
              <Typography
                key={breadcrumb.label}
                color="text.secondary"
                variant="body2"
              >
                {breadcrumb.label}
              </Typography>
            ),
          )}
        </Breadcrumbs>
      )}
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{
          alignItems: { xs: "flex-start", md: "center" },
          justifyContent: "space-between",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {eyebrow && (
            <Typography
              variant="overline"
              sx={{
                color: "primary.main",
                fontWeight: 800,
                letterSpacing: "0.12em",
              }}
            >
              {eyebrow}
            </Typography>
          )}
          <Typography
            component="h1"
            variant="h4"
            sx={{ fontWeight: 800, lineHeight: 1.2 }}
          >
            {title}
          </Typography>
          {description && (
            <Typography
              color="text.secondary"
              sx={{ mt: 0.75, maxWidth: 760, lineHeight: 1.6 }}
            >
              {description}
            </Typography>
          )}
        </Box>
        {actions && (
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ width: { xs: "100%", md: "auto" }, flexShrink: 0 }}
          >
            {actions}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
