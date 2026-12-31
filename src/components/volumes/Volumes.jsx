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
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Pagination,
  Select,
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
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import VolumeFilesDialog from "./VolumeFilesDialog.jsx";
import VisibilityIcon from "@mui/icons-material/Visibility";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const API_BASE = `https://${import.meta.env.VITE_API_BASE}`;
const VOLUME_ROOT = `${API_BASE}/api/volumes/`;
const PAGE_SIZE = 10;

const MODE_OPTIONS = [
  { value: "rw", label: "Read / Write (rw)" },
  { value: "ro", label: "Read Only (ro)" },
];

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
  if (d.error) {
    if (typeof d.error === "string") return d.error;
    try {
      return JSON.stringify(d.error);
    } catch {
      return String(d.error);
    }
  }
  if (d.message) return String(d.message);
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

/** Volume is exclusive to one service (API model). */
function getServiceId(volume) {
  if (volume.service == null || volume.service === "") return null;
  if (typeof volume.service === "object") {
    return volume.service.id ?? volume.service.pk ?? null;
  }
  return String(volume.service);
}

function getServiceName(volume) {
  if (volume.service_name) return volume.service_name;
  if (typeof volume.service === "object" && volume.service?.name) {
    return volume.service.name;
  }
  const sid = getServiceId(volume);
  return sid ? String(sid).slice(0, 8) + "…" : null;
}

function isMounted(volume) {
  if (typeof volume.is_mounted === "boolean") return volume.is_mounted;
  const atts = volume.service_attachments;
  if (atts && typeof atts === "object" && Object.keys(atts).length > 0) {
    return true;
  }
  return false;
}

function statusInfo(volume) {
  const sid = getServiceId(volume);
  const mounted = isMounted(volume);
  if (!sid) {
    return { label: "Unused", color: "default", variant: "outlined" };
  }
  if (mounted) {
    return {
      label: getServiceName(volume) || "Mounted",
      color: "success",
      variant: "filled",
    };
  }
  return {
    label: "Detached (owned)",
    color: "warning",
    variant: "outlined",
  };
}

export default function Volumes() {
  const { t: tr } = useLocale();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isTablet = useMediaQuery(theme.breakpoints.down("md"));

  const [volumes, setVolumes] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [currentVolume, setCurrentVolume] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    default_bind: "/data",
    default_mode: "rw",
    size_mb: "",
  });
  const [fileDialogOpen, setFileDialogOpen] = useState(false);
  const [fileList, setFileList] = useState([]);
  const [fileError, setFileError] = useState(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileVolumeName, setFileVolumeName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const loadVolumes = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        page_size: String(PAGE_SIZE),
      });
      const resp = await apiRequest({ method: "GET", url: VOLUME_ROOT + "?" + params.toString() });
      const items = extractList(resp.data);
      setVolumes(items);
      setTotalCount(Number(resp.data?.count) || items.length);
    } catch (err) {
      if (err?.response?.status === 404) {
        setVolumes([]);
        setTotalCount(0);
      } else setError(friendlyError(err, "Unable to load volumes."));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadVolumes(page);
  }, [loadVolumes, page]);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => setSuccess(null), 3500);
    return () => clearTimeout(t);
  }, [success]);

  const openEditDialog = (volume) => {
    setCurrentVolume(volume);
    setFormData({
      name: volume.name || "",
      default_bind:
        volume.bind || volume.default_bind || volume.bind_path || "/data",
      default_mode: volume.mode || volume.default_mode || "rw",
      size_mb: String(volume.size_mb ?? ""),
    });
    setDialogOpen(true);
    setError(null);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setCurrentVolume(null);
    setFormData({
      name: "",
      default_bind: "/data",
      default_mode: "rw",
      size_mb: "",
    });
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveVolume = async () => {
    if (!currentVolume) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        default_bind: formData.default_bind.trim(),
        default_mode: formData.default_mode || "rw",
        size_mb: Number(formData.size_mb),
      };
      if (!payload.default_bind || !payload.default_bind.startsWith("/")) {
        setError("Bind path must be an absolute container path (e.g. /data).");
        return;
      }
      if (!payload.size_mb || Number.isNaN(payload.size_mb) || payload.size_mb < 1) {
        setError("Please enter a valid size in MB.");
        return;
      }

      const id = currentVolume.id ?? currentVolume.pk;
      await apiRequest({
        method: "PATCH",
        url: `${VOLUME_ROOT}${id}/`,
        data: payload,
      });
      setSuccess("Volume updated.");
      closeDialog();
      await loadVolumes();
    } catch (err) {
      setError(friendlyError(err, "Unable to save volume."));
    } finally {
      setSaving(false);
    }
  };

  const handleDetachVolume = async (volume, release = false) => {
    const msg = release
      ? `Hard-release volume "${volume.name}"? Ownership and quota will be cleared.`
      : `Soft-detach volume "${volume.name}"? Ownership is kept (quota still counts).`;
    if (!window.confirm(msg)) return;
    try {
      const id = volume.id ?? volume.pk;
      await apiRequest({
        method: "POST",
        url: `${VOLUME_ROOT}${id}/detach/`,
        data: release ? { release: true } : {},
      });
      setSuccess(release ? "Volume released." : "Volume detached.");
      await loadVolumes();
    } catch (err) {
      setError(friendlyError(err, "Unable to detach volume."));
    }
  };

  const handleDeleteVolume = async (volume) => {
    if (!window.confirm(`Delete volume "${volume.name}"? This cannot be undone.`)) return;
    try {
      const id = volume.id ?? volume.pk;
      await apiRequest({ method: "DELETE", url: `${VOLUME_ROOT}${id}/` });
      setSuccess("Volume deleted.");
      const nextPage = page > 1 && volumes.length === 1 ? page - 1 : page;
      if (nextPage !== page) setPage(nextPage);
      else await loadVolumes(nextPage);
    } catch (err) {
      setError(friendlyError(err, "Unable to delete volume."));
    }
  };

  const handleViewFiles = async (volume) => {
    setFileLoading(true);
    setFileError(null);
    setFileList([]);
    setFileVolumeName(volume.name || "");
    setFileDialogOpen(true);
    try {
      const id = volume.id ?? volume.pk;
      const resp = await apiRequest({
        method: "GET",
        url: `${VOLUME_ROOT}${id}/files/`,
      });
      const payload = resp.data;
      const files = payload?.files ?? payload?.results ?? payload?.items ??
        payload?.data?.files ?? payload?.data?.results ?? payload;
      setFileList(Array.isArray(files) ? files : []);
    } catch (err) {
      setFileError(friendlyError(err, "Unable to load volume files."));
    } finally {
      setFileLoading(false);
    }
  };

  const handleDownloadVolume = async (volume) => {
    try {
      const id = volume.id ?? volume.pk;
      const response = await apiRequest({
        method: "GET",
        url: `${VOLUME_ROOT}${id}/download/`,
        responseType: "blob",
      });
      const blob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data || ""]);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${volume.name || "volume"}.tar.gz`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Failed to download volume.");
    }
  };

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredVolumes = normalizedSearch
    ? volumes.filter((volume) => {
      const status = statusInfo(volume);
      return [
        volume.name,
        volume.bind,
        volume.default_bind,
        volume.mode,
        volume.default_mode,
        getServiceName(volume),
        status.label,
      ].some((value) => String(value || "").toLocaleLowerCase().includes(normalizedSearch));
    })
    : volumes;

  const VolumeCard = ({ volume }) => {
    const bind = volume.bind || volume.default_bind || "—";
    const mode = volume.mode || volume.default_mode || "rw";
    const st = statusInfo(volume);
    const sid = getServiceId(volume);
    const mounted = isMounted(volume);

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
                {volume.name}
              </Typography>
              <Typography
                variant="body2"
                fontFamily="monospace"
                color="text.secondary"
                sx={{ wordBreak: "break-all", mt: 0.25 }}
              >
                {bind}
              </Typography>
            </Box>
            <Chip
              size="small"
              label={mode}
              sx={{ fontWeight: 700, height: 22, flexShrink: 0, ml: 1 }}
            />
          </Stack>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip
              size="small"
              label={volume.size_mb != null ? `${volume.size_mb} MB` : "—"}
              variant="outlined"
              sx={{ fontWeight: 600, height: 22 }}
            />
            <Chip
              size="small"
              label={tr(st.label)}
              color={st.color}
              variant={st.variant}
              sx={{ fontWeight: 700, height: 22 }}
            />
            {mounted && (
              <Chip
                size="small"
                label={tr("Mounted")}
                color="info"
                sx={{ fontWeight: 700, height: 22 }}
              />
            )}
          </Stack>

          {sid && (
            <Typography variant="caption" color="text.secondary">
              {tr("Service")}: {getServiceName(volume) || sid}
            </Typography>
          )}

          <Divider />

          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
            <Tooltip title={tr("Files")}>
              <IconButton size="small" onClick={() => handleViewFiles(volume)}>
                <VisibilityIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={tr("Download")}>
              <IconButton size="small" onClick={() => handleDownloadVolume(volume)}>
                <DownloadIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={tr("Edit metadata (only if not yet in Docker)")}>
              <IconButton size="small" onClick={() => openEditDialog(volume)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {sid && (
              <Tooltip title={tr("Soft-detach (keep ownership / quota)")}>
                <IconButton
                  size="small"
                  onClick={() => handleDetachVolume(volume, false)}
                >
                  <LinkOffIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title={tr("Delete")}>
              <IconButton
                size="small"
                color="error"
                onClick={() => handleDeleteVolume(volume)}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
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
            placeholder={tr("Search this page of volumes by name, path or service…")}
            inputProps={{ "aria-label": tr("Search volumes") }}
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
                onClick={() => loadVolumes(page)}
                disabled={loading}
                size="small"
                aria-label={tr("Refresh volumes")}
                sx={{ width: 36, height: 36, border: "1px solid", borderColor: "divider", borderRadius: "9px", flexShrink: 0 }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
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

      {loading ? (
        <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
          <CircularProgress size={32} />
        </Box>
      ) : volumes.length === 0 ? (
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
          <Typography color="text.secondary">{tr("No volumes yet.")}</Typography>
        </Paper>
      ) : filteredVolumes.length === 0 ? (
        <Paper elevation={0} sx={{ p: 3, border: "1px solid", borderColor: "divider", borderRadius: "12px", textAlign: "center" }}>
          <Typography color="text.secondary">{tr("No volumes match your search.")}</Typography>
          <Button size="small" onClick={() => setSearchQuery("")} sx={{ mt: 0.75 }}>{tr("Clear search")}</Button>
        </Paper>
      ) : isMobile || isTablet ? (
        <Box>
          {filteredVolumes.map((volume) => (
            <VolumeCard key={volume.id ?? volume.pk} volume={volume} />
          ))}
        </Box>
      ) : (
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
            <Table size="small" sx={{ minWidth: 720 }}>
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
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Bind path")}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Mode")}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Size")}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Service")}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{tr("Status")}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: 13 }}>
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredVolumes.map((volume) => {
                  const id = volume.id ?? volume.pk;
                  const bind = volume.bind || volume.default_bind || "—";
                  const mode = volume.mode || volume.default_mode || "rw";
                  const st = statusInfo(volume);
                  const sid = getServiceId(volume);
                  const mounted = isMounted(volume);
                  return (
                    <TableRow
                      key={id}
                      hover
                      sx={{
                        "& td": {
                          borderBottom: "1px solid",
                          borderColor: "divider",
                          py: 1,
                        },
                        "&:last-child td": { borderBottom: 0 },
                      }}
                    >
                      <TableCell>
                        <Typography fontWeight={600} fontSize={14}>
                          {volume.name}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          fontFamily="monospace"
                          fontSize={13}
                          sx={{ wordBreak: "break-all" }}
                        >
                          {bind}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={mode}
                          sx={{ fontWeight: 700, height: 22 }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontSize: 13 }}>
                        {volume.size_mb != null ? `${volume.size_mb} MB` : "—"}
                      </TableCell>
                      <TableCell sx={{ fontSize: 13 }}>
                        {sid ? (
                          <Typography fontSize={13} fontWeight={600}>
                            {getServiceName(volume) || sid}
                          </Typography>
                        ) : (
                          <Typography fontSize={13} color="text.secondary">
                            —
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Chip
                            size="small"
                            label={tr(st.label)}
                            color={st.color}
                            variant={st.variant}
                            sx={{ fontWeight: 700, height: 22 }}
                          />
                          {mounted && (
                            <Chip
                              size="small"
                              label={tr("Mounted")}
                              color="info"
                              sx={{ fontWeight: 700, height: 22 }}
                            />
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                          <Tooltip title={tr("Files")}>
                            <IconButton
                              size="small"
                              onClick={() => handleViewFiles(volume)}
                            >
                              <VisibilityIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={tr("Download")}>
                            <IconButton
                              size="small"
                              onClick={() => handleDownloadVolume(volume)}
                            >
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={tr("Edit metadata")}>
                            <IconButton
                              size="small"
                              onClick={() => openEditDialog(volume)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {sid && (
                            <Tooltip title={tr("Soft-detach")}>
                              <IconButton
                                size="small"
                                onClick={() => handleDetachVolume(volume, false)}
                              >
                                <LinkOffIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          <Tooltip title={tr("Delete")}>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteVolume(volume)}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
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
        aria-label={tr("Volume pagination")}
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
              {tr("Page")} {page} {tr("of")} {pageCount} · {totalCount.toLocaleString()} {tr("Volumes")}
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

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: isMobile ? 0 : "16px" } }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>{tr("Edit volume")}</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2, borderRadius: "12px" }}>
            {tr("Metadata (path, size, mode) can only change before the volume exists in Docker. After provision, detach/delete and recreate if you need changes.")}
          </Alert>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              fullWidth
              size="small"
              label={tr("Name")}
              name="name"
              value={formData.name}
              disabled
              helperText={tr("Name cannot be changed here")}
            />
            <TextField
              fullWidth
              size="small"
              label={tr("Bind directory")}
              name="default_bind"
              value={formData.default_bind}
              onChange={handleFormChange}
              placeholder="/data"
              helperText={tr("Path inside the container (e.g. /var/lib/mysql)")}
            />
            <TextField
              fullWidth
              size="small"
              label={tr("Size (MB)")}
              name="size_mb"
              type="number"
              value={formData.size_mb}
              onChange={handleFormChange}
              inputProps={{ min: 1 }}
            />
            <FormControl fullWidth size="small">
              <InputLabel>{tr("Access mode")}</InputLabel>
              <Select
                name="default_mode"
                value={formData.default_mode}
                label={tr("Access mode")}
                onChange={handleFormChange}
              >
                {MODE_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {tr(o.label)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button onClick={closeDialog} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveVolume}
            disabled={saving}
            sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
          >
            {tr(saving ? "Saving…" : "Save")}
          </Button>
        </DialogActions>
      </Dialog>

      <VolumeFilesDialog
        open={fileDialogOpen}
        onClose={() => setFileDialogOpen(false)}
        volumeName={fileVolumeName}
        files={fileList}
        loading={fileLoading}
        error={fileError}
      />
    </Container>
  );
}
