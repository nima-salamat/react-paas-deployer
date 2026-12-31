import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useLocation, useNavigate } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import WalletOutlinedIcon from "@mui/icons-material/WalletOutlined";
import ThemeMenuButton from "../layout/ThemeMenuButton.jsx";
import LanguageSwitcher from "../layout/LanguageSwitcher.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import AccountMenu from "../layout/AccountMenu.jsx";
import PlatformIcon from "../plans/PlatformIcon.jsx";
import { useProfiles } from "../profile/profileContext.jsx";
import apiRequest from "../customHooks/apiRequest";

const API_ROOT = `https://${import.meta.env.VITE_API_BASE}`.replace(/\/+$/, "");
const formatCredit = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 3 });

const resolveName = (profile) =>
  profile?.display_name ||
  profile?.full_name ||
  profile?.name ||
  profile?.username ||
  profile?.email ||
  "Account";

/**
 * Shared dashboard chrome.
 * - default: title Dashboard + mobile menu
 * - serviceDetail: platform mark + service name (no duplicate back action)
 * - profileMode: back + Profile (only when profile is outside the shell)
 */
export default function DashboardNavbar({
  serviceDetail = false,
  serviceName = "",
  servicePlatform = "",
  profileMode = false,
  onBack = null,
  onMenuClick = null,
  themeMode = "system",
  onThemeModeChange,
}) {
  const theme = useTheme();
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const dashboardBase = location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard";
  const { profiles } = useProfiles();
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
      setShowInlineCredit(entry.contentRect.width >= 720);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [serviceDetail]);

  const currentProfile = useMemo(() => {
    if (!Array.isArray(profiles) || profiles.length === 0) return null;
    return [...profiles].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))[0];
  }, [profiles]);

  const profileName = resolveName(currentProfile);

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

  const showBack = profileMode && !serviceDetail;
  const showMenu = !profileMode && typeof onMenuClick === "function";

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
    border: "1px solid",
    borderColor: alpha(theme.palette.divider, 0.95),
    color: "text.secondary",
    bgcolor: alpha(theme.palette.background.paper, 0.55),
    "&:hover": {
      bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.07 : 0.035),
      color: "text.primary",
    },
  };

  return (
    <Box
      component="header"
      sx={{
        position: "sticky",
        top: serviceDetail ? { xs: 8, sm: 12 } : 0,
        zIndex: theme.zIndex.appBar,
        width: serviceDetail
          ? { xs: "calc(100% - 20px)", sm: "calc(100% - 32px)" }
          : "100%",
        maxWidth: serviceDetail ? 1600 : "100%",
        mx: serviceDetail ? "auto" : 0,
        mt: serviceDetail ? { xs: 1, sm: 1.5 } : 0,
        border: serviceDetail ? "1px solid" : 0,
        borderBottom: serviceDetail ? "1px solid" : "1px solid",
        borderColor: alpha(theme.palette.divider, serviceDetail ? 0.72 : 0.95),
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
              <Tooltip title={t("Back to Dashboard")}>
                <IconButton
                  size="small"
                  onClick={handleBack}
                  sx={navButtonSx}
                  aria-label={t("Back to dashboard")}
                >
                  <ArrowBackRoundedIcon sx={{ fontSize: { xs: 18, sm: 19 } }} />
                </IconButton>
              </Tooltip>
            )}

            {serviceDetail && servicePlatform ? (
              <PlatformIcon
                platformKey={servicePlatform}
                label={servicePlatform}
                size={20}
              />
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

          <Stack direction="row" alignItems="center" spacing={{ xs: 0.4, sm: 0.75 }} sx={{ flexShrink: 0 }}>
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
                    px: { xs: 0.5, sm: 1 },
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 0.65,
                    border: "1px solid",
                    borderColor: alpha(theme.palette.divider, 0.95),
                    borderRadius: 99,
                    bgcolor: alpha(theme.palette.background.paper, 0.55),
                    color: "text.primary",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    flexShrink: 0,
                    "&:hover": {
                      bgcolor: alpha(theme.palette.primary.main, 0.08),
                      borderColor: "primary.main",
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
              profilePath="/dashboard/profile"
              hideProfile={profileMode || location.pathname.startsWith("/dashboard/profile")}
              size={34}
              tooltip={profileName}
              buttonSx={{ ...navButtonSx }}
              usagePath={dashboardBase + "/usage"}
              balance={serviceDetail && !showInlineCredit ? balance : undefined}
              homePath={serviceDetail ? "/" : null}
              preferences={serviceDetail ? (
                <Stack spacing={0.85} sx={{ px: 1.15, py: 0.65 }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: 12, fontWeight: 750 }}>
                      {t("Interface language")}
                    </Typography>
                    <LanguageSwitcher
                      buttonSx={{
                        width: 34,
                        height: 34,
                        minWidth: 34,
                        borderRadius: "10px",
                        bgcolor: alpha(theme.palette.background.paper, 0.5),
                      }}
                    />
                  </Stack>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: 12, fontWeight: 750 }}>
                      {t("Change theme")}
                    </Typography>
                    <ThemeMenuButton
                      themeMode={themeMode}
                      onThemeModeChange={onThemeModeChange}
                      buttonSx={{
                        width: 34,
                        height: 34,
                        minWidth: 34,
                        borderRadius: "10px",
                        bgcolor: alpha(theme.palette.background.paper, 0.5),
                      }}
                    />
                  </Stack>
                </Stack>
              ) : null}
            />
          </Stack>
        </Box>
      </Box>

    </Box>
  );
}
