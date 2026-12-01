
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
      main: "#4f46e5",
      dark: "#3730a3",
      light: "#c7d2fe",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#0d9488",
      dark: "#0f766e",
      light: "#99f6e4",
      contrastText: "#ffffff",
    },
    info: { main: "#0284c7" },
    success: { main: "#15803d" },
    warning: { main: "#b45309" },
    error: { main: "#b91c1c" },
    background: { default: "#f4f7ff", paper: "#ffffff" },
    text: { primary: "#101a33", secondary: "#4f5b73" },
    divider: "#dbe4f0",
    action: {
      selected: "#e0e7ff",
      hover: "#eef2ff",
    },
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", Roboto, Arial, sans-serif',
    h4: { fontWeight: 800, letterSpacing: "-0.025em" },
    h5: { fontWeight: 800, letterSpacing: "-0.018em" },
    h6: { fontWeight: 800, letterSpacing: "-0.01em" },
    button: { fontWeight: 800 },
  },
  shape: { borderRadius: 14 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: "#f4f7ff",
        },
        "::selection": {
          backgroundColor: "rgba(79, 70, 229, 0.22)",
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 999,
          textTransform: "none",
        },
        contained: {
          "&.MuiButton-containedPrimary": {
            backgroundImage: "linear-gradient(135deg, #4f46e5, #7c3aed 55%, #06b6d4)",
            color: "#ffffff",
            boxShadow: "0 10px 24px rgba(79, 70, 229, 0.24)",
            "&:hover": {
              backgroundImage: "linear-gradient(135deg, #4338ca, #6d28d9 55%, #0891b2)",
              boxShadow: "0 12px 28px rgba(79, 70, 229, 0.3)",
            },
          },
        },
        outlined: {
          "&.MuiButton-outlinedPrimary": {
            borderColor: "#c7d2fe",
            color: "#4338ca",
            backgroundColor: "rgba(255, 255, 255, 0.72)",
            "&:hover": {
              borderColor: "#4f46e5",
              backgroundColor: "#eef2ff",
            },
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          border: "1px solid #e3e9f5",
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 18,
          boxShadow: "0 14px 34px rgba(16, 26, 51, 0.08)",
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 800,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 800,
          color: "#475569",
          backgroundColor: "#f8fafc",
          borderBottom: "2px solid #e2e8f0",
        },
        root: {
          borderColor: "#e7edf7",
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
          borderRadius: 18,
          boxShadow: "0 14px 34px rgba(16, 26, 51, 0.08)",
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            backgroundColor: "#ffffff",
            borderRadius: 12,
            "&.Mui-focused fieldset": {
              borderColor: "#4f46e5",
              borderWidth: 2,
            },
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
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
