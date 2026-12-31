import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  alpha,
  Menu,
  MenuItem,
  Divider,
  ListItemIcon,
  ListItemText,
  Button,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useLocation, useNavigate } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import WalletOutlinedIcon from "@mui/icons-material/WalletOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import TimerOffOutlinedIcon from "@mui/icons-material/TimerOffOutlined";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { REFRESH_INTERVAL_OPTIONS } from "../service_detail/constants.js";
import ThemeMenuButton from "../layout/ThemeMenuButton.jsx";
import LanguageSwitcher from "../layout/LanguageSwitcher.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import AccountMenu from "../layout/AccountMenu.jsx";
import AccountPreferences from "../layout/AccountPreferences.jsx";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import apiRequest from "../customHooks/apiRequest";

const API_ROOT = `https://${import.meta.env.VITE_API_BASE}`.replace(/\/+$/, "");
const formatCredit = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 3 });

/**
 * Shared dashboard chrome.
 * - default: title Dashboard + mobile menu
 * - serviceDetail: compact service identity, back navigation, and refresh controls
 * - profileMode: back + Profile (only when profile is outside the shell)
 */
export default function DashboardNavbar({
  serviceDetail = false,
  serviceName = "",
  servicePlatform = "",
  profileMode = false,
  onBack = null,
  onMenuClick = null,
  onRefresh = null,
  refreshing = false,
  refreshIntervalMs = 5000,
  setRefreshIntervalMs = null,
  intervalMenuAnchor = null,
  setIntervalMenuAnchor = null,
  themeMode = "system",
  onThemeModeChange,
}) {
  const theme = useTheme();
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const dashboardBase = location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard";
  const [balance, setBalance] = useState(null);
  const [showInlineCredit, setShowInlineCredit] = useState(false);
  const navbarRowRef = useRef(null);

  useEffect(() => {
    let active = true;
    const refreshBalance = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const response = await apiRequest({ method: "GET", url: `${API_ROOT}/users/user/` });
        const user = response?.data?.user || response?.data?.data?.user;
        if (active && user?.balance != null) setBalance(String(user.balance));
      } catch {
        // Keep the last confirmed balance while the API is temporarily unavailable.
      }
    };

    void refreshBalance();
    const timer = window.setInterval(refreshBalance, 60000);
    const onFocus = () => void refreshBalance();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshBalance();
    };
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

  // Keep the service-detail header uncluttered: show credit inline only when
  // the actual header row has enough room; otherwise AccountMenu owns it.
  useEffect(() => {
    if (!serviceDetail) {
      setShowInlineCredit(false);
      return undefined;
    }

    const element = navbarRowRef.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;

    const observer = new ResizeObserver(([entry]) => {
      setShowInlineCredit(entry.contentRect.width >= 900);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [serviceDetail]);

  // Derive a short section title from the path when in the shell
  const sectionTitle = useMemo(() => {
    if (serviceDetail) return serviceName || "Service";
    if (profileMode) return "Profile";
    const p = location.pathname.startsWith("/dashboard/v1")
      ? "/dashboard" + location.pathname.slice("/dashboard/v1".length)
      : location.pathname;
    if (p.startsWith("/dashboard/ready-apps/installations")) return "Installed Apps";
    if (p.startsWith("/dashboard/ready-apps")) return "App Library";
    if (p.startsWith("/dashboard/agents")) return "Agents";
    if (p.startsWith("/dashboard/networks")) return "Networks";
    if (p.startsWith("/dashboard/volumes")) return "Volumes";
    if (p.startsWith("/dashboard/usage")) return "Usage";
    if (p.startsWith("/dashboard/plans")) return "Plans";
    if (p.startsWith("/dashboard/tickets/new")) return "New ticket";
    if (p.startsWith("/dashboard/tickets")) return "Tickets";
    if (p.startsWith("/dashboard/profile")) return "Profile";
    if (p.startsWith("/dashboard/services")) return "Services";
    return p === "/dashboard" ? "Overview" : "Dashboard";
  }, [location.pathname, serviceDetail, profileMode, serviceName]);

  const subtitle = serviceDetail
    ? "Service workspace"
    : profileMode
      ? "Account settings"
      : "Infrastructure";

  const showBack = serviceDetail || (profileMode && !serviceDetail);
  const showMenu = !profileMode && typeof onMenuClick === "function";
  const refreshMenuOpen = Boolean(intervalMenuAnchor);
  const autoRefreshOff = refreshIntervalMs == null || refreshIntervalMs < 1000;
  const refreshIntervalLabel = autoRefreshOff
    ? "Off"
    : REFRESH_INTERVAL_OPTIONS.find((option) => option.value === refreshIntervalMs)?.label
      || `${Math.round(refreshIntervalMs / 1000)}s`;
  const closeRefreshMenu = () => setIntervalMenuAnchor?.(null);
  const chooseRefreshInterval = (value) => {
    setRefreshIntervalMs?.(value);
    closeRefreshMenu();
  };

  const handleBack = () => {
    if (typeof onBack === "function") {
      onBack();
      return;
    }
    navigate(dashboardBase + "/services");
  };

  const navButtonSx = {
    width: { xs: 36, sm: 38 },
    height: { xs: 36, sm: 38 },
    minWidth: { xs: 36, sm: 38 },
    p: 0,
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    border: 0,
    borderColor: "transparent",
    color: "text.secondary",
    bgcolor: "transparent",
    "&:hover": {
      bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.1 : 0.055),
      color: "text.primary",
    },
  };

  return (
    <Box
      component="header"
      sx={{
        position: serviceDetail ? "fixed" : "sticky",
        top: serviceDetail ? { xs: 8, sm: 12 } : 0,
        left: serviceDetail ? 0 : "auto",
        right: serviceDetail ? 0 : "auto",
        zIndex: theme.zIndex.appBar,
        width: serviceDetail
          ? { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" }
          : "100%",
        maxWidth: serviceDetail ? "none" : "100%",
        mx: serviceDetail ? "auto" : 0,
        mt: 0,
        // Keep the glass island visually seamless; only the regular dashboard
        // header retains its bottom separator.
        border: 0,
        borderBottom: serviceDetail ? 0 : "1px solid",
        borderColor: alpha(theme.palette.divider, 0.95),
        borderRadius: serviceDetail ? { xs: "16px", sm: "20px" } : 0,
        overflow: serviceDetail ? "hidden" : "visible",
        boxShadow: serviceDetail
          ? theme.palette.mode === "dark"
            ? "0 14px 36px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.09)"
            : "0 14px 36px rgba(34,54,88,0.09), inset 0 1px 0 rgba(255,255,255,0.82)"
          : "none",
        bgcolor: alpha(
          theme.palette.background.paper,
          theme.palette.mode === "dark" ? (serviceDetail ? 0.58 : 0.92) : (serviceDetail ? 0.62 : 0.88)
        ),
        backdropFilter: serviceDetail ? "blur(22px) saturate(175%)" : "blur(20px)",
        WebkitBackdropFilter: serviceDetail ? "blur(22px) saturate(175%)" : "blur(20px)",
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: "100%",
          mx: "auto",
          px: { xs: 1, sm: 2, md: 2.5 },
          position: "relative",
        }}
      >
        <Box
          ref={navbarRowRef}
          sx={{
            minHeight: { xs: 56, sm: 62 },
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.75, sm: 1.25, md: 1.5 },
          }}
        >
          <Stack direction="row" alignItems="center" spacing={{ xs: 0.75, sm: 1 }} sx={{ minWidth: 0, flex: 1 }}>
            {showMenu && (
              <IconButton
                size="small"
                onClick={onMenuClick}
                sx={{ ...navButtonSx, display: serviceDetail ? "inline-flex" : { xs: "inline-flex", md: "none" } }}
                aria-label={t("Open menu")}
              >
                <MenuRoundedIcon sx={{ fontSize: { xs: 20, sm: 21 } }} />
              </IconButton>
            )}

            {showBack && (
              <Tooltip title={t(serviceDetail ? "Back to services" : "Back to Dashboard")}>
                <IconButton
                  size="small"
                  onClick={handleBack}
                  sx={navButtonSx}
                  aria-label={t(serviceDetail ? "Back to services" : "Back to dashboard")}
                >
                  <ArrowBackRoundedIcon sx={{ fontSize: { xs: 18, sm: 19 } }} />
                </IconButton>
              </Tooltip>
            )}

            {serviceDetail && servicePlatform ? (
              <Box
                sx={{
                  width: { xs: 36, sm: 38 },
                  height: { xs: 36, sm: 38 },
                  display: "grid",
                  placeItems: "center",
                  flex: "0 0 auto",
                  borderRadius: "50%",
                  bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.14 : 0.08),
                }}
              >
                <PlatformIcon
                  platformKey={servicePlatform}
                  label={servicePlatform}
                  size={20}
                />
              </Box>
            ) : (
              <Box
                component="img"
                src="/icon.svg"
                alt=""
                sx={{
                  width: { xs: 30, sm: 34 },
                  height: { xs: 30, sm: 34 },
                  objectFit: "contain",
                  flexShrink: 0,
                }}
              />
            )}

            <Box sx={{ minWidth: 0 }}>
              <Typography
                noWrap
                sx={{
                  fontWeight: 850,
                  letterSpacing: "-0.02em",
                  fontSize: { xs: 13, sm: 14 },
                  lineHeight: 1.1,
                  maxWidth: { xs: 170, sm: 280, md: 420 },
                }}
              >
                {t(sectionTitle)}
              </Typography>
              <Typography
                noWrap
                sx={{
                  display: { xs: "none", sm: "block" },
                  mt: 0.35,
                  color: "text.secondary",
                  fontSize: 11,
                  lineHeight: 1.1,
                }}
              >
                {t(subtitle)}
              </Typography>
            </Box>
          </Stack>

          <Stack
            direction="row"
            alignItems="center"
            spacing={{ xs: 0.4, sm: 0.75 }}
            sx={{
              flexShrink: 0,
              minWidth: 0,
              "& > *": { flexShrink: 0 },
            }}
          >
            {serviceDetail && onRefresh ? (
              <>
                <Tooltip title={t("Refresh service data")} arrow>
                  <span>
                    <IconButton
                      size="small"
                      onClick={onRefresh}
                      disabled={refreshing}
                      sx={navButtonSx}
                      aria-label={t("Refresh service data")}
                    >
                      <RefreshRoundedIcon
                        sx={{
                          fontSize: { xs: 19, sm: 20 },
                          animation: refreshing ? "service-navbar-refresh 900ms linear infinite" : "none",
                          "@keyframes service-navbar-refresh": { to: { transform: "rotate(360deg)" } },
                        }}
                      />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t("Auto-refresh: ") + refreshIntervalLabel} arrow>
                  <Button
                    size="small"
                    onClick={(event) => setIntervalMenuAnchor?.(event.currentTarget)}
                    startIcon={autoRefreshOff ? <TimerOffOutlinedIcon /> : <TimerOutlinedIcon />}
                    endIcon={<ExpandMoreRoundedIcon sx={{ ml: -0.4 }} />}
                    aria-haspopup="menu"
                    aria-expanded={refreshMenuOpen ? "true" : undefined}
                    sx={{
                      height: { xs: 36, sm: 38 },
                      minWidth: { xs: 52, sm: 58 },
                      px: { xs: 0.65, sm: 0.9 },
                      boxSizing: "border-box",
                      borderRadius: 99,
                      color: autoRefreshOff ? "text.secondary" : "primary.main",
                      fontWeight: 800,
                      fontSize: 11,
                      "& .MuiButton-startIcon": { mr: 0.35, ml: 0 },
                      "& .MuiButton-endIcon": { ml: 0.1, mr: -0.35 },
                    }}
                  >
                    {refreshIntervalLabel}
                  </Button>
                </Tooltip>
                <Menu
                  anchorEl={intervalMenuAnchor}
                  open={refreshMenuOpen}
                  onClose={closeRefreshMenu}
                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                  transformOrigin={{ vertical: "top", horizontal: "right" }}
                  PaperProps={{
                    sx: {
                      width: "max-content !important",
                      minWidth: "min(220px, calc(100vw - 24px)) !important",
                      maxWidth: "calc(100vw - 24px) !important",
                      boxSizing: "border-box",
                      borderRadius: 2,
                      mt: 0.75,
                      "& .MuiMenu-list": {
                        width: "max-content",
                        minWidth: "100%",
                        boxSizing: "border-box",
                      },
                    },
                  }}
                >
                  <MenuItem disabled dense>
                    <ListItemText primary={t("Auto-refresh interval")} />
                  </MenuItem>
                  <Divider sx={{ my: 0.5 }} />
                  {REFRESH_INTERVAL_OPTIONS.map((option) => (
                    <MenuItem
                      key={option.value}
                      dense
                      selected={refreshIntervalMs === option.value}
                      onClick={() => chooseRefreshInterval(option.value)}
                    >
                      <ListItemIcon sx={{ minWidth: 30 }}>
                        {refreshIntervalMs === option.value ? <CheckRoundedIcon fontSize="small" color="primary" /> : null}
                      </ListItemIcon>
                      <ListItemText primary={option.label} />
                    </MenuItem>
                  ))}
                  <Divider sx={{ my: 0.5 }} />
                  <MenuItem dense selected={autoRefreshOff} onClick={() => chooseRefreshInterval(0)}>
                    <ListItemIcon sx={{ minWidth: 30 }}>
                      {autoRefreshOff ? <CheckRoundedIcon fontSize="small" color="primary" /> : <TimerOffOutlinedIcon fontSize="small" />}
                    </ListItemIcon>
                    <ListItemText primary={t("Turn off")} />
                  </MenuItem>
                </Menu>
              </>
            ) : null}
            {(!serviceDetail || showInlineCredit) && (
              <Tooltip title={balance == null ? t("Account credit") : `${formatCredit(balance)} ${t("Toman")}`} arrow>
                <Box
                  component="button"
                  type="button"
                  onClick={() => navigate(dashboardBase + "/usage")}
                  aria-label={balance == null ? t("Open usage and credit") : t("Available credit: ") + formatCredit(balance) + " Toman"}
                  sx={{
                    appearance: "none",
                    height: { xs: 36, sm: 38 },
                    minWidth: { xs: 36, sm: 112 },
                    maxWidth: { xs: 36, sm: 164 },
                    boxSizing: "border-box",
                    px: { xs: 0.5, sm: 1 },
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 0.65,
                    border: 0,
                    borderColor: "transparent",
                    borderRadius: 99,
                    bgcolor: "transparent",
                    color: "text.primary",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    flexShrink: 0,
                    "&:hover": {
                      bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.16 : 0.09),
                    },
                  }}
                >
                  <WalletOutlinedIcon sx={{ fontSize: { xs: 19, sm: 18 }, flexShrink: 0, color: "primary.main" }} />
                  <Box sx={{ display: { xs: "none", sm: "block" }, minWidth: 0, textAlign: "start" }}>
                    <Typography noWrap sx={{ fontSize: 11.5, fontWeight: 850, lineHeight: 1.1 }}>
                      {balance == null ? "—" : formatCredit(balance)}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: 9.5, color: "text.secondary", lineHeight: 1.15 }}>
                      {t("Toman credit")}
                    </Typography>
                  </Box>
                </Box>
              </Tooltip>
            )}
            {!serviceDetail && (
              <>
                <LanguageSwitcher buttonSx={navButtonSx} />
                <ThemeMenuButton
                  themeMode={themeMode}
                  onThemeModeChange={onThemeModeChange}
                  buttonSx={navButtonSx}
                />
              </>
            )}

            <AccountMenu
              profilePath={dashboardBase + "/profile"}
              hideProfile={profileMode || location.pathname.startsWith(dashboardBase + "/profile")}
              size={34}
              ariaLabel={t("Account menu")}
              tooltip={t("Account menu")}
              buttonSx={{ ...navButtonSx }}
              usagePath={dashboardBase + "/usage"}
              balance={serviceDetail && !showInlineCredit ? balance : undefined}
              homePath="/"
              preferences={serviceDetail ? (
                <AccountPreferences
                  themeMode={themeMode}
                  onThemeModeChange={onThemeModeChange}
                />
              ) : null}
            />
          </Stack>
        </Box>
      </Box>

    </Box>
  );
}
