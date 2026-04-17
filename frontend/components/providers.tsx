"use client";

import { CssBaseline } from "@mui/material";
import { createTheme, responsiveFontSizes, ThemeProvider } from "@mui/material/styles";
import { AppShell } from "@/components/app-shell";
import { AuthProvider } from "@/components/auth-provider";
import { ProtectedPage } from "@/components/protected-page";
import { ToastProvider } from "@/components/toast-provider";

const theme = responsiveFontSizes(createTheme({
  palette: {
    mode: "light",
    primary: { main: "#2563eb" },
    secondary: { main: "#6b7280" },
    background: {
      default: "#f3f5f9",
      paper: "#ffffff",
    },
    text: {
      primary: "#2e2f31",
      secondary: "#6b7280",
    },
    divider: "#e2e8ee",
  },
  typography: {
    fontFamily: 'var(--font-geist-sans), "Segoe UI", sans-serif',
    h4: { fontWeight: 500 },
    h5: { fontWeight: 500 },
    h6: { fontWeight: 600 },
    button: { fontWeight: 600, textTransform: "none" },
  },
  shape: { borderRadius: 14 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          backgroundColor: "#f3f5f9",
        },
        body: {
          backgroundColor: "#f3f5f9",
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: "none",
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
        outlined: {
          borderColor: "#d9dfe5",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
  },
}));

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastProvider>
        <AuthProvider>
          <ProtectedPage>
            <AppShell>{children}</AppShell>
          </ProtectedPage>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
