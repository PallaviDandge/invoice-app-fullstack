"use client";

import { MouseEvent, useEffect, useMemo, useState } from "react";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import CloseIcon from "@mui/icons-material/Close";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { ApiError, api } from "@/lib/api";
import { useToast } from "@/components/toast-provider";
import { Item } from "@/lib/types";

type SortKey = "itemName" | "description" | "salesRate" | "discountPct";
type ColumnKey = "picture" | "itemName" | "description" | "salesRate" | "discountPct" | "actions";

const initialEditor: Partial<Item> = {
  itemID: 0,
  itemName: "",
  description: "",
  salesRate: 0,
  discountPct: 0,
};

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

const labelSx = { mb: 0.8, fontSize: 13, fontWeight: 500, color: "#4b5563" };

function toCsv(items: Item[]) {
  const rows = [
    ["Item Name", "Description", "Sale Rate", "Discount %"],
    ...items.map((item) => [
      item.itemName,
      item.description ?? "",
      item.salesRate.toFixed(2),
      item.discountPct.toFixed(2),
    ]),
  ];

  return rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(","),
    )
    .join("\n");
}

export default function ItemsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editor, setEditor] = useState<Partial<Item>>(initialEditor);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [orderBy, setOrderBy] = useState<SortKey>("itemName");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [columnAnchorEl, setColumnAnchorEl] = useState<HTMLElement | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    picture: true,
    itemName: true,
    description: true,
    salesRate: true,
    discountPct: true,
    actions: true,
  });

  const loadItems = async () => {
    try {
      const list = await api.getItems();
      setItems(list);

      const thumbnailEntries = await Promise.all(
        list.map(async (item) => {
          try {
            const url = await api.getItemPictureThumbnailUrl(item.itemID);
            return [item.itemID, url] as const;
          } catch {
            return null;
          }
        }),
      );

      setThumbnails(
        Object.fromEntries(
          thumbnailEntries.filter((entry): entry is readonly [number, string] => Boolean(entry)),
        ),
      );
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Unable to load items.", "error");
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  const filteredItems = useMemo(() => {
    const key = search.trim().toLowerCase();
    const searched = !key
      ? items
      : items.filter((item) => `${item.itemName} ${item.description ?? ""}`.toLowerCase().includes(key));

    return [...searched].sort((left, right) => {
      const leftValue = left[orderBy] ?? "";
      const rightValue = right[orderBy] ?? "";
      const comparison =
        typeof leftValue === "number" && typeof rightValue === "number"
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue));
      return order === "asc" ? comparison : -comparison;
    });
  }, [items, orderBy, order, search]);

  const pagedItems = useMemo(
    () => filteredItems.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filteredItems, page, rowsPerPage],
  );

  const openEditor = (item?: Item) => {
    setEditor(item ?? initialEditor);
    setImageFile(null);
    setImagePreview(item?.itemID ? thumbnails[item.itemID] ?? null : null);
    setOpen(true);
  };

  const closeEditor = () => {
    setOpen(false);
    setEditor(initialEditor);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleExport = () => {
    const csv = toCsv(filteredItems);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "items.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const onSave = async () => {
    if (!editor.itemName?.trim()) {
      showToast("Please enter item name.", "error");
      return;
    }
    if ((editor.salesRate ?? 0) < 0) {
      showToast("Enter a valid rate.", "error");
      return;
    }
    if ((editor.discountPct ?? 0) < 0 || (editor.discountPct ?? 0) > 100) {
      showToast("Discount must be between 0 and 100.", "error");
      return;
    }

    setSaving(true);
    try {
      const duplicate = await api.checkDuplicateItemName(editor.itemName.trim(), editor.itemID ?? 0);
      if (duplicate) {
        showToast("Name already exists.", "error");
        return;
      }

      const response = await api.saveItem({
        itemID: editor.itemID ?? 0,
        itemName: editor.itemName.trim(),
        description: editor.description?.trim() ?? "",
        salesRate: Number(editor.salesRate ?? 0),
        discountPct: Number(editor.discountPct ?? 0),
        updatedOn: editor.updatedOn,
      });

      const savedItemID = (editor.itemID ?? 0) > 0 ? Number(editor.itemID) : response.primaryKeyID;

      if (imageFile && savedItemID > 0) {
        await api.updateItemPicture(savedItemID, imageFile);
      }

      await loadItems();
      closeEditor();
      showToast((editor.itemID ?? 0) > 0 ? "Item updated successfully." : "Item created successfully.", "success");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Unable to save item.", "error");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (itemID: number) => {
    if (!window.confirm("Delete this item?")) return;
    try {
      await api.deleteItem(itemID);
      await loadItems();
      showToast("Item deleted successfully.", "success");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Unable to delete item.", "error");
    }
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
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 500, color: "#2e2f31" }}>
            Items
          </Typography>
          <Typography sx={{ mt: 0.5, color: "#6b7280" }}>
            Manage your product and service catalog.
          </Typography>
        </Box>

        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", md: "center" } }}
        >
          <TextField
            size="small"
            placeholder="Search items..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            sx={{ ...fieldSx, minWidth: { md: 320 } }}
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
              startIcon={<AddIcon />}
              onClick={() => openEditor()}
              sx={{
                borderRadius: 1.5,
                bgcolor: "#2563eb",
                boxShadow: "none",
                textTransform: "none",
                "&:hover": { bgcolor: "#1d4ed8", boxShadow: "none" },
              }}
            >
              Add New Item
            </Button>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              sx={{ borderRadius: 1.5, borderColor: "#d9dfe5", color: "#4a4a4a", textTransform: "none" }}
            >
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
                {visibleColumns.picture && <TableCell>Picture</TableCell>}
                {visibleColumns.itemName && (
                  <TableCell>
                    <TableSortLabel active={orderBy === "itemName"} direction={orderBy === "itemName" ? order : "asc"} onClick={() => {
                      setOrderBy("itemName");
                      setOrder((current) => (orderBy === "itemName" && current === "asc" ? "desc" : "asc"));
                    }}>
                      Item Name
                    </TableSortLabel>
                  </TableCell>
                )}
                {visibleColumns.description && (
                  <TableCell>
                    <TableSortLabel active={orderBy === "description"} direction={orderBy === "description" ? order : "asc"} onClick={() => {
                      setOrderBy("description");
                      setOrder((current) => (orderBy === "description" && current === "asc" ? "desc" : "asc"));
                    }}>
                      Description
                    </TableSortLabel>
                  </TableCell>
                )}
                {visibleColumns.salesRate && (
                  <TableCell align="right">
                    <TableSortLabel active={orderBy === "salesRate"} direction={orderBy === "salesRate" ? order : "asc"} onClick={() => {
                      setOrderBy("salesRate");
                      setOrder((current) => (orderBy === "salesRate" && current === "asc" ? "desc" : "asc"));
                    }}>
                      Sale Rate
                    </TableSortLabel>
                  </TableCell>
                )}
                {visibleColumns.discountPct && (
                  <TableCell align="right">
                    <TableSortLabel active={orderBy === "discountPct"} direction={orderBy === "discountPct" ? order : "asc"} onClick={() => {
                      setOrderBy("discountPct");
                      setOrder((current) => (orderBy === "discountPct" && current === "asc" ? "desc" : "asc"));
                    }}>
                      Discount %
                    </TableSortLabel>
                  </TableCell>
                )}
                {visibleColumns.actions && <TableCell align="center">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedItems.map((item) => (
                <TableRow key={item.itemID} hover>
                  {visibleColumns.picture && (
                    <TableCell width={72}>
                      <Box
                        sx={{
                          width: 42,
                          height: 42,
                          borderRadius: 1,
                          bgcolor: "#f3f5f7",
                          border: "1px solid #e5e9ee",
                          overflow: "hidden",
                          display: "grid",
                          placeItems: "center",
                          color: "#9aa1a9",
                        }}
                      >
                        {thumbnails[item.itemID] ? (
                          <Box component="img" src={thumbnails[item.itemID]} alt={item.itemName} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <ImageOutlinedIcon sx={{ fontSize: 16 }} />
                        )}
                      </Box>
                    </TableCell>
                  )}
                  {visibleColumns.itemName && <TableCell sx={{ fontWeight: 600 }}>{item.itemName}</TableCell>}
                  {visibleColumns.description && (
                    <TableCell>
                      <Tooltip title={item.description || ""}>
                        <Typography sx={{ maxWidth: 320, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#5b6470" }}>
                          {item.description || "-"}
                        </Typography>
                      </Tooltip>
                    </TableCell>
                  )}
                  {visibleColumns.salesRate && <TableCell align="right">${item.salesRate.toFixed(2)}</TableCell>}
                  {visibleColumns.discountPct && <TableCell align="right">{item.discountPct.toFixed(2)}%</TableCell>}
                  {visibleColumns.actions && (
                    <TableCell align="center">
                      <IconButton size="small" onClick={() => openEditor(item)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => onDelete(item.itemID)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))}

              {!pagedItems.length && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: "#7b8188" }}>
                    No items found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>

        <TablePagination
          component="div"
          count={filteredItems.length}
          page={page}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
          sx={{
            ".MuiTablePagination-toolbar": { px: 0 },
          }}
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

      <Dialog open={open} onClose={closeEditor} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { borderRadius: 2.5 } } }}>
        <DialogTitle sx={{ px: 3, pt: 2.5, pb: 1.5 }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
            <Typography variant="h6" sx={{ fontWeight: 500 }}>
              {(editor.itemID ?? 0) > 0 ? "Edit Item" : "New Item"}
            </Typography>
            <IconButton onClick={closeEditor}>
              <CloseIcon />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pt: 1 }}>
          <Stack spacing={2.4}>
            <Box>
              <Typography sx={labelSx}>Item Picture</Typography>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                <Box
                  sx={{
                    width: 84,
                    height: 84,
                    borderRadius: 1.5,
                    border: "1px solid #dfe4ea",
                    bgcolor: "#f7f8fa",
                    display: "grid",
                    placeItems: "center",
                    overflow: "hidden",
                    color: "#9aa1a9",
                    flexShrink: 0,
                  }}
                >
                  {imagePreview ? (
                    <Box component="img" src={imagePreview} alt="Item preview" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <Stack spacing={0.5} sx={{ alignItems: "center" }}>
                      <ImageOutlinedIcon fontSize="small" />
                      <Typography sx={{ fontSize: 10 }}>Preview</Typography>
                    </Stack>
                  )}
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Button component="label" variant="outlined" sx={{ borderRadius: 1.5, borderColor: "#d9dfe5", color: "#4a4a4a", textTransform: "none" }}>
                    {imageFile ? imageFile.name : "No file chosen"}
                    <input
                      hidden
                      type="file"
                      accept=".png,.jpg,.jpeg"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setImageFile(file);
                        setImagePreview(file ? URL.createObjectURL(file) : thumbnails[editor.itemID ?? 0] ?? null);
                      }}
                    />
                  </Button>
                  <Typography sx={{ mt: 0.8, fontSize: 11, color: "#8a9098" }}>PNG or JPG, max 5MB</Typography>
                </Box>
              </Stack>
            </Box>

            <Box>
              <Typography sx={labelSx}>Item Name*</Typography>
              <TextField fullWidth placeholder="Enter item name" value={editor.itemName ?? ""} onChange={(event) => setEditor((current) => ({ ...current, itemName: event.target.value }))} sx={fieldSx} />
            </Box>

            <Box>
              <Typography sx={labelSx}>Description</Typography>
              <TextField
                fullWidth
                multiline
                minRows={4}
                placeholder="Enter item description"
                value={editor.description ?? ""}
                onChange={(event) => setEditor((current) => ({ ...current, description: event.target.value.slice(0, 500) }))}
                sx={fieldSx}
              />
              <Typography sx={{ mt: 0.5, textAlign: "right", fontSize: 12, color: "#9aa1a9" }}>
                {(editor.description ?? "").length}/500
              </Typography>
            </Box>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography sx={labelSx}>Sale Rate*</Typography>
                <TextField fullWidth type="number" value={editor.salesRate ?? 0} onChange={(event) => setEditor((current) => ({ ...current, salesRate: Number(event.target.value) }))} sx={fieldSx} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography sx={labelSx}>Discount %</Typography>
                <TextField fullWidth type="number" value={editor.discountPct ?? 0} onChange={(event) => setEditor((current) => ({ ...current, discountPct: Number(event.target.value) }))} sx={fieldSx} />
              </Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={closeEditor} sx={{ color: "#6b7280", textTransform: "none" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={onSave}
            disabled={saving}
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
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
