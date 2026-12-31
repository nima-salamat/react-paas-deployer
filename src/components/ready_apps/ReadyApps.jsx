import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TranslatedTextTree from "../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import {
  Alert,
  Box,
  Paper,
  Button,
  Card,
  Chip,
  CircularProgress,
  IconButton,
  CardActionArea,
  CardContent,
  Container,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import DeploymentWorkspaceBar from "../dashboard/DeploymentWorkspaceBar.jsx";
import {
  DEPLOYMENT_CATALOG_GRID_SX,
  DEPLOYMENT_COUNT_CHIP_SX,
  DEPLOYMENT_REFRESH_BUTTON_SX,
  DEPLOYMENT_SEARCH_FIELD_SX,
} from "../dashboard/deploymentCatalogStyles.js";
import { Link as RouterLink, useLocation } from "react-router-dom";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import ReadyAppBrandMark from "./ReadyAppBrandMark.jsx";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import apiRequest from "../customHooks/apiRequest";

const API_ROOT =
  "https://" +
  String(import.meta.env.VITE_API_BASE || "")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
const CATALOG_ROOT = API_ROOT + "/api/application-catalog";

function normalizeList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.results)) return data.data.results;
  if (Array.isArray(data?.data?.items)) return data.data.items;
  return [];
}

function AppLogo({ app, size = 58 }) {
  return (    <TranslatedTextTree>

    <Box
      sx={(theme) => ({
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "9px",
        display: "grid",
        placeItems: "center",
        position: "relative",
        overflow: "hidden",
        background:
          theme.palette.mode === "dark"
            ? "linear-gradient(145deg, rgba(81,129,255,.28), rgba(126,87,255,.12))"
            : "linear-gradient(145deg, rgba(81,129,255,.12), rgba(126,87,255,.08))",
        border: "1px solid",
        borderColor: alpha(theme.palette.primary.main, 0.18),
        boxShadow: "0 10px 30px rgba(0,0,0,.08)",
      })}
    >
      <ReadyAppBrandMark app={app} size={size * 0.68} />
    </Box>
    </TranslatedTextTree>
  );
}

function AppCard({ app, to }) {
  const { t } = useLocale();
  return (    <TranslatedTextTree>

    <Card
      variant="outlined"
      data-dashboard-surface="ready-app-card"
      sx={(theme) => ({
        height: "100%",
        borderRadius: "14px",
        borderColor: alpha(theme.palette.divider, theme.palette.mode === "dark" ? 0.75 : 0.9),
        backgroundColor: theme.palette.background.paper,
        overflow: "hidden",
        transition: "transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease",
        "&:hover": {
          transform: "translateY(-4px)",
          borderColor: alpha(theme.palette.primary.main, 0.34),
          boxShadow:
            theme.palette.mode === "dark"
              ? "0 18px 50px rgba(0,0,0,.24)"
              : "0 18px 50px rgba(26,39,73,.10)",
        },
      })}
    >
      <CardActionArea
        component={RouterLink}
        to={to}
        sx={{ height: "100%" }}
      >
        <CardContent sx={{ p: { xs: 2.25, md: 2.6 }, minHeight: 235, display: "flex", flexDirection: "column" }}>
          <Stack direction="row" spacing={1.6} alignItems="center">
            <AppLogo app={app} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 800 }}
              >
                {t(app.category || "Application")}
              </Typography>
              <Typography
                component="h2"
                variant="h6"
                sx={{ fontWeight: 900, letterSpacing: "-.02em", mt: .15 }}
                noWrap
              >
                {app.name}
              </Typography>
            </Box>
          </Stack>

          <Typography
            color="text.secondary"
            sx={{
              mt: 2,
              lineHeight: 1.6,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {t(app.description || "A curated application, ready to deploy.")}
          </Typography>

          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: "auto", pt: 2.6 }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
              {t(app.software_version ? "v" + app.software_version : "Managed runtime")}
            </Typography>
            <Stack direction="row" spacing={.55} alignItems="center" sx={{ color: "primary.main", fontWeight: 850 }}>
              <Typography variant="body2" sx={{ fontWeight: 850 }}>Install</Typography>
              <ArrowForwardRoundedIcon sx={{ fontSize: 17 }} />
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
    </TranslatedTextTree>
  );
}

export default function ReadyApps() {
  const { t, language } = useLocale();
  const locale = language === "fa" ? "fa-IR" : "en-US";
  const location = useLocation();
  const isPlanCatalog = location.pathname.startsWith("/dashboard/v1/plans/catalog");
  const selectedPlanId = new URLSearchParams(location.search).get("plan") || "";
  const catalogBase = isPlanCatalog
    ? "/dashboard/v1/plans/catalog"
    : location.pathname.startsWith("/dashboard/v1")
      ? "/dashboard/v1/ready-apps"
      : "/dashboard/ready-apps";
  const dashboardBase = location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard";
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedPlanLoading, setSelectedPlanLoading] = useState(false);
  const [selectedPlanError, setSelectedPlanError] = useState("");
  const [apps, setApps] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!isPlanCatalog || !selectedPlanId) {
      setSelectedPlan(null);
      setSelectedPlanError("");
      return undefined;
    }
    let active = true;
    setSelectedPlanLoading(true);
    setSelectedPlanError("");
    apiRequest({
      method: "GET",
      url: API_ROOT + "/plans/",
      params: { id: selectedPlanId },
    }).then((response) => {
      if (active) setSelectedPlan(response?.data?.data || response?.data || null);
    }).catch((requestError) => {
      if (!active) return;
      setSelectedPlan(null);
      setSelectedPlanError(String(
        requestError?.response?.data?.detail ||
        requestError?.response?.data?.error ||
        "The selected resource plan could not be loaded."
      ));
    }).finally(() => {
      if (active) setSelectedPlanLoading(false);
    });
    return () => { active = false; };
  }, [isPlanCatalog, selectedPlanId]);

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await apiRequest({ method: "GET", url: CATALOG_ROOT + "/apps/" });
      if (!mountedRef.current) return;
      setApps(normalizeList(response.data));
    } catch (err) {
      if (mountedRef.current) setError(String(err?.response?.data?.detail || err?.response?.data?.error || "Couldn't load the app library."));
    } finally {
      if (mountedRef.current) {
        if (background) setRefreshing(false);
        else setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!error || loading || refreshing) return undefined;
    const timer = window.setTimeout(() => load(true), 12000);
    return () => window.clearTimeout(timer);
  }, [error, loading, refreshing, load]);

  const appGridSx = isPlanCatalog
    ? DEPLOYMENT_CATALOG_GRID_SX
    : {
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", lg: "repeat(3,minmax(0,1fr))" },
        gap: 2,
      };

  const visibleApps = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...apps]
      .filter((app) => {
        if (!needle) return true;
        const haystack = [
          app?.name,
          app?.description,
          app?.category,
          ...(app?.tags || []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(needle);
      })
      .sort((a, b) => {
        if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [apps, query]);

  return (    <TranslatedTextTree>

    <Container maxWidth="lg" sx={{ py: isPlanCatalog ? 0 : { xs: 1.25, md: 1.75 } }}>
      <Stack spacing={isPlanCatalog ? 1.7 : 1.6}>
        {isPlanCatalog ? (
          <DeploymentWorkspaceBar value="ready">
            <Stack
              direction="row"
              spacing={0.7}
              alignItems="center"
              sx={{ width: { xs: "100%", sm: "auto" }, minWidth: 0 }}
            >
              <Chip
                size="small"
                variant="outlined"
                label={visibleApps.length.toLocaleString(locale) + " " + t("Apps").toLocaleLowerCase(locale)}
                sx={{ ...DEPLOYMENT_COUNT_CHIP_SX, flexShrink: 0 }}
              />
              <IconButton
                size="small"
                onClick={() => load(true)}
                disabled={loading || refreshing}
                aria-label={t("Refresh")}
                title={t("Refresh")}
                sx={DEPLOYMENT_REFRESH_BUTTON_SX}
              >
                {refreshing ? <CircularProgress size={18} /> : <RefreshRoundedIcon fontSize="small" />}
              </IconButton>
              <Button
                component={RouterLink}
                to={dashboardBase + "/ready-apps/installations"}
                variant="outlined"
                size="small"
                startIcon={<Inventory2OutlinedIcon />}
                sx={{
                  flex: { xs: 1, sm: "initial" },
                  minWidth: 0,
                  minHeight: 36,
                  borderRadius: "9px",
                  px: 1.35,
                  fontWeight: 850,
                }}
              >
                Installed Apps
              </Button>
            </Stack>
          </DeploymentWorkspaceBar>
        ) : null}
        {isPlanCatalog && selectedPlanId ? (
          <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "14px", bgcolor: "background.paper" }}>
            {selectedPlanLoading ? (
              <Skeleton variant="rounded" height={54} />
            ) : selectedPlanError ? (
              <Alert severity="error" action={<Button color="inherit" size="small" component={RouterLink} to="/dashboard/v1/plans/catalog">Choose another plan</Button>}>
                {selectedPlanError}
              </Alert>
            ) : selectedPlan ? (
              <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" gap={1.25}>
                <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
                  <Box sx={{ width: 38, height: 38, borderRadius: "9px", display: "grid", placeItems: "center", bgcolor: "action.hover", border: "1px solid", borderColor: "divider" }}>
                    <PlatformIcon platformKey={selectedPlan.platform} label={selectedPlan.platform} size={23} />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="primary.main" fontWeight={850}>SELECTED RESOURCE PLAN</Typography>
                    <Typography fontWeight={900} noWrap>{selectedPlan.name || selectedPlan.title}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {String(selectedPlan.platform || "").toUpperCase()} · {selectedPlan.max_cpu} vCPU · {selectedPlan.max_ram} MB RAM · {selectedPlan.max_storage} GB
                    </Typography>
                  </Box>
                </Stack>
                <Button component={RouterLink} to="/dashboard/v1/plans?mode=ready" variant="outlined" size="small" sx={{ fontWeight: 850, flexShrink: 0 }}>
                  Change plan
                </Button>
              </Stack>
            ) : null}
          </Paper>
        ) : null}
        <TextField
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search apps"
          fullWidth
          size="small"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon sx={{ color: "text.secondary" }} />
              </InputAdornment>
            ),
          }}
          sx={isPlanCatalog
            ? DEPLOYMENT_SEARCH_FIELD_SX
            : {
                width: "100%",
                "& .MuiOutlinedInput-root": {
                  borderRadius: "10px",
                  bgcolor: "background.paper",
                },
              }}
        />

        {error && (
          <Alert
            severity="error"
            sx={{ borderRadius: "12px" }}
            action={<Button color="inherit" size="small" onClick={() => load(true)} disabled={loading || refreshing}>Retry</Button>}
          >
            {error}
          </Alert>
        )}

        {loading || (refreshing && apps.length === 0) ? (
          <Box sx={appGridSx}>
            {Array.from({ length: 6 }).map((_, index) => (
              <Card key={index} variant="outlined" sx={{ borderRadius: "14px", p: 2.5 }}>
                <Stack spacing={1.5}>
                  <Skeleton variant="rounded" width={58} height={58} />
                  <Skeleton variant="rounded" width="52%" height={28} />
                  <Skeleton variant="rounded" width="90%" height={18} />
                  <Skeleton variant="rounded" width="76%" height={18} />
                </Stack>
              </Card>
            ))}
          </Box>
        ) : error && apps.length === 0 ? (
          <Card variant="outlined" sx={{ borderRadius: "14px", p: { xs: 3.5, md: 5.5 }, textAlign: "center" }}>
            <AppsRoundedIcon sx={{ fontSize: 42, color: "text.disabled" }} />
            <Typography sx={{ mt: 1.4, fontWeight: 900 }}>App library unavailable</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>We couldn’t retrieve the app catalog.</Typography>
            <Button variant="contained" startIcon={<RefreshRoundedIcon />} onClick={() => load(true)} disabled={refreshing} sx={{ mt: 2, borderRadius: "9px" }}>Try again</Button>
          </Card>
        ) : visibleApps.length === 0 ? (
          <Card
            variant="outlined"
            sx={{ borderRadius: "14px", p: { xs: 3.5, md: 5.5 }, textAlign: "center" }}
          >
            <AppsRoundedIcon sx={{ fontSize: 42, color: "text.disabled" }} />
            <Typography sx={{ mt: 1.4, fontWeight: 900 }}>
              {query ? "No matching apps" : "No apps available"}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>
              {query ? "Try a different search." : "The library is empty right now."}
            </Typography>
          </Card>
        ) : (
          <Box sx={appGridSx}>
            {visibleApps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                to={catalogBase + "/" + encodeURIComponent(app.id) + location.search}
              />
            ))}
          </Box>
        )}
      </Stack>
    </Container>
    </TranslatedTextTree>
  );
}
