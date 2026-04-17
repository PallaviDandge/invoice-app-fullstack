"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import {
  Box,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { InvoiceEditorLine, InvoiceModel } from "@/lib/types";

function calcLineAmount(line: InvoiceEditorLine) {
  const gross = line.quantity * line.rate;
  return Number((gross - (gross * line.discountPct) / 100).toFixed(2));
}

function formatMoney(amount: number, currencySymbol: string) {
  return `${currencySymbol}${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function InvoicePrintPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { company, user } = useAuth();
  const { showToast } = useToast();
  const invoiceID = Number(searchParams.get("invoiceID") ?? 0);
  const mode = searchParams.get("mode");
  const didAutoOpen = useRef(false);

  const [invoice, setInvoice] = useState<InvoiceModel | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!invoiceID) {
      showToast("Invoice ID is missing.", "error");
      router.replace("/invoices");
      return;
    }

    let ignore = false;

    Promise.all([
      api.getInvoice(invoiceID),
      company?.companyID ? api.getCompanyLogoUrl(company.companyID).catch(() => null) : Promise.resolve(null),
    ])
      .then(([invoiceData, companyLogo]) => {
        if (ignore) return;
        setInvoice(invoiceData);
        setLogoUrl(companyLogo);
      })
      .catch((err) => {
        if (ignore) return;
        showToast(err instanceof ApiError ? err.message : "Unable to load invoice for printing.", "error");
        router.replace("/invoices");
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [company?.companyID, invoiceID, router, showToast]);

  const currencySymbol = company?.currencySymbol ?? "$";

  const summary = useMemo(() => {
    if (!invoice) {
      return { subTotal: 0, taxAmount: 0, invoiceAmount: 0 };
    }

    const subTotal = invoice.lines.reduce((sum, line) => sum + calcLineAmount(line), 0);
    const taxAmount = Number(((subTotal * invoice.taxPercentage) / 100).toFixed(2));
    return {
      subTotal,
      taxAmount,
      invoiceAmount: Number((subTotal + taxAmount).toFixed(2)),
    };
  }, [invoice]);

  useEffect(() => {
    if (!invoice || didAutoOpen.current) {
      return;
    }
    if (mode !== "print" && mode !== "export") {
      return;
    }

    didAutoOpen.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 250);

    return () => window.clearTimeout(timer);
  }, [invoice, mode]);

  if (loading) {
    return (
      <Stack sx={{ minHeight: "60vh", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Stack>
    );
  }

  if (!invoice) {
    return null;
  }

  return (
    <Box
      sx={{
        "@media print": {
          backgroundColor: "#fff",
          p: 0,
          ".print-actions": { display: "none" },
          ".MuiPaper-root": { boxShadow: "none" },
        },
      }}
    >
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} className="print-actions" sx={{ mb: 3, justifyContent: "space-between" }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Print & Export Invoice
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" onClick={() => router.push("/invoices")}>
            Back
          </Button>
          <Button variant="outlined" onClick={() => window.print()}>
            Export PDF
          </Button>
          <Button variant="contained" onClick={() => window.print()}>
            Print
          </Button>
        </Stack>
      </Stack>

      <Paper sx={{ maxWidth: 980, mx: "auto", p: { xs: 3, md: 5 }, borderRadius: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={3} sx={{ justifyContent: "space-between" }}>
          <Stack spacing={1}>
            {logoUrl ? (
              <Box component="img" src={logoUrl} alt={`${company?.companyName ?? "Company"} logo`} sx={{ width: 120, height: 120, objectFit: "contain" }} />
            ) : (
              <Box sx={{ width: 120, height: 120, borderRadius: 2, bgcolor: "#eef3fb", display: "grid", placeItems: "center" }}>
                <Typography sx={{ fontWeight: 700, color: "#335" }}>
                  {company?.companyName?.slice(0, 2).toUpperCase() ?? "CO"}
                </Typography>
              </Box>
            )}
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {company?.companyName}
            </Typography>
            <Typography color="text.secondary">{user ? `${user.firstName} ${user.lastName ?? ""}`.trim() : ""}</Typography>
          </Stack>

          <Stack spacing={1} sx={{ textAlign: { xs: "left", md: "right" } }}>
            <Typography variant="overline" sx={{ letterSpacing: 2, color: "text.secondary" }}>
              Professional Invoice
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 800 }}>
              INV-{invoice.invoiceNo ?? invoice.invoiceID}
            </Typography>
            <Typography color="text.secondary">Issue Date: {dayjs(invoice.invoiceDate).format("DD MMM YYYY")}</Typography>
            <Typography color="text.secondary">Currency: {currencySymbol}</Typography>
          </Stack>
        </Stack>

        <Divider sx={{ my: 4 }} />

        <Stack direction={{ xs: "column", md: "row" }} spacing={3} sx={{ mb: 4, justifyContent: "space-between" }}>
          <Paper variant="outlined" sx={{ p: 2.5, flex: 1, borderRadius: 2 }}>
            <Typography variant="overline" color="text.secondary">
              Bill To
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {invoice.customerName}
            </Typography>
            <Typography color="text.secondary">{invoice.address || "-"}</Typography>
            <Typography color="text.secondary">{invoice.city || "-"}</Typography>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2.5, flex: 1, borderRadius: 2 }}>
            <Typography variant="overline" color="text.secondary">
              Notes
            </Typography>
            <Typography color="text.secondary">{invoice.notes || "No additional notes provided."}</Typography>
          </Paper>
        </Stack>

        <Table>
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell align="right">Rate</TableCell>
              <TableCell align="right">Discount %</TableCell>
              <TableCell align="right">Amount</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {invoice.lines.map((line) => (
              <TableRow key={line.rowNo}>
                <TableCell>{line.rowNo}</TableCell>
                <TableCell>
                  <Typography sx={{ fontWeight: 600 }}>{line.description || `Item #${line.itemID}`}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Item ID: {line.itemID ?? "-"}
                  </Typography>
                </TableCell>
                <TableCell align="right">{line.quantity}</TableCell>
                <TableCell align="right">{formatMoney(line.rate, currencySymbol)}</TableCell>
                <TableCell align="right">{line.discountPct.toFixed(2)}%</TableCell>
                <TableCell align="right">{formatMoney(calcLineAmount(line), currencySymbol)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <Stack sx={{ mt: 4, ml: "auto", maxWidth: 360 }} spacing={1.25}>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography color="text.secondary">Sub Total</Typography>
            <Typography sx={{ fontWeight: 700 }}>{formatMoney(summary.subTotal, currencySymbol)}</Typography>
          </Stack>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography color="text.secondary">Tax ({invoice.taxPercentage.toFixed(2)}%)</Typography>
            <Typography sx={{ fontWeight: 700 }}>{formatMoney(summary.taxAmount, currencySymbol)}</Typography>
          </Stack>
          <Divider />
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography variant="h6">Total</Typography>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              {formatMoney(summary.invoiceAmount, currencySymbol)}
            </Typography>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
