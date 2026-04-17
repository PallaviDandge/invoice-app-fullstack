"use client";

import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import { AppBar, Avatar, Box, Button, Stack, Toolbar, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth-provider";

const shelllessRoutes = ["/login", "/signup", "/invoice/print"];
const navItems = [
  { href: "/invoices", label: "Invoices", icon: <DescriptionRoundedIcon fontSize="small" /> },
  { href: "/items", label: "Items", icon: <Inventory2RoundedIcon fontSize="small" /> },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { company, user, logout } = useAuth();
  const initials = (user?.firstName?.[0] ?? company?.companyName?.[0] ?? "I").toUpperCase();

  if (shelllessRoutes.includes(pathname)) {
    return <>{children}</>;
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top left, rgba(37, 99, 235, 0.14), transparent 22%), radial-gradient(circle at top right, rgba(14, 165, 233, 0.12), transparent 18%), linear-gradient(180deg, #f7faff 0%, #f3f5f9 48%, #eef4fb 100%)",
      }}
    >
      <AppBar
        position="fixed"
        color="transparent"
        sx={{
          top: 0,
          left: 0,
          right: 0,
          zIndex: (theme) => theme.zIndex.drawer + 1,
          backgroundColor: alpha("#f8fbff", 0.86),
          backdropFilter: "blur(18px)",
          borderBottom: "1px solid #dbe6f5",
          boxShadow: "0 10px 30px rgba(37, 99, 235, 0.06)",
        }}
      >
        <Toolbar
          sx={{
            minHeight: { xs: 72, md: 88 },
            width: "100%",
            maxWidth: 1400,
            mx: "auto",
            px: { xs: 2, md: 4 },
            gap: 2,
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <Stack direction="row" spacing={1.75} sx={{ alignItems: "center" }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2.5,
                display: "grid",
                placeItems: "center",
                color: "#fff",
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: "0.08em",
                background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
                boxShadow: "0 10px 24px rgba(37, 99, 235, 0.22)",
              }}
            >
              IA
            </Box>
            <Box>
              <Typography variant="h6" sx={{ color: "#163152" }}>
                InvoiceApp
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b" }}>
                Track invoices, items, and company activity in one place.
              </Typography>
            </Box>
          </Stack>

          <Stack direction={{ xs: "column", lg: "row" }} spacing={1.25} sx={{ alignItems: { xs: "stretch", lg: "center" }, width: { xs: "100%", lg: "auto" } }}>
            <Stack
              direction="row"
              spacing={1}
              sx={{
                p: 0.75,
                borderRadius: 999,
                border: "1px solid #d8e4f5",
                backgroundColor: alpha("#ffffff", 0.92),
                boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
                width: "fit-content",
              }}
            >
              {navItems.map((item) => {
                const isActive = item.href === "/invoices" ? pathname.startsWith("/invoice") || pathname.startsWith("/invoices") : pathname.startsWith(item.href);

                return (
                  <Button
                    key={item.href}
                    component={Link}
                    href={item.href}
                    variant={isActive ? "contained" : "text"}
                    startIcon={item.icon}
                    sx={{
                      px: 1.6,
                      color: isActive ? "#fff" : "#34506f",
                      bgcolor: isActive ? "#2563eb" : "transparent",
                      "&:hover": {
                        bgcolor: isActive ? "#1d4ed8" : "#eef5ff",
                      },
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>

            <Stack
              direction="row"
              spacing={1.25}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                px: 1,
                py: 0.75,
                borderRadius: 999,
                border: "1px solid #d8e4f5",
                backgroundColor: alpha("#ffffff", 0.94),
                boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
              }}
            >
              <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
                <Avatar sx={{ width: 34, height: 34, bgcolor: "#1d4ed8", fontSize: 14 }}>
                  {initials}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: "#163152" }}>
                    {company?.companyName ?? "Invoice workspace"}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 12, color: "#64748b" }}>
                    {user?.firstName ? `Signed in as ${user.firstName}` : "Manage your billing workspace"}
                  </Typography>
                </Box>
              </Stack>

              <Button
                variant="outlined"
                startIcon={<LogoutRoundedIcon fontSize="small" />}
                onClick={logout}
                sx={{
                  borderRadius: 999,
                  color: "#34506f",
                  borderColor: "#d8e4f5",
                  px: 1.5,
                  flexShrink: 0,
                  "&:hover": {
                    borderColor: "#bfd3ef",
                    backgroundColor: "#eef5ff",
                  },
                }}
              >
                Logout
              </Button>
            </Stack>
          </Stack>
        </Toolbar>
      </AppBar>
      <Box
        component="main"
        sx={{
          width: "100%",
          maxWidth: 1400,
          mx: "auto",
          px: { xs: 2, md: 4 },
          pt: { xs: 14, md: 16 },
          pb: { xs: 2.5, md: 4 },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
