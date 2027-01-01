import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Paper,
  Typography,
  Box,
  Button,
  Stack,
  Chip,
  useTheme,
  Divider,
  IconButton,
  Tooltip,
  FormControlLabel,
  Checkbox,
  Alert,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import RefreshIcon from "@mui/icons-material/Refresh";
import LinkIcon from "@mui/icons-material/Launch";
import { LuCpu, LuMemoryStick } from "react-icons/lu";
import HubIcon from "@mui/icons-material/Hub";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import CancelIcon from "@mui/icons-material/Cancel";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ServicePlatformBadge from "../../service/ServicePlatformBadge.jsx";
import VolumeIcon from "../../VolumeIcon.jsx";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";

function ResourceGauge({ label, icon, percent, colorForPercent }) {
  const numeric = percent == null ? NaN : Number(percent);
  const available = Number.isFinite(numeric);
  const value = available ? Math.max(0, Math.min(100, numeric)) : 0;
  const color = available ? colorForPercent(value) : "currentColor";

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flex: "1 1 220px",
        minWidth: 0,
        px: 1,
        py: 0.65,
        borderRadius: 1.8,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "action.hover",
      }}
    >
      <Box sx={{ position: "relative", width: 88, height: 54, flexShrink: 0 }}>
        <svg viewBox="0 0 112 68" width="88" height="54" aria-hidden="true">
          <path
            d="M 10 62 A 46 46 0 0 1 102 62"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength="100"
          />
          <path
            d="M 10 62 A 46 46 0 0 1 102 62"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - value}
            style={{ transition: "stroke-dashoffset 450ms cubic-bezier(.2,.8,.2,1), stroke 250ms ease" }}
          />
        </svg>
        <Typography
          variant="subtitle2"
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: -1,
            textAlign: "center",
            fontWeight: 900,
            fontSize: 16,
            lineHeight: 1,
            letterSpacing: "-0.04em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {available ? `${value.toFixed(1)}%` : "—"}
        </Typography>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.6} alignItems="center">
          <Box sx={{ color: available ? color : "text.secondary", display: "flex", alignItems: "center" }}>{icon}</Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 800 }}>
            {label}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
          {available ? "Live utilization" : "Metrics unavailable"}
        </Typography>
      </Box>
    </Box>
  );
}

function useCopy() {
  const [copied, setCopied] = useState(null);
  const copy = useCallback(async (text, key) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(String(text));
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    } catch {
      /* ignore */
    }
  }, []);
  return { copied, copy };
}

function CopyBtn({ value, k, title, copied, onCopy }) {
  const { t } = useLocale();
  if (!value) return null;
  return (
    <Tooltip title={t(copied === k ? "Copied!" : title)}>
      <IconButton
        size="small"
        onClick={() => onCopy(value, k)}
        sx={{ p: 0.35 }}
        aria-label={t(title)}
      >
        {copied === k ? (
          <CheckIcon sx={{ fontSize: 16, color: "success.main" }} />
        ) : (
          <ContentCopyIcon sx={{ fontSize: 16 }} />
        )}
      </IconButton>
    </Tooltip>
  );
}

/** service_name = docker label, service_host = label.DEPLOYMENT_DOMAIN */
function ServiceIdentity({ service, onCopied }) {
  const { copied, copy } = useCopy();
  const handle = (v, k) => {
    copy(v, k);
    onCopied?.(k, v);
  };
  const serviceName = service?.service_name || null;
  const serviceHost = service?.service_host || null;
  if (!serviceName && !serviceHost) {
    return <Typography variant="body2" color="text.secondary" sx={{ textAlign: "left" }}>—</Typography>;
  }
  return (
    <Stack spacing={0.35} alignItems="flex-start" sx={{ minWidth: 0, width: "100%", textAlign: "left" }}>
      {serviceHost ? (
        <Stack direction="row" alignItems="flex-start" spacing={0.5} sx={{ minWidth: 0, maxWidth: "100%" }}>
          <Typography variant="body2" color="text.secondary"
            sx={{ minWidth: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 12.5, wordBreak: "break-all", textAlign: "left" }}>
            {serviceHost}
          </Typography>
          <CopyBtn value={serviceHost} k="host" title="Copy host" copied={copied} onCopy={handle} />
        </Stack>
      ) : null}
      {serviceName ? (
        <Stack direction="row" alignItems="flex-start" spacing={0.5} sx={{ minWidth: 0, maxWidth: "100%" }}>
          <Typography variant="caption" color="text.secondary" sx={{ minWidth: 0, textAlign: "left", overflowWrap: "anywhere" }}>
            Service name:{" "}
            <Box component="span" sx={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "text.primary",
              overflowWrap: "anywhere", wordBreak: "break-all", textAlign: "left" }}>
              {serviceName}
            </Box>
          </Typography>
          <CopyBtn value={serviceName} k="name" title="Copy service name" copied={copied} onCopy={handle} />
        </Stack>
      ) : null}
    </Stack>
  );
}

export default function GlobalServiceControls({
  service,
  serviceRunning,
  serviceCpu,
  serviceRam,
  serviceLoading,
  serviceBusy,
  serviceStatusLoadingManual,
  canStartService = true,
  canRebuildService = true,
  canStopService = true,
  canViewMetricsService = true,
  canForceCancelService = true,
  selectedDeploy,
  selectedDeployId,
  selectedIsDb,
  selectedPlatform,
  deployCount,
  volumeCount,
  networkName,
  rebuildLoading,
  forceCancelLoading = false,
  actions,
  onCopyFeedback,
  compact = false,
  managedByApplication = false,
  managedAppLabel = "Ready App",
  onOpenManagedApplication,
}) {
  const { t } = useLocale();
  const theme = useTheme();
  const {
    startService,
    stopService,
    rebuildService,
    forceCancelDeploy,
    checkServiceRunning,
    openServiceInNewTab,
  } = actions;

  // ---------------------------------------------------------------------
  // Force re-init toggle (DB platforms only).
  //
  // When checked, the next click on "Rebuild DB" will send
  // ?force_reinit=true to the rebuild endpoint. The backend then wipes
  // every named Docker volume bound to this DB BEFORE starting the
  // container, so the database reinitialises from scratch.
  //
  // Use case: a previous deploy failed mid-init and left corrupt data in
  // the volume (typical symptom: container starts, mysqld silently dies
  // 2 seconds after "InnoDB initialization has started", Docker
  // restart_policy kicks in every ~60s — restart loop). A normal rebuild
  // preserves the volume and keeps failing; force re-init wipes it.
  //
  // Host-bind paths (starting with "/") are NEVER wiped — only named
  // Docker volumes managed by the platform. (Enforced in db_deployer.py.)
  // ---------------------------------------------------------------------
  const [forceReinit, setForceReinit] = useState(false);

  const handleRebuildClick = () => {
    if (typeof rebuildService !== "function") return;
    rebuildService({ forceReinit });
    // Reset the toggle right after triggering so the operator doesn't
    // accidentally wipe the volume again on the next rebuild.
    setForceReinit(false);
  };

  const [stopHoldProgress, setStopHoldProgress] = useState(0);
  const stopHoldTimerRef = useRef(null);
  const stopHoldTriggeredRef = useRef(false);

  const endStopHold = useCallback(() => {
    if (stopHoldTimerRef.current != null) {
      window.clearInterval(stopHoldTimerRef.current);
      stopHoldTimerRef.current = null;
    }
    if (!stopHoldTriggeredRef.current) setStopHoldProgress(0);
  }, []);

  const beginStopHold = useCallback((event) => {
    if (stopHoldTimerRef.current != null || event?.repeat) return;
    event?.preventDefault?.();
    stopHoldTriggeredRef.current = false;
    const startedAt = Date.now();

    try {
      if (event?.pointerId != null) event.currentTarget?.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is optional on older browsers.
    }

    stopHoldTimerRef.current = window.setInterval(() => {
      const progress = Math.min(100, ((Date.now() - startedAt) / 1250) * 100);
      setStopHoldProgress(progress);

      if (progress >= 100) {
        window.clearInterval(stopHoldTimerRef.current);
        stopHoldTimerRef.current = null;
        stopHoldTriggeredRef.current = true;

        Promise.resolve(stopService?.())
          .catch(() => {})
          .finally(() => {
            setStopHoldProgress(0);
            stopHoldTriggeredRef.current = false;
          });
      }
    }, 24);
  }, [stopService]);

  useEffect(() => () => {
    if (stopHoldTimerRef.current != null) window.clearInterval(stopHoldTimerRef.current);
  }, []);

  const colorForPercent = (p) => {
    const pct = Number(p) || 0;
    if (pct >= 90) return theme.palette.error.main;
    if (pct >= 70) return theme.palette.warning.main;
    if (pct >= 40) return theme.palette.success.main;
    return theme.palette.primary.main;
  };

  const lifecycleStatus = String(service?.status || "").toLowerCase();
  const statusLabel =
    ["queued", "deploying", "stopping"].includes(lifecycleStatus)
      ? lifecycleStatus === "stopping"
        ? "Stopping"
        : lifecycleStatus
      : serviceRunning === true
      ? "Running"
      : serviceRunning === false
      ? "Stopped"
      : service?.status || "Unknown";

  const statusColor =
    ["queued", "deploying", "stopping"].includes(lifecycleStatus)
      ? "warning"
      : serviceRunning === true ||
        ["running", "success"].includes(lifecycleStatus)
      ? "success"
      : ["failed", "error"].includes(lifecycleStatus)
      ? "error"
      : "default";

  const canOpen = Boolean(service?.service_host || service?.service_name) && !selectedIsDb;
  const servicePlatformKey = String(
    selectedPlatform || service?.plan?.platform || service?.plan_detail?.platform || service?.platform || ""
  ).toLowerCase().trim();
  const servicePlatformLabel = managedByApplication
    ? managedAppLabel
    : servicePlatformKey || (selectedIsDb ? "Database" : "Unknown platform");
  const serviceTypeLabel = managedByApplication
    ? "Ready App"
    : selectedIsDb
      ? "Database"
      : "Application";

  return (
    <TranslatedTextTree>
    <Paper
      elevation={0}
      sx={{
        width: "100%",
        maxWidth: "100%",
        mx: 0,
        minWidth: 0,
        boxSizing: "border-box",
        p: compact ? { xs: 1.25, sm: 1.5 } : { xs: 1.5, sm: 1.75 },
        borderRadius: 2.5,
        mb: compact ? 1.25 : 1.5,
        border: "1px solid",
        borderColor: "divider",
        backgroundImage: (t) =>
          t.palette.mode === "dark"
            ? "linear-gradient(145deg, rgba(30,41,59,0.6), rgba(15,23,42,0.8))"
            : "linear-gradient(145deg, #ffffff, #f8fafc)",
      }}
    >
      {!compact ? (
        <Box sx={{
          display: "grid",
          gridTemplateColumns: "auto minmax(0, 1fr) auto",
          gridTemplateAreas: '"badge title status"',
          alignItems: "start",
          columnGap: 1.25,
          rowGap: 0.75,
          mb: 2,
          minWidth: 0,
          containerType: "inline-size",
          "& .service-header-badge": { gridArea: "badge" },
          "& .service-header-title": { gridArea: "title" },
          "& .service-header-status": { gridArea: "status" },
          "@container (max-width: 640px)": {
            gridTemplateColumns: "auto minmax(0, 1fr)",
            gridTemplateAreas: '"badge status" "title title"',
            columnGap: 1,
            rowGap: 0.75,
            "& .service-header-title": { mt: 0.25 },
            "& .service-header-status": { justifySelf: "end" },
          },
        }}>
          <Box className="service-header-badge" sx={{ minWidth: 0 }}>
            <ServicePlatformBadge platformKey={servicePlatformKey || servicePlatformLabel} platformLabel={servicePlatformLabel}
              typeLabel={serviceTypeLabel} isDatabase={selectedIsDb} isReadyApp={managedByApplication} />
          </Box>
          <Box className="service-header-title" sx={{ minWidth: 0, textAlign: "left", alignSelf: "center" }}>
            <ServiceIdentity service={service} onCopied={onCopyFeedback} />
          </Box>
          <Chip className="service-header-status" label={statusLabel} color={statusColor} size="medium"
            sx={{ fontWeight: 700, height: 28, flexShrink: 0 }} />
        </Box>
      ) : (
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700, mb: 1.25 }}>
          Controls
        </Typography>
      )}

      {managedByApplication ? (
        <Box
          sx={{
            mb: compact ? 1.5 : 2,
            px: { xs: 1.1, sm: 1.35 },
            py: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            borderRadius: 1.8,
            border: "1px solid",
            borderColor: (t) => t.palette.mode === "dark" ? "rgba(167,139,250,.24)" : "rgba(124,58,237,.16)",
            bgcolor: (t) => t.palette.mode === "dark" ? "rgba(124,58,237,.08)" : "rgba(124,58,237,.045)",
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
            <Box sx={{ width: 30, height: 30, borderRadius: 1.4, display: "grid", placeItems: "center", flexShrink: 0, color: "secondary.main", bgcolor: "action.hover" }}>
              <Inventory2Icon sx={{ fontSize: 17 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.1, fontWeight: 700 }}>
                Managed by
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.25, fontWeight: 850, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {managedAppLabel}
              </Typography>
            </Box>
          </Stack>
          {onOpenManagedApplication ? (
            <Button size="small" onClick={onOpenManagedApplication} endIcon={<LinkIcon sx={{ fontSize: 16 }} />} sx={{ flexShrink: 0, borderRadius: 1.5, fontWeight: 800, textTransform: "none" }}>
              Open app
            </Button>
          ) : null}
        </Box>
      ) : null}

      <Stack
        direction="row"
        spacing={{ xs: 0.75, sm: 0.9 }}
        sx={{ mb: compact ? 1.25 : 1.5, alignItems: "center" }}
        flexWrap="wrap"
        useFlexGap
      >

        <Tooltip title={t("Start service")}>
          <span>
            <IconButton
              aria-label={t("Start service")}
              onClick={() => startService()}
              disabled={managedByApplication || !service || serviceLoading || serviceBusy || !selectedDeployId || !canStartService}
              sx={{
                width: 44,
                height: 44,
                flexShrink: 0,
                borderRadius: "50%",
                color: "#fff",
                bgcolor: "success.main",
                "&:hover": { bgcolor: "success.dark" },
                "&.Mui-disabled": { bgcolor: "action.disabledBackground", color: "action.disabled" },
              }}
            >
              <PlayArrowIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Button
          variant="outlined"
          color={forceReinit ? "error" : "warning"}
          startIcon={<RefreshIcon />}
          onClick={handleRebuildClick}
          disabled={
            managedByApplication || !service || serviceLoading || serviceBusy || rebuildLoading || !selectedDeployId || !canRebuildService
          }
          fullWidth={false}
          size="small"
          sx={{ borderRadius: 1.5, fontWeight: 600, textTransform: "none", py: 0.7, flex: compact ? "1 1 42%" : "0 1 auto", minWidth: compact ? 0 : 118, fontSize: 12.5, px: 1.25 }}
        >
          {rebuildLoading
            ? "Rebuilding..."
            : selectedIsDb
              ? (forceReinit ? "Rebuild DB (wipe volume)" : "Rebuild DB")
              : "Rebuild"}
        </Button>
        {serviceBusy || forceCancelLoading ? (
          <Button
            variant="contained"
            color="error"
            startIcon={<CancelIcon />}
            onClick={() => forceCancelDeploy?.()}
            disabled={managedByApplication || !service || forceCancelLoading || !forceCancelDeploy || !canForceCancelService}
            fullWidth={false}
            size="small"
            title="Stop deploy immediately and remove intermediate containers/images"
            sx={{ borderRadius: 1.5, fontWeight: 700, textTransform: "none", py: 0.7, flex: compact ? "1 1 42%" : "0 1 auto", minWidth: compact ? 0 : 118, fontSize: 12.5, px: 1.25 }}
          >
            {forceCancelLoading ? "Cancelling..." : "Force cancel"}
          </Button>
        ) : null}
        <Tooltip title={t("Hold for 1.25 seconds to stop")}>
          <Box component="span" sx={{ display: "inline-flex" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                p: "2px",
                flexShrink: 0,
                borderRadius: "50%",
                background: `conic-gradient(${theme.palette.error.main} ${stopHoldProgress}%, ${theme.palette.action.hover} 0)`,
                transition: "background 60ms linear",
                opacity: managedByApplication || !service || serviceLoading || serviceBusy || !canStopService ? 0.45 : 1,
              }}
            >
              <IconButton
                aria-label={t("Hold to stop service")}
                onPointerDown={beginStopHold}
                onPointerUp={endStopHold}
                onPointerCancel={endStopHold}
                onKeyDown={(event) => {
                  if ((event.key === " " || event.key === "Enter") && !event.repeat) beginStopHold(event);
                }}
                onKeyUp={(event) => {
                  if (event.key === " " || event.key === "Enter") endStopHold();
                }}
                disabled={managedByApplication || !service || serviceLoading || serviceBusy || !canStopService}
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  bgcolor: "background.paper",
                  color: "error.main",
                  touchAction: "none",
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                <StopIcon />
              </IconButton>
            </Box>
          </Box>
        </Tooltip>
        <Button
          variant="outlined"
          onClick={() => checkServiceRunning(false)}
          disabled={!service || serviceStatusLoadingManual || !canViewMetricsService}
          fullWidth={false}
          size="small"
          sx={{ borderRadius: 1.5, fontWeight: 600, textTransform: "none", py: 0.7, flex: compact ? "1 1 42%" : "0 1 auto", minWidth: compact ? 0 : 118, fontSize: 12.5, px: 1.25 }}
        >
          {serviceStatusLoadingManual ? "Checking..." : "Check status"}
        </Button>
        <Button
          variant="outlined"
          onClick={openServiceInNewTab}
          disabled={!canOpen}
          startIcon={<LinkIcon />}
          fullWidth={false}
          size="small"
          title={selectedIsDb ? "DB services are not opened in browser" : undefined}
          sx={{ borderRadius: 1.5, fontWeight: 600, textTransform: "none", py: 0.7, flex: compact ? "1 1 42%" : "0 1 auto", minWidth: compact ? 0 : 118, fontSize: 12.5, px: 1.25 }}
        >
          Open
        </Button>
      </Stack>

      {/* ----------------------------------------------------------------- */}
      {/* Force re-init toggle — DB platforms only.                          */}
      {/* Shows a warning Alert explaining the destructive action, with a    */}
      {/* Checkbox the operator must tick before clicking "Rebuild DB".      */}
      {/* ----------------------------------------------------------------- */}
      {selectedIsDb && selectedDeployId ? (
        <Alert
          severity={forceReinit ? "error" : "warning"}
          icon={<WarningAmberIcon fontSize="small" />}
          sx={{
            mb: compact ? 1.5 : 2,
            borderRadius: 1.5,
            alignItems: "center",
            // Subtle pulsing border when armed to draw the eye.
            ...(forceReinit
              ? {
                  border: "1px solid",
                  borderColor: "error.main",
                  boxShadow: (t) =>
                    t.palette.mode === "dark"
                      ? "inset 0 0 0 1px rgba(244,67,54,0.42)"
                      : "inset 0 0 0 1px rgba(244,67,54,0.34)",
                }
              : {}),
          }}
          action={
            <FormControlLabel
              control={
                <Checkbox
                  checked={forceReinit}
                  onChange={(e) => setForceReinit(e.target.checked)}
                  size="small"
                  color="error"
                  disabled={rebuildLoading || serviceBusy}
                />
              }
              label={
                <Typography variant="body2" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  Force re-initialize
                </Typography>
              }
              sx={{ mr: 0, ml: 1 }}
            />
          }
        >
          <Typography variant="caption" component="div" sx={{ lineHeight: 1.45 }}>
            {forceReinit ? (
              <>
                <strong>Danger zone.</strong> The next "Rebuild DB" click will{" "}
                <strong>wipe the data volume(s)</strong> and reinitialize the
                database from scratch. <strong>All data will be lost.</strong>{" "}
                Use this only when a previous deploy failed mid-init and left
                corrupt data (typical symptom: container restart loop with
                mysqld silently dying right after "InnoDB initialization has
                started").
              </>
            ) : (
              <>
                Tick this to wipe the data volume on the next rebuild. Useful
                when the DB is stuck in a restart loop after a failed init.
                Normal rebuilds preserve data.
              </>
            )}
          </Typography>
        </Alert>
      ) : null}

      {!compact ? (
        <>
      <Stack direction="row" spacing={1} sx={{ mb: 2.5 }} flexWrap="wrap" useFlexGap>
            <Chip
              icon={<Inventory2Icon sx={{ fontSize: 16 }} />}
              label={`${t("Deploys")}: ${deployCount}`}
              size="small"
              variant="outlined"
              sx={{ borderRadius: 1.5 }}
            />
            <Chip
              icon={<VolumeIcon size={16} />}
              label={`${t("Volumes")}: ${volumeCount}`}
              size="small"
              variant="outlined"
              sx={{ borderRadius: 1.5 }}
            />
            <Chip
              icon={<HubIcon sx={{ fontSize: 16 }} />}
              label={`${t("Network")}: ${networkName}`}
              size="small"
              variant="outlined"
              sx={{ borderRadius: 1.5 }}
            />
            {selectedDeploy ? (
              <Chip
                label={`${t("Selected")}: ${selectedDeploy.name || selectedDeploy.id}`}
                size="small"
                color="success"
                sx={{ borderRadius: 1.5, fontWeight: 600 }}
              />
            ) : null}
            {selectedPlatform ? (
              <Chip
                label={`${t(selectedIsDb ? "DB" : "App")} · ${selectedPlatform}`}
                size="small"
                color={selectedIsDb ? "info" : "default"}
                variant="outlined"
                sx={{ borderRadius: 1.5 }}
              />
            ) : null}
          </Stack>

          <Divider sx={{ mb: 2 }} />
        </>
      ) : null}


      <Stack direction="row" spacing={0.85} useFlexGap flexWrap="wrap">
        <ResourceGauge
          label={t("CPU")}
          icon={<LuCpu size={16} />}
          percent={serviceCpu}
          colorForPercent={colorForPercent}
        />
        <ResourceGauge
          label={t("RAM")}
          icon={<LuMemoryStick size={16} />}
          percent={serviceRam}
          colorForPercent={colorForPercent}
        />
      </Stack>
    </Paper>
    </TranslatedTextTree>
  );
}
