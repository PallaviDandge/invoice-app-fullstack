"use client";

import Link from "next/link";
import { MouseEvent, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import EditIcon from "@mui/icons-material/Edit";
import PrintIcon from "@mui/icons-material/Print";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  Box,
  Button,
  Checkbox,
  Grid,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from "recharts";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { InvoiceListItem, InvoiceMetrics, InvoiceTrendPoint, TopItemPoint } from "@/lib/types";

type RangeKey = "today" | "week" | "month" | "year" | "custom";
type ColumnKey =
  | "invoiceNo"
  | "invoiceDate"
  | "customerName"
  | "itemsCount"
  | "subTotal"
  | "taxPercentage"
  | "taxAmount"
  | "invoiceAmount"
  | "actions";

const fieldSx = {
  "& .MuiInputBase-input::placeholder": {
    color: "#b6bcc4",
    opacity: 1,
  },
  "& .MuiOutlinedInput-root": {
    borderRadius: 1.5,
    backgroundColor: "#fff",
    "& fieldset": { borderColor: "#e2e8ee" },
    "&:hover fieldset": { borderColor: "#cfd5db" },
    "&.Mui-focused fieldset": { borderColor: "#7b8188", borderWidth: "1px" },
  },
};

const chartPalette = ["#2563eb", "#0ea5e9", "#14b8a6", "#22c55e", "#f59e0b", "#f97316"];

function getRange(type: RangeKey, customFrom: string, customTo: string) {
  const now = dayjs();
  if (type === "today") return { from: now.format("YYYY-MM-DD"), to: now.format("YYYY-MM-DD"), label: "Today" };
  if (type === "week") return { from: now.startOf("week").format("YYYY-MM-DD"), to: now.endOf("week").format("YYYY-MM-DD"), label: "This Week" };
  if (type === "year") return { from: now.startOf("year").format("YYYY-MM-DD"), to: now.endOf("year").format("YYYY-MM-DD"), label: "This Year" };
  if (type === "custom") return { from: customFrom, to: customTo, label: "Custom" };
  return { from: now.startOf("month").format("YYYY-MM-DD"), to: now.endOf("month").format("YYYY-MM-DD"), label: "This Month" };
}

function formatMoney(amount: number, currencySymbol: string) {
  return `${currencySymbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function exportCsv(rows: Array<Record<string, string | number>>) {
  const headers = Object.keys(rows[0] ?? {});
  const csv = [headers, ...rows.map((row) => headers.map((header) => row[header]))]
    .map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "invoices.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function printInvoice(invoiceID: number) {
  const existingFrame = document.getElementById("invoice-print-frame");
  existingFrame?.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "invoice-print-frame";
  iframe.src = `/invoice/print?invoiceID=${invoiceID}&mode=print`;
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  iframe.onload = () => {
    const cleanup = () => iframe.remove();
    iframe.contentWindow?.addEventListener("afterprint", cleanup, { once: true });
    window.setTimeout(cleanup, 60000);
  };

  document.body.appendChild(iframe);
}

export default function InvoicesPage() {
  const { company } = useAuth();
  const { showToast } = useToast();
  const [range, setRange] = useState<RangeKey>("month");
  const [customFrom, setCustomFrom] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [customTo, setCustomTo] = useState(dayjs().endOf("month").format("YYYY-MM-DD"));
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [metrics, setMetrics] = useState<InvoiceMetrics>({ invoiceCount: 0, totalAmount: 0 });
  const [trend, setTrend] = useState<InvoiceTrendPoint[]>([]);
  const [topItems, setTopItems] = useState<TopItemPoint[]>([]);
  const [itemCounts, setItemCounts] = useState<Record<number, number>>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [columnAnchorEl, setColumnAnchorEl] = useState<HTMLElement | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    invoiceNo: true,
    invoiceDate: true,
    customerName: true,
    itemsCount: true,
    subTotal: true,
    taxPercentage: true,
    taxAmount: true,
    invoiceAmount: true,
    actions: true,
  });

  const currency = company?.currencySymbol ?? "$";
  const activeRange = getRange(range, customFrom, customTo);

  useEffect(() => {
    api
      .getInvoiceTrend12m()
      .then(setTrend)
      .catch((err) => showToast(err instanceof ApiError ? err.message : "Unable to load trend chart.", "error"));
  }, []);

  useEffect(() => {
    Promise.all([
      api.getInvoiceList(activeRange.from, activeRange.to),
      api.getInvoiceMetrics(activeRange.from, activeRange.to),
      api.getInvoiceTopItems(activeRange.from, activeRange.to),
    ])
      .then(async ([list, metric, top]) => {
        setInvoices(list);
        setMetrics(metric);
        setTopItems(top);

        const countEntries = await Promise.all(
          list.slice(0, 25).map(async (invoice) => {
            try {
              const details = await api.getInvoice(invoice.invoiceID);
              return [invoice.invoiceID, details.lines.length] as const;
            } catch {
              return [invoice.invoiceID, 0] as const;
            }
          }),
        );
        setItemCounts(Object.fromEntries(countEntries));
      })
      .catch((err) => {
        const msg = err instanceof ApiError ? err.message : "Unable to load invoices.";
        showToast(msg, "error");
      });
  }, [activeRange.from, activeRange.to]);

  const filteredInvoices = useMemo(() => {
    const key = search.trim().toLowerCase();
    if (!key) return invoices;
    return invoices.filter((invoice) => `${invoice.invoiceNo} ${invoice.customerName}`.toLowerCase().includes(key));
  }, [invoices, search]);

  const pagedInvoices = useMemo(
    () => filteredInvoices.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filteredInvoices, page, rowsPerPage],
  );

  const lineChartData = useMemo(
    () =>
      trend.map((point) => ({
        ...point,
        monthLabel: dayjs(point.monthStart).format("MMM YY"),
      })),
    [trend],
  );

  const handleExport = () => {
    exportCsv(
      filteredInvoices.map((invoice) => ({
        InvoiceNo: invoice.invoiceNo,
        Date: dayjs(invoice.invoiceDate).format("DD-MMM-YYYY"),
        Customer: invoice.customerName,
        Items: itemCounts[invoice.invoiceID] ?? 0,
        SubTotal: invoice.subTotal.toFixed(2),
        TaxPct: invoice.taxPercentage.toFixed(2),
        TaxAmount: invoice.taxAmount.toFixed(2),
        Total: invoice.invoiceAmount.toFixed(2),
      })),
    );
  };

  return (
    <Paper
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: 2,
        border: "1px solid #e7ebef",
        boxShadow: "0 6px 18px rgba(15, 23, 42, 0.05)",
      }}
    >
      <Stack spacing={2.5}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}>
          <Typography variant="h5" sx={{ fontWeight: 500, color: "#2e2f31" }}>
            Invoices
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {(["today", "week", "month", "year", "custom"] as RangeKey[]).map((key) => (
              <Button
                key={key}
                size="small"
                variant={range === key ? "contained" : "outlined"}
                onClick={() => setRange(key)}
                sx={{
                  minWidth: 0,
                  borderRadius: 999,
                  px: 1.5,
                  py: 0.55,
                  textTransform: "none",
                  fontSize: 12,
                  bgcolor: range === key ? "#4a4a4a" : "#fff",
                  color: range === key ? "#fff" : "#4a4a4a",
                  borderColor: "#d9dfe5",
                  boxShadow: "none",
                  "&:hover": { bgcolor: range === key ? "#383838" : "#f7f8fa", boxShadow: "none" },
                }}
              >
                {key === "custom" ? "Custom" : key.charAt(0).toUpperCase() + key.slice(1)}
              </Button>
            ))}
          </Stack>
        </Stack>

        {range === "custom" && (
          <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
            <TextField type="date" size="small" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} sx={fieldSx} />
            <TextField type="date" size="small" value={customTo} onChange={(event) => setCustomTo(event.target.value)} sx={fieldSx} />
          </Stack>
        )}

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, borderColor: "#edf0f3", height: "100%" }}>
              <Typography sx={{ fontSize: 28, fontWeight: 600 }}>{metrics.invoiceCount}</Typography>
              <Typography sx={{ mt: 1, color: "#6b7280" }}>Number of Invoices</Typography>
              <Typography sx={{ mt: 0.3, fontSize: 12, color: "#a0a7af" }}>{activeRange.label}</Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, borderColor: "#edf0f3", height: "100%" }}>
              <Typography sx={{ fontSize: 28, fontWeight: 600 }}>{formatMoney(metrics.totalAmount, currency)}</Typography>
              <Typography sx={{ mt: 1, color: "#6b7280" }}>Total Invoice Amount</Typography>
              <Typography sx={{ mt: 0.3, fontSize: 12, color: "#a0a7af" }}>{activeRange.label}</Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, borderColor: "#edf0f3", height: "100%" }}>
              <Typography sx={{ mb: 1, color: "#6b7280" }}>Last 12 Months</Typography>
              <Box sx={{ height: 130 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineChartData}>
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 10 }} />
                    <YAxis hide />
                    <ChartTooltip formatter={(value) => formatMoney(Number(value ?? 0), currency)} />
                    <Line type="monotone" dataKey="amountSum" stroke="#2563eb" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, borderColor: "#edf0f3", height: "100%" }}>
              <Typography sx={{ mb: 1, color: "#6b7280" }}>Top 5 Items</Typography>
              <Box sx={{ height: 130 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={topItems} dataKey="amountSum" nameKey="itemName" outerRadius={48} innerRadius={22}>
                      {topItems.map((item, index) => (
                        <Cell key={`${item.itemName}-${index}`} fill={chartPalette[index % chartPalette.length]} />
                      ))}
                    </Pie>
                    <ChartTooltip formatter={(value) => formatMoney(Number(value ?? 0), currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          </Grid>
        </Grid>

        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", md: "center" } }}
        >
          <TextField
            size="small"
            placeholder="Search invoice no, customer..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            sx={{ ...fieldSx, minWidth: { md: 300 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: "#a3a9b1", fontSize: 18 }} />
                  </InputAdornment>
                ),
              },
            }}
          />

          <Stack direction="row" spacing={1} sx={{ justifyContent: { xs: "flex-start", md: "flex-end" } }}>
            <Button
              variant="contained"
              component={Link}
              href="/invoice/editor"
              startIcon={<AddIcon />}
              sx={{
                borderRadius: 1.5,
                bgcolor: "#2563eb",
                textTransform: "none",
                boxShadow: "none",
                "&:hover": { bgcolor: "#1d4ed8", boxShadow: "none" },
              }}
            >
              New Invoice
            </Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleExport} sx={{ borderRadius: 1.5, borderColor: "#d9dfe5", color: "#4a4a4a", textTransform: "none" }}>
              Export
            </Button>
            <Button
              variant="outlined"
              startIcon={<ViewColumnIcon />}
              onClick={(event: MouseEvent<HTMLElement>) => setColumnAnchorEl(event.currentTarget)}
              sx={{ borderRadius: 1.5, borderColor: "#d9dfe5", color: "#4a4a4a", textTransform: "none" }}
            >
              Column
            </Button>
          </Stack>
        </Stack>

        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: "hidden", borderColor: "#edf0f3" }}>
          <Table>
            <TableHead sx={{ bgcolor: "#fafbfc" }}>
              <TableRow>
                {visibleColumns.invoiceNo && <TableCell>Invoice No</TableCell>}
                {visibleColumns.invoiceDate && <TableCell>Date</TableCell>}
                {visibleColumns.customerName && <TableCell>Customer</TableCell>}
                {visibleColumns.itemsCount && <TableCell align="center">Items</TableCell>}
                {visibleColumns.subTotal && <TableCell align="right">Sub Total</TableCell>}
                {visibleColumns.taxPercentage && <TableCell align="right">Tax %</TableCell>}
                {visibleColumns.taxAmount && <TableCell align="right">Tax Amt</TableCell>}
                {visibleColumns.invoiceAmount && <TableCell align="right">Total</TableCell>}
                {visibleColumns.actions && <TableCell align="center">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedInvoices.map((invoice) => (
                <TableRow key={invoice.invoiceID} hover>
                  {visibleColumns.invoiceNo && <TableCell sx={{ fontWeight: 600 }}>{invoice.invoiceNo}</TableCell>}
                  {visibleColumns.invoiceDate && <TableCell>{dayjs(invoice.invoiceDate).format("DD-MMM-YYYY")}</TableCell>}
                  {visibleColumns.customerName && <TableCell>{invoice.customerName}</TableCell>}
                  {visibleColumns.itemsCount && <TableCell align="center">{itemCounts[invoice.invoiceID] ?? 0}</TableCell>}
                  {visibleColumns.subTotal && <TableCell align="right">{formatMoney(invoice.subTotal, currency)}</TableCell>}
                  {visibleColumns.taxPercentage && <TableCell align="right">{invoice.taxPercentage.toFixed(2)}</TableCell>}
                  {visibleColumns.taxAmount && <TableCell align="right">{formatMoney(invoice.taxAmount, currency)}</TableCell>}
                  {visibleColumns.invoiceAmount && <TableCell align="right" sx={{ fontWeight: 700 }}>{formatMoney(invoice.invoiceAmount, currency)}</TableCell>}
                  {visibleColumns.actions && (
                    <TableCell align="center">
                      <Tooltip title="Edit">
                        <IconButton size="small" component={Link} href={`/invoice/editor?invoiceID=${invoice.invoiceID}`}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Print">
                        <IconButton size="small" onClick={() => printInvoice(invoice.invoiceID)}>
                          <PrintIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={async () => {
                            if (!window.confirm("Delete invoice?")) return;
                            try {
                              await api.deleteInvoice(invoice.invoiceID);
                              const next = invoices.filter((row) => row.invoiceID !== invoice.invoiceID);
                              setInvoices(next);
                              setMetrics((current) => ({
                                invoiceCount: Math.max(0, current.invoiceCount - 1),
                                totalAmount: Math.max(0, current.totalAmount - invoice.invoiceAmount),
                              }));
                              showToast("Invoice deleted successfully.", "success");
                            } catch (err) {
                              showToast(err instanceof ApiError ? err.message : "Unable to delete invoice.", "error");
                            }
                          }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  )}
                </TableRow>
              ))}

              {!pagedInvoices.length && (
                <TableRow>
                  <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#7b8188" }}>
                    No invoices found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>

        <TablePagination
          component="div"
          count={filteredInvoices.length}
          page={page}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
          sx={{ ".MuiTablePagination-toolbar": { px: 0 } }}
        />
      </Stack>

      <Menu anchorEl={columnAnchorEl} open={Boolean(columnAnchorEl)} onClose={() => setColumnAnchorEl(null)}>
        {(Object.keys(visibleColumns) as ColumnKey[]).map((column) => (
          <MenuItem key={column} onClick={() => setVisibleColumns((current) => ({ ...current, [column]: !current[column] }))}>
            <Checkbox checked={visibleColumns[column]} />
            <Typography sx={{ textTransform: "capitalize" }}>{column}</Typography>
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
}
