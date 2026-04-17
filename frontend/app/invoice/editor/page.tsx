"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import dayjs from "dayjs";
import {
  Box,
  Button,
  CircularProgress,
  Divider,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { InvoiceEditorLine, Item } from "@/lib/types";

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

const sectionSx = {
  p: { xs: 2, md: 3 },
  borderRadius: 2,
  border: "1px solid #e7ebef",
  boxShadow: "0 6px 18px rgba(15, 23, 42, 0.05)",
};

const labelSx = { mb: 0.8, fontSize: 13, fontWeight: 500, color: "#4b5563" };

const newLine = (rowNo: number): InvoiceEditorLine => ({
  rowNo,
  itemID: null,
  description: "",
  quantity: 1,
  rate: 0,
  discountPct: 0,
  amount: 0,
});

const calcAmount = (line: InvoiceEditorLine) => {
  const base = line.quantity * line.rate;
  return Number((base - (base * line.discountPct) / 100).toFixed(2));
};

const withAmount = (line: InvoiceEditorLine): InvoiceEditorLine => ({
  ...line,
  amount: calcAmount(line),
});

function formatMoney(amount: number, currencySymbol: string) {
  return `${currencySymbol}${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function InvoiceEditorPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { company } = useAuth();
  const { showToast } = useToast();
  const invoiceID = Number(searchParams.get("invoiceID") ?? 0);
  const isEditing = invoiceID > 0;

  const [items, setItems] = useState<Item[]>([]);
  const [invoiceNo, setInvoiceNo] = useState<number | "">("");
  const [invoiceDate, setInvoiceDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [taxPercentage, setTaxPercentage] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [updatedOn, setUpdatedOn] = useState<string | null>(null);
  const [lines, setLines] = useState<InvoiceEditorLine[]>([newLine(1)]);
  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  const currency = company?.currencySymbol ?? "$";
  const subTotal = useMemo(() => lines.reduce((sum, line) => sum + calcAmount(line), 0), [lines]);
  const invoiceAmount = useMemo(() => Number((subTotal + taxAmount).toFixed(2)), [subTotal, taxAmount]);

  useEffect(() => {
    let ignore = false;

    api
      .getItems()
      .then((res) => {
        if (!ignore) setItems(res);
      })
      .catch((err) => {
        if (!ignore) showToast(err instanceof ApiError ? err.message : "Unable to load items.", "error");
      });

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!isEditing) return;

    let ignore = false;
    setLoadingInitial(true);

    api
      .getInvoice(invoiceID)
      .then((invoice) => {
        if (ignore) return;
        const nextLines = invoice.lines.length ? invoice.lines.map((line) => withAmount(line)) : [newLine(1)];
        setInvoiceNo(invoice.invoiceNo ?? "");
        setInvoiceDate(dayjs(invoice.invoiceDate).format("YYYY-MM-DD"));
        setCustomerName(invoice.customerName ?? "");
        setAddress(invoice.address ?? "");
        setCity(invoice.city ?? "");
        setNotes(invoice.notes ?? "");
        setTaxPercentage(Number(invoice.taxPercentage ?? 0));
        setTaxAmount(Number(invoice.taxAmount ?? 0));
        setUpdatedOn(invoice.updatedOn ?? null);
        setLines(nextLines);
      })
      .catch((err) => {
        if (!ignore) {
          showToast(err instanceof ApiError ? err.message : "Unable to load invoice.", "error");
          router.replace("/invoices");
        }
      })
      .finally(() => {
        if (!ignore) setLoadingInitial(false);
      });

    return () => {
      ignore = true;
    };
  }, [invoiceID, isEditing, router, showToast]);

  useEffect(() => {
    setTaxAmount(Number(((subTotal * taxPercentage) / 100).toFixed(2)));
  }, [subTotal, taxPercentage]);

  const patchLine = (rowNo: number, patch: Partial<InvoiceEditorLine>) => {
    setLines((current) => current.map((line) => (line.rowNo === rowNo ? withAmount({ ...line, ...patch }) : line)));
  };

  const setLineItem = (rowNo: number, itemID: number | null) => {
    const selected = items.find((item) => item.itemID === itemID);
    patchLine(rowNo, {
      itemID,
      description: selected?.description ?? "",
      rate: selected?.salesRate ?? 0,
      discountPct: selected?.discountPct ?? 0,
    });
  };

  const addRow = () => setLines((current) => [...current, newLine(current.length + 1)]);
  const copyLastRow = () =>
    setLines((current) => {
      const last = current[current.length - 1];
      return [...current, withAmount({ ...last, rowNo: current.length + 1 })];
    });
  const deleteLastRow = () =>
    setLines((current) =>
      current.length > 1 ? current.slice(0, -1).map((line, index) => ({ ...line, rowNo: index + 1 })) : current,
    );

  const onTaxPercentageChange = (value: number) => {
    const next = Number(value.toFixed(2));
    setTaxPercentage(next);
    setTaxAmount(Number(((subTotal * next) / 100).toFixed(2)));
  };

  const onTaxAmountChange = (value: number) => {
    const nextAmount = Math.max(0, Number(value.toFixed(2)));
    setTaxAmount(nextAmount);
    setTaxPercentage(subTotal > 0 ? Number(((nextAmount * 100) / subTotal).toFixed(2)) : 0);
  };

  const validateBeforeSave = () => {
    if (!invoiceDate) return "Pick a date.";
    if (!customerName.trim()) return "Enter name.";
    if (taxPercentage < 0 || taxPercentage > 100) return "Tax % must be 0-100.";
    if (taxAmount < 0) return "Tax amount must be 0 or more.";
    if (!lines.some((line) => (line.itemID ?? 0) > 0 && line.quantity > 0)) return "Add at least one line.";

    for (const line of lines) {
      if (!line.itemID) return "Pick an item.";
      if (line.quantity <= 0) return "Add at least one line.";
      if (line.rate < 0) return "Rate must be >= 0.";
      if (line.discountPct < 0 || line.discountPct > 100) return "Disc must be 0-100.";
    }

    return null;
  };

  const onSave = async () => {
    const error = validateBeforeSave();
    if (error) {
      showToast(error, "error");
      return;
    }

    setSaving(true);
    try {
      await api.saveInvoice({
        invoiceID: isEditing ? invoiceID : 0,
        invoiceNo: invoiceNo === "" ? null : Number(invoiceNo),
        invoiceDate,
        customerName: customerName.trim(),
        address: address.trim(),
        city: city.trim(),
        notes: notes.trim(),
        taxPercentage,
        updatedOn,
        lines: lines.map((line) => withAmount(line)),
      });
      showToast("Saved.", "success");
      router.push("/invoices");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Unable to save invoice.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loadingInitial) {
    return (
      <Stack sx={{ minHeight: "60vh", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Stack>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}>
        <Typography variant="h5" sx={{ fontWeight: 500, color: "#2e2f31" }}>
          {isEditing ? "Edit Invoice" : "New Invoice"}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button onClick={() => router.push("/invoices")} sx={{ color: "#6b7280", textTransform: "none" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={saving}
            onClick={onSave}
            sx={{
              borderRadius: 1.5,
              bgcolor: "#2563eb",
              textTransform: "none",
              boxShadow: "none",
              "&:hover": { bgcolor: "#1d4ed8", boxShadow: "none" },
            }}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </Stack>
      </Stack>

      <Paper sx={sectionSx}>
        <Typography sx={{ mb: 2.5, fontSize: 18, fontWeight: 500, color: "#30343a" }}>Invoice Details</Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography sx={labelSx}>Invoice No</Typography>
            <TextField fullWidth placeholder="Auto next number" value={invoiceNo} onChange={(event) => setInvoiceNo(event.target.value === "" ? "" : Number(event.target.value))} sx={fieldSx} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography sx={labelSx}>Invoice Date*</Typography>
            <TextField fullWidth type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} sx={fieldSx} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography sx={labelSx}>Customer Name*</Typography>
            <TextField fullWidth placeholder="Enter customer name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} sx={fieldSx} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography sx={labelSx}>City</Typography>
            <TextField fullWidth placeholder="Enter city" value={city} onChange={(event) => setCity(event.target.value)} sx={fieldSx} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography sx={labelSx}>Address</Typography>
            <TextField fullWidth multiline rows={3} placeholder="Enter address" value={address} onChange={(event) => setAddress(event.target.value)} sx={fieldSx} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography sx={labelSx}>Notes</Typography>
            <TextField fullWidth multiline rows={3} placeholder="Additional notes" value={notes} onChange={(event) => setNotes(event.target.value)} sx={fieldSx} />
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={sectionSx}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { md: "center" }, mb: 2 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 500, color: "#30343a" }}>Line Items</Typography>
          <Stack direction="row" spacing={1}>
            <Button startIcon={<AddIcon />} onClick={addRow} sx={{ borderRadius: 1.5, textTransform: "none", color: "#4a4a4a" }}>
              Add Row
            </Button>
            <Button startIcon={<ContentCopyIcon />} onClick={copyLastRow} sx={{ borderRadius: 1.5, textTransform: "none", color: "#4a4a4a" }}>
              Copy
            </Button>
            <Button startIcon={<DeleteIcon />} onClick={deleteLastRow} sx={{ borderRadius: 1.5, textTransform: "none", color: "#4a4a4a" }}>
              Delete
            </Button>
          </Stack>
        </Stack>

        <Table>
          <TableHead sx={{ bgcolor: "#fafbfc" }}>
            <TableRow>
              <TableCell>S.No</TableCell>
              <TableCell>Item</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell align="right">Rate</TableCell>
              <TableCell align="right">Disc %</TableCell>
              <TableCell align="right">Amount</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.rowNo}>
                <TableCell>{line.rowNo}</TableCell>
                <TableCell sx={{ minWidth: 180 }}>
                  <TextField
                    select
                    size="small"
                    fullWidth
                    value={line.itemID ?? ""}
                    onChange={(event) => setLineItem(line.rowNo, event.target.value ? Number(event.target.value) : null)}
                    sx={fieldSx}
                  >
                    <MenuItem value="">Select Item...</MenuItem>
                    {items.map((item) => (
                      <MenuItem key={item.itemID} value={item.itemID}>
                        {item.itemName}
                      </MenuItem>
                    ))}
                  </TextField>
                </TableCell>
                <TableCell sx={{ minWidth: 180 }}>
                  <TextField size="small" fullWidth placeholder="Description" value={line.description} onChange={(event) => patchLine(line.rowNo, { description: event.target.value })} sx={fieldSx} />
                </TableCell>
                <TableCell align="right" sx={{ minWidth: 90 }}>
                  <TextField size="small" type="number" fullWidth value={line.quantity} onChange={(event) => patchLine(line.rowNo, { quantity: Number(event.target.value) })} sx={fieldSx} />
                </TableCell>
                <TableCell align="right" sx={{ minWidth: 100 }}>
                  <TextField size="small" type="number" fullWidth value={line.rate} onChange={(event) => patchLine(line.rowNo, { rate: Number(event.target.value) })} sx={fieldSx} />
                </TableCell>
                <TableCell align="right" sx={{ minWidth: 100 }}>
                  <TextField size="small" type="number" fullWidth value={line.discountPct} onChange={(event) => patchLine(line.rowNo, { discountPct: Number(event.target.value) })} sx={fieldSx} />
                </TableCell>
                <TableCell align="right">{formatMoney(calcAmount(line), currency)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={6} align="right">
                Subtotal
              </TableCell>
              <TableCell align="right">{formatMoney(subTotal, currency)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Paper>

      <Paper sx={sectionSx}>
        <Typography sx={{ mb: 2.5, fontSize: 18, fontWeight: 500, color: "#30343a" }}>Invoice Totals</Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography sx={labelSx}>Sub Total</Typography>
            <TextField fullWidth value={subTotal.toFixed(2)} slotProps={{ input: { readOnly: true } }} sx={fieldSx} />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Tooltip title="Editing tax % recalculates Tax Amount.">
              <Box>
                <Typography sx={labelSx}>Tax</Typography>
                <TextField fullWidth type="number" value={taxPercentage} onChange={(event) => onTaxPercentageChange(Number(event.target.value))} sx={fieldSx} />
              </Box>
            </Tooltip>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Tooltip title="Editing tax amount recalculates Tax % based on subtotal.">
              <Box>
                <Typography sx={labelSx}>Tax Amount</Typography>
                <TextField fullWidth type="number" value={taxAmount} onChange={(event) => onTaxAmountChange(Number(event.target.value))} sx={fieldSx} />
              </Box>
            </Tooltip>
          </Grid>
        </Grid>

        <Divider sx={{ my: 2.5 }} />

        <Box
          sx={{
            ml: "auto",
            maxWidth: 280,
            borderRadius: 2,
            bgcolor: "#f7f8fa",
            border: "1px solid #edf0f3",
            px: 2.5,
            py: 2,
          }}
        >
          <Typography sx={{ color: "#6b7280", mb: 0.5 }}>Invoice Amount</Typography>
          <Typography sx={{ fontSize: 30, fontWeight: 700, color: "#2e2f31" }}>
            {formatMoney(invoiceAmount, currency)}
          </Typography>
        </Box>
      </Paper>
    </Stack>
  );
}
