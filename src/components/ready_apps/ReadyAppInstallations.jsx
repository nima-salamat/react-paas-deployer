import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TranslatedTextTree from "../../i18n/TranslatedTextTree.jsx";
import {
  Alert,
  Box,
  CircularProgress,
  Button,
  Card,
  CardActionArea,
  Container,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  TextField,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import HourglassTopRoundedIcon from "@mui/icons-material/HourglassTopRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import ReadyAppBrandMark from "./ReadyAppBrandMark.jsx";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { Link as RouterLink, useLocation } from "react-router-dom";
import apiRequest from "../customHooks/apiRequest";

const API_ROOT =
  "https://" +
  String(import.meta.env.VITE_API_BASE || "")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
const ROOT = API_ROOT + "/api/application-catalog";
const TERMINAL = new Set(["running", "stopped", "failed", "cancelled"]);

function isDeletionPending(installation) {
  return (
    String(installation?.stage || "").toLowerCase() === "deletion_pending" ||
    installation?.error_code === "APPLICATION_DELETION_PENDING"
  );
}

function listFrom(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.results)) return data.data.results;
  if (Array.isArray(data?.data?.items)) return data.data.items;
  return [];
}

function statusLabel(status, deletionPending) {
  if (deletionPending) return "Cleaning up";
  const value = String(status || "pending").toLowerCase();
  if (value === "running") return "Running";
  if (value === "failed") return "Failed";
  if (value === "cancelled") return "Cancelled";
  if (value === "degraded") return "Needs attention";
  if (value === "stopped") return "Ready App stopped";
  return "Deploying";
}

function statusTone(status, deletionPending) {
  if (deletionPending) return "warning";
  const value = String(status || "").toLowerCase();
  if (value === "running") return "success";
  if (value === "failed") return "error";
  if (value === "degraded") return "warning";
  if (value === "stopped") return "default";
  return "primary";
}

function StatusIcon({ status, deleting }) {
  if (deleting) return <HourglassTopRoundedIcon sx={{ fontSize: 15 }} />;
  if (status === "running") return <CheckCircleRoundedIcon sx={{ fontSize: 15 }} />;
  if (status === "degraded") return <ErrorOutlineRoundedIcon color="warning" sx={{ fontSize: 15 }} />;
  if (status === "failed") return <ErrorOutlineRoundedIcon sx={{ fontSize: 15 }} />;
  if (status === "stopped") return <CheckCircleRoundedIcon color="disabled" sx={{ fontSize: 15 }} />;
  return <HourglassTopRoundedIcon sx={{ fontSize: 15 }} />;
}

function AppMark({ app, installation }) {
  return (    <TranslatedTextTree>

    <Box
      sx={(theme) => ({
        width: 54,
        height: 54,
        borderRadius: "12px",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        flexShrink: 0,
        color: "primary.main",
        bgcolor:
          theme.palette.mode === "dark"
            ? "linear-gradient(145deg, rgba(81,129,255,.2), rgba(126,87,255,.11))"
            : "linear-gradient(145deg, rgba(81,129,255,.08), rgba(126,87,255,.05))",
        border: "1px solid",
        borderColor: alpha(theme.palette.primary.main, .18),
        boxShadow: "0 8px 24px rgba(0,0,0,.07)",
      })}
    >
      <ReadyAppBrandMark app={app || { id: installation?.catalog_id, name: installation?.catalog_id || "Application" }} size={36} />
    </Box>
    </TranslatedTextTree>
  );
}

function InstallationCard({ installation, app, dashboardBase }) {
  const status = String(installation?.status || "pending").toLowerCase();
  const deleting =
    String(installation?.stage || "").toLowerCase() === "deletion_pending" ||
    installation?.error_code === "APPLICATION_DELETION_PENDING";
  const host =
    installation?.application_url
      ?.replace(/^https?:\/\//i, "")
      .replace(/\/$/, "") || "";

  const tone = statusTone(status, deleting);

  return (    <TranslatedTextTree>

    <Card
      variant="outlined"
      sx={(theme) => ({
        borderRadius: "14px",
        overflow: "hidden",
        borderColor: alpha(theme.palette.divider, .86),
        transition: "transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease",
        "&:hover": {
          transform: "translateY(-3px)",
          borderColor: alpha(theme.palette.primary.main, .35),
          boxShadow:
            theme.palette.mode === "dark"
              ? "0 18px 50px rgba(0,0,0,.22)"
              : "0 18px 50px rgba(26,39,73,.09)",
        },
      })}
    >
      <CardActionArea
        component={RouterLink}
        to={dashboardBase + "/ready-apps/installations/" + encodeURIComponent(installation.id)}
      >
        <Box sx={{ p: { xs: 2.1, md: 2.4 } }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <AppMark app={app} installation={installation} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 800 }}
              >
                {installation.catalog_id || "App"}
              </Typography>
              <Typography sx={{ mt: .25, fontWeight: 900, fontSize: 18 }} noWrap>
                {installation.name}
              </Typography>
            </Box>

            <Box
              sx={(theme) => ({
                display: "inline-flex",
                alignItems: "center",
                gap: .45,
                px: 1,
                py: .55,
                borderRadius: 999,
                color: theme.palette[tone]?.main || theme.palette.primary.main,
                bgcolor: alpha(theme.palette[tone]?.main || theme.palette.primary.main, .1),
                fontSize: 11,
                fontWeight: 850,
                flexShrink: 0,
              })}
            >
              <StatusIcon status={status} deleting={deleting} />
              {statusLabel(status, deleting)}
            </Box>
          </Stack>

          {host && status === "running" && !deleting ? (
            <Stack direction="row" spacing={.6} alignItems="center" sx={{ mt: 2, minWidth: 0 }}>
              <OpenInNewRoundedIcon sx={{ fontSize: 16, color: "primary.main", flexShrink: 0 }} />
              <Typography
                variant="body2"
                color="text.secondary"
                noWrap
                sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}
              >
                {host}
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              {installation.software_version ? `v${installation.software_version}` : "Managed app"}
            </Typography>
          )}
        </Box>
      </CardActionArea>

      <Box sx={{ px: 2.1, pb: 1.8 }}>
        <Button
          component={RouterLink}
          to={dashboardBase + "/ready-apps/installations/" + encodeURIComponent(installation.id)}
          endIcon={<ArrowForwardRoundedIcon />}
          sx={{ fontWeight: 850, borderRadius: "9px", px: .7 }}
        >
          Open
        </Button>
      </Box>
    </Card>
    </TranslatedTextTree>
  );
}

export default function ReadyAppInstallations() {
  const location = useLocation();
  const dashboardBase = location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard";
  const appCatalogEntry = dashboardBase === "/dashboard/v1" ? "/dashboard/v1/plans/catalog" : "/dashboard/ready-apps";
  const [installations, setInstallations] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [appsWarning, setAppsWarning] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError("");
    setAppsWarning("");
    try {
      const [installationResult, appsResult] = await Promise.allSettled([
        apiRequest({ method: "GET", url: ROOT + "/installations/" }),
        apiRequest({ method: "GET", url: ROOT + "/apps/" }),
      ]);
      if (!mountedRef.current) return;
      if (installationResult.status === "rejected") throw installationResult.reason;
      setInstallations(listFrom(installationResult.value.data));
      if (appsResult.status === "fulfilled") {
        setApps(listFrom(appsResult.value.data));
      } else {
        setApps([]);
        setAppsWarning("The app catalog could not load; deployment status is still available.");
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(
          String(
            err?.response?.data?.detail ||
              err?.response?.data?.error ||
              "Couldn't load installed apps."
          )
        );
      }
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

  const filteredInstallations = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return installations;
    return installations.filter((item) => {
      const searchable = [
        item?.name,
        item?.catalog_id,
        item?.software_version,
        item?.status,
        item?.stage,
        item?.application_url,
      ].filter(Boolean).join(" ").toLowerCase();
      return searchable.includes(term);
    });
  }, [installations, searchQuery]);

  const active = useMemo(
    () =>
      installations.some((item) => {
        const status = String(item?.status || "").toLowerCase();
        return !TERMINAL.has(status) || String(item?.stage || "").toLowerCase() === "deletion_pending";
      }),
    [installations]
  );

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => load(true), 4000);
    return () => window.clearInterval(timer);
  }, [active, load]);

  useEffect(() => {
    if ((!error && !appsWarning) || loading || refreshing) return undefined;
    const timer = window.setTimeout(() => load(true), 12000);
    return () => window.clearTimeout(timer);
  }, [error, appsWarning, loading, refreshing, load]);

  return (    <TranslatedTextTree>

    <Container maxWidth="lg" sx={{ py: { xs: 1.25, sm: 2 } }}>
      <Stack spacing={{ xs: 1.5, sm: 2 }}>
        <Paper
          variant="outlined"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            p: { xs: 0.65, sm: 0.8 },
            borderRadius: "12px",
            borderColor: "divider",
            bgcolor: "background.paper",
            boxShadow: "0 3px 12px rgba(15,23,42,.035)",
          }}
        >
          <TextField
            fullWidth
            size="small"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search installed apps…"
            inputProps={{ "aria-label": "Search installed apps" }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon sx={{ fontSize: 19, color: "text.secondary" }} />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                  >
                    <CloseRoundedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
            sx={{
              minWidth: 0,
              "& .MuiOutlinedInput-root": {
                minHeight: 40,
                borderRadius: "9px",
                bgcolor: "action.hover",
                "& fieldset": { borderColor: "transparent" },
                "&:hover fieldset": { borderColor: "divider" },
                "&.Mui-focused fieldset": { borderColor: "primary.main" },
              },
              "& .MuiOutlinedInput-input": {
                py: 1,
                fontSize: { xs: 12.5, sm: 13.5 },
              },
            }}
          />
          <IconButton
            aria-label="Refresh installed apps"
            title={refreshing ? "Refreshing…" : "Refresh"}
            onClick={() => load(true)}
            disabled={loading || refreshing}
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "9px",
              bgcolor: "background.paper",
            }}
          >
            {refreshing ? <CircularProgress size={17} /> : <RefreshRoundedIcon fontSize="small" />}
          </IconButton>
        </Paper>

        {error && (
          <Alert
            severity="error"
            sx={{ borderRadius: "12px" }}
            action={<Button color="inherit" size="small" onClick={() => load(true)} disabled={loading || refreshing}>Retry</Button>}
          >
            {error}
          </Alert>
        )}

        {appsWarning && (
          <Alert
            severity="warning"
            sx={{ borderRadius: "12px" }}
            action={<Button color="inherit" size="small" onClick={() => load(true)} disabled={loading || refreshing}>Retry</Button>}
          >
            {appsWarning}
          </Alert>
        )}

        {loading || (refreshing && installations.length === 0) ? (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", lg: "repeat(3,minmax(0,1fr))" },
              gap: 2,
            }}
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <Card key={index} variant="outlined" sx={{ borderRadius: "14px", p: 2.4 }}>
                <Stack spacing={1.5}>
                  <Skeleton variant="rounded" width={54} height={54} />
                  <Skeleton variant="rounded" width="60%" height={26} />
                  <Skeleton variant="rounded" width="72%" height={18} />
                </Stack>
              </Card>
            ))}
          </Box>
        ) : installations.length === 0 && error ? (
          <Card variant="outlined" sx={{ borderRadius: "14px", p: { xs: 3.5, md: 5.5 }, textAlign: "center" }}>
            <AppsRoundedIcon sx={{ fontSize: 42, color: "text.disabled" }} />
            <Typography sx={{ mt: 1.4, fontWeight: 900 }}>Installed apps unavailable</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>We couldn’t retrieve your installations.</Typography>
            <Button variant="contained" startIcon={<RefreshRoundedIcon />} onClick={() => load(true)} disabled={refreshing} sx={{ mt: 2, borderRadius: "9px" }}>Try again</Button>
          </Card>
        ) : filteredInstallations.length === 0 && installations.length > 0 ? (
          <Card variant="outlined" sx={{ borderRadius: "14px", p: { xs: 3, sm: 4 }, textAlign: "center" }}>
            <SearchRoundedIcon sx={{ fontSize: 36, color: "text.disabled" }} />
            <Typography sx={{ mt: 1, fontWeight: 850 }}>No installed apps match your search.</Typography>
            <Button size="small" onClick={() => setSearchQuery("")} sx={{ mt: 1 }}>Clear search</Button>
          </Card>
        ) : installations.length === 0 ? (
          <Card
            variant="outlined"
            sx={{ borderRadius: "14px", p: { xs: 4, md: 6 }, textAlign: "center" }}
          >
            <AppsRoundedIcon sx={{ fontSize: 44, color: "text.disabled" }} />
            <Typography sx={{ mt: 1.5, fontWeight: 900, fontSize: 19 }}>
              Nothing deployed yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>
              Choose an app from the library to get started.
            </Typography>
            <Button
              component={RouterLink}
              to={appCatalogEntry}
              variant="contained"
              sx={{ mt: 2, borderRadius: "9px", fontWeight: 850 }}
            >
              {dashboardBase === "/dashboard/v1" ? "Plans & deploy" : "Browse apps"}
            </Button>
          </Card>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", lg: "repeat(3,minmax(0,1fr))" },
              gap: 2,
            }}
          >
            {filteredInstallations.map((installation) => (
              <InstallationCard
                key={installation.id}
                installation={installation}
                app={apps.find((item) => String(item?.id) === String(installation?.catalog_id))}
                dashboardBase={dashboardBase}
              />
            ))}
          </Box>
        )}
      </Stack>
    </Container>
    </TranslatedTextTree>
  );
}
