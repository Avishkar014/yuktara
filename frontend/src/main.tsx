import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#4338ca",
      dark: "#312e81",
      light: "#e0e7ff",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#0f766e",
      dark: "#115e59",
      light: "#ccfbf1",
      contrastText: "#ffffff",
    },
    info: { main: "#0369a1" },
    success: { main: "#15803d" },
    warning: { main: "#b45309" },
    error: { main: "#b91c1c" },
    background: { default: "#f6f8fc", paper: "#ffffff" },
    text: { primary: "#172033", secondary: "#526079" },
    divider: "#e2e8f0",
    action: {
      selected: "#e0e7ff",
      hover: "#f1f5f9",
    },
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", Roboto, Arial, sans-serif',
    h1: { fontWeight: 800, letterSpacing: "-0.03em" },
    h2: { fontWeight: 800, letterSpacing: "-0.025em" },
    h3: { fontWeight: 750, letterSpacing: "-0.02em" },
    h4: { fontWeight: 750, letterSpacing: "-0.018em" },
    h5: { fontWeight: 750, letterSpacing: "-0.015em" },
    h6: { fontWeight: 750, letterSpacing: "-0.01em" },
    subtitle1: { fontWeight: 650 },
    button: { fontWeight: 700, textTransform: "none" },
    body1: { lineHeight: 1.55 },
    body2: { lineHeight: 1.5 },
  },
  spacing: 8,
  shape: { borderRadius: 10 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: "#f6f8fc",
        },
        "::selection": {
          backgroundColor: "rgba(67, 56, 202, 0.2)",
        },
        "*:focus-visible": {
          outline: "3px solid rgba(67, 56, 202, 0.32)",
          outlineOffset: 2,
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 9,
          minHeight: 38,
          paddingInline: 16,
        },
        sizeLarge: {
          minHeight: 46,
          paddingInline: 22,
        },
        contained: {
          "&.MuiButton-containedPrimary": {
            boxShadow: "0 6px 14px rgba(67, 56, 202, 0.18)",
            "&:hover": {
              boxShadow: "0 8px 18px rgba(67, 56, 202, 0.24)",
            },
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          border: "1px solid #e2e8f0",
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          boxShadow: "0 6px 20px rgba(15, 23, 42, 0.055)",
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 700,
          borderRadius: 7,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 750,
          color: "#334155",
          backgroundColor: "#f8fafc",
          borderBottom: "1px solid #cbd5e1",
          whiteSpace: "nowrap",
        },
        root: {
          borderColor: "#e8edf4",
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          "&:hover": {
            backgroundColor: "#f8faff",
          },
        },
      },
    },
    MuiTableContainer: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          boxShadow: "0 6px 20px rgba(15, 23, 42, 0.045)",
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            backgroundColor: "#ffffff",
            borderRadius: 9,
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: {
          borderColor: "#cbd5e1",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          border: "1px solid #e2e8f0",
          boxShadow: "0 24px 64px rgba(15, 23, 42, 0.2)",
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: 7,
          fontSize: 12,
        },
      },
    },
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
