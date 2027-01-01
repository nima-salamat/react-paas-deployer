import React from "react";
import {
  Box, Button, Chip, Drawer, List, ListItemButton, ListItemIcon, ListItemText,
  Stack, Typography, alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useLocation, useNavigate } from "react-router-dom";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BrushRoundedIcon from "@mui/icons-material/BrushRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";
import MiscellaneousServicesRoundedIcon from "@mui/icons-material/MiscellaneousServicesRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import SmartToyRoundedIcon from "@mui/icons-material/SmartToyRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import WalletRoundedIcon from "@mui/icons-material/WalletRounded";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { prefetchDashboardRoute } from "./dashboardRoutePrefetch.js";

const DASHBOARD_VERSION_KEY = "paas-dashboard-version";
export const SIDEBAR_WIDTH = 264;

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

function withDirectionalGlassEdges(theme, baseShadow, strength = 1) {
  const dark = theme.palette.mode === "dark";
  const edgeShadow = [
    "inset 0 1px 0 " + alpha(theme.palette.common.white, (dark ? 0.22 : 0.88) * strength),
    "inset 1px 0 0 " + alpha(dark ? theme.palette.primary.light : theme.palette.common.white, (dark ? 0.16 : 0.62) * strength),
    "inset -1px 0 0 " + alpha(dark ? "#020817" : "#536783", (dark ? 0.28 : 0.12) * strength),
    "inset 0 -1px 0 " + alpha(dark ? "#020817" : "#30445f", (dark ? 0.34 : 0.15) * strength),
  ].join(", ");

  return {
    borderTopColor: alpha(theme.palette.common.white, (dark ? 0.24 : 0.9) * strength),
    borderLeftColor: alpha(dark ? theme.palette.primary.light : theme.palette.primary.main, (dark ? 0.2 : 0.34) * strength),
    borderRightColor: alpha(dark ? "#020817" : "#536783", (dark ? 0.42 : 0.17) * strength),
    borderBottomColor: alpha(dark ? "#020817" : "#30445f", (dark ? 0.48 : 0.2) * strength),
    boxShadow: [baseShadow, edgeShadow].filter(Boolean).join(", "),
  };
}

function sidebarNavItemSx(theme, { overview = false, selected = false } = {}) {
  const dark = theme.palette.mode === "dark";
  const selectedBackground = dark
    ? `linear-gradient(118deg, ${alpha(theme.palette.primary.main, 0.2)} 0%, ${alpha(theme.palette.primary.main, 0.12)} 58%, rgba(255,255,255,0.035) 100%)`
    : `linear-gradient(118deg, ${alpha(theme.palette.primary.main, 0.13)} 0%, ${alpha(theme.palette.primary.main, 0.075)} 58%, rgba(255,255,255,0.48) 100%)`;
  const selectedBorder = alpha(theme.palette.primary.main, dark ? 0.3 : 0.22);
  const selectedShadow = dark
    ? "inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.18)"
    : "inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(60,90,130,0.055)";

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
      ...withDirectionalGlassEdges(theme, selectedShadow, 0.82),
    },
    "&.Mui-selected:hover": {
      color: "primary.main",
      background: selectedBackground,
      borderColor: selectedBorder,
      ...withDirectionalGlassEdges(theme, selectedShadow, 0.82),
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
      onPointerDown={onPrefetch}
      onFocus={onPrefetch}
      onTouchStart={onPrefetch}
      sx={sidebarNavItemSx(theme, { overview, selected })}
    >
      {children}
    </ListItemButton>
  );
}

export function DashboardV1SidebarContent({ onNavigate }) {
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
          ...withDirectionalGlassEdges(
            theme,
            theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(255,255,255,0.075)"
              : "inset 0 1px 0 rgba(255,255,255,0.72)",
            0.92,
          ),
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
              ? "inset 0 1px 0 rgba(255,255,255,0.09)"
              : "inset 0 1px 0 rgba(255,255,255,0.85)",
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
          ...withDirectionalGlassEdges(
            theme,
            theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(255,255,255,0.065)"
              : "inset 0 1px 0 rgba(255,255,255,0.76)",
            0.88,
          ),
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
          backdropFilter: "none",
          WebkitBackdropFilter: "none",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.075)",
        }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Box sx={{
              width: 30, height: 30, display: "grid", placeItems: "center",
              borderRadius: "9px",
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.62 : 0.78),
              color: "primary.main",
              backdropFilter: "none",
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



const menuPaperSx = (theme) => {
  const fallbackBackground = theme.palette.mode === "dark"
    ? "linear-gradient(145deg, rgba(30,43,68,0.96), rgba(15,24,41,0.94))"
    : "linear-gradient(145deg, rgba(255,255,255,0.97), rgba(230,239,253,0.95))";

  return ({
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
    background: `var(--dashboard-menu-bar-background, ${fallbackBackground})`,
    backdropFilter: "blur(var(--dashboard-menu-bar-blur, 18px)) saturate(var(--dashboard-menu-bar-saturation, 155%))",
    WebkitBackdropFilter: "blur(var(--dashboard-menu-bar-blur, 18px)) saturate(var(--dashboard-menu-bar-saturation, 155%))",
  },
  "& > *": { position: "relative", zIndex: 1 },
  position: "relative",
  isolation: "isolate",
  boxShadow: theme.palette.mode === "dark"
    ? "6px 0 18px rgba(0,0,0,0.16)"
    : "6px 0 18px rgba(34,54,88,0.055)",
  });
};

export default function DashboardV1Sidebar({
  mobileOpen = false,
  onClose,
  collapsed = false,
}) {
  const theme = useTheme();
  const paperSx = menuPaperSx(theme);
  const outwardOffset = theme.direction === "rtl" ? SIDEBAR_WIDTH : -SIDEBAR_WIDTH;

  return (
    <>
      <Drawer
        variant="temporary"
        anchor={theme.direction === "rtl" ? "right" : "left"}
        open={Boolean(mobileOpen)}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        PaperProps={{ "data-dashboard-surface-host": "menu-bar" }}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": paperSx,
        }}
      >
        <DashboardV1SidebarContent onNavigate={onClose} />
      </Drawer>

      <Box
        component="aside"
        data-dashboard-surface-host="menu-bar"
        aria-hidden={collapsed}
        sx={{
          display: { xs: "none", md: "block" },
          position: "relative",
          zIndex: theme.zIndex.drawer,
          isolation: "isolate",
          alignSelf: "stretch",
          width: collapsed ? 0 : SIDEBAR_WIDTH,
          minWidth: 0,
          flex: collapsed ? "0 0 0px" : "0 0 " + SIDEBAR_WIDTH + "px",
          height: "100%",
          minHeight: 0,
          maxHeight: "100%",
          overflow: "hidden",
          border: 0,
          bgcolor: "transparent",
          backgroundImage: "none",
          backdropFilter: "none",
          WebkitBackdropFilter: "none",
          transform: collapsed ? `translateX(${outwardOffset}px)` : "translateX(0)",
          opacity: collapsed ? 0 : 1,
          pointerEvents: collapsed ? "none" : "auto",
          transition: [
            "width 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            "flex-basis 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            "opacity 180ms ease",
          ].join(", "),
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
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        }}
      >
        <DashboardV1SidebarContent onNavigate={onClose} />
      </Box>
    </>
  );
}
