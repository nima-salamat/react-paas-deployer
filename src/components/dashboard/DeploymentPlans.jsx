import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, InputAdornment,
  MenuItem, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useNavigate, useSearchParams } from "react-router-dom";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import StorageRoundedIcon from "@mui/icons-material/StorageRounded";
import MemoryRoundedIcon from "@mui/icons-material/MemoryRounded";
import DeveloperBoardRoundedIcon from "@mui/icons-material/DeveloperBoardRounded";
import apiRequest from "../customHooks/apiRequest";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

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
        width: 27, height: 27, borderRadius: 1.6, flexShrink: 0,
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
        minWidth: 0, height: "100%", display: "flex", flexDirection: "column",
        p: { xs: 1.55, sm: 1.8 }, borderRadius: 2.75,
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
        <Box sx={{ width: 38, height: 38, flexShrink: 0, borderRadius: 1.9, display: "grid", placeItems: "center", bgcolor: "action.hover", border: "1px solid", borderColor: "divider" }}>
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
              sx={{ flexShrink: 0, borderRadius: 1.8, fontWeight: 900, whiteSpace: "nowrap" }}
            >
              {t(mode === "ready" ? "Browse apps" : isDatabase ? "Create database" : "Use plan")}
            </Button>
          </Stack>
        </Box>
      </Box>
    </Paper>
  );
}

export default function DeploymentPlans() {
  const navigate = useNavigate();
  const { t, language } = useLocale();
  const locale = language === "fa" ? "fa-IR" : "en-US";
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = ["ready", "project"].includes(searchParams.get("mode")) ? searchParams.get("mode") : "";
  const resourceKind = searchParams.get("resource") === "db" ? "db" : "app";

  const [plans, setPlans] = useState([]);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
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

    if (mode === "ready") {
      // The Ready Apps resolver accepts Docker APP or READY plans as its base plan.
      return platformKey === "docker" && (type === "APP" || type === "READY");
    }
    if (resourceKind === "db") {
      return type === "DB" && isDatabasePlatform(platformKey);
    }
    return type === "APP" && !isDatabasePlatform(platformKey);
  }), [plans, mode, resourceKind]);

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
        if (mode === "ready" && planType(a) !== planType(b)) {
          return planType(a) === "READY" ? -1 : 1;
        }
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

  const chooseMode = (_, nextMode) => {
    if (!nextMode) return;
    setPlatform("all");
    updateSearch({
      mode: nextMode,
      resource: nextMode === "project" ? resourceKind : null,
    });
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
    if (mode === "ready") {
      const next = new URLSearchParams(searchParams);
      next.set("mode", "ready");
      next.set("plan", planId(selectedPlan));
      next.delete("resource");
      navigate("/dashboard/v1/plans/catalog?" + next.toString());
      return;
    }
    createProjectService(selectedPlan);
  };

  // Keep the existing registration return contract: after authentication the
  // chosen plan opens the service wizard directly, without another type prompt.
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
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" color="primary.main" fontWeight={900} letterSpacing="0.1em">
            {t("DEPLOYMENT")}
          </Typography>
          <Typography component="h1" sx={{ fontSize: { xs: 23, sm: 26 }, lineHeight: 1.2, fontWeight: 950, letterSpacing: "-0.035em" }}>
            {t("Plans & deploy")}
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" gap={0.7}>
          {mode ? <Chip size="small" variant="outlined" label={filteredPlans.length.toLocaleString(locale) + " " + t("plans")} /> : null}
          <IconButton onClick={() => loadPlans(true)} disabled={loading || refreshing} aria-label={t("Refresh plans")} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
            {refreshing ? <CircularProgress size={18} /> : <RefreshRoundedIcon fontSize="small" />}
          </IconButton>
        </Stack>
      </Stack>

      <Paper variant="outlined" sx={{ p: { xs: 1.2, sm: 1.5 }, borderRadius: 2.75, minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ display: "block", mb: 0.8 }}>
          {t("What are you deploying?")}
        </Typography>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={mode}
          onChange={chooseMode}
          size="large"
          aria-label={t("Deployment type")}
          sx={{
            gap: 0.8,
            "& .MuiToggleButtonGroup-grouped": {
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "10px !important",
              px: { xs: 1, sm: 1.6 },
              py: 1,
              minWidth: 0,
              justifyContent: "flex-start",
              textTransform: "none",
              "&.Mui-selected": {
                color: "primary.main",
                bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.16 : 0.07),
                borderColor: "primary.main",
              },
            },
          }}
        >
          <ToggleButton value="project">
            <Stack direction="row" alignItems="center" spacing={1}>
              <TerminalRoundedIcon fontSize="small" />
              <Box sx={{ textAlign: "start" }}>
                <Typography variant="body2" fontWeight={900}>{t("My project")}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" }, whiteSpace: "normal", lineHeight: 1.3 }}>
                  {t("Bring your own source code and choose its runtime resources.")}
                </Typography>
              </Box>
            </Stack>
          </ToggleButton>
          <ToggleButton value="ready">
            <Stack direction="row" alignItems="center" spacing={1}>
              <AppsRoundedIcon fontSize="small" />
              <Box sx={{ textAlign: "start" }}>
                <Typography variant="body2" fontWeight={900}>{t("Ready Apps")}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" }, whiteSpace: "normal", lineHeight: 1.3 }}>
                  {t("Launch a curated application from the catalog.")}
                </Typography>
              </Box>
            </Stack>
          </ToggleButton>
        </ToggleButtonGroup>

        {!mode ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.05 }}>
            {t("Choose one of these paths first. The matching resource plans will appear here.")}
          </Typography>
        ) : null}

        {mode === "project" ? (
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 1.15 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Resource type")}:</Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={resourceKind}
              onChange={chooseResourceKind}
              aria-label={t("Resource type")}
              sx={{ "& .MuiToggleButton-root": { px: 1.2, py: 0.45, fontSize: 11.5, fontWeight: 800, textTransform: "none" } }}
            >
              <ToggleButton value="app">{t("Application")}</ToggleButton>
              <ToggleButton value="db">{t("Database")}</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        ) : (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.05 }}>
            {t("Choose a compatible Docker plan. Plans for managed database components are selected separately when configuring the Ready App.")}
          </Typography>
        )}
      </Paper>

      {mode ? (
        <>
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

      <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
        <TextField
          fullWidth
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("Search plans by name, platform or resources…")}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchRoundedIcon color="action" fontSize="small" /></InputAdornment>,
            endAdornment: query ? <InputAdornment position="end"><IconButton size="small" onClick={() => setQuery("")} aria-label={t("Clear search")}>×</IconButton></InputAdornment> : null,
          }}
        />
        <TextField
          select
          size="small"
          label={t("Platform")}
          value={platform}
          onChange={(event) => setPlatform(event.target.value)}
          sx={{ minWidth: { xs: "100%", sm: 190 } }}
        >
          <MenuItem value="all">{t("All platforms")}</MenuItem>
          {platforms.map((item) => (
            <MenuItem key={item} value={item}>{item.toUpperCase()}</MenuItem>
          ))}
        </TextField>
      </Stack>

      {error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => loadPlans(true)}>{t("Retry")}</Button>}>
          {t(error)}
        </Alert>
      ) : null}

      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Box>
          <Typography variant="subtitle1" fontWeight={900}>
            {t(mode === "ready" ? "Ready App-compatible plans" : resourceKind === "db" ? "Database plans" : "Application plans")}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {filteredPlans.length.toLocaleString(locale)} {t("matching plans")}
          </Typography>
        </Box>
        {(query || platform !== "all") ? (
          <Button size="small" color="inherit" onClick={() => { setQuery(""); setPlatform("all"); }} sx={{ fontWeight: 800 }}>
            {t("Clear filters")}
          </Button>
        ) : null}
      </Stack>

      {loading ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", xl: "repeat(3,minmax(0,1fr))" }, gap: 1.35 }}>
          {[0,1,2,3,4,5].map((key) => <Skeleton key={key} variant="rounded" height={242} />)}
        </Box>
      ) : filteredPlans.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", xl: "repeat(3,minmax(0,1fr))" }, gap: 1.35, alignItems: "stretch" }}>
          {filteredPlans.map((plan) => (
            <PlanCard key={planId(plan)} plan={plan} mode={mode} onSelect={selectPlan} t={t} locale={locale} />
          ))}
        </Box>
      ) : (
        <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: 2.75, textAlign: "center" }}>
          <SearchRoundedIcon sx={{ fontSize: 32, color: "text.disabled" }} />
          <Typography variant="subtitle1" fontWeight={900} sx={{ mt: 0.7 }}>{t("No matching plans")}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
            {t(mode === "ready" ? "No Ready App-compatible Docker plans are available." : "Try another platform or search term.")}
          </Typography>
          <Button variant="outlined" onClick={() => { setQuery(""); setPlatform("all"); }} sx={{ mt: 1.3, fontWeight: 850 }}>
            {t("Clear filters")}
          </Button>
        </Paper>
      )}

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
      ) : null}
    </Stack>
  );
}
