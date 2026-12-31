import React, { Suspense, useEffect, useMemo, useState } from "react";
import {
  Box, Button, Chip, Drawer, GlobalStyles, IconButton, List,
  ListItemButton, ListItemIcon, ListItemText, Skeleton, Stack, Tooltip, Typography, alpha,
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
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import WalletRoundedIcon from "@mui/icons-material/WalletRounded";
import AccountMenu from "../layout/AccountMenu.jsx";
import AccountPreferences from "../layout/AccountPreferences.jsx";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { DASHBOARD_APPEARANCE_EVENT, DASHBOARD_SURFACES, getDashboardBackgroundAsset, readDashboardAppearance } from "./dashboardAppearance.js";
import { prefetchDashboardRoute } from "./dashboardRoutePrefetch.js";

const DASHBOARD_VERSION_KEY = "paas-dashboard-version";
const API_ROOT = ("https://" + String(import.meta.env.VITE_API_BASE || "")).replace(/\/+$/, "");
const SIDEBAR_WIDTH = 264;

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

const DASHBOARD_GLASS_SHADOWS = (dark) => ({
  frosted: dark ? "0 8px 24px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.055)" : "0 8px 24px rgba(34,54,88,0.065), inset 0 1px 0 rgba(255,255,255,0.68)",
  floating: dark ? "0 15px 34px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.12)" : "0 15px 34px rgba(34,54,88,0.12), inset 0 1px 0 rgba(255,255,255,0.88), inset 0 -1px 0 rgba(40,65,100,0.045)",
  "edge-lit": dark ? "0 0 0 1px rgba(138,180,255,0.12), 0 10px 28px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.17)" : "0 0 0 1px rgba(47,102,255,0.1), 0 10px 28px rgba(39,70,120,0.09), inset 0 1px 0 rgba(255,255,255,0.95)",
  smoked: dark ? "0 10px 28px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.045)" : "0 10px 28px rgba(31,48,75,0.1), inset 0 1px 0 rgba(255,255,255,0.55)",
  layered: dark ? "0 13px 30px rgba(0,0,0,0.2), 0 2px 7px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.15)" : "0 13px 30px rgba(34,54,88,0.085), 0 2px 7px rgba(34,54,88,0.045), inset 0 1px 0 rgba(255,255,255,0.88), inset 0 -1px 0 rgba(35,60,100,0.04)",
  clear: dark ? "0 4px 14px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.045)" : "0 4px 14px rgba(34,54,88,0.045), inset 0 1px 0 rgba(255,255,255,0.58)",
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
    const prefix = "--dashboard-" + definition.id;
    variables[prefix + "-blur"] = (config.blur == null ? appearance.blur : config.blur) + "px";
    variables[prefix + "-radius"] = config.radius + "px";
    variables[prefix + "-saturation"] = preset.saturation + "%";
    variables[prefix + "-background"] = background;
    variables[prefix + "-border"] = border;
    variables[prefix + "-shadow"] = shadows[preset.shadow];
  }
  return variables;
}

const DASHBOARD_SURFACE_GLOBAL_STYLES = {
  '[data-dashboard-surface="navbar"]': {
    borderRadius: "var(--dashboard-navbar-radius) !important",
    background: "var(--dashboard-navbar-background) !important",
    borderColor: "var(--dashboard-navbar-border) !important",
    backdropFilter: "blur(var(--dashboard-navbar-blur)) saturate(var(--dashboard-navbar-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-navbar-blur)) saturate(var(--dashboard-navbar-saturation)) !important",
    boxShadow: "var(--dashboard-navbar-shadow) !important",
  },
  '[data-dashboard-surface-host="menu-bar"]::before, .MuiDrawer-paper[data-dashboard-surface-host="menu-bar"]::before': {
    inset: "5px !important", boxSizing: "border-box",
    borderRadius: "var(--dashboard-menu-bar-radius) !important",
    background: "var(--dashboard-menu-bar-background) !important",
    border: "1px solid var(--dashboard-menu-bar-border) !important",
    backdropFilter: "blur(var(--dashboard-menu-bar-blur)) saturate(var(--dashboard-menu-bar-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-menu-bar-blur)) saturate(var(--dashboard-menu-bar-saturation)) !important",
    boxShadow: "var(--dashboard-menu-bar-shadow) !important",
  },
  '[data-dashboard-surface="nav-item"]': { borderRadius: "var(--dashboard-nav-item-radius) !important" },
  '[data-dashboard-surface="nav-item"].Mui-selected': {
    background: "var(--dashboard-nav-item-background) !important",
    borderColor: "var(--dashboard-nav-item-border) !important",
    boxShadow: "var(--dashboard-nav-item-shadow) !important",
    backdropFilter: "blur(var(--dashboard-nav-item-blur)) saturate(var(--dashboard-nav-item-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-nav-item-blur)) saturate(var(--dashboard-nav-item-saturation)) !important",
  },
  '[data-dashboard-version="v1"] main .MuiPaper-outlined:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .MuiCard-root:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .dashboard-glass-card:not([data-dashboard-surface]), [data-dashboard-version="v1"] main .dashboard-interactive-card:not([data-dashboard-surface])': {
    borderRadius: "var(--dashboard-card-radius) !important",
    background: "var(--dashboard-card-background) !important",
    borderColor: "var(--dashboard-card-border) !important",
    backdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    WebkitBackdropFilter: "blur(var(--dashboard-card-blur)) saturate(var(--dashboard-card-saturation)) !important",
    boxShadow: "var(--dashboard-card-shadow) !important",
  },
  ...Object.fromEntries(DASHBOARD_SURFACES.filter(({ id }) => !["navbar", "menu-bar", "nav-item", "card"].includes(id)).map(({ id }) => [
    '[data-dashboard-version="v1"] [data-dashboard-surface="' + id + '"]',
    {
      borderRadius: "var(--dashboard-" + id + "-radius) !important",
      background: "var(--dashboard-" + id + "-background) !important",
      borderColor: "var(--dashboard-" + id + "-border) !important",
      backdropFilter: "blur(var(--dashboard-" + id + "-blur)) saturate(var(--dashboard-" + id + "-saturation)) !important",
      WebkitBackdropFilter: "blur(var(--dashboard-" + id + "-blur)) saturate(var(--dashboard-" + id + "-saturation)) !important",
      boxShadow: "var(--dashboard-" + id + "-shadow) !important",
    },
  ])),
};
const NAV_GROUPS = [
  {
    label: "Build & deploy",
    items: [
      { label: "Plans & deploy", path: "/dashboard/v1/plans", icon: SellOutlinedIcon, match: ["/dashboard/v1/plans/catalog"] },
      { label: "Installed Apps", path: "/dashboard/v1/ready-apps/installations", icon: AutoAwesomeRoundedIcon },
      { label: "Services", path: "/dashboard/v1/services", icon: MiscellaneousServicesRoundedIcon },
      { label: "Agents", path: "/dashboard/v1/agents", icon: SmartToyRoundedIcon },
    ],
  },
  {
    label: "Infrastructure",
    items: [
      { label: "Networks", path: "/dashboard/v1/networks", icon: HubRoundedIcon },
      { label: "Volumes", path: "/dashboard/v1/volumes", icon: LayersRoundedIcon },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Usage & billing", path: "/dashboard/v1/usage", icon: WalletRoundedIcon },
      { label: "Support", path: "/dashboard/v1/tickets", icon: SupportAgentRoundedIcon },
      { label: "Personalization", path: "/dashboard/v1/personalization", icon: BrushRoundedIcon },
      { label: "Profile", path: "/dashboard/v1/profile", icon: PersonRoundedIcon },
    ],
  },
];

function getActivePath(pathname) {
  if (pathname === "/dashboard/v1") return "/dashboard/v1";
  if (pathname.startsWith("/dashboard/v1/ready-apps/installations")) return "/dashboard/v1/ready-apps/installations";
  if (pathname.startsWith("/dashboard/v1/ready-apps")) return "/dashboard/v1/ready-apps/installations";
  if (pathname.startsWith("/dashboard/v1/services")) return "/dashboard/v1/services";
  if (pathname.startsWith("/dashboard/v1/agents")) return "/dashboard/v1/agents";
  if (pathname.startsWith("/dashboard/v1/networks")) return "/dashboard/v1/networks";
  if (pathname.startsWith("/dashboard/v1/volumes")) return "/dashboard/v1/volumes";
  if (pathname.startsWith("/dashboard/v1/usage")) return "/dashboard/v1/usage";
  if (pathname.startsWith("/dashboard/v1/plans")) return "/dashboard/v1/plans";
  if (pathname.startsWith("/dashboard/v1/tickets")) return "/dashboard/v1/tickets";
  if (pathname.startsWith("/dashboard/v1/personalization")) return "/dashboard/v1/personalization";
  if (pathname.startsWith("/dashboard/v1/profile")) return "/dashboard/v1/profile";
  return "/dashboard/v1";
}

function sidebarNavItemSx(theme, { overview = false, selected = false } = {}) {
  const dark = theme.palette.mode === "dark";
  const selectedBackground = dark
    ? `linear-gradient(118deg, ${alpha(theme.palette.primary.main, 0.2)} 0%, ${alpha(theme.palette.primary.main, 0.12)} 58%, rgba(255,255,255,0.035) 100%)`
    : `linear-gradient(118deg, ${alpha(theme.palette.primary.main, 0.13)} 0%, ${alpha(theme.palette.primary.main, 0.075)} 58%, rgba(255,255,255,0.48) 100%)`;
  const selectedBorder = alpha(theme.palette.primary.main, dark ? 0.3 : 0.22);
  const selectedShadow = dark
    ? "0 5px 14px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.18)"
    : "0 5px 14px rgba(38,75,135,0.09), inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(60,90,130,0.055)";

  return {
    position: "relative",
    isolation: "isolate",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    boxSizing: "border-box",
    width: "100%",
    height: overview ? 46 : 42,
    minHeight: overview ? 46 : 42,
    maxHeight: overview ? 46 : 42,
    px: overview ? 1.5 : 1.4,
    py: 0,
    mb: overview ? 1.4 : 0.35,
    border: "1px solid transparent",
    borderRadius: "999px",
    color: selected ? "primary.main" : "text.secondary",
    backgroundColor: "transparent",
    transition: "color 140ms ease, background-color 140ms ease, border-color 140ms ease",
    "&.Mui-selected": {
      color: "primary.main",
      background: selectedBackground,
      borderColor: selectedBorder,
      boxShadow: selectedShadow,
    },
    "&.Mui-selected:hover": {
      color: "primary.main",
      background: selectedBackground,
      borderColor: selectedBorder,
      boxShadow: selectedShadow,
    },
    "&.Mui-selected::before": {
      content: '""',
      position: "absolute",
      zIndex: 0,
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      background: dark
        ? "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.025) 1px, transparent 46%), linear-gradient(110deg, rgba(96,165,250,0.1), transparent 42%, rgba(255,255,255,0.025))"
        : "linear-gradient(180deg, rgba(255,255,255,0.88), rgba(255,255,255,0.24) 1px, transparent 48%), linear-gradient(110deg, rgba(96,165,250,0.075), transparent 44%, rgba(255,255,255,0.22))",
    },
    "&.Mui-selected::after": {
      content: '""',
      position: "absolute",
      zIndex: 0,
      top: 1,
      insetInline: overview ? 14 : 12,
      height: 1,
      borderRadius: "999px",
      pointerEvents: "none",
      background: dark
        ? "linear-gradient(90deg, transparent, rgba(219,234,254,0.34), rgba(147,197,253,0.12), transparent)"
        : "linear-gradient(90deg, transparent, rgba(255,255,255,0.9), rgba(147,197,253,0.22), transparent)",
    },
    "& .MuiListItemIcon-root": {
      minWidth: 36,
      color: "inherit",
      position: "relative",
      zIndex: 1,
      transition: "color 140ms ease",
    },
    "& .MuiListItemText-root": {
      minWidth: 0,
      position: "relative",
      zIndex: 1,
    },
    "& .MuiListItemText-primary": {
      color: "inherit",
      fontWeight: selected ? 850 : overview ? 800 : 650,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    },
    "& > *": { position: "relative", zIndex: 1 },
    "&:not(.Mui-selected):hover": {
      backgroundColor: alpha(theme.palette.text.primary, dark ? 0.055 : 0.035),
      color: "text.primary",
    },
    "&:focus-visible": {
      outline: "2px solid",
      outlineColor: alpha(theme.palette.primary.main, 0.48),
      outlineOffset: 2,
    },
    "@media (prefers-reduced-motion: reduce)": {
      transition: "none",
    },
  };
}

function SidebarNavItem({ selected, overview = false, onClick, onPrefetch, children }) {
  const theme = useTheme();

  return (
    <ListItemButton
      selected={selected}
      data-dashboard-surface="nav-item"
      aria-current={selected ? "page" : undefined}
      onClick={onClick}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      onTouchStart={onPrefetch}
      sx={sidebarNavItemSx(theme, { overview, selected })}
    >
      {children}
    </ListItemButton>
  );
}

function SidebarContent({ onNavigate }) {
  const theme = useTheme();
  const { t } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const activePath = getActivePath(location.pathname);

  return (
    <Stack sx={{ height: "100%", minHeight: 0, overflow: "hidden" }}>
      <Stack
        component="header"
        direction="row"
        alignItems="center"
        spacing={1.25}
        sx={{
          position: "relative",
          isolation: "isolate",
          overflow: "hidden",
          mx: 1.15,
          mt: 1.15,
          mb: 0.65,
          px: 1.25,
          height: { xs: 62, sm: 66 },
          minHeight: { xs: 62, sm: 66 },
          boxSizing: "border-box",
          flexShrink: 0,
          borderRadius: "18px",
          background: theme.palette.mode === "dark"
            ? "linear-gradient(135deg, rgba(30,43,68,0.72), rgba(19,29,48,0.48))"
            : "linear-gradient(135deg, rgba(255,255,255,0.82), rgba(235,243,255,0.54))",
          border: "1px solid",
          borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.085 : 0.065),
          backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(170%)",
          WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(170%)",
          boxShadow: theme.palette.mode === "dark"
            ? "0 14px 34px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.075)"
            : "0 14px 34px rgba(34,54,88,0.09), inset 0 1px 0 rgba(255,255,255,0.72)",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            background: theme.palette.mode === "dark"
              ? "linear-gradient(110deg, rgba(255,255,255,0.075), transparent 34%, rgba(96,165,250,0.055) 72%, transparent)"
              : "linear-gradient(110deg, rgba(255,255,255,0.78), transparent 38%, rgba(96,165,250,0.08) 78%, transparent)",
          },
          "& > *": { position: "relative", zIndex: 1 },
        }}
      >
        <Box
          sx={{
            width: { xs: 38, sm: 40 }, height: { xs: 38, sm: 40 }, borderRadius: "12px", flexShrink: 0,
            display: "grid", placeItems: "center",
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.12),
            boxShadow: theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(255,255,255,0.09), 0 5px 16px rgba(0,0,0,0.16)"
              : "inset 0 1px 0 rgba(255,255,255,0.85), 0 5px 16px rgba(49,86,145,0.08)",
          }}
        >
          <Box component="img" src="/icon.svg" alt="" sx={{ width: 26, height: 26, objectFit: "contain" }} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography noWrap sx={{ fontWeight: 950, letterSpacing: "-0.045em", fontSize: 14.5, lineHeight: 1.1 }}>
            PaaS Deployer
          </Typography>
          <Typography sx={{ mt: 0.45, color: "text.secondary", fontSize: 9.5, fontWeight: 850, letterSpacing: "0.12em" }}>
            CONTROL PLANE
          </Typography>
        </Box>
        <Chip
          label="V1"
          size="small"
          color="primary"
          sx={{
            height: 22,
            fontWeight: 900,
            fontSize: 9.5,
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.19 : 0.12),
            color: "primary.main",
            border: "1px solid",
            borderColor: alpha(theme.palette.primary.main, 0.18),
          }}
        />
      </Stack>

      <Box
        component="nav"
        aria-label={t("Main navigation")}
        sx={{
          px: 1.2,
          py: 1.35,
          // Keep the native scrollbar inset from the island's outer edge.
          // Match the header/footer outer gutter so it no longer sits on the
          // sidebar's visible right boundary (also works in RTL).
          marginInlineEnd: "10px",
          flex: "1 1 auto",
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          overscrollBehavior: "contain",
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(127,127,127,.35) transparent",
          "&::-webkit-scrollbar": { width: 5 },
          "&::-webkit-scrollbar-thumb": {
            borderRadius: "4px",
            bgcolor: "action.disabledBackground",
          },
        }}
      >
        <List disablePadding>
          <SidebarNavItem
            selected={activePath === "/dashboard/v1"}
            overview
            onPrefetch={() => { void prefetchDashboardRoute("/dashboard/v1"); }}
            onClick={() => { navigate("/dashboard/v1"); onNavigate?.(); }}
          >
            <ListItemIcon>
              <DashboardRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary={t("Overview")}
              primaryTypographyProps={{ fontSize: 13 }}
            />
          </SidebarNavItem>

          {NAV_GROUPS.map((group) => (
            <Box key={group.label} sx={{ mb: 1.75 }}>
              <Typography
                sx={{
                  px: 1.4, pb: 0.7, pt: 0.4,
                  color: "text.disabled", fontSize: 9.5,
                  fontWeight: 900, letterSpacing: "0.105em",
                  textTransform: "uppercase",
                }}
              >
                {t(group.label)}
              </Typography>
              <List disablePadding dense>
                {group.items.map(({ label, path, icon: Icon, match = [] }) => {
                  const selected = activePath === path || match.some((prefix) => location.pathname.startsWith(prefix));
                  return (
                    <SidebarNavItem
                      key={path}
                      selected={selected}
                      onPrefetch={() => { void prefetchDashboardRoute(path); }}
                      onClick={() => { navigate(path); onNavigate?.(); }}
                    >
                      <ListItemIcon>
                        <Icon sx={{ fontSize: 19 }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={t(label)}
                        primaryTypographyProps={{ fontSize: 12.5 }}
                      />
                    </SidebarNavItem>
                  );
                })}
              </List>
            </Box>
          ))}
        </List>
      </Box>

      <Box
        component="footer"
        sx={{
          position: "relative",
          isolation: "isolate",
          overflow: "hidden",
          flexShrink: 0,
          m: 1.15,
          mt: 0.75,
          p: 1.15,
          borderRadius: "18px",
          background: theme.palette.mode === "dark"
            ? "linear-gradient(145deg, rgba(29,43,68,0.68), rgba(15,24,41,0.52))"
            : "linear-gradient(145deg, rgba(255,255,255,0.82), rgba(233,242,255,0.62))",
          border: "1px solid",
          borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.085 : 0.065),
          backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(165%)",
          WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(165%)",
          boxShadow: theme.palette.mode === "dark"
            ? "0 15px 36px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.065)"
            : "0 15px 36px rgba(34,54,88,0.09), inset 0 1px 0 rgba(255,255,255,0.76)",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            background: theme.palette.mode === "dark"
              ? "radial-gradient(ellipse at 10% 0%, rgba(96,165,250,0.14), transparent 58%)"
              : "radial-gradient(ellipse at 10% 0%, rgba(96,165,250,0.12), transparent 58%)",
          },
          "& > *": { position: "relative", zIndex: 1 },
        }}
      >
        <Box sx={{
          p: 1.35,
          mb: 0.8,
          borderRadius: "13px",
          background: theme.palette.mode === "dark"
            ? "linear-gradient(135deg, rgba(59,130,246,0.19), rgba(124,58,237,0.085))"
            : "linear-gradient(135deg, rgba(59,130,246,0.12), rgba(124,58,237,0.055))",
          backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
          WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.075)",
        }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Box sx={{
              width: 30, height: 30, display: "grid", placeItems: "center",
              borderRadius: "9px",
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.62 : 0.78),
              color: "primary.main",
              backdropFilter: "blur(calc(var(--dashboard-glass-blur, 18px) * 0.55))",
            }}>
              <SupportAgentRoundedIcon sx={{ fontSize: 18 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 850 }}>{t("Need a hand?")}</Typography>
              <Typography sx={{ color: "text.secondary", fontSize: 10.5 }}>{t("Talk to support")}</Typography>
            </Box>
          </Stack>
          <Button
            fullWidth
            size="small"
            variant="contained"
            onClick={() => { navigate("/dashboard/v1/tickets/new"); onNavigate?.(); }}
            sx={{ mt: 1.25, borderRadius: "9px", boxShadow: "none", fontSize: 11.5, fontWeight: 850 }}
          >
            {t("Create ticket")}
          </Button>
        </Box>
        <Button
          fullWidth
          size="small"
          variant="text"
          color="inherit"
          startIcon={<SwapHorizRoundedIcon />}
          onClick={() => {
            try { window.localStorage.removeItem(DASHBOARD_VERSION_KEY); } catch { /* ignore */ }
            navigate("/dashboard", { replace: true });
            onNavigate?.();
          }}
          sx={{ justifyContent: "flex-start", px: 1.2, color: "text.secondary", fontSize: 11.5, fontWeight: 750 }}
        >
          {t("Switch to classic dashboard")}
        </Button>
      </Box>
    </Stack>
  );
}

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
            backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
            WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
            border: "1px solid " + alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.07 : 0.055),
            boxShadow: theme.palette.mode === "dark"
              ? "0 16px 40px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.035)"
              : "0 16px 40px rgba(36,55,86,0.09), inset 0 1px 0 rgba(255,255,255,0.58)",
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
            backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(165%)",
            WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(165%)",
            boxShadow: theme.palette.mode === "dark"
              ? "0 24px 70px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.045)"
              : "0 24px 70px rgba(15,23,42,0.16), inset 0 1px 0 rgba(255,255,255,0.64)",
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
              boxShadow: "0 5px 16px " + alpha(theme.palette.primary.main, 0.14),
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
              boxShadow: "0 2px 8px " + alpha(theme.palette.primary.main, 0.16),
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
            backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(170%)",
            WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(170%)",
            boxShadow: theme.palette.mode === "dark"
              ? "0 18px 48px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.055)"
              : "0 18px 48px rgba(23,42,72,0.15), inset 0 1px 0 rgba(255,255,255,0.72)",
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
            backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(165%)",
            WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(165%)",
            boxShadow: theme.palette.mode === "dark" ? "0 18px 48px rgba(0,0,0,0.34)" : "0 18px 48px rgba(23,42,72,0.14)",
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.84 : 0.88),
            backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(160%)",
            WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(160%)",
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            border: "1px solid " + alpha(theme.palette.text.primary, 0.08),
            backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.88 : 0.92),
            color: theme.palette.text.primary,
            backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
            WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
            boxShadow: theme.palette.mode === "dark" ? "0 8px 24px rgba(0,0,0,0.28)" : "0 8px 24px rgba(26,43,70,0.12)",
          },
        },
      },
    },
  }), [theme, appearance.blur]);

  useEffect(() => {
    try { window.localStorage.setItem(DASHBOARD_VERSION_KEY, "v1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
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
  }, []);

  if (legacyTabPath) return <Navigate to={legacyTabPath} replace />;

  const navButtonSx = {
    width: 36, height: 36, borderRadius: "11px",
    color: "text.secondary",
    bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.36 : 0.48),
    backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(150%)",
    WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(150%)",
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
        backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(180%)",
        WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(180%)",
        boxShadow: theme.palette.mode === "dark"
          ? "0 16px 42px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.08)"
          : "0 16px 42px rgba(34,54,88,0.10), inset 0 1px 0 rgba(255,255,255,0.8)",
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
          backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(150%)",
          WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(150%)",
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
        balance={balance}
        size={32}
        buttonSx={{
          border: "1px solid",
          borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.08 : 0.055),
          bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.38 : 0.5),
          backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(150%)",
          WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(150%)",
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
      <Drawer
        variant="temporary"
        anchor={theme.direction === "rtl" ? "right" : "left"}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        PaperProps={{ "data-dashboard-surface-host": "menu-bar" }}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": {
            width: SIDEBAR_WIDTH,
            maxWidth: "86vw",
            height: "100dvh",
            maxHeight: "100dvh",
            overflow: "hidden",
            boxSizing: "border-box",
            border: 0,
            bgcolor: "transparent",
            backgroundImage: "none",
            backgroundSize: "cover",
            backdropFilter: "none",
            WebkitBackdropFilter: "none",
            "&::before": {
              content: '""',
              position: "absolute",
              inset: 0,
              zIndex: 0,
              pointerEvents: "none",
              bgcolor: "var(--dashboard-menu-bar-background)",
              backdropFilter: "blur(var(--dashboard-menu-bar-blur, 18px)) saturate(var(--dashboard-menu-bar-saturation, 155%))",
              WebkitBackdropFilter: "blur(var(--dashboard-menu-bar-blur, 18px)) saturate(var(--dashboard-menu-bar-saturation, 155%))",
            },
            "& > *": { position: "relative", zIndex: 1 },
            boxShadow: theme.palette.mode === "dark"
              ? "18px 0 50px rgba(0,0,0,0.32)"
              : "18px 0 50px rgba(34,54,88,0.14)",
          },
        }}
      >
        <SidebarContent onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <Box
        component="aside"
        data-dashboard-surface-host="menu-bar"
        sx={{
          display: { xs: "none", md: "block" },
          position: "relative",
          zIndex: 2,
          isolation: "isolate",
          alignSelf: "stretch",
          width: SIDEBAR_WIDTH, minWidth: SIDEBAR_WIDTH, flex: "0 0 " + SIDEBAR_WIDTH + "px",
          height: "100%", minHeight: 0, maxHeight: "100%", overflow: "hidden",
          border: 0,
          bgcolor: "transparent",
          backgroundImage: "none",
          backdropFilter: "none",
          WebkitBackdropFilter: "none",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            zIndex: 0,
            pointerEvents: "none",
            bgcolor: "var(--dashboard-menu-bar-background)",
            backdropFilter: "blur(var(--dashboard-menu-bar-blur, 18px)) saturate(var(--dashboard-menu-bar-saturation, 155%))",
            WebkitBackdropFilter: "blur(var(--dashboard-menu-bar-blur, 18px)) saturate(var(--dashboard-menu-bar-saturation, 155%))",
          },
          "& > *": { position: "relative", zIndex: 1 },
        }}
      >
        <SidebarContent />
      </Box>

      <Box sx={{ minWidth: 0, minHeight: 0, height: "100%", maxHeight: "100%", flex: "1 1 auto", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative", zIndex: 0, isolation: "isolate" }}>
        {header}
        <Box
          component="main"
          data-dashboard-v1-scroll="content"
          sx={{
            width: "100%",
            minWidth: 0,
            minHeight: 0,
            flex: "1 1 auto",
            overflowY: "auto",
            overflowX: "hidden",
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
            px: { xs: 1.25, sm: 2, lg: 2.5 }, py: { xs: 1.5, sm: 2, lg: 2.5 },
            boxSizing: "border-box",
            "& .MuiContainer-root": { width: "100%", maxWidth: "none", px: "0 !important" },
            "& .MuiPaper-root": {
              borderRadius: V1_RADIUS.surface,
            },
            "& .MuiPaper-root .MuiPaper-root": {
              borderRadius: V1_RADIUS.nested,
            },
            "& .MuiPaper-outlined": {
              borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.07 : 0.052),
              backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.54 : 0.68),
              backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
              WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
              boxShadow: theme.palette.mode === "dark"
                ? "0 7px 22px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.035)"
                : "0 7px 22px rgba(34,52,80,0.055), inset 0 1px 0 rgba(255,255,255,0.58)",
            },
            "& .MuiCard-root": {
              borderRadius: V1_RADIUS.surface,
              borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.075 : 0.055),
              backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.5 : 0.66),
              backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
              WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
              boxShadow: theme.palette.mode === "dark"
                ? "0 8px 24px rgba(0,0,0,0.13)"
                : "0 8px 24px rgba(39,61,97,0.045)",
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
              border: "1px solid",
              borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.075 : 0.055),
              backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.52 : 0.68),
              backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
              WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
              boxShadow: theme.palette.mode === "dark"
                ? "0 7px 22px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.03)"
                : "0 7px 22px rgba(34,52,80,0.055), inset 0 1px 0 rgba(255,255,255,0.5)",
              transition: "transform 160ms ease, box-shadow 160ms ease, background-color 160ms ease, border-color 160ms ease",
              "&:hover": {
                transform: "translateY(-1px)",
                borderColor: alpha(theme.palette.primary.main, 0.24),
                backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.065 : 0.035),
                boxShadow: theme.palette.mode === "dark"
                  ? "0 9px 22px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.04)"
                  : "0 9px 22px rgba(34,52,80,0.075), inset 0 1px 0 rgba(255,255,255,0.62)",
              },
              "@media (prefers-reduced-motion: reduce)": {
                transition: "none",
                "&:hover": { transform: "none" },
              },
            },
            "& .MuiDialog-paper": {
              borderRadius: V1_RADIUS.dialog, border: "1px solid", borderColor: "divider",
              boxShadow: "0 24px 70px rgba(15,23,42,0.18)",
            },
            "& .MuiDialogTitle-root": { px: { xs: 2.25, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900, letterSpacing: "-0.02em" },
            "& .MuiDialogContent-root": { px: { xs: 2.25, sm: 3 }, py: 2 },
            "& .MuiDialogActions-root": { px: { xs: 2.25, sm: 3 }, pb: 2.5, gap: 0.75 },
            "& .MuiOutlinedInput-root": {
              borderRadius: V1_RADIUS.field,
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.58 : 0.72),
              backdropFilter: "blur(10px)",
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
          <Box sx={{ width: "100%", maxWidth: 1580, mx: "auto", minWidth: 0 }}>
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
