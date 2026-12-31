import React, { useCallback, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Stack,
  Chip,
  IconButton,
  Tooltip,
  Collapse,
  ButtonBase,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import RocketLaunchRoundedIcon from "@mui/icons-material/RocketLaunchRounded";
import HubIcon from "@mui/icons-material/Hub";
import VolumeIcon from "../../VolumeIcon.jsx";
import ServicePlatformBadge from "../../service/ServicePlatformBadge.jsx";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";

/**
 * Compact sticky header for mobile — single source of truth for
 * service identity + counts (not repeated in sidebar / controls).
 */
export default function MobileServiceHeader({
  service,
  serviceRunning,
  selectedDeploy,
  selectedPlatform,
  selectedIsDb,
  platformKey = "",
  managedByApplication = false,
  managedAppLabel = "Ready App",
  deployCount = 0,
  volumeCount = 0,
  networkName,
  activeTabLabel,
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const host = service?.service_host || null;
  const serviceName = service?.service_name || null;
  const copyTarget = host || serviceName;

  const statusLabel =
    serviceRunning === true
      ? "Running"
      : ["queued", "deploying", "stopping"].includes(String(service?.status || ""))
      ? String(service.status)
      : serviceRunning === false
      ? "Stopped"
      : service?.status || "Unknown";

  const statusColor =
    serviceRunning === true ||
    ["running", "success"].includes(String(service?.status || ""))
      ? "success"
      : ["queued", "deploying", "stopping"].includes(String(service?.status || "").toLowerCase())
      ? "warning"
      : ["failed", "error"].includes(String(service?.status || "").toLowerCase())
      ? "error"
      : "default";

  const handleCopy = useCallback(async () => {
    if (!copyTarget) return;
    try {
      await navigator.clipboard.writeText(String(copyTarget));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* ignore */
    }
  }, [copyTarget]);

  return (
    <TranslatedTextTree>
    <Paper
      elevation={0}
      sx={{
        position: "sticky",
        top: 0,
        zIndex: (t) => t.zIndex.appBar - 1,
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        width: "100%",
        mb: 1.1,
        overflow: "hidden",
        bgcolor: (t) =>
          t.palette.mode === "dark" ? "rgba(15,23,42,0.92)" : "rgba(255,255,255,0.96)",
        backdropFilter: "blur(10px)",
      }}
    >
      <ButtonBase
        onClick={() => setExpanded((v) => !v)}
        sx={{
          display: "block",
          width: "100%",
          textAlign: "left",
          px: 1.25,
          py: 0.85,
        }}
      >
        <Stack spacing={0.65} sx={{ width: "100%", minWidth: 0 }}>
          <Stack direction="row" spacing={0.9} alignItems="center" sx={{ width: "100%", minWidth: 0 }}>
            <Box sx={{ flexShrink: 0, transform: "scale(.9)", transformOrigin: "left center", mr: -0.6 }}>
              <ServicePlatformBadge
                platformKey={platformKey || selectedPlatform || service?.plan?.platform || ""}
                platformLabel={managedByApplication ? managedAppLabel : (platformKey || selectedPlatform || service?.plan?.platform || "Unknown platform")}
                typeLabel={managedByApplication ? "Ready App" : selectedIsDb ? "Database" : "Application"}
                isDatabase={selectedIsDb}
                isReadyApp={managedByApplication}
              />
            </Box>
            <Typography variant="subtitle2" title={service?.name || "Service"}
              sx={{ flex: 1, minWidth: 0, textAlign: "left", fontWeight: 900, lineHeight: 1.2,
                letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {service?.name || "Service"}
            </Typography>
            <Chip label={statusLabel} size="small" color={statusColor}
              sx={{ height: 21, fontWeight: 800, fontSize: 10.5, flexShrink: 0 }} />
          </Stack>
          <Stack direction="row" alignItems="center" spacing={0.6} sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary"
              sx={{ minWidth: 0, flex: 1, fontFamily: "ui-monospace, Menlo, Monaco, Consolas, monospace",
                fontSize: 10.5, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.35 }}>
              {host || serviceName || "No host assigned"}
            </Typography>
            {activeTabLabel ? <Chip label={activeTabLabel} size="small" variant="outlined" color="primary"
              sx={{ height: 20, maxWidth: 84, fontSize: 10, fontWeight: 700, flexShrink: 0, "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis", px: 0.8 } }} /> : null}
            {copyTarget ? (
              <Tooltip title={copied ? "Copied" : "Copy host"}>
                <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleCopy(); }}
                  sx={{ p: 0.35, flexShrink: 0 }} aria-label="Copy service host">
                  {copied ? <CheckIcon sx={{ fontSize: 16, color: "success.main" }} /> : <ContentCopyIcon sx={{ fontSize: 16 }} />}
                </IconButton>
              </Tooltip>
            ) : null}
            {expanded ? <ExpandLessIcon sx={{ color: "text.secondary", fontSize: 20, flexShrink: 0 }} /> : <ExpandMoreIcon sx={{ color: "text.secondary", fontSize: 20, flexShrink: 0 }} />}
          </Stack>
        </Stack>
      </ButtonBase>

      <Collapse in={expanded}>
        <Box sx={{ px: 1.5, pb: 1.5, pt: 0 }}>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
            <Chip
              icon={<RocketLaunchRoundedIcon sx={{ fontSize: "14px !important" }} />}
              label={`${deployCount}`}
              size="small"
              variant="outlined"
              sx={{ height: 24, fontWeight: 600 }}
            />
            <Chip
              icon={<VolumeIcon size={14} />}
              label={`${volumeCount}`}
              size="small"
              variant="outlined"
              sx={{ height: 24, fontWeight: 600 }}
            />
            <Chip
              icon={<HubIcon sx={{ fontSize: "14px !important" }} />}
              label={networkName && networkName !== "—" ? networkName : "No net"}
              size="small"
              variant="outlined"
              sx={{ height: 24, maxWidth: 140 }}
            />
            {selectedPlatform ? (
              <Chip
                label={`${selectedIsDb ? "DB" : "App"} · ${selectedPlatform}`}
                size="small"
                color={selectedIsDb ? "info" : "default"}
                variant="outlined"
                sx={{ height: 24 }}
              />
            ) : null}
            {selectedDeploy ? (
              <Chip
                label={`Sel: ${selectedDeploy.name || selectedDeploy.id}`}
                size="small"
                color="success"
                sx={{ height: 24, fontWeight: 600, maxWidth: 160 }}
              />
            ) : null}
          </Stack>
          {serviceName && host && serviceName !== host ? (
            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: "monospace" }}>
              docker: {serviceName}
            </Typography>
          ) : null}
        </Box>
      </Collapse>
    </Paper>
    </TranslatedTextTree>
  );
}
