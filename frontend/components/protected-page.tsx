"use client";

import { CircularProgress, Stack } from "@mui/material";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth-provider";

const publicRoutes = ["/login", "/signup"];

export function ProtectedPage({ children }: { children: React.ReactNode }) {
  const { isAuthed, isReady } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublicRoute = publicRoutes.includes(pathname);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    if (isAuthed && isPublicRoute) {
      router.replace("/invoices");
      return;
    }
    if (!isAuthed && !isPublicRoute) {
      router.replace("/login");
    }
  }, [isAuthed, isPublicRoute, isReady, router]);

  if (!isReady) {
    if (isPublicRoute) {
      return <>{children}</>;
    }

    return (
      <Stack sx={{ minHeight: "60vh", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Stack>
    );
  }

  if ((!isAuthed && !isPublicRoute) || (isAuthed && isPublicRoute)) {
    return null;
  }

  return <>{children}</>;
}
