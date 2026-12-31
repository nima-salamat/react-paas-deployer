import React, { useEffect, useMemo, useState } from "react";
import {
  Box, Button, Chip, Drawer, IconButton, List,
  ListItemButton, ListItemIcon, ListItemText, Stack, Tooltip, Typography, alpha,
} from "@mui/material";
import { ThemeProvider, createTheme, useTheme } from "@mui/material/styles";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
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
  if (pathname.startsWith("/dashboard/v1/profile")) return "/dashboard/v1/profile";
  return "/dashboard/v1";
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
          px: 2.2,
          height: { xs: 62, sm: 70 },
          minHeight: { xs: 62, sm: 70 },
          boxSizing: "border-box",
          flexShrink: 0,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            width: { xs: 38, sm: 40 }, height: { xs: 38, sm: 40 }, borderRadius: "12px", flexShrink: 0,
            display: "grid", placeItems: "center",
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.1),
            border: "1px solid", borderColor: alpha(theme.palette.primary.main, 0.18),
          }}
        >
          <Box component="img" src="/icon.svg" alt="" sx={{ width: 26, height: 26, objectFit: "contain" }} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 950, letterSpacing: "-0.045em", fontSize: 16, lineHeight: 1.1 }}>
            PaaS<span style={{ color: theme.palette.primary.main }}>.</span>
          </Typography>
          <Typography sx={{ mt: 0.45, color: "text.secondary", fontSize: 9.5, fontWeight: 850, letterSpacing: "0.12em" }}>
            CONTROL PLANE
          </Typography>
        </Box>
        <Chip
          label="V1"
          size="small"
          color="primary"
          variant="outlined"
          sx={{ height: 22, fontWeight: 850, fontSize: 10 }}
        />
      </Stack>

      <Box component="nav" aria-label={t("Main navigation")} sx={{ px: 1.2, py: 1.35, flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", scrollbarWidth: "thin", scrollbarColor: "rgba(127,127,127,.35) transparent", "&::-webkit-scrollbar": { width: 5 }, "&::-webkit-scrollbar-thumb": { borderRadius: "4px", bgcolor: "action.disabledBackground" } }}>
        <List disablePadding>
          <ListItemButton
            selected={activePath === "/dashboard/v1"}
            onClick={() => { navigate("/dashboard/v1"); onNavigate?.(); }}
            sx={{
              minHeight: 44, px: 1.5, borderRadius: "10px", mb: 1.4,
              "&.Mui-selected": {
                bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.1),
                color: "primary.main",
                "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.16) },
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 36, color: activePath === "/dashboard/v1" ? "primary.main" : "text.secondary" }}>
              <DashboardRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary={t("Overview")}
              primaryTypographyProps={{ fontSize: 13, fontWeight: 850 }}
            />
          </ListItemButton>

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
                    <ListItemButton
                      key={path}
                      selected={selected}
                      onClick={() => { navigate(path); onNavigate?.(); }}
                      sx={{
                        position: "relative",
                        minHeight: 40, px: 1.4, mb: 0.25, borderRadius: "9px",
                        color: selected ? "primary.main" : "text.secondary",
                        "&.Mui-selected": {
                          bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.18 : 0.075),
                          color: "primary.main",
                          "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.13) },
                          "&::before": {
                            content: '""', position: "absolute",
                            insetBlock: 9, insetInlineStart: 0,
                            width: 3, borderRadius: "4px", bgcolor: "primary.main",
                          },
                        },
                        "&:hover": { bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.055 : 0.035) },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
                        <Icon sx={{ fontSize: 19 }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={t(label)}
                        primaryTypographyProps={{ fontSize: 12.5, fontWeight: selected ? 850 : 650 }}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          ))}
        </List>
      </Box>

      <Box component="footer" sx={{ flexShrink: 0, p: 1.35, borderTop: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}>
        <Box sx={{
          p: 1.6, mb: 1.2, borderRadius: "14px",
          bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.12 : 0.055),
          border: "1px solid", borderColor: alpha(theme.palette.primary.main, 0.12),
        }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Box sx={{ width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: "9px", bgcolor: "background.paper", color: "primary.main" }}>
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
            borderColor: theme.palette.divider,
            backgroundImage: "none",
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: V1_RADIUS.surface,
            backgroundImage: "none",
            overflow: "hidden",
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: V1_RADIUS.dialog,
            border: "1px solid " + theme.palette.divider,
            boxShadow: theme.palette.mode === "dark"
              ? "0 24px 70px rgba(0,0,0,0.42)"
              : "0 24px 70px rgba(15,23,42,0.16)",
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
            marginTop: 4,
            border: "1px solid " + theme.palette.divider,
            borderRadius: V1_RADIUS.nested,
            boxShadow: theme.palette.mode === "dark"
              ? "0 16px 44px rgba(0,0,0,0.34)"
              : "0 16px 44px rgba(15,23,42,0.14)",
          },
        },
      },
    },
  }), [theme]);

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
    width: 36, height: 36, borderRadius: "9px",
    border: "1px solid", borderColor: "divider",
    color: "text.secondary", bgcolor: "background.paper",
  };

  const header = (
    <Box
      component="header"
      sx={{
        position: "relative",
        zIndex: theme.zIndex.appBar,
        display: "flex", alignItems: "center", gap: 1.5,
        minHeight: { xs: 62, sm: 70 },
        flexShrink: 0,
        px: { xs: 1.5, sm: 2.5, lg: 3.25 },
        borderBottom: "1px solid", borderColor: "divider",
        bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.9 : 0.88),
        backdropFilter: "blur(18px)",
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
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.09),
            border: "1px solid",
            borderColor: alpha(theme.palette.primary.main, 0.18),
            boxShadow: theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(255,255,255,0.035)"
              : "inset 0 1px 0 rgba(255,255,255,0.7)",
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
          borderColor: "divider", bgcolor: "background.paper",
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
        buttonSx={{ border: "1px solid", borderColor: "divider" }}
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
      <Box
        data-dashboard-version="v1"
        sx={{
          display: "flex",
          width: "100%",
          height: "100dvh",
          minHeight: 0,
          maxHeight: "100dvh",
          overflow: "hidden",
          bgcolor: "background.default",
          color: "text.primary",
        }}
      >
      <Drawer
        variant="temporary"
        anchor={theme.direction === "rtl" ? "right" : "left"}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": { width: SIDEBAR_WIDTH, maxWidth: "86vw", height: "100dvh", maxHeight: "100dvh", overflow: "hidden", boxSizing: "border-box", border: 0, borderInlineEnd: "1px solid", borderColor: "divider" },
        }}
      >
        <SidebarContent onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <Box
        component="aside"
        sx={{
          display: { xs: "none", md: "block" },
          position: "relative",
          alignSelf: "stretch",
          width: SIDEBAR_WIDTH, minWidth: SIDEBAR_WIDTH, flex: "0 0 " + SIDEBAR_WIDTH + "px",
          height: "100%", minHeight: 0, maxHeight: "100%", overflow: "hidden",
          borderInlineEnd: "1px solid", borderColor: "divider",
          bgcolor: theme.palette.mode === "dark" ? alpha(theme.palette.background.paper, 0.96) : "#fbfcff",
        }}
      >
        <SidebarContent />
      </Box>

      <Box sx={{ minWidth: 0, minHeight: 0, height: "100%", maxHeight: "100%", flex: "1 1 auto", display: "flex", flexDirection: "column", overflow: "hidden" }}>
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
            px: { xs: 1.25, sm: 2, lg: 2.5 }, py: { xs: 1.5, sm: 2, lg: 2.5 },
            boxSizing: "border-box",
            "& .MuiContainer-root": { width: "100%", maxWidth: "none", px: "0 !important" },
            "& .MuiPaper-root": {
              borderRadius: V1_RADIUS.surface,
            },
            "& .MuiPaper-root .MuiPaper-root": {
              borderRadius: V1_RADIUS.nested,
            },
            "& .dashboard-page-toolbar": {
              border: "1px solid",
              borderColor: alpha(theme.palette.divider, theme.palette.mode === "dark" ? 0.9 : 0.82),
              borderRadius: V1_RADIUS.surface,
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.94 : 0.92),
              boxShadow: theme.palette.mode === "dark"
                ? "0 5px 18px rgba(0,0,0,0.14)"
                : "0 5px 18px rgba(15,23,42,0.035)",
              backdropFilter: "blur(14px)",
            },
            "& .dashboard-page-toolbar .MuiOutlinedInput-root": {
              bgcolor: "action.hover",
              transition: "background-color 140ms ease, box-shadow 140ms ease",
              "&:hover": { bgcolor: "action.selected" },
              "&.Mui-focused": { bgcolor: "background.paper" },
            },
            "& .MuiPaper-outlined": {
              borderColor: alpha(theme.palette.divider, theme.palette.mode === "dark" ? 0.9 : 0.86),
              boxShadow: theme.palette.mode === "dark"
                ? "0 2px 10px rgba(0,0,0,0.14)"
                : "0 2px 10px rgba(15,23,42,0.035)",
            },
            "& .MuiCard-root": {
              borderRadius: V1_RADIUS.surface,
              borderColor: alpha(theme.palette.divider, theme.palette.mode === "dark" ? 0.9 : 0.86),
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
            "& .dashboard-interactive-card": {
              transition: "transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease",
              "&:hover": {
                transform: "translateY(-2px)",
                borderColor: alpha(theme.palette.primary.main, 0.32),
                boxShadow: theme.palette.mode === "dark"
                  ? "0 12px 28px rgba(0,0,0,0.24)"
                  : "0 12px 28px rgba(15,23,42,0.07)",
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
              bgcolor: "background.paper",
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
            <Outlet />
          </Box>
        </Box>
      </Box>
      </Box>
    </ThemeProvider>
  );
}
