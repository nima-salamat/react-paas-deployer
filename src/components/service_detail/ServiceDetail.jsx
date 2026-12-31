import React, { useEffect, useMemo, useRef, useCallback, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import apiRequest from "../customHooks/apiRequest";
import TranslatedTextTree from "../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Button,
  useTheme,
  Snackbar,
  Alert,
  CircularProgress,
  useMediaQuery,
  Paper,
  Stack,
} from "@mui/material";

import TabSidebar from "./components/TabSidebar";
import GlobalServiceControls from "./components/GlobalServiceControls";
import OverviewPanel from "./components/OverviewPanel";
import CreateDeployPanel from "./components/CreateDeployPanel";
import LogsPanel from "./components/LogsPanel";
import SettingsPanel from "./components/SettingsPanel";
import ServiceSharingPanel from "./components/ServiceSharingPanel";
import ShellPanel from "./components/ShellPanel";
import MobileNavFab from "./components/MobileNavFab";
import MobileServiceHeader from "./components/MobileServiceHeader";
import DashboardNavbar from "../dashboard/DashboardNavbar.jsx";
import useServiceLogs from "./hooks/useServiceLogs";
import useDeployLogs from "./hooks/useDeployLogs";

import {
  API_BASE,
  DEPLOY_BASE,
  DEPLOY_DOWNLOAD_BASE,
  SERVICE_BASE,
  SERVICE_ACTION_ROOT,
  NETWORK_API_ROOT,
  VOLUME_API_ROOT,
  PLANS_BASE,
  DEFAULT_REFRESH_INTERVAL_MS,
  MUTABLE_DB_CONFIG_KEYS,
} from "./constants";

import {
  getDeployPlatform,
  isDbPlatform,
  getDbCredentialRotationPolicy,
  buildConfigPayload,
  parseDeployConfig,
  mergeObjects,
  downloadTextFile,
  getDeployEntryText,
} from "./utils";
import { getApiErrorMessage, getApiErrorMeta } from "./errorUtils";

const SERVICE_DETAIL_GLASS_PRESETS = {
  frosted: { fill: 1, saturation: 155, border: 0.09, highlightLight: 0.58, highlightDark: 0.09, wash: 0.025, shadow: "frosted" },
  floating: { fill: 0.82, saturation: 180, border: 0.17, highlightLight: 0.76, highlightDark: 0.12, wash: 0.045, shadow: "floating" },
  "edge-lit": { fill: 0.84, saturation: 168, border: 0.34, highlightLight: 0.88, highlightDark: 0.17, wash: 0.08, shadow: "edge-lit" },
  smoked: { fill: 1.12, saturation: 118, border: 0.12, highlightLight: 0.24, highlightDark: 0.045, wash: 0.018, shadow: "smoked" },
  layered: { fill: 0.88, saturation: 172, border: 0.14, highlightLight: 0.7, highlightDark: 0.13, wash: 0.05, shadow: "layered" },
  clear: { fill: 0.66, saturation: 142, border: 0.065, highlightLight: 0.46, highlightDark: 0.06, wash: 0.018, shadow: "clear" },
};

// Service Detail cards keep their light effects inside their own borders.
// External blur shadows on adjacent translucent cards stack together and read
// as one large halo, so these presets use inset lighting only.
const SERVICE_DETAIL_GLASS_SHADOWS = (dark) => ({
  frosted: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.065), inset 0 -1px 0 rgba(0,0,0,0.14)"
    : "inset 0 1px 0 rgba(255,255,255,0.78), inset 0 -1px 0 rgba(35,60,100,0.055)",
  floating: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.18), inset 0 0 22px rgba(96,165,250,0.035)"
    : "inset 0 1px 0 rgba(255,255,255,0.94), inset 0 -1px 0 rgba(40,65,100,0.055), inset 0 0 22px rgba(47,102,255,0.025)",
  "edge-lit": dark
    ? "inset 0 0 0 1px rgba(138,180,255,0.17), inset 0 1px 0 rgba(255,255,255,0.16), inset 0 0 18px rgba(96,165,250,0.055)"
    : "inset 0 0 0 1px rgba(47,102,255,0.14), inset 0 1px 0 rgba(255,255,255,0.96), inset 0 0 18px rgba(47,102,255,0.035)",
  smoked: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.2)"
    : "inset 0 1px 0 rgba(255,255,255,0.62), inset 0 -1px 0 rgba(31,48,75,0.055)",
  layered: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.2), inset 0 0 16px rgba(96,165,250,0.035)"
    : "inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -1px 0 rgba(35,60,100,0.055), inset 0 0 16px rgba(47,102,255,0.025)",
  clear: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.055), inset 0 -1px 0 rgba(0,0,0,0.12)"
    : "inset 0 1px 0 rgba(255,255,255,0.68), inset 0 -1px 0 rgba(34,54,88,0.035)",
});

function getServiceDetailGlassTokens(appearance, surfaceId, theme) {
  const definition = surfaceId === "navbar"
    ? { defaults: { style: "floating", blur: null, radius: 20, opacity: 0.62 } }
    : { defaults: { style: "frosted", blur: null, radius: 14, opacity: 0.62 } };
  const config = appearance?.surfaces?.[surfaceId] || definition.defaults;
  const preset = SERVICE_DETAIL_GLASS_PRESETS[config.style] || SERVICE_DETAIL_GLASS_PRESETS.frosted;
  const dark = theme.palette.mode === "dark";
  const opacity = Math.min(0.96, Math.max(0.12, Number(config.opacity ?? definition.defaults.opacity) * preset.fill));
  const paperFill = alpha(theme.palette.background.paper, opacity);
  const highlight = alpha(theme.palette.common.white, dark ? preset.highlightDark : preset.highlightLight);
  const colorWash = alpha(theme.palette.primary.main, preset.wash);
  const background = config.style === "smoked"
    ? "linear-gradient(145deg, " + alpha(dark ? "#060d19" : "#dfe7f2", Math.min(0.9, opacity)) + ", " + paperFill + " 72%)"
    : "linear-gradient(145deg, " + highlight + " 0%, " + paperFill + " 54%, " + colorWash + " 100%)";

  return {
    blur: (config.blur == null ? appearance.blur : config.blur) + "px",
    radius: config.radius + "px",
    saturation: preset.saturation + "%",
    background,
    border: alpha(config.style === "edge-lit" ? theme.palette.primary.main : theme.palette.text.primary, preset.border),
    shadow: SERVICE_DETAIL_GLASS_SHADOWS(dark)[preset.shadow],
  };
}
import ServiceErrorAlert from "./components/ServiceErrorAlert";
import { alpha } from "@mui/material/styles";
import { DASHBOARD_APPEARANCE_EVENT, getDashboardBackgroundAsset, readDashboardAppearance } from "../dashboard/dashboardAppearance.js";

export default function ServiceDetail({ themeMode = "system", onThemeModeChange }) {
  const { t } = useLocale();
  const { id, section } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dashboardBase = location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard";
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const [dashboardAppearance, setDashboardAppearance] = useState(readDashboardAppearance);
  const serviceDetailPageRef = useRef(null);

  useEffect(() => {
    const syncAppearance = () => setDashboardAppearance(readDashboardAppearance());
    window.addEventListener(DASHBOARD_APPEARANCE_EVENT, syncAppearance);
    window.addEventListener("storage", syncAppearance);
    return () => {
      window.removeEventListener(DASHBOARD_APPEARANCE_EVENT, syncAppearance);
      window.removeEventListener("storage", syncAppearance);
    };
  }, []);

  // Backdrop filters are expensive paint/compositing effects. Only blur top-level
  // Paper surfaces inside or close to the active scroll viewport. Nested Paper
  // surfaces keep their glass fill and border without stacking more blur layers.
  useEffect(() => {
    const page = serviceDetailPageRef.current;
    if (!page) return undefined;

    if (typeof IntersectionObserver === "undefined") {
      page.setAttribute("data-service-detail-glass-fallback", "true");
      return () => page.removeAttribute("data-service-detail-glass-fallback");
    }

    const scrollRoot = page.closest('[data-dashboard-v1-scroll="content"]');
    const observedSurfaces = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.setAttribute("data-service-detail-glass-visible", "true");
        } else {
          entry.target.removeAttribute("data-service-detail-glass-visible");
        }
      });
    }, {
      root: scrollRoot || null,
      rootMargin: "160px 0px",
      threshold: 0,
    });

    const observePaper = (node) => {
      if (!node || node.nodeType !== 1 || !node.matches?.(".MuiPaper-root")) return;
      if (node.hasAttribute("data-service-detail-glass-exempt")) return;
      if (node.parentElement?.closest(".MuiPaper-root")) return;
      if (observedSurfaces.has(node)) return;
      observedSurfaces.add(node);
      observer.observe(node);
    };

    const observeTree = (node) => {
      observePaper(node);
      node.querySelectorAll?.(".MuiPaper-root").forEach(observePaper);
    };

    const unobserveTree = (node) => {
      if (!node || node.nodeType !== 1) return;
      const removedSurfaces = [];
      if (node.matches?.(".MuiPaper-root")) removedSurfaces.push(node);
      node.querySelectorAll?.(".MuiPaper-root").forEach((surface) => removedSurfaces.push(surface));
      removedSurfaces.forEach((surface) => {
        if (!observedSurfaces.delete(surface)) return;
        observer.unobserve(surface);
        surface.removeAttribute("data-service-detail-glass-visible");
      });
    };

    observeTree(page);

    const mutationObserver = typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver((records) => {
          records.forEach((record) => {
            record.removedNodes.forEach(unobserveTree);
            record.addedNodes.forEach(observeTree);
          });
        });
    mutationObserver?.observe(page, { childList: true, subtree: true });

    return () => {
      mutationObserver?.disconnect();
      observer.disconnect();
      observedSurfaces.forEach((surface) => {
        surface.removeAttribute("data-service-detail-glass-visible");
      });
    };
  }, []);

  const detailGlass = useMemo(
    () => getServiceDetailGlassTokens(dashboardAppearance, "card", theme),
    [dashboardAppearance, theme]
  );
  const navbarGlass = useMemo(
    () => getServiceDetailGlassTokens(dashboardAppearance, "navbar", theme),
    [dashboardAppearance, theme]
  );

  // Seed from list navigation so the page paints immediately without waiting for network.
  const serviceSeed = useMemo(() => {
    const seed = location.state?.serviceSeed;
    if (!seed) return null;
    const seedId = seed.id ?? seed.pk;
    if (seedId == null || String(seedId) !== String(id)) return null;
    return seed;
  }, [location.state, id]);

  const [activeTab, setActiveTab] = useState("overview");
  // Distinguish hash changes caused by the Settings section observer from
  // intentional deep-links. Observer-driven hash changes must never trigger
  // another smooth scroll, otherwise scrolling creates a scroll/hash feedback loop.
  const settingsHashChangeSourceRef = useRef("route");

  const SERVICE_TAB_VALUES = useMemo(
    () => ["overview", "create", "logs", "settings", "sharing", "shell"],
    []
  );

  const normalizeServiceTab = useCallback((value) => {
    const normalized = String(value || "").trim().toLowerCase();
    return SERVICE_TAB_VALUES.includes(normalized) ? normalized : null;
  }, [SERVICE_TAB_VALUES]);

  const navigateToServiceTab = useCallback((tab, hash = "", options = {}) => {
    if (!id) return;
    const normalizedTab = normalizeServiceTab(tab) || "overview";
    const normalizedHash = String(hash || "").trim().replace(/^#/, "");
    const target = {
      pathname: `${dashboardBase}/services/${id}/${normalizedTab}`,
      hash: normalizedHash ? `#${encodeURIComponent(normalizedHash)}` : "",
    };
    const sameLocation =
      location.pathname === target.pathname &&
      location.hash === target.hash;

    if (!sameLocation) {
      navigate(target, {
        replace: Boolean(options.replace),
        state: location.state,
      });
    }
  }, [id, location.hash, location.pathname, location.state, navigate, normalizeServiceTab]);

  const handleServiceTabChange = useCallback((tab, hash = "") => {
    const normalizedTab = normalizeServiceTab(tab);
    if (!normalizedTab) return;
    setActiveTab(normalizedTab);
    navigateToServiceTab(normalizedTab, hash);
  }, [navigateToServiceTab, normalizeServiceTab]);

  const handleSettingsSectionChange = useCallback((hash) => {
    if (activeTab !== "settings") return;
    const normalizedHash = String(hash || "").trim().replace(/^#/, "");
    if (!normalizedHash) return;
    // This hash is produced by IntersectionObserver while the user scrolls.
    // Mark it so the deep-link effect below updates the URL without
    // immediately calling scrollIntoView() again.
    settingsHashChangeSourceRef.current = "observer";
    navigateToServiceTab("settings", normalizedHash, { replace: true });
  }, [activeTab, navigateToServiceTab]);
  const [shareAccess, setShareAccess] = useState({ loading: true, is_owner: false, permissions: null });
  const meId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user") || localStorage.getItem("me");
      if (raw) {
        const u = JSON.parse(raw);
        return u?.id ?? u?.pk ?? null;
      }
    } catch { /* */ }
    return null;
  }, []);


  const [refreshIntervalMs, setRefreshIntervalMs] = useState(DEFAULT_REFRESH_INTERVAL_MS);
  const [intervalMenuAnchor, setIntervalMenuAnchor] = useState(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const [service, setService] = useState(serviceSeed);
  const [planDetail, setPlanDetail] = useState(null);
  const [networkDetail, setNetworkDetail] = useState(null);
  const [attachedVolumes, setAttachedVolumes] = useState([]);
  const [volumeCapabilities, setVolumeCapabilities] = useState(null);
  const [availableNetworks, setAvailableNetworks] = useState([]);
  const [availableVolumes, setAvailableVolumes] = useState([]);
  const [databaseBindings, setDatabaseBindings] = useState([]);
  const [databaseResources, setDatabaseResources] = useState([]);
  const [catalogDatabaseDependencies, setCatalogDatabaseDependencies] = useState([]);
  const [databaseLoading, setDatabaseLoading] = useState(false);
  const [databaseActionLoading, setDatabaseActionLoading] = useState(false);
  const [selectedNetworkId, setSelectedNetworkId] = useState("");
  const [selectedVolumeId, setSelectedVolumeId] = useState("");
  const [volumeFiles, setVolumeFiles] = useState([]);
  const [filesDialogOpen, setFilesDialogOpen] = useState(false);
  const [volumeActionLoading, setVolumeActionLoading] = useState(false);
  const [networkActionLoading, setNetworkActionLoading] = useState(false);

  const [availablePlans, setAvailablePlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansLoadError, setPlansLoadError] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [planActionLoading, setPlanActionLoading] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(null);

  const [deploys, setDeploys] = useState([]);
  const [pageInfo, setPageInfo] = useState({ next: null, previous: null, count: 0, page: 1 });
  const [deploysLoading, setDeploysLoading] = useState(false);

  const [error, setErrorState] = useState(null);
  const [errorMeta, setErrorMeta] = useState(null);
  const [snackbar, setSnackbar] = useState(null);

  const [name, setName] = useState("");
  const [version, setVersion] = useState("");
  const [config, setConfig] = useState("");
  const [zipFile, setZipFile] = useState(null);
  const [createPlatform, setCreatePlatform] = useState("docker");
  const [createDbFields, setCreateDbFields] = useState({ root_password: "", password: "", username: "", database: "", port: "", env: "" });

  const [submitting, setSubmitting] = useState(false);
  const [actionState, setActionState] = useState({});
  const [rebuildLoading, setRebuildLoading] = useState(false);
  const [forceCancelLoading, setForceCancelLoading] = useState(false);
  const [editingDeployId, setEditingDeployId] = useState(null);
  const [editData, setEditData] = useState({ name: "", version: "", config: "", platform: "docker" });
  const [editOriginalName, setEditOriginalName] = useState("");
  const [editZipFile, setEditZipFile] = useState(null);
  const [editDbFields, setEditDbFields] = useState({ root_password: "", password: "", username: "", database: "", port: "", env: "" });
  const [editDbOriginalFields, setEditDbOriginalFields] = useState({ root_password: "", password: "", username: "", database: "", port: "", env: "" });

  const [confirmDialog, setConfirmDialog] = useState({ open: false, type: null, deployId: null, title: "", message: "", loading: false });
  const [serviceLoading, setServiceLoading] = useState(false);

  const [serviceRunning, setServiceRunning] = useState(null);
  const [serviceCpu, setServiceCpu] = useState(null);
  const [serviceRam, setServiceRam] = useState(null);
  const [serviceStatusLoadingManual, setServiceStatusLoadingManual] = useState(false);
  const [serviceStatusError, setServiceStatusError] = useState(null);

  const setError = useCallback((value, fallback = "Something went wrong.") => {
    if (value == null || value === "") {
      setErrorState(null);
      setErrorMeta(null);
      return;
    }
    const source = typeof value === "string" ? { message: value } : value;
    setErrorState(t(getApiErrorMessage(source, fallback)));
    setErrorMeta(getApiErrorMeta(source, fallback));
  }, [t]);

  const clearError = useCallback(() => {
    setErrorState(null);
    setErrorMeta(null);
  }, []);

  const mountedRef = useRef(false);
  const fetchIdRef = useRef(0);
  const fetchDeploysLock = useRef(false);
  const refreshIntervalRef = useRef(null);
  const pageInfoRef = useRef(pageInfo);
  const autoRefreshBusyRef = useRef(false);
  const zipInputRef = useRef(null);
  const editZipInputRef = useRef(null);

  // runtime service logs: useServiceLogs hook (single source of truth)
  const serviceLogs = useServiceLogs({
    serviceId: id,
    enabled: Boolean(id) && activeTab === "logs",
  });

  // deploy logs: dedicated hook (WS + poll fallback)
  const [deployLogDeployId, setDeployLogDeployId] = useState("");
  const deployLogManualSelectRef = useRef(false);
  const deployLogDeployIdRef = useRef("");
  useEffect(() => {
    deployLogDeployIdRef.current = deployLogDeployId;
  }, [deployLogDeployId]);

  const currentDeployStatus = (() => {
    if (!deployLogDeployId) return "";
    const d = deploys.find((x) => String(x.id ?? x.pk ?? "") === String(deployLogDeployId));
    return d?.status || "";
  })();

  const deployLogsHook = useDeployLogs({
    deployId: deployLogDeployId,
    enabled: Boolean(deployLogDeployId) && activeTab === "logs",
    serviceStatus: service?.status,
    deployStatus: currentDeployStatus,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest({
          method: "GET",
          url: `${SERVICE_ACTION_ROOT}services/${id}/access/`,
        });
        if (cancelled) return;
        const data = res?.data || {};
        setShareAccess({
          loading: false,
          is_owner: Boolean(data.is_owner),
          permissions: data.permissions || {},
          share_id: data.share_id || null,
        });
      } catch {
        if (!cancelled) {
          // If access API fails, fall back to comparing service.user with meId
          // so the real owner is not locked out of Select / Create.
          setShareAccess((prev) => ({
            loading: false,
            is_owner: false,
            permissions: prev?.permissions || {},
            share_id: prev?.share_id || null,
          }));
        }
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  // True owner: access API says so, OR service.user matches logged-in user.
  // Prevents lockout when /access/ fails or is_owner is miscomputed.
  const effectiveIsOwner = useMemo(() => {
    if (shareAccess.is_owner) return true;
    if (!meId || !service) return false;
    const ownerId =
      service.user_id ??
      service.user?.id ??
      service.user?.pk ??
      (typeof service.user === "string" || typeof service.user === "number"
        ? service.user
        : null);
    return ownerId != null && String(ownerId) === String(meId);
  }, [shareAccess.is_owner, service, meId]);

  // Selection permission is separate from permission to execute or manage runtime.
  // A share recipient may choose a candidate without being allowed to start it.
  const canStartService = effectiveIsOwner || Boolean(shareAccess.permissions?.can_start);
  const canRebuildService = effectiveIsOwner || Boolean(shareAccess.permissions?.can_rebuild);
  const canStopService = effectiveIsOwner || Boolean(shareAccess.permissions?.can_stop);
  const canViewMetricsService = effectiveIsOwner || Boolean(shareAccess.permissions?.can_view_metrics);
  const canForceCancelService = effectiveIsOwner;

  const catalogManaged = Boolean(
    service?.source_kind === "catalog" || service?.application_instance_id
  );
  const managedAppLabel = String(
    service?.source_config?.catalog_id ||
    service?.catalog_id ||
    service?.application_instance?.catalog_id ||
    "Ready App"
  ).replace(/-with-(postgres|postgresql|mariadb|mysql|worker|redis)/gi, "").replace(/[-_]+/g, " ").trim();

  const allowedTabs = useMemo(() => {
    if (shareAccess.loading && !effectiveIsOwner) return ["overview"];
    if (effectiveIsOwner || shareAccess.is_owner) {
      return ["overview", "create", "logs", "settings", "sharing", "shell"];
    }
    const p = shareAccess.permissions || {};
    const tabs = ["overview"];
    if (p.can_deploy_add) tabs.push("create");
    if (p.can_view_logs || p.can_view_deploy_logs) tabs.push("logs");
    if (p.can_change_config || p.can_network_change || p.can_volume_attach || p.can_volume_add) tabs.push("settings");
    if (p.can_shell) tabs.push("shell");
    return tabs;
  }, [catalogManaged, shareAccess, effectiveIsOwner]);

  const urlTab = normalizeServiceTab(section);

  useEffect(() => {
    if (shareAccess.loading) return;

    const targetTab =
      urlTab && allowedTabs.includes(urlTab)
        ? urlTab
        : allowedTabs[0] || "overview";

    if (activeTab !== targetTab) {
      setActiveTab(targetTab);
    }

    const canonicalPath = `${dashboardBase}/services/${id}/${targetTab}`;
    const hasValidSection = Boolean(urlTab && allowedTabs.includes(urlTab));
    const targetHash = hasValidSection ? location.hash : "";

    if (
      location.pathname !== canonicalPath ||
      (!hasValidSection && location.hash)
    ) {
      navigateToServiceTab(targetTab, targetHash, { replace: true });
    }
  }, [
    activeTab,
    allowedTabs,
    id,
    location.hash,
    location.pathname,
    navigateToServiceTab,
    normalizeServiceTab,
    section,
    shareAccess.loading,
    urlTab,
    catalogManaged,
  ]);

  useEffect(() => {
    if (section !== "settings" || activeTab !== "settings" || !location.hash) return;

    // The Settings IntersectionObserver writes hashes as the user naturally
    // scrolls. Do not treat those changes as new deep-links: doing so would
    // call scrollIntoView() and pull the viewport back to the observed section.
    if (settingsHashChangeSourceRef.current === "observer") {
      settingsHashChangeSourceRef.current = "route";
      return;
    }

    const rawHash = location.hash.slice(1);
    let hashId = rawHash;
    try {
      hashId = decodeURIComponent(rawHash);
    } catch {
      /* keep raw hash */
    }
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(hashId)) return;

    const scrollToHash = () => {
      const target = document.getElementById(hashId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    const first = window.requestAnimationFrame(scrollToHash);
    const second = window.setTimeout(scrollToHash, 120);
    return () => {
      window.cancelAnimationFrame(first);
      window.clearTimeout(second);
    };
  }, [activeTab, location.hash, section]);



  useEffect(() => {
    deployLogDeployIdRef.current = deployLogDeployId;
  }, [deployLogDeployId]);

  const safeSetSnackbar = useCallback((severity, message) => {
    setSnackbar({ severity, message: t(message) });
  }, [t]);

  const handleDownloadZip = useCallback(async (deploy) => {
    const deployId = deploy?.id ?? deploy?.pk;
    if (!deployId) return;

    if (!deploy?.zip_file) {
      safeSetSnackbar("info", "This deploy has no ZIP file.");
      return;
    }

    try {
      const url = `${DEPLOY_BASE}${deployId}/download/`;

      const resp = await apiRequest({
        method: "GET",
        url,
        responseType: "blob",
      });

      const disposition = resp.headers["content-disposition"] || "";
      let filename = `${deploy.name || "deploy"}-${deploy.version || "file"}.zip`;
      const match = disposition.match(/filename="?([^"]+)"?/i);
      if (match?.[1]) filename = match[1];

      const blobUrl = URL.createObjectURL(
        new Blob([resp.data], { type: "application/zip" })
      );
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);

      safeSetSnackbar("success", "Download started.");
    } catch (err) {
      const status = err?.response?.status;
      safeSetSnackbar(
        "error",
        getApiErrorMessage(
          err,
          status === 404
            ? "The deployment file was not found."
            : "Could not download the deployment file."
        )
      );
    }
  }, [safeSetSnackbar]);

  const appendServiceLogEntries = useCallback(() => { /* migrated to useServiceLogs */ }, []);

  const checkDeployNameAvailable = useCallback(
    async (candidate) => {
      const name = String(candidate || "").trim();
      if (!name) return { ok: false, detail: "Name is required." };
      if (name.length < 4) return { ok: false, detail: "Name must be at least 4 characters." };
      if (editingDeployId && name === editOriginalName) return { ok: true, detail: "Unchanged." };

      try {
        const resp = await apiRequest({
          method: "GET",
          url: `${DEPLOY_BASE}name_is_available/`,
          params: { name, service_id: String(id), ...(editingDeployId ? { exclude_id: String(editingDeployId) } : {}) },
        });
        const data = resp?.data ?? resp;
        const ok = data?.result === true || data?.result === "true";
        return { ok, detail: data?.detail || (ok ? "The name is free." : "That name has already been taken.") };
      } catch (err) {
        return {
          ok: false,
          detail: getApiErrorMessage(err, "Could not verify name availability."),
        };
      }
    },
    [editingDeployId, editOriginalName]
  );

  const fetchService = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) {
      clearError();
      setServiceLoading(true);
    }

    try {
      const resp = await apiRequest({ method: "GET", url: `${SERVICE_BASE}${id}/` });
      if (!mountedRef.current) return;

      setService((prev) => {
        const merged = mergeObjects(prev ?? {}, resp.data ?? {});
        return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
      });

      const plan = resp.data?.plan;
      if (plan && typeof plan === "object") {
        setPlanDetail((prev) => {
          const merged = mergeObjects(prev ?? {}, plan);
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
      } else if (plan) {
        try {
          const p = await apiRequest({
            method: "GET",
            url: `${PLANS_BASE}?id=${String(plan)}`,
          });
          const responseData = p?.data;
          const payload = responseData?.data && typeof responseData.data === "object"
            ? responseData.data
            : responseData;
          const candidates = Array.isArray(payload)
            ? payload
            : Array.isArray(payload?.results)
              ? payload.results
              : Array.isArray(payload?.items)
                ? payload.items
                : [];
          const match = candidates.find((item) => String(item?.id ?? item?.pk ?? "") === String(plan));
          const resolvedPlan = match || (
            payload && typeof payload === "object" && !Array.isArray(payload) &&
            !Array.isArray(payload.results) && !Array.isArray(payload.items) ? payload : null
          );
          if (mountedRef.current && resolvedPlan) setPlanDetail(resolvedPlan);
        } catch (err) {
          if (mountedRef.current) {
            setError(err, "Could not load the service plan.");
          }
        }
      }

      const net = resp.data?.network;
      if (net && typeof net === "object") {
        setNetworkDetail((prev) => {
          const merged = mergeObjects(prev ?? {}, net);
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
      } else if (net) {
        try {
          const n = await apiRequest({
            method: "GET",
            url: `${NETWORK_API_ROOT}${String(net)}/`,
          });
          if (mountedRef.current) setNetworkDetail(n.data);
        } catch (err) {
          if (mountedRef.current) {
            setError(err, "Could not load the service network.");
          }
        }
      }
    } catch (err) {
      if (!silent) setError(err, "Failed to load service information.");
    } finally {
      if (!silent && mountedRef.current) setServiceLoading(false);
    }
  }, [id, clearError]);

  const fetchDeploys = useCallback(async (page = 1, silent = false) => {
    if (!id) return;
    if (fetchDeploysLock.current && !silent) return;

    if (!silent) {
      fetchDeploysLock.current = true;
      setDeploysLoading(true);
      setError(null);
    }

    const thisFetch = ++fetchIdRef.current;

    try {
      const resp = await apiRequest({ method: "GET", url: `${DEPLOY_BASE}`, params: { service_id: id, page } });
      if (thisFetch !== fetchIdRef.current) return;

      const data = resp.data;
      const results = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];

      setDeploys((prev) => (Array.isArray(prev) && prev.length === results.length && JSON.stringify(prev) === JSON.stringify(results) ? prev : results));
      
      if (!silent) {
        setPageInfo((prev) => {
          const next = { next: data.next, previous: data.previous, count: data.count, page };
          return (prev.next === next.next && prev.previous === next.previous && prev.count === next.count && prev.page === next.page) ? prev : next;
        });
      } else if (data.count != null) {
        setPageInfo((prev) => (prev.count === data.count && prev.page === page ? prev : { ...prev, count: data.count, page }));
      }
    } catch (err) {
      if (!silent) setError(err, "Failed to load deployments.");
    } finally {
      if (!silent) {
        fetchDeploysLock.current = false;
        if (mountedRef.current) setDeploysLoading(false);
      }
    }
  }, [id]);

  const fetchAvailableNetworks = useCallback(async () => {
    try {
      const resp = await apiRequest({ method: "GET", url: NETWORK_API_ROOT, params: { page_size: 100 } });
      setAvailableNetworks(Array.isArray(resp.data) ? resp.data : resp.data.results || []);
    } catch (err) {
      setError(err, "Could not load available networks.");
    }
  }, [setError]);

  const fetchAvailableVolumes = useCallback(async () => {
    try {
      const resp = await apiRequest({ method: "GET", url: VOLUME_API_ROOT, params: { unused: true, page_size: 100 } });
      setAvailableVolumes(Array.isArray(resp.data) ? resp.data : resp.data.results || []);
    } catch (err) {
      setError(err, "Could not load available volumes.");
    }
  }, [setError]);

  const fetchPlans = useCallback(async () => {
    setPlansLoading(true);
    setPlansLoadError("");
    try {
      const resp = await apiRequest({ method: "GET", url: PLANS_BASE, params: { page_size: 100 } });
      const data = resp?.data;
      const nested = data?.data;
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(nested)
              ? nested
              : Array.isArray(nested?.results)
                ? nested.results
                : Array.isArray(nested?.items)
                  ? nested.items
                  : [];
      setAvailablePlans(list);
    } catch (err) {
      setPlansLoadError(getApiErrorMessage(err, "Could not load available plans."));
      setError(err, "Could not load available plans.");
    } finally {
      if (mountedRef.current) setPlansLoading(false);
    }
  }, [setError]);

  const fetchDatabaseConfiguration = useCallback(async () => {
    if (!id) return;
    setDatabaseLoading(true);
    try {
      const [bindingsResp, resourcesResp] = await Promise.all([
        apiRequest({ method: "GET", url: `${SERVICE_BASE}${id}/databases/` }),
        apiRequest({ method: "GET", url: `${SERVICE_BASE}${id}/database-resources/` }),
      ]);
      const bindings = Array.isArray(bindingsResp?.data)
        ? bindingsResp.data
        : bindingsResp?.data?.results || [];
      const resources = Array.isArray(resourcesResp?.data)
        ? resourcesResp.data
        : resourcesResp?.data?.results || [];
      const catalogDependencies = Array.isArray(bindingsResp?.data?.catalog_dependencies)
        ? bindingsResp.data.catalog_dependencies
        : [];
      if (mountedRef.current) {
        setDatabaseBindings(bindings);
        setDatabaseResources(resources);
        setCatalogDatabaseDependencies(catalogDependencies);
      }
    } catch (err) {
      if (mountedRef.current) setError(err, "Could not load database configuration.");
    } finally {
      if (mountedRef.current) setDatabaseLoading(false);
    }
  }, [id, setError]);

  const handleBindDatabase = useCallback(async ({ database, alias, env_prefix, access_mode }) => {
    if (!id || !database) return;
    setDatabaseActionLoading(true);
    setError(null);
    try {
      await apiRequest({
        method: "POST",
        url: `${SERVICE_BASE}${id}/databases/`,
        data: { database, alias: alias || "default", env_prefix: env_prefix || "DB", access_mode: access_mode || "rw" },
      });
      safeSetSnackbar("success", "Database binding saved.");
      setSettingsSuccess("Database binding saved. Create a new deployment revision to apply it; live connectivity has not been tested.");
      await fetchDatabaseConfiguration();
    } catch (err) {
      setError(err, "Could not connect the database.");
      throw err;
    } finally {
      if (mountedRef.current) setDatabaseActionLoading(false);
    }
  }, [fetchDatabaseConfiguration, id, safeSetSnackbar, setError]);

  const handleUnbindDatabase = useCallback(async (alias) => {
    if (!id) return;
    setDatabaseActionLoading(true);
    setError(null);
    try {
      await apiRequest({
        method: "DELETE",
        url: `${SERVICE_BASE}${id}/databases/`,
        params: { alias: alias || "default" },
      });
      safeSetSnackbar("success", "Database binding removed.");
      setSettingsSuccess("Database binding removed. Create a new deployment revision to remove its runtime variables.");
      await fetchDatabaseConfiguration();
    } catch (err) {
      setError(err, "Could not disconnect the database.");
      throw err;
    } finally {
      if (mountedRef.current) setDatabaseActionLoading(false);
    }
  }, [fetchDatabaseConfiguration, id, safeSetSnackbar, setError]);
  const fetchVolumeCapabilities = useCallback(async () => {
    if (!id) return;
    try {
      const resp = await apiRequest({ method: "GET", url: `${SERVICE_ACTION_ROOT}service/${id}/volume-capabilities/` });
      setVolumeCapabilities(resp?.data?.result === "success" ? resp.data : null);
    } catch {
      setVolumeCapabilities(null);
    }
  }, [id]);
  const fetchAttachedVolumes = useCallback(async () => {
    if (!id) return;
    try {
      const resp = await apiRequest({ method: "GET", url: VOLUME_API_ROOT, params: { service: id, page_size: 100 } });
      const next = Array.isArray(resp.data) ? resp.data : resp.data.results || [];
      setAttachedVolumes((prev) => (Array.isArray(prev) && JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    } catch (err) {
      setError(err, "Could not load the service volumes.");
    }
  }, [id, setError]);

  const normalizePercent = useCallback((raw) => {
    let n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(Math.min(n, 100) * 100) / 100;
  }, []);

  const checkServiceRunning = useCallback(
    async (silent = false) => {
      if (!id || !canViewMetricsService) return;
      if (!silent && serviceStatusLoadingManual) return;
      if (!silent) {
        setServiceStatusLoadingManual(true);
        setServiceStatusError(null);
      }

      try {
        const resp = await apiRequest({
          method: "POST",
          url: `${API_BASE}/api/services/service_status/`,
          data: { service_id: id },
        });

        if (resp.status === 200 && resp.data) {
          if (!silent) setServiceStatusError(null);
          const running = Boolean(resp.data.running);
          const cpu = resp.data.cpu == null ? null : normalizePercent(resp.data.cpu);
          const ram = resp.data.ram == null ? null : normalizePercent(resp.data.ram);

          setServiceRunning(running);
          setServiceCpu(cpu);
          setServiceRam(ram);

          if (!silent && resp.data.metrics_available === false && resp.data.detail) {
            setSnackbar((prev) => prev || {
              severity: "warning",
              message: String(resp.data.detail),
            });
          }
        } else if (!silent) {
          setServiceStatusError({
            message: "The backend returned an unexpected runtime status response.",
          });
        }
      } catch (err) {
        if (!silent) setServiceStatusError(err);
      } finally {
        if (!silent && mountedRef.current) {
          setServiceStatusLoadingManual(false);
        }
      }
    },
    [id, serviceStatusLoadingManual, normalizePercent, canViewMetricsService]
  );

  useEffect(() => {
    if (shareAccess.loading || !canViewMetricsService || !id) return;
    checkServiceRunning(true);
  }, [id, shareAccess.loading, canViewMetricsService, checkServiceRunning]);

  const activeRevisionId = service?.active_revision
    ? String(service.active_revision.id ?? service.active_revision)
    : "";

  // A user-selected candidate is distinct from the currently active revision.
  // Prefer the persisted Service field, with the deployment-list flag as a
  // fallback, before resolving the active revision for older API responses.
  const candidateDeploy = deploys.find((deploy) => Boolean(deploy?.is_candidate));
  const candidateDeployId = service?.candidate_deploy != null
    ? String(service.candidate_deploy.id ?? service.candidate_deploy)
    : String(candidateDeploy?.id ?? candidateDeploy?.pk ?? "");

  const activeDeployId = useMemo(() => {
    if (service?.selected_deploy != null) {
      const selectedId = String(service.selected_deploy.id ?? service.selected_deploy);
      if (selectedId) return selectedId;
    }

    if (activeRevisionId) {
      const activeDeploy = deploys.find((deploy) =>
        String(deploy.revision?.id ?? deploy.revision ?? "") === activeRevisionId
      );
      if (activeDeploy) return String(activeDeploy.id ?? activeDeploy.pk ?? "");
    }

    return "";
  }, [activeRevisionId, deploys, service?.selected_deploy]);

  // Ready App children are started by the parent coordinator using the Deploy
  // persisted on ApplicationInstanceService, never a child UI candidate.
  const selectedDeployId = catalogManaged ? activeDeployId : (candidateDeployId || activeDeployId);

  const selectedDeploy = useMemo(() => {
    if (!selectedDeployId) return null;
    return deploys.find(
      (d) => String(d.id ?? d.pk ?? "") === selectedDeployId
    ) || null;
  }, [deploys, selectedDeployId]);

  const selectedPlatform = useMemo(() => (selectedDeploy ? getDeployPlatform(selectedDeploy) : ""), [selectedDeploy]);
  const selectedIsDb = useMemo(() => (selectedDeploy ? isDbPlatform(selectedDeploy) : false), [selectedDeploy]);

  const planPlatform = useMemo(() => {
    const raw = planDetail?.platform ?? service?.plan?.platform ?? service?.plan_detail?.platform ?? "";
    return String(raw || "").toLowerCase().trim();
  }, [planDetail, service]);

  const servicePlatform = String(
    selectedPlatform || planPlatform || service?.platform || ""
  ).toLowerCase().trim();

  useEffect(() => {
    if (!planPlatform) return;
    setCreatePlatform(planPlatform);
    if (!editingDeployId) setEditData((d) => ({ ...d, platform: planPlatform }));
  }, [planPlatform, editingDeployId]);

  const serviceBusy = useMemo(() => Boolean(service && ["queued", "deploying", "stopping"].includes(String(service.status || "").toLowerCase())), [service]);

  const currentDeployForLogs = useMemo(() => {
    if (!deployLogDeployId) return null;
    return deploys.find((d) => String(d.id ?? d.pk ?? "") === String(deployLogDeployId)) || null;
  }, [deployLogDeployId, deploys]);

  const networkName = useMemo(() => (service?.network?.name || networkDetail?.network?.name || networkDetail?.name || "—"), [service, networkDetail]);
  const deployCount = deploys.length;
  const volumeCount = attachedVolumes.length;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const boot = async () => {
      // Critical path first so the header/overview can paint with real data ASAP.
      await fetchService(Boolean(serviceSeed));
      if (cancelled || !mountedRef.current) return;
      // Secondary data in parallel — does not block first paint.
      await Promise.allSettled([
        fetchDeploys(1),
        checkServiceRunning(true),
        fetchAvailableNetworks(),
        fetchAvailableVolumes(),
        fetchAttachedVolumes(),
        fetchVolumeCapabilities(),
        fetchDatabaseConfiguration(),
        fetchPlans(),
      ]);
    };
    boot();
    return () => {
      cancelled = true;
    };
    // serviceSeed is only used as a one-shot hint for silent first fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, fetchService, fetchDeploys, checkServiceRunning, fetchAvailableNetworks, fetchAvailableVolumes, fetchAttachedVolumes, fetchVolumeCapabilities, fetchPlans]);

  useEffect(() => {
    if (!service?.network?.id) setSelectedNetworkId("");
    else setSelectedNetworkId(String(service.network.id));
  }, [service?.network?.id]);

  useEffect(() => {
    if (deploys.length === 0) return;
    if (!deployLogManualSelectRef.current) {
      const nextId = selectedDeployId || String(deploys[0].id ?? deploys[0].pk ?? "");
      if (nextId && nextId !== deployLogDeployId) setDeployLogDeployId(nextId);
    }
  }, [deploys, selectedDeployId, deployLogDeployId]);

  useEffect(() => {
    if (!isDesktop) setActiveTab((current) => current || "overview");
  }, [isDesktop]);

  useEffect(() => {
    pageInfoRef.current = pageInfo;
  }, [pageInfo]);

  const setAction = useCallback((deployId, patch) => {
    setActionState((prev) => ({ ...prev, [deployId]: { ...(prev[deployId] ?? {}), ...patch } }));
  }, []);

  const silentRefresh = useCallback(async () => {
    if (!id || !mountedRef.current || autoRefreshBusyRef.current || (typeof document !== "undefined" && document.hidden)) return;
    autoRefreshBusyRef.current = true;
    try {
      await Promise.allSettled([fetchService(true), fetchDeploys(pageInfoRef.current?.page || 1, true), checkServiceRunning(true), fetchAttachedVolumes(), fetchVolumeCapabilities()]);
    } catch (err) {} finally { autoRefreshBusyRef.current = false; }
  }, [id, fetchService, fetchDeploys, checkServiceRunning, fetchAttachedVolumes, fetchVolumeCapabilities]);

  const handleManualRefresh = useCallback(async () => {
    if (manualRefreshing) return;
    setManualRefreshing(true);
    try {
      await silentRefresh();
    } finally {
      setManualRefreshing(false);
    }
  }, [manualRefreshing, silentRefresh]);

  useEffect(() => {
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current);
      refreshIntervalRef.current = null;
    }

    // The Shell is stateful (terminal history, cwd, open files, editor buffers).
    // Do not let the page-level service poll churn its parent state while the
    // user is actively working in the shell. ShellPanel owns its own refreshes.
    if (!id || activeTab === "shell" || !refreshIntervalMs || refreshIntervalMs < 1000) {
      return undefined;
    }

    refreshIntervalRef.current = setInterval(() => {
      if (document.hidden) return;
      silentRefresh();
    }, refreshIntervalMs);

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
        refreshIntervalRef.current = null;
      }
    };
  }, [id, activeTab, refreshIntervalMs, silentRefresh]);

  const openConfirm = (type, deployId, title, message) => setConfirmDialog({ open: true, type, deployId, title, message, loading: false });
  const closeConfirm = () => setConfirmDialog({ open: false, type: null, deployId: null, title: "", message: "", loading: false });

  const handleEditClick = useCallback((deploy) => {
    const platform = getDeployPlatform(deploy);
    const cfg = parseDeployConfig(deploy.config);
    setEditingDeployId(deploy.id);
    setEditData({ name: deploy.name || "", version: deploy.version || "", config: typeof deploy.config === "string" ? deploy.config : deploy.config ? JSON.stringify(deploy.config, null, 2) : "", platform });
    // Pre-fill DB fields from the deploy config.  NOTE: for DB platforms,
    // the regular API masks password/root_password/username via
    // MaskedDBConfigField, so cfg won't have them.  We do a follow-up
    // fetch via /deploy/<id>/reveal_db_credentials/ below to get the
    // real values so the user sees them in the edit form and doesn't
    // accidentally overwrite them with "" by saving without typing.
    const initialDbFields = {
      root_password: cfg.root_password != null ? String(cfg.root_password) : "",
      password: cfg.password != null ? String(cfg.password) : "",
      username: cfg.username != null ? String(cfg.username) : "",
      database: cfg.database != null ? String(cfg.database) : "",
      port: cfg.port != null ? String(cfg.port) : "",
      env: cfg.env != null ? (typeof cfg.env === "string" ? cfg.env : JSON.stringify(cfg.env, null, 2)) : "",
    };
    setEditDbFields(initialDbFields);
    setEditDbOriginalFields(initialDbFields);
    setEditOriginalName(deploy.name || "");
    setEditZipFile(null);
    setError(null);
    handleServiceTabChange("create");
    document.querySelector(".create-deploy-form")?.scrollIntoView({ behavior: "smooth", block: "start" });

    // For DB-platform deploys, fetch the real (unmasked) credentials so
    // the edit form shows them and the user doesn't lose them by saving
    // with empty password fields.  This is owner-only; non-owners get
    // a 403 and we just leave the masked (empty) values in place.
    if (isDbPlatform(platform)) {
      const deployId = deploy.id || deploy.pk;
      (async () => {
        try {
          const resp = await apiRequest({
            method: "GET",
            url: `${DEPLOY_BASE}${deployId}/reveal_db_credentials/`,
          });
          const data = resp?.data || {};
          if (data.result === "success" && data.config) {
            const c = data.config;
            const revealedFields = {
              root_password: c.root_password != null ? String(c.root_password) : null,
              password: c.password != null ? String(c.password) : null,
              username: c.username != null ? String(c.username) : null,
              database: c.database != null ? String(c.database) : null,
              port: c.port != null ? String(c.port) : null,
              env: c.env != null ? (typeof c.env === "string" ? c.env : JSON.stringify(c.env, null, 2)) : null,
            };
            setEditDbFields((prev) => Object.fromEntries(
              Object.entries(revealedFields).map(([key, value]) => [key, value == null ? prev[key] : value]),
            ));
            setEditDbOriginalFields((prev) => Object.fromEntries(
              Object.entries(revealedFields).map(([key, value]) => [key, value == null ? prev[key] : value]),
            ));
          }
        } catch {
          // Network error — leave the pre-filled (masked) values in place.
        }
      })();
    }
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingDeployId(null);
    setEditData({ name: "", version: "", config: "", platform: "docker" });
    setEditDbFields({ root_password: "", password: "", username: "", database: "", port: "", env: "" });
    setEditDbOriginalFields({ root_password: "", password: "", username: "", database: "", port: "", env: "" });
    setEditOriginalName("");
    setEditZipFile(null);
    if (editZipInputRef.current) editZipInputRef.current.value = "";
  }, []);

  const handleCreate = async (e) => {
    e?.preventDefault();
    setError(null); setSnackbar(null);

    if (!name || name.length < 4) { setError("Name must be at least 4 characters."); return false; }

    const effectivePlatform = planPlatform || createPlatform || "docker";
    const effectiveIsDb = isDbPlatform(effectivePlatform);
    let configPayload;
    try {
      configPayload = buildConfigPayload(effectivePlatform, { configText: config, dbFields: createDbFields, isDb: effectiveIsDb });
    } catch (cfgErr) {
      setError(cfgErr?.message || "Invalid config JSON.");
      setSubmitting(false);
      return false;
    }

    if (effectiveIsDb) {
      const cfg = typeof configPayload === "object" && configPayload ? configPayload : {};
      const p = String(effectivePlatform || "").toLowerCase();
      if ((p === "mysql" || p === "mariadb") && !String(cfg.root_password || cfg.password || "").trim()) { setError("MySQL/MariaDB requires root_password (or password)."); return false; }
      if (p === "postgresql" && !String(cfg.password || "").trim()) { setError("PostgreSQL requires password."); return false; }
      if (p === "mongodb" && (!String(cfg.username || "").trim() || !String(cfg.password || "").trim())) { setError("MongoDB requires username and password."); return false; }
      if (p === "oracle" && !String(cfg.password || "").trim()) { setError("Oracle requires password."); return false; }
    }

    if (!effectiveIsDb && !zipFile) { setError("App deploys require a .zip source package."); return false; }

    let createdSuccessfully = false;
    setSubmitting(true);
    try {
      // Creation is server-allocated: the API automatically suffixes a requested
      // name when it already exists within this service. Availability is only
      // enforced client-side for deploy updates, where identity must remain exact.
      if (effectiveIsDb || !zipFile) {
        const payload = { name, service: id, version, config: configPayload };
        const createResp = await apiRequest({ method: "POST", url: `${DEPLOY_BASE}`, data: payload });
        if (createResp.status === 201) {
          const createdName = createResp.data?.deploy?.name || name;
          const renamedNotice = createdName !== name ? ` as "${createdName}"` : "";
          safeSetSnackbar("success", effectiveIsDb ? `DB deploy created${renamedNotice}.` : `Deploy created${renamedNotice}.`);
          await fetchDeploys(1);
          setName(""); setVersion(""); setConfig("");
          setCreateDbFields({ root_password: "", password: "", username: "", database: "", port: "", env: "" });
          createdSuccessfully = true;
        } else { setError("Create request failed."); }
      } else {
        const fd = new FormData();
        fd.append("name", name); fd.append("service", id);
        if (version) fd.append("version", version);
        if (configPayload) fd.append("config", typeof configPayload === "string" ? configPayload : JSON.stringify(configPayload ?? {}));
        fd.append("zip_file", zipFile);

        const resp = await apiRequest({
          method: "POST",
          url: `${DEPLOY_BASE}`,
          data: fd,
        });

        if (resp.status === 201) {
          const createdName = resp.data?.deploy?.name || name;
          const renamedNotice = createdName !== name ? ` as "${createdName}"` : "";
          safeSetSnackbar("success", `App deploy created${renamedNotice}.`);
          await fetchDeploys(1);
          setName(""); setVersion(""); setConfig(""); setZipFile(null);
          if (zipInputRef.current) zipInputRef.current.value = "";
          createdSuccessfully = true;
        } else { setError("Create upload failed."); }
      }
    } catch (err) {
      setError(err, "Unexpected error while creating the deployment.");
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
    return createdSuccessfully;
  };

  const handleUpdateDeploy = async (deployId) => {
    setError(null); setSnackbar(null); setAction(deployId, { updating: true });
    let databaseRevisionSaved = false;

    try {
      if (!editData.name || editData.name.length < 4) { setError("Name must be at least 4 characters."); setAction(deployId, { updating: false }); return; }

      const nameCheck = await checkDeployNameAvailable(editData.name);
      if (!nameCheck.ok) { setError(nameCheck.detail || "Name is not available."); setAction(deployId, { updating: false }); return; }

      const effectivePlatform = editData.platform || planPlatform || createPlatform || "docker";
      const effectiveIsDb = isDbPlatform(effectivePlatform);

      if (effectiveIsDb) {
        // The backend no longer accepts database configuration through the
        // generic Deploy PUT serializer. Metadata and immutable DB revisions
        // are deliberately saved through their separate contracts.
        const policy = getDbCredentialRotationPolicy(effectivePlatform);
        const credentialFields = ["username", "password", "root_password", "database"];
        const normalizeValue = (key, value) => {
          if (key === "port") {
            const raw = String(value ?? "").trim();
            if (!raw) return "";
            const numeric = Number(raw);
            return Number.isFinite(numeric) ? String(numeric) : raw;
          }
          if (key === "env") {
            const raw = String(value ?? "").trim();
            if (!raw) return "{}";
            try {
              return JSON.stringify(JSON.parse(raw));
            } catch {
              return raw;
            }
          }
          return String(value ?? "").trim();
        };

        const unsupportedChanges = credentialFields.filter((key) =>
          !policy.editableFields.includes(key)
          && normalizeValue(key, editDbFields[key]) !== normalizeValue(key, editDbOriginalFields[key]),
        );
        if (unsupportedChanges.length) {
          setError(
            `This database engine does not support in-place changes to: ${unsupportedChanges.join(", ")}. Create a new database and migrate its data instead.`,
          );
          return;
        }

        const dbUpdates = {};
        for (const key of MUTABLE_DB_CONFIG_KEYS) {
          const currentValue = editDbFields[key];
          if (normalizeValue(key, currentValue) === normalizeValue(key, editDbOriginalFields[key])) continue;

          // Empty password values are the backend's explicit "keep existing"
          // convention and must never be sent as attempts to clear a secret.
          if ((key === "password" || key === "root_password") && !String(currentValue ?? "").trim()) continue;

          if (key === "env") {
            const raw = String(currentValue ?? "").trim();
            let parsed;
            try {
              parsed = raw ? JSON.parse(raw) : {};
            } catch {
              setError("Extra environment settings must be valid JSON.");
              return;
            }
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
              setError("Extra environment settings must be a JSON object.");
              return;
            }
            dbUpdates.env = parsed;
          } else if (key === "port") {
            const raw = String(currentValue ?? "").trim();
            if (!raw) {
              dbUpdates.port = null;
            } else {
              const numeric = Number(raw);
              if (!Number.isInteger(numeric) || numeric < 1 || numeric > 65535) {
                setError("Database port must be an integer between 1 and 65535.");
                return;
              }
              dbUpdates.port = numeric;
            }
          } else {
            dbUpdates[key] = String(currentValue ?? "").trim();
          }
        }

        if (Object.keys(dbUpdates).length) {
          const revisionResponse = await apiRequest({
            method: "PATCH",
            url: `${DEPLOY_BASE}${deployId}/update_db_config/`,
            data: dbUpdates,
          });
          if (revisionResponse?.data?.result !== "success" && revisionResponse?.status !== 200) {
            throw new Error(revisionResponse?.data?.detail || "Database configuration revision was not saved.");
          }
          databaseRevisionSaved = true;
        }

        // Do not include config in this PUT. DB config has just been saved via
        // update_db_config (or left unchanged), while this request only edits
        // the Deploy's metadata.
        const metadataResponse = await apiRequest({
          method: "PUT",
          url: `${DEPLOY_BASE}${deployId}/`,
          data: { name: editData.name, version: editData.version },
        });
        if (metadataResponse?.status === 200) {
          const detail = databaseRevisionSaved
            ? "Database settings were saved as a new immutable revision. Rebuild the service to apply them. Deploy metadata updated."
            : "Deploy metadata updated.";
          safeSetSnackbar("success", detail);
          await fetchDeploys(pageInfo.page);
          handleCancelEdit();
        } else {
          setError(databaseRevisionSaved
            ? "Database settings were saved as a new revision, but the Deploy name or version could not be updated."
            : (metadataResponse?.data?.detail || "Deploy metadata update failed."));
        }
        return;
      }

      let configPayload;
      try {
        configPayload = buildConfigPayload(effectivePlatform, { configText: editData.config, dbFields: editDbFields, isDb: false });
      } catch (cfgErr) {
        setError(cfgErr?.message || "Invalid config JSON.");
        return;
      }

      if (!editZipFile) {
        const payload = { name: editData.name, version: editData.version, config: configPayload };
        const resp = await apiRequest({ method: "PUT", url: `${DEPLOY_BASE}${deployId}/`, data: payload });
        if (resp.status === 200) { safeSetSnackbar("success", "Deploy updated."); await fetchDeploys(pageInfo.page); handleCancelEdit(); }
        else setError(resp.data?.detail || "Update failed.");
      } else {
        const fd = new FormData();
        fd.append("name", editData.name); fd.append("service", id);
        if (editData.version) fd.append("version", editData.version);
        if (configPayload) fd.append("config", typeof configPayload === "string" ? configPayload : JSON.stringify(configPayload ?? {}));
        fd.append("zip_file", editZipFile);

        const resp = await apiRequest({
          method: "PUT",
          url: `${DEPLOY_BASE}${deployId}/`,
          data: fd,
        });

        if (resp.status === 200) { safeSetSnackbar("success", "Deploy updated."); await fetchDeploys(pageInfo.page); handleCancelEdit(); }
        else setError(resp.data?.detail || "Update file upload failed.");
      }
    } catch (err) {
      setError(err, databaseRevisionSaved
        ? "Database settings were saved as a new immutable revision, but updating the Deploy metadata failed."
        : "Unexpected error while updating the deployment.");
    } finally {
      setAction(deployId, { updating: false });
    }
  };

  const handleDeleteDeploy = async (deployId) => {
    setError(null); setSnackbar(null); setAction(deployId, { deleting: true });
    try {
      const resp = await apiRequest({ method: "DELETE", url: `${DEPLOY_BASE}${deployId}/` });
      if (resp.status >= 200 && resp.status < 300) { safeSetSnackbar("success", "Deploy deleted."); await fetchDeploys(pageInfo.page); }
      else setError("Delete failed.");
    } catch (err) {
      setError(err, "Unexpected error while deleting the deployment.");
    } finally {
      setAction(deployId, { deleting: false });
    }
  };

  const handleSelectDeploy = useCallback(async (deployOrId) => {
    const deployId = typeof deployOrId === "object" && deployOrId != null ? deployOrId.id ?? deployOrId.pk : deployOrId;
    if (!deployId || !id) return;
    setActionState((s) => ({ ...s, [deployId]: { ...(s[deployId] || {}), selecting: true } }));

    try {
      const resp = await apiRequest({ method: "POST", url: `${DEPLOY_BASE}set_deploy/`, data: { deploy_id: String(deployId), service_id: String(id) } });
      if (resp.data?.result === "success") { safeSetSnackbar("success", resp.data.detail || "Deploy selected."); await fetchService(true); await fetchDeploys(pageInfo.page); }
      else safeSetSnackbar("error", resp.data?.detail || "Select failed.");
    } catch (err) {
      setError(err, "Failed to select the deployment.");
    } finally {
      setActionState((s) => ({ ...s, [deployId]: { ...(s[deployId] || {}), selecting: false } }));
    }
  }, [id, pageInfo.page, safeSetSnackbar, fetchService, fetchDeploys]);

  const handleUnselectDeploy = useCallback(async (deployOrId) => {
    const deployId = typeof deployOrId === "object" && deployOrId != null ? deployOrId.id ?? deployOrId.pk : deployOrId;
    if (!deployId || !id) return;
    setActionState((s) => ({ ...s, [deployId]: { ...(s[deployId] || {}), selecting: true } }));

    try {
      const resp = await apiRequest({ method: "POST", url: `${DEPLOY_BASE}unset_deploy/`, data: { deploy_id: String(deployId), service_id: String(id) } });
      if (resp.data?.result === "success") { safeSetSnackbar("success", resp.data.detail || "Deploy unselected."); await fetchService(true); await fetchDeploys(pageInfo.page); }
      else safeSetSnackbar("error", resp.data?.detail || "Unselect failed.");
    } catch (err) {
      setError(err, "Failed to unselect the deployment.");
    } finally {
      setActionState((s) => ({ ...s, [deployId]: { ...(s[deployId] || {}), selecting: false } }));
    }
  }, [id, pageInfo.page, safeSetSnackbar, fetchService, fetchDeploys]);

  const startService = async ({ forceRebuild = false } = {}) => {
    if (!id) return;
    setError(null); setSnackbar(null);
    if (forceRebuild) setRebuildLoading(true);

    const startSelectedCandidate = Boolean(
      !forceRebuild &&
      candidateDeployId &&
      candidateDeployId !== activeDeployId
    );

    try {
      const resp = await apiRequest({
        method: "POST",
        url: startSelectedCandidate
          ? `${DEPLOY_BASE}${candidateDeployId}/start/`
          : `${SERVICE_ACTION_ROOT}start_service/`,
        data: startSelectedCandidate
          ? {}
          : { service_id: id, ...(forceRebuild ? { force_rebuild: true } : {}) },
      });
      if (resp.status === 202 || resp.status === 200) {
        safeSetSnackbar(
          "success",
          resp.data?.detail || (forceRebuild ? "Rebuild queued." : "Service start requested.")
        );
        await fetchService();
        await fetchDeploys(pageInfo.page);
        setTimeout(() => { if (mountedRef.current) checkServiceRunning(true); }, 1500);
        setTimeout(() => { if (mountedRef.current) { fetchService(true); checkServiceRunning(true); } }, 4000);
      } else {
        setError(forceRebuild ? "Failed to rebuild service." : "Failed to start service.");
      }
    } catch (err) {
      setError(err, "Could not start the service.");
    } finally {
      if (forceRebuild && mountedRef.current) setRebuildLoading(false);
    }
  };

  const rebuildService = async ({ forceReinit = false } = {}) => {
    if (!id) return;
    setError(null); setSnackbar(null); setRebuildLoading(true);
    const deployId = selectedDeployId || selectedDeploy?.id || selectedDeploy?.pk;

    try {
      if (deployId) {
          // ---------------------------------------------------------------
          // Build the rebuild URL. For DB platforms, append ?force_reinit=true
          // when the operator armed the "Force re-initialize" checkbox in
          // GlobalServiceControls. The backend (deploy/apis.py rebuild
          // endpoint) parses this query param leniently (1/true/yes/on) and
          // forwards it as a kwarg to run_db_deploy, which in turn passes it
          // to DBDeployer().deploy(force_reinit=True). When True, the
          // deployer wipes every named Docker volume bound to the container
          // BEFORE starting it, so the database reinitialises from scratch.
          //
          // Host-bind paths (starting with "/") are NEVER wiped — only named
          // Docker volumes managed by the platform. (Enforced in db_deployer.py.)
          // ---------------------------------------------------------------
          const rebuildUrl = forceReinit && selectedIsDb
            ? `${DEPLOY_BASE}${deployId}/rebuild/?force_reinit=true`
            : `${DEPLOY_BASE}${deployId}/rebuild/`;

          const resp = await apiRequest({ method: "POST", url: rebuildUrl });
          if (resp.status === 202 || resp.data?.result === "success") {
            let defaultMsg;
            if (forceReinit && selectedIsDb) {
              defaultMsg = "DB rebuild queued (force_reinit=true — volumes will be wiped, ALL DATA LOST).";
            } else if (selectedIsDb) {
              defaultMsg = "DB rebuild queued (volumes preserved).";
            } else {
              defaultMsg = "App rebuild queued (image rebuilt from zip).";
            }
            safeSetSnackbar("success", resp.data?.detail || defaultMsg);
            await fetchService();
            setTimeout(() => { if (mountedRef.current) checkServiceRunning(true); }, 1500);
            setTimeout(() => { if (mountedRef.current) { fetchService(true); checkServiceRunning(true); } }, 4000);
            return;
          }
          setError(resp.data?.detail || resp.data?.error || "Rebuild request was not accepted.");
          return;
        }

      // No deploy is selected. Service-level rebuild is the intended fallback.
      await startService({ forceRebuild: true });
    } catch (err) {
      setError(err, "Could not rebuild the service.");
    } finally {
      if (mountedRef.current) setRebuildLoading(false);
    }
  };

  const forceCancelDeploy = async () => {
    if (!id) return;
    setError(null); setSnackbar(null); setForceCancelLoading(true);
    try {
      const resp = await apiRequest({
        method: "POST",
        url: `${SERVICE_ACTION_ROOT}force_cancel_deploy/`,
        data: { service_id: id },
      });
      const detail =
        resp?.data?.detail ||
        "Deployment cancelled and runtime cleaned up.";
      safeSetSnackbar(
        resp?.data?.result === "success" ? "success" : "warning",
        detail
      );
      await fetchService();
      await fetchDeploys(pageInfo.page);
      setTimeout(() => { if (mountedRef.current) checkServiceRunning(true); }, 1000);
      setTimeout(() => {
        if (mountedRef.current) {
          fetchService(true);
          checkServiceRunning(true);
        }
      }, 3000);
    } catch (err) {
      setError(err, "Could not force-cancel the deployment.");
    } finally {
      if (mountedRef.current) setForceCancelLoading(false);
    }
  };

  const stopService = async () => {
    if (!id) return;
    setError(null); setSnackbar(null);
    try {
      const resp = await apiRequest({ method: "POST", url: `${SERVICE_ACTION_ROOT}stop_service/`, data: { service_id: id } });
      if (resp.status === 202) {
        safeSetSnackbar("success", "Service stop requested.");
        await fetchService();
        setTimeout(() => { if (mountedRef.current) checkServiceRunning(true); }, 1500);
        setTimeout(() => { if (mountedRef.current) { fetchService(true); checkServiceRunning(true); } }, 4000);
      } else setError("Failed to stop service.");
    } catch (err) {
      setError(err, "Could not stop the service.");
    }
  };

  const handleAttachNetwork = async (networkIdArg) => {
    const netId = networkIdArg != null && networkIdArg !== "" ? String(networkIdArg) : selectedNetworkId;
    if (!netId || !id) return;
    setNetworkActionLoading(true); setError(null); setSettingsSuccess(null);
    try {
      await apiRequest({ method: "PATCH", url: `${SERVICE_BASE}${id}/`, data: { network: netId } });
      setSelectedNetworkId(netId);
      safeSetSnackbar("success", "Network attached successfully.");
      setSettingsSuccess("Network attached successfully.");
      await fetchService(); await fetchAvailableNetworks();
    } catch (err) { setError(err, "Unable to attach network."); }
    finally { if (mountedRef.current) setNetworkActionLoading(false); }
  };

  const handleDetachNetwork = async () => {
    if (!id) return;
    setNetworkActionLoading(true); setError(null);
    try {
      await apiRequest({ method: "PATCH", url: `${SERVICE_BASE}${id}/`, data: { network: null } });
      setSelectedNetworkId("");
      safeSetSnackbar("success", "Network detached successfully.");
      await fetchService(); await fetchAvailableNetworks();
    } catch (err) { setError(err, "Unable to detach network."); }
    finally { if (mountedRef.current) setNetworkActionLoading(false); }
  };

  const handleAttachVolume = async (volumeIdArg) => {
    const volId = volumeIdArg != null && volumeIdArg !== "" ? String(volumeIdArg) : selectedVolumeId;
    if (!volId || !id) return;
    setVolumeActionLoading(true); setError(null); setSettingsSuccess(null);
    try {
      await apiRequest({ method: "PATCH", url: `${VOLUME_API_ROOT}${volId}/`, data: { service: id } });
      setSelectedVolumeId("");
      safeSetSnackbar("success", "Volume attached successfully.");
      setSettingsSuccess("Volume attached successfully.");
      await fetchAttachedVolumes(); await fetchAvailableVolumes();
    } catch (err) { setError(err, "Unable to attach volume."); }
    finally { if (mountedRef.current) setVolumeActionLoading(false); }
  };

  const handleDetachVolume = async (volumeId) => {
    if (!volumeId) return;
    setVolumeActionLoading(true); setError(null);
    try {
      await apiRequest({ method: "PATCH", url: `${VOLUME_API_ROOT}${volumeId}/`, data: { service: null } });
      safeSetSnackbar("success", "Volume detached successfully.");
      await fetchAttachedVolumes(); await fetchAvailableVolumes();
    } catch (err) { setError(err, "Unable to detach volume."); }
    finally { if (mountedRef.current) setVolumeActionLoading(false); }
  };

  const handleCreateNetwork = async ({ name, description }) => {
    setNetworkActionLoading(true);
    setError(null);
    setSettingsSuccess(null);
    try {
      await apiRequest({
        method: "POST",
        url: NETWORK_API_ROOT,
        data: { name, description: description || "" },
      });
      safeSetSnackbar("success", "Network created.");
      setSettingsSuccess("Network created successfully.");
      await fetchAvailableNetworks();
    } catch (err) {
      setError(err, "Unable to create network.");
      throw err;
    } finally {
      if (mountedRef.current) setNetworkActionLoading(false);
    }
  };

  const handleCreateVolume = async ({ name, size_mb, default_bind, default_mode, service: serviceId }) => {
    setVolumeActionLoading(true);
    setError(null);
    setSettingsSuccess(null);
    try {
      await apiRequest({
        method: "POST",
        url: VOLUME_API_ROOT,
        data: {
          name,
          size_mb,
          ...(default_bind ? { default_bind } : {}),
          ...(default_mode ? { default_mode } : {}),
          // Attach exclusively to this service so plan quota is enforced
          ...(serviceId || id ? { service: serviceId || id } : {}),
        },
      });
      safeSetSnackbar("success", "Volume created and attached to this service.");
      setSettingsSuccess("Volume created successfully.");
      await fetchAttachedVolumes();
      await fetchAvailableVolumes();
      await fetchService(true); // refresh storage quota on service
    } catch (err) {
      setError(err, "Unable to create volume.");
      throw err;
    } finally {
      if (mountedRef.current) setVolumeActionLoading(false);
    }
  };



  const handlePurgeRuntime = useCallback(async () => {
    if (!id) return;
    setVolumeActionLoading(true);
    setError(null);
    try {
      const resp = await apiRequest({
        method: "POST",
        url: `${SERVICE_ACTION_ROOT}purge_service_runtime/`,
        data: { service_id: id },
      });
      const detail = resp?.data?.detail || "Container & image removed.";
      safeSetSnackbar?.(resp?.data?.result === "success" ? "success" : "warning", detail);
      await fetchService?.(true);
      await checkServiceRunning?.(true);
    } catch (err) {
      setError(err, "Failed to remove container/image.");
      throw err;
    } finally {
      if (mountedRef.current) setVolumeActionLoading(false);
    }
  }, [id, safeSetSnackbar, fetchService, checkServiceRunning]);

  const handleUpdateVolume = useCallback(async (volume, fields) => {
    const volId = volume?.id ?? volume?.pk;
    if (!volId) return;
    setVolumeActionLoading(true);
    setError(null);
    try {
      await apiRequest({
        method: "PATCH",
        url: `${VOLUME_API_ROOT}${volId}/`,
        data: fields,
      });
      safeSetSnackbar("success", "Volume updated.");
      setSettingsSuccess?.("Volume updated.");
      await fetchAttachedVolumes();
      await fetchAvailableVolumes();
      await fetchService?.(true);
    } catch (err) {
      setError(err, "Unable to update volume.");
      throw err;
    } finally {
      if (mountedRef.current) setVolumeActionLoading(false);
    }
  }, [safeSetSnackbar, fetchAttachedVolumes, fetchAvailableVolumes, fetchService]);

  const handleDeleteVolume = useCallback(async (volume) => {
    const volId = volume?.id ?? volume?.pk;
    if (!volId) return;
    setVolumeActionLoading(true);
    setError(null);
    try {
      await apiRequest({ method: "DELETE", url: `${VOLUME_API_ROOT}${volId}/` });
      safeSetSnackbar("success", "Volume deleted.");
      await fetchAttachedVolumes();
      await fetchAvailableVolumes();
      await fetchService(true);
    } catch (err) {
      setError(err, "Unable to delete volume.");
      throw err;
    } finally {
      if (mountedRef.current) setVolumeActionLoading(false);
    }
  }, [safeSetSnackbar, fetchAttachedVolumes, fetchAvailableVolumes, fetchService]);

  const handleViewVolumeFiles = useCallback(async (volume) => {
    const volId = volume?.id ?? volume?.pk;
    if (!volId) return [];
    const resp = await apiRequest({
      method: "GET",
      url: `${VOLUME_API_ROOT}${volId}/files/`,
    });
    const files = resp?.data?.files;
    if (Array.isArray(files)) return files;
    if (Array.isArray(resp?.data)) return resp.data;
    return [];
  }, []);

  const handleDownloadVolume = useCallback(async (volume) => {
    const volId = volume?.id ?? volume?.pk;
    if (!volId) return;
    try {
      const url = `${VOLUME_API_ROOT}${volId}/download/`;
      const resp = await apiRequest({
        method: "GET",
        url,
        responseType: "blob",
      });
      // If server returned JSON error as blob, surface it
      const ct = String(resp.headers["content-type"] || "");
      if (ct.includes("application/json")) {
        const text = await resp.data.text?.() || "";
        let detail = "Download failed.";
        try {
          detail = JSON.parse(text)?.detail || detail;
        } catch { /* ignore */ }
        safeSetSnackbar("error", detail);
        return;
      }
      const disposition = resp.headers["content-disposition"] || "";
      let filename = `${volume?.name || "volume"}.tar.gz`;
      const match = disposition.match(/filename="?([^"]+)"?/i);
      if (match?.[1]) filename = match[1];
      const blobUrl = URL.createObjectURL(new Blob([resp.data], { type: "application/gzip" }));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      safeSetSnackbar("success", "Volume download started.");
    } catch (err) {
      const status = err?.response?.status;
      if (mountedRef.current) {
        safeSetSnackbar(
          "error",
          getApiErrorMessage(
            err,
            status === 404
              ? "The Docker volume files were not found. Rebuild the service if the volume has not been provisioned yet."
              : "Could not download the volume."
          )
        );
      }
    }
  }, [safeSetSnackbar]);

  const handleApplyPlan = useCallback(async (planId, applyImmediately = false) => {
    if (!planId || !id) return;

    setPlanActionLoading(true);
    clearError();
    setSettingsSuccess(null);

    try {
      const resp = await apiRequest({
        method: "POST",
        url: `${PLANS_BASE}plans/${planId}/apply/`,
        data: {
          target_type: "service",
          target_id: id,
          applyImmediately: Boolean(applyImmediately),
        },
      });

      if (resp.status < 200 || resp.status >= 300 || resp.data?.result === "error") {
        throw new Error(resp.data?.detail || resp.data?.error || "Unable to apply plan.");
      }

      const detail = resp.data?.detail || "Plan applied.";
      safeSetSnackbar("success", detail);
      setSettingsSuccess(t(detail));

      const applied = (availablePlans || []).find(
        (p) => String(p.id ?? p.pk ?? "") === String(planId),
      );
      if (applied) {
        setPlanDetail(applied);
        setService((prev) =>
          prev
            ? {
                ...prev,
                plan: typeof prev.plan === "object" && prev.plan
                  ? { ...prev.plan, ...applied }
                  : applied,
              }
            : prev,
        );
      }

      setSelectedPlanId("");
      await fetchService(true);
      await fetchPlans();
    } catch (err) {
      setError(err, "Unable to apply plan.");
    } finally {
      if (mountedRef.current) setPlanActionLoading(false);
    }
  }, [
    id,
    clearError,
    setError,
    availablePlans,
    fetchService,
    fetchPlans,
    safeSetSnackbar,
  ]);

  const handleDownloadEntries = useCallback((filename, entries) => {
    const lines = (entries || []).map((entry) => getDeployEntryText(entry));
    if (!lines.length) { safeSetSnackbar("info", "No entries to download."); return; }
    downloadTextFile(filename, lines);
    safeSetSnackbar("success", "Download started.");
  }, [safeSetSnackbar]);

  const handleCopyEntries = useCallback(async (entries) => {
    const lines = (entries || []).map((entry) => getDeployEntryText(entry));
    if (!lines.length) { safeSetSnackbar("info", "No entries to copy."); return; }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      safeSetSnackbar("success", "Copied.");
    } catch { safeSetSnackbar("error", "Copy failed."); }
  }, [safeSetSnackbar]);

  const handlePrev = () => {
    if (!pageInfo.previous) return;
    try { fetchDeploys(parseInt(new URL(pageInfo.previous).searchParams.get("page") || "1", 10)); }
    catch { fetchDeploys(Math.max(1, pageInfo.page - 1)); }
  };

  const handleNext = () => {
    if (!pageInfo.next) return;
    try { fetchDeploys(parseInt(new URL(pageInfo.next).searchParams.get("page") || String(pageInfo.page + 1), 10)); }
    catch { fetchDeploys(pageInfo.page + 1); }
  };

  const openServiceInNewTab = () => {
    const host = service?.service_host || "";
    if (!host) return;
    const url = /^https?:\/\//i.test(host) ? host : `https://${host}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const tabLabelMap = {
    overview: "Overview",
    create: "Deploys",
    logs: "Logs",
    settings: "Settings",
    sharing: "Sharing",
    shell: "Shell",
  };

  return (
    <TranslatedTextTree>
    <Box
      ref={serviceDetailPageRef}
      data-service-detail-page="true"
      sx={{
        minHeight: dashboardBase === "/dashboard/v1" ? "100%" : {
          xs: "calc(100dvh - 56px)",
          sm: "calc(100dvh - 62px)",
          md: "calc(100dvh - 62px)",
        },
        position: "relative",
        isolation: "isolate",
        bgcolor: "background.default",
        // Keep the artwork independent from content height so changing tabs
        // never recalculates the SVG's cover scale or moves its visual anchor.
        pb: { xs: 9, md: 2 },
        "& > header": {
          background: `${navbarGlass.background} !important`,
          borderBottomColor: `${navbarGlass.border} !important`,
          backdropFilter: `blur(${navbarGlass.blur}) saturate(${navbarGlass.saturation}) !important`,
          WebkitBackdropFilter: `blur(${navbarGlass.blur}) saturate(${navbarGlass.saturation}) !important`,
          boxShadow: navbarGlass.shadow,
        },
        "&&& .MuiPaper-root:not([data-service-detail-glass-exempt='true'])": {
          borderRadius: `${detailGlass.radius} !important`,
          background: `${detailGlass.background} !important`,
          backgroundClip: "padding-box",
          borderColor: `${detailGlass.border} !important`,
          backdropFilter: "none !important",
          WebkitBackdropFilter: "none !important",
          isolation: "isolate",
          boxShadow: `${detailGlass.shadow} !important`,
          transition: "border-color 180ms ease, box-shadow 180ms ease, background 180ms ease",
        },
        "&&& .MuiPaper-root[data-service-detail-glass-visible='true']:not([data-service-detail-glass-exempt='true']), &[data-service-detail-glass-fallback='true'] .MuiPaper-root:not([data-service-detail-glass-exempt='true'])": {
          backdropFilter: `blur(${detailGlass.blur}) saturate(${detailGlass.saturation}) !important`,
          WebkitBackdropFilter: `blur(${detailGlass.blur}) saturate(${detailGlass.saturation}) !important`,
        },
        "& .MuiPaper-root[data-service-detail-glass-variant='success']": {
          background: (t) => `linear-gradient(145deg, ${alpha(t.palette.success.main, t.palette.mode === "dark" ? 0.16 : 0.1)}, ${detailGlass.background}) !important`,
          borderColor: (t) => `${alpha(t.palette.success.main, 0.46)} !important`,
        },
        "& .MuiPaper-root[data-service-detail-glass-variant='primary']": {
          background: (t) => `linear-gradient(145deg, ${alpha(t.palette.primary.main, t.palette.mode === "dark" ? 0.18 : 0.12)}, ${detailGlass.background}) !important`,
          borderColor: (t) => `${alpha(t.palette.primary.main, 0.48)} !important`,
        },
        "& .MuiPaper-root[data-service-detail-glass-variant='info']": {
          background: (t) => `linear-gradient(145deg, ${alpha(t.palette.info.main, t.palette.mode === "dark" ? 0.16 : 0.1)}, ${detailGlass.background}) !important`,
          borderColor: (t) => `${alpha(t.palette.info.main, 0.42)} !important`,
        },
        "& .MuiPaper-root[data-service-detail-glass-variant='danger']": {
          background: (t) => `linear-gradient(145deg, ${alpha(t.palette.error.main, t.palette.mode === "dark" ? 0.14 : 0.08)}, ${detailGlass.background}) !important`,
          borderColor: (t) => `${alpha(t.palette.error.main, 0.46)} !important`,
        },
        "& .MuiPaper-root .MuiPaper-root:not([data-service-detail-glass-exempt='true'])": {
          borderRadius: `max(8px, calc(${detailGlass.radius} * 0.72)) !important`,
          backgroundClip: "padding-box",
          isolation: "isolate",
          boxShadow: (t) => t.palette.mode === "dark"
            ? "inset 0 1px 0 rgba(255,255,255,0.055), inset 0 -1px 0 rgba(0,0,0,0.12) !important"
            : "inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(34,54,88,0.035) !important",
        },
      }}
    >
      <Box
        aria-hidden="true"
        data-service-detail-background="true"
        sx={{
          position: "fixed",
          inset: 0,
          zIndex: -1,
          pointerEvents: "none",
          bgcolor: "background.default",
          backgroundImage: `url("${getDashboardBackgroundAsset(theme.palette.mode, dashboardAppearance.background)}")`,
          backgroundSize: "cover",
          backgroundPosition: "center top",
          backgroundRepeat: "no-repeat",
        }}
      />
      <DashboardNavbar
        serviceDetail
        serviceName={service?.name || t("Service")}
        servicePlatform={servicePlatform}
        onRefresh={handleManualRefresh}
        refreshing={manualRefreshing}
        refreshIntervalMs={refreshIntervalMs}
        setRefreshIntervalMs={setRefreshIntervalMs}
        intervalMenuAnchor={intervalMenuAnchor}
        setIntervalMenuAnchor={setIntervalMenuAnchor}
        themeMode={themeMode}
        onThemeModeChange={onThemeModeChange}
      />
      <Box sx={{ p: { xs: 1, sm: 1.5, md: 2 }, pt: { xs: "76px", sm: "94px", md: "94px" } }}>

        <ServiceErrorAlert
          error={errorMeta || error}
          title={!service && !serviceLoading ? "Service unavailable" : "Service action needs attention"}
          onRetry={() => {
            clearError();
            if (service) {
              silentRefresh();
            } else {
              fetchService(false);
            }
          }}
          onClose={clearError}
        />

        {serviceStatusError ? (
          <ServiceErrorAlert
            error={serviceStatusError}
            title="Runtime status unavailable"
            onRetry={() => checkServiceRunning(false)}
            onClose={() => setServiceStatusError(null)}
          />
        ) : null}

      {!service && serviceLoading ? (
        <Paper
          elevation={0}
          sx={{
            minHeight: 300,
            display: "grid",
            placeItems: "center",
            p: 4,
            mb: 2,
            borderRadius: 3,
            border: "1px solid",
            borderColor: "divider",
            backgroundImage: (t) =>
              t.palette.mode === "dark"
                ? "linear-gradient(145deg, rgba(30,41,59,0.45), rgba(15,23,42,0.7))"
                : "linear-gradient(145deg, #ffffff, #f8fafc)",
          }}
        >
          <Stack spacing={1} alignItems="center" textAlign="center">
            <CircularProgress size={30} />
            <Typography sx={{ fontWeight: 850 }}>Loading service</Typography>
            <Typography variant="body2" color="text.secondary">
              Fetching service configuration, deployments, and runtime state…
            </Typography>
          </Stack>
        </Paper>
      ) : null}

      {!service && !serviceLoading && error ? (
        <Paper
          elevation={0}
          sx={{
            minHeight: 220,
            display: "grid",
            placeItems: "center",
            p: 4,
            mb: 2,
            borderRadius: 3,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack spacing={1.25} alignItems="center" textAlign="center">
            <Typography sx={{ fontWeight: 850 }}>We couldn’t open this service</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
              The service data was not available. Use Retry above, or return to the services list.
            </Typography>
            <Button
              variant="outlined"
              onClick={() => navigate(dashboardBase + "/services")}
              sx={{ borderRadius: 2, fontWeight: 800 }}
            >
              Back to services
            </Button>
          </Stack>
        </Paper>
      ) : null}

      {/* Mobile: single sticky identity header (no duplicate stats elsewhere) */}
      {!isDesktop ? (
        <MobileServiceHeader
          service={service}
          platformKey={servicePlatform}
          serviceRunning={serviceRunning}
          selectedDeploy={selectedDeploy}
          selectedPlatform={selectedPlatform}
          selectedIsDb={selectedIsDb}
          managedByApplication={catalogManaged}
          managedAppLabel={managedAppLabel}
          deployCount={deployCount}
          volumeCount={volumeCount}
          networkName={networkName}
          activeTabLabel={tabLabelMap[activeTab] || activeTab}
        />
      ) : null}

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          gap: { xs: 1.5, md: 2 },
        }}
      >
        {/* Desktop only sidebar */}
        {isDesktop ? (
          <Box sx={{ width: 240, flexShrink: 0 }}>
            <TabSidebar
              activeTab={activeTab}
              setActiveTab={handleServiceTabChange}
              allowedTabs={allowedTabs}
            />
          </Box>
        ) : null}

        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "stretch",
            // Every service tab and the shared runtime controls use one
            // horizontal content rail. Child panels must not center or cap
            // themselves independently.
            "& > *": {
              width: "100%",
              maxWidth: "100%",
              minWidth: 0,
              mx: 0,
              alignSelf: "stretch",
              boxSizing: "border-box",
            },
          }}
        >
          <GlobalServiceControls
            canStartService={canStartService}
            canRebuildService={canRebuildService}
            canStopService={canStopService}
            canViewMetricsService={canViewMetricsService}
            canForceCancelService={canForceCancelService}
            service={service}
            serviceRunning={serviceRunning}
            serviceCpu={serviceCpu}
            serviceRam={serviceRam}
            serviceLoading={serviceLoading}
            serviceBusy={serviceBusy}
            serviceStatusLoadingManual={serviceStatusLoadingManual}
            selectedDeploy={selectedDeploy}
            selectedDeployId={selectedDeployId}
            selectedIsDb={selectedIsDb}
            selectedPlatform={selectedPlatform}
            deployCount={deployCount}
            volumeCount={volumeCount}
            networkName={networkName}
            rebuildLoading={rebuildLoading}
            compact={!isDesktop}
            actions={{ startService, stopService, rebuildService, forceCancelDeploy, checkServiceRunning, openServiceInNewTab }}
            forceCancelLoading={forceCancelLoading}
            managedByApplication={catalogManaged}
            managedAppLabel={managedAppLabel}
            onOpenManagedApplication={
              service?.application_instance_id
                ? () => navigate("/dashboard/ready-apps/installations/" + service.application_instance_id)
                : undefined
            }
          />

          {activeTab === "overview" && (
            <OverviewPanel
              deployPermissions={effectiveIsOwner ? null : (shareAccess.permissions || {})}
              isServiceOwner={effectiveIsOwner}
              meId={meId}
              service={service}
              serviceRunning={serviceRunning}
              selectedDeploy={selectedDeploy}
              planDetail={planDetail}
              networkName={networkName}
              networkDetail={networkDetail}
              attachedVolumes={attachedVolumes}
              databaseBindings={databaseBindings}
              databaseResources={databaseResources}
              databaseLoading={databaseLoading}
              databaseActionLoading={databaseActionLoading}
              onBindDatabase={handleBindDatabase}
              onUnbindDatabase={handleUnbindDatabase}
              hideServiceIdentity={!isDesktop}
            />
          )}

          {activeTab === "create" && (
            <CreateDeployPanel
              formState={{ name, version, config, zipFile, createPlatform, createDbFields, submitting, zipInputRef }}
              formActions={{ setName, setVersion, setConfig, setZipFile, setCreatePlatform, setCreateDbFields, handleCreate }}
              editState={{ editingDeployId, editData, editDbFields, editOriginalName, editZipFile, editZipInputRef }}
              editActions={{ setEditData, setEditDbFields, setEditZipFile, handleUpdateDeploy, handleCancelEdit }}
              deployState={{ deploys, deploysLoading, pageInfo, candidateDeployId, activeDeployId, actionState }}
              deployActions={{ handleSelectDeploy, handleUnselectDeploy, handleEditClick, openConfirm, handlePrev, handleNext, handleDownloadZip }}
              deployPermissions={effectiveIsOwner ? null : (shareAccess.permissions || {})}
              isServiceOwner={Boolean(effectiveIsOwner)}
              meId={meId}
              planPlatform={planPlatform}
              planCpu={planDetail?.max_cpu ?? service?.plan?.max_cpu}
              planRam={planDetail?.max_ram ?? service?.plan?.max_ram}
              service={service}
              error={error}
            />
          )}

          {activeTab === "logs" && (
            <LogsPanel
              serviceLogs={{
                entries: serviceLogs.entries,
                loading: serviceLogs.loading || serviceLogs.searching,
                error: serviceLogs.error,
                connected: serviceLogs.connected,
                reconnecting: serviceLogs.reconnecting,
                paused: serviceLogs.paused,
                filter: serviceLogs.filter,
                level: serviceLogs.level,
                searchMode: serviceLogs.searchMode,
                historyQInput: serviceLogs.historyQInput,
                gap: serviceLogs.gap,
                usage: serviceLogs.usage,
                policy: serviceLogs.policy,
                hasMoreOlder: serviceLogs.hasMoreOlder,
                loadingOlder: serviceLogs.loadingOlder,
                exporting: serviceLogs.exporting,
                searching: serviceLogs.searching,
              }}
              serviceLogActions={{
                setFilter: serviceLogs.setFilter,
                setLevel: serviceLogs.setLevel,
                setSearchMode: serviceLogs.setSearchMode,
                setHistoryQInput: serviceLogs.setHistoryQInput,
                onTogglePaused: () => serviceLogs.setPaused((p) => !p),
                refresh: serviceLogs.refresh,
                clear: serviceLogs.clear,
                scrollRef: serviceLogs.scrollRef,
                loadOlder: serviceLogs.loadOlder,
                jumpToLatest: serviceLogs.jumpToLatest,
                download: serviceLogs.download,
                setGap: serviceLogs.setGap,
                retryConnection: serviceLogs.retryConnection,
              }}
              deployLogs={{
                entries: deployLogsHook.entries,
                loading: deployLogsHook.loading,
                loadingOlder: deployLogsHook.loadingOlder,
                error: deployLogsHook.error,
                filter: deployLogsHook.filter,
                level: deployLogsHook.level,
                deployId: deployLogDeployId,
                hasMoreOlder: deployLogsHook.hasMoreOlder,
                connected: deployLogsHook.connected,
                reconnecting: deployLogsHook.reconnecting,
                exporting: deployLogsHook.exporting,
              }}
              deployLogActions={{
                download: deployLogsHook.download,
                setFilter: deployLogsHook.setFilter,
                setLevel: deployLogsHook.setLevel,
                setDeployId: (val) => {
                  deployLogManualSelectRef.current = true;
                  setDeployLogDeployId(String(val));
                },
                refresh: deployLogsHook.refresh,
                clear: deployLogsHook.clear,
                loadOlder: deployLogsHook.loadOlder,
                scrollRef: deployLogsHook.scrollRef,
                retryConnection: deployLogsHook.retryConnection,
              }}
              deploys={deploys}
              currentDeployForLogs={currentDeployForLogs}
              id={id}
              isDesktop={isDesktop}
              handleDownloadEntries={handleDownloadEntries}
              handleCopyEntries={handleCopyEntries}
            />
          )}

          {activeTab === "sharing" && !shareAccess.loading && effectiveIsOwner ? (
            <ServiceSharingPanel service={service} />
          ) : null}

          {activeTab === "shell" ? (
            <Box sx={{ minWidth: 0 }}>
              <ShellPanel
                service={service}
                enabled={Boolean(effectiveIsOwner || shareAccess.permissions?.can_shell)}
              />
            </Box>
          ) : null}

          {activeTab === "settings" && (
            <SettingsPanel
              onSectionChange={handleSettingsSectionChange}
              service={service}
              planDetail={planDetail}
              networkName={networkName}
              networkDetail={networkDetail}
              selectedNetworkId={selectedNetworkId}
              setSelectedNetworkId={setSelectedNetworkId}
              availableNetworks={availableNetworks}
              networkActionLoading={networkActionLoading}
              onAttachNetwork={handleAttachNetwork}
              onDetachNetwork={handleDetachNetwork}
              onCreateNetwork={handleCreateNetwork}
              attachedVolumes={attachedVolumes}
              availableVolumes={availableVolumes}
              selectedVolumeId={selectedVolumeId}
              setSelectedVolumeId={setSelectedVolumeId}
              volumeActionLoading={volumeActionLoading}
              onAttachVolume={handleAttachVolume}
              onDetachVolume={handleDetachVolume}
              onCreateVolume={handleCreateVolume}
              onUpdateVolume={handleUpdateVolume}
              onDeleteVolume={handleDeleteVolume}
              onViewVolumeFiles={handleViewVolumeFiles}
              onDownloadVolume={handleDownloadVolume}
              canMutateVolumes={
                volumeCapabilities
                  ? Boolean(volumeCapabilities.mutable)
                  : !["running", "queued", "deploying", "stopping", "pending", "updating..."].includes(
                      String(service?.status || "").toLowerCase()
                    ) && !serviceRunning
              }
              volumeMutateReason={
                volumeCapabilities?.reason ||
                (serviceRunning || ["running", "queued", "deploying", "stopping", "pending", "updating..."].includes(
                  String(service?.status || "").toLowerCase()
                )
                  ? "The backend reports that volume changes are unavailable until the service is idle."
                  : "")
              }
              volumeCapabilities={volumeCapabilities}
              onPurgeRuntime={handlePurgeRuntime}
              purgeRuntimeLoading={volumeActionLoading}
              managedByApplication={catalogManaged}
              onOpenManagedApplication={
                service?.application_instance_id
                  ? () => navigate("/dashboard/ready-apps/installations/" + service.application_instance_id)
                  : undefined
              }
              availablePlans={availablePlans}
              plansLoading={plansLoading}
              plansError={plansLoadError}
              onRefreshPlans={fetchPlans}
              selectedPlanId={selectedPlanId}
              setSelectedPlanId={setSelectedPlanId}
              planActionLoading={planActionLoading}
              onApplyPlan={handleApplyPlan}
              databaseBindings={databaseBindings}
              databaseResources={databaseResources}
              catalogDatabaseDependencies={catalogDatabaseDependencies}
              databaseLoading={databaseLoading}
              databaseActionLoading={databaseActionLoading}
              onBindDatabase={handleBindDatabase}
              onUnbindDatabase={handleUnbindDatabase}
              error={error}
              successMessage={settingsSuccess}
            />
          )}
        </Box>

        {/* Mobile edge nav FAB + bottom sheet */}
        {!isDesktop ? (
          <MobileNavFab
            allowedTabs={allowedTabs}
            activeTab={activeTab}
            setActiveTab={handleServiceTabChange}
            glassTokens={detailGlass}
          />
        ) : null}

        <Snackbar
          open={!!snackbar}
          autoHideDuration={6000}
          onClose={() => setSnackbar(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        >
          <Alert onClose={() => setSnackbar(null)} severity={snackbar?.severity || "info"} sx={{ width: '100%' }}>
            {snackbar?.message}
          </Alert>
        </Snackbar>

        <Dialog open={filesDialogOpen} onClose={() => setFilesDialogOpen(false)}>
          <DialogTitle>Volume Files</DialogTitle>
          <DialogContent>
            {volumeActionLoading ? <CircularProgress size={24} /> : (
              volumeFiles.length ? (
                volumeFiles.map((f, i) => <Typography key={i}>{f}</Typography>)
              ) : <Typography>No files.</Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setFilesDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={confirmDialog.open} onClose={closeConfirm}>
          <DialogTitle>{t(confirmDialog.title)}</DialogTitle>
          <DialogContent>
            <Typography>{t(confirmDialog.message)}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeConfirm} disabled={confirmDialog.loading}>Cancel</Button>
            <Button
              color="error"
              disabled={confirmDialog.loading}
              onClick={async () => {
                setConfirmDialog(p => ({ ...p, loading: true }));
                if (confirmDialog.type === "delete") {
                  await handleDeleteDeploy(confirmDialog.deployId);
                }
                closeConfirm();
              }}
            >
              {confirmDialog.loading ? "Confirming..." : "Confirm"}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
      </Box>
    </Box>
    </TranslatedTextTree>
  );
}