import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, CardActionArea, Chip, CircularProgress, Drawer, IconButton, InputAdornment,
  MenuItem, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, useMediaQuery,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useNavigate, useSearchParams } from "react-router-dom";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import StorageRoundedIcon from "@mui/icons-material/StorageRounded";
import MemoryRoundedIcon from "@mui/icons-material/MemoryRounded";
import DeveloperBoardRoundedIcon from "@mui/icons-material/DeveloperBoardRounded";
import apiRequest from "../customHooks/apiRequest";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import ReadyAppBrandMark from "../ready_apps/ReadyAppBrandMark.jsx";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import WidgetsRoundedIcon from "@mui/icons-material/WidgetsRounded";
import CloudDownloadRoundedIcon from "@mui/icons-material/CloudDownloadRounded";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import DeploymentWorkspaceBar from "./DeploymentWorkspaceBar.jsx";
import {
  DEPLOYMENT_CATALOG_GRID_SX,
  DEPLOYMENT_COUNT_CHIP_SX,
  DEPLOYMENT_REFRESH_BUTTON_SX,
  DEPLOYMENT_SEARCH_FIELD_SX,
} from "./deploymentCatalogStyles.js";

const CreateServiceWizard = lazy(() => import("../plans/CreateDeploymentModal.jsx"));
const API_ROOT = ("https://" + String(import.meta.env.VITE_API_BASE || "").replace(/^https?:\/\//, "")).replace(/\/+$/, "");
const PLANS_ROOT = API_ROOT + "/plans/";
const DATABASE_PLATFORMS = new Set(["mysql", "postgresql", "mariadb", "mongodb", "redis", "oracle"]);

function listFrom(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return listFrom(payload.data);
  return [];
}

function planId(plan) {
  return String(plan?.id ?? plan?.pk ?? plan?.uuid ?? "");
}

function planType(plan) {
  return String(plan?.plan_type || "APP").toUpperCase();
}

function isDatabasePlatform(platform) {
  return DATABASE_PLATFORMS.has(String(platform || "").toLowerCase());
}

function money(value, locale) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return amount.toLocaleString(locale, { maximumFractionDigits: 3 }) + " Toman";
}

function PlanMetric({ icon: Icon, label, value }) {
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
      <Box sx={{
        width: 27, height: 27, borderRadius: "9px", flexShrink: 0,
        display: "grid", placeItems: "center", color: "primary.main",
        bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.16 : 0.075),
      }}>
        <Icon sx={{ fontSize: 15 }} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.2 }}>{label}</Typography>
        <Typography variant="body2" fontWeight={850} noWrap sx={{ fontVariantNumeric: "tabular-nums" }}>{value ?? "—"}</Typography>
      </Box>
    </Stack>
  );
}

function PlanCard({ plan, mode, onSelect, t, locale }) {
  const theme = useTheme();
  const isDatabase = planType(plan) === "DB";
  const title = t(plan.name || "Unnamed plan");
  const monthly = plan.price_per_month != null
    ? Number(plan.price_per_month)
    : Number(plan.price_per_hour || 0) * 24 * 30;

  return (
    <Paper
      variant="outlined"
      sx={{
        minWidth: 0,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        p: { xs: 2, sm: 2.25 },
        borderRadius: "14px",
        bgcolor: theme.palette.mode === "dark"
          ? alpha(theme.palette.common.white, 0.045)
          : "#f8fafc",
        borderColor: alpha(theme.palette.divider, theme.palette.mode === "dark" ? 0.9 : 0.85),
        transition: "transform 150ms ease, border-color 150ms ease, box-shadow 150ms ease",
        "&:hover": {
          transform: "translateY(-2px)",
          borderColor: "primary.main",
          boxShadow: theme.palette.mode === "dark"
            ? "0 10px 28px rgba(0,0,0,0.2)"
            : "0 10px 28px rgba(28,53,93,0.08)",
        },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.05}>
        <Box sx={{ width: 38, height: 38, flexShrink: 0, borderRadius: "9px", display: "grid", placeItems: "center", bgcolor: "action.hover", border: "1px solid", borderColor: "divider" }}>
          <PlatformIcon platformKey={plan.platform} label={plan.platform} size={23} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle1" fontWeight={900} noWrap>{title}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
            {String(plan.platform || "—").toUpperCase()} · {t(isDatabase ? "Database" : mode === "ready" ? "Ready App" : "Application")}
          </Typography>
        </Box>
        {plan.plan_type ? (
          <Chip size="small" label={planType(plan)} variant="outlined" sx={{ height: 21, fontSize: 9.5, fontWeight: 850 }} />
        ) : null}
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 1.25, mt: 1.85 }}>
        <PlanMetric icon={DeveloperBoardRoundedIcon} label="CPU" value={plan.max_cpu != null ? plan.max_cpu + " vCPU" : "—"} />
        <PlanMetric icon={MemoryRoundedIcon} label="RAM" value={plan.max_ram != null ? Number(plan.max_ram).toLocaleString(locale) + " MB" : "—"} />
        <PlanMetric icon={StorageRoundedIcon} label="Storage" value={plan.max_storage != null ? Number(plan.max_storage).toLocaleString(locale) + " GB" : "—"} />
        <PlanMetric icon={StorageRoundedIcon} label="Storage type" value={t(plan.storage_type || "—")} />
      </Box>

      <Box sx={{ mt: "auto", pt: 1.5 }}>
        <Box sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1.25 }}>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">{t("Price per hour")}</Typography>
              <Typography variant="subtitle1" fontWeight={950} sx={{ fontVariantNumeric: "tabular-nums" }}>
                {money(plan.price_per_hour, locale)}
              </Typography>
              {Number.isFinite(monthly) ? (
                <Typography variant="caption" color="text.secondary">
                  {money(monthly, locale)} / {t("month")}
                </Typography>
              ) : null}
            </Box>
            <Button
              size="small"
              variant="contained"
              onClick={() => onSelect(plan)}
              endIcon={<ArrowForwardRoundedIcon />}
              sx={{ flexShrink: 0, borderRadius: "9px", fontWeight: 900, whiteSpace: "nowrap" }}
            >
              {t(mode === "ready" ? "Browse apps" : isDatabase ? "Create database" : "Use plan")}
            </Button>
          </Stack>
        </Box>
      </Box>
    </Paper>
  );
}

const SERVICE_TECH_STACK = [
  { key: "django", label: "Django" },
  { key: "nodejs", label: "Node.js" },
  { key: "react", label: "React" },
  { key: "docker", label: "Docker" },
  { key: "python", label: "Python" },
];

const READY_APP_STACK = [
  { key: "wordpress", label: "WordPress" },
  { key: "n8n", label: "n8n" },
  { key: "mattermost", label: "Mattermost" },
  { key: "synapse", label: "Matrix" },
  { key: "uptimekuma", label: "Uptime Kuma" },
];

function ChoiceIllustration({ kind, compact = false }) {
  const isService = kind === "service";
  const MainIcon = isService ? AccountTreeRoundedIcon : WidgetsRoundedIcon;
  const BadgeIcon = isService ? TerminalRoundedIcon : CloudDownloadRoundedIcon;
  const items = isService ? SERVICE_TECH_STACK : READY_APP_STACK;
  const accent = isService ? "#ff914d" : "#8b7cff";
  const accentAlt = isService ? "#f6bd60" : "#42d6c7";

  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: { xs: 1.2, sm: 2 },
        width: "100%",
        minWidth: 0,
        height: { xs: 112, sm: 132 },
        px: { xs: 1.25, sm: 2 },
        py: 1,
        overflow: "hidden",
        borderRadius: { xs: "13px", sm: "15px" },
        border: "1px solid",
        borderColor: isService ? "rgba(255,145,77,.24)" : "rgba(139,124,255,.25)",
        background: isService
          ? "linear-gradient(115deg, rgba(255,145,77,.13), rgba(255,145,77,.035) 48%, rgba(246,189,96,.12))"
          : "linear-gradient(115deg, rgba(139,124,255,.14), rgba(139,124,255,.035) 48%, rgba(66,214,199,.11))",
        backgroundImage: [
          "linear-gradient(rgba(148,163,184,.07) 1px, transparent 1px)",
          "linear-gradient(90deg, rgba(148,163,184,.07) 1px, transparent 1px)",
          isService
            ? "linear-gradient(112deg, transparent 0 66%, rgba(255,145,77,.12) 66.2% 66.8%, transparent 67%)"
            : "linear-gradient(112deg, transparent 0 66%, rgba(139,124,255,.14) 66.2% 66.8%, transparent 67%)",
        ].join(", "),
        backgroundSize: "18px 18px, 18px 18px, 100% 100%",
        "&::before": {
          content: '""',
          position: "absolute",
          left: 0,
          top: 0,
          width: "42%",
          height: "3px",
          background: `linear-gradient(90deg, ${accent}, ${accentAlt}, transparent)`,
          opacity: 0.95,
        },
        "&::after": {
          content: '""',
          position: "absolute",
          right: 0,
          bottom: 0,
          width: "34%",
          height: "2px",
          background: `linear-gradient(270deg, ${accentAlt}, transparent)`,
          opacity: 0.85,
        },
      }}
    >
      <Box
        sx={(theme) => ({
          position: "relative",
          flexShrink: 0,
          width: { xs: 60, sm: 78 },
          height: { xs: 60, sm: 78 },
          display: "grid",
          placeItems: "center",
          borderRadius: { xs: "16px", sm: "20px" },
          border: "1px solid",
          borderColor: isService ? "rgba(255,145,77,.38)" : "rgba(139,124,255,.38)",
          color: accent,
          background: isService
            ? "linear-gradient(145deg, rgba(255,255,255,.97), rgba(255,237,222,.91))"
            : "linear-gradient(145deg, rgba(255,255,255,.97), rgba(237,233,255,.93))",
          boxShadow: isService
            ? "0 10px 26px rgba(255,145,77,.16), inset 0 1px 0 rgba(255,255,255,.95)"
            : "0 10px 26px rgba(139,124,255,.18), inset 0 1px 0 rgba(255,255,255,.95)",
          "& > svg": { fontSize: { xs: 34, sm: 45 } },
        })}
      >
        <MainIcon />
        <Box
          sx={{
            position: "absolute",
            right: -7,
            top: -7,
            width: { xs: 25, sm: 29 },
            height: { xs: 25, sm: 29 },
            display: "grid",
            placeItems: "center",
            borderRadius: "9px",
            color: "#fff",
            bgcolor: accent,
            border: "2px solid",
            borderColor: "background.paper",
            boxShadow: "0 4px 12px rgba(15,23,42,.2)",
            "& svg": { fontSize: { xs: 14, sm: 16 } },
          }}
        >
          <BadgeIcon />
        </Box>
      </Box>

      <Box
        sx={{
          position: "relative",
          flex: 1,
          minWidth: 0,
          maxWidth: 220,
          display: "grid",
          gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
          gridTemplateRows: "repeat(2, minmax(0, 1fr))",
          columnGap: { xs: 0.35, sm: 0.65 },
          rowGap: { xs: 0.65, sm: 0.8 },
          alignItems: "center",
          justifyItems: "center",
          zIndex: 1,
        }}
      >
        {items.map((item, index) => {
          // Three icons on row one. Icons four and five are centered on row two.
          const column = index < 3 ? index * 2 + 1 : (index - 2) * 2;
          return (
            <Box
              key={item.key}
              sx={{
                gridColumn: `${column} / span 2`,
                gridRow: index < 3 ? 1 : 2,
                width: { xs: 32, sm: 42 },
                height: { xs: 32, sm: 42 },
                display: "grid",
                placeItems: "center",
                borderRadius: { xs: "9px", sm: "11px" },
                border: "1px solid",
                borderColor: isService ? "rgba(255,145,77,.25)" : "rgba(139,124,255,.25)",
                bgcolor: "rgba(255,255,255,.94)",
                boxShadow: "0 5px 13px rgba(15,23,42,.11), inset 0 1px 0 rgba(255,255,255,.98)",
                transition: "transform 150ms ease",
                "&:hover": { transform: "translateY(-2px)" },
              }}
            >
              {isService ? (
                <PlatformIcon platformKey={item.key} label={item.label} size={compact ? 20 : 25} />
              ) : (
                <ReadyAppBrandMark app={{ id: item.key, name: item.label }} size={compact ? 22 : 27} />
              )}
            </Box>
          );
        })}
      </Box>
      <Box
        sx={{
          position: "absolute",
          right: 11,
          top: 10,
          width: 6,
          height: 6,
          borderRadius: "50%",
          bgcolor: accent,
          boxShadow: `0 0 0 4px ${isService ? "rgba(255,145,77,.12)" : "rgba(139,124,255,.13)"}`,
        }}
      />
    </Box>
  );
}

export default function DeploymentPlans() {
  const navigate = useNavigate();
  const { t, language } = useLocale();
  const locale = language === "fa" ? "fa-IR" : "en-US";
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "project" ? "project" : "";
  const resourceKind = searchParams.get("resource") === "db" ? "db" : "app";

  const [plans, setPlans] = useState([]);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [platformFilterOpen, setPlatformFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [modalInitial, setModalInitial] = useState({});
  const [createdService, setCreatedService] = useState(null);
  const requestId = useRef(0);
  const handledCreateId = useRef("");

  const loadPlans = useCallback(async (background = false) => {
    const request = ++requestId.current;
    if (background) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const all = [];
      const seen = new Set();
      let page = 1;
      while (page <= 100) {
        const response = await apiRequest({
          method: "GET",
          url: PLANS_ROOT,
          params: { page, page_size: 100 },
        });
        if (request !== requestId.current) return;
        const payload = response?.data?.data || response?.data || {};
        const batch = listFrom(payload);
        batch.forEach((plan) => {
          const id = planId(plan) || JSON.stringify(plan);
          if (!seen.has(id)) {
            seen.add(id);
            all.push(plan);
          }
        });
        if (!batch.length || !(payload.next || payload.has_next)) break;
        page += 1;
      }
      if (request === requestId.current) setPlans(all);
    } catch (requestError) {
      if (request === requestId.current) {
        setError(String(
          requestError?.response?.data?.detail ||
          requestError?.response?.data?.error ||
          requestError?.message ||
          "Resource plans could not be loaded."
        ));
      }
    } finally {
      if (request === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadPlans();
    return () => { requestId.current += 1; };
  }, [loadPlans]);

  const eligiblePlans = useMemo(() => plans.filter((plan) => {
    const type = planType(plan);
    const platformKey = String(plan.platform || "").toLowerCase();
    if (resourceKind === "db") {
      return type === "DB" && isDatabasePlatform(platformKey);
    }
    return type === "APP" && !isDatabasePlatform(platformKey);
  }), [plans, resourceKind]);

  const platforms = useMemo(
    () => [...new Set(eligiblePlans.map((plan) => String(plan.platform || "").toLowerCase()).filter(Boolean))]
      .sort(),
    [eligiblePlans]
  );

  const filteredPlans = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return eligiblePlans
      .filter((plan) => {
        if (platform !== "all" && String(plan.platform || "").toLowerCase() !== platform) return false;
        if (!needle) return true;
        const haystack = [
          plan.name, plan.platform, plan.plan_type, plan.storage_type,
          plan.max_cpu, plan.max_ram, plan.max_storage, plan.price_per_hour,
          plan.price_per_month,
        ].join(" ").toLowerCase();
        return haystack.includes(needle);
      })
      .sort((a, b) => {
        const byPlatform = String(a.platform || "").localeCompare(String(b.platform || ""));
        if (byPlatform) return byPlatform;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [eligiblePlans, query, platform, mode]);

  const updateSearch = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value == null || value === "") next.delete(key);
      else next.set(key, String(value));
    });
    setSearchParams(next, { replace: true });
  };

  const chooseResourceKind = (_, nextKind) => {
    if (!nextKind) return;
    setPlatform("all");
    updateSearch({ mode: "project", resource: nextKind });
  };

  const createProjectService = useCallback((selectedPlan) => {
    setModalInitial({
      name: "",
      plan_id: planId(selectedPlan),
      plan_name: selectedPlan?.name || selectedPlan?.title || "—",
      platform: selectedPlan?.platform || "",
      max_storage: selectedPlan?.max_storage,
      max_cpu: selectedPlan?.max_cpu,
      max_ram: selectedPlan?.max_ram,
      plan: selectedPlan,
    });
    setCreatedService(null);
    setCreateOpen(true);
  }, []);

  const selectPlan = (selectedPlan) => {
    createProjectService(selectedPlan);
  };

  // Keep the existing registration return contract: after authentication the
  // chosen plan opens the service wizard directly, without another type prompt.
  useEffect(() => {
    if (searchParams.get("mode") === "ready") {
      navigate("/dashboard/v1/plans/catalog", { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    const requestedId = searchParams.get("create");
    if (!requestedId || loading || handledCreateId.current === requestedId) return;
    const selectedPlan = plans.find((plan) => planId(plan) === String(requestedId));
    if (!selectedPlan) {
      handledCreateId.current = requestedId;
      const next = new URLSearchParams(searchParams);
      next.delete("create");
      setSearchParams(next, { replace: true });
      setError(t("The selected plan is no longer available."));
      return;
    }
    handledCreateId.current = requestedId;
    createProjectService(selectedPlan);
    const next = new URLSearchParams(searchParams);
    next.delete("create");
    next.set("mode", "project");
    next.set("resource", planType(selectedPlan) === "DB" ? "db" : "app");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, loading, plans, t]);

  const closeCreate = () => {
    setCreateOpen(false);
    setModalInitial({});
  };

  const handleCreated = (result) => {
    if (!result?.serviceCreated) return;
    const data = result.data || {};
    const service = data.service || data;
    const id = service.id ?? service.pk ?? data.service_id ?? null;
    setCreatedService({
      id: id ? String(id) : "",
      name: service.name || modalInitial.name || t("New service"),
      partial: Boolean(result.partial),
    });
  };

  return (
    <Stack spacing={1.7} sx={{ minWidth: 0 }}>
      {!mode ? (
        <Box
          sx={{
            minHeight: { xs: "auto", sm: "calc(100dvh - 180px)" },
            display: "grid",
            placeItems: "center",
            py: { xs: 0.5, sm: 3.5 },
          }}
        >
          <Stack spacing={{ xs: 1.5, sm: 2.8 }} sx={{ width: "100%", maxWidth: 1060, mx: "auto" }}>
            <Stack
              spacing={{ xs: 0.8, sm: 1 }}
              alignItems={{ xs: "flex-start", sm: "center" }}
              textAlign={{ xs: "left", sm: "center" }}
              sx={{ width: "100%", position: "relative", pb: { xs: 0.2, sm: 0.5 } }}
            >
              <Stack direction="row" alignItems="center" spacing={0.65}>
                <Typography
                  variant="overline"
                  fontWeight={950}
                  letterSpacing="0.14em"
                  sx={{
                    color: "text.secondary",
                    fontSize: { xs: 9.5, sm: 10.5 },
                    lineHeight: 1.3,
                  }}
                >
                  {t("DEPLOYMENT WORKSPACE")}
                </Typography>
                <Box sx={{ width: 5, height: 5, borderRadius: "50%", bgcolor: "#ff914d", boxShadow: "0 0 0 3px rgba(255,145,77,.13)" }} />
                <Box sx={{ width: 20, height: 2, borderRadius: 2, bgcolor: "#8b7cff" }} />
                <Box sx={{ width: 9, height: 2, borderRadius: 2, bgcolor: "#42d6c7" }} />
              </Stack>
              <Typography
                component="h1"
                sx={{
                  fontSize: { xs: 23, sm: 32, md: 36 },
                  lineHeight: 1.16,
                  fontWeight: 950,
                  letterSpacing: "-0.045em",
                }}
              >
                {t("What would you like to deploy?")}
              </Typography>
              <Typography
                color="text.secondary"
                variant="body2"
                sx={{
                  maxWidth: 590,
                  lineHeight: 1.65,
                  fontSize: { xs: 12, sm: 13.5 },
                }}
              >
                {t("Choose a deployment path. You will see the relevant catalog or resource plans next.")}
              </Typography>
              <Box
                sx={{
                  mt: { xs: 0.25, sm: 0.4 },
                  width: { xs: 54, sm: 70 },
                  height: 3,
                  borderRadius: 4,
                  background: "linear-gradient(90deg, #ff914d 0 42%, #8b7cff 42% 78%, #42d6c7 78% 100%)",
                  opacity: 0.9,
                  alignSelf: { xs: "flex-start", sm: "center" },
                }}
              />
            </Stack>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
                gap: { xs: 1.4, sm: 1.8 },
                alignItems: "stretch",
              }}
            >
              <Paper
                variant="outlined"
                sx={(theme) => ({
                  minWidth: 0,
                  height: "100%",
                  borderRadius: { xs: "13px", sm: "17px" },
                  overflow: "hidden",
                  position: "relative",
                  borderColor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.28 : 0.2),
                  background: theme.palette.mode === "dark"
                    ? "linear-gradient(145deg, rgba(30,49,75,.96), rgba(17,27,43,.98) 68%)"
                    : "linear-gradient(145deg, #ffffff, #f4f7fc 72%)",
                  boxShadow: theme.palette.mode === "dark"
                    ? "inset 0 1px 0 rgba(255,255,255,.055), 0 10px 28px rgba(0,0,0,.12)"
                    : "inset 0 1px 0 rgba(255,255,255,.95), 0 10px 28px rgba(27,52,91,.065)",
                  transition: "border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease",
                  "&:hover": {
                    borderColor: "primary.main",
                    transform: { xs: "none", sm: "translateY(-4px)" },
                    boxShadow: "0 18px 42px rgba(20,45,80,0.14)",
                  },
                  "&::before": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    background: "linear-gradient(120deg, transparent 18%, rgba(255,255,255,.055) 48%, transparent 78%)",
                  },
                })}
              >
                <CardActionArea onClick={() => navigate("/dashboard/v1/plans?mode=project&resource=" + resourceKind)} sx={{ height: "100%", position: "relative" }}>
                  <Stack spacing={{ xs: 1, sm: 1.65 }} sx={{ p: { xs: 1.05, sm: 2.2 }, minHeight: { xs: 252, sm: 292 } }}>
                    <ChoiceIllustration kind="service" compact={isMobile} />
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={0.3}>
                        <Typography variant="h6" fontWeight={950} sx={{ fontSize: { xs: 17, sm: 19 }, letterSpacing: "-0.025em" }}>
                          {t("New service")}
                        </Typography>
                        <ArrowForwardRoundedIcon sx={{ fontSize: { xs: 17, sm: 21 }, color: "primary.main", flexShrink: 0 }} />
                      </Stack>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: { xs: 0.55, sm: 0.7 }, lineHeight: 1.55, fontSize: { xs: 12, sm: 13 }, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}
                      >
                        {t("Bring your own source code and choose its runtime resources.")}
                      </Typography>
                    </Box>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={0.4} sx={{ mt: "auto", minWidth: 0 }}>
                      <Typography variant="caption" color="primary.main" fontWeight={900} noWrap sx={{ fontSize: { xs: 9.2, sm: 11.5 }, minWidth: 0 }}>
                        {t("Choose an application plan")}
                      </Typography>
                      <Box sx={{ width: { xs: 5, sm: 7 }, height: { xs: 5, sm: 7 }, borderRadius: "50%", bgcolor: "primary.main", flexShrink: 0 }} />
                    </Stack>
                  </Stack>
                </CardActionArea>
              </Paper>

              <Paper
                variant="outlined"
                sx={(theme) => ({
                  minWidth: 0,
                  height: "100%",
                  borderRadius: { xs: "13px", sm: "17px" },
                  overflow: "hidden",
                  position: "relative",
                  borderColor: alpha(theme.palette.secondary.main, theme.palette.mode === "dark" ? 0.3 : 0.22),
                  background: theme.palette.mode === "dark"
                    ? "linear-gradient(145deg, rgba(44,37,72,.96), rgba(21,25,43,.98) 68%)"
                    : "linear-gradient(145deg, #ffffff, #f8f5ff 72%)",
                  boxShadow: theme.palette.mode === "dark"
                    ? "inset 0 1px 0 rgba(255,255,255,.055), 0 10px 28px rgba(0,0,0,.12)"
                    : "inset 0 1px 0 rgba(255,255,255,.95), 0 10px 28px rgba(27,52,91,.065)",
                  transition: "border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease",
                  "&:hover": {
                    borderColor: "secondary.main",
                    transform: { xs: "none", sm: "translateY(-4px)" },
                    boxShadow: "0 18px 42px rgba(68,45,110,0.14)",
                  },
                  "&::before": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    background: "linear-gradient(120deg, transparent 18%, rgba(255,255,255,.055) 48%, transparent 78%)",
                  },
                })}
              >
                <CardActionArea onClick={() => navigate("/dashboard/v1/plans/catalog")} sx={{ height: "100%", position: "relative" }}>
                  <Stack spacing={{ xs: 1, sm: 1.65 }} sx={{ p: { xs: 1.05, sm: 2.2 }, minHeight: { xs: 252, sm: 292 } }}>
                    <ChoiceIllustration kind="ready" compact={isMobile} />
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={0.3}>
                        <Typography variant="h6" fontWeight={950} sx={{ fontSize: { xs: 17, sm: 19 }, letterSpacing: "-0.025em" }}>
                          {t("Ready Apps")}
                        </Typography>
                        <ArrowForwardRoundedIcon sx={{ fontSize: { xs: 17, sm: 21 }, color: "secondary.main", flexShrink: 0 }} />
                      </Stack>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: { xs: 0.55, sm: 0.7 }, lineHeight: 1.55, fontSize: { xs: 12, sm: 13 }, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}
                      >
                        {t("Launch a curated application from the catalog.")}
                      </Typography>
                    </Box>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={0.4} sx={{ mt: "auto", minWidth: 0 }}>
                      <Typography variant="caption" color="secondary.main" fontWeight={900} noWrap sx={{ fontSize: { xs: 9.2, sm: 11.5 }, minWidth: 0 }}>
                        {t("Browse the application catalog")}
                      </Typography>
                      <Box sx={{ width: { xs: 5, sm: 7 }, height: { xs: 5, sm: 7 }, borderRadius: "50%", bgcolor: "secondary.main", flexShrink: 0 }} />
                    </Stack>
                  </Stack>
                </CardActionArea>
              </Paper>
            </Box>
          </Stack>
        </Box>
      ) : (
        <>
          <DeploymentWorkspaceBar value="project">
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              gap={{ xs: 0.35, sm: 0.7 }}
              flexWrap="nowrap"
              sx={{ width: { xs: "100%", sm: "auto" }, minWidth: 0 }}
            >
              <Stack direction="row" alignItems="center" gap={{ xs: 0.35, sm: 0.7 }} sx={{ flexShrink: 0 }}>
                <Chip
                  size="small"
                  variant="outlined"
                  label={filteredPlans.length.toLocaleString(locale) + " " + t("plans")}
                  sx={{ ...DEPLOYMENT_COUNT_CHIP_SX, flexShrink: 0 }}
                />
                <IconButton
                  onClick={() => loadPlans(true)}
                  disabled={loading || refreshing}
                  aria-label={t("Refresh plans")}
                  sx={{
                    ...DEPLOYMENT_REFRESH_BUTTON_SX,
                    width: { xs: 34, sm: 36 },
                    height: { xs: 34, sm: 36 },
                  }}
                >
                  {refreshing ? <CircularProgress size={17} /> : <RefreshRoundedIcon fontSize="small" />}
                </IconButton>
              </Stack>
              <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={{ xs: 0.25, sm: 0.75 }} flexWrap="nowrap" sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ display: { xs: "none", sm: "inline" }, whiteSpace: "nowrap" }}>
                  {t("Resource type")}:
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={resourceKind}
                  onChange={chooseResourceKind}
                  aria-label={t("Resource type")}
                  sx={{
                    flexShrink: 0,
                    "& .MuiToggleButton-root": {
                      minWidth: 0,
                      px: { xs: 0.75, sm: 1.2 },
                      py: 0.45,
                      fontSize: { xs: 10, sm: 11.5 },
                      fontWeight: 800,
                      textTransform: "none",
                      whiteSpace: "nowrap",
                    },
                  }}
                >
                  <ToggleButton value="app">{t("Application")}</ToggleButton>
                  <ToggleButton value="db">{t("Database")}</ToggleButton>
                </ToggleButtonGroup>
              </Stack>
            </Stack>
          </DeploymentWorkspaceBar>

          {createdService ? (
            <Alert
              severity={createdService.partial ? "warning" : "success"}
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => navigate(
                    createdService.id
                      ? "/dashboard/v1/services/" + createdService.id + (createdService.partial ? "/settings" : "/create")
                      : "/dashboard/v1/services"
                  )}
                  sx={{ whiteSpace: "nowrap", fontWeight: 850 }}
                >
                  {createdService.partial ? t("Finish service setup") : t("Open service")}
                </Button>
              }
            >
              {createdService.partial
                ? t("The service was created, but some storage steps need attention.")
                : t("Service created. Continue by creating its first deployment.")}
            </Alert>
          ) : null}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr) auto",
                sm: "minmax(0, 1fr) 200px",
              },
              alignItems: "center",
              gap: { xs: 0.75, sm: 1 },
              width: "100%",
              minWidth: 0,
            }}
          >
            <TextField
              fullWidth
              size="small"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={isMobile ? t("Search plans…") : t("Search plans by name, platform or resources…")}
              InputProps={{
                startAdornment: <InputAdornment position="start"><SearchRoundedIcon color="action" fontSize="small" /></InputAdornment>,
                endAdornment: query ? <InputAdornment position="end"><IconButton size="small" onClick={() => setQuery("")} aria-label={t("Clear search")}>×</IconButton></InputAdornment> : null,
              }}
              sx={DEPLOYMENT_SEARCH_FIELD_SX}
            />
            <Button
              variant="outlined"
              size="small"
              startIcon={<TuneRoundedIcon />}
              onClick={() => setPlatformFilterOpen(true)}
              sx={{
                display: { xs: "inline-flex", sm: "none" },
                minWidth: 0,
                minHeight: 46,
                flexShrink: 0,
                px: 1.1,
                borderRadius: "10px",
                fontSize: 11.5,
                fontWeight: 800,
                whiteSpace: "nowrap",
              }}
            >
              {platform === "all" ? t("Platform") : platform.toUpperCase()}
            </Button>
            <TextField
              select
              fullWidth
              size="small"
              label={t("Platform")}
              value={platform}
              onChange={(event) => setPlatform(event.target.value)}
              sx={{
                display: { xs: "none", sm: "block" },
                ...DEPLOYMENT_SEARCH_FIELD_SX,
              }}
            >
              <MenuItem value="all">{t("All platforms")}</MenuItem>
              {platforms.map((item) => (
                <MenuItem key={item} value={item}>{item.toUpperCase()}</MenuItem>
              ))}
            </TextField>
          </Box>

          {error ? (
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => loadPlans(true)}>{t("Retry")}</Button>}>
              {t(error)}
            </Alert>
          ) : null}

          {(query || platform !== "all") ? (
            <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
              <Button size="small" color="inherit" onClick={() => { setQuery(""); setPlatform("all"); }} sx={{ fontWeight: 800 }}>
                {t("Clear filters")}
              </Button>
            </Box>
          ) : null}

          {loading ? (
            <Box sx={DEPLOYMENT_CATALOG_GRID_SX}>
              {[0,1,2,3,4,5].map((key) => <Skeleton key={key} variant="rounded" height={242} />)}
            </Box>
          ) : filteredPlans.length ? (
            <Box sx={DEPLOYMENT_CATALOG_GRID_SX}>
              {filteredPlans.map((plan) => (
                <PlanCard key={planId(plan)} plan={plan} mode="project" onSelect={selectPlan} t={t} locale={locale} />
              ))}
            </Box>
          ) : (
            <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: "14px", textAlign: "center" }}>
              <SearchRoundedIcon sx={{ fontSize: 32, color: "text.disabled" }} />
              <Typography variant="subtitle1" fontWeight={900} sx={{ mt: 0.7 }}>{t("No matching plans")}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                {t("Try another platform or search term.")}
              </Typography>
              <Button variant="outlined" onClick={() => { setQuery(""); setPlatform("all"); }} sx={{ mt: 1.3, fontWeight: 850 }}>
                {t("Clear filters")}
              </Button>
            </Paper>
          )}


          <Drawer
            anchor="bottom"
            open={platformFilterOpen}
            onClose={() => setPlatformFilterOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: "block", sm: "none" },
              "& .MuiDrawer-paper": {
                maxHeight: "76dvh",
                px: 2,
                pt: 1.35,
                pb: "calc(18px + env(safe-area-inset-bottom))",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                border: "1px solid",
                borderBottom: 0,
                borderColor: "divider",
                bgcolor: "background.paper",
                overflow: "hidden",
              },
            }}
          >
            <Box sx={{ width: 38, height: 4, borderRadius: "4px", bgcolor: "action.disabled", mx: "auto", mb: 1.8 }} />
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.35 }}>
              <Typography variant="subtitle1" fontWeight={900}>{t("Filter by platform")}</Typography>
              <Chip size="small" variant="outlined" label={platforms.length.toLocaleString(locale)} />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1.3 }}>
              {t("Choose a platform to narrow the available plans.")}
            </Typography>
            <Stack spacing={0.75} sx={{ overflowY: "auto", minHeight: 0, maxHeight: "54dvh", pb: 0.5 }}>
              {["all", ...platforms].map((item) => {
                const selected = platform === item;
                return (
                  <Button
                    key={item}
                    fullWidth
                    variant={selected ? "contained" : "outlined"}
                    color={selected ? "primary" : "inherit"}
                    onClick={() => {
                      setPlatform(item);
                      setPlatformFilterOpen(false);
                    }}
                    endIcon={selected ? <CheckRoundedIcon /> : null}
                    sx={{
                      minHeight: 46,
                      justifyContent: "space-between",
                      borderRadius: "9px",
                      px: 1.5,
                      fontWeight: selected ? 850 : 700,
                      borderColor: selected ? "primary.main" : "divider",
                    }}
                  >
                    {item === "all" ? t("All platforms") : item.toUpperCase()}
                  </Button>
                );
              })}
            </Stack>
          </Drawer>

          <Suspense fallback={<Box sx={{ py: 3, display: "grid", placeItems: "center" }}><CircularProgress size={26} /></Box>}>
            <CreateServiceWizard
              open={createOpen}
              initialData={modalInitial}
              onCancel={closeCreate}
              onCreate={handleCreated}
              notifyOnSuccess
            />
          </Suspense>
        </>
      )}
    </Stack>
  );
}
