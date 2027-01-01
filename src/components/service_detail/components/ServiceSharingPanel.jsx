import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { alpha } from "@mui/material/styles";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import apiRequest from "../../customHooks/apiRequest";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";
import ShareServiceDialog, {
  RULE_LABELS,
} from "../../service/services/ShareServiceDialog";
import {
  SHARE_LIST_URL,
  shareDetailUrl,
} from "../../service/services/helpers";

const SHARES_URL = SHARE_LIST_URL;

const ELEVATED_RULES = new Set([
  "can_view_db_credentials",
  "can_shell_advanced",
  "can_shell_replace",
  "can_purge",
  "can_deploy_edit_others",
  "can_deploy_remove_others",
  "can_change_config",
]);

function recipientDetails(share) {
  if (share?.group_id != null) {
    return {
      label: share.group_title || `Group ${share.group_id}`,
      kind: "group",
      subtitle: "Messenger group",
    };
  }
  return {
    label: share?.target_username || `User ${share?.target_user_id || ""}`.trim(),
    kind: "user",
    subtitle: "Direct access",
  };
}

function getExpiryState(expiresAt) {
  if (!expiresAt) return { label: "No expiry", color: "default" };
  const timestamp = new Date(expiresAt).getTime();
  if (!Number.isFinite(timestamp)) return { label: "Expiry date unknown", color: "default" };
  const remaining = timestamp - Date.now();
  if (remaining <= 0) return { label: "Expired", color: "error" };
  if (remaining <= 7 * 24 * 60 * 60 * 1000) return { label: "Expires soon", color: "warning" };
  return {
    label: `Until ${new Date(timestamp).toLocaleDateString()}`,
    color: "default",
  };
}

function describePermissions(rules = {}) {
  return Object.entries(rules)
    .filter(([key, enabled]) => key !== "daily_deploy_limit" && Boolean(enabled))
    .map(([key]) => RULE_LABELS[key] || key.replace(/^can_/, "").replaceAll("_", " "));
}

function ShareSummaryCard({ share, onEdit, onRemove, removing }) {
  const recipient = recipientDetails(share);
  const permissionLabels = describePermissions(share.rules);
  const enabledCount = permissionLabels.length;
  const expiry = getExpiryState(share.expires_at);
  const elevated = Object.entries(share.rules || {}).some(
    ([key, enabled]) => ELEVATED_RULES.has(key) && Boolean(enabled)
  );
  const isExpired = expiry.label === "Expired";

  return (
    <TranslatedTextTree>
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.1, sm: 1.3 },
        borderRadius: 2.5,
        borderColor: "divider",
        opacity: isExpired ? 0.82 : 1,
        isolation: "isolate",
        backgroundClip: "padding-box",
        transition: "border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease",
        "&:hover": {
          borderColor: "primary.main",
          bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.055 : 0.025),
          boxShadow: (theme) => `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.16)}, inset 0 1px 0 rgba(255,255,255,0.08)`,
        },
      }}
    >
      <Stack spacing={1}>
        <Stack direction="row" alignItems="flex-start" spacing={1.25}>
          <Avatar
            variant="rounded"
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              bgcolor: recipient.kind === "group" ? "secondary.100" : "primary.100",
              color: recipient.kind === "group" ? "secondary.dark" : "primary.dark",
              flexShrink: 0,
            }}
          >
            {recipient.kind === "group" ? <GroupOutlinedIcon /> : <PersonOutlineRoundedIcon />}
          </Avatar>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
              <Typography variant="subtitle1" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                {recipient.label}
              </Typography>
              <Chip size="small" variant="outlined" label={recipient.kind === "group" ? "Group" : "User"} />
              {share.preset ? (
                <Chip size="small" color="primary" variant="outlined" label={share.preset} />
              ) : null}
              {elevated ? (
                <Chip
                  size="small"
                  color="warning"
                  icon={<ShieldOutlinedIcon />}
                  label="Elevated access"
                />
              ) : null}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {recipient.subtitle}
              {share.note ? ` · ${share.note}` : ""}
            </Typography>
          </Box>

          <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0, mt: -0.5, mr: -0.5 }}>
            <Tooltip title="Edit access and rules">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Edit share for ${recipient.label}`}
                  onClick={() => onEdit(share)}
                  disabled={removing}
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Remove access">
              <span>
                <IconButton
                  size="small"
                  color="error"
                  aria-label={`Remove share for ${recipient.label}`}
                  onClick={() => onRemove(share)}
                  disabled={removing}
                >
                  {removing ? <CircularProgress size={18} /> : <DeleteOutlineRoundedIcon fontSize="small" />}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        <Divider />

        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <ShieldOutlinedIcon fontSize="small" color="action" />
            <Typography variant="body2" fontWeight={700}>
              {enabledCount} permission{enabledCount === 1 ? "" : "s"} enabled
            </Typography>
            <Typography variant="caption" color="text.secondary">
              · {Number(share.rules?.daily_deploy_limit ?? 0)} deploys/day
            </Typography>
          </Stack>
          <Chip
            size="small"
            icon={<AccessTimeRoundedIcon />}
            label={expiry.label}
            color={expiry.color}
            variant={expiry.color === "default" ? "outlined" : "filled"}
          />
        </Stack>

        {permissionLabels.length ? (
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.75}>
            {permissionLabels.slice(0, 4).map((label) => (
              <Chip key={label} size="small" variant="outlined" label={label} />
            ))}
            {permissionLabels.length > 4 ? (
              <Chip
                size="small"
                variant="outlined"
                label={`+${permissionLabels.length - 4} more`}
              />
            ) : null}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No actions enabled. The recipient may not be able to use this service.
          </Typography>
        )}
      </Stack>
    </Paper>
    </TranslatedTextTree>
  );
}

export default function ServiceSharingPanel({ service }) {
  const { t } = useLocale();
  const serviceId = service?.id ?? service?.pk;
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingShare, setEditingShare] = useState(null);
  const [shareToRemove, setShareToRemove] = useState(null);
  const [removingId, setRemovingId] = useState("");
  const [requestVersion, setRequestVersion] = useState(0);

  // Synchronous guards prevent two clicks from issuing duplicate DELETEs.
  // Request sequencing prevents an older list response from restoring a
  // share that has already been removed.
  const removingRef = useRef("");
  const loadRequestRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadRequestRef.current += 1;
    };
  }, []);

  const loadShares = useCallback(async ({ silent = false } = {}) => {
    const requestId = ++loadRequestRef.current;
    if (!serviceId) {
      if (mountedRef.current) {
        setShares([]);
        setLoading(false);
      }
      return [];
    }
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const response = await apiRequest({
        method: "GET",
        url: SHARES_URL,
        params: { scope: "created" },
      });
      if (!mountedRef.current || requestId !== loadRequestRef.current) return;
      const body = response?.data || {};
      const rows = Array.isArray(body.shares)
        ? body.shares
        : Array.isArray(body.results)
          ? body.results
          : [];
      const filteredRows = rows.filter((share) => {
        const shareServiceId = share.service_id ?? share.service?.id ?? share.service?.pk;
        return String(shareServiceId) === String(serviceId) && share.is_active !== false;
      });
      setShares(filteredRows);
      return filteredRows;
    } catch (err) {
      if (!mountedRef.current || requestId !== loadRequestRef.current) return;
      const detail = err?.response?.data?.detail || err?.message;
      setError(t(detail || "Could not load sharing settings for this service."));
      return null;
    } finally {
      if (mountedRef.current && requestId === loadRequestRef.current && !silent) {
        setLoading(false);
      }
    }
  }, [serviceId, t]);

  useEffect(() => {
    loadShares();
  }, [loadShares, requestVersion]);

  const visibleShares = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return shares;
    return shares.filter((share) => {
      const recipient = recipientDetails(share);
      return [recipient.label, recipient.subtitle, share.note, share.preset]
        .some((value) => String(value || "").toLowerCase().includes(needle));
    });
  }, [query, shares]);

  const groupCount = shares.filter((share) => share.group_id != null).length;
  const userCount = shares.length - groupCount;
  const expiringCount = shares.filter((share) => {
    if (!share.expires_at) return false;
    const expiresAt = new Date(share.expires_at).getTime();
    return Number.isFinite(expiresAt) && expiresAt > Date.now() &&
      expiresAt - Date.now() <= 7 * 24 * 60 * 60 * 1000;
  }).length;

  const openCreateDialog = () => {
    setEditingShare(null);
    setDialogOpen(true);
  };

  const openEditDialog = (share) => {
    setEditingShare(share);
    setDialogOpen(true);
  };

  const closeShareDialog = () => {
    setDialogOpen(false);
    setEditingShare(null);
  };

  const openRemoveDialog = useCallback((share) => {
    if (removingRef.current) return;
    setError("");
    setNotice(null);
    setShareToRemove(share);
  }, []);

  const confirmRemoveShare = async () => {
    const share = shareToRemove;
    const shareId = String(share?.id || "");
    if (!shareId || removingRef.current) return;

    removingRef.current = shareId;
    // Invalidate an in-flight list request before changing the local state.
    loadRequestRef.current += 1;
    setLoading(false);
    setRemovingId(shareId);
    setError("");
    setNotice(null);
    try {
      await apiRequest({ method: "DELETE", url: shareDetailUrl(shareId) });

      // Close the confirmation immediately and update the visible list before
      // revalidating it from the server.
      setShares((previous) =>
        previous.filter((item) => String(item.id) !== shareId)
      );
      setShareToRemove((current) =>
        String(current?.id || "") === shareId ? null : current
      );
      setNotice({
        severity: "success",
        message: `Access removed for ${recipientDetails(share).label}.`,
      });
      await loadShares({ silent: true });
    } catch (err) {
      // A proxy/transport error can arrive after the server committed the
      // deactivation. Reconcile before showing a failure or leaving the dialog
      // open so the UI reflects the authoritative server state.
      const refreshed = await loadShares({ silent: true });
      if (Array.isArray(refreshed) && !refreshed.some((item) => String(item.id) === shareId)) {
        setShareToRemove((current) =>
          String(current?.id || "") === shareId ? null : current
        );
        setNotice({
          severity: "success",
          message: `Access removed for ${recipientDetails(share).label}.`,
        });
      } else {
        setError(t(err?.response?.data?.detail || err?.message || "Could not remove this share."));
      }
    } finally {
      removingRef.current = "";
      setRemovingId("");
    }
  };

  return (
    <TranslatedTextTree>
    <Stack spacing={1.2} sx={{ minWidth: 0, pb: 1 }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.25, sm: 1.5 },
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 3,
          backgroundImage: (theme) =>
            theme.palette.mode === "dark"
              ? "linear-gradient(135deg, rgba(30,41,59,0.75), rgba(15,23,42,0.45))"
              : "linear-gradient(135deg, #ffffff, #f8fafc)",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.1}
          alignItems={{ xs: "stretch", sm: "center" }}
          justifyContent="space-between"
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar
              variant="rounded"
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: "primary.main",
                color: "primary.contrastText",
              }}
            >
              <ShareOutlinedIcon />
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" fontWeight={850}>
                Sharing & access
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Manage who can access {service?.name || "this service"} and which actions they can perform.
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} justifyContent="flex-start" flexShrink={0}>
            <Tooltip title="Refresh shares">
              <span>
                <IconButton
                  aria-label="Refresh shares"
                  onClick={() => setRequestVersion((version) => version + 1)}
                  disabled={loading}
                  sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2 }}
                >
                  {loading ? <CircularProgress size={19} /> : <RefreshRoundedIcon />}
                </IconButton>
              </span>
            </Tooltip>
            <Button
              variant="contained"
              disableElevation
              startIcon={<AddRoundedIcon />}
              onClick={openCreateDialog}
              disabled={!serviceId}
              sx={{ borderRadius: 2, textTransform: "none", fontWeight: 750 }}
            >
              Add share
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => setRequestVersion((version) => version + 1)}>
              Retry
            </Button>
          }
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      ) : null}

      {notice ? (
        <Alert severity={notice.severity} onClose={() => setNotice(null)}>
          {notice.message}
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
          gap: 1.25,
        }}
      >
        {[
          { label: "Active shares", value: shares.length, icon: <ShareOutlinedIcon /> },
          { label: "Groups", value: groupCount, icon: <GroupOutlinedIcon /> },
          { label: "People", value: userCount, icon: <PersonOutlineRoundedIcon /> },
          { label: "Expiring in 7 days", value: expiringCount, icon: <AccessTimeRoundedIcon /> },
        ].map((stat) => (
          <Paper
            key={stat.label}
            variant="outlined"
            sx={{ p: 1.05, borderRadius: 2, borderColor: "divider", minWidth: 0 }}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box sx={{ color: "text.secondary", display: "flex" }}>{stat.icon}</Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" fontWeight={850} lineHeight={1.15}>
                  {loading ? "—" : stat.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                  {stat.label}
                </Typography>
              </Box>
            </Stack>
          </Paper>
        ))}
      </Box>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        spacing={1}
      >
        <Box>
          <Typography variant="h6" fontWeight={850}>
            Who has access?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Each share has its own permission rules, optional expiry, and recipient scope.
          </Typography>
        </Box>
        <TextField
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search people, groups, notes…"
          aria-label="Search shares"
          sx={{ width: { xs: "100%", sm: 300 }, maxWidth: "100%" }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </Stack>

      {loading && !shares.length ? (
        <Stack spacing={1.25}>
          <Skeleton variant="rounded" height={136} />
          <Skeleton variant="rounded" height={136} />
        </Stack>
      ) : !error && visibleShares.length ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", xl: "repeat(2, minmax(0, 1fr))" },
            gap: 1,
            alignItems: "start",
            minWidth: 0,
          }}
        >
          {visibleShares.map((share) => (
            <ShareSummaryCard
              key={share.id}
              share={share}
              onEdit={openEditDialog}
              onRemove={openRemoveDialog}
              removing={removingId === String(share.id)}
            />
          ))}
        </Box>
      ) : !error ? (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 3, sm: 5 },
            borderRadius: 3,
            borderStyle: "dashed",
            textAlign: "center",
          }}
        >
          <Avatar
            sx={{ mx: "auto", mb: 1.5, bgcolor: "action.hover", color: "text.secondary", width: 54, height: 54 }}
          >
            <ShareOutlinedIcon />
          </Avatar>
          <Typography variant="h6" fontWeight={800}>
            {query ? "No matching shares" : "This service is private"}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 440, mx: "auto", mt: 0.75 }}>
            {query
              ? "Try a different search term, or clear the search to see all recipients."
              : "Add a person or messenger group, then choose exactly which service actions they can use."}
          </Typography>
          {!query ? (
            <Button
              variant="contained"
              disableElevation
              startIcon={<AddRoundedIcon />}
              onClick={openCreateDialog}
              sx={{ mt: 2, borderRadius: 2, textTransform: "none" }}
            >
              Create first share
            </Button>
          ) : null}
        </Paper>
      ) : null}

      <ShareServiceDialog
        open={dialogOpen}
        onClose={closeShareDialog}
        service={service}
        existingShare={editingShare}
        onDone={() => {
          setNotice({
            severity: "success",
            message: editingShare ? "Share and permission rules updated." : "Share created successfully.",
          });
          setRequestVersion((version) => version + 1);
        }}
      />

      <Dialog
        open={Boolean(shareToRemove)}
        onClose={() => (removingRef.current ? null : setShareToRemove(null))}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Remove service access?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {shareToRemove
              ? `This will revoke access for ${recipientDetails(shareToRemove).label}. They will no longer be able to use this share.`
              : "This will revoke access for the selected recipient."}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setShareToRemove(null)} disabled={Boolean(removingId)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disableElevation
            onClick={confirmRemoveShare}
            disabled={Boolean(removingId)}
            startIcon={removingId ? <CircularProgress size={16} color="inherit" /> : <DeleteOutlineRoundedIcon />}
          >
            {removingId ? "Removing…" : "Remove access"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
    </TranslatedTextTree>
  );
}
