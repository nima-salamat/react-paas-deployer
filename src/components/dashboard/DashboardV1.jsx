import React, { Suspense, useEffect, useMemo, useState } from "react";
import {
  Box, Button, Chip, GlobalStyles, IconButton, Skeleton, Stack, Tooltip, Typography, alpha,
} from "@mui/material";
import { ThemeProvider, createTheme, useTheme } from "@mui/material/styles";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BrushRoundedIcon from "@mui/icons-material/BrushRounded";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import MiscellaneousServicesRoundedIcon from "@mui/icons-material/MiscellaneousServicesRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import SmartToyRoundedIcon from "@mui/icons-material/SmartToyRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import WalletRoundedIcon from "@mui/icons-material/WalletRounded";
import AccountMenu from "../layout/AccountMenu.jsx";
import AccountPreferences from "../layout/AccountPreferences.jsx";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { DASHBOARD_APPEARANCE_EVENT, DASHBOARD_SURFACES, getDashboardBackgroundAsset, readDashboardAppearance } from "./dashboardAppearance.js";
import DashboardV1Sidebar from "./DashboardV1Sidebar.jsx";

const DASHBOARD_VERSION_KEY = "paas-dashboard-version";
const API_ROOT = ("https://" + String(import.meta.env.VITE_API_BASE || "")).replace(/\/+$/, "");

// Explicit CSS radii avoid MUI's numeric sx multiplier becoming oversized
// when the application theme uses a 16px base shape radius.
const V1_RADIUS = Object.freeze({
  surface: "14px",
  nested: "10px",
  table: "12px",
  dialog: "16px",
  field: "9px",
  control: "9px",
  alert: "12px",
  chip: "7px",
});

const DASHBOARD_GLASS_RENDER_STYLES = {
  frosted: { fill: 1, saturation: 155, border: 0.09, highlightLight: 0.58, highlightDark: 0.09, wash: 0.025, shadow: "frosted" },
  floating: { fill: 0.82, saturation: 180, border: 0.17, highlightLight: 0.76, highlightDark: 0.12, wash: 0.045, shadow: "floating" },
  "edge-lit": { fill: 0.84, saturation: 168, border: 0.34, highlightLight: 0.88, highlightDark: 0.17, wash: 0.08, shadow: "edge-lit" },
  smoked: { fill: 1.12, saturation: 118, border: 0.12, highlightLight: 0.24, highlightDark: 0.045, wash: 0.018, shadow: "smoked" },
  layered: { fill: 0.88, saturation: 172, border: 0.14, highlightLight: 0.7, highlightDark: 0.13, wash: 0.05, shadow: "layered" },
  clear: { fill: 0.66, saturation: 142, border: 0.065, highlightLight: 0.46, highlightDark: 0.06, wash: 0.018, shadow: "clear" },
};

// Glass reflections are inset-only: adjacent cards must not merge into one halo.
const DASHBOARD_GLASS_SHADOWS = (dark) => ({
  frosted: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.075), inset 0 -1px 0 rgba(0,0,0,0.14)"
    : "inset 0 1px 0 rgba(255,255,255,0.84), inset 0 -1px 0 rgba(35,60,100,0.045)",
  floating: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.16), inset 0 0 18px rgba(96,165,250,0.035)"
    : "inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -1px 0 rgba(40,65,100,0.05), inset 0 0 18px rgba(47,102,255,0.025)",
  "edge-lit": dark
    ? "inset 0 0 0 1px rgba(138,180,255,0.17), inset 0 1px 0 rgba(255,255,255,0.16)"
    : "inset 0 0 0 1px rgba(47,102,255,0.14), inset 0 1px 0 rgba(255,255,255,0.96)",
  smoked: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.2)"
    : "inset 0 1px 0 rgba(255,255,255,0.68), inset 0 -1px 0 rgba(31,48,75,0.055)",
  layered: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.2), inset 0 0 16px rgba(96,165,250,0.035)"
    : "inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -1px 0 rgba(35,60,100,0.055), inset 0 0 16px rgba(47,102,255,0.025)",
  clear: dark
    ? "inset 0 1px 0 rgba(255,255,255,0.055), inset 0 -1px 0 rgba(0,0,0,0.12)"
    : "inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(34,54,88,0.035)",
});

function getDashboardAppearanceCssVariables(appearance, theme) {
  const dark = theme.palette.mode === "dark";
  const shadows = DASHBOARD_GLASS_SHADOWS(dark);
  const variables = { "--dashboard-glass-blur": appearance.blur + "px" };
  for (const definition of DASHBOARD_SURFACES) {
    const config = appearance.surfaces?.[definition.id] || definition.defaults;
    const preset = DASHBOARD_GLASS_RENDER_STYLES[config.style] || DASHBOARD_GLASS_RENDER_STYLES.frosted;
    const opacity = Math.min(0.96, Math.max(0.12, Number(config.opacity ?? definition.defaults.opacity) * preset.fill));
    const paperFill = alpha(theme.palette.background.paper, opacity);
    const highlight = alpha(theme.palette.common.white, dark ? preset.highlightDark : preset.highlightLight);
    const colorWash = alpha(theme.palette.primary.main, preset.wash);
    const background = config.style === "smoked"
      ? "linear-gradient(145deg, " + alpha(dark ? "#060d19" : "#dfe7f2", Math.min(0.9, opacity)) + ", " + paperFill + " 72%)"
      : "linear-gradient(145deg, " + highlight + " 0%, " + paperFill + " 54%, " + colorWash + " 100%)";
    const border = alpha(config.style === "edge-lit" ? theme.palette.primary.main : theme.palette.text.primary, preset.border);
    const edgeStrength = ({
      frosted: 0.86,
      floating: 1.04,
      "edge-lit": 1.18,
      smoked: 0.58,
      layered: 1.08,
      clear: 0.68,
    })[config.style] || 1;
    const edgeOpacity = (value) => Math.min(0.96, value * edgeStrength);
    const edgeTop = alpha(theme.palette.common.white, edgeOpacity(dark ? 0.24 : 0.9));
    const edgeLeft = alpha(dark ? theme.palette.primary.light : theme.palette.primary.main, edgeOpacity(dark ? 0.2 : 0.34));
    const edgeRight = alpha(dark ? "#020817" : "#536783", edgeOpacity(dark ? 0.42 : 0.17));
    const edgeBottom = alpha(dark ? "#020817" : "#30445f", edgeOpacity(dark ? 0.48 : 0.2));
    const edgeShadow = [
      "inset 0 1px 0 " + alpha(theme.palette.common.white, edgeOpacity(dark ? 0.22 : 0.88)),
      "inset 1px 0 0 " + alpha(dark ? theme.palette.primary.light : theme.palette.common.white, edgeOpacity(dark ? 0.16 : 0.62)),
      "inset -1px 0 0 " + alpha(dark ? "#020817" : "#536783", edgeOpacity(dark ? 0.28 : 0.12)),
      "inset 0 -1px 0 " + alpha(dark ? "#020817" : "#30445f", edgeOpacity(dark ? 0.34 : 0.15)),
    ].join(", ");
    const prefix = "--dashboard-" + definition.id;
    variables[prefix + "-blur"] = (config.blur == null ? appearance.blur : config.blur) + "px";
    variables[prefix + "-radius"] = config.radius + "px";
    variables[prefix + "-saturation"] = preset.saturation + "%";
    variables[prefix + "-background"] = background;
    variables[prefix + "-border"] = border;
    variables[prefix + "-edge-top"] = edgeTop;
    variables[prefix + "-edge-left"] = edgeLeft;
    variables[prefix + "-edge-right"] = edgeRight;
    variables[prefix + "-edge-bottom"] = edgeBottom;
    variables[prefix + "-shadow"] = [shadows[preset.shadow], edgeShadow].filter(Boolean).join(", ");
  }
  return variables;
}

const DASHBOARD_SURFACE_GLOBAL_STYLES = {
  '[data-dashboard-version="v1"] [data-dashboard-surface]:not([data-dashboard-surface="nav-item"])': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    contain: "paint",
    backgroundClip: "padding-box",
  },
  '[data-dashboard-surface-host="menu-bar"], .MuiDrawer-paper[data-dashboard-surface-host="menu-bar"]': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    contain: "paint",
    "& > *": { position: "relative", zIndex: 1 },
  },
  '[data-dashboard-surface="navbar"]': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    backgroundClip: "padding-box",
    borderRadius: "var(--dashboard-navbar-radius) !important",
    background: "var(--dashboard-navbar-background) !important",
    borderColor: "var(--dashboard-navbar-border) !important",
    backdropFilter: "blur(var(--dashboard-navbar-blur)) saturate(var(--dashboard-navbar-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-navbar-blur)) saturate(var(--dashboard-navbar-saturation)) !important",
    borderTopColor: "var(--dashboard-navbar-edge-top) !important",
    borderLeftColor: "var(--dashboard-navbar-edge-left) !important",
    borderRightColor: "var(--dashboard-navbar-edge-right) !important",
    borderBottomColor: "var(--dashboard-navbar-edge-bottom) !important",
    boxShadow: "var(--dashboard-navbar-shadow) !important",
  },
  '[data-dashboard-surface-host="menu-bar"]::before, .MuiDrawer-paper[data-dashboard-surface-host="menu-bar"]::before': {
    position: "absolute !important",
    zIndex: "0 !important",
    pointerEvents: "none",
    inset: "5px !important", boxSizing: "border-box",
    borderRadius: "var(--dashboard-menu-bar-radius) !important",
    background: "var(--dashboard-menu-bar-background) !important",
    border: "1px solid var(--dashboard-menu-bar-border) !important",
    borderTopColor: "var(--dashboard-menu-bar-edge-top) !important",
    borderLeftColor: "var(--dashboard-menu-bar-edge-left) !important",
    borderRightColor: "var(--dashboard-menu-bar-edge-right) !important",
    borderBottomColor: "var(--dashboard-menu-bar-edge-bottom) !important",
    backdropFilter: "blur(var(--dashboard-menu-bar-blur)) saturate(var(--dashboard-menu-bar-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-menu-bar-blur)) saturate(var(--dashboard-menu-bar-saturation)) !important",
    boxShadow: "var(--dashboard-menu-bar-shadow) !important",
  },
  '[data-dashboard-surface="nav-item"]': { borderRadius: "var(--dashboard-nav-item-radius) !important" },
  '[data-dashboard-surface="nav-item"].Mui-selected': {
    background: "var(--dashboard-nav-item-background) !important",
    borderColor: "var(--dashboard-nav-item-border) !important",
    borderTopColor: "var(--dashboard-nav-item-edge-top) !important",
    borderLeftColor: "var(--dashboard-nav-item-edge-left) !important",
    borderRightColor: "var(--dashboard-nav-item-edge-right) !important",
    borderBottomColor: "var(--dashboard-nav-item-edge-bottom) !important",
    boxShadow: "var(--dashboard-nav-item-shadow) !important",
    backdropFilter: "blur(var(--dashboard-nav-item-blur)) saturate(var(--dashboard-nav-item-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-nav-item-blur)) saturate(var(--dashboard-nav-item-saturation)) !important",
  },
  '[data-dashboard-version="v1"] [data-dashboard-surface="card"]': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    contain: "paint",
    backgroundClip: "padding-box",
    borderRadius: "var(--dashboard-card-radius) !important",
    background: "var(--dashboard-card-background) !important",
    borderColor: "var(--dashboard-card-border) !important",
    backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    borderTopColor: "var(--dashboard-card-edge-top) !important",
    borderLeftColor: "var(--dashboard-card-edge-left) !important",
    borderRightColor: "var(--dashboard-card-edge-right) !important",
    borderBottomColor: "var(--dashboard-card-edge-bottom) !important",
    boxShadow: "var(--dashboard-card-shadow) !important",
  },
  '[data-dashboard-version="v1"] [data-dashboard-surface="ticket-panel"]': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    backgroundClip: "padding-box",
    borderRadius: "var(--dashboard-card-radius) !important",
    background: "var(--dashboard-card-background) !important",
    border: "1px solid var(--dashboard-card-border) !important",
    borderTopColor: "var(--dashboard-card-edge-top) !important",
    borderLeftColor: "var(--dashboard-card-edge-left) !important",
    borderRightColor: "var(--dashboard-card-edge-right) !important",
    borderBottomColor: "var(--dashboard-card-edge-bottom) !important",
    backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    boxShadow: "var(--dashboard-card-shadow) !important",
  },
  '[data-dashboard-version="v1"] [data-dashboard-surface="ticket-composer"]': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    backgroundClip: "padding-box",
    borderRadius: "18px !important",
    background: "var(--dashboard-card-background) !important",
    borderTopColor: "var(--dashboard-card-edge-top) !important",
    borderLeftColor: "var(--dashboard-card-edge-left) !important",
    borderRightColor: "var(--dashboard-card-edge-right) !important",
    borderBottomColor: "var(--dashboard-card-edge-bottom) !important",
    backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
  },
  '[data-dashboard-version="v1"] main .MuiPaper-outlined:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .MuiCard-root:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .dashboard-glass-card:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .dashboard-interactive-card:not([data-dashboard-surface])': {
    position: "relative",
    isolation: "isolate",
    backgroundClip: "padding-box",
    borderRadius: "var(--dashboard-card-radius) !important",
    background: "var(--dashboard-card-background) !important",
    borderColor: "var(--dashboard-card-border) !important",
    borderTopColor: "var(--dashboard-card-edge-top) !important",
    borderLeftColor: "var(--dashboard-card-edge-left) !important",
    borderRightColor: "var(--dashboard-card-edge-right) !important",
    borderBottomColor: "var(--dashboard-card-edge-bottom) !important",
    boxShadow: "var(--dashboard-card-shadow) !important",
  },
  ...Object.fromEntries(DASHBOARD_SURFACES.filter(({ id }) => !["navbar", "menu-bar", "nav-item", "card"].includes(id)).map(({ id }) => [
    '[data-dashboard-version="v1"] [data-dashboard-surface="' + id + '"]',
    {
      position: "relative !important",
      isolation: "isolate !important",
      overflow: "hidden !important",
      backgroundClip: "padding-box",
      borderRadius: "var(--dashboard-" + id + "-radius) !important",
      background: "var(--dashboard-" + id + "-background) !important",
      borderColor: "var(--dashboard-" + id + "-border) !important",
      borderTopColor: "var(--dashboard-" + id + "-edge-top) !important",
      borderLeftColor: "var(--dashboard-" + id + "-edge-left) !important",
      borderRightColor: "var(--dashboard-" + id + "-edge-right) !important",
      borderBottomColor: "var(--dashboard-" + id + "-edge-bottom) !important",
      backdropFilter: "blur(var(--dashboard-" + id + "-blur)) saturate(var(--dashboard-" + id + "-saturation)) !important",
      WebkitBackdropFilter: "blur(var(--dashboard-" + id + "-blur)) saturate(var(--dashboard-" + id + "-saturation)) !important",
      boxShadow: "var(--dashboard-" + id + "-shadow) !important",
    },
  ])),
  // Nested panels share the parent's backdrop instead of sampling it a second time.
  // Their own reflections remain local, inset-only, and clipped by the parent.
  '[data-dashboard-version="v1"] main .MuiPaper-root .MuiPaper-outlined:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .MuiPaper-root .MuiCard-root:not([data-dashboard-surface])': {
    backdropFilter: "none !important",
    WebkitBackdropFilter: "none !important",
    filter: "none !important",
    WebkitFilter: "none !important",
    boxShadow: "var(--dashboard-card-shadow) !important",
    contain: "paint",
  },
  // Clip each source of light at the rounded widget boundary. Backdrop blur and
  // gradients may render inside the card; element filters and outside shadows may not.
  '[data-dashboard-version="v1"] main :is(.MuiPaper-root, .MuiCard-root, .dashboard-glass-card, .dashboard-interactive-card, [data-liquid-glass], [data-ticket-glass], [data-ready-app-overview], [data-dashboard-surface]:not([data-dashboard-surface="nav-item"])):not([data-service-detail-sticky="true"]):not([data-ticket-liquid-glass="true"])': {
    position: "relative !important",
    isolation: "isolate !important",
    overflow: "hidden !important",
    contain: "paint",
    backgroundClip: "padding-box",
    filter: "none !important",
    WebkitFilter: "none !important",
  },
  '[data-dashboard-version="v1"] main :is(.MuiPaper-root, .MuiCard-root, .dashboard-glass-card, .dashboard-interactive-card, [data-liquid-glass], [data-ticket-glass], [data-ready-app-overview], [data-dashboard-surface]:not([data-dashboard-surface="nav-item"])):not([data-service-detail-sticky="true"]):not([data-ticket-liquid-glass="true"])::before, [data-dashboard-version="v1"] main :is(.MuiPaper-root, .MuiCard-root, .dashboard-glass-card, .dashboard-interactive-card, [data-liquid-glass], [data-ticket-glass], [data-ready-app-overview], [data-dashboard-surface]:not([data-dashboard-surface="nav-item"])):not([data-service-detail-sticky="true"]):not([data-ticket-liquid-glass="true"])::after': {
    filter: "none !important",
    WebkitFilter: "none !important",
  },

};
function pageTitle(pathname, search, t) {
  if (pathname === "/dashboard/v1") return t("Overview");
  if (pathname.startsWith("/dashboard/v1/ready-apps/installations")) return t("Installed Apps");
  if (pathname.startsWith("/dashboard/v1/plans/catalog")) return t("Ready Apps");
  if (pathname.startsWith("/dashboard/v1/services")) return t("Services");
  if (pathname.startsWith("/dashboard/v1/agents")) return t("Agents");
  if (pathname.startsWith("/dashboard/v1/networks")) return t("Networks");
  if (pathname.startsWith("/dashboard/v1/volumes")) return t("Volumes");
  if (pathname.startsWith("/dashboard/v1/usage")) return t("Usage & billing");
  if (pathname.startsWith("/dashboard/v1/plans")) {
    return new URLSearchParams(search).get("mode") === "project"
      ? t("Application plans")
      : t("New deployment");
  }
  if (pathname.startsWith("/dashboard/v1/tickets/new")) return t("New ticket");
  if (pathname.startsWith("/dashboard/v1/tickets")) return t("Support");
  if (pathname.startsWith("/dashboard/v1/personalization")) return t("Personalization");
  if (pathname.startsWith("/dashboard/v1/profile")) return t("Profile");
  return t("Workspace");
}

function pageIcon(pathname, search) {
  if (pathname === "/dashboard/v1") return DashboardRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/ready-apps/installations")) return AutoAwesomeRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/plans/catalog")) return AppsRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/services")) return MiscellaneousServicesRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/agents")) return SmartToyRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/networks")) return HubRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/volumes")) return LayersRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/usage")) return WalletRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/plans")) {
    return new URLSearchParams(search).get("mode") === "project"
      ? CodeRoundedIcon
      : SellOutlinedIcon;
  }
  if (pathname.startsWith("/dashboard/v1/tickets")) return SupportAgentRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/personalization")) return BrushRoundedIcon;
  if (pathname.startsWith("/dashboard/v1/profile")) return PersonRoundedIcon;
  return DashboardRoundedIcon;
}

export default function DashboardV1({ themeMode = "system", onThemeModeChange }) {
  const theme = useTheme();
  const { t } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isServiceDetailRoute = location.pathname.startsWith("/dashboard/v1/services/");
  const isTicketDetailRoute = /^\/dashboard\/v1\/tickets\/[^/]+\/?$/.test(location.pathname)
    && !location.pathname.endsWith("/new");
  const [balance, setBalance] = useState(null);
  const [appearance, setAppearance] = useState(readDashboardAppearance);

  useEffect(() => {
    const syncAppearance = () => setAppearance(readDashboardAppearance());
    window.addEventListener(DASHBOARD_APPEARANCE_EVENT, syncAppearance);
    window.addEventListener("storage", syncAppearance);
    return () => {
      window.removeEventListener(DASHBOARD_APPEARANCE_EVENT, syncAppearance);
      window.removeEventListener("storage", syncAppearance);
    };
  }, []);

  const appearanceSurfaceVariables = useMemo(() => getDashboardAppearanceCssVariables(appearance, theme), [appearance, theme]);

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    // Drawer content is portaled to document.body, so publish the appearance
    // variables at document scope as well as on the dashboard root.
    for (const [property, value] of Object.entries(appearanceSurfaceVariables)) {
      rootStyle.setProperty(property, value);
    }
    return () => {
      for (const property of Object.keys(appearanceSurfaceVariables)) {
        rootStyle.removeProperty(property);
      }
    };
  }, [appearanceSurfaceVariables]);
  const title = useMemo(() => pageTitle(location.pathname, location.search, t), [location.pathname, location.search, t]);
  const PageIcon = pageIcon(location.pathname, location.search);
  const isDeploymentArea = location.pathname.startsWith("/dashboard/v1/plans");
  const legacyTab = new URLSearchParams(location.search).get("tab");
  const legacyTabPath = location.pathname === "/dashboard/v1" &&
    ["services", "networks", "volumes"].includes(legacyTab)
    ? "/dashboard/v1/" + legacyTab
    : null;
  const v1Theme = useMemo(() => createTheme(theme, {
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
      button: { fontWeight: 750, textTransform: "none" },
      h4: { fontWeight: 900, letterSpacing: "-0.035em" },
      h5: { fontWeight: 850, letterSpacing: "-0.03em" },
      h6: { fontWeight: 850, letterSpacing: "-0.025em" },
    },
    components: {
      MuiPaper: {
        styleOverrides: {
          root: { borderRadius: V1_RADIUS.surface, backgroundImage: "none" },
          outlined: {
            borderRadius: V1_RADIUS.surface,
            borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.075 : 0.055),
            backgroundImage: "none",
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: V1_RADIUS.surface,
            backgroundImage: "none",
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.56 : 0.7),
            border: "1px solid " + alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.07 : 0.055),
            boxShadow: theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -1px 0 rgba(0,0,0,0.14)"
              : "inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(36,55,86,0.04)",
            overflow: "hidden",
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: V1_RADIUS.dialog,
            border: "1px solid " + alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.09 : 0.065),
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.78 : 0.82),
            backgroundImage: theme.palette.mode === "dark"
              ? "linear-gradient(145deg, rgba(36,53,80,0.42), rgba(13,23,40,0.28))"
              : "linear-gradient(145deg, rgba(255,255,255,0.52), rgba(232,241,255,0.36))",
            backdropFilter: "none !important",
            WebkitBackdropFilter: "none !important",
            boxShadow: theme.palette.mode === "dark"
              ? "0 5px 14px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.045)"
              : "0 5px 14px rgba(15,23,42,0.055), inset 0 1px 0 rgba(255,255,255,0.64)",
          },
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: { padding: "22px 24px 10px", fontWeight: 900, letterSpacing: "-0.02em" },
        },
      },
      MuiDialogContent: {
        styleOverrides: { root: { padding: "14px 24px 20px" } },
      },
      MuiDialogActions: {
        styleOverrides: { root: { padding: "10px 24px 22px", gap: 6 } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: V1_RADIUS.field,
            backgroundColor: theme.palette.background.paper,
            "&.Mui-focused": {
              boxShadow: "0 0 0 3px " + alpha(theme.palette.primary.main, 0.12),
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: V1_RADIUS.control,
            fontWeight: 750,
            textTransform: "none",
            transition: "background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease",
            "&:focus-visible": {
              outline: "3px solid " + alpha(theme.palette.primary.main, 0.24),
              outlineOffset: 2,
            },
          },
          contained: {
            boxShadow: "none",
            "&:hover": {
              boxShadow: "none",
              transform: "translateY(-1px)",
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: V1_RADIUS.control,
            transition: "background-color 150ms ease, color 150ms ease, border-color 150ms ease",
            "&:hover": { backgroundColor: theme.palette.action.hover },
            "&:focus-visible": {
              outline: "3px solid " + alpha(theme.palette.primary.main, 0.24),
              outlineOffset: 2,
            },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: { root: { borderRadius: V1_RADIUS.control } },
      },
      MuiAlert: {
        styleOverrides: { root: { borderRadius: V1_RADIUS.alert, alignItems: "center" } },
      },
      MuiChip: {
        styleOverrides: { root: { borderRadius: V1_RADIUS.chip, fontWeight: 750 } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: theme.palette.divider, paddingTop: 10, paddingBottom: 10 },
          head: {
            backgroundColor: theme.palette.action.hover,
            color: theme.palette.text.secondary,
            fontSize: 10.5,
            fontWeight: 900,
            letterSpacing: "0.045em",
            whiteSpace: "nowrap",
          },
        },
      },
      MuiTab: {
        styleOverrides: { root: { minHeight: 44, fontWeight: 750, textTransform: "none" } },
      },
      MuiTabs: {
        styleOverrides: { indicator: { height: 3, borderRadius: "3px" } },
      },
      MuiPaginationItem: {
        styleOverrides: {
          root: {
            minWidth: 34,
            height: 34,
            borderRadius: V1_RADIUS.control,
            fontWeight: 750,
            transition: "background-color 140ms ease, color 140ms ease, box-shadow 140ms ease",
            "&.Mui-selected": {
              fontWeight: 900,
              boxShadow: "inset 0 0 0 1px " + alpha(theme.palette.primary.main, 0.2),
            },
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            position: "relative",
            marginTop: 4,
            overflow: "hidden",
            border: "1px solid " + alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.085 : 0.06),
            borderRadius: V1_RADIUS.nested,
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.76 : 0.82),
            backgroundImage: theme.palette.mode === "dark"
              ? "linear-gradient(145deg, rgba(43,61,91,0.42), rgba(14,24,41,0.24))"
              : "linear-gradient(145deg, rgba(255,255,255,0.64), rgba(232,241,255,0.38))",
            backdropFilter: "none !important",
            WebkitBackdropFilter: "none !important",
            boxShadow: theme.palette.mode === "dark"
              ? "0 4px 12px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.055)"
              : "0 4px 12px rgba(23,42,72,0.045), inset 0 1px 0 rgba(255,255,255,0.72)",
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            overflow: "hidden",
            border: "1px solid " + alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.085 : 0.06),
            borderRadius: V1_RADIUS.nested,
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.74 : 0.82),
            backdropFilter: "none !important",
            WebkitBackdropFilter: "none !important",
            boxShadow: theme.palette.mode === "dark" ? "0 4px 12px rgba(0,0,0,0.18)" : "0 4px 12px rgba(23,42,72,0.045)",
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.84 : 0.88),
            backdropFilter: "none !important",
            WebkitBackdropFilter: "none !important",
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            border: "1px solid " + alpha(theme.palette.text.primary, 0.08),
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.88 : 0.92),
            color: theme.palette.text.primary,
            backdropFilter: "none !important",
            WebkitBackdropFilter: "none !important",
            boxShadow: theme.palette.mode === "dark" ? "0 2px 6px rgba(0,0,0,0.18)" : "0 2px 6px rgba(26,43,70,0.045)",
          },
        },
      },
    },
  }), [theme, appearance.blur]);

  useEffect(() => {
    try { window.localStorage.setItem(DASHBOARD_VERSION_KEY, "v1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (isServiceDetailRoute) return undefined;

    let active = true;
    const refreshBalance = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await apiRequest({ method: "GET", url: API_ROOT + "/users/user/" });
        const user = response?.data?.user || response?.data?.data?.user;
        if (active && user?.balance != null) setBalance(String(user.balance));
      } catch {
        // Keep the last confirmed balance during transient API errors.
      }
    };

    void refreshBalance();
    const timer = window.setInterval(refreshBalance, 60000);
    const onFocus = () => void refreshBalance();
    const onVisible = () => { if (document.visibilityState === "visible") void refreshBalance(); };
    const onBalanceUpdated = () => void refreshBalance();
    window.addEventListener("focus", onFocus);
    window.addEventListener("balance-updated", onBalanceUpdated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("balance-updated", onBalanceUpdated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isServiceDetailRoute]);

  if (legacyTabPath) return <Navigate to={legacyTabPath} replace />;

  const navButtonSx = {
    width: 36, height: 36, borderRadius: "11px",
    color: "text.secondary",
    bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.36 : 0.48),
    backdropFilter: "none !important",
    WebkitBackdropFilter: "none !important",
    "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.12), color: "primary.main" },
  };

  const header = (
    <Box
      component="header"
      data-dashboard-surface="navbar"
      sx={{
        position: "relative",
        zIndex: theme.zIndex.appBar,
        display: "flex", alignItems: "center", gap: 1.5,
        isolation: "isolate",
        overflow: "hidden",
        minHeight: { xs: 62, sm: 68 },
        flexShrink: 0,
        mt: { xs: 0.75, sm: 1 },
        mx: { xs: 0.75, sm: 1.15 },
        px: { xs: 1.1, sm: 2, lg: 2.75 },
        borderRadius: { xs: "15px", sm: "19px" },
        border: "1px solid",
        borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.085 : 0.065),
        background: theme.palette.mode === "dark"
          ? "linear-gradient(110deg, rgba(27,41,65,0.76), rgba(17,27,44,0.55) 54%, rgba(24,39,62,0.68))"
          : "linear-gradient(110deg, rgba(255,255,255,0.88), rgba(238,245,255,0.68) 54%, rgba(255,255,255,0.8))",
        backdropFilter: "none !important",
        WebkitBackdropFilter: "none !important",
        boxShadow: theme.palette.mode === "dark"
          ? "inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.16)"
          : "inset 0 1px 0 rgba(255,255,255,0.94), inset 0 -1px 0 rgba(40,65,100,0.045)",
        "&::before": {
          content: '""',
          position: "absolute",
          inset: 0,
          borderRadius: "inherit",
          pointerEvents: "none",
          background: theme.palette.mode === "dark"
            ? "linear-gradient(105deg, rgba(255,255,255,0.085), transparent 29%, rgba(96,165,250,0.07) 71%, transparent)"
            : "linear-gradient(105deg, rgba(255,255,255,0.92), transparent 30%, rgba(96,165,250,0.09) 73%, transparent)",
        },
        "& > *": { position: "relative", zIndex: 1 },
      }}
    >
      <Tooltip title={t("Open menu")}>
        <IconButton
          onClick={() => setMobileOpen(true)}
          aria-label={t("Open menu")}
          sx={{ ...navButtonSx, display: { xs: "inline-flex", md: "none" }, flexShrink: 0 }}
        >
          <MenuRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Box sx={{ minWidth: 0, flex: 1, display: "flex", alignItems: "center", gap: { xs: 1, sm: 1.25 } }}>
        <Box
          sx={{
            width: { xs: 36, sm: 40 },
            height: { xs: 36, sm: 40 },
            flexShrink: 0,
            display: "grid",
            placeItems: "center",
            borderRadius: "12px",
            color: "primary.main",
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.11),
            boxShadow: theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(255,255,255,0.075), 0 5px 15px rgba(0,0,0,0.14)"
              : "inset 0 1px 0 rgba(255,255,255,0.85), 0 5px 15px rgba(49,86,145,0.07)",
          }}
        >
          <PageIcon sx={{ fontSize: { xs: 19, sm: 21 } }} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            noWrap
            sx={{
              minWidth: 0,
              fontSize: { xs: 18, sm: 21 },
              lineHeight: 1.1,
              fontWeight: 950,
              letterSpacing: "-0.035em",
              color: isDeploymentArea ? "primary.main" : "text.primary",
            }}
          >
            {title}
          </Typography>
        </Box>
      </Box>

      <Chip
        label={balance == null ? t("V1 preview") : Number(balance).toLocaleString(undefined, { maximumFractionDigits: 3 }) + " " + t("Toman")}
        icon={<WalletRoundedIcon />}
        onClick={() => navigate("/dashboard/v1/usage")}
        variant="outlined"
        sx={{
          display: { xs: "none", sm: "inline-flex" },
          maxWidth: 190, height: 36, borderRadius: "9px",
          fontWeight: 850, fontSize: 11.5, cursor: "pointer",
          borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.08 : 0.055),
          bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.38 : 0.5),
          backdropFilter: "none !important",
          WebkitBackdropFilter: "none !important",
          "& .MuiChip-icon": { color: "primary.main", fontSize: 17 },
        }}
      />

      <Button
        variant="contained"
        size="medium"
        startIcon={<AutoAwesomeRoundedIcon />}
        onClick={() => navigate("/dashboard/v1/plans")}
        sx={{
          flexShrink: 0, minHeight: 36, px: { xs: 1.1, sm: 1.6 },
          borderRadius: "9px", boxShadow: "none", fontWeight: 850, fontSize: 11.5,
          "& .MuiButton-startIcon": { mr: { xs: 0.4, sm: 0.8 }, ml: { xs: 0, sm: -0.5 } },
        }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{t("New deployment")}</Box>
        <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>{t("Deploy")}</Box>
      </Button>

      <AccountMenu
        profilePath="/dashboard/v1/profile"
        usagePath="/dashboard/v1/usage"
        homePath="/"
        balance={balance}
        size={32}
        buttonSx={{
          border: "1px solid",
          borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.08 : 0.055),
          bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.38 : 0.5),
          backdropFilter: "none !important",
          WebkitBackdropFilter: "none !important",
        }}
        preferences={
          <AccountPreferences
            themeMode={themeMode}
            onThemeModeChange={onThemeModeChange}
          />
        }
      />
    </Box>
  );

  return (
    <ThemeProvider theme={v1Theme}>
      <GlobalStyles styles={DASHBOARD_SURFACE_GLOBAL_STYLES} />
      <Box
        data-dashboard-version="v1"
        style={appearanceSurfaceVariables}
        sx={{
          display: "flex",
          width: "100%",
          height: "100dvh",
          minHeight: 0,
          maxHeight: "100dvh",
          overflow: "hidden",
          bgcolor: "background.default",
          backgroundImage: `url("${getDashboardBackgroundAsset(theme.palette.mode, appearance.background)}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          color: "text.primary",
        }}
      >
      <DashboardV1Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={isServiceDetailRoute && !mobileOpen}
      />

      <Box sx={{ minWidth: 0, minHeight: 0, height: "100%", maxHeight: "100%", flex: "1 1 auto", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative", zIndex: 0, isolation: "isolate" }}>
        {!isServiceDetailRoute && header}
        <Box
          component="main"
          data-dashboard-v1-scroll="content"
          sx={{
            width: "100%",
            minWidth: 0,
            minHeight: 0,
            flex: "1 1 auto",
            overflowY: isTicketDetailRoute ? "hidden" : "auto",
            overflowX: "hidden",
            display: isTicketDetailRoute ? "flex" : "block",
            flexDirection: isTicketDetailRoute ? "column" : undefined,
            alignItems: isTicketDetailRoute ? "stretch" : undefined,
            overscrollBehaviorY: "contain",
            WebkitOverflowScrolling: "touch",
            scrollbarWidth: "thin",
            scrollbarColor: theme.palette.mode === "dark"
              ? "rgba(126, 166, 255, 0.58) transparent"
              : "rgba(74, 112, 190, 0.48) transparent",
            "&::-webkit-scrollbar": {
              width: 8,
              height: 8,
              background: "transparent",
            },
            "&::-webkit-scrollbar-track": {
              background: "transparent",
              borderRadius: "999px",
              marginBlock: "8px",
            },
            "&::-webkit-scrollbar-thumb": {
              borderRadius: "999px",
              border: "2px solid transparent",
              backgroundClip: "padding-box",
              minHeight: 42,
              backgroundImage: theme.palette.mode === "dark"
                ? "linear-gradient(180deg, rgba(145, 180, 255, 0.68), rgba(82, 119, 210, 0.48))"
                : "linear-gradient(180deg, rgba(91, 132, 207, 0.58), rgba(65, 101, 177, 0.42))",
              transition: "background 160ms ease",
            },
            "&::-webkit-scrollbar-thumb:hover": {
              backgroundImage: theme.palette.mode === "dark"
                ? "linear-gradient(180deg, rgba(173, 199, 255, 0.88), rgba(101, 139, 230, 0.72))"
                : "linear-gradient(180deg, rgba(77, 123, 210, 0.78), rgba(57, 91, 164, 0.66))",
            },
            "&::-webkit-scrollbar-button": {
              display: "none",
              width: 0,
              height: 0,
            },
            "&::-webkit-scrollbar-corner": {
              background: "transparent",
            },
            px: isServiceDetailRoute ? 0 : isTicketDetailRoute ? 0 : { xs: 1.25, sm: 2, lg: 2.5 },
            py: isServiceDetailRoute ? 0 : isTicketDetailRoute ? 0 : { xs: 1.5, sm: 2, lg: 2.5 },
            boxSizing: "border-box",
            "& .MuiContainer-root": { width: "100%", maxWidth: "none", px: "0 !important" },
            "& .MuiPaper-root": {
              borderRadius: V1_RADIUS.surface,
            },
            "& .MuiPaper-root .MuiPaper-root": {
              borderRadius: V1_RADIUS.nested,
            },
            "& .MuiPaper-outlined": {
              position: "relative",
              isolation: "isolate",
              overflow: "hidden",
              contain: "paint",
              borderColor: "var(--dashboard-card-border)",
              borderTopColor: "var(--dashboard-card-edge-top)",
              borderLeftColor: "var(--dashboard-card-edge-left)",
              borderRightColor: "var(--dashboard-card-edge-right)",
              borderBottomColor: "var(--dashboard-card-edge-bottom)",
              background: "var(--dashboard-card-background) !important",
              backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation))",
              WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation))",
              filter: "none",
              boxShadow: "var(--dashboard-card-shadow) !important",
            },
            "& .MuiCard-root": {
              position: "relative",
              isolation: "isolate",
              overflow: "hidden",
              contain: "paint",
              borderRadius: V1_RADIUS.surface,
              borderColor: "var(--dashboard-card-border)",
              background: "var(--dashboard-card-background) !important",
              backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation))",
              WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation))",
              filter: "none",
              boxShadow: "var(--dashboard-card-shadow) !important",
            },
            "& .MuiCardActionArea-root": {
              transition: "background-color 150ms ease",
              "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.035) },
            },
            "& .MuiTableContainer-root": {
              maxWidth: "100%",
              borderRadius: V1_RADIUS.table,
              overflowX: "auto",
            },
            "& .MuiTable-root": { borderCollapse: "separate", borderSpacing: 0 },
            "& .MuiTableHead-root .MuiTableCell-root": {
              bgcolor: "action.hover", color: "text.secondary",
              fontSize: 10.5, fontWeight: 900, letterSpacing: "0.045em",
              whiteSpace: "nowrap", borderColor: "divider",
            },
            "& .MuiTableCell-root": { borderColor: "divider", py: 1.25 },
            "& .MuiTableBody-root .MuiTableRow-root": {
              transition: "background-color 140ms ease",
              "&:nth-of-type(even)": {
                bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.025 : 0.012),
              },
              "&:last-child .MuiTableCell-root": { borderBottom: 0 },
            },
            "& .MuiTableBody-root .MuiTableRow-root:hover": {
              bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.09 : 0.045),
            },
            "& .MuiPagination-ul": { gap: 0.35 },
            "& .dashboard-interactive-card, & .dashboard-glass-card": {
              position: "relative",
              isolation: "isolate",
              overflow: "hidden",
              contain: "paint",
              border: "1px solid",
              borderColor: "var(--dashboard-card-border)",
              background: "var(--dashboard-card-background) !important",
              backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation))",
              WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation))",
              filter: "none",
              boxShadow: "var(--dashboard-card-shadow) !important",
              transition: "background-color 160ms ease, border-color 160ms ease",
            },
            "& .dashboard-interactive-card:hover": {
              transform: "translateY(-1px)",
              borderColor: alpha(theme.palette.primary.main, 0.24),
              backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.065 : 0.035),
              boxShadow: "none !important",
              "@media (prefers-reduced-motion: reduce)": { transform: "none" },
            },
            "& .MuiDialog-paper": {
              borderRadius: V1_RADIUS.dialog, border: "1px solid", borderColor: "divider",
              boxShadow: "0 5px 14px rgba(15,23,42,0.055)",
            },
            "& .MuiDialogTitle-root": { px: { xs: 2.25, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900, letterSpacing: "-0.02em" },
            "& .MuiDialogContent-root": { px: { xs: 2.25, sm: 3 }, py: 2 },
            "& .MuiDialogActions-root": { px: { xs: 2.25, sm: 3 }, pb: 2.5, gap: 0.75 },
            "& .MuiOutlinedInput-root": {
              borderRadius: V1_RADIUS.field,
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.58 : 0.72),
              backdropFilter: "none !important",
              transition: "box-shadow 140ms ease, border-color 140ms ease",
              "&.Mui-focused": { boxShadow: (theme) => "0 0 0 3px " + alpha(theme.palette.primary.main, 0.12) },
            },
            "& .MuiButton-root": { borderRadius: V1_RADIUS.control, fontWeight: 750 },
            "& .MuiIconButton-root": { borderRadius: V1_RADIUS.control },
            "& .MuiToggleButton-root": { borderRadius: V1_RADIUS.control },
            "& .MuiButton-contained": { boxShadow: "none", "&:hover": { boxShadow: "none" } },
            "& .MuiAlert-root": { borderRadius: V1_RADIUS.alert, alignItems: "center" },
            "& .MuiChip-root": { borderRadius: V1_RADIUS.chip, fontWeight: 750 },
            "& .MuiTabs-indicator": { height: 3, borderRadius: "3px" },
            "& .MuiTab-root": { minHeight: 44, fontWeight: 750, textTransform: "none" },
          }}
        >
          <Box
            sx={{
              width: "100%",
              maxWidth: 1580,
              mx: "auto",
              minWidth: 0,
              // Ticket details must receive a definite height from the dashboard
              // so a long transcript scrolls internally instead of pushing the composer
              // below the visible area.
              ...(isTicketDetailRoute ? {
                // This wrapper occupies only the remaining content area below
                // the navbar. Flex determines its height; do not add 100% again.
                flex: "1 1 0%",
                minHeight: 0,
                maxHeight: "100%",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxSizing: "border-box",
              } : {}),
            }}
          >
            <Suspense
              fallback={
                <Stack spacing={2} sx={{ py: { xs: 0.5, sm: 1 } }}>
                  <Skeleton variant="rounded" height={76} sx={{ borderRadius: "14px" }} />
                  <Skeleton variant="rounded" height={42} sx={{ borderRadius: "12px", width: { xs: "100%", sm: "68%" } }} />
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))" }, gap: 1.5 }}>
                    <Skeleton variant="rounded" height={190} sx={{ borderRadius: "14px" }} />
                    <Skeleton variant="rounded" height={190} sx={{ borderRadius: "14px" }} />
                  </Box>
                </Stack>
              }
            >
              <Outlet />
            </Suspense>
          </Box>
        </Box>
      </Box>
      </Box>
    </ThemeProvider>
  );
}
