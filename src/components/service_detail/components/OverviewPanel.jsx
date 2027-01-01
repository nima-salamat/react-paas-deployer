import React, { useState, useEffect, useCallback } from "react";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useNavigate } from "react-router-dom";
import {
  Paper, Typography, Box, Stack, Divider, Chip, IconButton, Tooltip,
  InputAdornment, TextField, CircularProgress, Alert, Collapse, Button, useTheme,
} from "@mui/material";
import {
  Visibility, VisibilityOff, ContentCopy, Refresh as RefreshIcon,
  VpnKey as VpnKeyIcon, Terminal as TerminalIcon,
} from "@mui/icons-material";
import { formatDate, parseDeployConfig, isDbPlatform, buildConnectionString, buildConnectionHints } from "../utils";
import { DEPLOY_BASE } from "../constants";
import apiRequest from "../../customHooks/apiRequest";
import { getApiErrorMessage } from "../errorUtils";
import DnsIcon from "@mui/icons-material/Dns";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import HubIcon from "@mui/icons-material/Hub";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import { LuCpu, LuDatabase, LuHardDrive, LuMemoryStick } from "react-icons/lu";
import VolumeIcon from "../../VolumeIcon.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";


function ResourceMetric({ icon, label, value, unit }) {
  const { t } = useLocale();
  return (
    <Box sx={{ flex: "1 1 170px", minWidth: 0, p: 1.3, borderRadius: 2, border: "1px solid", borderColor: "divider", bgcolor: "action.hover" }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Box sx={{ width: 32, height: 32, display: "grid", placeItems: "center", borderRadius: 1.5, bgcolor: "background.paper", color: "primary.main", border: "1px solid", borderColor: "divider" }}>{icon}</Box>
        <Box sx={{ minWidth: 0 }}><Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{t(label)}</Typography><Typography variant="body1" sx={{ fontWeight: 850 }}>{value == null ? "—" : value + " " + unit}</Typography></Box>
      </Stack>
    </Box>
  );
}

function ResourceGauge({ label, value, icon }) {
  const { t } = useLocale();
  const theme = useTheme();
  const hasValue = value !== null && value !== undefined && Number.isFinite(Number(value));
  const percent = hasValue ? Math.min(100, Math.max(0, Number(value))) : 0;
  const color = percent >= 90
    ? theme.palette.error.main
    : percent >= 70
      ? theme.palette.warning.main
      : percent >= 40
        ? theme.palette.success.main
        : theme.palette.primary.main;
  const radius = 43;
  const circumference = 2 * Math.PI * radius;

  return (
    <Paper
      elevation={0}
      sx={{
        width: "100%",
        minWidth: 0,
        p: { xs: 1.25, sm: 1.6 },
        borderRadius: 2.25,
        border: "1px solid",
        borderColor: "divider",
        backgroundImage: (theme) => theme.palette.mode === "dark"
          ? "linear-gradient(145deg, rgba(30,41,59,0.42), rgba(15,23,42,0.62))"
          : "linear-gradient(145deg, rgba(255,255,255,0.92), rgba(248,250,252,0.86))",
      }}
    >
      <Stack alignItems="center" spacing={0.8}>
        <Stack direction="row" alignItems="center" spacing={0.8}>
          <Box sx={{ color: "primary.main", display: "grid", placeItems: "center" }}>{icon}</Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{t(label)}</Typography>
        </Stack>
        <Box
          role="meter"
          aria-label={t(label)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={hasValue ? Math.round(percent) : undefined}
          aria-valuetext={hasValue ? Math.round(percent) + "%" : t("Waiting for metrics")}
          sx={{ position: "relative", width: "min(138px, 100%)", aspectRatio: "1 / 1", flexShrink: 0 }}
        >
          <svg
            viewBox="0 0 120 120"
            width="100%"
            height="100%"
            aria-hidden="true"
            style={{ display: "block", overflow: "visible" }}
          >
            {Array.from({ length: 40 }, (_, index) => {
              const angle = (index * 9 - 90) * Math.PI / 180;
              const major = index % 5 === 0;
              const innerRadius = major ? 50 : 52.5;
              const outerRadius = 57;
              return (
                <line
                  key={index}
                  x1={60 + Math.cos(angle) * innerRadius}
                  y1={60 + Math.sin(angle) * innerRadius}
                  x2={60 + Math.cos(angle) * outerRadius}
                  y2={60 + Math.sin(angle) * outerRadius}
                  stroke={theme.palette.text.disabled}
                  strokeWidth={major ? 1.7 : 1}
                  strokeLinecap="round"
                  opacity={major ? 0.75 : 0.38}
                />
              );
            })}
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={theme.palette.action.disabledBackground}
              strokeWidth="7"
            />
            {hasValue ? (
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - percent / 100)}
                transform="rotate(-90 60 60)"
                style={{ transition: "stroke-dashoffset 500ms ease, stroke 250ms ease" }}
              />
            ) : null}
            <circle
              cx="60"
              cy="60"
              r="33.5"
              fill={theme.palette.background.paper}
              stroke={theme.palette.divider}
              strokeWidth="0.8"
            />
          </svg>
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              pt: 0.25,
              pointerEvents: "none",
            }}
          >
            <Typography
              variant="h4"
              sx={{
                fontWeight: 900,
                letterSpacing: "-0.055em",
                lineHeight: 1,
                fontVariantNumeric: "tabular-nums",
                color: hasValue ? "text.primary" : "text.disabled",
              }}
            >
              {hasValue ? Math.round(percent) + "%" : "—"}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.55, fontWeight: 700 }}>
              {hasValue ? t("Live usage") : t("Waiting for metrics")}
            </Typography>
          </Box>
        </Box>
      </Stack>
    </Paper>
  );
}

function AttachedVolumes({ volumes }) {
  const { t } = useLocale();
  if (!Array.isArray(volumes) || !volumes.length) return <Typography variant="body2" color="text.secondary">{t("No volumes attached to this service.")}</Typography>;
  return <Stack spacing={0.8}>{volumes.slice(0, 6).map((v) => <Box key={v.id ?? v.pk ?? v.name} sx={{ p: 1, border: "1px solid", borderColor: "divider", borderRadius: 1.7 }}>
    <Stack direction="row" spacing={1} alignItems="center"><VolumeIcon size={18} /><Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 750, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name || "Unnamed volume"}</Typography>
      <Typography variant="caption" color="text.secondary">{v.size_mb != null ? v.size_mb + " MB" : t("Size unavailable")} · {v.bind || v.default_bind || t("Mount path unavailable")}</Typography>
    </Box><Chip size="small" label={String(v.mode || v.default_mode || "rw").toLowerCase()} color={String(v.mode || v.default_mode || "rw").toLowerCase() === "ro" ? "warning" : "success"} variant="outlined" sx={{ height: 22, fontWeight: 700 }}/></Stack>
  </Box>)}{volumes.length > 6 && <Typography variant="caption" color="text.secondary">{t("Showing 6 of")} {volumes.length} {t("volumes")}.</Typography>}</Stack>;
}
function InfoRow({ label, value }) {
  const { t } = useLocale();
  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: 2,
        py: 0.75,
      }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, flexShrink: 0 }}>
        {label}
      </Typography>
      <Box
        component="div"
        sx={{
          fontWeight: 600,
          textAlign: "right",
          wordBreak: "break-word",
          fontSize: "0.875rem",
          lineHeight: 1.43,
        }}
      >
        {value ?? "—"}
      </Box>
    </Box>
  );
}

function SectionCard({ icon, title, children }) {
  const { t } = useLocale();
  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, sm: 2.5 },
        borderRadius: 2.5,
        border: "1px solid",
        borderColor: "divider",
        backgroundImage: (t) =>
          t.palette.mode === "dark"
            ? "linear-gradient(145deg, rgba(30,41,59,0.4), rgba(15,23,42,0.6))"
            : "linear-gradient(145deg, #ffffff, #f8fafc)",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.75 }}>
        {icon}
        <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.01em" }}>
          {t(title)}
        </Typography>
      </Box>
      <Divider sx={{ mb: 1.5 }} />
      {children}
    </Paper>
  );
}

// ---------------------------------------------------------------------------
// Credential row — masked by default, eye toggle to reveal, copy button.
// ---------------------------------------------------------------------------
function CredentialRow({ label, value, mono = false, sensitive = false, tooltip = "" }) {
  const { t } = useLocale();
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (value == null) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard not available (e.g. insecure origin) — silently fail
    }
  }, [value]);

  const displayValue = value == null || value === ""
    ? "—"
    : (sensitive && !revealed)
      ? "••••••••"
      : String(value);

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 1,
        py: 0.75,
      }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, flexShrink: 0 }}>
        {label}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0, flex: 1, justifyContent: "flex-end" }}>
        <Typography
          component="div"
          sx={{
            fontWeight: 600,
            textAlign: "right",
            wordBreak: "break-all",
            fontSize: "0.875rem",
            lineHeight: 1.43,
            fontFamily: mono ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" : undefined,
          }}
        >
          {displayValue}
        </Typography>
        {sensitive && value != null && value !== "" && (
          <Tooltip title={t(revealed ? "Hide" : "Show")}>
            <IconButton
              size="small"
              onClick={() => setRevealed((r) => !r)}
              aria-label={t(revealed ? "Hide value" : "Show value")}
            >
              {revealed ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
            </IconButton>
          </Tooltip>
        )}
        {value != null && value !== "" && (
          <Tooltip title={t(copied ? "Copied!" : "Copy")}>
            <IconButton size="small" onClick={handleCopy} aria-label={`${t("Copy")} ${label}`}>
              <ContentCopy fontSize="small" color={copied ? "success" : "inherit"} />
            </IconButton>
          </Tooltip>
        )}
      </Box>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Connection-string block — monospace, copy button, collapsible hints.
// ---------------------------------------------------------------------------
function ConnectionStringBlock({ platform, cfg, serviceName }) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);
  const [showHints, setShowHints] = useState(false);
  // For a database deployed as a Docker container, the host clients should
  // use to connect is the *service name* (Docker's internal DNS), not the
  // Docker daemon's external host. Other containers on the same network
  // resolve the DB by service_name; service_host only works for connections
  // from outside Docker AND only when the port is published.
  const connectHost = serviceName || "localhost";
  const uri = buildConnectionString(platform, cfg, connectHost);
  const hints = buildConnectionHints(platform, cfg, connectHost);

  if (!uri) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(uri);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 0.75 }}>
        Connection string
      </Typography>
      <Box
        sx={{
          position: "relative",
          p: 1.5,
          borderRadius: 1.5,
          bgcolor: (t) => t.palette.mode === "dark" ? "rgba(2,6,23,0.6)" : "rgba(15,23,42,0.04)",
          border: "1px solid",
          borderColor: "divider",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          fontSize: "0.8rem",
          wordBreak: "break-all",
          lineHeight: 1.5,
          pr: 5,
        }}
      >
        {uri}
        <Tooltip title={t(copied ? "Copied!" : "Copy connection string")}>
          <IconButton
            size="small"
            onClick={handleCopy}
            sx={{ position: "absolute", top: 4, right: 4 }}
            aria-label={t("Copy connection string")}
          >
            <ContentCopy fontSize="small" color={copied ? "success" : "inherit"} />
          </IconButton>
        </Tooltip>
      </Box>

      {hints.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Box
            sx={{ display: "flex", alignItems: "center", gap: 0.5, cursor: "pointer", userSelect: "none" }}
            onClick={() => setShowHints((s) => !s)}
          >
            <TerminalIcon fontSize="small" color="action" />
            <Typography variant="body2" color="primary" sx={{ fontWeight: 500 }}>
              {showHints ? "Hide" : "Show"} connection examples
            </Typography>
          </Box>
          <Collapse in={showHints}>
            <Box
              sx={{
                mt: 1,
                p: 1.5,
                borderRadius: 1.5,
                bgcolor: (t) => t.palette.mode === "dark" ? "rgba(2,6,23,0.4)" : "rgba(15,23,42,0.02)",
                border: "1px solid",
                borderColor: "divider",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: "0.75rem",
                whiteSpace: "pre-wrap",
                wordBreak: "break-all",
              }}
            >
              {hints.join("\n")}
            </Box>
          </Collapse>
        </Box>
      )}
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Database credentials card — fetches real credentials via the reveal
// endpoint (because DeploySerializer masks them in the regular API).
// ---------------------------------------------------------------------------
function DatabaseCredentialsCard({ selectedDeploy, serviceName, serviceHost }) {
  const { t } = useLocale();
  const [creds, setCreds] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const deployId = selectedDeploy?.id || selectedDeploy?.pk;
  const platform = parseDeployConfig(selectedDeploy?.config).platform || selectedDeploy?.platform;

  const fetchCreds = useCallback(async () => {
    if (!deployId) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await apiRequest({
        method: "GET",
        url: `${DEPLOY_BASE}${deployId}/reveal_db_credentials/`,
      });
      const data = resp?.data || {};
      if (data.result === "error") {
        throw data;
      }
      setCreds(data.config);
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to load database credentials."));
    } finally {
      setLoading(false);
    }
  }, [deployId]);

  useEffect(() => {
    // Only auto-fetch when the deploy is a DB platform.
    if (deployId && isDbPlatform(platform)) {
      fetchCreds();
    } else {
      setCreds(null);
    }
  }, [deployId, platform, fetchCreds]);

  if (!isDbPlatform(platform)) return null;

  return (
    <SectionCard
      icon={<LuDatabase size={18} />}
      title={t("Database credentials")}
    >
      {loading && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1 }}>
          <CircularProgress size={20} />
          <Typography variant="body2" color="text.secondary">{t("Loading credentials…")}</Typography>
        </Box>
      )}
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 1 }}
          action={
            <IconButton color="inherit" size="small" onClick={fetchCreds}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          }
        >
          {t(error)}
        </Alert>
      )}
      {!loading && !error && creds && (
        <>
          <CredentialRow label="Platform" value={platform} />
          <CredentialRow label="Service name" value={serviceName || "—"} mono />
          {serviceHost && (
            <CredentialRow label="Service host (external)" value={serviceHost} mono />
          )}
          <CredentialRow label="Port" value={creds.port ?? "default"} mono />
          <CredentialRow label="Database" value={creds.database} mono />
          <CredentialRow label="Username" value={creds.username} mono />
          <CredentialRow label="Password" value={creds.password} mono sensitive />
          {creds.root_password != null && (
            <CredentialRow label="Root password" value={creds.root_password} mono sensitive />
          )}
          {creds.env && Object.keys(creds.env).length > 0 && (
            <>
              <Divider sx={{ my: 1 }} />
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 0.5 }}>
                Extra environment variables
              </Typography>
              {Object.entries(creds.env).map(([k, v]) => (
                <CredentialRow key={k} label={k} value={v} mono sensitive />
              ))}
            </>
          )}
          <ConnectionStringBlock platform={platform} cfg={creds} serviceName={serviceName} />
        </>
      )}
    </SectionCard>
  );
}

export default function OverviewPanel({
  service,
  serviceRunning,
  serviceCpu = null,
  serviceRam = null,
  selectedDeploy,
  planDetail,
  networkName,
  networkDetail,
  hideServiceIdentity = false,
  attachedVolumes = [],
}) {
  const navigate = useNavigate();
  const { t } = useLocale();
  const serviceHost = service?.service_host || null;

  return (
    <TranslatedTextTree>
    <Stack spacing={2.5} sx={{ maxWidth: "100%", width: "100%", minWidth: 0 }}>
      {!hideServiceIdentity ? (
      <SectionCard
        icon={<DnsIcon color="primary" fontSize="small" />}
        title={t("Service details")}
      >
        <InfoRow label="Name" value={service?.name} />
        <InfoRow label="Service name" value={service?.service_name || null} />
        <InfoRow label="Service host" value={serviceHost} />
        <InfoRow label="Status" value={service?.status} />
        <InfoRow
          label="Running"
          value={
            serviceRunning === null ? null : serviceRunning ? (
              <Chip label={t("Yes")} size="small" color="success" sx={{ height: 22, fontWeight: 600 }} />
            ) : (
              <Chip label={t("No")} size="small" color="default" sx={{ height: 22 }} />
            )
          }
        />
        <InfoRow
          label="Selected deploy"
          value={
            selectedDeploy
              ? `${selectedDeploy.name || selectedDeploy.id}${
                  selectedDeploy.version ? ` (v${selectedDeploy.version})` : ""
                }`
              : "None"
          }
        />
        {service?.created_at ? (
          <InfoRow label="Created" value={formatDate(service.created_at)} />
        ) : null}
        {service?.updated_at ? (
          <InfoRow label="Updated" value={formatDate(service.updated_at)} />
        ) : null}
      </SectionCard>
      ) : (
      <SectionCard
        icon={<DnsIcon color="primary" fontSize="small" />}
        title={t("Selected deploy")}
      >
        <InfoRow
          label="Deploy"
          value={
            selectedDeploy
              ? `${selectedDeploy.name || selectedDeploy.id}${
                  selectedDeploy.version ? ` (v${selectedDeploy.version})` : ""
                }`
              : "None"
          }
        />
        {service?.created_at ? (
          <InfoRow label="Created" value={formatDate(service.created_at)} />
        ) : null}
        {service?.updated_at ? (
          <InfoRow label="Updated" value={formatDate(service.updated_at)} />
        ) : null}
      </SectionCard>
      )}

      <SectionCard
        icon={<LuCpu size={18} />}
        title={t("Live resource usage")}
      >
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.25 }}>
          <ResourceGauge label="CPU" value={serviceCpu} icon={<LuCpu size={17} />} />
          <ResourceGauge label="RAM" value={serviceRam} icon={<LuMemoryStick size={17} />} />
        </Box>
      </SectionCard>

      <SectionCard
        icon={<SmartToyOutlinedIcon color="primary" fontSize="small" />}
        title={t("Automation")}
      >
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
          {t("Connect scoped automation clients and AI agents to the PaaSDeployer control plane. Agents are account-level resources and are not tied to this service.")}
        </Typography>
        <Button
          variant="outlined"
          size="small"
          onClick={() => navigate("/dashboard/agents?service=" + encodeURIComponent(service?.id || service?.pk || ""))}
          sx={{ mt: 1.5, borderRadius: 1.5, fontWeight: 750 }}
        >
          Manage Agents
        </Button>
      </SectionCard>

      {/* Database credentials card — only renders for DB-platform deploys. */}
      {selectedDeploy && (
        <DatabaseCredentialsCard
          selectedDeploy={selectedDeploy}
          serviceName={service?.service_name || null}
          serviceHost={serviceHost}
        />
      )}

      <SectionCard
        icon={<SellOutlinedIcon color="primary" fontSize="small" />}
        title={t("Plan & resources")}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <ResourceMetric icon={<LuCpu size={18} />} label="CPU" value={planDetail?.max_cpu ?? service?.plan?.max_cpu} unit="vCPU" />
            <ResourceMetric icon={<LuMemoryStick size={18} />} label="RAM" value={planDetail?.max_ram ?? service?.plan?.max_ram} unit="MB" />
            <ResourceMetric icon={<LuHardDrive size={18} />} label="Storage" value={planDetail?.max_storage ?? service?.plan?.max_storage} unit="GB" />
          </Stack>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <InfoRow label="Plan" value={planDetail?.name ?? service?.plan?.name} />
            <InfoRow label="Platform" value={planDetail?.platform ?? service?.plan?.platform} />
            <InfoRow label="Price / hour" value={planDetail?.price_per_hour ?? service?.plan?.price_per_hour} />
          </Stack>
        </Stack>
      </SectionCard>
      <SectionCard icon={<VolumeIcon size={18} />} title={t("Attached volumes")}>
        <AttachedVolumes volumes={attachedVolumes} />
      </SectionCard>

      <SectionCard
        icon={<HubIcon color="primary" fontSize="small" />}
        title={t("Network")}
      >
        <InfoRow label="Name" value={networkName} />
        {(networkDetail?.network?.cidr ?? networkDetail?.cidr) && (
          <InfoRow
            label="CIDR"
            value={networkDetail?.network?.cidr ?? networkDetail?.cidr}
          />
        )}
      </SectionCard>
    </Stack>
    </TranslatedTextTree>
  );
}
