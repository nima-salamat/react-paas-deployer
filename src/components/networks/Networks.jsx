import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Paper,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
  Tooltip,
  Divider,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const API_BASE = `https://${import.meta.env.VITE_API_BASE}`;
const NETWORK_ROOT = `${API_BASE}/api/networks/`;
const PAGE_SIZE = 10;

const DEFAULT_FORM = { name: "", description: "" };

function extractList(data) {
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data)) return data;
  return [];
}

function friendlyError(err, fallback = "Something went wrong.") {
  const d = err?.response?.data;
  if (!d) return err?.message || fallback;
  if (typeof d === "string") return d;
  if (d.detail) return String(d.detail);
  if (d.error) return String(d.error);
  try {
    const parts = Object.entries(d).flatMap(([k, v]) =>
      Array.isArray(v) ? v.map((x) => `${k}: ${x}`) : [`${k}: ${v}`]
    );
    if (parts.length) return parts.join(" · ");
  } catch {
    /* ignore */
  }
  return fallback;
}

export default function Networks() {
  const { t: tr } = useLocale();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isTablet = useMediaQuery(theme.breakpoints.down("md"));

  const [networks, setNetworks] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [currentNetwork, setCurrentNetwork] = useState(null);
  const [formData, setFormData] = useState(DEFAULT_FORM);
  const [searchQuery, setSearchQuery] = useState("");

  const loadNetworks = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        page_size: String(PAGE_SIZE),
      });
      const resp = await apiRequest({ method: "GET", url: NETWORK_ROOT + "?" + params.toString() });
      const items = extractList(resp.data);
      setNetworks(items);
      setTotalCount(Number(resp.data?.count) || items.length);
    } catch (err) {
      if (err?.response?.status === 404) {
        setNetworks([]);
        setTotalCount(0);
      } else setError(friendlyError(err, "Unable to load networks."));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadNetworks(page);
  }, [loadNetworks, page]);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => setSuccess(null), 3500);
    return () => clearTimeout(t);
  }, [success]);

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredNetworks = normalizedSearch
    ? networks.filter((network) => [network.name, network.description]
      .some((value) => String(value || "").toLocaleLowerCase().includes(normalizedSearch)))
    : networks;

  const openCreateDialog = () => {
    setCurrentNetwork(null);
    setFormData(DEFAULT_FORM);
    setDialogOpen(true);
    setError(null);
  };

  const openEditDialog = (network) => {
    setCurrentNetwork(network);
    setFormData({
      name: network.name || "",
      description: network.description || "",
    });
    setDialogOpen(true);
    setError(null);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setCurrentNetwork(null);
    setFormData(DEFAULT_FORM);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveNetwork = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
      };
      if (!payload.name) {
        setError("Network name is required.");
        return;
      }
      if (currentNetwork) {
        const id = currentNetwork.id ?? currentNetwork.pk;
        await apiRequest({
          method: "PATCH",
          url: `${NETWORK_ROOT}${id}/`,
          data: payload,
        });
        setSuccess("Network updated.");
      } else {
        await apiRequest({ method: "POST", url: NETWORK_ROOT, data: payload });
        setSuccess("Network created.");
      }
      closeDialog();
      const targetPage = currentNetwork ? page : 1;
      if (targetPage !== page) setPage(targetPage);
      else await loadNetworks(targetPage);
    } catch (err) {
      setError(friendlyError(err, "Unable to save network."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNetwork = async (network) => {
    const connected = network.connected_services ?? 0;
    if (connected > 0) {
      setError("Cannot delete a network that still has connected services.");
      return;
    }
    if (!window.confirm(`Delete network "${network.name}"?`)) return;
    try {
      const id = network.id ?? network.pk;
      await apiRequest({ method: "DELETE", url: `${NETWORK_ROOT}${id}/` });
      setSuccess("Network deleted.");
      const nextPage = page > 1 && networks.length === 1 ? page - 1 : page;
      if (nextPage !== page) setPage(nextPage);
      else await loadNetworks(nextPage);
    } catch (err) {
      setError(friendlyError(err, "Unable to delete network."));
    }
  };

  // Mobile card view for each network
  const NetworkCard = ({ network }) => {
    const id = network.id ?? network.pk;
    const connected = network.connected_services ?? 0;

    return (
      <Paper
        className="dashboard-interactive-card"
        elevation={0}
        sx={{
          p: 2,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: "14px",
          mb: 1.5,
        }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography fontWeight={700} noWrap>
                {network.name}
              </Typography>
              {network.description ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                >
                  {network.description}
                </Typography>
              ) : (
                <Typography variant="body2" color="text.disabled" sx={{ mt: 0.25 }}>
                  {tr("No description")}
                </Typography>
              )}
            </Box>
            <Chip
              size="small"
              label={`${connected} ${tr(connected !== 1 ? "services" : "service")}`}
              color={connected > 0 ? "info" : "default"}
              sx={{ fontWeight: 700, height: 22, flexShrink: 0, ml: 1 }}
            />
          </Stack>

          <Divider />

          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
            <Tooltip title={tr("Edit")}>
              <IconButton size="small" onClick={() => openEditDialog(network)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip
              title={
                connected > 0
                  ? "Detach services before deleting"
                  : "Delete"
              }
            >
              <span>
                <IconButton
                  size="small"
                  color="error"
                  disabled={connected > 0}
                  onClick={() => handleDeleteNetwork(network)}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>
      </Paper>
    );
  };

  return (
    <Container maxWidth="lg" sx={{ display: "flex", flexDirection: "column", minHeight: { xs: "calc(100dvh - 86px)", sm: "calc(100dvh - 102px)", lg: "calc(100dvh - 110px)" }, py: { xs: 1, sm: 1.5 }, px: { xs: 1.5, sm: 3 } }}>
      <Paper
        className="dashboard-page-toolbar"
        elevation={0}
        sx={{
          p: { xs: 0.75, sm: 0.9 },
          mb: { xs: 1.5, sm: 2 },
          border: "1px solid",
          borderColor: "divider",
          borderRadius: "12px",
          bgcolor: "background.paper",
        }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center">
          <TextField
            fullWidth
            size="small"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={tr("Search networks on this page…")}
            inputProps={{ "aria-label": tr("Search networks") }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
            sx={{
              flex: 1,
              minWidth: 0,
              "& .MuiOutlinedInput-root": {
                minHeight: 38,
                borderRadius: "9px",
                bgcolor: "action.hover",
              },
              "& .MuiOutlinedInput-input": { py: 0.85, fontSize: 12.5 },
            }}
          />
          <Tooltip title={tr("Refresh")}>
            <span>
              <IconButton
                onClick={() => loadNetworks(page)}
                disabled={loading}
                size="small"
                aria-label={tr("Refresh networks")}
                sx={{ width: 36, height: 36, border: "1px solid", borderColor: "divider", borderRadius: "9px", flexShrink: 0 }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={openCreateDialog}
            sx={{ minHeight: 36, px: { xs: 1.1, sm: 1.6 }, borderRadius: "9px", whiteSpace: "nowrap", fontWeight: 800, flexShrink: 0 }}
          >
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{tr("Create network")}</Box>
            <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>{tr("Add")}</Box>
          </Button>
        </Stack>
      </Paper>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: "12px" }}
          onClose={() => setError(null)}
        >
          {tr(error)}
        </Alert>
      )}
      {success && (
        <Alert
          severity="success"
          sx={{ mb: 2, borderRadius: "12px" }}
          onClose={() => setSuccess(null)}
        >
          {tr(success)}
        </Alert>
      )}

      {/* Content */}
      {loading ? (
        <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
          <CircularProgress size={32} />
        </Box>
      ) : networks.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            border: "1px solid",
            borderColor: "divider",
            borderRadius: "14px",
            py: 6,
            textAlign: "center",
          }}
        >
          <Typography color="text.secondary" gutterBottom>
            {tr("No networks yet.")}
          </Typography>
          <Button
            sx={{ mt: 1, textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            startIcon={<AddIcon />}
            onClick={openCreateDialog}
          >
            {tr("Create your first network")}
          </Button>
        </Paper>
      ) : filteredNetworks.length === 0 ? (
        <Paper elevation={0} sx={{ p: 3, border: "1px solid", borderColor: "divider", borderRadius: "12px", textAlign: "center" }}>
          <Typography color="text.secondary">{tr("No networks match your search.")}</Typography>
          <Button size="small" onClick={() => setSearchQuery("")} sx={{ mt: 0.75 }}>{tr("Clear search")}</Button>
        </Paper>
      ) : isMobile || isTablet ? (
        /* Card layout for mobile / tablet */
        <Box>
          {filteredNetworks.map((network) => (
            <NetworkCard key={network.id ?? network.pk} network={network} />
          ))}
        </Box>
      ) : (
        /* Table layout for desktop */
        <Paper
          elevation={0}
          sx={{
            borderRadius: "14px",
            border: "1px solid",
            borderColor: "divider",
            overflow: "hidden",
          }}
        >
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 480 }}>
              <TableHead>
                <TableRow
                  sx={{
                    bgcolor: "action.hover",
                    "& th": {
                      borderBottom: "1px solid",
                      borderColor: "divider",
                      py: 1.25,
                    },
                  }}
                >
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Name")}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Description")}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Services")}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: 13 }}>
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredNetworks.map((network) => {
                  const id = network.id ?? network.pk;
                  const connected = network.connected_services ?? 0;
                  return (
                    <TableRow
                      key={id}
                      hover
                      sx={{
                        "& td": { borderBottom: "1px solid", borderColor: "divider", py: 1 },
                        "&:last-child td": { borderBottom: 0 },
                      }}
                    >
                      <TableCell>
                        <Typography fontWeight={600} fontSize={14}>
                          {network.name}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            maxWidth: 320,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {network.description || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={connected}
                          color={connected > 0 ? "info" : "default"}
                          sx={{ fontWeight: 700, height: 22 }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                          <Tooltip title={tr("Edit")}>
                            <IconButton
                              size="small"
                              onClick={() => openEditDialog(network)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip
                            title={
                              connected > 0
                                ? tr("Detach services before deleting")
                                : tr("Delete")
                            }
                          >
                            <span>
                              <IconButton
                                size="small"
                                color="error"
                                disabled={connected > 0}
                                onClick={() => handleDeleteNetwork(network)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Box
        component="footer"
        aria-label={tr("Network pagination")}
        sx={{
          mt: "auto",
          minHeight: { xs: 82, sm: 68 },
          flexShrink: 0,
          position: "sticky",
          bottom: 0,
          zIndex: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: { xs: 0.5, sm: 1 },
          py: { xs: 1, sm: 0.75 },
          bgcolor: pageCount > 1 ? "background.paper" : "transparent",
          borderTop: pageCount > 1 ? "1px solid" : 0,
          borderColor: "divider",
          boxShadow: pageCount > 1 ? "0 -8px 20px rgba(15,23,42,0.045)" : "none",
          backdropFilter: pageCount > 1 ? "blur(14px)" : "none",
        }}
      >
        {pageCount > 1 && (
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems="center"
            justifyContent="center"
            sx={{ width: "100%", minHeight: { xs: 62, sm: 44 } }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
              {tr("Page")} {page} {tr("of")} {pageCount} · {totalCount.toLocaleString()} {tr("Networks")}
            </Typography>
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_, nextPage) => setPage(nextPage)}
              disabled={loading}
              size={isMobile ? "small" : "medium"}
              siblingCount={isMobile ? 0 : 1}
              boundaryCount={1}
              showFirstButton
              showLastButton
              color="primary"
              shape="rounded"
            />
          </Stack>
        )}
      </Box>

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: isMobile ? 0 : "16px" } }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
          {tr(currentNetwork ? "Edit network" : "Create network")}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              fullWidth
              size="small"
              label={tr("Name")}
              name="name"
              value={formData.name}
              onChange={handleFormChange}
              autoFocus
            />
            <TextField
              fullWidth
              size="small"
              label={tr("Description")}
              name="description"
              value={formData.description}
              onChange={handleFormChange}
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button onClick={closeDialog} sx={{ textTransform: "none" }}>
            {tr("Cancel")}
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveNetwork}
            disabled={saving}
            sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
          >
            {tr(saving ? "Saving…" : currentNetwork ? "Save" : "Create")}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
