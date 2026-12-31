import React, { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert, Box, Button, Chip, Divider, Paper, Skeleton, Stack, Typography, alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import MiscellaneousServicesRoundedIcon from "@mui/icons-material/MiscellaneousServicesRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import SmartToyRoundedIcon from "@mui/icons-material/SmartToyRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import WalletRoundedIcon from "@mui/icons-material/WalletRounded";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import apiRequest from "../customHooks/apiRequest";
import { SERVICE_API, resolveServiceKind } from "../service/services/helpers";
import { TICKETS_API, unwrapList } from "../tickets/api.js";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const BILLING_API = ("https://" + String(import.meta.env.VITE_API_BASE || "")).replace(/\/+$/, "");
const STATUS_LABELS = {
  running: "Running", stopped: "Stopped", failed: "Failed", error: "Failed",
  queued: "Queued", deploying: "Deploying", stopping: "Stopping",
  pending: "Pending", succeeded: "Succeeded",
};

function money(value, locale) {
  return Number(value || 0).toLocaleString(locale, { maximumFractionDigits: 3 }) + " Toman";
}

function dateLabel(value, locale) {
  const date = new Date(value || 0);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function StatTile({ icon: Icon, label, value, detail, tone = "primary", loading }) {
  const theme = useTheme();
  const color = theme.palette[tone]?.main || theme.palette.primary.main;
  return (
    <Paper
      className="dashboard-glass-card"
      variant="outlined"
      sx={{
        p: { xs: 1.6, sm: 1.9 }, minWidth: 0, minHeight: 116,
        borderRadius: "14px",
        transition: "background-color 160ms ease, transform 160ms ease",
        "&:hover": { transform: "translateY(-1px)", bgcolor: alpha(color, theme.palette.mode === "dark" ? 0.055 : 0.035) },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={750}>{label}</Typography>
          <Typography variant="h4" sx={{ mt: 0.6, fontWeight: 950, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>
            {loading ? <Skeleton width={52} /> : value ?? "—"}
          </Typography>
          {detail ? <Typography variant="caption" color="text.secondary">{detail}</Typography> : null}
        </Box>
        <Box sx={{
          width: 38, height: 38, flexShrink: 0, borderRadius: "9px",
          display: "grid", placeItems: "center",
          color, bgcolor: alpha(color, theme.palette.mode === "dark" ? 0.17 : 0.09),
        }}>
          <Icon sx={{ fontSize: 20 }} />
        </Box>
      </Stack>
    </Paper>
  );
}

function Panel({ title, description, action, children, sx = {} }) {
  return (
    <Paper className="dashboard-glass-card" variant="outlined" sx={{ minWidth: 0, p: { xs: 1.6, sm: 2.1 }, borderRadius: "14px", ...sx }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1.55 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={900}>{title}</Typography>
          {description ? <Typography variant="caption" color="text.secondary">{description}</Typography> : null}
        </Box>
        {action || null}
      </Stack>
      {children}
    </Paper>
  );
}

function ServiceRow({ service, t }) {
  const kind = resolveServiceKind(service, {});
  const platform = String(service?.plan?.platform || service?.platform || "").toLowerCase();
  const status = String(service?.status || "").toLowerCase();
  const id = service?.id ?? service?.pk;
  const failed = ["failed", "error"].includes(status);
  const statusColor = status === "running" ? "success" : failed ? "error" : ["stopped", "stopping"].includes(status) ? "warning" : "default";

  return (
    <Button
      component={RouterLink}
      to={"/dashboard/v1/services/" + id}
      state={{ serviceSeed: service }}
      fullWidth
      color="inherit"
      sx={{
        display: "flex", justifyContent: "flex-start", textAlign: "start",
        px: 1.1, py: 1.05, minWidth: 0, borderRadius: "9px",
        "&:hover": { bgcolor: "action.hover" },
      }}
    >
      <Box sx={{ width: 36, height: 36, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: "9px", border: "1px solid", borderColor: "divider", bgcolor: "background.default" }}>
        <PlatformIcon platformKey={platform} label={platform || kind} size={20} />
      </Box>
      <Box sx={{ ml: 1.2, minWidth: 0, flex: 1 }}>
        <Typography variant="body2" fontWeight={850} noWrap>{service?.name || "(no name)"}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap>
          {t(kind === "db" ? "Database" : "Application")} · {platform || t("Unknown")}
        </Typography>
      </Box>
      <Chip
        size="small"
        label={STATUS_LABELS[status] ? t(STATUS_LABELS[status]) : status || t("Unknown")}
        color={statusColor}
        variant={status === "running" ? "filled" : "outlined"}
        sx={{ height: 23, fontSize: 10.5, fontWeight: 800, flexShrink: 0 }}
      />
    </Button>
  );
}

function TicketRow({ ticket, t, locale }) {
  const status = String(ticket?.status || "").toLowerCase();
  const inProgress = status === "in_progress";
  return (
    <Button
      component={RouterLink}
      to={"/dashboard/v1/tickets/" + ticket?.id}
      fullWidth
      color="inherit"
      sx={{ justifyContent: "flex-start", textAlign: "start", px: 1, py: 1, minWidth: 0, borderRadius: "9px", "&:hover": { bgcolor: "action.hover" } }}
    >
      <Box sx={{ width: 34, height: 34, display: "grid", placeItems: "center", borderRadius: "8px", bgcolor: "action.hover", color: "text.secondary", flexShrink: 0 }}>
        <ReceiptLongRoundedIcon sx={{ fontSize: 18 }} />
      </Box>
      <Box sx={{ ml: 1.1, minWidth: 0, flex: 1 }}>
        <Typography variant="body2" fontWeight={800} noWrap>{ticket?.subject || ticket?.public_id || t("Ticket")}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap>
          {dateLabel(ticket?.last_message_at || ticket?.updated_at || ticket?.created_at, locale)}
        </Typography>
      </Box>
      <Chip
        size="small"
        label={t(inProgress ? "In progress" : "Open")}
        color={inProgress ? "warning" : "info"}
        variant="outlined"
        sx={{ height: 22, fontSize: 10, fontWeight: 800, flexShrink: 0 }}
      />
    </Button>
  );
}

export default function DashboardV1Overview() {
  const theme = useTheme();
  const { t, language } = useLocale();
  const locale = language === "fa" ? "fa-IR" : undefined;
  const [state, setState] = useState({
    loading: true,
    servicesLoading: true,
    statusLoading: true,
    ticketsLoading: true,
    billingLoading: true,
    error: null,
    services: [],
    tickets: [],
    total: null,
    running: null,
    stopped: null,
    failed: null,
    billing: null,
  });

  const load = useCallback(async () => {
    setState((previous) => ({
      ...previous,
      loading: true,
      servicesLoading: true,
      statusLoading: true,
      ticketsLoading: true,
      billingLoading: true,
      error: null,
    }));

    const updateState = (patch) => {
      setState((previous) => {
        const next = { ...previous, ...patch };
        next.loading = Boolean(
          next.servicesLoading ||
          next.statusLoading ||
          next.ticketsLoading ||
          next.billingLoading
        );
        return next;
      });
    };

    const servicesTask = apiRequest({
      method: "GET",
      url: SERVICE_API + "?page=1&page_size=6",
    }).then((response) => {
      const servicePage = response?.data;
      const services = Array.isArray(servicePage?.results)
        ? servicePage.results.slice(0, 6)
        : Array.isArray(servicePage) ? servicePage.slice(0, 6) : [];

      updateState({
        services,
        total: servicePage?.count ?? (
          Array.isArray(servicePage?.results)
            ? servicePage.results.length
            : Array.isArray(servicePage) ? servicePage.length : 0
        ),
        servicesLoading: false,
        error: null,
      });
    }).catch(() => {
      updateState({
        servicesLoading: false,
        error: "Unable to load the service overview.",
      });
    });

    const statusTask = Promise.allSettled([
      apiRequest({ method: "GET", url: SERVICE_API + "?page=1&page_size=1&status=running" }),
      apiRequest({ method: "GET", url: SERVICE_API + "?page=1&page_size=1&status=stopped" }),
      apiRequest({ method: "GET", url: SERVICE_API + "?page=1&page_size=1&status=failed" }),
    ]).then(([running, stopped, failed]) => {
      updateState({
        running: running.status === "fulfilled" ? running.value.data?.count ?? 0 : null,
        stopped: stopped.status === "fulfilled" ? stopped.value.data?.count ?? 0 : null,
        failed: failed.status === "fulfilled" ? failed.value.data?.count ?? 0 : null,
        statusLoading: false,
      });
    });

    const ticketsTask = Promise.allSettled([
      apiRequest({ method: "GET", url: TICKETS_API + "?page=1&page_size=5&status=open" }),
      apiRequest({ method: "GET", url: TICKETS_API + "?page=1&page_size=5&status=in_progress" }),
    ]).then((results) => {
      const tickets = [];
      results.forEach((result) => {
        if (result.status === "fulfilled") {
          tickets.push(...unwrapList(result.value));
        }
      });
      tickets.sort((a, b) =>
        new Date(b?.last_message_at || b?.updated_at || b?.created_at || 0) -
        new Date(a?.last_message_at || a?.updated_at || a?.created_at || 0)
      );
      updateState({
        tickets: tickets.slice(0, 5),
        ticketsLoading: false,
      });
    });

    const billingTask = apiRequest({
      method: "GET",
      url: BILLING_API + "/services/billing/usage/?days=7",
    }).then((response) => {
      updateState({
        billing: response?.data?.data || response?.data || null,
        billingLoading: false,
      });
    }).catch(() => {
      updateState({ billing: null, billingLoading: false });
    });

    await Promise.all([servicesTask, statusTask, ticketsTask, billingTask]);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const healthKnown = state.failed != null;
  const hasAttention = healthKnown && Number(state.failed) > 0;
  const healthy = !state.statusLoading && healthKnown && Number(state.failed) === 0;
  const panelActionSx = { fontWeight: 850, fontSize: 11.5, whiteSpace: "nowrap" };

  return (
    <Stack spacing={{ xs: 2, md: 2.5 }}>
      <Paper
        elevation={0}
        sx={{
          position: "relative", isolation: "isolate", overflow: "hidden",
          p: { xs: 2.25, sm: 3, lg: 3.5 },
          borderRadius: { xs: "14px", sm: "16px" },
          color: "#fff",
          background: theme.palette.mode === "dark"
            ? "linear-gradient(118deg, #10213b 0%, #173763 55%, #244b88 100%)"
            : "linear-gradient(118deg, #132845 0%, #1d3f6f 56%, #28539a 100%)",
          boxShadow: "0 6px 18px rgba(17, 44, 82, 0.12)",
          "&::before": {
            content: '""', position: "absolute",
            width: 330, height: 330, borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.11)",
            insetInlineEnd: -95, top: -190, pointerEvents: "none",
          },
          "&::after": {
            content: '""', position: "absolute",
            width: 230, height: 230, borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.12)",
            insetInlineEnd: 15, bottom: -185, pointerEvents: "none",
          },
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ xs: "flex-start", md: "center" }}
          justifyContent="space-between"
          gap={2.5}
          sx={{ position: "relative", zIndex: 1 }}
        >
          <Box sx={{ maxWidth: 620, minWidth: 0 }}>
            <Chip
              size="small"
              icon={healthy ? <CheckCircleRoundedIcon /> : hasAttention ? <ErrorOutlineRoundedIcon /> : <TimerOutlinedIcon />}
              label={state.statusLoading || !healthKnown ? t("Checking workspace") : hasAttention ? t("Attention required") : t("Workspace operational")}
              sx={{
                mb: 1.6, height: 27, color: "#fff",
                bgcolor: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.16)",
                fontWeight: 800, fontSize: 10.5,
                "& .MuiChip-icon": { color: healthy ? "#9be3bc" : hasAttention ? "#ffb4a9" : "#d7e4ff" },
              }}
            />
            <Typography sx={{
              fontSize: { xs: 25, sm: 30, lg: 34 },
              lineHeight: 1.15, fontWeight: 950, letterSpacing: "-0.04em",
            }}>
              {t("Your platform, at a glance")}
            </Typography>
            <Typography sx={{ mt: 1, color: "rgba(255,255,255,0.76)", fontSize: { xs: 12.5, sm: 13.5 }, lineHeight: 1.8, maxWidth: 570 }}>
              {t("Manage applications, services, infrastructure and account activity from one workspace.")}
            </Typography>
          </Box>

          <Stack direction={{ xs: "row", md: "column" }} spacing={1} sx={{ flexShrink: 0, width: { xs: "100%", md: 200 } }}>
            <Button
              component={RouterLink}
              to="/dashboard/v1/plans"
              variant="contained"
              startIcon={<AppsRoundedIcon />}
              sx={{
                flex: 1, bgcolor: "#fff", color: "#18375f",
                borderRadius: "9px", fontWeight: 900, boxShadow: "none",
                "&:hover": { bgcolor: "#eef4ff", boxShadow: "none" },
              }}
            >
              {t("Plans & deploy")}
            </Button>
            <Button
              component={RouterLink}
              to="/dashboard/v1/services"
              variant="outlined"
              startIcon={<MiscellaneousServicesRoundedIcon />}
              sx={{
                flex: 1, color: "#fff", borderColor: "rgba(255,255,255,0.35)",
                borderRadius: "9px", fontWeight: 850,
                "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" },
              }}
            >
              {t("Manage services")}
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {state.error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>{t("Retry")}</Button>}>
          {t(state.error)}
        </Alert>
      ) : null}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2,minmax(0,1fr))", sm: "repeat(2,minmax(0,1fr))", xl: "repeat(4,minmax(0,1fr))" }, gap: 1.25 }}>
        <StatTile icon={MiscellaneousServicesRoundedIcon} label={t("Total services")} value={state.total} detail={t("Across your workspace")} loading={state.servicesLoading} />
        <StatTile icon={CheckCircleRoundedIcon} label={t("Running")} value={state.running} detail={t("Healthy services")} tone="success" loading={state.statusLoading} />
        <StatTile icon={TimerOutlinedIcon} label={t("Stopped")} value={state.stopped} detail={t("Not currently running")} tone="warning" loading={state.statusLoading} />
        <StatTile icon={ErrorOutlineRoundedIcon} label={t("Failed")} value={state.failed} detail={t("Requires attention")} tone="error" loading={state.statusLoading} />
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1.35fr) minmax(300px,0.85fr)" }, gap: 1.5, alignItems: "start" }}>
        <Panel
          title={t("Recent services")}
          description={t("A quick view of the latest services in your workspace.")}
          action={<Button component={RouterLink} to="/dashboard/v1/services" size="small" endIcon={<ArrowForwardRoundedIcon />} sx={panelActionSx}>{t("View all")}</Button>}
        >
          {state.servicesLoading ? (
            <Stack spacing={0.8}>
              {[0, 1, 2, 3].map((key) => <Skeleton key={key} variant="rounded" height={56} />)}
            </Stack>
          ) : state.services.length ? (
            <Stack spacing={0.25}>
              {state.services.map((service, index) => (
                <React.Fragment key={service.id ?? service.pk}>
                  <ServiceRow service={service} t={t} />
                  {index < state.services.length - 1 ? <Divider sx={{ mx: 1.2, borderColor: "divider" }} /> : null}
                </React.Fragment>
              ))}
            </Stack>
          ) : (
            <Box sx={{ py: 4, textAlign: "center" }}>
              <Box sx={{ width: 48, height: 48, mx: "auto", mb: 1.3, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "action.hover", color: "text.secondary" }}>
                <MiscellaneousServicesRoundedIcon />
              </Box>
              <Typography variant="body2" fontWeight={850}>{t("No services yet")}</Typography>
              <Typography variant="caption" color="text.secondary">{t("Deploy your first app to see it here.")}</Typography>
              <Box><Button component={RouterLink} to="/dashboard/v1/plans" size="small" variant="contained" sx={{ mt: 1.5, fontWeight: 850 }}>{t("Plans & deploy")}</Button></Box>
            </Box>
          )}
        </Panel>

        <Stack spacing={1.5}>
          <Panel
            title={t("Credit & usage")}
            description={t("Your account balance and recent runtime charges.")}
            action={<WalletRoundedIcon color="primary" fontSize="small" />}
          >
            <Box sx={{
              p: 1.6, borderRadius: "10px",
              bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.16 : 0.07),
              border: "1px solid", borderColor: alpha(theme.palette.primary.main, 0.16),
            }}>
              <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Available credit")}</Typography>
              <Typography variant="h5" sx={{ mt: 0.45, fontWeight: 950, letterSpacing: "-0.035em", fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
                {state.billingLoading ? <Skeleton width={130} /> : state.billing ? money(state.billing.balance, locale) : "—"}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} sx={{ mt: 1.2 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary">{t("Spent today")}</Typography>
                <Typography variant="subtitle1" fontWeight={900} sx={{ fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
                  {state.billingLoading ? <Skeleton width={80} /> : state.billing ? money(state.billing.today, locale) : "—"}
                </Typography>
              </Box>
              <Divider orientation="vertical" flexItem />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary">{t("Last 7 days")}</Typography>
                <Typography variant="subtitle1" fontWeight={900} sx={{ fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
                  {state.billingLoading ? <Skeleton width={80} /> : state.billing ? money(state.billing.period_total, locale) : "—"}
                </Typography>
              </Box>
            </Stack>
            <Button component={RouterLink} to="/dashboard/v1/usage" fullWidth endIcon={<ArrowForwardRoundedIcon />} sx={{ mt: 1.15, justifyContent: "space-between", fontWeight: 850 }}>
              {t("Open usage details")}
            </Button>
          </Panel>

          <Panel
            title={t("Support inbox")}
            description={t("Open requests and conversations that need a response.")}
            action={<SupportAgentRoundedIcon color="action" fontSize="small" />}
          >
            {state.ticketsLoading ? (
              <Stack spacing={0.8}><Skeleton height={45} /><Skeleton height={45} /></Stack>
            ) : state.tickets.length ? (
              <Stack spacing={0.25}>
                {state.tickets.slice(0, 3).map((ticket, index) => (
                  <React.Fragment key={ticket.id}>
                    <TicketRow ticket={ticket} t={t} locale={locale} />
                    {index < Math.min(state.tickets.length, 3) - 1 ? <Divider sx={{ mx: 1 }} /> : null}
                  </React.Fragment>
                ))}
                <Button component={RouterLink} to="/dashboard/v1/tickets" fullWidth size="small" sx={{ mt: 0.5, fontWeight: 850 }}>
                  {t("View support tickets")}
                </Button>
              </Stack>
            ) : (
              <Box sx={{ py: 2, textAlign: "center" }}>
                <CheckCircleRoundedIcon sx={{ color: "success.main", fontSize: 25, mb: 0.5 }} />
                <Typography variant="body2" fontWeight={850}>{t("All caught up")}</Typography>
                <Typography variant="caption" color="text.secondary">{t("You have no open support tickets.")}</Typography>
              </Box>
            )}
          </Panel>
        </Stack>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3,minmax(0,1fr))" }, gap: 1.25 }}>
        {[
          { title: "Plans & deploy", caption: "Choose resources, then start with a blank service or a Ready App.", path: "/dashboard/v1/plans", icon: AppsRoundedIcon },
          { title: "Manage infrastructure", caption: "Organize networks and persistent volumes.", path: "/dashboard/v1/networks", icon: HubRoundedIcon },
          { title: "Manage agents", caption: "Connect and oversee your automation agents.", path: "/dashboard/v1/agents", icon: SmartToyRoundedIcon },
        ].map(({ title, caption, path, icon: Icon }) => (
          <Button
            key={path}
            component={RouterLink}
            to={path}
            color="inherit"
            sx={{
              p: 1.6, minWidth: 0, borderRadius: "10px", border: "1px solid",
              position: "relative", isolation: "isolate", overflow: "hidden", backgroundClip: "padding-box",
              borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.075 : 0.055),
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.5 : 0.68),
              backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
              WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
              boxShadow: theme.palette.mode === "dark"
                ? "inset 0 1px 0 rgba(255,255,255,0.055), inset 0 -1px 0 rgba(0,0,0,0.12)"
                : "inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(35,60,100,0.04)",
              justifyContent: "flex-start", textAlign: "start", gap: 1.3,
              "&:hover": { borderColor: "primary.main", bgcolor: "action.hover" },
            }}
          >
            <Box sx={{ width: 38, height: 38, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: "9px", bgcolor: "action.hover", color: "primary.main" }}>
              <Icon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" fontWeight={900} noWrap>{t(title)}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", whiteSpace: "normal", lineHeight: 1.5 }}>{t(caption)}</Typography>
            </Box>
            <ArrowForwardRoundedIcon sx={{ fontSize: 17, color: "text.disabled", flexShrink: 0 }} />
          </Button>
        ))}
      </Box>
    </Stack>
  );
}
