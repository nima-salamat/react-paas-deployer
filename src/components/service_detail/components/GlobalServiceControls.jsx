import React, { useState } from "react";
import {
  Paper,
  Typography,
  Box,
  Button,
  Stack,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  Collapse,
  CircularProgress,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import RefreshIcon from "@mui/icons-material/Refresh";
import LinkIcon from "@mui/icons-material/Launch";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CancelIcon from "@mui/icons-material/Cancel";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";

export default function GlobalServiceControls({
  service,
  serviceRunning,
  serviceLoading,
  serviceBusy,
  serviceStatusLoadingManual,
  canStartService = true,
  canRebuildService = true,
  canStopService = true,
  canViewMetricsService = true,
  canForceCancelService = true,
  selectedDeployId,
  selectedIsDb,
  rebuildLoading,
  forceCancelLoading = false,
  actions,
  compact = false,
  showStatus = true,
  showDangerOptions = true,
  managedByApplication = false,
  onOpenManagedApplication,
}) {
  const { t } = useLocale();
  const {
    startService,
    stopService,
    rebuildService,
    forceCancelDeploy,
    checkServiceRunning,
    openServiceInNewTab,
  } = actions || {};

  // The data-volume wipe is deliberately a two-step action: first expose the
  // warning, then explicitly arm it. It is consumed by exactly one rebuild.
  const [forceReinit, setForceReinit] = useState(false);
  const [showForceReinitDetails, setShowForceReinitDetails] = useState(false);

  const handleRebuildClick = () => {
    if (typeof rebuildService !== "function") return;
    rebuildService({ forceReinit });
    setForceReinit(false);
    setShowForceReinitDetails(false);
  };

  const lifecycleStatus = String(service?.status || "").toLowerCase();
  const isTransitioning = ["queued", "deploying", "stopping"].includes(lifecycleStatus);
  const isFailed = ["failed", "error"].includes(lifecycleStatus);
  const statusLabel = isTransitioning
    ? lifecycleStatus === "stopping"
      ? "Stopping"
      : lifecycleStatus === "queued"
        ? "Queued"
        : "Deploying"
    : isFailed
      ? "Failed"
      : serviceRunning === true || ["running", "success"].includes(lifecycleStatus)
        ? "Running"
        : serviceRunning === false
          ? "Stopped"
          : service?.status || "Unknown";
  const statusColor = isTransitioning
    ? "warning"
    : isFailed
      ? "error"
      : serviceRunning === true || ["running", "success"].includes(lifecycleStatus)
        ? "success"
        : "default";

  const canOpen = Boolean(service?.service_host || service?.service_name) && !selectedIsDb;
  const actionButtonSx = {
    minWidth: compact ? 0 : 96,
    flex: compact ? "1 1 28%" : "0 1 auto",
    borderRadius: 1.5,
    fontWeight: 750,
    fontSize: 12.5,
    textTransform: "none",
    py: 0.65,
    px: 1.15,
    whiteSpace: "nowrap",
  };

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
          p: compact ? { xs: 1.1, sm: 1.35 } : { xs: 1.25, sm: 1.5 },
          borderRadius: 2.5,
          mb: compact ? 1 : 1.25,
          border: "1px solid",
          borderColor: "divider",
          backgroundImage: (theme) =>
            theme.palette.mode === "dark"
              ? "linear-gradient(145deg, rgba(30,41,59,0.6), rgba(15,23,42,0.8))"
              : "linear-gradient(145deg, #ffffff, #f8fafc)",
          boxShadow: forceReinit
            ? "inset 0 0 0 1px rgba(244,67,54,0.34)"
            : undefined,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={1}
          sx={{ mb: 0.9, minWidth: 0 }}
        >
{showStatus ? (
            <Stack direction="row" spacing={0.9} alignItems="center" sx={{ minWidth: 0 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 750, whiteSpace: "nowrap" }}
              >
                Service status
              </Typography>
              <Chip
                className="service-header-status"
                label={statusLabel}
                color={statusColor}
                size="small"
                sx={{ height: 23, fontWeight: 750, flexShrink: 0 }}
              />
            </Stack>
          ) : <Box sx={{ flex: 1 }} />}
          <Stack direction="row" spacing={0.25} alignItems="center" flexShrink={0}>
            {canOpen ? (
              <Tooltip title={t("Open")}>
                <span>
                  <IconButton
                    size="small"
                    onClick={openServiceInNewTab}
                    disabled={!openServiceInNewTab}
                    aria-label={t("Open")}
                  >
                    <LinkIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            <Tooltip title={t("Check status")}>
              <span>
                <IconButton
                  size="small"
                  onClick={() => checkServiceRunning?.(false)}
                  disabled={!service || serviceStatusLoadingManual || !canViewMetricsService}
                  aria-label={t("Check status")}
                >
                  {serviceStatusLoadingManual ? (
                    <CircularProgress size={17} />
                  ) : (
                    <RefreshIcon fontSize="small" />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
          {managedByApplication ? (
            onOpenManagedApplication ? (
              <Button
                size="small"
                variant="contained"
                startIcon={<LinkIcon />}
                onClick={onOpenManagedApplication}
                sx={actionButtonSx}
              >
                Open app
              </Button>
            ) : null
          ) : (
            <>
              <Button
                variant="contained"
                color="success"
                startIcon={<PlayArrowIcon />}
                onClick={() => startService?.()}
                disabled={!service || serviceLoading || serviceBusy || !selectedDeployId || !canStartService || !startService}
                size="small"
                sx={actionButtonSx}
              >
                Start
              </Button>
              <Button
                variant="outlined"
                color={forceReinit ? "error" : "warning"}
                startIcon={<RefreshIcon />}
                onClick={handleRebuildClick}
                disabled={!service || serviceLoading || serviceBusy || rebuildLoading || !selectedDeployId || !canRebuildService || !rebuildService}
                size="small"
                sx={actionButtonSx}
              >
                {rebuildLoading
                  ? "Rebuilding..."
                  : selectedIsDb
                    ? (forceReinit ? "Rebuild DB (wipe volume)" : "Rebuild DB")
                    : "Rebuild"}
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<StopIcon />}
                onClick={stopService}
                disabled={!service || serviceLoading || serviceBusy || !canStopService || !stopService}
                size="small"
                sx={actionButtonSx}
              >
                Stop
              </Button>
            </>
          )}
          {serviceBusy || forceCancelLoading ? (
            <Button
              variant="contained"
              color="error"
              startIcon={<CancelIcon />}
              onClick={() => forceCancelDeploy?.()}
              disabled={!service || forceCancelLoading || !forceCancelDeploy || !canForceCancelService}
              size="small"
              title="Stop deploy immediately and remove intermediate containers/images"
              sx={actionButtonSx}
            >
              {forceCancelLoading ? "Cancelling..." : "Force cancel"}
            </Button>
          ) : null}
        </Stack>

        {selectedIsDb && selectedDeployId && !managedByApplication ? (
          <Box sx={{ mt: 0.85 }}>
            {showDangerOptions ? (
              <>
            <Button
              size="small"
              color={forceReinit ? "error" : "warning"}
              variant={forceReinit ? "contained" : "text"}
              startIcon={<WarningAmberIcon fontSize="small" />}
              endIcon={showForceReinitDetails ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setShowForceReinitDetails((open) => !open)}
              aria-expanded={showForceReinitDetails}
              disabled={rebuildLoading}
              sx={{
                minHeight: 30,
                px: 0.8,
                textTransform: "none",
                fontWeight: 750,
                fontSize: 12,
                borderRadius: 1.5,
              }}
            >
              {forceReinit ? "Volume wipe armed" : "Advanced database rebuild"}
            </Button>
            <Collapse in={showForceReinitDetails} unmountOnExit>
              <Alert
                severity={forceReinit ? "error" : "warning"}
                icon={<WarningAmberIcon fontSize="small" />}
                sx={{
                  mt: 0.8,
                  borderRadius: 1.6,
                  alignItems: "flex-start",
                  ...(forceReinit
                    ? {
                        border: "1px solid",
                        borderColor: "error.main",
                        boxShadow: (theme) =>
                          theme.palette.mode === "dark"
                            ? "inset 0 0 0 1px rgba(244,67,54,0.42)"
                            : "inset 0 0 0 1px rgba(244,67,54,0.34)",
                      }
                    : {}),
                }}
              >
                <Typography variant="body2" sx={{ lineHeight: 1.55 }}>
                  {forceReinit ? (
                    <>
                      <strong>{t("Danger zone.")}</strong>{" "}
                      {t('The next "Rebuild DB" click will')}{" "}
                      <strong>{t("wipe the data volume(s)")}</strong>{" "}
                      {t("and reinitialize the database from scratch.")}{" "}
                      <strong>{t("All data will be lost.")}</strong>
                    </>
                  ) : (
                    t("Tick this to wipe the data volume on the next rebuild. Useful when the DB is stuck in a restart loop after a failed init. Normal rebuilds preserve data.")
                  )}
                </Typography>
                <Stack direction="row" spacing={0.8} useFlexGap flexWrap="wrap" sx={{ mt: 1.1 }}>
                  <Button
                    size="small"
                    color="error"
                    variant={forceReinit ? "outlined" : "contained"}
                    disabled={rebuildLoading}
                    onClick={() => {
                      setForceReinit((armed) => !armed);
                      setShowForceReinitDetails(false);
                    }}
                    sx={{ borderRadius: 1.4, fontWeight: 800, textTransform: "none" }}
                  >
                    {forceReinit ? "Disarm volume wipe" : "Arm volume wipe"}
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setShowForceReinitDetails(false)}
                    sx={{ borderRadius: 1.4, textTransform: "none" }}
                  >
                    Close
                  </Button>
                </Stack>
              </Alert>
            </Collapse>
              </>
            ) : forceReinit ? (
              <Chip size="small" color="error" icon={<WarningAmberIcon />} label="Volume wipe armed" />
            ) : null}
          </Box>
        ) : null}
      </Paper>
    </TranslatedTextTree>
  );
}
