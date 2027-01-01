import React, { useMemo, useState } from "react";
import {
  Avatar,
  Box,
  ButtonBase,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
  alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import WalletRoundedIcon from "@mui/icons-material/WalletRounded";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import { useProfiles, resolveProfileImageUrl } from "../profile/profileContext.jsx";
import { logoutCurrentBrowser } from "../customHooks/logout.js";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const resolveName = (profile) =>
  profile?.display_name ||
  profile?.full_name ||
  profile?.name ||
  profile?.username ||
  profile?.email ||
  "Account";

const resolveInitials = (profile) => {
  const value = resolveName(profile).trim();
  const parts = value.split(/\s+/).filter(Boolean);
  if (!parts.length) return "A";
  return (
    parts.length === 1
      ? parts[0].slice(0, 2)
      : `${parts[0][0]}${parts[1][0]}`
  ).toUpperCase();
};

export default function AccountMenu({
  avatar = null,
  size = 38,
  profilePath = "/dashboard/profile",
  usagePath = "/dashboard/usage",
  hideProfile = false,
  ariaLabel = "Account menu",
  tooltip = null,
  buttonSx = {},
  showLogoutDialog = true,
  preferences = null,
  balance = undefined,
  homePath = null,
}) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { profiles, primaryImageUrl } = useProfiles();
  const { t } = useLocale();
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentProfile = useMemo(() => {
    if (!Array.isArray(profiles) || profiles.length === 0) return null;
    return [...profiles].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))[0];
  }, [profiles]);

  const profileName = resolveName(currentProfile);
  const avatarSrc = avatar || resolveProfileImageUrl(currentProfile) || primaryImageUrl || undefined;
  const initials = resolveInitials(currentProfile);

  const handleLogoutConfirm = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutCurrentBrowser();
    } finally {
      setLogoutDialogOpen(false);
      setMenuAnchor(null);
      setLoggingOut(false);
      navigate("/signin_or_signup", { replace: true });
    }
  };

  const handleUsage = () => {
    setMenuAnchor(null);
    navigate(usagePath);
  };

  const handleHome = () => {
    setMenuAnchor(null);
    navigate(homePath || "/");
  };

  const handleProfile = () => {
    setMenuAnchor(null);
    try {
      sessionStorage.removeItem("profileFromDashboard");
      sessionStorage.removeItem("profileReturnTo");
    } catch {
      /* ignore storage errors */
    }
    navigate(profilePath);
  };

  const trigger = (
    <IconButton
      size="small"
      onClick={(event) => setMenuAnchor(event.currentTarget)}
      sx={{
        p: 0,
        border: 0,
        borderColor: "transparent",
        bgcolor: "transparent",
        "&:hover": {
          bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.1 : 0.055),
        },
        ...buttonSx,
        // Re-assert the circular hit area after caller styles so responsive
        // navbar sizing can never turn the avatar control into a rounded box.
        width: buttonSx.width || size + 4,
        height: buttonSx.width || size + 4,
        minWidth: buttonSx.width || size + 4,
        minHeight: buttonSx.width || size + 4,
        maxWidth: buttonSx.width || size + 4,
        maxHeight: buttonSx.width || size + 4,
        aspectRatio: "1 / 1",
        padding: 0,
        borderRadius: "50% !important",
        overflow: "hidden",
        flexShrink: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      aria-label={ariaLabel}
    >
      <Avatar
        src={avatarSrc}
        alt={profileName}
        sx={{
          width: size,
          height: size,
          bgcolor: "primary.main",
          fontSize: 12,
          fontWeight: 900,
        }}
      >
        {initials}
      </Avatar>
    </IconButton>
  );

  return (
    <>
      {tooltip ? (
        <Box component="span" sx={{ display: "inline-flex" }} title={tooltip}>
          {trigger}
        </Box>
      ) : (
        trigger
      )}

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        key={theme.direction}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: theme.direction === "rtl" ? "left" : "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: theme.direction === "rtl" ? "left" : "right",
        }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.75,
              minWidth: preferences ? "min(306px, calc(100vw - 24px))" : "min(270px, calc(100vw - 24px))",
              maxWidth: "min(340px, calc(100vw - 24px))",
              position: "relative",
              isolation: "isolate",
              overflow: "hidden",
              backgroundClip: "padding-box",
              borderRadius: "16px",
              py: 0.6,
              border: "1px solid",
              borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.085 : 0.06),
              borderTopColor: alpha(theme.palette.common.white, theme.palette.mode === "dark" ? 0.24 : 0.9),
              borderLeftColor: alpha(theme.palette.mode === "dark" ? theme.palette.primary.light : theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.34),
              borderRightColor: alpha(theme.palette.mode === "dark" ? "#020817" : "#536783", theme.palette.mode === "dark" ? 0.42 : 0.17),
              borderBottomColor: alpha(theme.palette.mode === "dark" ? "#020817" : "#30445f", theme.palette.mode === "dark" ? 0.48 : 0.2),
              bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.76 : 0.82),
              backgroundImage: theme.palette.mode === "dark"
                ? "linear-gradient(145deg, rgba(43,61,91,0.42), rgba(14,24,41,0.24))"
                : "linear-gradient(145deg, rgba(255,255,255,0.68), rgba(232,241,255,0.38))",
              backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(170%)",
              WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(170%)",
              boxShadow: [
                theme.palette.mode === "dark"
                  ? "0 7px 18px rgba(0,0,0,0.2)"
                  : "0 7px 18px rgba(23,42,72,0.065)",
                "inset 0 1px 0 " + alpha(theme.palette.common.white, theme.palette.mode === "dark" ? 0.22 : 0.88),
                "inset 1px 0 0 " + alpha(theme.palette.mode === "dark" ? theme.palette.primary.light : theme.palette.common.white, theme.palette.mode === "dark" ? 0.16 : 0.62),
                "inset -1px 0 0 " + alpha(theme.palette.mode === "dark" ? "#020817" : "#536783", theme.palette.mode === "dark" ? 0.28 : 0.12),
                "inset 0 -1px 0 " + alpha(theme.palette.mode === "dark" ? "#020817" : "#30445f", theme.palette.mode === "dark" ? 0.34 : 0.15),
              ].join(", "),
              "& .MuiMenuItem-root": {
                borderRadius: "9px",
                mx: 0.65,
                transition: "background-color 140ms ease, color 140ms ease",
                "&:hover": { bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.17 : 0.08) },
              },
            },
          },
        }}
      >
        <Box component="div" sx={{ px: 1.5, py: 1.2 }}>
          <Stack spacing={0.65} sx={{ minWidth: 0, width: "100%" }}>
            <Typography sx={{ fontWeight: 850, fontSize: 13, lineHeight: 1.25 }}>
              {profileName}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              spacing={1}
              sx={{ minWidth: 0, width: "100%" }}
            >
              <Typography
                noWrap
                sx={{ minWidth: 0, flex: 1, color: "text.secondary", fontSize: 11 }}
              >
                {currentProfile?.email || t("Account")}
              </Typography>
              {balance !== undefined ? (
                <ButtonBase
                  component="button"
                  type="button"
                  onClick={handleUsage}
                  aria-label={t("Account credit")}
                  title={`${t("Open usage and billing")} · ${balance == null
                    ? t("V1 preview")
                    : Number(balance).toLocaleString(undefined, { maximumFractionDigits: 3 }) + " " + t("Toman")}`}
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 0.55,
                    flexShrink: 0,
                    px: 0.9,
                    py: 0.55,
                    border: 0,
                    borderRadius: "9px",
                    bgcolor: "transparent",
                    backdropFilter: "blur(var(--dashboard-glass-blur, 18px))",
                    color: "text.primary",
                    direction: "ltr",
                    fontVariantNumeric: "tabular-nums",
                    cursor: "pointer",
                    transition: "background-color 140ms ease, transform 140ms ease",
                    "&:hover": {
                      bgcolor: "action.hover",
                      transform: "translateY(-1px)",
                    },
                    "&:focus-visible": {
                      outline: "2px solid",
                      outlineColor: "primary.main",
                      outlineOffset: 2,
                    },
                  }}
                >
                  <WalletRoundedIcon sx={{ fontSize: 15, color: "primary.main" }} />
                  <Typography component="span" sx={{ fontSize: 10.5, fontWeight: 900, whiteSpace: "nowrap", lineHeight: 1 }}>
                    {balance == null
                      ? t("V1 preview")
                      : Number(balance).toLocaleString(undefined, { maximumFractionDigits: 3 }) + " " + t("Toman")}
                  </Typography>
                </ButtonBase>
              ) : null}
            </Stack>
          </Stack>
        </Box>

        {preferences ? [
          <Divider key="preferences-top" sx={{ my: 0.7, borderColor: "divider" }} />,
          <Box key="preferences-content" sx={{ px: 0.35 }}>{preferences}</Box>,
          <Divider key="preferences-bottom" sx={{ my: 0.7, borderColor: "divider" }} />,
        ] : null}

        {homePath ? (
          <MenuItem onClick={handleHome}>
            <HomeOutlinedIcon fontSize="small" sx={{ mr: 1.2 }} />
            {t("Home")}
          </MenuItem>
        ) : null}

        {!hideProfile && (
          <MenuItem onClick={handleProfile}>
            <PersonOutlineOutlinedIcon fontSize="small" sx={{ mr: 1.2 }} />
            Profile
          </MenuItem>
        )}

        <MenuItem
          onClick={() => {
            setMenuAnchor(null);
            if (showLogoutDialog) {
              setLogoutDialogOpen(true);
            } else {
              handleLogoutConfirm();
            }
          }}
          sx={{ color: "error.main" }}
        >
          <LogoutRoundedIcon fontSize="small" sx={{ mr: 1.2 }} />
          Sign out
        </MenuItem>
      </Menu>

      {showLogoutDialog && (
        <Dialog
          open={logoutDialogOpen}
          onClose={() => setLogoutDialogOpen(false)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>Confirm logout</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Are you sure you want to sign out? You will need to sign in again to
              access your account.
            </DialogContentText>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setLogoutDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleLogoutConfirm}
              disabled={loggingOut}
              color="error"
              variant="contained"
              autoFocus
            >
              Sign out
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
