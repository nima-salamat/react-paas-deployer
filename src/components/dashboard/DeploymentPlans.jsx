import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, InputAdornment, MenuItem, Paper,
  Skeleton, Stack, TextField, Typography,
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
import SpeedRoundedIcon from "@mui/icons-material/SpeedRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import apiRequest from "../customHooks/apiRequest";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const CreateServiceWizard = lazy(() => import("../plans/CreateDeploymentModal.jsx"));
const API_ROOT = ("https://" + String(import.meta.env.VITE_API_BASE || "").replace(/^https?:\/\//, "")).replace(/\/+$/, "");
const PLANS_ROOT = API_ROOT + "/plans/";
const DATABASE_RE = /postgres|postgresql|mysql|mariadb|mongo|mongodb|redis|sqlite|elastic|elasticsearch|cassandra|cockroach|memcached|neo4j|influx|clickhouse|timescale|rabbitmq|kafka/i;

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

function isDatabase(plan) {
  return String(plan?.plan_type || "").toUpperCase() === "DB" ||
    DATABASE_RE.test(String(plan?.platform || "")) ||
    DATABASE_RE.test(String(plan?.plan_type || ""));
 }

function money(value, locale) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return amount.toLocaleString(locale, { maximumFractionDigits: 3 }) + " Toman";
}

function PlanMetric({ icon: Icon, label, value }) {
  return (
    <Stack direction="row" spacing={0.8} alignItems="center" sx={{ minWidth: 0 }}>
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

function PlanCard({ plan, onChoose, t, locale }) {
  const theme = useTheme();
  const database = isDatabase(plan);
  const typeLabel = database ? t("Database") : t("Application");
  return (
    <Paper
      variant="outlined"
      sx={{
        minWidth: 0, height: "100%", display: "flex", flexDirection: "column",
        p: { xs: 1.65, sm: 1.9 }, borderRadius: 3,
        transition: "transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease",
        "&:hover": {
          transform: "translateY(-2px)",
          borderColor: "primary.main",
          boxShadow: theme.palette.mode === "dark"
            ? "0 12px 32px rgba(0,0,0,0.22)"
            : "0 12px 32px rgba(28,53,93,0.09)",
        },
      }}
    >
      <Stack direction="row" alignItems="flex-start" spacing={1.1}>
        <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: "action.hover", border: "1px solid", borderColor: "divider" }}>
          <PlatformIcon platformKey={plan.platform} label={plan.platform} size={24} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Stack direction="row" alignItems="center" gap={0.65} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" fontWeight={900} noWrap>{t(plan.name || "Unnamed plan")}</Typography>
            {plan.plan_type ? <Chip size="small" label={String(plan.plan_type).toUpperCase()} variant="outlined" sx={{ height: 20, fontSize: 9.5, fontWeight: 850 }} /> : null}
          </Stack>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block", mt: 0.2 }}>
            {String(plan.platform || "—").toUpperCase()} · {typeLabel} · {t(plan.storage_type || "Storage")}
          </Typography>
        </Box>
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 1.4, mt: 2.1 }}>
        <PlanMetric icon={SpeedRoundedIcon} label="CPU" value={plan.max_cpu != null ? plan.max_cpu + " vCPU" : "—"} />
        <PlanMetric icon={MemoryRoundedIcon} label="RAM" value={plan.max_ram != null ? Number(plan.max_ram).toLocaleString(locale) + " MB" : "—"} />
        <PlanMetric icon={StorageRoundedIcon} label="Storage" value={plan.max_storage != null ? plan.max_storage + " GB" : "—"} />
        <PlanMetric icon={AccessTimeRoundedIcon} label={t("Billing")} value={t("Hourly")} />
      </Box>

      <Box sx={{ mt: "auto", pt: 1.8 }}>
        <Divider sx={{ mb: 1.45 }} />
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary">{t("Price per hour")}</Typography>
            <Typography variant="subtitle1" fontWeight={950} sx={{ fontVariantNumeric: "tabular-nums" }}>
              {money(plan.price_per_hour, locale)}
            </Typography>
            {plan.price_per_hour != null && Number.isFinite(Number(plan.price_per_hour)) ? (
              <Typography variant="caption" color="text.secondary">
                ≈ {money(Number(plan.price_per_hour) * 730, locale)} / {t("month")} · {t("Estimated at 730 hours")}
              </Typography>
            ) : null}
          </Box>
          <Chip size="small" color={database ? "info" : "primary"} variant="outlined" label={typeLabel} sx={{ fontWeight: 800 }} />
        </Stack>
        <Button fullWidth variant="contained" onClick={() => onChoose(plan)} endIcon={<ArrowForwardRoundedIcon />} sx={{ mt: 1.4, borderRadius: 2, fontWeight: 900 }}>
          {t("Choose plan")}
        </Button>
      </Box>
    </Paper>
  );
}

function DeploymentChoice({ title, description, icon: Icon, onClick, accent = "primary" }) {
  const theme = useTheme();
  return (
    <Paper
      variant="outlined"
      sx={{
        minWidth: 0, borderRadius: 3, overflow: "hidden",
        transition: "border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease",
        "&:hover": { borderColor: accent + ".main", transform: "translateY(-2px)", boxShadow: "0 12px 28px rgba(15,23,42,0.08)" },
      }}
    >
      <Button
        fullWidth
        onClick={onClick}
        color="inherit"
        sx={{ minHeight: 176, p: 2.2, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between", textAlign: "start", whiteSpace: "normal" }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" width="100%">
          <Box sx={{
            width: 46, height: 46, borderRadius: 2.2,
            display: "grid", placeItems: "center",
            bgcolor: alpha(theme.palette[accent].main, theme.palette.mode === "dark" ? 0.18 : 0.09),
            color: theme.palette[accent].main,
          }}>
            <Icon sx={{ fontSize: 24 }} />
          </Box>
          <ArrowForwardRoundedIcon sx={{ color: "text.disabled" }} />
        </Stack>
        <Box sx={{ mt: 2, width: "100%" }}>
          <Typography variant="subtitle1" fontWeight={900}>{title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.55, lineHeight: 1.7 }}>{description}</Typography>
        </Box>
      </Button>
    </Paper>
  );
}

export default function DeploymentPlans() {
  const navigate = useNavigate();
  const { t, language } = useLocale();
  const locale = language === "fa" ? "fa-IR" : "en-US";
  const [searchParams, setSearchParams] = useSearchParams();
  const [plans, setPlans] = useState([]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [platform, setPlatform] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createdService, setCreatedService] = useState(null);
  const [modalInitial, setModalInitial] = useState({});
  const requestId = useRef(0);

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
      setPlans(all);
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

  useEffect(() => {
    const requestedPlanId = searchParams.get("create");
    if (!requestedPlanId || loading) return;
    const requestedPlan = plans.find((plan) => planId(plan) === String(requestedPlanId));
    const next = new URLSearchParams(searchParams);
    next.delete("create");
    setSearchParams(next, { replace: true });
    if (requestedPlan) {
      setSelectedPlan(requestedPlan);
      setChoiceOpen(true);
    } else {
      setError(t("The selected plan is no longer available."));
    }
  }, [searchParams, setSearchParams, loading, plans, t]);

  const platforms = useMemo(
    () => [...new Set(plans.map((plan) => String(plan.platform || "").trim()).filter(Boolean))].sort(),
    [plans]
  );

  const filteredPlans = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return plans
      .filter((plan) => {
        const database = isDatabase(plan);
        if (kind === "apps" && database) return false;
        if (kind === "databases" && !database) return false;
        if (platform !== "all" && String(plan.platform || "").toLowerCase() !== platform) return false;
        if (!needle) return true;
        const haystack = [
          plan.name, plan.platform, plan.plan_type, plan.storage_type,
          plan.max_cpu, plan.max_ram, plan.max_storage, plan.price_per_hour,
        ].join(" ").toLowerCase();
        return haystack.includes(needle);
      })
      .sort((a, b) => {
        const byPlatform = String(a.platform || "").localeCompare(String(b.platform || ""));
        if (byPlatform) return byPlatform;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [plans, query, kind, platform]);

  const choosePlan = (plan) => {
    setSelectedPlan(plan);
    setChoiceOpen(true);
  };

  const createBlankService = () => {
    const id = planId(selectedPlan);
    setModalInitial({
      name: "",
      plan_id: id,
      plan_name: selectedPlan?.name || selectedPlan?.title || "—",
      platform: selectedPlan?.platform || "",
      max_storage: selectedPlan?.max_storage,
      max_cpu: selectedPlan?.max_cpu,
      max_ram: selectedPlan?.max_ram,
      plan: selectedPlan,
    });
    setChoiceOpen(false);
    setCreateOpen(true);
  };

  const useReadyApp = () => {
    const id = planId(selectedPlan);
    setChoiceOpen(false);
    navigate("/dashboard/v1/plans/catalog?plan=" + encodeURIComponent(id));
  };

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

  const clearFilters = () => {
    setQuery("");
    setKind("all");
    setPlatform("all");
  };

  const selectedIsDatabase = selectedPlan ? isDatabase(selectedPlan) : false;

  return (
    <Stack spacing={2.2} sx={{ minWidth: 0 }}>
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

      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3, bgcolor: "background.paper" }}>
        <Stack direction={{ xs: "column", md: "row" }} alignItems={{ xs: "stretch", md: "center" }} justifyContent="space-between" gap={1.5}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" fontWeight={900}>{t("Choose a resource plan")}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
              {t("Search and compare the resources before choosing what to deploy.")}
            </Typography>
          </Box>
          <Stack direction="row" alignItems="center" gap={0.8}>
            <Chip size="small" variant="outlined" label={plans.length.toLocaleString(locale) + " " + t("plans available")} />
            <IconButton onClick={() => loadPlans(true)} disabled={loading || refreshing} aria-label={t("Refresh plans")} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
              {refreshing ? <CircularProgress size={18} /> : <RefreshRoundedIcon fontSize="small" />}
            </IconButton>
          </Stack>
        </Stack>

        <TextField
          fullWidth
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("Search plans by name, platform or resources…")}
          size="small"
          sx={{ mt: 1.8, "& .MuiOutlinedInput-root": { borderRadius: 2.2, bgcolor: "background.default" } }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchRoundedIcon color="action" /></InputAdornment>,
            endAdornment: query ? <InputAdornment position="end"><IconButton size="small" onClick={() => setQuery("")} aria-label={t("Clear search")}>×</IconButton></InputAdornment> : null,
          }}
        />

        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" gap={1.1} sx={{ mt: 1.35 }}>
          <Stack direction="row" gap={0.7} flexWrap="wrap" useFlexGap>
            {[
              ["all", "All plans"],
              ["apps", "Applications"],
              ["databases", "Databases"],
            ].map(([value, label]) => (
              <Chip
                key={value}
                clickable
                color={kind === value ? "primary" : "default"}
                variant={kind === value ? "filled" : "outlined"}
                onClick={() => setKind(value)}
                label={t(label)}
                sx={{ fontWeight: 850 }}
              />
            ))}
          </Stack>
          <TextField
            select
            size="small"
            label={t("Platform")}
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
            sx={{ minWidth: { xs: "100%", sm: 180 }, "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
          >
            <MenuItem value="all">{t("All platforms")}</MenuItem>
            {platforms.map((item) => <MenuItem key={item} value={item.toLowerCase()}>{item}</MenuItem>)}
          </TextField>
        </Stack>
      </Paper>

      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Box>
          <Typography variant="subtitle1" fontWeight={900}>{t("Available plans")}</Typography>
          <Typography variant="caption" color="text.secondary">
            {filteredPlans.length.toLocaleString(locale)} {t("matching plans")}
          </Typography>
        </Box>
        {(query || kind !== "all" || platform !== "all") ? (
          <Button size="small" color="inherit" onClick={clearFilters} sx={{ fontWeight: 800 }}>{t("Clear filters")}</Button>
        ) : null}
      </Stack>

      {error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => loadPlans(true)}>{t("Retry")}</Button>}>
          {t(error)}
        </Alert>
      ) : null}

      {loading ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", xl: "repeat(3,minmax(0,1fr))" }, gap: 1.5 }}>
          {[0,1,2,3,4,5].map((key) => <Skeleton key={key} variant="rounded" height={270} />)}
        </Box>
      ) : filteredPlans.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", xl: "repeat(3,minmax(0,1fr))" }, gap: 1.5, alignItems: "stretch" }}>
          {filteredPlans.map((plan) => <PlanCard key={planId(plan)} plan={plan} onChoose={choosePlan} t={t} locale={locale} />)}
        </Box>
      ) : (
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, borderRadius: 3, textAlign: "center" }}>
          <SearchRoundedIcon sx={{ fontSize: 34, color: "text.disabled" }} />
          <Typography variant="subtitle1" fontWeight={900} sx={{ mt: 0.8 }}>{t("No matching plans")}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.45 }}>{t("Try another search or clear your filters.")}</Typography>
          <Button variant="outlined" onClick={clearFilters} sx={{ mt: 1.5, fontWeight: 850 }}>{t("Clear filters")}</Button>
        </Paper>
      )}

      <Dialog open={choiceOpen} onClose={() => setChoiceOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ pb: 0.8 }}>
          <Typography variant="overline" color="primary.main" fontWeight={900}>{t("NEXT STEP")}</Typography>
          <Typography variant="h6" fontWeight={950}>{t("What do you want to deploy?")}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.55 }}>
            {t("Your selected resource plan will be carried into the deployment flow.")}
          </Typography>
        </DialogTitle>
        <DialogContent>
          {selectedPlan ? (
            <Paper variant="outlined" sx={{ mt: 1.2, mb: 2, p: 1.5, borderRadius: 2.5, bgcolor: "action.hover" }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <PlatformIcon platformKey={selectedPlan.platform} label={selectedPlan.platform} size={25} />
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" fontWeight={900}>{selectedPlan.name || selectedPlan.title}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {String(selectedPlan.platform || "").toUpperCase()} · {selectedPlan.max_cpu} vCPU · {selectedPlan.max_ram} MB RAM · {selectedPlan.max_storage} GB
                  </Typography>
                </Box>
                <Chip label={money(selectedPlan.price_per_hour, locale) + " / hr"} size="small" color="primary" variant="outlined" />
              </Stack>
            </Paper>
          ) : null}

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))" }, gap: 1.35 }}>
            <DeploymentChoice
              title={t("Start with a blank service")}
              description={t("Create an empty service with this plan. Then open its workspace to add a ZIP package, configure the runtime, inspect the project and create deployments.")}
              icon={TerminalRoundedIcon}
              onClick={createBlankService}
            />
            <DeploymentChoice
              title={t("Use a Ready App")}
              description={t("Choose a curated application from the catalog. The selected plan is pre-applied to a compatible component; additional services can use their own plans.")}
              icon={AppsRoundedIcon}
              onClick={useReadyApp}
              accent="secondary"
            />
          </Box>
          {selectedIsDatabase ? (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              {t("This is a database resource plan. It can be used for a standalone database service or a compatible database component in a Ready App.")}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setChoiceOpen(false)} color="inherit">{t("Back to plans")}</Button>
        </DialogActions>
      </Dialog>

      <Suspense fallback={<Box sx={{ py: 4, display: "grid", placeItems: "center" }}><CircularProgress size={28} /></Box>}>
        <CreateServiceWizard
          open={createOpen}
          initialData={modalInitial}
          onCancel={closeCreate}
          onCreate={handleCreated}
          notifyOnSuccess
        />
      </Suspense>
    </Stack>
  );
}
